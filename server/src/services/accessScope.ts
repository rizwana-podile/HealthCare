import { ADMIN_ROLES, ROLES } from '../constants/roles.js';
import { AuthenticatedUser } from '../middleware/auth.js';
import { Admission } from '../models/Admission.js';
import { Appointment } from '../models/Appointment.js';
import { Doctor } from '../models/Doctor.js';
import { LaboratoryOrder } from '../models/LaboratoryOrder.js';
import { MedicalRecord } from '../models/MedicalRecord.js';
import { Patient } from '../models/Patient.js';
import { Prescription } from '../models/Prescription.js';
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

export async function hasDoctorPatientRelationship(
  doctorId: string,
  patientId: string,
): Promise<boolean> {
  const [hasAppt, hasAdm, hasRec, hasRx, hasLab] = await Promise.all([
    Appointment.exists({ doctorId, patientId }),
    Admission.exists({ admittingDoctorId: doctorId, patientId }),
    MedicalRecord.exists({ doctorId, patientId }),
    Prescription.exists({ doctorId, patientId }),
    LaboratoryOrder.exists({ doctorId, patientId }),
  ]);

  return Boolean(hasAppt || hasAdm || hasRec || hasRx || hasLab);
}

export async function ensurePatientChartReadAccess(user: AuthenticatedUser, patientId: string) {
  if (ADMIN_ROLES.includes(user.role)) return;

  if (user.role === ROLES.PATIENT) {
    const selfPatient = await Patient.findOne({ userId: user.id }).select('_id');
    if (!selfPatient || selfPatient._id.toString() !== patientId) {
      throw new ForbiddenError('Patients can only access their own records');
    }
    return;
  }

  if (user.role === ROLES.DOCTOR) {
    const doctor = await getDoctorProfileForUser(user.id);
    const assigned = await hasDoctorPatientRelationship(doctor._id.toString(), patientId);
    if (!assigned) {
      throw new ForbiddenError('Doctors can only view charts for assigned patients');
    }
    return;
  }

  if ([ROLES.NURSE, ROLES.RECEPTIONIST].includes(user.role as any)) {
    return;
  }

  throw new ForbiddenError('Role is not authorized to view full patient medical charts');
}

export async function ensurePatientProfileWriteAccess(user: AuthenticatedUser, patientId: string) {
  if (ADMIN_ROLES.includes(user.role)) return;

  if (user.role === ROLES.PATIENT) {
    const selfPatient = await Patient.findOne({ userId: user.id }).select('_id');
    if (!selfPatient || selfPatient._id.toString() !== patientId) {
      throw new ForbiddenError('Patients can only update their own profile');
    }
    return;
  }

  if ([ROLES.RECEPTIONIST, ROLES.NURSE].includes(user.role as any)) {
    return;
  }

  throw new ForbiddenError('Role is not authorized to modify patient profile information');
}

export async function ensureDocumentReadAccess(
  user: AuthenticatedUser,
  patientId: string,
  category?: string,
) {
  if (ADMIN_ROLES.includes(user.role)) return;

  if (user.role === ROLES.PATIENT) {
    const selfPatient = await Patient.findOne({ userId: user.id }).select('_id');
    if (!selfPatient || selfPatient._id.toString() !== patientId) {
      throw new ForbiddenError('Patients can only access their own documents');
    }
    return;
  }

  if (user.role === ROLES.DOCTOR) {
    const doctor = await getDoctorProfileForUser(user.id);
    const assigned = await hasDoctorPatientRelationship(doctor._id.toString(), patientId);
    if (!assigned) {
      throw new ForbiddenError('Doctors can only access documents for assigned patients');
    }
    return;
  }

  if (user.role === ROLES.BILLING_STAFF && category === 'invoice') {
    return;
  }

  if ([ROLES.NURSE, ROLES.RECEPTIONIST, ROLES.LAB_TECH].includes(user.role as any)) {
    return;
  }

  throw new ForbiddenError('Access denied to patient document');
}
