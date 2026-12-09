import React, { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { HeartPulse } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Button } from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/FormControls';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { PublicLayout } from '../../layouts/PublicLayout';
import { api, getApiErrorMessage } from '../../services/api';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const registerSchema = z.object({
  firstName: z.string().min(2, 'First name must be at least 2 characters'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Valid email required'),
  phone: z.string().min(6, 'Phone number required'),
  gender: z.enum(['Male', 'Female', 'Other', 'Prefer not to say']),
  bloodGroup: z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown']),
  password: z
    .string()
    .min(8, 'Minimum 8 characters')
    .regex(/[A-Z]/, 'Include an uppercase letter')
    .regex(/[0-9]/, 'Include a number'),
});

const DEMO_ROLES = [
  { role: 'Super Admin', email: 'superadmin@carepulse.local' },
  { role: 'Hospital Admin', email: 'admin@carepulse.local' },
  { role: 'Doctor', email: 'doctor@carepulse.local' },
  { role: 'Nurse', email: 'nurse@carepulse.local' },
  { role: 'Receptionist', email: 'receptionist@carepulse.local' },
  { role: 'Patient', email: 'patient@carepulse.local' },
  { role: 'Lab Technician', email: 'labtech@carepulse.local' },
  { role: 'Pharmacist', email: 'pharmacist@carepulse.local' },
  { role: 'Billing Staff', email: 'billing@carepulse.local' },
];

export function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: z.infer<typeof loginSchema>) => {
    setServerError('');
    try {
      await login(values.email, values.password);
      showToast('Signed in successfully', 'success');
      navigate('/dashboard');
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Invalid credentials'));
    }
  };

  return (
    <PublicLayout>
      <div className="mx-auto grid max-w-5xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-2">
        <div className="healthcare-card p-7">
          <div className="flex items-center gap-2 text-brand-600">
            <HeartPulse className="h-5 w-5" />
            <span className="text-sm font-semibold">CarePulse Secure Portal</span>
          </div>
          <h1 className="mt-3 text-2xl font-bold text-slate-900">Sign In to Your Account</h1>
          <p className="mt-1 text-sm text-slate-500">
            Access your role-specific dashboard and clinical workflows.
          </p>

          {serverError && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
            <Input
              label="Email Address"
              type="email"
              placeholder="you@carepulse.local"
              error={errors.email?.message}
              {...register('email')}
            />
            <Input
              label="Password"
              type="password"
              placeholder="Enter your password"
              error={errors.password?.message}
              {...register('password')}
            />
            <div className="flex items-center justify-between text-xs">
              <Link to="/forgot-password" className="font-medium text-brand-600 hover:underline">
                Forgot password?
              </Link>
              <Link to="/register" className="font-medium text-brand-600 hover:underline">
                New patient? Register
              </Link>
            </div>
            <Button type="submit" loading={isSubmitting} className="w-full">
              Sign In
            </Button>
          </form>
        </div>

        {/* Seeded Dev Role Accounts Helper */}
        <div className="healthcare-card bg-pastel-blue/60 p-6">
          <h2 className="text-base font-semibold text-slate-900">
            Seeded Role Accounts (Development Mode)
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            After running the database seed script, click any role below to fill credentials (password:{' '}
            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-brand-700">
              CarePulse@2026
            </code>
            ).
          </p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {DEMO_ROLES.map((item) => (
              <button
                key={item.email}
                type="button"
                onClick={() => {
                  setValue('email', item.email);
                  setValue('password', 'CarePulse@2026');
                }}
                className="rounded-lg border border-brand-200 bg-white px-3 py-2 text-left transition-colors hover:border-brand-400 hover:bg-brand-50"
              >
                <span className="block text-xs font-semibold text-slate-900">{item.role}</span>
                <span className="block truncate text-[11px] text-slate-500">{item.email}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

export function RegisterPage() {
  const { register: registerUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      gender: 'Prefer not to say',
      bloodGroup: 'Unknown',
    },
  });

  const onSubmit = async (values: z.infer<typeof registerSchema>) => {
    setServerError('');
    try {
      await registerUser(values);
      showToast('Patient account created!', 'success');
      navigate('/dashboard');
    } catch (err) {
      setServerError(getApiErrorMessage(err));
    }
  };

  return (
    <PublicLayout>
      <div className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <div className="healthcare-card p-7">
          <h1 className="text-2xl font-bold text-slate-900">Patient Registration</h1>
          <p className="mt-1 text-sm text-slate-500">
            Create your CarePulse patient portal account to book visits and view medical records.
          </p>

          {serverError && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="First Name" error={errors.firstName?.message} {...register('firstName')} />
              <Input label="Last Name" error={errors.lastName?.message} {...register('lastName')} />
            </div>
            <Input label="Email Address" type="email" error={errors.email?.message} {...register('email')} />
            <Input label="Phone Number" error={errors.phone?.message} {...register('phone')} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label="Gender"
                {...register('gender')}
                options={[
                  { label: 'Prefer not to say', value: 'Prefer not to say' },
                  { label: 'Female', value: 'Female' },
                  { label: 'Male', value: 'Male' },
                  { label: 'Other', value: 'Other' },
                ]}
              />
              <Select
                label="Blood Group"
                {...register('bloodGroup')}
                options={['Unknown', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => ({
                  label: bg,
                  value: bg,
                }))}
              />
            </div>
            <Input
              label="Password"
              type="password"
              helperText="Min 8 characters with uppercase and numeric digit."
              error={errors.password?.message}
              {...register('password')}
            />
            <Button type="submit" loading={isSubmitting} className="w-full">
              Create Patient Account
            </Button>
          </form>

          <p className="mt-4 text-center text-xs text-slate-500">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-brand-600 hover:underline">
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </PublicLayout>
  );
}

export function ForgotPasswordPage() {
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [devToken, setDevToken] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const requestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      if (res.data.data?.devResetToken) {
        setDevToken(res.data.data.devResetToken);
        setResetToken(res.data.data.devResetToken);
      }
      showToast('If that email exists, reset instructions have been sent.', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  const confirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token: resetToken, newPassword });
      showToast('Password has been reset. You may now sign in.', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PublicLayout>
      <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
        <div className="healthcare-card space-y-6 p-6">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Password Recovery</h1>
            <p className="mt-1 text-xs text-slate-500">
              Request a secure reset token and set a new password.
            </p>
          </div>

          <form onSubmit={requestReset} className="space-y-3">
            <Input
              label="Account Email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Button type="submit" loading={loading} className="w-full">
              Send Reset Token
            </Button>
          </form>

          {devToken && (
            <div className="rounded-lg border border-brand-200 bg-brand-50 p-3 text-xs text-brand-900">
              Dev Mode Token: <code className="font-mono font-semibold">{devToken}</code>
            </div>
          )}

          <form onSubmit={confirmReset} className="space-y-3 border-t border-slate-100 pt-4">
            <Input
              label="Reset Token"
              required
              value={resetToken}
              onChange={(e) => setResetToken(e.target.value)}
            />
            <Input
              label="New Password"
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <Button type="submit" variant="secondary" loading={loading} className="w-full">
              Reset Password
            </Button>
          </form>
        </div>
      </div>
    </PublicLayout>
  );
}
