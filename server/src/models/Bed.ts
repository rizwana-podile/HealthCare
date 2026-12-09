import mongoose, { Document, Schema, Types } from 'mongoose';
import { BED_STATUSES } from '../constants/roles.js';

export interface IBed extends Document {
  bedNumber: string;
  roomId: Types.ObjectId;
  wardId: Types.ObjectId;
  status: (typeof BED_STATUSES)[number];
  currentAdmissionId?: Types.ObjectId;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const bedSchema = new Schema<IBed>(
  {
    bedNumber: { type: String, required: true, trim: true },
    roomId: { type: Schema.Types.ObjectId, ref: 'Room', required: true, index: true },
    wardId: { type: Schema.Types.ObjectId, ref: 'Ward', required: true, index: true },
    status: { type: String, enum: BED_STATUSES, default: 'Available', index: true },
    currentAdmissionId: { type: Schema.Types.ObjectId, ref: 'Admission' },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

bedSchema.index({ roomId: 1, bedNumber: 1 }, { unique: true });

export const Bed = mongoose.model<IBed>('Bed', bedSchema);
