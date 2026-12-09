import { Router } from 'express';
import { ADMIN_ROLES, ROLES } from '../constants/roles.js';
import { recordAuditLog } from '../middleware/audit.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { requireValidObjectId } from '../middleware/validate.js';
import { Attendance } from '../models/Attendance.js';
import { LeaveRequest } from '../models/LeaveRequest.js';
import { Staff } from '../models/Staff.js';
import { getStaffProfileForUser } from '../services/accessScope.js';
import { asyncHandler, sendCreated, sendSuccess } from '../utils/apiResponse.js';
import { ForbiddenError, NotFoundError } from '../utils/errors.js';
import { parsePagination } from '../utils/pagination.js';

const router = Router();
router.use(authenticate);

// List staff (Admins, Receptionists, Doctors, Nurses)
router.get(
  '/',
  authorize(...ADMIN_ROLES, ROLES.DOCTOR, ROLES.NURSE, ROLES.RECEPTIONIST),
  asyncHandler(async (req, res) => {
    const { page, limit, skip, search } = parsePagination(req);
    const filter: Record<string, unknown> = { isActive: true };
    if (typeof req.query.staffType === 'string' && req.query.staffType) {
      filter.staffType = req.query.staffType;
    }
    if (typeof req.query.departmentId === 'string' && req.query.departmentId) {
      filter.departmentId = req.query.departmentId;
    }

    const staff = await Staff.find(filter)
      .populate('userId', 'firstName lastName email phone isActive')
      .populate('departmentId', 'name code')
      .populate('careTasks.patientId', 'patientCode')
      .sort({ createdAt: -1 })
      .lean();

    const filtered = search
      ? staff.filter((s: any) =>
          `${s.staffCode} ${s.designation} ${s.userId?.firstName || ''} ${s.userId?.lastName || ''}`
            .toLowerCase()
            .includes(search.toLowerCase()),
        )
      : staff;

    return sendSuccess(res, filtered.slice(skip, skip + limit), 'Staff retrieved', 200, {
      page,
      limit,
      total: filtered.length,
      totalPages: Math.ceil(filtered.length / limit) || 1,
    });
  }),
);

// Current staff member's own profile & care tasks
router.get(
  '/me',
  authorize(
    ROLES.NURSE,
    ROLES.RECEPTIONIST,
    ROLES.LAB_TECH,
    ROLES.PHARMACIST,
    ROLES.BILLING_STAFF,
    ROLES.HOSPITAL_ADMIN,
  ),
  asyncHandler(async (req, res) => {
    const staff = await Staff.findOne({ userId: req.user!.id })
      .populate('userId', 'firstName lastName email phone')
      .populate('departmentId', 'name code')
      .populate({
        path: 'careTasks.patientId',
        populate: { path: 'userId', select: 'firstName lastName' },
      });
    if (!staff) throw new NotFoundError('Staff profile');
    return sendSuccess(res, staff);
  }),
);

// Update staff duty roster / shift (Admin only)
router.patch(
  '/:id',
  authorize(...ADMIN_ROLES),
  requireValidObjectId(),
  asyncHandler(async (req, res) => {
    const staff = await Staff.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { returnDocument: 'after', runValidators: true },
    );
    if (!staff) throw new NotFoundError('Staff member');
    await recordAuditLog({
      req,
      action: 'UPDATE_STAFF',
      resourceType: 'Staff',
      resourceId: staff._id.toString(),
    });
    return sendSuccess(res, staff, 'Staff record updated');
  }),
);

// Assign patient care task to nurse/staff
router.post(
  '/:id/care-tasks',
  authorize(...ADMIN_ROLES, ROLES.DOCTOR, ROLES.NURSE),
  requireValidObjectId(),
  asyncHandler(async (req, res) => {
    const staff = await Staff.findById(req.params.id);
    if (!staff) throw new NotFoundError('Staff member');

    staff.careTasks.push({
      patientId: req.body.patientId,
      title: req.body.title,
      description: req.body.description,
      priority: req.body.priority || 'Medium',
      status: 'Pending',
      dueAt: req.body.dueAt ? new Date(req.body.dueAt) : undefined,
    });
    await staff.save();
    return sendCreated(res, staff.careTasks[staff.careTasks.length - 1], 'Care task assigned');
  }),
);

// Update care task status (Nurse/Admin/Doctor)
router.patch(
  '/:id/care-tasks/:taskId',
  authorize(...ADMIN_ROLES, ROLES.DOCTOR, ROLES.NURSE),
  requireValidObjectId(),
  asyncHandler(async (req, res) => {
    const staff = await Staff.findById(req.params.id);
    if (!staff) throw new NotFoundError('Staff member');

    if (req.user!.role === ROLES.NURSE && staff.userId.toString() !== req.user!.id) {
      throw new ForbiddenError('Nurses may only update their own assigned care tasks');
    }

    const task = staff.careTasks.find((t) => t._id?.toString() === req.params.taskId);
    if (!task) throw new NotFoundError('Care task');

    task.status = req.body.status;
    if (req.body.status === 'Completed') {
      task.completedAt = new Date();
    }
    await staff.save();
    return sendSuccess(res, task, 'Care task status updated');
  }),
);

// Attendance endpoints
router.get(
  '/attendance/list',
  authorize(
    ...ADMIN_ROLES,
    ROLES.NURSE,
    ROLES.RECEPTIONIST,
    ROLES.LAB_TECH,
    ROLES.PHARMACIST,
    ROLES.BILLING_STAFF,
  ),
  asyncHandler(async (req, res) => {
    const filter: Record<string, unknown> = {};
    if (!ADMIN_ROLES.includes(req.user!.role)) {
      const self = await getStaffProfileForUser(req.user!.id);
      filter.staffId = self._id;
    } else if (typeof req.query.staffId === 'string' && req.query.staffId) {
      filter.staffId = req.query.staffId;
    }
    if (typeof req.query.date === 'string' && req.query.date) {
      filter.date = req.query.date;
    }

    const records = await Attendance.find(filter)
      .populate({
        path: 'staffId',
        populate: { path: 'userId', select: 'firstName lastName role' },
      })
      .sort({ date: -1 })
      .limit(100)
      .lean();
    return sendSuccess(res, records, 'Attendance records retrieved');
  }),
);

router.post(
  '/attendance',
  authorize(...ADMIN_ROLES, ROLES.NURSE, ROLES.RECEPTIONIST, ROLES.LAB_TECH, ROLES.PHARMACIST, ROLES.BILLING_STAFF),
  asyncHandler(async (req, res) => {
    let targetStaffId = req.body.staffId;
    if (!ADMIN_ROLES.includes(req.user!.role)) {
      const self = await getStaffProfileForUser(req.user!.id);
      targetStaffId = self._id.toString();
    }
    const date = req.body.date || new Date().toISOString().slice(0, 10);

    const record = await Attendance.findOneAndUpdate(
      { staffId: targetStaffId, date },
      {
        $set: {
          shift: req.body.shift || 'Morning',
          status: req.body.status || 'Present',
          checkIn: req.body.checkIn ? new Date(req.body.checkIn) : new Date(),
          checkOut: req.body.checkOut ? new Date(req.body.checkOut) : undefined,
          notes: req.body.notes,
          markedBy: req.user!.id,
        },
      },
      { returnDocument: 'after', upsert: true },
    );

    return sendCreated(res, record, 'Attendance recorded');
  }),
);

// Leave requests
router.get(
  '/leaves/list',
  authorize(
    ...ADMIN_ROLES,
    ROLES.NURSE,
    ROLES.RECEPTIONIST,
    ROLES.LAB_TECH,
    ROLES.PHARMACIST,
    ROLES.BILLING_STAFF,
  ),
  asyncHandler(async (req, res) => {
    const filter: Record<string, unknown> = {};
    if (!ADMIN_ROLES.includes(req.user!.role)) {
      const self = await getStaffProfileForUser(req.user!.id);
      filter.staffId = self._id;
    }
    const leaves = await LeaveRequest.find(filter)
      .populate({
        path: 'staffId',
        populate: { path: 'userId', select: 'firstName lastName role' },
      })
      .sort({ createdAt: -1 })
      .lean();
    return sendSuccess(res, leaves, 'Leave requests retrieved');
  }),
);

router.post(
  '/leaves',
  authorize(
    ...ADMIN_ROLES,
    ROLES.NURSE,
    ROLES.RECEPTIONIST,
    ROLES.LAB_TECH,
    ROLES.PHARMACIST,
    ROLES.BILLING_STAFF,
  ),
  asyncHandler(async (req, res) => {
    const self = ADMIN_ROLES.includes(req.user!.role) && req.body.staffId
      ? { _id: req.body.staffId }
      : await getStaffProfileForUser(req.user!.id);

    const leave = await LeaveRequest.create({
      staffId: self._id,
      leaveType: req.body.leaveType,
      startDate: req.body.startDate,
      endDate: req.body.endDate,
      reason: req.body.reason,
    });
    return sendCreated(res, leave, 'Leave request submitted');
  }),
);

router.patch(
  '/leaves/:leaveId',
  authorize(...ADMIN_ROLES),
  requireValidObjectId('leaveId'),
  asyncHandler(async (req, res) => {
    const leave = await LeaveRequest.findByIdAndUpdate(
      req.params.leaveId,
      {
        $set: {
          status: req.body.status,
          reviewNotes: req.body.reviewNotes,
          reviewedBy: req.user!.id,
          reviewedAt: new Date(),
        },
      },
      { returnDocument: 'after' },
    );
    if (!leave) throw new NotFoundError('Leave request');
    return sendSuccess(res, leave, 'Leave request reviewed');
  }),
);

export default router;
