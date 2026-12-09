import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IAttendance extends Document {
  staffId: Types.ObjectId;
  date: string; // YYYY-MM-DD
  shift: string;
  checkIn?: Date;
  checkOut?: Date;
  status: 'Present' | 'Absent' | 'Late' | 'Half Day' | 'On Leave';
  notes?: string;
  markedBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const attendanceSchema = new Schema<IAttendance>(
  {
    staffId: { type: Schema.Types.ObjectId, ref: 'Staff', required: true, index: true },
    date: { type: String, required: true, index: true },
    shift: { type: String, default: 'Morning' },
    checkIn: { type: Date },
    checkOut: { type: Date },
    status: {
      type: String,
      enum: ['Present', 'Absent', 'Late', 'Half Day', 'On Leave'],
      default: 'Present',
    },
    notes: { type: String },
    markedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

attendanceSchema.index({ staffId: 1, date: 1 }, { unique: true });

export const Attendance = mongoose.model<IAttendance>('Attendance', attendanceSchema);
