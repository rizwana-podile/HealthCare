import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { ADMIN_ROLES, ROLES, UserRole } from '../constants/roles.js';
import { recordAuditLog } from '../middleware/audit.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { requireValidObjectId, validate } from '../middleware/validate.js';
import { Department } from '../models/Department.js';
import { Doctor } from '../models/Doctor.js';
import { MedicalHistory } from '../models/MedicalHistory.js';
import { Patient } from '../models/Patient.js';
import { Staff } from '../models/Staff.js';
import { User } from '../models/User.js';
import { asyncHandler, sendCreated, sendSuccess } from '../utils/apiResponse.js';
import { generateCode } from '../utils/codeGenerator.js';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../utils/errors.js';
import { escapeRegex, parsePagination } from '../utils/pagination.js';
import { adminCreateUserSchema, adminUpdateUserSchema } from '../validators/authValidators.js';

const router = Router();

router.use(authenticate, authorize(...ADMIN_ROLES));

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, limit, skip, sortBy, sortOrder, search } = parsePagination(req);
    const filter: Record<string, unknown> = {};

    if (typeof req.query.role === 'string' && req.query.role) {
      filter.role = req.query.role;
    }
    if (req.query.isActive === 'true' || req.query.isActive === 'false') {
      filter.isActive = req.query.isActive === 'true';
    }
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ firstName: rx }, { lastName: rx }, { email: rx }];
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .sort({ [sortBy]: sortOrder })
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
    ]);

    return sendSuccess(res, users, 'Users retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  }),
);

router.post(
  '/',
  validate({ body: adminCreateUserSchema }),
  asyncHandler(async (req, res) => {
    const {
      email,
      password,
      role,
      firstName,
      lastName,
      phone,
      departmentId,
      specialization,
      licenseNumber,
      consultationFee,
      designation,
      shiftType,
    } = req.body;

    if (role === ROLES.SUPER_ADMIN && req.user!.role !== ROLES.SUPER_ADMIN) {
      throw new ForbiddenError('Only a Super Administrator can create another Super Administrator');
    }

    const exists = await User.findOne({ email: email.toLowerCase() });
    if (exists) throw new ConflictError('Email already registered');

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      email: email.toLowerCase(),
      passwordHash,
      role: role as UserRole,
      firstName,
      lastName,
      phone,
      isActive: true,
    });

    if (role === ROLES.PATIENT) {
      const patient = await Patient.create({
        userId: user._id,
        patientCode: generateCode('PAT'),
      });
      await MedicalHistory.create({ patientId: patient._id, updatedBy: req.user!.id });
    } else if (role === ROLES.DOCTOR) {
      let resolvedDeptId = departmentId;
      if (!resolvedDeptId) {
        const defaultDept = await Department.findOne({ isActive: true });
        if (!defaultDept) {
          await user.deleteOne();
          throw new BadRequestError('Create a department before registering a doctor');
        }
        resolvedDeptId = defaultDept._id.toString();
      }
      await Doctor.create({
        userId: user._id,
        doctorCode: generateCode('DOC'),
        departmentId: resolvedDeptId,
        specialization: specialization || 'General Medicine',
        licenseNumber: licenseNumber || generateCode('LIC'),
        consultationFee: consultationFee ?? 500,
        availabilitySlots: [
          { dayOfWeek: 1, startTime: '09:00', endTime: '17:00', slotDurationMinutes: 30 },
          { dayOfWeek: 3, startTime: '09:00', endTime: '17:00', slotDurationMinutes: 30 },
          { dayOfWeek: 5, startTime: '09:00', endTime: '17:00', slotDurationMinutes: 30 },
        ],
      });
    } else if (role !== ROLES.SUPER_ADMIN) {
      await Staff.create({
        userId: user._id,
        staffCode: generateCode('STF'),
        staffType: role,
        departmentId: departmentId || undefined,
        designation: designation || role.replace('_', ' ').toUpperCase(),
        shiftType: shiftType || 'Morning',
      });
    }

    await recordAuditLog({
      req,
      action: 'ADMIN_CREATE_USER',
      resourceType: 'User',
      resourceId: user._id.toString(),
      statusCode: 201,
      metadata: { createdRole: role },
    });

    return sendCreated(
      res,
      {
        id: user._id,
        email: user.email,
        role: user.role,
        firstName: user.firstName,
        lastName: user.lastName,
        isActive: user.isActive,
      },
      'User created successfully',
    );
  }),
);

router.patch(
  '/:id',
  requireValidObjectId(),
  validate({ body: adminUpdateUserSchema }),
  asyncHandler(async (req, res) => {
    const target = await User.findById(req.params.id);
    if (!target) throw new NotFoundError('User');

    if (target.role === ROLES.SUPER_ADMIN && req.user!.role !== ROLES.SUPER_ADMIN) {
      throw new ForbiddenError('Only Super Administrators can modify Super Administrator accounts');
    }

    if (req.params.id === req.user!.id && req.body.isActive === false) {
      throw new BadRequestError('You cannot deactivate your own active account');
    }

    Object.assign(target, req.body);
    await target.save();

    await recordAuditLog({
      req,
      action: 'ADMIN_UPDATE_USER',
      resourceType: 'User',
      resourceId: target._id.toString(),
      statusCode: 200,
    });

    return sendSuccess(res, target, 'User updated');
  }),
);

export default router;
