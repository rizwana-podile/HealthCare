import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { pinoHttp } from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { openApiSpec } from './config/swagger.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { apiLimiter } from './middleware/rateLimiters.js';
import { sanitizeRequest } from './middleware/sanitizeMiddleware.js';

import adminRoutes from './routes/adminRoutes.js';
import admissionRoutes from './routes/admissionRoutes.js';
import appointmentRoutes from './routes/appointmentRoutes.js';
import authRoutes from './routes/authRoutes.js';
import billingRoutes from './routes/billingRoutes.js';
import departmentRoutes from './routes/departmentRoutes.js';
import doctorRoutes from './routes/doctorRoutes.js';
import documentRoutes from './routes/documentRoutes.js';
import laboratoryRoutes from './routes/laboratoryRoutes.js';
import medicalRecordRoutes from './routes/medicalRecordRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import patientRoutes from './routes/patientRoutes.js';
import pharmacyRoutes from './routes/pharmacyRoutes.js';
import prescriptionRoutes from './routes/prescriptionRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import staffRoutes from './routes/staffRoutes.js';
import userRoutes from './routes/userRoutes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigin.split(',').map((o) => o.trim()),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));
  app.use(cookieParser());
  app.use(sanitizeRequest);

  if (env.nodeEnv !== 'test') {
    app.use(pinoHttp({ logger }));
  }

  app.use('/api', apiLimiter);

  // Health check endpoint
  app.get('/api/health', (_req, res) => {
    const dbStates: Record<number, string> = {
      0: 'disconnected',
      1: 'connected',
      2: 'connecting',
      3: 'disconnecting',
    };
    const dbState = dbStates[mongoose.connection.readyState] || 'unknown';
    res.json({
      success: true,
      status: 'ok',
      service: 'CarePulse Healthcare Management API',
      database: dbState,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));
  app.get('/api/openapi.json', (_req, res) => res.json(openApiSpec));

  // Domain API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/departments', departmentRoutes);
  app.use('/api/doctors', doctorRoutes);
  app.use('/api/patients', patientRoutes);
  app.use('/api/staff', staffRoutes);
  app.use('/api/appointments', appointmentRoutes);
  app.use('/api/medical-records', medicalRecordRoutes);
  app.use('/api/prescriptions', prescriptionRoutes);
  app.use('/api/laboratory', laboratoryRoutes);
  app.use('/api/pharmacy', pharmacyRoutes);
  app.use('/api/inventory', pharmacyRoutes);
  app.use('/api/billing', billingRoutes);
  app.use('/api/payments', billingRoutes);
  app.use('/api/admissions', admissionRoutes);
  app.use('/api/beds', admissionRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/documents', documentRoutes);
  app.use('/api', adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
