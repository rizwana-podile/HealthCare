import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { AppError } from '../utils/errors.js';

export function notFoundHandler(req: Request, res: Response) {
  return res.status(404).json({
    success: false,
    code: 'ROUTE_NOT_FOUND',
    message: `Route ${req.method} ${req.originalUrl} does not exist`,
  });
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      code: err.code,
      message: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      code: 'VALIDATION_ERROR',
      message: 'Input validation failed',
      details: err.errors.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }

  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? `File exceeds maximum allowed size of ${env.maxFileSizeMb}MB`
        : err.message;
    return res.status(400).json({
      success: false,
      code: 'FILE_UPLOAD_ERROR',
      message,
    });
  }

  if (err instanceof mongoose.Error.ValidationError) {
    return res.status(400).json({
      success: false,
      code: 'DATABASE_VALIDATION_ERROR',
      message: 'Database validation failed',
      details: Object.values(err.errors).map((e) => e.message),
    });
  }

  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({
      success: false,
      code: 'INVALID_IDENTIFIER',
      message: `Invalid value for ${err.path}`,
    });
  }

  if (typeof err === 'object' && err !== null && 'code' in err && (err as any).code === 11000) {
    const fields = Object.keys((err as any).keyPattern || {});
    return res.status(409).json({
      success: false,
      code: 'DUPLICATE_RESOURCE',
      message: `Duplicate value for ${fields.join(', ') || 'unique field'}`,
    });
  }

  logger.error({ err, method: req.method, path: req.originalUrl }, 'Unhandled server error');

  return res.status(500).json({
    success: false,
    code: 'INTERNAL_SERVER_ERROR',
    message: env.nodeEnv === 'production' ? 'An unexpected server error occurred' : (err as Error)?.message || 'Internal server error',
  });
}
