import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { ADMIN_ROLES, ROLES } from '../constants/roles.js';
import { recordAuditLog } from '../middleware/audit.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { requireValidObjectId, validate } from '../middleware/validate.js';
import { Appointment } from '../models/Appointment.js';
import { Invoice } from '../models/Invoice.js';
import { LaboratoryOrder } from '../models/LaboratoryOrder.js';
import { MedicalHistory } from '../models/MedicalHistory.js';
import { MedicalRecord } from '../models/MedicalRecord.js';
import { Patient } from '../models/Patient.js';
import { Payment } from '../models/Payment.js';
import { Prescription } from '../models/Prescription.js';
import { User } from '../models/User.js';
import {
  ensurePatientChartReadAccess,
  ensurePatientProfileWriteAccess,
  getDoctorProfileForUser,
  getPatientProfileForUser,
  hasDoctorPatientRelationship,
} from '../services/accessScope.js';
import { asyncHandler, sendCreated, sendSuccess } from '../utils/apiResponse.js';
import { generateCode } from '../utils/codeGenerator.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../utils/errors.js';
import { parsePagination } from '../utils/pagination.js';
import { patientUpdateSchema } from '../validators/domainValidators.js';

const router = Router();
router.use(authenticate);

// List patients (staff/clinical/admin only - patients cannot list other patients)
router.get(
  '/',
  authorize(
    ...ADMIN_ROLES,
    ROLES.DOCTOR,
    ROLES.NURSE,
    ROLES.RECEPTIONIST,
    ROLES.LAB_TECH,
    ROLES.PHARMACIST,
    ROLES.BILLING_STAFF,
  ),
  asyncHandler(async (req, res) => {
    const { page, limit, skip, search } = parsePagination(req);
    const patients = await Patient.find({ isActive: true })
      .populate('userId', 'firstName lastName email phone isActive')
      .sort({ createdAt: -1 })
      .lean();

    const filtered = search
      ? patients.filter((p: any) => {
          const text = `${p.patientCode} ${p.userId?.firstName || ''} ${p.userId?.lastName || ''} ${p.userId?.email || ''}`.toLowerCase();
          return text.includes(search.toLowerCase());
        })
      : patients;

    const total = filtered.length;
    return sendSuccess(res, filtered.slice(skip, skip + limit), 'Patients retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  }),
);

// Patient self profile
router.get(
  '/me',
  authorize(ROLES.PATIENT),
  asyncHandler(async (req, res) => {
    const patient = await Patient.findOne({ userId: req.user!.id }).populate(
      'userId',
      'firstName lastName email phone',
    );
    if (!patient) throw new NotFoundError('Patient profile');
    const history = await MedicalHistory.findOne({ patientId: patient._id });
    return sendSuccess(res, { patient, medicalHistory: history });
  }),
);

// Receptionist or Admin registers a new walk-in patient
router.post(
  '/',
  authorize(...ADMIN_ROLES, ROLES.RECEPTIONIST),
  asyncHandler(async (req, res) => {
    const { email, password, firstName, lastName, phone, dateOfBirth, gender, bloodGroup, address, emergencyContact } =
      req.body;

    const existing = await User.findOne({ email: String(email).toLowerCase() });
    if (existing) throw new ConflictError('A user with this email already exists');

    const passwordHash = await bcrypt.hash(password || 'Patient@123', 12);
    const user = await User.create({
      email: String(email).toLowerCase(),
      passwordHash,
      role: ROLES.PATIENT,
      firstName,
      lastName,
      phone,
    });

    const patient = await Patient.create({
      userId: user._id,
      patientCode: generateCode('PAT'),
      dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : undefined,
      gender: gender || 'Prefer not to say',
      bloodGroup: bloodGroup || 'Unknown',
      address,
      emergencyContact,
    });

    await MedicalHistory.create({ patientId: patient._id, updatedBy: req.user!.id });

    await recordAuditLog({
      req,
      action: 'CREATE_PATIENT',
      resourceType: 'Patient',
      resourceId: patient._id.toString(),
      statusCode: 201,
    });

    const populated = await Patient.findById(patient._id).populate(
      'userId',
      'firstName lastName email phone',
    );
    return sendCreated(res, populated, 'Patient registered');
  }),
);

// Get full patient chart/overview (strictly ownership & assignment enforced)
router.get(
  '/:id',
  requireValidObjectId(),
  asyncHandler(async (req, res) => {
    await ensurePatientChartReadAccess(req.user!, String(req.params.id));

    const patient = await Patient.findById(req.params.id).populate(
      'userId',
      'firstName lastName email phone isActive',
    );
    if (!patient) throw new NotFoundError('Patient');

    const [medicalHistory, appointments, medicalRecords, prescriptions, labOrders, invoices, payments] =
      await Promise.all([
        MedicalHistory.findOne({ patientId: patient._id }).lean(),
        Appointment.find({ patientId: patient._id })
          .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
          .populate('departmentId', 'name')
          .sort({ appointmentDate: -1 })
          .limit(20)
          .lean(),
        MedicalRecord.find({ patientId: patient._id })
          .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
          .sort({ visitDate: -1 })
          .limit(20)
          .lean(),
        Prescription.find({ patientId: patient._id })
          .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
          .sort({ createdAt: -1 })
          .limit(20)
          .lean(),
        LaboratoryOrder.find({ patientId: patient._id })
          .populate('testId', 'name testCode category')
          .sort({ createdAt: -1 })
          .limit(20)
          .lean(),
        Invoice.find({ patientId: patient._id }).sort({ createdAt: -1 }).limit(20).lean(),
        Payment.find({ patientId: patient._id }).sort({ paidAt: -1 }).limit(20).lean(),
      ]);

    return sendSuccess(res, {
      patient,
      medicalHistory,
      appointments,
      medicalRecords,
      prescriptions,
      labOrders,
      invoices,
      payments,
    });
  }),
);

// Update patient profile (only Patient self, Receptionist, Nurse, or Admins; lab/pharmacy/billing denied)
router.patch(
  '/:id',
  authorize(...ADMIN_ROLES, ROLES.RECEPTIONIST, ROLES.NURSE, ROLES.PATIENT),
  requireValidObjectId(),
  validate({ body: patientUpdateSchema }),
  asyncHandler(async (req, res) => {
    await ensurePatientProfileWriteAccess(req.user!, String(req.params.id));
    const patient = await Patient.findById(req.params.id);
    if (!patient) throw new NotFoundError('Patient');

    const fields = ['dateOfBirth', 'gender', 'bloodGroup', 'address', 'emergencyContact', 'insuranceInfo'];
    for (const field of fields) {
      if (req.body[field] !== undefined) {
        (patient as any)[field] = req.body[field];
      }
    }
    await patient.save();

    if (req.body.firstName || req.body.lastName || req.body.phone) {
      await User.findByIdAndUpdate(patient.userId, {
        $set: {
          ...(req.body.firstName ? { firstName: req.body.firstName } : {}),
          ...(req.body.lastName ? { lastName: req.body.lastName } : {}),
          ...(req.body.phone ? { phone: req.body.phone } : {}),
        },
      });
    }

    return sendSuccess(res, patient, 'Patient profile updated');
  }),
);

// Update medical history & allergies
router.put(
  '/:id/medical-history',
  authorize(...ADMIN_ROLES, ROLES.DOCTOR, ROLES.NURSE, ROLES.PATIENT),
  requireValidObjectId(),
  asyncHandler(async (req, res) => {
    const patientId = String(req.params.id);
    if (req.user!.role === ROLES.PATIENT) {
      const self = await getPatientProfileForUser(req.user!.id);
      if (self._id.toString() !== patientId) {
        throw new ForbiddenError('Patients can only update their own medical history');
      }
    } else if (req.user!.role === ROLES.DOCTOR) {
      const doc = await getDoctorProfileForUser(req.user!.id);
      const assigned = await hasDoctorPatientRelationship(doc._id.toString(), patientId);
      if (!assigned) {
        throw new ForbiddenError('Doctors can only update medical history for assigned patients');
      }
    }

    const history = await MedicalHistory.findOneAndUpdate(
      { patientId: req.params.id },
      {
        $set: {
          allergies: req.body.allergies || [],
          chronicConditions: req.body.chronicConditions || [],
          pastSurgeries: req.body.pastSurgeries || [],
          familyHistory: req.body.familyHistory || [],
          immunizations: req.body.immunizations || [],
          smokingStatus: req.body.smokingStatus,
          alcoholUse: req.body.alcoholUse,
          updatedBy: req.user!.id,
        },
      },
      { returnDocument: 'after', upsert: true },
    );

    return sendSuccess(res, history, 'Medical history updated');
  }),
);

router.delete(
  '/:id',
  authorize(...ADMIN_ROLES),
  requireValidObjectId(),
  asyncHandler(async (req, res) => {
    const patient = await Patient.findByIdAndUpdate(
      req.params.id,
      { $set: { isActive: false } },
      { returnDocument: 'after' },
    );
    if (!patient) throw new NotFoundError('Patient');
    await User.findByIdAndUpdate(patient.userId, { $set: { isActive: false } });
    await recordAuditLog({
      req,
      action: 'DEACTIVATE_PATIENT',
      resourceType: 'Patient',
      resourceId: patient._id.toString(),
    });
    return sendSuccess(res, patient, 'Patient safely deactivated');
  }),
);

export default router;
