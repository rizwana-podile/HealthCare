import { Router } from 'express';
import { ADMIN_ROLES, ROLES } from '../constants/roles.js';
import { recordAuditLog } from '../middleware/audit.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { requireValidObjectId, validate } from '../middleware/validate.js';
import { Appointment } from '../models/Appointment.js';
import { MedicalRecord } from '../models/MedicalRecord.js';
import { getDoctorProfileForUser, getPatientProfileForUser } from '../services/accessScope.js';
import { asyncHandler, sendCreated, sendSuccess } from '../utils/apiResponse.js';
import { generateCode } from '../utils/codeGenerator.js';
import { ForbiddenError, NotFoundError } from '../utils/errors.js';
import { parsePagination } from '../utils/pagination.js';
import { medicalRecordCreateSchema } from '../validators/domainValidators.js';

const router = Router();
router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req);
    const filter: Record<string, unknown> = {};

    if (req.user!.role === ROLES.PATIENT) {
      const patient = await getPatientProfileForUser(req.user!.id);
      filter.patientId = patient._id;
    } else if (req.user!.role === ROLES.DOCTOR) {
      const doctor = await getDoctorProfileForUser(req.user!.id);
      filter.doctorId = doctor._id;
    } else if (![...ADMIN_ROLES, ROLES.NURSE].includes(req.user!.role)) {
      throw new ForbiddenError('Role not authorized to view medical records');
    }

    if (typeof req.query.patientId === 'string' && req.query.patientId && req.user!.role !== ROLES.PATIENT) {
      filter.patientId = req.query.patientId;
    }

    const [records, total] = await Promise.all([
      MedicalRecord.find(filter)
        .populate({ path: 'patientId', populate: { path: 'userId', select: 'firstName lastName email' } })
        .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
        .sort({ visitDate: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      MedicalRecord.countDocuments(filter),
    ]);

    return sendSuccess(res, records, 'Medical records retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  }),
);

router.post(
  '/',
  authorize(ROLES.DOCTOR, ...ADMIN_ROLES),
  validate({ body: medicalRecordCreateSchema }),
  asyncHandler(async (req, res) => {
    let doctorId = req.body.doctorId;
    if (req.user!.role === ROLES.DOCTOR) {
      const doc = await getDoctorProfileForUser(req.user!.id);
      doctorId = doc._id.toString();
    }

    const record = await MedicalRecord.create({
      recordNumber: generateCode('REC'),
      patientId: req.body.patientId,
      doctorId,
      appointmentId: req.body.appointmentId,
      chiefComplaint: req.body.chiefComplaint,
      vitals: req.body.vitals,
      diagnosis: req.body.diagnosis,
      icdCode: req.body.icdCode,
      treatmentPlan: req.body.treatmentPlan,
      consultationNotes: req.body.consultationNotes,
      followUpDate: req.body.followUpDate ? new Date(req.body.followUpDate) : undefined,
    });

    if (req.body.appointmentId) {
      await Appointment.findByIdAndUpdate(req.body.appointmentId, {
        $set: { status: 'Completed' },
      });
    }

    await recordAuditLog({
      req,
      action: 'CREATE_MEDICAL_RECORD',
      resourceType: 'MedicalRecord',
      resourceId: record._id.toString(),
      statusCode: 201,
    });

    return sendCreated(res, record, 'Clinical consultation record created');
  }),
);

router.get(
  '/:id',
  requireValidObjectId(),
  asyncHandler(async (req, res) => {
    const record = await MedicalRecord.findById(req.params.id)
      .populate({ path: 'patientId', populate: { path: 'userId', select: 'firstName lastName' } })
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } });
    if (!record) throw new NotFoundError('Medical record');

    if (req.user!.role === ROLES.PATIENT) {
      const self = await getPatientProfileForUser(req.user!.id);
      if (record.patientId._id.toString() !== self._id.toString()) {
        throw new ForbiddenError('Cannot view another patient medical record');
      }
    } else if (![...ADMIN_ROLES, ROLES.DOCTOR, ROLES.NURSE].includes(req.user!.role)) {
      throw new ForbiddenError('Insufficient permissions');
    }

    return sendSuccess(res, record);
  }),
);

router.patch(
  '/:id',
  authorize(ROLES.DOCTOR, ...ADMIN_ROLES),
  requireValidObjectId(),
  asyncHandler(async (req, res) => {
    const record = await MedicalRecord.findById(req.params.id);
    if (!record) throw new NotFoundError('Medical record');

    if (req.user!.role === ROLES.DOCTOR) {
      const doc = await getDoctorProfileForUser(req.user!.id);
      if (record.doctorId.toString() !== doc._id.toString()) {
        throw new ForbiddenError('Doctors may only update consultation records they created');
      }
    }

    const fields = ['diagnosis', 'icdCode', 'treatmentPlan', 'consultationNotes', 'followUpDate', 'vitals'];
    for (const f of fields) {
      if (req.body[f] !== undefined) {
        (record as any)[f] = req.body[f];
      }
    }
    await record.save();
    return sendSuccess(res, record, 'Medical record updated');
  }),
);

export default router;
