import { Router } from 'express';
import { ADMIN_ROLES, ROLES } from '../constants/roles.js';
import { recordAuditLog } from '../middleware/audit.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { requireValidObjectId, validate } from '../middleware/validate.js';
import { Admission } from '../models/Admission.js';
import { Bed } from '../models/Bed.js';
import { Patient } from '../models/Patient.js';
import { Room } from '../models/Room.js';
import { Ward } from '../models/Ward.js';
import { getPatientProfileForUser } from '../services/accessScope.js';
import { createNotification } from '../services/notificationService.js';
import { streamPdfDocument } from '../services/pdfService.js';
import { asyncHandler, sendCreated, sendSuccess } from '../utils/apiResponse.js';
import { generateCode } from '../utils/codeGenerator.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../utils/errors.js';
import { admissionCreateSchema } from '../validators/domainValidators.js';

const router = Router();
router.use(authenticate);

// Wards, Rooms, Beds inventory & occupancy
router.get(
  '/beds',
  authorize(...ADMIN_ROLES, ROLES.DOCTOR, ROLES.NURSE, ROLES.RECEPTIONIST),
  asyncHandler(async (_req, res) => {
    const [wards, rooms, beds] = await Promise.all([
      Ward.find({ isActive: true }).sort({ name: 1 }).lean(),
      Room.find({ isActive: true }).populate('wardId', 'name code wardType').lean(),
      Bed.find({ isActive: true })
        .populate('wardId', 'name code wardType')
        .populate('roomId', 'roomNumber roomType dailyRate')
        .populate({
          path: 'currentAdmissionId',
          populate: {
            path: 'patientId',
            populate: { path: 'userId', select: 'firstName lastName' },
          },
        })
        .sort({ bedNumber: 1 })
        .lean(),
    ]);

    const totalBeds = beds.length;
    const occupiedBeds = beds.filter((b) => b.status === 'Occupied').length;
    const availableBeds = beds.filter((b) => b.status === 'Available').length;

    return sendSuccess(res, {
      wards,
      rooms,
      beds,
      occupancy: {
        totalBeds,
        occupiedBeds,
        availableBeds,
        occupancyRate: totalBeds > 0 ? Number(((occupiedBeds / totalBeds) * 100).toFixed(1)) : 0,
      },
    });
  }),
);

router.post(
  '/wards',
  authorize(...ADMIN_ROLES),
  asyncHandler(async (req, res) => {
    const ward = await Ward.create(req.body);
    return sendCreated(res, ward, 'Ward created');
  }),
);

router.post(
  '/rooms',
  authorize(...ADMIN_ROLES),
  asyncHandler(async (req, res) => {
    const room = await Room.create(req.body);
    return sendCreated(res, room, 'Room created');
  }),
);

router.post(
  '/beds',
  authorize(...ADMIN_ROLES),
  asyncHandler(async (req, res) => {
    const room = await Room.findById(req.body.roomId);
    if (!room) throw new NotFoundError('Room');
    const bed = await Bed.create({
      bedNumber: req.body.bedNumber,
      roomId: room._id,
      wardId: room.wardId,
      status: 'Available',
    });
    return sendCreated(res, bed, 'Bed created');
  }),
);

router.patch(
  '/beds/:id',
  authorize(...ADMIN_ROLES, ROLES.NURSE),
  requireValidObjectId(),
  asyncHandler(async (req, res) => {
    const bed = await Bed.findById(req.params.id);
    if (!bed) throw new NotFoundError('Bed');
    if (bed.status === 'Occupied' && req.body.status && req.body.status !== 'Occupied') {
      throw new ConflictError('Cannot change status of an occupied bed; discharge or transfer patient first');
    }
    if (req.body.status) bed.status = req.body.status;
    if (typeof req.body.isActive === 'boolean' && ADMIN_ROLES.includes(req.user!.role)) {
      bed.isActive = req.body.isActive;
    }
    await bed.save();
    return sendSuccess(res, bed, 'Bed updated');
  }),
);

// List admissions
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter: Record<string, unknown> = {};
    if (req.user!.role === ROLES.PATIENT) {
      const self = await getPatientProfileForUser(req.user!.id);
      filter.patientId = self._id;
    } else if (![...ADMIN_ROLES, ROLES.DOCTOR, ROLES.NURSE, ROLES.RECEPTIONIST, ROLES.BILLING_STAFF].includes(req.user!.role)) {
      throw new ForbiddenError('Role cannot view inpatient admissions');
    }

    if (typeof req.query.status === 'string' && req.query.status) {
      filter.status = req.query.status;
    }

    const admissions = await Admission.find(filter)
      .populate({ path: 'patientId', populate: { path: 'userId', select: 'firstName lastName email' } })
      .populate({ path: 'admittingDoctorId', populate: { path: 'userId', select: 'firstName lastName' } })
      .populate('wardId', 'name code wardType')
      .populate('roomId', 'roomNumber roomType dailyRate')
      .populate('bedId', 'bedNumber status')
      .sort({ admissionDate: -1 })
      .lean();

    return sendSuccess(res, admissions, 'Admissions retrieved');
  }),
);

// Admit patient & atomically allocate available bed
router.post(
  '/',
  authorize(...ADMIN_ROLES, ROLES.DOCTOR, ROLES.NURSE, ROLES.RECEPTIONIST),
  validate({ body: admissionCreateSchema }),
  asyncHandler(async (req, res) => {
    const patient = await Patient.findById(req.body.patientId);
    if (!patient) throw new NotFoundError('Patient');

    const activeAdmission = await Admission.findOne({
      patientId: patient._id,
      status: { $in: ['Admitted', 'Transferred'] },
    });
    if (activeAdmission) {
      throw new ConflictError('Patient already has an active inpatient admission');
    }

    // Atomic conditional update prevents race-condition double allocation of a bed
    const allocatedBed = await Bed.findOneAndUpdate(
      { _id: req.body.bedId, status: 'Available', isActive: true },
      { $set: { status: 'Occupied' } },
      { returnDocument: 'after' },
    );
    if (!allocatedBed) {
      throw new ConflictError('Selected bed is not available for allocation');
    }

    const admission = await Admission.create({
      admissionNumber: generateCode('ADM'),
      patientId: patient._id,
      admittingDoctorId: req.body.admittingDoctorId,
      wardId: allocatedBed.wardId,
      roomId: allocatedBed.roomId,
      bedId: allocatedBed._id,
      admissionReason: req.body.admissionReason,
      admittedBy: req.user!.id,
    });

    allocatedBed.currentAdmissionId = admission._id as any;
    await allocatedBed.save();

    await createNotification({
      recipientId: patient.userId,
      type: 'admission_update',
      title: 'Inpatient Admission Confirmed',
      message: `Admission ${admission.admissionNumber} confirmed. Bed ${allocatedBed.bedNumber} allocated.`,
    });

    await recordAuditLog({
      req,
      action: 'ADMIT_PATIENT',
      resourceType: 'Admission',
      resourceId: admission._id.toString(),
      statusCode: 201,
    });

    return sendCreated(res, admission, 'Patient admitted and bed allocated');
  }),
);

// Transfer patient to another available bed
router.post(
  '/:id/transfer',
  authorize(...ADMIN_ROLES, ROLES.DOCTOR, ROLES.NURSE),
  requireValidObjectId(),
  asyncHandler(async (req, res) => {
    const admission = await Admission.findById(req.params.id);
    if (!admission) throw new NotFoundError('Admission');
    if (admission.status === 'Discharged') {
      throw new ConflictError('Cannot transfer a discharged patient');
    }

    const targetBed = await Bed.findOneAndUpdate(
      { _id: req.body.targetBedId, status: 'Available', isActive: true },
      { $set: { status: 'Occupied', currentAdmissionId: admission._id } },
      { returnDocument: 'after' },
    );
    if (!targetBed) {
      throw new ConflictError('Target bed is occupied or unavailable');
    }

    const previousBedId = admission.bedId;
    await Bed.findByIdAndUpdate(previousBedId, {
      $set: { status: 'Available' },
      $unset: { currentAdmissionId: 1 },
    });

    admission.transferHistory.push({
      fromBedId: previousBedId,
      toBedId: targetBed._id as any,
      transferredAt: new Date(),
      reason: req.body.reason,
      transferredBy: req.user!.id as any,
    });
    admission.wardId = targetBed.wardId;
    admission.roomId = targetBed.roomId;
    admission.bedId = targetBed._id as any;
    admission.status = 'Transferred';
    await admission.save();

    return sendSuccess(res, admission, 'Patient transferred to new bed');
  }),
);

// Discharge patient & release bed
router.post(
  '/:id/discharge',
  authorize(...ADMIN_ROLES, ROLES.DOCTOR, ROLES.NURSE),
  requireValidObjectId(),
  asyncHandler(async (req, res) => {
    const admission = await Admission.findById(req.params.id);
    if (!admission) throw new NotFoundError('Admission');
    if (admission.status === 'Discharged') {
      throw new ConflictError('Patient has already been discharged');
    }

    admission.status = 'Discharged';
    admission.dischargeDate = new Date();
    admission.dischargeSummary = req.body.dischargeSummary || 'Discharged in stable condition.';
    admission.dischargedBy = req.user!.id as any;
    await admission.save();

    await Bed.findByIdAndUpdate(admission.bedId, {
      $set: { status: 'Available' },
      $unset: { currentAdmissionId: 1 },
    });

    const patient = await Patient.findById(admission.patientId);
    if (patient) {
      await createNotification({
        recipientId: patient.userId,
        type: 'discharge_update',
        title: 'Discharge Summary Ready',
        message: `You have been discharged under admission ${admission.admissionNumber}.`,
      });
    }

    await recordAuditLog({
      req,
      action: 'DISCHARGE_PATIENT',
      resourceType: 'Admission',
      resourceId: admission._id.toString(),
    });

    return sendSuccess(res, admission, 'Patient discharged and bed released');
  }),
);

// Discharge summary PDF
router.get(
  '/:id/discharge-pdf',
  requireValidObjectId(),
  asyncHandler(async (req, res) => {
    const admission = await Admission.findById(req.params.id)
      .populate({ path: 'patientId', populate: { path: 'userId', select: 'firstName lastName' } })
      .populate({ path: 'admittingDoctorId', populate: { path: 'userId', select: 'firstName lastName' } })
      .populate('wardId', 'name')
      .populate('bedId', 'bedNumber')
      .lean();
    if (!admission) throw new NotFoundError('Admission');

    if (req.user!.role === ROLES.PATIENT) {
      const self = await getPatientProfileForUser(req.user!.id);
      if ((admission.patientId as any)._id.toString() !== self._id.toString()) {
        throw new ForbiddenError('Access denied');
      }
    } else if (
      ![...ADMIN_ROLES, ROLES.DOCTOR, ROLES.NURSE, ROLES.RECEPTIONIST, ROLES.BILLING_STAFF].includes(
        req.user!.role,
      )
    ) {
      throw new ForbiddenError('Role cannot download discharge summaries');
    }

    const patientUser = (admission.patientId as any)?.userId;
    const doctorUser = (admission.admittingDoctorId as any)?.userId;

    return streamPdfDocument(
      res,
      `${admission.admissionNumber}-discharge.pdf`,
      `Inpatient Discharge Summary — ${admission.admissionNumber}`,
      (doc) => {
        doc.fontSize(13).font('Helvetica-Bold').text(`Admission: ${admission.admissionNumber}`);
        doc.fontSize(10).font('Helvetica').moveDown(0.5);
        doc.text(`Patient: ${patientUser?.firstName || ''} ${patientUser?.lastName || ''}`);
        doc.text(`Attending Doctor: Dr. ${doctorUser?.firstName || ''} ${doctorUser?.lastName || ''}`);
        doc.text(`Ward / Bed: ${(admission.wardId as any)?.name || ''} / ${(admission.bedId as any)?.bedNumber || ''}`);
        doc.text(`Admitted: ${new Date(admission.admissionDate).toLocaleString()}`);
        doc.text(
          `Discharged: ${admission.dischargeDate ? new Date(admission.dischargeDate).toLocaleString() : 'Still Admitted'}`,
        );
        doc.moveDown(1);
        doc.font('Helvetica-Bold').text('Admission Reason:');
        doc.font('Helvetica').text(admission.admissionReason);
        doc.moveDown(0.6);
        doc.font('Helvetica-Bold').text('Discharge Summary:');
        doc.font('Helvetica').text(admission.dischargeSummary || 'Pending discharge summary.');
      },
    );
  }),
);

export default router;
