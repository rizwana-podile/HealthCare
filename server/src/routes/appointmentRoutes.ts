import { Router } from 'express';
import { ADMIN_ROLES, ROLES } from '../constants/roles.js';
import { createTelemedicineRoom } from '../integrations/telemedicineIntegration.js';
import { recordAuditLog } from '../middleware/audit.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { requireValidObjectId, validate } from '../middleware/validate.js';
import { Appointment } from '../models/Appointment.js';
import { Doctor } from '../models/Doctor.js';
import { Patient } from '../models/Patient.js';
import { getDoctorProfileForUser, getPatientProfileForUser } from '../services/accessScope.js';
import { createNotification } from '../services/notificationService.js';
import { asyncHandler, sendCreated, sendSuccess } from '../utils/apiResponse.js';
import { generateCode } from '../utils/codeGenerator.js';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../utils/errors.js';
import { parsePagination } from '../utils/pagination.js';
import {
  appointmentCreateSchema,
  appointmentRescheduleSchema,
  appointmentStatusSchema,
} from '../validators/domainValidators.js';

const router = Router();

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function minutesToTime(mins: number): string {
  const h = Math.floor(mins / 60)
    .toString()
    .padStart(2, '0');
  const m = (mins % 60).toString().padStart(2, '0');
  return `${h}:${m}`;
}

async function assertNoAppointmentConflict(
  doctorId: string,
  appointmentDate: string,
  startTime: string,
  endTime: string,
  excludeAppointmentId?: string,
) {
  const startMin = timeToMinutes(startTime);
  const endMin = timeToMinutes(endTime);
  if (endMin <= startMin) {
    throw new BadRequestError('Appointment end time must be after start time');
  }

  const existing = await Appointment.find({
    doctorId,
    appointmentDate,
    status: { $nin: ['Cancelled', 'No Show'] },
    ...(excludeAppointmentId ? { _id: { $ne: excludeAppointmentId } } : {}),
  }).lean();

  const overlap = existing.find((appt) => {
    const eStart = timeToMinutes(appt.startTime);
    const eEnd = timeToMinutes(appt.endTime);
    return startMin < eEnd && endMin > eStart;
  });

  if (overlap) {
    throw new ConflictError(
      `Time slot ${startTime}-${endTime} overlaps with an existing appointment for this doctor`,
    );
  }
}

// Public / authenticated doctor available slots lookup
router.get(
  '/available-slots',
  asyncHandler(async (req, res) => {
    const doctorId = String(req.query.doctorId || '');
    const dateStr = String(req.query.date || '');
    if (!doctorId || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      throw new BadRequestError('doctorId and YYYY-MM-DD date are required');
    }

    const doctor = await Doctor.findById(doctorId).lean();
    if (!doctor) throw new NotFoundError('Doctor');

    const dayOfWeek = new Date(`${dateStr}T00:00:00Z`).getUTCDay();
    const dayConfigs = doctor.availabilitySlots.filter((s) => s.dayOfWeek === dayOfWeek);

    const candidateWindows =
      dayConfigs.length > 0
        ? dayConfigs
        : [{ dayOfWeek, startTime: '09:00', endTime: '17:00', slotDurationMinutes: 30 }];

    const booked = await Appointment.find({
      doctorId,
      appointmentDate: dateStr,
      status: { $nin: ['Cancelled', 'No Show'] },
    }).lean();

    const slots: { startTime: string; endTime: string; available: boolean }[] = [];
    for (const win of candidateWindows) {
      const start = timeToMinutes(win.startTime);
      const end = timeToMinutes(win.endTime);
      const step = win.slotDurationMinutes || 30;
      for (let t = start; t + step <= end; t += step) {
        const sTime = minutesToTime(t);
        const eTime = minutesToTime(t + step);
        const isTaken = booked.some((b) => {
          const bStart = timeToMinutes(b.startTime);
          const bEnd = timeToMinutes(b.endTime);
          return t < bEnd && t + step > bStart;
        });
        slots.push({ startTime: sTime, endTime: eTime, available: !isTaken });
      }
    }

    return sendSuccess(res, slots, 'Available slots retrieved');
  }),
);

router.use(authenticate);

// List appointments scoped strictly by role
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req);
    const filter: Record<string, unknown> = {};

    if (req.user!.role === ROLES.PATIENT) {
      const patient = await getPatientProfileForUser(req.user!.id);
      filter.patientId = patient._id;
    } else if (req.user!.role === ROLES.DOCTOR) {
      const doctor = await getDoctorProfileForUser(req.user!.id);
      filter.doctorId = doctor._id;
    } else if (
      ![...ADMIN_ROLES, ROLES.RECEPTIONIST, ROLES.NURSE].includes(req.user!.role)
    ) {
      throw new ForbiddenError('Role cannot list hospital appointments');
    }

    if (typeof req.query.status === 'string' && req.query.status) {
      filter.status = req.query.status;
    }
    if (typeof req.query.date === 'string' && req.query.date) {
      filter.appointmentDate = req.query.date;
    }
    if (typeof req.query.type === 'string' && req.query.type) {
      filter.type = req.query.type;
    }

    const [appointments, total] = await Promise.all([
      Appointment.find(filter)
        .populate({ path: 'patientId', populate: { path: 'userId', select: 'firstName lastName email phone' } })
        .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName email' } })
        .populate('departmentId', 'name code')
        .sort({ appointmentDate: -1, startTime: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Appointment.countDocuments(filter),
    ]);

    return sendSuccess(res, appointments, 'Appointments retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  }),
);

// Book appointment (Patient books self, Receptionist/Admin books any patient)
router.post(
  '/',
  authorize(...ADMIN_ROLES, ROLES.PATIENT, ROLES.RECEPTIONIST),
  validate({ body: appointmentCreateSchema }),
  asyncHandler(async (req, res) => {
    let resolvedPatientId = req.body.patientId;
    if (req.user!.role === ROLES.PATIENT) {
      const self = await getPatientProfileForUser(req.user!.id);
      resolvedPatientId = self._id.toString();
    } else if (!resolvedPatientId) {
      throw new BadRequestError('patientId is required when booking on behalf of a patient');
    }

    const [patient, doctor] = await Promise.all([
      Patient.findById(resolvedPatientId),
      Doctor.findById(req.body.doctorId),
    ]);
    if (!patient) throw new NotFoundError('Patient');
    if (!doctor) throw new NotFoundError('Doctor');

    const startTime = req.body.startTime;
    const endTime = req.body.endTime || minutesToTime(timeToMinutes(startTime) + 30);

    // Prevent duplicate/overlapping booking for the doctor AND duplicate booking for same patient at same time
    await assertNoAppointmentConflict(
      doctor._id.toString(),
      req.body.appointmentDate,
      startTime,
      endTime,
    );

    const patientOverlap = await Appointment.findOne({
      patientId: patient._id,
      appointmentDate: req.body.appointmentDate,
      startTime,
      status: { $nin: ['Cancelled', 'No Show'] },
    });
    if (patientOverlap) {
      throw new ConflictError('Patient already has an active appointment at this date and time');
    }

    const appointmentNumber = generateCode('APT');
    const telemedicine =
      req.body.type === 'telemedicine'
        ? {
            ...createTelemedicineRoom(appointmentNumber),
            sessionStatus: 'Scheduled' as const,
          }
        : undefined;

    const appointment = await Appointment.create({
      appointmentNumber,
      patientId: patient._id,
      doctorId: doctor._id,
      departmentId: doctor.departmentId,
      appointmentDate: req.body.appointmentDate,
      startTime,
      endTime,
      type: req.body.type,
      status: req.user!.role === ROLES.PATIENT ? 'Pending' : 'Confirmed',
      reason: req.body.reason,
      notes: req.body.notes,
      bookedBy: req.user!.id,
      telemedicine,
    });

    await createNotification({
      recipientId: patient.userId,
      type: 'appointment_confirmed',
      title: 'Appointment Booked',
      message: `Appointment ${appointmentNumber} scheduled for ${req.body.appointmentDate} at ${startTime}.`,
      metadata: { appointmentId: appointment._id.toString() },
    });

    await createNotification({
      recipientId: doctor.userId,
      type: 'appointment_confirmed',
      title: 'New Appointment Scheduled',
      message: `Appointment ${appointmentNumber} booked for ${req.body.appointmentDate} at ${startTime}.`,
      metadata: { appointmentId: appointment._id.toString() },
    });

    await recordAuditLog({
      req,
      action: 'BOOK_APPOINTMENT',
      resourceType: 'Appointment',
      resourceId: appointment._id.toString(),
      statusCode: 201,
    });

    const populated = await Appointment.findById(appointment._id)
      .populate({ path: 'patientId', populate: { path: 'userId', select: 'firstName lastName email' } })
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName email' } })
      .populate('departmentId', 'name code');

    return sendCreated(res, populated, 'Appointment booked successfully');
  }),
);

// Reschedule appointment
router.patch(
  '/:id/reschedule',
  requireValidObjectId(),
  validate({ body: appointmentRescheduleSchema }),
  asyncHandler(async (req, res) => {
    const appt = await Appointment.findById(req.params.id);
    if (!appt) throw new NotFoundError('Appointment');

    if (req.user!.role === ROLES.PATIENT) {
      const self = await getPatientProfileForUser(req.user!.id);
      if (appt.patientId.toString() !== self._id.toString()) {
        throw new ForbiddenError('Cannot reschedule another patient appointment');
      }
    } else if (![...ADMIN_ROLES, ROLES.RECEPTIONIST, ROLES.DOCTOR].includes(req.user!.role)) {
      throw new ForbiddenError('Insufficient permissions to reschedule appointment');
    }

    if (['Completed', 'Cancelled'].includes(appt.status)) {
      throw new BadRequestError(`Cannot reschedule an appointment that is ${appt.status}`);
    }

    const endTime = req.body.endTime || minutesToTime(timeToMinutes(req.body.startTime) + 30);
    await assertNoAppointmentConflict(
      appt.doctorId.toString(),
      req.body.appointmentDate,
      req.body.startTime,
      endTime,
      appt._id.toString(),
    );

    appt.appointmentDate = req.body.appointmentDate;
    appt.startTime = req.body.startTime;
    appt.endTime = endTime;
    if (req.body.notes) appt.notes = req.body.notes;
    await appt.save();

    return sendSuccess(res, appt, 'Appointment rescheduled');
  }),
);

// Update appointment status
router.patch(
  '/:id/status',
  requireValidObjectId(),
  validate({ body: appointmentStatusSchema }),
  asyncHandler(async (req, res) => {
    const appt = await Appointment.findById(req.params.id);
    if (!appt) throw new NotFoundError('Appointment');

    const { status, cancelReason, notes } = req.body;

    if (req.user!.role === ROLES.PATIENT) {
      const self = await getPatientProfileForUser(req.user!.id);
      if (appt.patientId.toString() !== self._id.toString()) {
        throw new ForbiddenError('Cannot modify another patient appointment');
      }
      if (status !== 'Cancelled') {
        throw new ForbiddenError('Patients can only cancel their own appointments');
      }
    } else if (req.user!.role === ROLES.DOCTOR) {
      const doc = await getDoctorProfileForUser(req.user!.id);
      if (appt.doctorId.toString() !== doc._id.toString()) {
        throw new ForbiddenError('Doctors can only update their own appointments');
      }
    } else if (![...ADMIN_ROLES, ROLES.RECEPTIONIST, ROLES.NURSE].includes(req.user!.role)) {
      throw new ForbiddenError('Insufficient permissions to update appointment status');
    }

    appt.status = status;
    if (cancelReason) appt.cancelReason = cancelReason;
    if (notes) appt.notes = notes;
    if (appt.telemedicine) {
      if (status === 'In Consultation') {
        appt.telemedicine.sessionStatus = 'In Progress';
        appt.telemedicine.startedAt = new Date();
      } else if (status === 'Completed') {
        appt.telemedicine.sessionStatus = 'Ended';
        appt.telemedicine.endedAt = new Date();
      } else if (status === 'Cancelled') {
        appt.telemedicine.sessionStatus = 'Cancelled';
      }
    }
    await appt.save();

    const patient = await Patient.findById(appt.patientId);
    if (patient) {
      await createNotification({
        recipientId: patient.userId,
        type: status === 'Cancelled' ? 'appointment_cancelled' : 'appointment_confirmed',
        title: `Appointment ${status}`,
        message: `Your appointment ${appt.appointmentNumber} status is now ${status}.`,
      });
    }

    await recordAuditLog({
      req,
      action: 'UPDATE_APPOINTMENT_STATUS',
      resourceType: 'Appointment',
      resourceId: appt._id.toString(),
      metadata: { status },
    });

    return sendSuccess(res, appt, `Appointment marked as ${status}`);
  }),
);

export default router;
