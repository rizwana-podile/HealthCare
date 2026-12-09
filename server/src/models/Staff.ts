import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ICareTask {
  _id?: Types.ObjectId;
  patientId: Types.ObjectId;
  title: string;
  description?: string;
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  status: 'Pending' | 'In Progress' | 'Completed';
  dueAt?: Date;
  completedAt?: Date;
}

export interface IStaff extends Document {
  userId: Types.ObjectId;
  staffCode: string;
  staffType: 'nurse' | 'receptionist' | 'lab_tech' | 'pharmacist' | 'billing_staff' | 'hospital_admin';
  departmentId?: Types.ObjectId;
  designation: string;
  shiftType: 'Morning' | 'Afternoon' | 'Night' | 'Rotational';
  joiningDate: Date;
  dutyRoster: {
    dayOfWeek: number;
    shift: string;
    wardOrArea?: string;
  }[];
  careTasks: ICareTask[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const careTaskSchema = new Schema<ICareTask>(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String },
    priority: { type: String, enum: ['Low', 'Medium', 'High', 'Urgent'], default: 'Medium' },
    status: { type: String, enum: ['Pending', 'In Progress', 'Completed'], default: 'Pending' },
    dueAt: { type: Date },
    completedAt: { type: Date },
  },
  { timestamps: true },
);

const staffSchema = new Schema<IStaff>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    staffCode: { type: String, required: true, unique: true, index: true },
    staffType: {
      type: String,
      enum: ['nurse', 'receptionist', 'lab_tech', 'pharmacist', 'billing_staff', 'hospital_admin'],
      required: true,
      index: true,
    },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', index: true },
    designation: { type: String, required: true, trim: true },
    shiftType: {
      type: String,
      enum: ['Morning', 'Afternoon', 'Night', 'Rotational'],
      default: 'Morning',
    },
    joiningDate: { type: Date, default: Date.now },
    dutyRoster: {
      type: [
        {
          dayOfWeek: { type: Number, min: 0, max: 6, required: true },
          shift: { type: String, required: true },
          wardOrArea: { type: String },
        },
      ],
      default: [],
    },
    careTasks: { type: [careTaskSchema], default: [] },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

export const Staff = mongoose.model<IStaff>('Staff', staffSchema);
