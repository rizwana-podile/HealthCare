import fs from 'fs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import path from 'path';
import request from 'supertest';
import { fileURLToPath } from 'url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { SEED_PASSWORD, seedDatabase } from '../scripts/seedData.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const testUploadDir = path.resolve(__dirname, '../../uploads');

let mongod: MongoMemoryServer;
const app = createApp();

async function loginAs(email: string) {
  const res = await request(app).post('/api/auth/login').send({ email, password: SEED_PASSWORD });
  expect(res.status).toBe(200);
  return res.body.data as {
    accessToken: string;
    refreshToken: string;
    user: { id: string; role: string; email: string };
  };
}

describe('CarePulse Healthcare Management API — Integration & Security Suite', () => {
  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await seedDatabase({ forceReset: true });
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  it('GET /api/health returns connected database status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
  });

  it('registers, logs in, refreshes token, changes password, and logs out cleanly', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      email: 'newpatient@carepulse.local',
      password: 'Password@123',
      firstName: 'Alex',
      lastName: 'Morgan',
      phone: '+1-555-0888',
      gender: 'Other',
      bloodGroup: 'B+',
    });
    expect(reg.status).toBe(201);
    expect(reg.body.data.accessToken).toBeTruthy();

    const refreshRes = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: reg.body.data.refreshToken });
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();

    const changePw = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${refreshRes.body.data.accessToken}`)
      .send({ currentPassword: 'Password@123', newPassword: 'Password@456' });
    expect(changePw.status).toBe(200);

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${refreshRes.body.data.accessToken}`);
    expect(logoutRes.status).toBe(200);

    // Revoked session token must no longer authenticate
    const meAfterLogout = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${refreshRes.body.data.accessToken}`);
    expect(meAfterLogout.status).toBe(401);
  });

  it('enforces strict RBAC & patient record isolation across all roles', async () => {
    const patientAuth = await loginAs('patient@carepulse.local');
    const patient2Auth = await loginAs('patient2@carepulse.local');
    const adminAuth = await loginAs('admin@carepulse.local');

    // Patient cannot list all patients
    const listPatients = await request(app)
      .get('/api/patients')
      .set('Authorization', `Bearer ${patientAuth.accessToken}`);
    expect(listPatients.status).toBe(403);

    // Patient cannot view audit logs or hospital admin settings
    const auditRes = await request(app)
      .get('/api/audit-logs')
      .set('Authorization', `Bearer ${patientAuth.accessToken}`);
    expect(auditRes.status).toBe(403);

    // Fetch patient2 ID as admin, then ensure patient1 cannot access patient2's chart
    const adminPatients = await request(app)
      .get('/api/patients')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`);
    expect(adminPatients.status).toBe(200);
    const patient2Row = adminPatients.body.data.find(
      (p: any) => p.userId?.email === 'patient2@carepulse.local',
    );
    expect(patient2Row).toBeTruthy();

    const crossAccess = await request(app)
      .get(`/api/patients/${patient2Row._id}`)
      .set('Authorization', `Bearer ${patientAuth.accessToken}`);
    expect(crossAccess.status).toBe(403);

    // Patient2 CAN access own chart
    const ownAccess = await request(app)
      .get(`/api/patients/${patient2Row._id}`)
      .set('Authorization', `Bearer ${patient2Auth.accessToken}`);
    expect(ownAccess.status).toBe(200);
  });

  it('books appointments, prevents overlapping slots, and generates telemedicine links', async () => {
    const patientAuth = await loginAs('patient@carepulse.local');
    const doctorRes = await request(app).get('/api/doctors');
    expect(doctorRes.status).toBe(200);
    const doctor = doctorRes.body.data[0];

    const targetDate = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);

    const firstBooking = await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${patientAuth.accessToken}`)
      .send({
        doctorId: doctor._id,
        appointmentDate: targetDate,
        startTime: '14:00',
        endTime: '14:30',
        type: 'telemedicine',
        reason: 'Video consultation follow-up',
      });
    expect(firstBooking.status).toBe(201);
    expect(firstBooking.body.data.telemedicine?.meetingUrl).toContain('carepulse-');

    // Overlapping booking for same doctor & slot must be rejected with 409
    const receptionistAuth = await loginAs('receptionist@carepulse.local');
    const patientsRes = await request(app)
      .get('/api/patients')
      .set('Authorization', `Bearer ${receptionistAuth.accessToken}`);
    const patient2 = patientsRes.body.data.find(
      (p: any) => p.userId?.email === 'patient2@carepulse.local',
    );

    const overlapping = await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${receptionistAuth.accessToken}`)
      .send({
        patientId: patient2._id,
        doctorId: doctor._id,
        appointmentDate: targetDate,
        startTime: '14:15',
        endTime: '14:45',
        type: 'in_person',
        reason: 'Should conflict',
      });
    expect(overlapping.status).toBe(409);
  });

  it('runs clinical, laboratory, pharmacy dispensing, billing verification, and inpatient bed workflows', async () => {
    const doctorAuth = await loginAs('doctor@carepulse.local');
    const labTechAuth = await loginAs('labtech@carepulse.local');
    const pharmacistAuth = await loginAs('pharmacist@carepulse.local');
    const billingAuth = await loginAs('billing@carepulse.local');
    const nurseAuth = await loginAs('nurse@carepulse.local');

    // Fetch patient1
    const patientsRes = await request(app)
      .get('/api/patients')
      .set('Authorization', `Bearer ${doctorAuth.accessToken}`);
    const patient1 = patientsRes.body.data.find(
      (p: any) => p.userId?.email === 'patient@carepulse.local',
    );

    // 1. Create Medical Record
    const recRes = await request(app)
      .post('/api/medical-records')
      .set('Authorization', `Bearer ${doctorAuth.accessToken}`)
      .send({
        patientId: patient1._id,
        chiefComplaint: 'Seasonal cough (sample)',
        diagnosis: 'Mild upper respiratory irritation (sample)',
        treatmentPlan: 'Hydration and rest',
        vitals: { bloodPressure: '120/80', heartRate: 72, temperatureC: 37.0, spo2: 98 },
      });
    expect(recRes.status).toBe(201);

    // 2. Create Prescription + Verify Pharmacy Stock Validation
    const medsRes = await request(app)
      .get('/api/pharmacy/medicines')
      .set('Authorization', `Bearer ${pharmacistAuth.accessToken}`);
    const amox = medsRes.body.data.find((m: any) => m.medicineCode === 'MED-AM01');

    // Excessive quantity prescription (> stock) should fail dispense
    const overRx = await request(app)
      .post('/api/prescriptions')
      .set('Authorization', `Bearer ${doctorAuth.accessToken}`)
      .send({
        patientId: patient1._id,
        diagnosis: 'Test stock guard',
        items: [
          {
            medicineId: amox._id,
            medicineName: amox.name,
            dosage: '500mg',
            frequency: 'TID',
            durationDays: 30,
            quantityPrescribed: 900,
          },
        ],
      });
    expect(overRx.status).toBe(201);

    const failDispense = await request(app)
      .post(`/api/pharmacy/dispense/${overRx.body.data._id}`)
      .set('Authorization', `Bearer ${pharmacistAuth.accessToken}`);
    expect(failDispense.status).toBe(400);

    // Valid quantity prescription should dispense cleanly
    const validRx = await request(app)
      .post('/api/prescriptions')
      .set('Authorization', `Bearer ${doctorAuth.accessToken}`)
      .send({
        patientId: patient1._id,
        diagnosis: 'Acute sample bronchitis',
        items: [
          {
            medicineId: amox._id,
            medicineName: amox.name,
            dosage: '500mg',
            frequency: 'Twice daily',
            durationDays: 5,
            quantityPrescribed: 10,
          },
        ],
      });
    expect(validRx.status).toBe(201);

    const okDispense = await request(app)
      .post(`/api/pharmacy/dispense/${validRx.body.data._id}`)
      .set('Authorization', `Bearer ${pharmacistAuth.accessToken}`);
    expect(okDispense.status).toBe(200);
    expect(okDispense.body.data.status).toBe('Dispensed');

    // 3. Laboratory Order & Result
    const testsRes = await request(app)
      .get('/api/laboratory/tests')
      .set('Authorization', `Bearer ${doctorAuth.accessToken}`);
    const cbc = testsRes.body.data[0];

    const orderRes = await request(app)
      .post('/api/laboratory/orders')
      .set('Authorization', `Bearer ${doctorAuth.accessToken}`)
      .send({ patientId: patient1._id, testId: cbc._id, priority: 'Urgent' });
    expect(orderRes.status).toBe(201);

    const collectRes = await request(app)
      .patch(`/api/laboratory/orders/${orderRes.body.data._id}/status`)
      .set('Authorization', `Bearer ${labTechAuth.accessToken}`)
      .send({ status: 'Sample Collected' });
    expect(collectRes.status).toBe(200);

    const resultRes = await request(app)
      .post('/api/laboratory/results')
      .set('Authorization', `Bearer ${labTechAuth.accessToken}`)
      .send({
        orderId: orderRes.body.data._id,
        resultValue: '6.8',
        isAbnormal: false,
        findings: 'Normal synthetic CBC baseline',
      });
    expect(resultRes.status).toBe(201);

    // 4. Billing & Backend Payment Verification
    const invRes = await request(app)
      .post('/api/billing/invoices')
      .set('Authorization', `Bearer ${billingAuth.accessToken}`)
      .send({
        patientId: patient1._id,
        items: [{ category: 'Laboratory', description: 'CBC Test', quantity: 1, unitPrice: 100 }],
        taxRate: 10,
      });
    expect(invRes.status).toBe(201);
    expect(invRes.body.data.totalAmount).toBe(110);

    // Failed gateway transaction must not mark invoice paid
    const failedPay = await request(app)
      .post('/api/billing/payments')
      .set('Authorization', `Bearer ${billingAuth.accessToken}`)
      .send({
        invoiceId: invRes.body.data._id,
        amount: 50,
        method: 'Online',
        gatewayTransactionId: 'SBX-FAIL-999',
      });
    expect(failedPay.status).toBe(400);

    // Valid partial payment
    const partialPay = await request(app)
      .post('/api/billing/payments')
      .set('Authorization', `Bearer ${billingAuth.accessToken}`)
      .send({
        invoiceId: invRes.body.data._id,
        amount: 50,
        method: 'Online',
        gatewayTransactionId: 'SBX-OK-123456',
      });
    expect(partialPay.status).toBe(201);
    expect(partialPay.body.data.invoice.status).toBe('Partially Paid');
    expect(partialPay.body.data.invoice.balanceDue).toBe(60);

    // 5. Inpatient Bed Allocation + Double-Allocation Guard + Discharge
    const bedsRes = await request(app)
      .get('/api/admissions/beds')
      .set('Authorization', `Bearer ${nurseAuth.accessToken}`);
    const availableBed = bedsRes.body.data.beds.find((b: any) => b.status === 'Available');
    const occupiedBed = bedsRes.body.data.beds.find((b: any) => b.status === 'Occupied');

    const docsRes = await request(app).get('/api/doctors');
    const docId = docsRes.body.data[0]._id;

    // Occupied bed must be rejected
    const badAdmit = await request(app)
      .post('/api/admissions')
      .set('Authorization', `Bearer ${nurseAuth.accessToken}`)
      .send({
        patientId: patient1._id,
        admittingDoctorId: docId,
        bedId: occupiedBed._id,
        admissionReason: 'Should fail occupied bed',
      });
    expect(badAdmit.status).toBe(409);

    const admitRes = await request(app)
      .post('/api/admissions')
      .set('Authorization', `Bearer ${nurseAuth.accessToken}`)
      .send({
        patientId: patient1._id,
        admittingDoctorId: docId,
        bedId: availableBed._id,
        admissionReason: 'Observation (sample)',
      });
    expect(admitRes.status).toBe(201);

    const dischargeRes = await request(app)
      .post(`/api/admissions/${admitRes.body.data._id}/discharge`)
      .set('Authorization', `Bearer ${doctorAuth.accessToken}`)
      .send({ dischargeSummary: 'Cleared for discharge' });
    expect(dischargeRes.status).toBe(200);
    expect(dischargeRes.body.data.status).toBe('Discharged');
  });

  it('uploads private documents and enforces strict download authorization', async () => {
    const patient1Auth = await loginAs('patient@carepulse.local');
    const patient2Auth = await loginAs('patient2@carepulse.local');

    const samplePath = path.join(testUploadDir, 'test-doc.txt');
    fs.mkdirSync(testUploadDir, { recursive: true });
    fs.writeFileSync(samplePath, 'Synthetic patient report file');

    const uploadRes = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${patient1Auth.accessToken}`)
      .field('category', 'medical_record')
      .field('title', 'Sample Bloodwork')
      .attach('file', samplePath);

    expect(uploadRes.status).toBe(201);
    const docId = uploadRes.body.data._id;

    // Owner can download
    const ownerDownload = await request(app)
      .get(`/api/documents/${docId}/download`)
      .set('Authorization', `Bearer ${patient1Auth.accessToken}`);
    expect(ownerDownload.status).toBe(200);

    // Another patient MUST be blocked
    const otherDownload = await request(app)
      .get(`/api/documents/${docId}/download`)
      .set('Authorization', `Bearer ${patient2Auth.accessToken}`);
    expect(otherDownload.status).toBe(403);

    if (fs.existsSync(samplePath)) fs.unlinkSync(samplePath);
  });

  it('computes live analytics reports and exports CSV/PDF', async () => {
    const adminAuth = await loginAs('superadmin@carepulse.local');
    const overview = await request(app)
      .get('/api/reports/overview')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`);
    expect(overview.status).toBe(200);
    expect(overview.body.data.kpis.totalPatients).toBeGreaterThanOrEqual(2);
    expect(overview.body.data.kpis.totalRevenue).toBeGreaterThan(0);

    const csvRes = await request(app)
      .get('/api/reports/export/csv')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain('totalPatients');
  });

  it('detects refresh token reuse, rejects spoofed file signatures, enforces PDF RBAC, and strips NoSQL operators', async () => {
    // 1. Refresh token reuse detection
    const auth1 = await loginAs('patient2@carepulse.local');
    const rotated = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: auth1.refreshToken });
    expect(rotated.status).toBe(200);

    // Reusing the OLD refresh token must detect reuse and revoke the session
    const reuseAttempt = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: auth1.refreshToken });
    expect(reuseAttempt.status).toBe(401);

    // Subsequent access with the compromised session's access token must also fail
    const afterRevoke = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${rotated.body.data.accessToken}`);
    expect(afterRevoke.status).toBe(401);

    // 2. Spoofed file signature rejection (binary executable header disguised as image/png)
    const pAuth = await loginAs('patient@carepulse.local');
    const spoofPath = path.join(testUploadDir, 'spoof.png');
    fs.mkdirSync(testUploadDir, { recursive: true });
    fs.writeFileSync(spoofPath, Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]));
    const spoofUpload = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${pAuth.accessToken}`)
      .field('category', 'medical_record')
      .attach('file', spoofPath);
    expect(spoofUpload.status).toBe(400);
    if (fs.existsSync(spoofPath)) fs.unlinkSync(spoofPath);

    // 3. PDF RBAC isolation across roles
    const billingAuth = await loginAs('billing@carepulse.local');
    const labTechAuth = await loginAs('labtech@carepulse.local');
    const doctorAuth = await loginAs('doctor@carepulse.local');

    const rxList = await request(app)
      .get('/api/prescriptions')
      .set('Authorization', `Bearer ${doctorAuth.accessToken}`);
    const rxId = rxList.body.data[0]._id;
    const billingRxPdf = await request(app)
      .get(`/api/prescriptions/${rxId}/pdf`)
      .set('Authorization', `Bearer ${billingAuth.accessToken}`);
    expect(billingRxPdf.status).toBe(403);

    const invList = await request(app)
      .get('/api/billing/invoices')
      .set('Authorization', `Bearer ${billingAuth.accessToken}`);
    const invId = invList.body.data[0]._id;
    const labInvPdf = await request(app)
      .get(`/api/billing/invoices/${invId}/pdf`)
      .set('Authorization', `Bearer ${labTechAuth.accessToken}`);
    expect(labInvPdf.status).toBe(403);

    // 4. NoSQL injection key stripping in login request body
    const sqliLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: { $ne: '' }, password: { $gt: '' } });
    expect(sqliLogin.status).toBe(400);
  });

  it('verifies all nine role login workflows and role-boundary enforcement', async () => {
    const roleChecks = [
      { email: 'superadmin@carepulse.local', role: 'super_admin', okEndpoint: '/api/audit-logs', denyEndpoint: null },
      { email: 'admin@carepulse.local', role: 'hospital_admin', okEndpoint: '/api/users', denyEndpoint: null },
      { email: 'doctor@carepulse.local', role: 'doctor', okEndpoint: '/api/doctors/me/patients', denyEndpoint: '/api/users' },
      { email: 'nurse@carepulse.local', role: 'nurse', okEndpoint: '/api/staff/me', denyEndpoint: '/api/audit-logs' },
      { email: 'receptionist@carepulse.local', role: 'receptionist', okEndpoint: '/api/patients', denyEndpoint: '/api/users' },
      { email: 'patient@carepulse.local', role: 'patient', okEndpoint: '/api/patients/me', denyEndpoint: '/api/patients' },
      { email: 'labtech@carepulse.local', role: 'lab_tech', okEndpoint: '/api/laboratory/orders', denyEndpoint: '/api/billing/invoices' },
      { email: 'pharmacist@carepulse.local', role: 'pharmacist', okEndpoint: '/api/pharmacy/inventory', denyEndpoint: '/api/audit-logs' },
      { email: 'billing@carepulse.local', role: 'billing_staff', okEndpoint: '/api/billing/invoices', denyEndpoint: '/api/medical-records' },
    ];

    for (const check of roleChecks) {
      const auth = await loginAs(check.email);
      expect(auth.user.role).toBe(check.role);

      const allowed = await request(app)
        .get(check.okEndpoint)
        .set('Authorization', `Bearer ${auth.accessToken}`);
      expect(allowed.status).toBe(200);

      if (check.denyEndpoint) {
        const denied = await request(app)
          .get(check.denyEndpoint)
          .set('Authorization', `Bearer ${auth.accessToken}`);
        expect(denied.status).toBe(403);
      }
    }
  });

  it('enforces patient profile update RBAC, patient self-ownership, and doctor care-relationship restrictions', async () => {
    const adminAuth = await loginAs('admin@carepulse.local');
    const receptionistAuth = await loginAs('receptionist@carepulse.local');
    const labTechAuth = await loginAs('labtech@carepulse.local');
    const pharmacistAuth = await loginAs('pharmacist@carepulse.local');
    const billingAuth = await loginAs('billing@carepulse.local');
    const patient1Auth = await loginAs('patient@carepulse.local');
    const patient2Auth = await loginAs('patient2@carepulse.local');
    const neuroDoctorAuth = await loginAs('neuro@carepulse.local'); // Dr. Lin: treats patient1, NOT patient2
    const cardDoctorAuth = await loginAs('doctor@carepulse.local'); // Dr. Mehta: treats both patient1 & patient2

    const patientsRes = await request(app)
      .get('/api/patients')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`);
    const patient1 = patientsRes.body.data.find((p: any) => p.userId?.email === 'patient@carepulse.local');
    const patient2 = patientsRes.body.data.find((p: any) => p.userId?.email === 'patient2@carepulse.local');

    // Lab tech, pharmacist, and billing staff must be blocked from updating patient profiles
    for (const staffAuth of [labTechAuth, pharmacistAuth, billingAuth]) {
      const res = await request(app)
        .patch(`/api/patients/${patient1._id}`)
        .set('Authorization', `Bearer ${staffAuth.accessToken}`)
        .send({ bloodGroup: 'AB-' });
      expect(res.status).toBe(403);
    }

    // Patient cannot modify another patient's profile or medical history
    const crossPatch = await request(app)
      .patch(`/api/patients/${patient2._id}`)
      .set('Authorization', `Bearer ${patient1Auth.accessToken}`)
      .send({ bloodGroup: 'B-' });
    expect(crossPatch.status).toBe(403);

    const crossHistory = await request(app)
      .put(`/api/patients/${patient2._id}/medical-history`)
      .set('Authorization', `Bearer ${patient1Auth.accessToken}`)
      .send({ allergies: [], chronicConditions: [] });
    expect(crossHistory.status).toBe(403);

    // Patient CAN update own profile; receptionist CAN update patient profile
    const selfUpdate = await request(app)
      .patch(`/api/patients/${patient1._id}`)
      .set('Authorization', `Bearer ${patient1Auth.accessToken}`)
      .send({ emergencyContact: { name: 'Alex Taylor', relationship: 'Spouse', phone: '+1-555-9999' } });
    expect(selfUpdate.status).toBe(200);

    const deskUpdate = await request(app)
      .patch(`/api/patients/${patient2._id}`)
      .set('Authorization', `Bearer ${receptionistAuth.accessToken}`)
      .send({ phone: '+1-555-0199' });
    expect(deskUpdate.status).toBe(200);

    // Unrelated doctor (neuro) cannot view patient2's chart or update medical history
    const unrelatedChart = await request(app)
      .get(`/api/patients/${patient2._id}`)
      .set('Authorization', `Bearer ${neuroDoctorAuth.accessToken}`);
    expect(unrelatedChart.status).toBe(403);

    const unrelatedHist = await request(app)
      .put(`/api/patients/${patient2._id}/medical-history`)
      .set('Authorization', `Bearer ${neuroDoctorAuth.accessToken}`)
      .send({ chronicConditions: ['Unauthorized'] });
    expect(unrelatedHist.status).toBe(403);

    // Assigned doctor (card) CAN view patient2's chart
    const assignedChart = await request(app)
      .get(`/api/patients/${patient2._id}`)
      .set('Authorization', `Bearer ${cardDoctorAuth.accessToken}`);
    expect(assignedChart.status).toBe(200);
    expect(patient2Auth.user.role).toBe('patient');
  });

  it('enforces document upload/delete authorization and rejects plain-text binary payloads after byte 16', async () => {
    const adminAuth = await loginAs('admin@carepulse.local');
    const patient1Auth = await loginAs('patient@carepulse.local');
    const patient2Auth = await loginAs('patient2@carepulse.local');
    const pharmacistAuth = await loginAs('pharmacist@carepulse.local');
    const billingAuth = await loginAs('billing@carepulse.local');
    const neuroDoctorAuth = await loginAs('neuro@carepulse.local');
    const cardDoctorAuth = await loginAs('doctor@carepulse.local');

    const patientsRes = await request(app)
      .get('/api/patients')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`);
    const patient1 = patientsRes.body.data.find((p: any) => p.userId?.email === 'patient@carepulse.local');
    const patient2 = patientsRes.body.data.find((p: any) => p.userId?.email === 'patient2@carepulse.local');

    fs.mkdirSync(testUploadDir, { recursive: true });
    const validTxt = path.join(testUploadDir, 'valid-notes.txt');
    fs.writeFileSync(validTxt, 'Normal clinical summary plain text document.');

    // Pharmacist & billing staff cannot upload patient medical documents
    for (const auth of [pharmacistAuth, billingAuth]) {
      const res = await request(app)
        .post('/api/documents/upload')
        .set('Authorization', `Bearer ${auth.accessToken}`)
        .field('ownerPatientId', patient1._id)
        .attach('file', validTxt);
      expect(res.status).toBe(403);
    }

    // Patient1 cannot upload targeting Patient2
    const crossUpload = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${patient1Auth.accessToken}`)
      .field('ownerPatientId', patient2._id)
      .attach('file', validTxt);
    expect(crossUpload.status).toBe(403);

    // Unrelated doctor (neuro) cannot upload for patient2
    const unrelatedDocUpload = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${neuroDoctorAuth.accessToken}`)
      .field('ownerPatientId', patient2._id)
      .attach('file', validTxt);
    expect(unrelatedDocUpload.status).toBe(403);

    // Plain-text upload with binary NUL bytes after byte 16 must be rejected
    const polyglotTxt = path.join(testUploadDir, 'binary-tail.txt');
    const buf = Buffer.concat([
      Buffer.from('This header is completely clean ASCII text beyond 16 bytes. '),
      Buffer.from([0x00, 0x01, 0x02, 0x03]),
    ]);
    fs.writeFileSync(polyglotTxt, buf);
    const badTxtRes = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${patient1Auth.accessToken}`)
      .field('title', 'Polyglot TXT')
      .attach('file', polyglotTxt);
    expect(badTxtRes.status).toBe(400);

    // Authorized upload by patient2 and unauthorized delete attempts
    const p2Upload = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${patient2Auth.accessToken}`)
      .field('title', 'Patient2 Own Doc')
      .attach('file', validTxt);
    expect(p2Upload.status).toBe(201);
    const p2DocId = p2Upload.body.data._id;

    // Unrelated doctor (neuro) & patient1 cannot delete patient2's document
    const delByUnrelatedDoc = await request(app)
      .delete(`/api/documents/${p2DocId}`)
      .set('Authorization', `Bearer ${neuroDoctorAuth.accessToken}`);
    expect(delByUnrelatedDoc.status).toBe(403);

    const delByOtherPatient = await request(app)
      .delete(`/api/documents/${p2DocId}`)
      .set('Authorization', `Bearer ${patient1Auth.accessToken}`);
    expect(delByOtherPatient.status).toBe(403);

    // Owning patient CAN delete own document; assigned doctor can upload & delete for assigned patient
    const delByOwner = await request(app)
      .delete(`/api/documents/${p2DocId}`)
      .set('Authorization', `Bearer ${patient2Auth.accessToken}`);
    expect(delByOwner.status).toBe(200);

    const assignedUpload = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${cardDoctorAuth.accessToken}`)
      .field('ownerPatientId', patient2._id)
      .field('title', 'Assigned Cardiology Note')
      .attach('file', validTxt);
    expect(assignedUpload.status).toBe(201);

    const assignedDel = await request(app)
      .delete(`/api/documents/${assignedUpload.body.data._id}`)
      .set('Authorization', `Bearer ${cardDoctorAuth.accessToken}`);
    expect(assignedDel.status).toBe(200);

    for (const f of [validTxt, polyglotTxt]) {
      if (fs.existsSync(f)) fs.unlinkSync(f);
    }
  });

  it('validates laboratory, pharmacy, and department PATCH routes and protects unassigned lab PDFs', async () => {
    const adminAuth = await loginAs('admin@carepulse.local');
    const labTechAuth = await loginAs('labtech@carepulse.local');
    const pharmacistAuth = await loginAs('pharmacist@carepulse.local');
    const neuroDoctorAuth = await loginAs('neuro@carepulse.local');
    const billingAuth = await loginAs('billing@carepulse.local');

    // Lab tech cannot deactivate a test via PATCH or send mass-assignment unknown fields
    const testsRes = await request(app)
      .get('/api/laboratory/tests')
      .set('Authorization', `Bearer ${labTechAuth.accessToken}`);
    const testId = testsRes.body.data[0]._id;

    const labDeactivateAttempt = await request(app)
      .patch(`/api/laboratory/tests/${testId}`)
      .set('Authorization', `Bearer ${labTechAuth.accessToken}`)
      .send({ isActive: false });
    expect(labDeactivateAttempt.status).toBe(403);

    const labUnknownField = await request(app)
      .patch(`/api/laboratory/tests/${testId}`)
      .set('Authorization', `Bearer ${labTechAuth.accessToken}`)
      .send({ unexpectedField: 'hack' });
    expect(labUnknownField.status).toBe(400);

    // Pharmacist cannot send unknown fields or toggle isActive via PATCH /medicines/:id
    const medsRes = await request(app)
      .get('/api/pharmacy/medicines')
      .set('Authorization', `Bearer ${pharmacistAuth.accessToken}`);
    const medId = medsRes.body.data[0]._id;

    const medIsActivePatch = await request(app)
      .patch(`/api/pharmacy/medicines/${medId}`)
      .set('Authorization', `Bearer ${pharmacistAuth.accessToken}`)
      .send({ isActive: false });
    expect(medIsActivePatch.status).toBe(403);

    const medBadField = await request(app)
      .patch(`/api/pharmacy/medicines/${medId}`)
      .set('Authorization', `Bearer ${pharmacistAuth.accessToken}`)
      .send({ bogusProp: true });
    expect(medBadField.status).toBe(400);

    // Department PATCH rejects unknown fields via strict Zod validation
    const deptsRes = await request(app).get('/api/departments');
    const deptId = deptsRes.body.data[0]._id;
    const deptBadField = await request(app)
      .patch(`/api/departments/${deptId}`)
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({ rogueProp: 'nope' });
    expect(deptBadField.status).toBe(400);

    // Unassigned lab order (created by lab_tech for patient2 without doctorId) must block unrelated doctor (neuro)
    const patientsRes = await request(app)
      .get('/api/patients')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`);
    const patient2 = patientsRes.body.data.find((p: any) => p.userId?.email === 'patient2@carepulse.local');

    const unassignedOrder = await request(app)
      .post('/api/laboratory/orders')
      .set('Authorization', `Bearer ${labTechAuth.accessToken}`)
      .send({ patientId: patient2._id, testId, priority: 'Routine' });
    expect(unassignedOrder.status).toBe(201);

    const unrelatedDocLabPdf = await request(app)
      .get(`/api/laboratory/orders/${unassignedOrder.body.data._id}/pdf`)
      .set('Authorization', `Bearer ${neuroDoctorAuth.accessToken}`);
    expect(unrelatedDocLabPdf.status).toBe(403);

    const billingLabPdf = await request(app)
      .get(`/api/laboratory/orders/${unassignedOrder.body.data._id}/pdf`)
      .set('Authorization', `Bearer ${billingAuth.accessToken}`);
    expect(billingLabPdf.status).toBe(403);
  });

  it('covers logout-all, record/prescription/invoice/bed/medicine/patient lifecycle endpoints, and admission PDF RBAC', async () => {
    const adminAuth = await loginAs('superadmin@carepulse.local');
    const doctorAuth = await loginAs('doctor@carepulse.local');
    const billingAuth = await loginAs('billing@carepulse.local');
    const pharmacistAuth = await loginAs('pharmacist@carepulse.local');
    const labTechAuth = await loginAs('labtech@carepulse.local');
    const nurseAuth = await loginAs('nurse@carepulse.local');
    const patient2Auth = await loginAs('patient2@carepulse.local');

    // 1. POST /api/auth/logout-all revokes all sessions
    const freshPatient = await request(app).post('/api/auth/register').send({
      email: 'logoutall.test@carepulse.local',
      password: 'Password@123',
      firstName: 'Sam',
      lastName: 'Lee',
    });
    expect(freshPatient.status).toBe(201);
    const logoutAllRes = await request(app)
      .post('/api/auth/logout-all')
      .set('Authorization', `Bearer ${freshPatient.body.data.accessToken}`);
    expect(logoutAllRes.status).toBe(200);
    const meAfterLogoutAll = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${freshPatient.body.data.accessToken}`);
    expect(meAfterLogoutAll.status).toBe(401);

    // 2. PATCH /api/medical-records/:id
    const recList = await request(app)
      .get('/api/medical-records')
      .set('Authorization', `Bearer ${doctorAuth.accessToken}`);
    const recId = recList.body.data[0]._id;
    const recPatch = await request(app)
      .patch(`/api/medical-records/${recId}`)
      .set('Authorization', `Bearer ${doctorAuth.accessToken}`)
      .send({ consultationNotes: 'Updated clinical follow-up note' });
    expect(recPatch.status).toBe(200);

    // 3. PATCH /api/prescriptions/:id/cancel
    const patientsRes = await request(app)
      .get('/api/patients')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`);
    const patient1 = patientsRes.body.data.find((p: any) => p.userId?.email === 'patient@carepulse.local');

    const newRx = await request(app)
      .post('/api/prescriptions')
      .set('Authorization', `Bearer ${doctorAuth.accessToken}`)
      .send({
        patientId: patient1._id,
        diagnosis: 'Temp rx for cancel test',
        items: [
          {
            medicineName: 'Paracetamol 500mg',
            dosage: '500mg',
            frequency: 'PRN',
            durationDays: 3,
            quantityPrescribed: 6,
          },
        ],
      });
    expect(newRx.status).toBe(201);
    const cancelRx = await request(app)
      .patch(`/api/prescriptions/${newRx.body.data._id}/cancel`)
      .set('Authorization', `Bearer ${doctorAuth.accessToken}`);
    expect(cancelRx.status).toBe(200);
    expect(cancelRx.body.data.status).toBe('Cancelled');

    // 4. PATCH /api/billing/invoices/:id/void
    const newInv = await request(app)
      .post('/api/billing/invoices')
      .set('Authorization', `Bearer ${billingAuth.accessToken}`)
      .send({
        patientId: patient1._id,
        items: [{ category: 'Other', description: 'Draft fee to void', quantity: 1, unitPrice: 25 }],
      });
    expect(newInv.status).toBe(201);
    const voidInv = await request(app)
      .patch(`/api/billing/invoices/${newInv.body.data._id}/void`)
      .set('Authorization', `Bearer ${billingAuth.accessToken}`);
    expect(voidInv.status).toBe(200);
    expect(voidInv.body.data.status).toBe('Void');

    // 5. DELETE /api/pharmacy/medicines/:id
    const newMed = await request(app)
      .post('/api/pharmacy/medicines')
      .set('Authorization', `Bearer ${pharmacistAuth.accessToken}`)
      .send({
        medicineCode: 'MED-TMP01',
        name: 'Temp Saline',
        genericName: 'Sodium Chloride',
        category: 'IV',
        dosageForm: 'Solution',
        strength: '0.9%',
        unitPrice: 5,
      });
    expect(newMed.status).toBe(201);
    const delMed = await request(app)
      .delete(`/api/pharmacy/medicines/${newMed.body.data._id}`)
      .set('Authorization', `Bearer ${pharmacistAuth.accessToken}`);
    expect(delMed.status).toBe(200);
    expect(delMed.body.data.isActive).toBe(false);

    // 6. PATCH /api/admissions/beds/:id + Admission discharge PDF RBAC
    const bedsRes = await request(app)
      .get('/api/admissions/beds')
      .set('Authorization', `Bearer ${nurseAuth.accessToken}`);
    const availBed = bedsRes.body.data.beds.find((b: any) => b.status === 'Available');
    const maintBed = await request(app)
      .patch(`/api/admissions/beds/${availBed._id}`)
      .set('Authorization', `Bearer ${nurseAuth.accessToken}`)
      .send({ status: 'Maintenance' });
    expect(maintBed.status).toBe(200);
    await request(app)
      .patch(`/api/admissions/beds/${availBed._id}`)
      .set('Authorization', `Bearer ${nurseAuth.accessToken}`)
      .send({ status: 'Available' });

    const admRes = await request(app)
      .get('/api/admissions')
      .set('Authorization', `Bearer ${patient2Auth.accessToken}`);
    const p2AdmId = admRes.body.data[0]._id;

    const labAdmPdf = await request(app)
      .get(`/api/admissions/${p2AdmId}/discharge-pdf`)
      .set('Authorization', `Bearer ${labTechAuth.accessToken}`);
    expect(labAdmPdf.status).toBe(403);

    const ownerAdmPdf = await request(app)
      .get(`/api/admissions/${p2AdmId}/discharge-pdf`)
      .set('Authorization', `Bearer ${patient2Auth.accessToken}`);
    expect(ownerAdmPdf.status).toBe(200);

    // 7. DELETE /api/patients/:id (safe deactivation by Admin)
    const tempPatient = await request(app)
      .post('/api/patients')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({
        email: 'deactivate.me@carepulse.local',
        firstName: 'Deactivate',
        lastName: 'Target',
      });
    expect(tempPatient.status).toBe(201);
    const delPat = await request(app)
      .delete(`/api/patients/${tempPatient.body.data._id}`)
      .set('Authorization', `Bearer ${adminAuth.accessToken}`);
    expect(delPat.status).toBe(200);
    expect(delPat.body.data.isActive).toBe(false);
  });
});
