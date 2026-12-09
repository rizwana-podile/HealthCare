import mongoose, { Document, Schema, Types } from 'mongoose';
import { APPOINTMENT_STATUSES, AppointmentStatus } from '../constants/roles.js';

export interface IAppointment extends Document {
  appointmentNumber: string;
  patientId: Types.ObjectId;
  doctorId: Types.ObjectId;
  departmentId: Types.ObjectId;
  appointmentDate: string; // YYYY-MM-DD
  startTime: string;       // HH:mm
  endTime: string;         // HH:mm
  type: 'in_person' | 'telemedicine';
  status: AppointmentStatus;
  reason: string;
  notes?: string;
  cancelReason?: string;
  bookedBy: Types.ObjectId;
  telemedicine?: {
    provider: string;
    roomId: string;
    meetingUrl: string;
    sessionStatus: 'Scheduled' | 'In Progress' | 'Ended' | 'Cancelled';
    startedAt?: Date;
    endedAt?: Date;
  };
  createdAt: Date;
  updatedAt: Date;
}

const appointmentSchema = new Schema<IAppointment>(
  {
    appointmentNumber: { type: String, required: true, unique: true, index: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    appointmentDate: { type: String, required: true, index: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    type: { type: String, enum: ['in_person', 'telemedicine'], default: 'in_person' },
    status: { type: String, enum: APPOINTMENT_STATUSES, default: 'Pending', index: true },
    reason: { type: String, required: true, trim: true },
    notes: { type: String },
    cancelReason: { type: String },
    bookedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    telemedicine: {
      provider: String,
      roomId: String,
      meetingUrl: String,
      sessionStatus: {
        type: String,
        enum: ['Scheduled', 'In Progress', 'Ended', 'Cancelled'],
      },
      startedAt: Date,
      endedAt: Date,
    },
  },
  { timestamps: true },
);

appointmentSchema.index({ doctorId: 1, appointmentDate: 1, startTime: 1 });
appointmentSchema.index({ patientId: 1, appointmentDate: -1 });

export const Appointment = mongoose.model<IAppointment>('Appointment', appointmentSchema);
