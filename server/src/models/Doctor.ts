import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IAvailabilitySlot {
  dayOfWeek: number; // 0 (Sunday) - 6 (Saturday)
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  slotDurationMinutes: number;
}

export interface IDoctor extends Document {
  userId: Types.ObjectId;
  doctorCode: string;
  departmentId: Types.ObjectId;
  specialization: string;
  qualifications: string[];
  experienceYears: number;
  licenseNumber: string;
  consultationFee: number;
  telemedicineEnabled: boolean;
  bio?: string;
  availabilitySlots: IAvailabilitySlot[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const availabilitySlotSchema = new Schema<IAvailabilitySlot>(
  {
    dayOfWeek: { type: Number, min: 0, max: 6, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    slotDurationMinutes: { type: Number, default: 30, min: 10, max: 120 },
  },
  { _id: false },
);

const doctorSchema = new Schema<IDoctor>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    doctorCode: { type: String, required: true, unique: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    specialization: { type: String, required: true, trim: true, index: true },
    qualifications: { type: [String], default: [] },
    experienceYears: { type: Number, default: 0, min: 0 },
    licenseNumber: { type: String, required: true, unique: true, trim: true },
    consultationFee: { type: Number, required: true, min: 0, default: 500 },
    telemedicineEnabled: { type: Boolean, default: true },
    bio: { type: String, default: '' },
    availabilitySlots: { type: [availabilitySlotSchema], default: [] },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

export const Doctor = mongoose.model<IDoctor>('Doctor', doctorSchema);
