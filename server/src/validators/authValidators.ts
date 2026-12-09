import { z } from 'zod';
import { ALL_ROLES } from '../constants/roles.js';

const strongPassword = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128)
  .regex(/[A-Z]/, 'Password must contain an uppercase letter')
  .regex(/[a-z]/, 'Password must contain a lowercase letter')
  .regex(/[0-9]/, 'Password must contain a number');

export const registerSchema = z.object({
  email: z.string().email('Valid email address is required'),
  password: strongPassword,
  firstName: z.string().min(2).max(60),
  lastName: z.string().min(1).max(60),
  phone: z.string().min(6).max(25).optional(),
  dateOfBirth: z.string().optional(),
  gender: z.enum(['Male', 'Female', 'Other', 'Prefer not to say']).optional(),
  bloodGroup: z
    .enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'])
    .optional(),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1, 'Password is required'),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: strongPassword,
});

export const forgotPasswordSchema = z.object({
  email: z.string().email(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10),
  newPassword: strongPassword,
});

export const updateProfileSchema = z.object({
  firstName: z.string().min(2).max(60).optional(),
  lastName: z.string().min(1).max(60).optional(),
  phone: z.string().max(25).optional(),
  notificationPreferences: z
    .object({
      inApp: z.boolean(),
      email: z.boolean(),
    })
    .optional(),
});

export const adminCreateUserSchema = z.object({
  email: z.string().email(),
  password: strongPassword,
  role: z.enum(ALL_ROLES as [string, ...string[]]),
  firstName: z.string().min(2).max(60),
  lastName: z.string().min(1).max(60),
  phone: z.string().optional(),
  departmentId: z.string().optional(),
  specialization: z.string().optional(),
  licenseNumber: z.string().optional(),
  consultationFee: z.number().min(0).optional(),
  designation: z.string().optional(),
  shiftType: z.enum(['Morning', 'Afternoon', 'Night', 'Rotational']).optional(),
});

export const adminUpdateUserSchema = z.object({
  firstName: z.string().min(2).max(60).optional(),
  lastName: z.string().min(1).max(60).optional(),
  phone: z.string().optional(),
  role: z.enum(ALL_ROLES as [string, ...string[]]).optional(),
  isActive: z.boolean().optional(),
});
