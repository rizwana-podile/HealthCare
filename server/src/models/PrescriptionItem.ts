import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IPrescriptionItem extends Document {
  prescriptionId: Types.ObjectId;
  medicineId?: Types.ObjectId;
  medicineName: string;
  dosage: string;
  frequency: string;
  durationDays: number;
  quantityPrescribed: number;
  quantityDispensed: number;
  instructions?: string;
  createdAt: Date;
  updatedAt: Date;
}

const prescriptionItemSchema = new Schema<IPrescriptionItem>(
  {
    prescriptionId: {
      type: Schema.Types.ObjectId,
      ref: 'Prescription',
      required: true,
      index: true,
    },
    medicineId: { type: Schema.Types.ObjectId, ref: 'Medicine' },
    medicineName: { type: String, required: true, trim: true },
    dosage: { type: String, required: true, trim: true },
    frequency: { type: String, required: true, trim: true },
    durationDays: { type: Number, required: true, min: 1 },
    quantityPrescribed: { type: Number, required: true, min: 1 },
    quantityDispensed: { type: Number, default: 0, min: 0 },
    instructions: { type: String },
  },
  { timestamps: true },
);

export const PrescriptionItem = mongoose.model<IPrescriptionItem>(
  'PrescriptionItem',
  prescriptionItemSchema,
);
