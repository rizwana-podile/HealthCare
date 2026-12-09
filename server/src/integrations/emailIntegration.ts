import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

export interface EmailSendResult {
  mode: 'smtp' | 'local_dev';
  accepted: boolean;
  messageId: string;
}

class EmailIntegration {
  private transporter = env.smtpHost
    ? nodemailer.createTransport({
        host: env.smtpHost,
        port: env.smtpPort,
        secure: env.smtpSecure,
        auth: env.smtpUser
          ? {
              user: env.smtpUser,
              pass: env.smtpPass,
            }
          : undefined,
      })
    : nodemailer.createTransport({
        jsonTransport: true,
      });

  public isConfigured(): boolean {
    return Boolean(env.smtpHost);
  }

  public async sendEmail(params: {
    to: string;
    subject: string;
    text: string;
    html?: string;
  }): Promise<EmailSendResult> {
    try {
      const info = await this.transporter.sendMail({
        from: env.smtpFrom,
        to: params.to,
        subject: params.subject,
        text: params.text,
        html: params.html || `<p>${params.text}</p>`,
      });

      const mode = this.isConfigured() ? 'smtp' : 'local_dev';
      if (mode === 'local_dev') {
        logger.debug(
          { to: params.to, subject: params.subject, messageId: info.messageId },
          'Email captured in local_dev transport (SMTP_HOST not configured)',
        );
      }

      return {
        mode,
        accepted: true,
        messageId: info.messageId || `local-${Date.now()}`,
      };
    } catch (err) {
      logger.error({ err, to: params.to }, 'Email delivery failed');
      return {
        mode: this.isConfigured() ? 'smtp' : 'local_dev',
        accepted: false,
        messageId: '',
      };
    }
  }
}

export const emailIntegration = new EmailIntegration();
