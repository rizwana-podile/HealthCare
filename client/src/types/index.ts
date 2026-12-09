export type UserRole =
  | 'super_admin'
  | 'hospital_admin'
  | 'doctor'
  | 'nurse'
  | 'receptionist'
  | 'patient'
  | 'lab_tech'
  | 'pharmacist'
  | 'billing_staff';

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'Super Administrator',
  hospital_admin: 'Hospital Administrator',
  doctor: 'Doctor',
  nurse: 'Nurse',
  receptionist: 'Receptionist',
  patient: 'Patient',
  lab_tech: 'Laboratory Technician',
  pharmacist: 'Pharmacist',
  billing_staff: 'Billing Staff',
};

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  firstName: string;
  lastName: string;
  phone?: string;
  isActive: boolean;
  lastLoginAt?: string;
  notificationPreferences?: {
    inApp: boolean;
    email: boolean;
  };
}

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  meta?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
