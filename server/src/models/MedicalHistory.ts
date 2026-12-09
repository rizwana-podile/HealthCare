import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IAllergy {
  allergen: string;
  severity: 'Mild' | 'Moderate' | 'Severe';
  reaction: string;
}

export interface IMedicalHistory extends Document {
  patientId: Types.ObjectId;
  allergies: IAllergy[];
  chronicConditions: string[];
  pastSurgeries: {
    procedure: string;
    year?: number;
    notes?: string;
  }[];
  familyHistory: string[];
  immunizations: {
    vaccine: string;
    dateAdministered?: Date;
  }[];
  smokingStatus?: string;
  alcoholUse?: string;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const medicalHistorySchema = new Schema<IMedicalHistory>(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, unique: true, index: true },
    allergies: {
      type: [
        {
          allergen: { type: String, required: true },
          severity: { type: String, enum: ['Mild', 'Moderate', 'Severe'], default: 'Moderate' },
          reaction: { type: String, default: '' },
        },
      ],
      default: [],
    },
    chronicConditions: { type: [String], default: [] },
    pastSurgeries: {
      type: [
        {
          procedure: { type: String, required: true },
          year: Number,
          notes: String,
        },
      ],
      default: [],
    },
    familyHistory: { type: [String], default: [] },
    immunizations: {
      type: [
        {
          vaccine: { type: String, required: true },
          dateAdministered: Date,
        },
      ],
      default: [],
    },
    smokingStatus: { type: String, default: 'Unknown' },
    alcoholUse: { type: String, default: 'Unknown' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

export const MedicalHistory = mongoose.model<IMedicalHistory>(
  'MedicalHistory',
  medicalHistorySchema,
);
