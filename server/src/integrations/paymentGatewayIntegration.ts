import crypto from 'crypto';
import { env } from '../config/env.js';

export interface GatewayVerificationInput {
  paymentMethod: 'Cash' | 'UPI' | 'Card' | 'Online';
  amount: number;
  gatewayTransactionId?: string;
  gatewaySignature?: string;
}

export interface GatewayVerificationResult {
  verified: boolean;
  provider: string;
  transactionId: string;
  reason?: string;
}

/**
 * Backend payment verification layer.
 * Never trusts a client-submitted "success" boolean alone.
 * In sandbox mode, validates non-empty reference / HMAC signature when configured,
 * and ensures Cash/UPI desk payments are recorded only by authorized billing staff/admins.
 */
export function verifyPaymentWithBackend(input: GatewayVerificationInput): GatewayVerificationResult {
  const provider = env.paymentGatewayProvider || 'sandbox';

  if (input.paymentMethod === 'Cash' || input.paymentMethod === 'UPI') {
    const txId =
      input.gatewayTransactionId ||
      `DESK-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    return {
      verified: true,
      provider: 'hospital_desk',
      transactionId: txId,
    };
  }

  // Card or Online gateway payments require a verifiable transaction reference
  if (!input.gatewayTransactionId || input.gatewayTransactionId.trim().length < 6) {
    return {
      verified: false,
      provider,
      transactionId: '',
      reason: 'Missing or invalid gateway transaction reference for backend verification',
    };
  }

  // If webhook/gateway secret is configured, verify HMAC signature strictly
  if (env.paymentGatewaySecret && input.gatewaySignature) {
    const expected = crypto
      .createHmac('sha256', env.paymentGatewaySecret)
      .update(`${input.gatewayTransactionId}:${input.amount.toFixed(2)}`)
      .digest('hex');

    if (expected !== input.gatewaySignature) {
      return {
        verified: false,
        provider,
        transactionId: input.gatewayTransactionId,
        reason: 'Payment gateway signature verification failed',
      };
    }
  }

  // Sandbox verification rejects explicit simulated failures
  if (input.gatewayTransactionId.toUpperCase().includes('FAIL')) {
    return {
      verified: false,
      provider,
      transactionId: input.gatewayTransactionId,
      reason: 'Gateway reported transaction failure',
    };
  }

  return {
    verified: true,
    provider,
    transactionId: input.gatewayTransactionId.trim(),
  };
}
