import mongoose, { Document, Schema, Types } from 'mongoose';
import { INVOICE_STATUSES } from '../constants/roles.js';

export interface IInvoiceItem {
  category: 'Consultation' | 'Laboratory' | 'Pharmacy' | 'Admission' | 'Procedure' | 'Other';
  description: string;
  referenceId?: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface IInvoice extends Document {
  invoiceNumber: string;
  patientId: Types.ObjectId;
  appointmentId?: Types.ObjectId;
  admissionId?: Types.ObjectId;
  items: IInvoiceItem[];
  subtotal: number;
  discountAmount: number;
  discountReason?: string;
  discountAuthorizedBy?: Types.ObjectId;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  status: (typeof INVOICE_STATUSES)[number];
  dueDate: Date;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const invoiceItemSchema = new Schema<IInvoiceItem>(
  {
    category: {
      type: String,
      enum: ['Consultation', 'Laboratory', 'Pharmacy', 'Admission', 'Procedure', 'Other'],
      required: true,
    },
    description: { type: String, required: true, trim: true },
    referenceId: { type: String },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const invoiceSchema = new Schema<IInvoice>(
  {
    invoiceNumber: { type: String, required: true, unique: true, index: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    appointmentId: { type: Schema.Types.ObjectId, ref: 'Appointment' },
    admissionId: { type: Schema.Types.ObjectId, ref: 'Admission' },
    items: { type: [invoiceItemSchema], required: true, validate: [(v: unknown[]) => v.length > 0, 'At least one invoice item is required'] },
    subtotal: { type: Number, required: true, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    discountReason: { type: String },
    discountAuthorizedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    taxRate: { type: Number, default: 5, min: 0 },
    taxAmount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    balanceDue: { type: Number, required: true, min: 0 },
    status: { type: String, enum: INVOICE_STATUSES, default: 'Issued', index: true },
    dueDate: { type: Date, required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

export const Invoice = mongoose.model<IInvoice>('Invoice', invoiceSchema);
