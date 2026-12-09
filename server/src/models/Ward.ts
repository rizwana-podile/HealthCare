import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IWard extends Document {
  name: string;
  code: string;
  wardType: 'General' | 'ICU' | 'Pediatric' | 'Maternity' | 'Surgical' | 'Emergency';
  departmentId?: Types.ObjectId;
  floor: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const wardSchema = new Schema<IWard>(
  {
    name: { type: String, required: true, unique: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    wardType: {
      type: String,
      enum: ['General', 'ICU', 'Pediatric', 'Maternity', 'Surgical', 'Emergency'],
      required: true,
    },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department' },
    floor: { type: String, required: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

export const Ward = mongoose.model<IWard>('Ward', wardSchema);
