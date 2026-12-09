import mongoose, { Document, Schema, Types } from 'mongoose';
import { PAYMENT_METHODS } from '../constants/roles.js';

export interface IPayment extends Document {
  paymentNumber: string;
  invoiceId: Types.ObjectId;
  patientId: Types.ObjectId;
  amount: number;
  method: (typeof PAYMENT_METHODS)[number];
  gatewayProvider?: string;
  gatewayTransactionId?: string;
  verificationStatus: 'Pending' | 'Verified' | 'Failed' | 'Refunded';
  isRefund: boolean;
  refundReason?: string;
  processedBy: Types.ObjectId;
  paidAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    paymentNumber: { type: String, required: true, unique: true, index: true },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', required: true, index: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    amount: { type: Number, required: true, min: 0.01 },
    method: { type: String, enum: PAYMENT_METHODS, required: true },
    gatewayProvider: { type: String },
    gatewayTransactionId: { type: String },
    verificationStatus: {
      type: String,
      enum: ['Pending', 'Verified', 'Failed', 'Refunded'],
      default: 'Pending',
      index: true,
    },
    isRefund: { type: Boolean, default: false },
    refundReason: { type: String },
    processedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    paidAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

export const Payment = mongoose.model<IPayment>('Payment', paymentSchema);
