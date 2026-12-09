import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IDocumentRecord extends Document {
  ownerPatientId?: Types.ObjectId;
  uploadedBy: Types.ObjectId;
  category:
    | 'medical_record'
    | 'lab_report'
    | 'prescription'
    | 'invoice'
    | 'admission'
    | 'discharge_summary'
    | 'other';
  title: string;
  originalName: string;
  safeFileName: string;
  mimeType: string;
  sizeBytes: number;
  storagePath: string;
  relatedEntityId?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const documentSchema = new Schema<IDocumentRecord>(
  {
    ownerPatientId: { type: Schema.Types.ObjectId, ref: 'Patient', index: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    category: {
      type: String,
      enum: [
        'medical_record',
        'lab_report',
        'prescription',
        'invoice',
        'admission',
        'discharge_summary',
        'other',
      ],
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    originalName: { type: String, required: true },
    safeFileName: { type: String, required: true, unique: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    storagePath: { type: String, required: true },
    relatedEntityId: { type: String },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

export const DocumentRecord = mongoose.model<IDocumentRecord>('Document', documentSchema);
