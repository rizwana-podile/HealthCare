import { Router } from 'express';
import { ADMIN_ROLES, ROLES } from '../constants/roles.js';
import { recordAuditLog } from '../middleware/audit.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { requireValidObjectId, validate } from '../middleware/validate.js';
import { Patient } from '../models/Patient.js';
import { Prescription } from '../models/Prescription.js';
import { PrescriptionItem } from '../models/PrescriptionItem.js';
import { getDoctorProfileForUser, getPatientProfileForUser } from '../services/accessScope.js';
import { createNotification } from '../services/notificationService.js';
import { streamPdfDocument } from '../services/pdfService.js';
import { asyncHandler, sendCreated, sendSuccess } from '../utils/apiResponse.js';
import { generateCode } from '../utils/codeGenerator.js';
import { ForbiddenError, NotFoundError } from '../utils/errors.js';
import { parsePagination } from '../utils/pagination.js';
import { prescriptionCreateSchema } from '../validators/domainValidators.js';

const router = Router();
router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req);
    const filter: Record<string, unknown> = {};

    if (req.user!.role === ROLES.PATIENT) {
      const self = await getPatientProfileForUser(req.user!.id);
      filter.patientId = self._id;
    } else if (req.user!.role === ROLES.DOCTOR) {
      const doc = await getDoctorProfileForUser(req.user!.id);
      filter.doctorId = doc._id;
    } else if (![...ADMIN_ROLES, ROLES.PHARMACIST, ROLES.NURSE].includes(req.user!.role)) {
      throw new ForbiddenError('Role cannot access prescriptions');
    }

    if (typeof req.query.status === 'string' && req.query.status) {
      filter.status = req.query.status;
    }

    const [prescriptions, total] = await Promise.all([
      Prescription.find(filter)
        .populate({ path: 'patientId', populate: { path: 'userId', select: 'firstName lastName email' } })
        .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Prescription.countDocuments(filter),
    ]);

    const ids = prescriptions.map((p) => p._id);
    const items = await PrescriptionItem.find({ prescriptionId: { $in: ids } }).lean();
    const itemsByRx = new Map<string, typeof items>();
    for (const item of items) {
      const key = item.prescriptionId.toString();
      const arr = itemsByRx.get(key) || [];
      arr.push(item);
      itemsByRx.set(key, arr);
    }

    const enriched = prescriptions.map((rx) => ({
      ...rx,
      items: itemsByRx.get(rx._id.toString()) || [],
    }));

    return sendSuccess(res, enriched, 'Prescriptions retrieved', 200, {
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
  validate({ body: prescriptionCreateSchema }),
  asyncHandler(async (req, res) => {
    let doctorId = req.body.doctorId;
    if (req.user!.role === ROLES.DOCTOR) {
      const doc = await getDoctorProfileForUser(req.user!.id);
      doctorId = doc._id.toString();
    }

    const patient = await Patient.findById(req.body.patientId);
    if (!patient) throw new NotFoundError('Patient');

    const prescription = await Prescription.create({
      prescriptionNumber: generateCode('RX'),
      patientId: patient._id,
      doctorId,
      appointmentId: req.body.appointmentId,
      medicalRecordId: req.body.medicalRecordId,
      diagnosis: req.body.diagnosis,
      generalInstructions: req.body.generalInstructions,
    });

    const createdItems = await PrescriptionItem.insertMany(
      req.body.items.map((item: any) => ({
        prescriptionId: prescription._id,
        medicineId: item.medicineId || undefined,
        medicineName: item.medicineName,
        dosage: item.dosage,
        frequency: item.frequency,
        durationDays: item.durationDays,
        quantityPrescribed: item.quantityPrescribed,
        instructions: item.instructions,
      })),
    );

    await createNotification({
      recipientId: patient.userId,
      type: 'prescription_created',
      title: 'New Prescription Issued',
      message: `Prescription ${prescription.prescriptionNumber} has been issued for ${req.body.diagnosis}.`,
    });

    await recordAuditLog({
      req,
      action: 'CREATE_PRESCRIPTION',
      resourceType: 'Prescription',
      resourceId: prescription._id.toString(),
      statusCode: 201,
    });

    return sendCreated(res, { ...prescription.toObject(), items: createdItems }, 'Prescription created');
  }),
);

router.get(
  '/:id',
  requireValidObjectId(),
  asyncHandler(async (req, res) => {
    const rx = await Prescription.findById(req.params.id)
      .populate({ path: 'patientId', populate: { path: 'userId', select: 'firstName lastName email' } })
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
      .lean();
    if (!rx) throw new NotFoundError('Prescription');

    if (req.user!.role === ROLES.PATIENT) {
      const self = await getPatientProfileForUser(req.user!.id);
      if ((rx.patientId as any)._id.toString() !== self._id.toString()) {
        throw new ForbiddenError('Access denied to prescription');
      }
    } else if (req.user!.role === ROLES.DOCTOR) {
      const doc = await getDoctorProfileForUser(req.user!.id);
      if ((rx.doctorId as any)._id.toString() !== doc._id.toString()) {
        throw new ForbiddenError('Doctors can only access prescriptions they issued');
      }
    } else if (![...ADMIN_ROLES, ROLES.PHARMACIST, ROLES.NURSE].includes(req.user!.role)) {
      throw new ForbiddenError('Role cannot access prescription details');
    }

    const items = await PrescriptionItem.find({ prescriptionId: rx._id }).lean();
    return sendSuccess(res, { ...rx, items });
  }),
);

router.patch(
  '/:id/cancel',
  authorize(ROLES.DOCTOR, ...ADMIN_ROLES),
  requireValidObjectId(),
  asyncHandler(async (req, res) => {
    const rx = await Prescription.findById(req.params.id);
    if (!rx) throw new NotFoundError('Prescription');
    if (req.user!.role === ROLES.DOCTOR) {
      const doc = await getDoctorProfileForUser(req.user!.id);
      if (rx.doctorId.toString() !== doc._id.toString()) {
        throw new ForbiddenError('Doctors may only cancel their own prescriptions');
      }
    }
    if (rx.status === 'Dispensed') {
      throw new ForbiddenError('Cannot cancel an already dispensed prescription');
    }
    rx.status = 'Cancelled';
    await rx.save();
    return sendSuccess(res, rx, 'Prescription cancelled');
  }),
);

router.get(
  '/:id/pdf',
  requireValidObjectId(),
  asyncHandler(async (req, res) => {
    const rx = await Prescription.findById(req.params.id)
      .populate({ path: 'patientId', populate: { path: 'userId', select: 'firstName lastName email' } })
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
      .lean();
    if (!rx) throw new NotFoundError('Prescription');

    if (req.user!.role === ROLES.PATIENT) {
      const self = await getPatientProfileForUser(req.user!.id);
      if ((rx.patientId as any)._id.toString() !== self._id.toString()) {
        throw new ForbiddenError('Access denied to prescription PDF');
      }
    } else if (req.user!.role === ROLES.DOCTOR) {
      const doc = await getDoctorProfileForUser(req.user!.id);
      if ((rx.doctorId as any)._id.toString() !== doc._id.toString()) {
        throw new ForbiddenError('Doctors can only download PDFs for prescriptions they issued');
      }
    } else if (![...ADMIN_ROLES, ROLES.PHARMACIST, ROLES.NURSE].includes(req.user!.role)) {
      throw new ForbiddenError('Role cannot download prescription PDFs');
    }

    const items = await PrescriptionItem.find({ prescriptionId: rx._id }).lean();
    const patientUser = (rx.patientId as any)?.userId;
    const doctorUser = (rx.doctorId as any)?.userId;

    return streamPdfDocument(
      res,
      `${rx.prescriptionNumber}.pdf`,
      `Medical Prescription — ${rx.prescriptionNumber}`,
      (doc) => {
        doc.fontSize(13).font('Helvetica-Bold').text(`Prescription: ${rx.prescriptionNumber}`);
        doc.fontSize(10).font('Helvetica').moveDown(0.5);
        doc.text(`Date: ${new Date(rx.createdAt).toLocaleDateString()}`);
        doc.text(`Patient: ${patientUser?.firstName || ''} ${patientUser?.lastName || ''} (${(rx.patientId as any)?.patientCode || ''})`);
        doc.text(`Prescribing Doctor: Dr. ${doctorUser?.firstName || ''} ${doctorUser?.lastName || ''}`);
        doc.text(`Diagnosis: ${rx.diagnosis}`);
        doc.text(`Status: ${rx.status}`);
        doc.moveDown(1);

        doc.font('Helvetica-Bold').text('Prescribed Medications:');
        doc.font('Helvetica').moveDown(0.4);
        items.forEach((item, idx) => {
          doc.text(
            `${idx + 1}. ${item.medicineName} — ${item.dosage} | ${item.frequency} | ${item.durationDays} days (Qty: ${item.quantityPrescribed})`,
          );
          if (item.instructions) {
            doc.fontSize(9).fillColor('#475569').text(`   Instructions: ${item.instructions}`).fillColor('#1e293b').fontSize(10);
          }
        });

        if (rx.generalInstructions) {
          doc.moveDown(1);
          doc.font('Helvetica-Bold').text('General Instructions:');
          doc.font('Helvetica').text(rx.generalInstructions);
        }
      },
    );
  }),
);

export default router;
