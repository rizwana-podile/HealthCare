import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IHospitalSettings extends Document {
  singletonKey: string;
  hospitalName: string;
  tagline: string;
  address: string;
  phone: string;
  emergencyPhone: string;
  email: string;
  taxRatePercent: number;
  currency: string;
  appointmentSlotMinutes: number;
  allowPatientSelfRegistration: boolean;
  workingHours: string;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const hospitalSettingsSchema = new Schema<IHospitalSettings>(
  {
    singletonKey: { type: String, default: 'GLOBAL_SETTINGS', unique: true },
    hospitalName: { type: String, default: 'CarePulse Medical Center' },
    tagline: { type: String, default: 'Compassionate Clinical Excellence, Connected Digitally' },
    address: { type: String, default: '450 Medical Plaza Avenue, Health District' },
    phone: { type: String, default: '+1 (555) 234-5678' },
    emergencyPhone: { type: String, default: '+1 (555) 911-0000' },
    email: { type: String, default: 'contact@carepulse.local' },
    taxRatePercent: { type: Number, default: 5, min: 0, max: 50 },
    currency: { type: String, default: 'USD' },
    appointmentSlotMinutes: { type: Number, default: 30, min: 10, max: 120 },
    allowPatientSelfRegistration: { type: Boolean, default: true },
    workingHours: { type: String, default: 'Mon-Sat 08:00 - 20:00 (24/7 Emergency)' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

export const HospitalSettings = mongoose.model<IHospitalSettings>(
  'HospitalSettings',
  hospitalSettingsSchema,
);
