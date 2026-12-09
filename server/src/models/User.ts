import mongoose, { Document, Schema } from 'mongoose';
import { ALL_ROLES, UserRole } from '../constants/roles.js';

export interface ISessionEntry {
  sessionId: string;
  tokenHash: string;
  userAgent?: string;
  ipAddress?: string;
  createdAt: Date;
  expiresAt: Date;
}

export interface ILoginHistoryEntry {
  loggedInAt: Date;
  ipAddress?: string;
  userAgent?: string;
  success: boolean;
}

export interface IUser extends Document {
  email: string;
  passwordHash: string;
  role: UserRole;
  firstName: string;
  lastName: string;
  phone?: string;
  avatarUrl?: string;
  isActive: boolean;
  sessions: ISessionEntry[];
  loginHistory: ILoginHistoryEntry[];
  passwordResetTokenHash?: string;
  passwordResetExpires?: Date;
  lastLoginAt?: Date;
  notificationPreferences: {
    inApp: boolean;
    email: boolean;
  };
  createdAt: Date;
  updatedAt: Date;
}

const sessionSchema = new Schema<ISessionEntry>(
  {
    sessionId: { type: String, required: true },
    tokenHash: { type: String, required: true },
    userAgent: { type: String },
    ipAddress: { type: String },
    createdAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
  },
  { _id: false },
);

const loginHistorySchema = new Schema<ILoginHistoryEntry>(
  {
    loggedInAt: { type: Date, default: Date.now },
    ipAddress: { type: String },
    userAgent: { type: String },
    success: { type: Boolean, default: true },
  },
  { _id: false },
);

const userSchema = new Schema<IUser>(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ALL_ROLES, required: true, index: true },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    phone: { type: String, trim: true },
    avatarUrl: { type: String },
    isActive: { type: Boolean, default: true, index: true },
    sessions: { type: [sessionSchema], default: [], select: false },
    loginHistory: { type: [loginHistorySchema], default: [] },
    passwordResetTokenHash: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
    lastLoginAt: { type: Date },
    notificationPreferences: {
      inApp: { type: Boolean, default: true },
      email: { type: Boolean, default: true },
    },
  },
  { timestamps: true },
);

userSchema.index({ firstName: 'text', lastName: 'text', email: 'text' });

export const User = mongoose.model<IUser>('User', userSchema);
