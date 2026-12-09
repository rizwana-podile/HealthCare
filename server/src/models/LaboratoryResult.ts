import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ILaboratoryResult extends Document {
  orderId: Types.ObjectId;
  patientId: Types.ObjectId;
  technicianId: Types.ObjectId;
  resultValue: string;
  unit?: string;
  referenceRange?: string;
  isAbnormal: boolean;
  findings: string;
  disclaimer: string;
  reportDocumentId?: Types.ObjectId;
  verifiedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const laboratoryResultSchema = new Schema<ILaboratoryResult>(
  {
    orderId: {
      type: Schema.Types.ObjectId,
      ref: 'LaboratoryOrder',
      required: true,
      unique: true,
      index: true,
    },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    technicianId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    resultValue: { type: String, required: true },
    unit: { type: String },
    referenceRange: { type: String },
    isAbnormal: { type: Boolean, default: false },
    findings: { type: String, required: true },
    disclaimer: {
      type: String,
      default: 'Sample/synthetic demonstration data only — not for clinical diagnosis.',
    },
    reportDocumentId: { type: Schema.Types.ObjectId, ref: 'Document' },
    verifiedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

export const LaboratoryResult = mongoose.model<ILaboratoryResult>(
  'LaboratoryResult',
  laboratoryResultSchema,
);
