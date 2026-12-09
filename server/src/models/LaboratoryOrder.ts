import mongoose, { Document, Schema, Types } from 'mongoose';
import { LAB_ORDER_STATUSES } from '../constants/roles.js';

export interface ILaboratoryOrder extends Document {
  orderNumber: string;
  patientId: Types.ObjectId;
  doctorId?: Types.ObjectId;
  appointmentId?: Types.ObjectId;
  testId: Types.ObjectId;
  priority: 'Routine' | 'Urgent' | 'STAT';
  status: (typeof LAB_ORDER_STATUSES)[number];
  sampleCollectedBy?: Types.ObjectId;
  sampleCollectedAt?: Date;
  clinicalNotes?: string;
  orderedBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const laboratoryOrderSchema = new Schema<ILaboratoryOrder>(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', index: true },
    appointmentId: { type: Schema.Types.ObjectId, ref: 'Appointment' },
    testId: { type: Schema.Types.ObjectId, ref: 'LaboratoryTest', required: true, index: true },
    priority: { type: String, enum: ['Routine', 'Urgent', 'STAT'], default: 'Routine' },
    status: { type: String, enum: LAB_ORDER_STATUSES, default: 'Ordered', index: true },
    sampleCollectedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    sampleCollectedAt: { type: Date },
    clinicalNotes: { type: String },
    orderedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

export const LaboratoryOrder = mongoose.model<ILaboratoryOrder>(
  'LaboratoryOrder',
  laboratoryOrderSchema,
);
