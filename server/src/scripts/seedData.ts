import bcrypt from 'bcryptjs';
import { ROLES } from '../constants/roles.js';
import { Admission } from '../models/Admission.js';
import { Appointment } from '../models/Appointment.js';
import { Attendance } from '../models/Attendance.js';
import { Bed } from '../models/Bed.js';
import { Department } from '../models/Department.js';
import { Doctor } from '../models/Doctor.js';
import { HospitalSettings } from '../models/HospitalSettings.js';
import { Inventory } from '../models/Inventory.js';
import { Invoice } from '../models/Invoice.js';
import { LaboratoryOrder } from '../models/LaboratoryOrder.js';
import { LaboratoryResult } from '../models/LaboratoryResult.js';
import { LaboratoryTest } from '../models/LaboratoryTest.js';
import { LeaveRequest } from '../models/LeaveRequest.js';
import { MedicalHistory } from '../models/MedicalHistory.js';
import { MedicalRecord } from '../models/MedicalRecord.js';
import { Medicine } from '../models/Medicine.js';
import { Notification } from '../models/Notification.js';
import { Patient } from '../models/Patient.js';
import { Payment } from '../models/Payment.js';
import { Prescription } from '../models/Prescription.js';
import { PrescriptionItem } from '../models/PrescriptionItem.js';
import { Room } from '../models/Room.js';
import { Staff } from '../models/Staff.js';
import { Supplier } from '../models/Supplier.js';
import { User } from '../models/User.js';
import { Ward } from '../models/Ward.js';

export const SEED_PASSWORD = 'CarePulse@2026';

export async function seedDatabase(options?: { forceReset?: boolean }) {
  const existingAdmin = await User.findOne({ email: 'superadmin@carepulse.local' });
  if (existingAdmin && !options?.forceReset) {
    return { skipped: true, message: 'Database already seeded' };
  }

  if (options?.forceReset) {
    await Promise.all([
      User.deleteMany({}),
      Department.deleteMany({}),
      Doctor.deleteMany({}),
      Patient.deleteMany({}),
      Staff.deleteMany({}),
      Appointment.deleteMany({}),
      MedicalRecord.deleteMany({}),
      MedicalHistory.deleteMany({}),
      Prescription.deleteMany({}),
      PrescriptionItem.deleteMany({}),
      LaboratoryTest.deleteMany({}),
      LaboratoryOrder.deleteMany({}),
      LaboratoryResult.deleteMany({}),
      Medicine.deleteMany({}),
      Inventory.deleteMany({}),
      Supplier.deleteMany({}),
      Invoice.deleteMany({}),
      Payment.deleteMany({}),
      Ward.deleteMany({}),
      Room.deleteMany({}),
      Bed.deleteMany({}),
      Admission.deleteMany({}),
      Notification.deleteMany({}),
      Attendance.deleteMany({}),
      LeaveRequest.deleteMany({}),
      HospitalSettings.deleteMany({}),
    ]);
  }

  const passwordHash = await bcrypt.hash(SEED_PASSWORD, 10);

  await HospitalSettings.create({
    singletonKey: 'GLOBAL_SETTINGS',
    hospitalName: 'CarePulse Medical Center',
    tagline: 'Compassionate Clinical Excellence, Connected Digitally',
    address: '450 Medical Plaza Avenue, Suite 200, Health District',
    phone: '+1 (555) 234-5678',
    emergencyPhone: '+1 (555) 911-0000',
    email: 'contact@carepulse.local',
    taxRatePercent: 5,
    currency: 'USD',
    appointmentSlotMinutes: 30,
  });

  // 1. Departments (13 standard hospital departments)
  const deptSpecs = [
    { name: 'Cardiology', code: 'CARD', description: 'Comprehensive cardiovascular diagnostics, preventive cardiology, and interventional care.', location: 'Building A, Floor 2' },
    { name: 'Neurology', code: 'NEUR', description: 'Brain, spine, and nervous system care with dedicated neuro-diagnostics.', location: 'Building A, Floor 3' },
    { name: 'Orthopedics', code: 'ORTH', description: 'Joint care, sports medicine, trauma reconstruction, and rehabilitation.', location: 'Building B, Floor 1' },
    { name: 'Dermatology', code: 'DERM', description: 'Medical dermatology, skin allergy clinics, and dermatologic procedures.', location: 'Building C, Floor 1' },
    { name: 'Pediatrics', code: 'PEDI', description: 'Child wellness, immunization, neonatal follow-up, and pediatric care.', location: 'Building B, Floor 2' },
    { name: 'Gynecology', code: 'GYNE', description: 'Women wellness, prenatal care, and minimally invasive gynecological services.', location: 'Building B, Floor 3' },
    { name: 'General Medicine', code: 'GMED', description: 'Primary adult medicine, chronic disease management, and preventive health.', location: 'Building A, Floor 1' },
    { name: 'Oncology', code: 'ONCO', description: 'Multidisciplinary cancer screening, infusion therapy, and supportive care.', location: 'Building D, Floor 2' },
    { name: 'Ophthalmology', code: 'OPHT', description: 'Comprehensive vision care, glaucoma screening, and ophthalmic microsurgery.', location: 'Building C, Floor 2' },
    { name: 'Dentistry', code: 'DENT', description: 'Preventive, restorative, and oral surgical dental care.', location: 'Building C, Floor 1' },
    { name: 'Emergency Medicine', code: 'EMER', description: '24/7 acute triage, trauma stabilization, and emergency care.', location: 'Ground Wing E' },
    { name: 'Radiology', code: 'RADI', description: 'Digital X-ray, ultrasound, CT, and MRI diagnostic imaging services.', location: 'Ground Wing R' },
    { name: 'Psychiatry', code: 'PSYC', description: 'Behavioral health counseling, psychiatric assessment, and wellness support.', location: 'Building D, Floor 1' },
  ];
  const departments = await Department.insertMany(deptSpecs);
  const deptByCode = new Map(departments.map((d) => [d.code, d]));

  // 2. Core Role Users
  const [
    superAdminUser,
    hospitalAdminUser,
    doctorUser1,
    doctorUser2,
    doctorUser3,
    nurseUser,
    receptionistUser,
    patientUser1,
    patientUser2,
    labTechUser,
    pharmacistUser,
    billingUser,
  ] = await User.insertMany([
    { email: 'superadmin@carepulse.local', passwordHash, role: ROLES.SUPER_ADMIN, firstName: 'Elena', lastName: 'Vance', phone: '+1-555-0101' },
    { email: 'admin@carepulse.local', passwordHash, role: ROLES.HOSPITAL_ADMIN, firstName: 'Marcus', lastName: 'Sterling', phone: '+1-555-0102' },
    { email: 'doctor@carepulse.local', passwordHash, role: ROLES.DOCTOR, firstName: 'Aarav', lastName: 'Mehta', phone: '+1-555-0103' },
    { email: 'neuro@carepulse.local', passwordHash, role: ROLES.DOCTOR, firstName: 'Claire', lastName: 'Lin', phone: '+1-555-0104' },
    { email: 'pediatrics@carepulse.local', passwordHash, role: ROLES.DOCTOR, firstName: 'Samuel', lastName: 'Okafor', phone: '+1-555-0105' },
    { email: 'nurse@carepulse.local', passwordHash, role: ROLES.NURSE, firstName: 'Hannah', lastName: 'Brooks', phone: '+1-555-0106' },
    { email: 'receptionist@carepulse.local', passwordHash, role: ROLES.RECEPTIONIST, firstName: 'Nadia', lastName: 'Patel', phone: '+1-555-0107' },
    { email: 'patient@carepulse.local', passwordHash, role: ROLES.PATIENT, firstName: 'Jordan', lastName: 'Taylor', phone: '+1-555-0108' },
    { email: 'patient2@carepulse.local', passwordHash, role: ROLES.PATIENT, firstName: 'Priya', lastName: 'Nair', phone: '+1-555-0109' },
    { email: 'labtech@carepulse.local', passwordHash, role: ROLES.LAB_TECH, firstName: 'David', lastName: 'Kim', phone: '+1-555-0110' },
    { email: 'pharmacist@carepulse.local', passwordHash, role: ROLES.PHARMACIST, firstName: 'Sophia', lastName: 'Reyes', phone: '+1-555-0111' },
    { email: 'billing@carepulse.local', passwordHash, role: ROLES.BILLING_STAFF, firstName: 'Liam', lastName: 'Carter', phone: '+1-555-0112' },
  ]);

  const weeklySlots = [1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
    dayOfWeek,
    startTime: '09:00',
    endTime: '17:00',
    slotDurationMinutes: 30,
  }));

  // 3. Doctors
  const [doctor1, doctor2] = await Doctor.insertMany([
    {
      userId: doctorUser1._id,
      doctorCode: 'DOC-1001',
      departmentId: deptByCode.get('CARD')!._id,
      specialization: 'Interventional Cardiology',
      qualifications: ['MD', 'FACC', 'Fellowship in Cardiology'],
      experienceYears: 14,
      licenseNumber: 'MED-CARD-88101',
      consultationFee: 150,
      telemedicineEnabled: true,
      bio: 'Senior cardiologist focused on preventive heart care, hypertension management, and non-invasive diagnostics.',
      availabilitySlots: weeklySlots,
    },
    {
      userId: doctorUser2._id,
      doctorCode: 'DOC-1002',
      departmentId: deptByCode.get('NEUR')!._id,
      specialization: 'Clinical Neurology',
      qualifications: ['MD', 'DM Neurology'],
      experienceYears: 11,
      licenseNumber: 'MED-NEUR-88102',
      consultationFee: 165,
      telemedicineEnabled: true,
      bio: 'Neurologist specializing in migraine disorders, neuro-rehabilitation, and outpatient epilepsy management.',
      availabilitySlots: weeklySlots,
    },
    {
      userId: doctorUser3._id,
      doctorCode: 'DOC-1003',
      departmentId: deptByCode.get('PEDI')!._id,
      specialization: 'General Pediatrics',
      qualifications: ['MD', 'DCH'],
      experienceYears: 9,
      licenseNumber: 'MED-PEDI-88103',
      consultationFee: 110,
      telemedicineEnabled: true,
      bio: 'Pediatric specialist dedicated to preventive child health, immunizations, and family education.',
      availabilitySlots: weeklySlots,
    },
  ]);

  // 4. Patients + Medical Histories
  const [patient1, patient2] = await Patient.insertMany([
    {
      userId: patientUser1._id,
      patientCode: 'PAT-2001',
      dateOfBirth: new Date('1991-05-14'),
      gender: 'Male',
      bloodGroup: 'O+',
      address: { street: '118 Willow Lane', city: 'Springfield', state: 'IL', postalCode: '62701', country: 'USA' },
      emergencyContact: { name: 'Alex Taylor', relationship: 'Spouse', phone: '+1-555-0191' },
    },
    {
      userId: patientUser2._id,
      patientCode: 'PAT-2002',
      dateOfBirth: new Date('1986-11-02'),
      gender: 'Female',
      bloodGroup: 'A+',
      address: { street: '74 Cedar Court', city: 'Springfield', state: 'IL', postalCode: '62702', country: 'USA' },
      emergencyContact: { name: 'Rohan Nair', relationship: 'Brother', phone: '+1-555-0192' },
    },
  ]);

  await MedicalHistory.insertMany([
    {
      patientId: patient1._id,
      allergies: [{ allergen: 'Penicillin', severity: 'Moderate', reaction: 'Mild skin rash (synthetic sample)' }],
      chronicConditions: ['Mild Seasonal Allergic Rhinitis (Sample)'],
      pastSurgeries: [{ procedure: 'Appendectomy (Sample)', year: 2016 }],
      updatedBy: doctorUser1._id,
    },
    {
      patientId: patient2._id,
      allergies: [{ allergen: 'Latex', severity: 'Mild', reaction: 'Contact irritation (synthetic sample)' }],
      chronicConditions: ['Controlled Mild Hypertension (Sample)'],
      updatedBy: doctorUser1._id,
    },
  ]);

  // 5. Staff Profiles
  const [nurseStaff] = await Staff.insertMany([
    {
      userId: nurseUser._id,
      staffCode: 'STF-3001',
      staffType: 'nurse',
      departmentId: deptByCode.get('CARD')!._id,
      designation: 'Senior Charge Nurse',
      shiftType: 'Morning',
      dutyRoster: [
        { dayOfWeek: 1, shift: '07:00 - 15:00', wardOrArea: 'Cardiac Care Ward' },
        { dayOfWeek: 2, shift: '07:00 - 15:00', wardOrArea: 'Cardiac Care Ward' },
        { dayOfWeek: 3, shift: '07:00 - 15:00', wardOrArea: 'Cardiac Care Ward' },
      ],
      careTasks: [
        {
          patientId: patient2._id,
          title: 'Monitor vitals every 4 hours (Sample)',
          description: 'Record BP, pulse, and SpO2 during morning round.',
          priority: 'High',
          status: 'Pending',
        },
      ],
    },
    {
      userId: receptionistUser._id,
      staffCode: 'STF-3002',
      staffType: 'receptionist',
      departmentId: deptByCode.get('GMED')!._id,
      designation: 'Front Desk Coordinator',
      shiftType: 'Morning',
    },
    {
      userId: labTechUser._id,
      staffCode: 'STF-3003',
      staffType: 'lab_tech',
      departmentId: deptByCode.get('RADI')!._id,
      designation: 'Senior Laboratory Technologist',
      shiftType: 'Morning',
    },
    {
      userId: pharmacistUser._id,
      staffCode: 'STF-3004',
      staffType: 'pharmacist',
      departmentId: deptByCode.get('GMED')!._id,
      designation: 'Chief Clinical Pharmacist',
      shiftType: 'Morning',
    },
    {
      userId: billingUser._id,
      staffCode: 'STF-3005',
      staffType: 'billing_staff',
      departmentId: deptByCode.get('GMED')!._id,
      designation: 'Billing & Revenue Specialist',
      shiftType: 'Morning',
    },
    {
      userId: hospitalAdminUser._id,
      staffCode: 'STF-3006',
      staffType: 'hospital_admin',
      departmentId: deptByCode.get('GMED')!._id,
      designation: 'Hospital Operations Director',
      shiftType: 'Morning',
    },
  ]);

  const todayStr = new Date().toISOString().slice(0, 10);
  await Attendance.create({
    staffId: nurseStaff._id,
    date: todayStr,
    shift: 'Morning',
    checkIn: new Date(),
    status: 'Present',
    markedBy: hospitalAdminUser._id,
  });

  await LeaveRequest.create({
    staffId: nurseStaff._id,
    leaveType: 'Annual',
    startDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 16 * 86400000).toISOString().slice(0, 10),
    reason: 'Planned family travel',
    status: 'Pending',
  });

  // 6. Laboratory Tests
  const labTests = await LaboratoryTest.insertMany([
    { testCode: 'CBC-01', name: 'Complete Blood Count', category: 'Hematology', sampleType: 'Whole Blood (EDTA)', normalRange: 'WBC 4.5-11.0 x10^9/L', unit: 'x10^9/L', price: 35, turnaroundHours: 6 },
    { testCode: 'GLU-01', name: 'Blood Glucose (Fasting)', category: 'Biochemistry', sampleType: 'Plasma/Serum', normalRange: '70 - 99', unit: 'mg/dL', price: 20, turnaroundHours: 4 },
    { testCode: 'LIP-01', name: 'Lipid Profile', category: 'Biochemistry', sampleType: 'Serum', normalRange: 'Total < 200', unit: 'mg/dL', price: 45, turnaroundHours: 12 },
    { testCode: 'TFT-01', name: 'Thyroid Function Test (TSH)', category: 'Endocrinology', sampleType: 'Serum', normalRange: '0.4 - 4.0', unit: 'mIU/L', price: 55, turnaroundHours: 24 },
    { testCode: 'LFT-01', name: 'Liver Function Test', category: 'Biochemistry', sampleType: 'Serum', normalRange: 'ALT 7 - 56', unit: 'U/L', price: 50, turnaroundHours: 12 },
    { testCode: 'KFT-01', name: 'Kidney Function Test', category: 'Biochemistry', sampleType: 'Serum', normalRange: 'Creatinine 0.7 - 1.3', unit: 'mg/dL', price: 48, turnaroundHours: 12 },
    { testCode: 'URN-01', name: 'Urine Analysis', category: 'Microbiology', sampleType: 'Midstream Urine', normalRange: 'pH 4.5 - 8.0', unit: 'pH', price: 25, turnaroundHours: 6 },
  ]);

  // 7. Suppliers, Medicines & Inventory
  const supplier = await Supplier.create({
    name: 'MedLine Healthcare Supplies (Sample)',
    contactPerson: 'Rachel Green',
    email: 'orders@medline-sample.local',
    phone: '+1-555-0240',
    address: '900 Pharma Park Blvd',
  });

  const [med1, med2, med3] = await Medicine.insertMany([
    { medicineCode: 'MED-AT01', name: 'Atorvastatin 20mg', genericName: 'Atorvastatin Calcium', category: 'Cardiovascular', dosageForm: 'Tablet', strength: '20mg', unitPrice: 1.5, reorderLevel: 30 },
    { medicineCode: 'MED-AM01', name: 'Amoxicillin 500mg', genericName: 'Amoxicillin Trihydrate', category: 'Antibiotic', dosageForm: 'Capsule', strength: '500mg', unitPrice: 0.85, reorderLevel: 50 },
    { medicineCode: 'MED-PC01', name: 'Paracetamol 500mg', genericName: 'Acetaminophen', category: 'Analgesic', dosageForm: 'Tablet', strength: '500mg', unitPrice: 0.25, reorderLevel: 40, requiresPrescription: false },
  ]);

  const nextYear = new Date(Date.now() + 365 * 86400000);
  await Inventory.insertMany([
    { medicineId: med1._id, batchNumber: 'BATCH-AT-2026A', supplierId: supplier._id, quantityAvailable: 180, unitCost: 0.8, sellingPrice: 1.5, expiryDate: nextYear, status: 'Available' },
    { medicineId: med2._id, batchNumber: 'BATCH-AM-2026A', supplierId: supplier._id, quantityAvailable: 120, unitCost: 0.4, sellingPrice: 0.85, expiryDate: nextYear, status: 'Available' },
    { medicineId: med3._id, batchNumber: 'BATCH-PC-2026A', supplierId: supplier._id, quantityAvailable: 18, unitCost: 0.1, sellingPrice: 0.25, expiryDate: nextYear, status: 'Low Stock' },
  ]);

  // 8. Wards, Rooms, Beds, Sample Admission
  const [wardGeneral, wardIcu] = await Ward.insertMany([
    { name: 'Cardiac Care Ward', code: 'WARD-CCW', wardType: 'General', departmentId: deptByCode.get('CARD')!._id, floor: 'Floor 2' },
    { name: 'Intensive Care Unit', code: 'WARD-ICU', wardType: 'ICU', departmentId: deptByCode.get('EMER')!._id, floor: 'Floor 1' },
  ]);

  const [room1, room2] = await Room.insertMany([
    { roomNumber: '201', wardId: wardGeneral._id, roomType: 'Double', dailyRate: 180 },
    { roomNumber: 'ICU-01', wardId: wardIcu._id, roomType: 'ICU Bay', dailyRate: 520 },
  ]);

  const [bed1, bed2, bed3] = await Bed.insertMany([
    { bedNumber: 'CCW-201-A', roomId: room1._id, wardId: wardGeneral._id, status: 'Occupied' },
    { bedNumber: 'CCW-201-B', roomId: room1._id, wardId: wardGeneral._id, status: 'Available' },
    { bedNumber: 'ICU-01-A', roomId: room2._id, wardId: wardIcu._id, status: 'Available' },
  ]);

  const admission = await Admission.create({
    admissionNumber: 'ADM-2026-001',
    patientId: patient2._id,
    admittingDoctorId: doctor1._id,
    wardId: wardGeneral._id,
    roomId: room1._id,
    bedId: bed1._id,
    admissionReason: 'Routine cardiac telemetry observation (synthetic demo admission)',
    status: 'Admitted',
    admittedBy: doctorUser1._id,
  });
  bed1.currentAdmissionId = admission._id as any;
  await bed1.save();

  // 9. Appointments, Medical Record, Prescription, Lab Order + Result, Invoice + Payment
  const tomorrowStr = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  const [appt1, appt2] = await Appointment.insertMany([
    {
      appointmentNumber: 'APT-2026-001',
      patientId: patient1._id,
      doctorId: doctor1._id,
      departmentId: doctor1.departmentId,
      appointmentDate: todayStr,
      startTime: '10:00',
      endTime: '10:30',
      type: 'in_person',
      status: 'Completed',
      reason: 'Annual cardiovascular wellness evaluation',
      bookedBy: receptionistUser._id,
    },
    {
      appointmentNumber: 'APT-2026-002',
      patientId: patient1._id,
      doctorId: doctor2._id,
      departmentId: doctor2.departmentId,
      appointmentDate: tomorrowStr,
      startTime: '11:00',
      endTime: '11:30',
      type: 'telemedicine',
      status: 'Confirmed',
      reason: 'Follow-up telemedicine consultation',
      bookedBy: patientUser1._id,
      telemedicine: {
        provider: 'jitsi',
        roomId: 'carepulse-apt-2026-002',
        meetingUrl: 'https://meet.jit.si/carepulse-apt-2026-002',
        sessionStatus: 'Scheduled',
      },
    },
  ]);

  const record = await MedicalRecord.create({
    recordNumber: 'REC-2026-001',
    patientId: patient1._id,
    doctorId: doctor1._id,
    appointmentId: appt1._id,
    chiefComplaint: 'Routine annual preventive heart screening (Sample)',
    vitals: { bloodPressure: '118/76', heartRate: 70, temperatureC: 36.7, spo2: 99, weightKg: 74, heightCm: 176 },
    diagnosis: 'Healthy cardiovascular baseline (Synthetic Demo)',
    treatmentPlan: 'Continue balanced diet, regular exercise, and routine annual lipid screening.',
    consultationNotes: 'Patient reports good exercise tolerance.',
  });

  const rx = await Prescription.create({
    prescriptionNumber: 'RX-2026-001',
    patientId: patient1._id,
    doctorId: doctor1._id,
    appointmentId: appt1._id,
    medicalRecordId: record._id,
    diagnosis: 'Preventive Lipid Support (Sample)',
    generalInstructions: 'Take with evening meal as directed.',
    status: 'Pending',
  });

  await PrescriptionItem.create({
    prescriptionId: rx._id,
    medicineId: med1._id,
    medicineName: med1.name,
    dosage: '20mg',
    frequency: 'Once daily at bedtime',
    durationDays: 30,
    quantityPrescribed: 30,
    instructions: 'Synthetic demonstration prescription item.',
  });

  const labOrder = await LaboratoryOrder.create({
    orderNumber: 'LAB-2026-001',
    patientId: patient1._id,
    doctorId: doctor1._id,
    appointmentId: appt1._id,
    testId: labTests[2]._id,
    priority: 'Routine',
    status: 'Completed',
    orderedBy: doctorUser1._id,
    sampleCollectedBy: labTechUser._id,
    sampleCollectedAt: new Date(),
  });

  await LaboratoryResult.create({
    orderId: labOrder._id,
    patientId: patient1._id,
    technicianId: labTechUser._id,
    resultValue: '176',
    unit: 'mg/dL',
    referenceRange: '< 200 mg/dL',
    isAbnormal: false,
    findings: 'Total cholesterol within synthetic reference range.',
  });

  const invoice = await Invoice.create({
    invoiceNumber: 'INV-2026-001',
    patientId: patient1._id,
    appointmentId: appt1._id,
    items: [
      { category: 'Consultation', description: 'Cardiology Consultation - Dr. Aarav Mehta', quantity: 1, unitPrice: 150, total: 150 },
      { category: 'Laboratory', description: 'Lipid Profile', quantity: 1, unitPrice: 45, total: 45 },
    ],
    subtotal: 195,
    discountAmount: 0,
    taxRate: 5,
    taxAmount: 9.75,
    totalAmount: 204.75,
    paidAmount: 204.75,
    balanceDue: 0,
    status: 'Paid',
    dueDate: new Date(Date.now() + 7 * 86400000),
    createdBy: billingUser._id,
  });

  await Payment.create({
    paymentNumber: 'PAY-2026-001',
    invoiceId: invoice._id,
    patientId: patient1._id,
    amount: 204.75,
    method: 'Card',
    gatewayProvider: 'sandbox',
    gatewayTransactionId: 'SBX-TXN-900100',
    verificationStatus: 'Verified',
    processedBy: billingUser._id,
  });

  await Notification.insertMany([
    {
      recipientId: patientUser1._id,
      type: 'appointment_confirmed',
      title: 'Telemedicine Appointment Confirmed',
      message: `Your video consultation ${appt2.appointmentNumber} with Dr. Claire Lin is scheduled for ${tomorrowStr} at 11:00.`,
      channel: 'in_app',
    },
    {
      recipientId: pharmacistUser._id,
      type: 'low_stock_alert',
      title: 'Low Stock Alert: Paracetamol 500mg',
      message: 'Batch BATCH-PC-2026A is at 18 units (below reorder level of 40).',
      channel: 'in_app',
    },
  ]);

  return {
    skipped: false,
    message: 'Database seeded with 9 roles and full synthetic hospital data',
    counts: {
      departments: departments.length,
      doctors: 3,
      patients: 2,
      labTests: labTests.length,
      medicines: 3,
      beds: [bed1, bed2, bed3].length,
      superAdminId: superAdminUser._id.toString(),
    },
  };
}
