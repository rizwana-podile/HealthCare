import { ADMIN_ROLES, ROLES } from '../constants/roles.js';
import { AuthenticatedUser } from '../middleware/auth.js';
import { Doctor } from '../models/Doctor.js';
import { Patient } from '../models/Patient.js';
import { Staff } from '../models/Staff.js';
import { ForbiddenError, NotFoundError } from '../utils/errors.js';

export async function getPatientProfileForUser(userId: string) {
  const patient = await Patient.findOne({ userId });
  if (!patient) throw new NotFoundError('Patient profile');
  return patient;
}

export async function getDoctorProfileForUser(userId: string) {
  const doctor = await Doctor.findOne({ userId });
  if (!doctor) throw new NotFoundError('Doctor profile');
  return doctor;
}

export async function getStaffProfileForUser(userId: string) {
  const staff = await Staff.findOne({ userId });
  if (!staff) throw new NotFoundError('Staff profile');
  return staff;
}

export async function ensurePatientAccess(user: AuthenticatedUser, patientId: string) {
  if (ADMIN_ROLES.includes(user.role)) return;
  if (user.role === ROLES.PATIENT) {
    const selfPatient = await Patient.findOne({ userId: user.id }).select('_id');
    if (!selfPatient || selfPatient._id.toString() !== patientId) {
      throw new ForbiddenError('Patients can only access their own records');
    }
    return;
  }
  if (
    [
      ROLES.DOCTOR,
      ROLES.NURSE,
      ROLES.RECEPTIONIST,
      ROLES.LAB_TECH,
      ROLES.PHARMACIST,
      ROLES.BILLING_STAFF,
    ].includes(user.role as any)
  ) {
    return;
  }
  throw new ForbiddenError('Access denied to patient record');
}
