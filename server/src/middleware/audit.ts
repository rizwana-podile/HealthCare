import { Request } from 'express';
import { AuditLog } from '../models/AuditLog.js';
import { logger } from '../config/logger.js';

export async function recordAuditLog(params: {
  req?: Request;
  actorId?: string;
  actorEmail?: string;
  actorRole?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  statusCode?: number;
  metadata?: Record<string, unknown>;
}) {
  try {
    await AuditLog.create({
      actorId: params.actorId || params.req?.user?.id,
      actorEmail: params.actorEmail || params.req?.user?.email,
      actorRole: params.actorRole || params.req?.user?.role,
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId,
      method: params.req?.method || 'SYSTEM',
      path: params.req?.originalUrl || 'internal',
      statusCode: params.statusCode || 200,
      ipAddress: params.req?.ip,
      userAgent: params.req?.headers['user-agent'],
      metadata: params.metadata,
    });
  } catch (err) {
    logger.error({ err }, 'Failed to write audit log');
  }
}
