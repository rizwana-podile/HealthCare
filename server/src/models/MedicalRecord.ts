import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IMedicalRecord extends Document {
  recordNumber: string;
  patientId: Types.ObjectId;
  doctorId: Types.ObjectId;
  appointmentId?: Types.ObjectId;
  visitDate: Date;
  chiefComplaint: string;
  vitals?: {
    bloodPressure?: string;
    heartRate?: number;
    temperatureC?: number;
    spo2?: number;
    weightKg?: number;
    heightCm?: number;
  };
  diagnosis: string;
  icdCode?: string;
  treatmentPlan: string;
  consultationNotes?: string;
  followUpDate?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const medicalRecordSchema = new Schema<IMedicalRecord>(
  {
    recordNumber: { type: String, required: true, unique: true, index: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true, index: true },
    appointmentId: { type: Schema.Types.ObjectId, ref: 'Appointment' },
    visitDate: { type: Date, default: Date.now, index: true },
    chiefComplaint: { type: String, required: true, trim: true },
    vitals: {
      bloodPressure: String,
      heartRate: Number,
      temperatureC: Number,
      spo2: Number,
      weightKg: Number,
      heightCm: Number,
    },
    diagnosis: { type: String, required: true, trim: true },
    icdCode: { type: String, trim: true },
    treatmentPlan: { type: String, required: true },
    consultationNotes: { type: String },
    followUpDate: { type: Date },
  },
  { timestamps: true },
);

export const MedicalRecord = mongoose.model<IMedicalRecord>('MedicalRecord', medicalRecordSchema);
