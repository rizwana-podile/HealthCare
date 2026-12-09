import mongoose, { Document, Schema } from 'mongoose';

export interface ILaboratoryTest extends Document {
  testCode: string;
  name: string;
  category: string;
  sampleType: string;
  normalRange: string;
  unit: string;
  price: number;
  turnaroundHours: number;
  description?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const laboratoryTestSchema = new Schema<ILaboratoryTest>(
  {
    testCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true, index: true },
    category: { type: String, required: true, trim: true, index: true },
    sampleType: { type: String, required: true, trim: true },
    normalRange: { type: String, required: true },
    unit: { type: String, default: '' },
    price: { type: Number, required: true, min: 0 },
    turnaroundHours: { type: Number, default: 24, min: 1 },
    description: { type: String },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

export const LaboratoryTest = mongoose.model<ILaboratoryTest>(
  'LaboratoryTest',
  laboratoryTestSchema,
);
