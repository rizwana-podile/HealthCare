export const ROLES = {
  SUPER_ADMIN: 'super_admin',
  HOSPITAL_ADMIN: 'hospital_admin',
  DOCTOR: 'doctor',
  NURSE: 'nurse',
  RECEPTIONIST: 'receptionist',
  PATIENT: 'patient',
  LAB_TECH: 'lab_tech',
  PHARMACIST: 'pharmacist',
  BILLING_STAFF: 'billing_staff',
} as const;

export type UserRole = (typeof ROLES)[keyof typeof ROLES];

export const ALL_ROLES: UserRole[] = Object.values(ROLES);

export const ADMIN_ROLES: UserRole[] = [ROLES.SUPER_ADMIN, ROLES.HOSPITAL_ADMIN];

export const CLINICAL_STAFF_ROLES: UserRole[] = [
  ROLES.SUPER_ADMIN,
  ROLES.HOSPITAL_ADMIN,
  ROLES.DOCTOR,
  ROLES.NURSE,
];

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

export const APPOINTMENT_STATUSES = [
  'Pending',
  'Confirmed',
  'Checked In',
  'In Consultation',
  'Completed',
  'Cancelled',
  'No Show',
] as const;

export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const LAB_ORDER_STATUSES = [
  'Ordered',
  'Sample Collected',
  'Processing',
  'Completed',
  'Cancelled',
] as const;

export const PRESCRIPTION_STATUSES = [
  'Pending',
  'Partially Dispensed',
  'Dispensed',
  'Cancelled',
] as const;

export const INVOICE_STATUSES = [
  'Draft',
  'Issued',
  'Partially Paid',
  'Paid',
  'Refunded',
  'Void',
] as const;

export const PAYMENT_METHODS = ['Cash', 'UPI', 'Card', 'Online'] as const;

export const BED_STATUSES = ['Available', 'Occupied', 'Maintenance', 'Reserved'] as const;

export const ADMISSION_STATUSES = ['Admitted', 'Transferred', 'Discharged'] as const;
