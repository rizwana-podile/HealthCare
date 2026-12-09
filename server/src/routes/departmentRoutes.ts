import { Router } from 'express';
import { ADMIN_ROLES } from '../constants/roles.js';
import { recordAuditLog } from '../middleware/audit.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { requireValidObjectId, validate } from '../middleware/validate.js';
import { Appointment } from '../models/Appointment.js';
import { Department } from '../models/Department.js';
import { Doctor } from '../models/Doctor.js';
import { Staff } from '../models/Staff.js';
import { asyncHandler, sendCreated, sendSuccess } from '../utils/apiResponse.js';
import { NotFoundError } from '../utils/errors.js';
import { escapeRegex, parsePagination } from '../utils/pagination.js';
import { departmentCreateSchema, departmentUpdateSchema } from '../validators/domainValidators.js';

const router = Router();

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, limit, skip, search } = parsePagination(req, 'name');
    const filter: Record<string, unknown> = {};
    if (req.query.includeInactive !== 'true') {
      filter.isActive = true;
    }
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: rx }, { code: rx }, { description: rx }];
    }

    const [departments, total] = await Promise.all([
      Department.find(filter)
        .populate({
          path: 'headDoctorId',
          populate: { path: 'userId', select: 'firstName lastName email' },
        })
        .sort({ name: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Department.countDocuments(filter),
    ]);

    return sendSuccess(res, departments, 'Departments retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  }),
);

router.get(
  '/:id',
  requireValidObjectId(),
  asyncHandler(async (req, res) => {
    const dept = await Department.findById(req.params.id).lean();
    if (!dept) throw new NotFoundError('Department');

    const [doctorCount, staffCount, appointmentCount] = await Promise.all([
      Doctor.countDocuments({ departmentId: dept._id, isActive: true }),
      Staff.countDocuments({ departmentId: dept._id, isActive: true }),
      Appointment.countDocuments({ departmentId: dept._id }),
    ]);

    return sendSuccess(res, { ...dept, stats: { doctorCount, staffCount, appointmentCount } });
  }),
);

router.post(
  '/',
  authenticate,
  authorize(...ADMIN_ROLES),
  validate({ body: departmentCreateSchema }),
  asyncHandler(async (req, res) => {
    const dept = await Department.create(req.body);
    await recordAuditLog({
      req,
      action: 'CREATE_DEPARTMENT',
      resourceType: 'Department',
      resourceId: dept._id.toString(),
      statusCode: 201,
    });
    return sendCreated(res, dept, 'Department created');
  }),
);

router.patch(
  '/:id',
  authenticate,
  authorize(...ADMIN_ROLES),
  requireValidObjectId(),
  validate({ body: departmentUpdateSchema }),
  asyncHandler(async (req, res) => {
    const allowedFields = [
      'name',
      'code',
      'description',
      'phone',
      'location',
      'operatingHours',
      'headDoctorId',
      'isActive',
    ];
    const updates: Record<string, unknown> = {};
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }

    const dept = await Department.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { returnDocument: 'after', runValidators: true },
    );
    if (!dept) throw new NotFoundError('Department');

    await recordAuditLog({
      req,
      action: 'UPDATE_DEPARTMENT',
      resourceType: 'Department',
      resourceId: dept._id.toString(),
    });
    return sendSuccess(res, dept, 'Department updated');
  }),
);

router.delete(
  '/:id',
  authenticate,
  authorize(...ADMIN_ROLES),
  requireValidObjectId(),
  asyncHandler(async (req, res) => {
    const dept = await Department.findByIdAndUpdate(
      req.params.id,
      { $set: { isActive: false } },
      { returnDocument: 'after' },
    );
    if (!dept) throw new NotFoundError('Department');

    await recordAuditLog({
      req,
      action: 'DEACTIVATE_DEPARTMENT',
      resourceType: 'Department',
      resourceId: dept._id.toString(),
    });
    return sendSuccess(res, dept, 'Department safely deactivated');
  }),
);

export default router;
