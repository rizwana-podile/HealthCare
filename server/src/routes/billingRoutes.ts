import { Router } from 'express';
import { ADMIN_ROLES, ROLES } from '../constants/roles.js';
import { verifyPaymentWithBackend } from '../integrations/paymentGatewayIntegration.js';
import { recordAuditLog } from '../middleware/audit.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { requireValidObjectId, validate } from '../middleware/validate.js';
import { HospitalSettings } from '../models/HospitalSettings.js';
import { Invoice } from '../models/Invoice.js';
import { Patient } from '../models/Patient.js';
import { Payment } from '../models/Payment.js';
import { getPatientProfileForUser } from '../services/accessScope.js';
import { createNotification } from '../services/notificationService.js';
import { streamPdfDocument } from '../services/pdfService.js';
import { asyncHandler, sendCreated, sendSuccess } from '../utils/apiResponse.js';
import { generateCode } from '../utils/codeGenerator.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../utils/errors.js';
import { parsePagination } from '../utils/pagination.js';
import { invoiceCreateSchema, paymentCreateSchema } from '../validators/domainValidators.js';

const router = Router();
router.use(authenticate);

// List invoices
router.get(
  '/invoices',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req);
    const filter: Record<string, unknown> = {};

    if (req.user!.role === ROLES.PATIENT) {
      const self = await getPatientProfileForUser(req.user!.id);
      filter.patientId = self._id;
    } else if (![...ADMIN_ROLES, ROLES.BILLING_STAFF, ROLES.RECEPTIONIST].includes(req.user!.role)) {
      throw new ForbiddenError('Role cannot access billing invoices');
    }

    if (typeof req.query.status === 'string' && req.query.status) {
      filter.status = req.query.status;
    }

    const [invoices, total] = await Promise.all([
      Invoice.find(filter)
        .populate({ path: 'patientId', populate: { path: 'userId', select: 'firstName lastName email' } })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Invoice.countDocuments(filter),
    ]);

    return sendSuccess(res, invoices, 'Invoices retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  }),
);

// Create invoice
router.post(
  '/invoices',
  authorize(...ADMIN_ROLES, ROLES.BILLING_STAFF, ROLES.RECEPTIONIST),
  validate({ body: invoiceCreateSchema }),
  asyncHandler(async (req, res) => {
    const patient = await Patient.findById(req.body.patientId);
    if (!patient) throw new NotFoundError('Patient');

    const settings = await HospitalSettings.findOne({ singletonKey: 'GLOBAL_SETTINGS' }).lean();
    const taxRate = req.body.taxRate ?? settings?.taxRatePercent ?? 5;

    const items = req.body.items.map((item: any) => ({
      ...item,
      total: Number((item.quantity * item.unitPrice).toFixed(2)),
    }));
    const subtotal = Number(items.reduce((s: number, i: any) => s + i.total, 0).toFixed(2));

    const discountAmount = Number((req.body.discountAmount || 0).toFixed(2));
    if (discountAmount > subtotal) {
      throw new BadRequestError('Discount cannot exceed subtotal');
    }
    if (discountAmount > 0 && !ADMIN_ROLES.includes(req.user!.role) && discountAmount > subtotal * 0.25) {
      throw new ForbiddenError('Discounts above 25% require Hospital Administrator authorization');
    }

    const taxable = Math.max(0, subtotal - discountAmount);
    const taxAmount = Number(((taxable * taxRate) / 100).toFixed(2));
    const totalAmount = Number((taxable + taxAmount).toFixed(2));

    const invoice = await Invoice.create({
      invoiceNumber: generateCode('INV'),
      patientId: patient._id,
      appointmentId: req.body.appointmentId,
      admissionId: req.body.admissionId,
      items,
      subtotal,
      discountAmount,
      discountReason: req.body.discountReason,
      discountAuthorizedBy: discountAmount > 0 ? req.user!.id : undefined,
      taxRate,
      taxAmount,
      totalAmount,
      paidAmount: 0,
      balanceDue: totalAmount,
      status: 'Issued',
      dueDate: req.body.dueDate ? new Date(req.body.dueDate) : new Date(Date.now() + 7 * 86400000),
      createdBy: req.user!.id,
    });

    await recordAuditLog({
      req,
      action: 'CREATE_INVOICE',
      resourceType: 'Invoice',
      resourceId: invoice._id.toString(),
      statusCode: 201,
    });

    return sendCreated(res, invoice, 'Invoice generated');
  }),
);

// Invoice PDF download
router.get(
  '/invoices/:id/pdf',
  requireValidObjectId(),
  asyncHandler(async (req, res) => {
    const invoice = await Invoice.findById(req.params.id)
      .populate({ path: 'patientId', populate: { path: 'userId', select: 'firstName lastName email' } })
      .lean();
    if (!invoice) throw new NotFoundError('Invoice');

    if (req.user!.role === ROLES.PATIENT) {
      const self = await getPatientProfileForUser(req.user!.id);
      if ((invoice.patientId as any)._id.toString() !== self._id.toString()) {
        throw new ForbiddenError('Access denied to invoice PDF');
      }
    } else if (![...ADMIN_ROLES, ROLES.BILLING_STAFF, ROLES.RECEPTIONIST].includes(req.user!.role)) {
      throw new ForbiddenError('Role cannot download billing invoice PDFs');
    }

    const patientUser = (invoice.patientId as any)?.userId;

    return streamPdfDocument(
      res,
      `${invoice.invoiceNumber}.pdf`,
      `Billing Invoice — ${invoice.invoiceNumber}`,
      (doc) => {
        doc.fontSize(13).font('Helvetica-Bold').text(`Invoice: ${invoice.invoiceNumber}`);
        doc.fontSize(10).font('Helvetica').moveDown(0.5);
        doc.text(`Patient: ${patientUser?.firstName || ''} ${patientUser?.lastName || ''} (${(invoice.patientId as any)?.patientCode || ''})`);
        doc.text(`Status: ${invoice.status} | Due Date: ${new Date(invoice.dueDate).toLocaleDateString()}`);
        doc.moveDown(1);

        doc.font('Helvetica-Bold').text('Line Items:');
        doc.font('Helvetica').moveDown(0.3);
        invoice.items.forEach((item, idx) => {
          doc.text(
            `${idx + 1}. [${item.category}] ${item.description} — ${item.quantity} x $${item.unitPrice.toFixed(2)} = $${item.total.toFixed(2)}`,
          );
        });

        doc.moveDown(1);
        doc.text(`Subtotal: $${invoice.subtotal.toFixed(2)}`);
        doc.text(`Discount: -$${invoice.discountAmount.toFixed(2)}`);
        doc.text(`Tax (${invoice.taxRate}%): $${invoice.taxAmount.toFixed(2)}`);
        doc.font('Helvetica-Bold').text(`Total Amount: $${invoice.totalAmount.toFixed(2)}`);
        doc.font('Helvetica').text(`Paid Amount: $${invoice.paidAmount.toFixed(2)}`);
        doc.font('Helvetica-Bold').text(`Balance Due: $${invoice.balanceDue.toFixed(2)}`);
      },
    );
  }),
);

// List payments
router.get(
  '/payments',
  asyncHandler(async (req, res) => {
    const filter: Record<string, unknown> = {};
    if (req.user!.role === ROLES.PATIENT) {
      const self = await getPatientProfileForUser(req.user!.id);
      filter.patientId = self._id;
    } else if (![...ADMIN_ROLES, ROLES.BILLING_STAFF, ROLES.RECEPTIONIST].includes(req.user!.role)) {
      throw new ForbiddenError('Role cannot view payments');
    }

    const payments = await Payment.find(filter)
      .populate('invoiceId', 'invoiceNumber totalAmount status')
      .populate({ path: 'patientId', populate: { path: 'userId', select: 'firstName lastName' } })
      .sort({ paidAt: -1 })
      .limit(100)
      .lean();

    return sendSuccess(res, payments, 'Payments retrieved');
  }),
);

// Record & backend-verify payment
router.post(
  '/payments',
  authorize(...ADMIN_ROLES, ROLES.BILLING_STAFF, ROLES.RECEPTIONIST, ROLES.PATIENT),
  validate({ body: paymentCreateSchema }),
  asyncHandler(async (req, res) => {
    const invoice = await Invoice.findById(req.body.invoiceId);
    if (!invoice) throw new NotFoundError('Invoice');

    if (req.user!.role === ROLES.PATIENT) {
      const self = await getPatientProfileForUser(req.user!.id);
      if (invoice.patientId.toString() !== self._id.toString()) {
        throw new ForbiddenError('Patients can only pay their own invoices');
      }
      if (['Cash', 'UPI'].includes(req.body.method)) {
        throw new ForbiddenError('Desk Cash/UPI payments must be verified by billing or reception staff');
      }
    }

    if (invoice.status === 'Paid' || invoice.status === 'Void' || invoice.balanceDue <= 0) {
      throw new BadRequestError(`Invoice ${invoice.invoiceNumber} has no payable balance`);
    }

    if (req.body.amount > invoice.balanceDue) {
      throw new BadRequestError(`Payment amount exceeds balance due ($${invoice.balanceDue.toFixed(2)})`);
    }

    const verification = verifyPaymentWithBackend({
      paymentMethod: req.body.method,
      amount: req.body.amount,
      gatewayTransactionId: req.body.gatewayTransactionId,
      gatewaySignature: req.body.gatewaySignature,
    });

    if (!verification.verified) {
      await Payment.create({
        paymentNumber: generateCode('PAY'),
        invoiceId: invoice._id,
        patientId: invoice.patientId,
        amount: req.body.amount,
        method: req.body.method,
        gatewayProvider: verification.provider,
        gatewayTransactionId: req.body.gatewayTransactionId,
        verificationStatus: 'Failed',
        processedBy: req.user!.id,
      });
      throw new BadRequestError(verification.reason || 'Backend payment verification failed');
    }

    const payment = await Payment.create({
      paymentNumber: generateCode('PAY'),
      invoiceId: invoice._id,
      patientId: invoice.patientId,
      amount: req.body.amount,
      method: req.body.method,
      gatewayProvider: verification.provider,
      gatewayTransactionId: verification.transactionId,
      verificationStatus: 'Verified',
      processedBy: req.user!.id,
    });

    invoice.paidAmount = Number((invoice.paidAmount + req.body.amount).toFixed(2));
    invoice.balanceDue = Number(Math.max(0, invoice.totalAmount - invoice.paidAmount).toFixed(2));
    invoice.status = invoice.balanceDue === 0 ? 'Paid' : 'Partially Paid';
    await invoice.save();

    const patient = await Patient.findById(invoice.patientId);
    if (patient) {
      await createNotification({
        recipientId: patient.userId,
        type: 'payment_confirmed',
        title: 'Payment Confirmed',
        message: `Payment ${payment.paymentNumber} of $${req.body.amount.toFixed(2)} verified for invoice ${invoice.invoiceNumber}.`,
      });
    }

    await recordAuditLog({
      req,
      action: 'RECORD_PAYMENT',
      resourceType: 'Payment',
      resourceId: payment._id.toString(),
      statusCode: 201,
    });

    return sendCreated(res, { payment, invoice }, 'Payment verified and recorded');
  }),
);

// Refund payment (Billing Staff / Admins)
router.post(
  '/payments/:id/refund',
  authorize(...ADMIN_ROLES, ROLES.BILLING_STAFF),
  requireValidObjectId(),
  asyncHandler(async (req, res) => {
    const payment = await Payment.findById(req.params.id);
    if (!payment) throw new NotFoundError('Payment');
    if (payment.verificationStatus !== 'Verified' || payment.isRefund) {
      throw new BadRequestError('Only verified non-refunded payments can be refunded');
    }

    const invoice = await Invoice.findById(payment.invoiceId);
    if (!invoice) throw new NotFoundError('Invoice');

    payment.verificationStatus = 'Refunded';
    payment.isRefund = true;
    payment.refundReason = req.body.reason || 'Billing adjustment refund';
    await payment.save();

    invoice.paidAmount = Number(Math.max(0, invoice.paidAmount - payment.amount).toFixed(2));
    invoice.balanceDue = Number(Math.max(0, invoice.totalAmount - invoice.paidAmount).toFixed(2));
    invoice.status = invoice.paidAmount === 0 ? 'Refunded' : 'Partially Paid';
    await invoice.save();

    await recordAuditLog({
      req,
      action: 'REFUND_PAYMENT',
      resourceType: 'Payment',
      resourceId: payment._id.toString(),
    });

    return sendSuccess(res, { payment, invoice }, 'Refund processed');
  }),
);

router.patch(
  '/invoices/:id/void',
  authorize(...ADMIN_ROLES, ROLES.BILLING_STAFF),
  requireValidObjectId(),
  asyncHandler(async (req, res) => {
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) throw new NotFoundError('Invoice');
    if (invoice.paidAmount > 0) {
      throw new BadRequestError('Cannot void an invoice with verified payments; issue a refund instead');
    }
    invoice.status = 'Void';
    invoice.balanceDue = 0;
    await invoice.save();
    await recordAuditLog({
      req,
      action: 'VOID_INVOICE',
      resourceType: 'Invoice',
      resourceId: invoice._id.toString(),
    });
    return sendSuccess(res, invoice, 'Invoice voided');
  }),
);

export default router;
