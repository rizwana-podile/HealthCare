import { Router } from 'express';
import { ADMIN_ROLES, ROLES } from '../constants/roles.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { requireValidObjectId } from '../middleware/validate.js';
import { Appointment } from '../models/Appointment.js';
import { Doctor } from '../models/Doctor.js';
import { Patient } from '../models/Patient.js';
import { getDoctorProfileForUser } from '../services/accessScope.js';
import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import { ForbiddenError, NotFoundError } from '../utils/errors.js';
import { escapeRegex, parsePagination } from '../utils/pagination.js';

const router = Router();

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, limit, skip, search } = parsePagination(req);
    const filter: Record<string, unknown> = { isActive: true };

    if (typeof req.query.departmentId === 'string' && req.query.departmentId) {
      filter.departmentId = req.query.departmentId;
    }
    if (typeof req.query.specialization === 'string' && req.query.specialization) {
      filter.specialization = new RegExp(escapeRegex(req.query.specialization), 'i');
    }

    const doctors = await Doctor.find(filter)
      .populate('userId', 'firstName lastName email phone isActive')
      .populate('departmentId', 'name code location')
      .sort({ createdAt: -1 })
      .lean();

    const filtered = search
      ? doctors.filter((doc: any) => {
          const fullName = `${doc.userId?.firstName || ''} ${doc.userId?.lastName || ''}`.toLowerCase();
          return (
            fullName.includes(search.toLowerCase()) ||
            doc.specialization.toLowerCase().includes(search.toLowerCase()) ||
            (doc.departmentId?.name || '').toLowerCase().includes(search.toLowerCase())
          );
        })
      : doctors;

    const total = filtered.length;
    const paginated = filtered.slice(skip, skip + limit);

    return sendSuccess(res, paginated, 'Doctors retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  }),
);

router.get(
  '/me/profile',
  authenticate,
  authorize(ROLES.DOCTOR),
  asyncHandler(async (req, res) => {
    const doctor = await Doctor.findOne({ userId: req.user!.id })
      .populate('userId', 'firstName lastName email phone')
      .populate('departmentId', 'name code');
    if (!doctor) throw new NotFoundError('Doctor profile');
    return sendSuccess(res, doctor);
  }),
);

router.get(
  '/me/patients',
  authenticate,
  authorize(ROLES.DOCTOR),
  asyncHandler(async (req, res) => {
    const doctor = await getDoctorProfileForUser(req.user!.id);
    const appts = await Appointment.find({ doctorId: doctor._id }).distinct('patientId');
    const patients = await Patient.find({ _id: { $in: appts } })
      .populate('userId', 'firstName lastName email phone')
      .lean();
    return sendSuccess(res, patients, 'Assigned patients retrieved');
  }),
);

router.get(
  '/:id',
  requireValidObjectId(),
  asyncHandler(async (req, res) => {
    const doctor = await Doctor.findById(req.params.id)
      .populate('userId', 'firstName lastName email phone')
      .populate('departmentId', 'name code location');
    if (!doctor) throw new NotFoundError('Doctor');
    return sendSuccess(res, doctor);
  }),
);

router.patch(
  '/:id',
  authenticate,
  authorize(...ADMIN_ROLES, ROLES.DOCTOR),
  requireValidObjectId(),
  asyncHandler(async (req, res) => {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) throw new NotFoundError('Doctor');

    if (req.user!.role === ROLES.DOCTOR && doctor.userId.toString() !== req.user!.id) {
      throw new ForbiddenError('Doctors may only update their own profile and schedule');
    }

    const allowedFields = [
      'specialization',
      'qualifications',
      'experienceYears',
      'consultationFee',
      'telemedicineEnabled',
      'bio',
      'availabilitySlots',
      ...(ADMIN_ROLES.includes(req.user!.role) ? ['departmentId', 'isActive'] : []),
    ];

    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        (doctor as any)[key] = req.body[key];
      }
    }
    await doctor.save();
    return sendSuccess(res, doctor, 'Doctor profile updated');
  }),
);

export default router;
