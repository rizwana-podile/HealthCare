import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IRoom extends Document {
  roomNumber: string;
  wardId: Types.ObjectId;
  roomType: 'Single' | 'Double' | 'Shared' | 'ICU Bay';
  dailyRate: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const roomSchema = new Schema<IRoom>(
  {
    roomNumber: { type: String, required: true, trim: true },
    wardId: { type: Schema.Types.ObjectId, ref: 'Ward', required: true, index: true },
    roomType: {
      type: String,
      enum: ['Single', 'Double', 'Shared', 'ICU Bay'],
      default: 'Shared',
    },
    dailyRate: { type: Number, required: true, min: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

roomSchema.index({ wardId: 1, roomNumber: 1 }, { unique: true });

export const Room = mongoose.model<IRoom>('Room', roomSchema);
