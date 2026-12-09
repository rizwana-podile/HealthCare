import { z } from 'zod';
import {
  APPOINTMENT_STATUSES,
  LAB_ORDER_STATUSES,
  PAYMENT_METHODS,
} from '../constants/roles.js';

export const departmentCreateSchema = z.object({
  name: z.string().min(2).max(100),
  code: z.string().min(2).max(15),
  description: z.string().max(1000).optional(),
  phone: z.string().max(30).optional(),
  location: z.string().max(100).optional(),
  operatingHours: z.string().max(100).optional(),
  headDoctorId: z.string().optional(),
});

export const appointmentCreateSchema = z.object({
  patientId: z.string().optional(),
  doctorId: z.string().min(1, 'Doctor is required'),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format'),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:mm time format'),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:mm time format').optional(),
  type: z.enum(['in_person', 'telemedicine']).default('in_person'),
  reason: z.string().min(3).max(500),
  notes: z.string().max(1000).optional(),
});

export const appointmentStatusSchema = z.object({
  status: z.enum(APPOINTMENT_STATUSES),
  cancelReason: z.string().max(500).optional(),
  notes: z.string().max(1000).optional(),
});

export const appointmentRescheduleSchema = z.object({
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  notes: z.string().max(500).optional(),
});

export const medicalRecordCreateSchema = z.object({
  patientId: z.string().min(1),
  appointmentId: z.string().optional(),
  chiefComplaint: z.string().min(2).max(500),
  diagnosis: z.string().min(2).max(500),
  icdCode: z.string().max(20).optional(),
  treatmentPlan: z.string().min(2).max(2000),
  consultationNotes: z.string().max(2000).optional(),
  followUpDate: z.string().optional(),
  vitals: z
    .object({
      bloodPressure: z.string().optional(),
      heartRate: z.number().min(20).max(260).optional(),
      temperatureC: z.number().min(30).max(45).optional(),
      spo2: z.number().min(50).max(100).optional(),
      weightKg: z.number().min(0.5).max(500).optional(),
      heightCm: z.number().min(20).max(260).optional(),
    })
    .optional(),
});

export const prescriptionCreateSchema = z.object({
  patientId: z.string().min(1),
  appointmentId: z.string().optional(),
  medicalRecordId: z.string().optional(),
  diagnosis: z.string().min(2).max(500),
  generalInstructions: z.string().max(1000).optional(),
  items: z
    .array(
      z.object({
        medicineId: z.string().optional(),
        medicineName: z.string().min(2).max(150),
        dosage: z.string().min(1).max(80),
        frequency: z.string().min(1).max(80),
        durationDays: z.number().int().min(1).max(365),
        quantityPrescribed: z.number().int().min(1).max(1000),
        instructions: z.string().max(300).optional(),
      }),
    )
    .min(1, 'At least one medicine item is required'),
});

export const labOrderCreateSchema = z.object({
  patientId: z.string().min(1),
  testId: z.string().min(1),
  appointmentId: z.string().optional(),
  priority: z.enum(['Routine', 'Urgent', 'STAT']).default('Routine'),
  clinicalNotes: z.string().max(500).optional(),
});

export const labOrderStatusSchema = z.object({
  status: z.enum(LAB_ORDER_STATUSES),
});

export const labResultCreateSchema = z.object({
  orderId: z.string().min(1),
  resultValue: z.string().min(1).max(200),
  unit: z.string().max(40).optional(),
  referenceRange: z.string().max(120).optional(),
  isAbnormal: z.boolean().default(false),
  findings: z.string().min(2).max(2000),
});

export const invoiceCreateSchema = z.object({
  patientId: z.string().min(1),
  appointmentId: z.string().optional(),
  admissionId: z.string().optional(),
  items: z
    .array(
      z.object({
        category: z.enum(['Consultation', 'Laboratory', 'Pharmacy', 'Admission', 'Procedure', 'Other']),
        description: z.string().min(2).max(200),
        referenceId: z.string().optional(),
        quantity: z.number().int().min(1),
        unitPrice: z.number().min(0),
      }),
    )
    .min(1),
  discountAmount: z.number().min(0).default(0),
  discountReason: z.string().max(300).optional(),
  taxRate: z.number().min(0).max(50).optional(),
  dueDate: z.string().optional(),
});

export const paymentCreateSchema = z.object({
  invoiceId: z.string().min(1),
  amount: z.number().positive(),
  method: z.enum(PAYMENT_METHODS),
  gatewayTransactionId: z.string().max(120).optional(),
  gatewaySignature: z.string().max(256).optional(),
});

export const admissionCreateSchema = z.object({
  patientId: z.string().min(1),
  admittingDoctorId: z.string().min(1),
  bedId: z.string().min(1),
  admissionReason: z.string().min(3).max(1000),
});
