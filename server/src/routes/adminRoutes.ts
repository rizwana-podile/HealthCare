import { Router } from 'express';
import { ADMIN_ROLES, ROLES } from '../constants/roles.js';
import { recordAuditLog } from '../middleware/audit.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { AuditLog } from '../models/AuditLog.js';
import { HospitalSettings } from '../models/HospitalSettings.js';
import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import { parsePagination } from '../utils/pagination.js';

const router = Router();

// Public hospital info + contact inquiry
router.get(
  '/settings/public',
  asyncHandler(async (_req, res) => {
    let settings = await HospitalSettings.findOne({ singletonKey: 'GLOBAL_SETTINGS' });
    if (!settings) {
      settings = await HospitalSettings.create({ singletonKey: 'GLOBAL_SETTINGS' });
    }
    return sendSuccess(res, {
      hospitalName: settings.hospitalName,
      tagline: settings.tagline,
      address: settings.address,
      phone: settings.phone,
      emergencyPhone: settings.emergencyPhone,
      email: settings.email,
      workingHours: settings.workingHours,
      currency: settings.currency,
    });
  }),
);

router.post(
  '/contact',
  asyncHandler(async (req, res) => {
    await recordAuditLog({
      req,
      action: 'PUBLIC_CONTACT_INQUIRY',
      resourceType: 'Contact',
      statusCode: 200,
      metadata: {
        name: req.body.name,
        email: req.body.email,
        subject: req.body.subject,
      },
    });
    return sendSuccess(res, { received: true }, 'Your inquiry has been received by our care team.');
  }),
);

router.use(authenticate);

// Full hospital settings (Admins)
router.get(
  '/settings',
  authorize(...ADMIN_ROLES),
  asyncHandler(async (_req, res) => {
    let settings = await HospitalSettings.findOne({ singletonKey: 'GLOBAL_SETTINGS' });
    if (!settings) {
      settings = await HospitalSettings.create({ singletonKey: 'GLOBAL_SETTINGS' });
    }
    return sendSuccess(res, settings);
  }),
);

router.put(
  '/settings',
  authorize(ROLES.SUPER_ADMIN, ROLES.HOSPITAL_ADMIN),
  asyncHandler(async (req, res) => {
    const settings = await HospitalSettings.findOneAndUpdate(
      { singletonKey: 'GLOBAL_SETTINGS' },
      { $set: { ...req.body, updatedBy: req.user!.id } },
      { returnDocument: 'after', upsert: true },
    );

    await recordAuditLog({
      req,
      action: 'UPDATE_HOSPITAL_SETTINGS',
      resourceType: 'HospitalSettings',
      resourceId: settings._id.toString(),
    });

    return sendSuccess(res, settings, 'Hospital settings updated');
  }),
);

// Security audit logs (Admins only)
router.get(
  '/audit-logs',
  authorize(...ADMIN_ROLES),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req);
    const filter: Record<string, unknown> = {};
    if (typeof req.query.action === 'string' && req.query.action) {
      filter.action = req.query.action;
    }
    if (typeof req.query.resourceType === 'string' && req.query.resourceType) {
      filter.resourceType = req.query.resourceType;
    }

    const [logs, total] = await Promise.all([
      AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      AuditLog.countDocuments(filter),
    ]);

    return sendSuccess(res, logs, 'Audit logs retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  }),
);

export default router;
