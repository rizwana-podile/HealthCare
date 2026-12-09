import fs from 'fs';
import { Router } from 'express';
import { ADMIN_ROLES, ROLES } from '../constants/roles.js';
import { recordAuditLog } from '../middleware/audit.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { documentUpload, verifyUploadedFileSignature } from '../middleware/upload.js';
import { requireValidObjectId } from '../middleware/validate.js';
import { DocumentRecord } from '../models/Document.js';
import { Patient } from '../models/Patient.js';
import { ensurePatientAccess, getPatientProfileForUser } from '../services/accessScope.js';
import { asyncHandler, sendCreated, sendSuccess } from '../utils/apiResponse.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../utils/errors.js';
import { escapeRegex, parsePagination } from '../utils/pagination.js';

const router = Router();
router.use(authenticate);

// List authorized documents
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, limit, skip, search } = parsePagination(req);
    const filter: Record<string, unknown> = { isActive: true };

    if (req.user!.role === ROLES.PATIENT) {
      const self = await getPatientProfileForUser(req.user!.id);
      filter.ownerPatientId = self._id;
    } else if (
      ![...ADMIN_ROLES, ROLES.DOCTOR, ROLES.NURSE, ROLES.LAB_TECH, ROLES.RECEPTIONIST, ROLES.BILLING_STAFF].includes(
        req.user!.role,
      )
    ) {
      throw new ForbiddenError('Insufficient permissions to list documents');
    }

    if (typeof req.query.patientId === 'string' && req.query.patientId && req.user!.role !== ROLES.PATIENT) {
      filter.ownerPatientId = req.query.patientId;
    }
    if (typeof req.query.category === 'string' && req.query.category) {
      filter.category = req.query.category;
    }
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ title: rx }, { originalName: rx }];
    }

    const [docs, total] = await Promise.all([
      DocumentRecord.find(filter)
        .populate({
          path: 'ownerPatientId',
          populate: { path: 'userId', select: 'firstName lastName' },
        })
        .populate('uploadedBy', 'firstName lastName role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      DocumentRecord.countDocuments(filter),
    ]);

    return sendSuccess(res, docs, 'Documents retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  }),
);

// Upload document securely (never exposed via static public URLs)
router.post(
  '/upload',
  documentUpload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw new BadRequestError('A valid file is required (PDF, PNG, JPG, WEBP, or TXT)');
    }

    if (!verifyUploadedFileSignature(req.file.path, req.file.mimetype)) {
      if (fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      throw new BadRequestError('File signature does not match declared MIME type');
    }

    let ownerPatientId = req.body.ownerPatientId;
    if (req.user!.role === ROLES.PATIENT) {
      const self = await getPatientProfileForUser(req.user!.id);
      ownerPatientId = self._id.toString();
    } else if (ownerPatientId) {
      const exists = await Patient.findById(ownerPatientId);
      if (!exists) throw new NotFoundError('Target patient');
    }

    const docRecord = await DocumentRecord.create({
      ownerPatientId: ownerPatientId || undefined,
      uploadedBy: req.user!.id,
      category: req.body.category || 'medical_record',
      title: req.body.title || req.file.originalname,
      originalName: req.file.originalname,
      safeFileName: req.file.filename,
      mimeType: req.file.mimetype,
      sizeBytes: req.file.size,
      storagePath: req.file.path,
      relatedEntityId: req.body.relatedEntityId,
    });

    await recordAuditLog({
      req,
      action: 'UPLOAD_DOCUMENT',
      resourceType: 'Document',
      resourceId: docRecord._id.toString(),
      statusCode: 201,
    });

    return sendCreated(res, docRecord, 'Document uploaded securely');
  }),
);

// Authorized file download stream
router.get(
  '/:id/download',
  requireValidObjectId(),
  asyncHandler(async (req, res) => {
    const docRecord = await DocumentRecord.findOne({ _id: req.params.id, isActive: true });
    if (!docRecord) throw new NotFoundError('Document');

    if (docRecord.ownerPatientId) {
      await ensurePatientAccess(req.user!, docRecord.ownerPatientId.toString());
    } else if (!ADMIN_ROLES.includes(req.user!.role) && docRecord.uploadedBy.toString() !== req.user!.id) {
      throw new ForbiddenError('Access denied to private document');
    }

    if (!fs.existsSync(docRecord.storagePath)) {
      throw new NotFoundError('Stored file on disk');
    }

    await recordAuditLog({
      req,
      action: 'DOWNLOAD_DOCUMENT',
      resourceType: 'Document',
      resourceId: docRecord._id.toString(),
    });

    res.setHeader('Content-Type', docRecord.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${docRecord.originalName.replace(/[^a-zA-Z0-9._-]/g, '_')}"`,
    );
    return fs.createReadStream(docRecord.storagePath).pipe(res);
  }),
);

router.delete(
  '/:id',
  authorize(...ADMIN_ROLES, ROLES.DOCTOR, ROLES.PATIENT),
  requireValidObjectId(),
  asyncHandler(async (req, res) => {
    const docRecord = await DocumentRecord.findById(req.params.id);
    if (!docRecord) throw new NotFoundError('Document');

    if (req.user!.role === ROLES.PATIENT) {
      const self = await getPatientProfileForUser(req.user!.id);
      if (docRecord.ownerPatientId?.toString() !== self._id.toString()) {
        throw new ForbiddenError('Patients can only remove their own documents');
      }
    }

    docRecord.isActive = false;
    await docRecord.save();
    return sendSuccess(res, null, 'Document archived');
  }),
);

export default router;
