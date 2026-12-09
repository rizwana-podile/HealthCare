import mongoose, { Document, Schema, Types } from 'mongoose';
import { PRESCRIPTION_STATUSES } from '../constants/roles.js';

export interface IPrescription extends Document {
  prescriptionNumber: string;
  patientId: Types.ObjectId;
  doctorId: Types.ObjectId;
  appointmentId?: Types.ObjectId;
  medicalRecordId?: Types.ObjectId;
  diagnosis: string;
  generalInstructions?: string;
  status: (typeof PRESCRIPTION_STATUSES)[number];
  dispensedBy?: Types.ObjectId;
  dispensedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const prescriptionSchema = new Schema<IPrescription>(
  {
    prescriptionNumber: { type: String, required: true, unique: true, index: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true, index: true },
    appointmentId: { type: Schema.Types.ObjectId, ref: 'Appointment' },
    medicalRecordId: { type: Schema.Types.ObjectId, ref: 'MedicalRecord' },
    diagnosis: { type: String, required: true, trim: true },
    generalInstructions: { type: String },
    status: { type: String, enum: PRESCRIPTION_STATUSES, default: 'Pending', index: true },
    dispensedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    dispensedAt: { type: Date },
  },
  { timestamps: true },
);

export const Prescription = mongoose.model<IPrescription>('Prescription', prescriptionSchema);
