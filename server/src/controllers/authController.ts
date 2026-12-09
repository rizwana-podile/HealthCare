import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { Request, Response } from 'express';
import { ROLES } from '../constants/roles.js';
import { env } from '../config/env.js';
import { recordAuditLog } from '../middleware/audit.js';
import { Patient } from '../models/Patient.js';
import { MedicalHistory } from '../models/MedicalHistory.js';
import { User } from '../models/User.js';
import { createNotification } from '../services/notificationService.js';
import { sendCreated, sendSuccess } from '../utils/apiResponse.js';
import { generateCode } from '../utils/codeGenerator.js';
import { BadRequestError, ConflictError, UnauthorizedError } from '../utils/errors.js';
import { hashToken, signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt.js';

const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: env.cookieSecure,
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: '/api/auth',
};

function buildSafeUser(user: any) {
  return {
    id: user._id.toString(),
    email: user.email,
    role: user.role,
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone,
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt,
    notificationPreferences: user.notificationPreferences,
  };
}

export async function register(req: Request, res: Response) {
  const { email, password, firstName, lastName, phone, dateOfBirth, gender, bloodGroup } =
    req.body;

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new ConflictError('An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const sessionId = crypto.randomUUID();
  const tokenId = crypto.randomUUID();

  const user = await User.create({
    email: email.toLowerCase(),
    passwordHash,
    role: ROLES.PATIENT,
    firstName,
    lastName,
    phone,
    isActive: true,
    lastLoginAt: new Date(),
    loginHistory: [
      {
        loggedInAt: new Date(),
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        success: true,
      },
    ],
  });

  const patient = await Patient.create({
    userId: user._id,
    patientCode: generateCode('PAT'),
    dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : undefined,
    gender: gender || 'Prefer not to say',
    bloodGroup: bloodGroup || 'Unknown',
  });

  await MedicalHistory.create({
    patientId: patient._id,
    updatedBy: user._id,
  });

  const accessToken = signAccessToken({
    sub: user._id.toString(),
    role: user.role,
    email: user.email,
    sessionId,
  });
  const refreshToken = signRefreshToken({
    sub: user._id.toString(),
    sessionId,
    tokenId,
  });

  user.sessions.push({
    sessionId,
    tokenHash: hashToken(refreshToken),
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });
  await user.save();

  await recordAuditLog({
    req,
    actorId: user._id.toString(),
    actorEmail: user.email,
    actorRole: user.role,
    action: 'USER_REGISTER',
    resourceType: 'User',
    resourceId: user._id.toString(),
    statusCode: 201,
  });

  res.cookie('refreshToken', refreshToken, REFRESH_COOKIE_OPTIONS);

  return sendCreated(
    res,
    {
      user: buildSafeUser(user),
      patientId: patient._id.toString(),
      patientCode: patient.patientCode,
      accessToken,
      refreshToken,
    },
    'Patient account registered successfully',
  );
}

export async function login(req: Request, res: Response) {
  const { email, password } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash +sessions');

  if (!user) {
    throw new UnauthorizedError('Invalid email or password');
  }
  if (!user.isActive) {
    throw new UnauthorizedError('Your account has been deactivated. Please contact an administrator.');
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    user.loginHistory.unshift({
      loggedInAt: new Date(),
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      success: false,
    });
    user.loginHistory = user.loginHistory.slice(0, 20);
    await user.save();

    await recordAuditLog({
      req,
      actorId: user._id.toString(),
      actorEmail: user.email,
      actorRole: user.role,
      action: 'LOGIN_FAILED',
      resourceType: 'User',
      resourceId: user._id.toString(),
      statusCode: 401,
    });
    throw new UnauthorizedError('Invalid email or password');
  }

  const sessionId = crypto.randomUUID();
  const tokenId = crypto.randomUUID();
  const accessToken = signAccessToken({
    sub: user._id.toString(),
    role: user.role,
    email: user.email,
    sessionId,
  });
  const refreshToken = signRefreshToken({
    sub: user._id.toString(),
    sessionId,
    tokenId,
  });

  const now = new Date();
  user.sessions = user.sessions.filter((s) => s.expiresAt > now).slice(-9);
  user.sessions.push({
    sessionId,
    tokenHash: hashToken(refreshToken),
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
    createdAt: now,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });
  user.lastLoginAt = now;
  user.loginHistory.unshift({
    loggedInAt: now,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
    success: true,
  });
  user.loginHistory = user.loginHistory.slice(0, 20);
  await user.save();

  await recordAuditLog({
    req,
    actorId: user._id.toString(),
    actorEmail: user.email,
    actorRole: user.role,
    action: 'USER_LOGIN',
    resourceType: 'User',
    resourceId: user._id.toString(),
    statusCode: 200,
  });

  res.cookie('refreshToken', refreshToken, REFRESH_COOKIE_OPTIONS);

  return sendSuccess(
    res,
    {
      user: buildSafeUser(user),
      accessToken,
      refreshToken,
    },
    'Login successful',
  );
}

export async function refresh(req: Request, res: Response) {
  const incomingToken = req.body.refreshToken || req.cookies?.refreshToken;
  if (!incomingToken) {
    throw new UnauthorizedError('Refresh token is missing');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(incomingToken);
  } catch {
    throw new UnauthorizedError('Invalid or expired refresh token');
  }

  const user = await User.findById(decoded.sub).select('+sessions');
  if (!user || !user.isActive) {
    throw new UnauthorizedError('Account not available');
  }

  const incomingHash = hashToken(incomingToken);
  const sessionIdx = user.sessions.findIndex(
    (s) => s.sessionId === decoded.sessionId && s.expiresAt > new Date(),
  );

  if (sessionIdx === -1) {
    throw new UnauthorizedError('Refresh session is invalid or has been revoked');
  }

  // Refresh token reuse detection: if token hash mismatches an active session, revoke the session immediately
  if (user.sessions[sessionIdx].tokenHash !== incomingHash) {
    user.sessions.splice(sessionIdx, 1);
    await user.save();
    await recordAuditLog({
      req,
      actorId: user._id.toString(),
      actorEmail: user.email,
      actorRole: user.role,
      action: 'REFRESH_TOKEN_REUSE_DETECTED',
      resourceType: 'User',
      resourceId: user._id.toString(),
      statusCode: 401,
    });
    throw new UnauthorizedError('Refresh token reuse detected. Session has been revoked.');
  }

  const newAccessToken = signAccessToken({
    sub: user._id.toString(),
    role: user.role,
    email: user.email,
    sessionId: decoded.sessionId,
  });
  const newRefreshToken = signRefreshToken({
    sub: user._id.toString(),
    sessionId: decoded.sessionId,
    tokenId: crypto.randomUUID(),
  });

  user.sessions[sessionIdx].tokenHash = hashToken(newRefreshToken);
  user.sessions[sessionIdx].expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await user.save();

  res.cookie('refreshToken', newRefreshToken, REFRESH_COOKIE_OPTIONS);

  return sendSuccess(
    res,
    {
      user: buildSafeUser(user),
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    },
    'Token refreshed',
  );
}

export async function logout(req: Request, res: Response) {
  if (req.user) {
    await User.updateOne(
      { _id: req.user.id },
      { $pull: { sessions: { sessionId: req.user.sessionId } } },
    );
    await recordAuditLog({
      req,
      action: 'USER_LOGOUT',
      resourceType: 'User',
      resourceId: req.user.id,
      statusCode: 200,
    });
  }
  res.clearCookie('refreshToken', { path: '/api/auth' });
  return sendSuccess(res, null, 'Logged out successfully');
}

export async function logoutAll(req: Request, res: Response) {
  if (req.user) {
    await User.updateOne({ _id: req.user.id }, { $set: { sessions: [] } });
    await recordAuditLog({
      req,
      action: 'USER_LOGOUT_ALL_SESSIONS',
      resourceType: 'User',
      resourceId: req.user.id,
      statusCode: 200,
    });
  }
  res.clearCookie('refreshToken', { path: '/api/auth' });
  return sendSuccess(res, null, 'All active sessions revoked');
}

export async function getMe(req: Request, res: Response) {
  const user = await User.findById(req.user!.id);
  if (!user) throw new UnauthorizedError('User not found');
  return sendSuccess(res, buildSafeUser(user), 'Current user profile');
}

export async function updateMyProfile(req: Request, res: Response) {
  const updates: Record<string, unknown> = {};
  if (req.body.firstName) updates.firstName = req.body.firstName;
  if (req.body.lastName) updates.lastName = req.body.lastName;
  if (req.body.phone !== undefined) updates.phone = req.body.phone;
  if (req.body.notificationPreferences) {
    updates.notificationPreferences = req.body.notificationPreferences;
  }

  const user = await User.findByIdAndUpdate(
    req.user!.id,
    { $set: updates },
    { returnDocument: 'after' },
  );
  return sendSuccess(res, buildSafeUser(user), 'Profile updated');
}

export async function changePassword(req: Request, res: Response) {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user!.id).select('+passwordHash +sessions');
  if (!user) throw new UnauthorizedError('User not found');

  const valid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!valid) {
    throw new BadRequestError('Current password is incorrect');
  }

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  // Revoke other sessions while preserving current session
  user.sessions = user.sessions.filter((s) => s.sessionId === req.user!.sessionId);
  await user.save();

  await recordAuditLog({
    req,
    action: 'PASSWORD_CHANGED',
    resourceType: 'User',
    resourceId: user._id.toString(),
    statusCode: 200,
  });

  return sendSuccess(res, null, 'Password updated successfully');
}

export async function forgotPassword(req: Request, res: Response) {
  const { email } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() }).select(
    '+passwordResetTokenHash +passwordResetExpires',
  );

  let devResetToken: string | undefined;
  if (user && user.isActive) {
    const rawToken = crypto.randomBytes(24).toString('hex');
    user.passwordResetTokenHash = hashToken(rawToken);
    user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();

    await createNotification({
      recipientId: user._id,
      type: 'password_reset',
      title: 'Password Reset Requested',
      message: `Use reset token ${rawToken} within 60 minutes to reset your CarePulse password.`,
      channel: 'email',
    });

    if (env.nodeEnv !== 'production') {
      devResetToken = rawToken;
    }
  }

  return sendSuccess(
    res,
    env.nodeEnv !== 'production' && devResetToken ? { devResetToken } : null,
    'If an account exists for that email, password reset instructions have been dispatched.',
  );
}

export async function resetPassword(req: Request, res: Response) {
  const { token, newPassword } = req.body;
  const tokenHash = hashToken(token);

  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpires: { $gt: new Date() },
  }).select('+passwordHash +sessions +passwordResetTokenHash +passwordResetExpires');

  if (!user) {
    throw new BadRequestError('Invalid or expired password reset token');
  }

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpires = undefined;
  user.sessions = [];
  await user.save();

  await recordAuditLog({
    req,
    actorId: user._id.toString(),
    actorEmail: user.email,
    actorRole: user.role,
    action: 'PASSWORD_RESET',
    resourceType: 'User',
    resourceId: user._id.toString(),
    statusCode: 200,
  });

  return sendSuccess(res, null, 'Password reset successful. Please sign in with your new password.');
}

export async function getSessionsAndHistory(req: Request, res: Response) {
  const user = await User.findById(req.user!.id).select('+sessions loginHistory');
  if (!user) throw new UnauthorizedError('User not found');

  const activeSessions = user.sessions
    .filter((s) => s.expiresAt > new Date())
    .map((s) => ({
      sessionId: s.sessionId,
      ipAddress: s.ipAddress,
      userAgent: s.userAgent,
      createdAt: s.createdAt,
      expiresAt: s.expiresAt,
      isCurrent: s.sessionId === req.user!.sessionId,
    }));

  return sendSuccess(
    res,
    {
      activeSessions,
      loginHistory: user.loginHistory.slice(0, 20),
    },
    'Session and login history fetched',
  );
}

export async function revokeSession(req: Request, res: Response) {
  await User.updateOne(
    { _id: req.user!.id },
    { $pull: { sessions: { sessionId: req.params.sessionId } } },
  );
  return sendSuccess(res, null, 'Session revoked');
}
