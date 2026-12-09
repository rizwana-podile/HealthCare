import mongoose, { Document, Schema, Types } from 'mongoose';
import { ADMISSION_STATUSES } from '../constants/roles.js';

export interface ITransferEntry {
  fromBedId: Types.ObjectId;
  toBedId: Types.ObjectId;
  transferredAt: Date;
  reason?: string;
  transferredBy: Types.ObjectId;
}

export interface IAdmission extends Document {
  admissionNumber: string;
  patientId: Types.ObjectId;
  admittingDoctorId: Types.ObjectId;
  wardId: Types.ObjectId;
  roomId: Types.ObjectId;
  bedId: Types.ObjectId;
  admissionDate: Date;
  dischargeDate?: Date;
  status: (typeof ADMISSION_STATUSES)[number];
  admissionReason: string;
  dischargeSummary?: string;
  transferHistory: ITransferEntry[];
  admittedBy: Types.ObjectId;
  dischargedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const admissionSchema = new Schema<IAdmission>(
  {
    admissionNumber: { type: String, required: true, unique: true, index: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    admittingDoctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true },
    wardId: { type: Schema.Types.ObjectId, ref: 'Ward', required: true },
    roomId: { type: Schema.Types.ObjectId, ref: 'Room', required: true },
    bedId: { type: Schema.Types.ObjectId, ref: 'Bed', required: true, index: true },
    admissionDate: { type: Date, default: Date.now },
    dischargeDate: { type: Date },
    status: { type: String, enum: ADMISSION_STATUSES, default: 'Admitted', index: true },
    admissionReason: { type: String, required: true },
    dischargeSummary: { type: String },
    transferHistory: {
      type: [
        {
          fromBedId: { type: Schema.Types.ObjectId, ref: 'Bed', required: true },
          toBedId: { type: Schema.Types.ObjectId, ref: 'Bed', required: true },
          transferredAt: { type: Date, default: Date.now },
          reason: String,
          transferredBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        },
      ],
      default: [],
    },
    admittedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    dischargedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

export const Admission = mongoose.model<IAdmission>('Admission', admissionSchema);
