import mongoose, { Document, Schema } from 'mongoose';

export interface IMedicine extends Document {
  medicineCode: string;
  name: string;
  genericName: string;
  category: string;
  dosageForm: string;
  strength: string;
  manufacturer: string;
  unitPrice: number;
  reorderLevel: number;
  requiresPrescription: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const medicineSchema = new Schema<IMedicine>(
  {
    medicineCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true, index: true },
    genericName: { type: String, required: true, trim: true, index: true },
    category: { type: String, required: true, trim: true, index: true },
    dosageForm: { type: String, required: true, trim: true },
    strength: { type: String, required: true, trim: true },
    manufacturer: { type: String, default: 'CarePulse Pharma' },
    unitPrice: { type: Number, required: true, min: 0 },
    reorderLevel: { type: Number, default: 25, min: 0 },
    requiresPrescription: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

export const Medicine = mongoose.model<IMedicine>('Medicine', medicineSchema);
