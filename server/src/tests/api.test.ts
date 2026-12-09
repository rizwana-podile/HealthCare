import fs from 'fs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import path from 'path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { SEED_PASSWORD, seedDatabase } from '../scripts/seedData.js';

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

    const samplePath = path.resolve(process.cwd(), 'uploads/test-doc.txt');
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
    const spoofPath = path.resolve(process.cwd(), 'uploads/spoof.png');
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
});
