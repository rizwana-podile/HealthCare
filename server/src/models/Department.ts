import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IDepartment extends Document {
  name: string;
  code: string;
  description: string;
  headDoctorId?: Types.ObjectId;
  phone?: string;
  location?: string;
  operatingHours?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const departmentSchema = new Schema<IDepartment>(
  {
    name: { type: String, required: true, unique: true, trim: true, index: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    description: { type: String, default: '' },
    headDoctorId: { type: Schema.Types.ObjectId, ref: 'Doctor' },
    phone: { type: String, trim: true },
    location: { type: String, trim: true },
    operatingHours: { type: String, default: 'Mon-Sat 08:00 - 20:00' },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

export const Department = mongoose.model<IDepartment>('Department', departmentSchema);
