import { Router } from 'express';
import { ADMIN_ROLES, ROLES } from '../constants/roles.js';
import { recordAuditLog } from '../middleware/audit.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { requireValidObjectId, validate } from '../middleware/validate.js';
import { LaboratoryOrder } from '../models/LaboratoryOrder.js';
import { LaboratoryResult } from '../models/LaboratoryResult.js';
import { LaboratoryTest } from '../models/LaboratoryTest.js';
import { Patient } from '../models/Patient.js';
import {
  getDoctorProfileForUser,
  getPatientProfileForUser,
  hasDoctorPatientRelationship,
} from '../services/accessScope.js';
import { createNotification } from '../services/notificationService.js';
import { streamPdfDocument } from '../services/pdfService.js';
import { asyncHandler, sendCreated, sendSuccess } from '../utils/apiResponse.js';
import { generateCode } from '../utils/codeGenerator.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../utils/errors.js';
import { parsePagination } from '../utils/pagination.js';
import {
  labOrderCreateSchema,
  labOrderStatusSchema,
  labResultCreateSchema,
  labTestUpdateSchema,
} from '../validators/domainValidators.js';

const router = Router();
router.use(authenticate);

// Lab Test Catalog
router.get(
  '/tests',
  asyncHandler(async (_req, res) => {
    const tests = await LaboratoryTest.find({ isActive: true }).sort({ category: 1, name: 1 }).lean();
    return sendSuccess(res, tests, 'Laboratory test catalog retrieved');
  }),
);

router.post(
  '/tests',
  authorize(...ADMIN_ROLES, ROLES.LAB_TECH),
  asyncHandler(async (req, res) => {
    const test = await LaboratoryTest.create(req.body);
    return sendCreated(res, test, 'Laboratory test added to catalog');
  }),
);

router.patch(
  '/tests/:id',
  authorize(...ADMIN_ROLES, ROLES.LAB_TECH),
  requireValidObjectId(),
  validate({ body: labTestUpdateSchema }),
  asyncHandler(async (req, res) => {
    if (req.body.isActive !== undefined && !ADMIN_ROLES.includes(req.user!.role)) {
      throw new ForbiddenError('Only administrators can activate or deactivate laboratory tests');
    }

    const allowedFields = [
      'testCode',
      'name',
      'category',
      'sampleType',
      'normalRange',
      'unit',
      'price',
      'turnaroundHours',
      'description',
      ...(ADMIN_ROLES.includes(req.user!.role) ? ['isActive'] : []),
    ];

    const updates: Record<string, unknown> = {};
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }

    const test = await LaboratoryTest.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { returnDocument: 'after', runValidators: true },
    );
    if (!test) throw new NotFoundError('Laboratory test');
    return sendSuccess(res, test, 'Laboratory test updated');
  }),
);

router.delete(
  '/tests/:id',
  authorize(...ADMIN_ROLES),
  requireValidObjectId(),
  asyncHandler(async (req, res) => {
    const test = await LaboratoryTest.findByIdAndUpdate(
      req.params.id,
      { $set: { isActive: false } },
      { returnDocument: 'after' },
    );
    if (!test) throw new NotFoundError('Laboratory test');
    return sendSuccess(res, test, 'Laboratory test deactivated');
  }),
);

// Lab Orders
router.get(
  '/orders',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req);
    const filter: Record<string, unknown> = {};

    if (req.user!.role === ROLES.PATIENT) {
      const self = await getPatientProfileForUser(req.user!.id);
      filter.patientId = self._id;
    } else if (req.user!.role === ROLES.DOCTOR) {
      const doc = await getDoctorProfileForUser(req.user!.id);
      filter.doctorId = doc._id;
    } else if (![...ADMIN_ROLES, ROLES.LAB_TECH, ROLES.NURSE].includes(req.user!.role)) {
      throw new ForbiddenError('Role cannot access laboratory orders');
    }

    if (typeof req.query.status === 'string' && req.query.status) {
      filter.status = req.query.status;
    }

    const [orders, total] = await Promise.all([
      LaboratoryOrder.find(filter)
        .populate({ path: 'patientId', populate: { path: 'userId', select: 'firstName lastName email' } })
        .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
        .populate('testId', 'testCode name category sampleType normalRange unit price')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      LaboratoryOrder.countDocuments(filter),
    ]);

    const orderIds = orders.map((o) => o._id);
    const results = await LaboratoryResult.find({ orderId: { $in: orderIds } }).lean();
    const resultByOrder = new Map(results.map((r) => [r.orderId.toString(), r]));

    const enriched = orders.map((o) => ({
      ...o,
      result: resultByOrder.get(o._id.toString()) || null,
    }));

    return sendSuccess(res, enriched, 'Laboratory orders retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  }),
);

router.post(
  '/orders',
  authorize(ROLES.DOCTOR, ...ADMIN_ROLES, ROLES.LAB_TECH),
  validate({ body: labOrderCreateSchema }),
  asyncHandler(async (req, res) => {
    let doctorId: string | undefined;
    if (req.user!.role === ROLES.DOCTOR) {
      const doc = await getDoctorProfileForUser(req.user!.id);
      doctorId = doc._id.toString();
    }

    const [patient, test] = await Promise.all([
      Patient.findById(req.body.patientId),
      LaboratoryTest.findById(req.body.testId),
    ]);
    if (!patient) throw new NotFoundError('Patient');
    if (!test) throw new NotFoundError('Laboratory test');

    const order = await LaboratoryOrder.create({
      orderNumber: generateCode('LAB'),
      patientId: patient._id,
      doctorId,
      appointmentId: req.body.appointmentId,
      testId: test._id,
      priority: req.body.priority,
      clinicalNotes: req.body.clinicalNotes,
      orderedBy: req.user!.id,
    });

    await recordAuditLog({
      req,
      action: 'CREATE_LAB_ORDER',
      resourceType: 'LaboratoryOrder',
      resourceId: order._id.toString(),
      statusCode: 201,
    });

    return sendCreated(res, order, 'Laboratory test ordered');
  }),
);

router.patch(
  '/orders/:id/status',
  authorize(ROLES.LAB_TECH, ...ADMIN_ROLES, ROLES.NURSE),
  requireValidObjectId(),
  validate({ body: labOrderStatusSchema }),
  asyncHandler(async (req, res) => {
    const order = await LaboratoryOrder.findById(req.params.id);
    if (!order) throw new NotFoundError('Laboratory order');

    order.status = req.body.status;
    if (req.body.status === 'Sample Collected') {
      order.sampleCollectedBy = req.user!.id as any;
      order.sampleCollectedAt = new Date();
    }
    await order.save();

    return sendSuccess(res, order, `Lab order updated to ${req.body.status}`);
  }),
);

router.post(
  '/results',
  authorize(ROLES.LAB_TECH, ...ADMIN_ROLES),
  validate({ body: labResultCreateSchema }),
  asyncHandler(async (req, res) => {
    const order = await LaboratoryOrder.findById(req.body.orderId).populate('testId');
    if (!order) throw new NotFoundError('Laboratory order');

    const existing = await LaboratoryResult.findOne({ orderId: order._id });
    if (existing) throw new ConflictError('Result already recorded for this lab order');

    const result = await LaboratoryResult.create({
      orderId: order._id,
      patientId: order.patientId,
      technicianId: req.user!.id,
      resultValue: req.body.resultValue,
      unit: req.body.unit || (order.testId as any)?.unit,
      referenceRange: req.body.referenceRange || (order.testId as any)?.normalRange,
      isAbnormal: req.body.isAbnormal,
      findings: req.body.findings,
    });

    order.status = 'Completed';
    await order.save();

    const patient = await Patient.findById(order.patientId);
    if (patient) {
      await createNotification({
        recipientId: patient.userId,
        type: 'lab_report_ready',
        title: 'Laboratory Report Available',
        message: `Your lab report for order ${order.orderNumber} is ready to view.`,
      });
    }

    await recordAuditLog({
      req,
      action: 'SUBMIT_LAB_RESULT',
      resourceType: 'LaboratoryResult',
      resourceId: result._id.toString(),
      statusCode: 201,
    });

    return sendCreated(res, result, 'Laboratory result recorded');
  }),
);

router.get(
  '/orders/:id/pdf',
  requireValidObjectId(),
  asyncHandler(async (req, res) => {
    const order = await LaboratoryOrder.findById(req.params.id)
      .populate({ path: 'patientId', populate: { path: 'userId', select: 'firstName lastName' } })
      .populate('testId')
      .lean();
    if (!order) throw new NotFoundError('Laboratory order');

    if (req.user!.role === ROLES.PATIENT) {
      const self = await getPatientProfileForUser(req.user!.id);
      if ((order.patientId as any)._id.toString() !== self._id.toString()) {
        throw new ForbiddenError('Access denied to lab report');
      }
    } else if (req.user!.role === ROLES.DOCTOR) {
      const doc = await getDoctorProfileForUser(req.user!.id);
      const isOrderDoctor = Boolean(order.doctorId && order.doctorId.toString() === doc._id.toString());
      const hasCareRel = await hasDoctorPatientRelationship(
        doc._id.toString(),
        (order.patientId as any)._id.toString(),
      );
      if (!isOrderDoctor && !hasCareRel) {
        throw new ForbiddenError(
          'Doctors can only download lab reports for their own orders or assigned patients',
        );
      }
    } else if (![...ADMIN_ROLES, ROLES.LAB_TECH, ROLES.NURSE].includes(req.user!.role)) {
      throw new ForbiddenError('Role cannot download laboratory reports');
    }

    const result = await LaboratoryResult.findOne({ orderId: order._id }).lean();
    const patientUser = (order.patientId as any)?.userId;
    const test = order.testId as any;

    return streamPdfDocument(
      res,
      `${order.orderNumber}.pdf`,
      `Laboratory Report — ${order.orderNumber}`,
      (doc) => {
        doc.fontSize(13).font('Helvetica-Bold').text(`Lab Order: ${order.orderNumber}`);
        doc.fontSize(10).font('Helvetica').moveDown(0.5);
        doc.text(`Patient: ${patientUser?.firstName || ''} ${patientUser?.lastName || ''}`);
        doc.text(`Test: ${test?.name || ''} (${test?.testCode || ''}) — ${test?.category || ''}`);
        doc.text(`Sample Type: ${test?.sampleType || 'N/A'} | Priority: ${order.priority}`);
        doc.text(`Order Status: ${order.status}`);
        doc.moveDown(1);

        if (result) {
          doc.font('Helvetica-Bold').text('Test Result Summary:');
          doc.font('Helvetica').moveDown(0.4);
          doc.text(`Observed Value: ${result.resultValue} ${result.unit || ''}`);
          doc.text(`Reference Range: ${result.referenceRange || test?.normalRange || 'N/A'}`);
          doc.text(`Flag: ${result.isAbnormal ? 'Abnormal (Review Recommended)' : 'Within Reference Range'}`);
          doc.text(`Findings: ${result.findings}`);
          doc.moveDown(0.8);
          doc.fontSize(9).fillColor('#64748b').text(result.disclaimer);
        } else {
          doc.text('Result pending laboratory verification.');
        }
      },
    );
  }),
);

export default router;
