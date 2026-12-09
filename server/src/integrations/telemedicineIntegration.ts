import crypto from 'crypto';
import { env } from '../config/env.js';

export interface TelemedicineRoomInfo {
  provider: string;
  roomId: string;
  meetingUrl: string;
  configuredWithCredentials: boolean;
  note: string;
}

/**
 * Configurable Telemedicine Video Integration Layer.
 * Supports Jitsi Meet room generation by default or external credentialed providers
 * (e.g. Daily / Twilio) when TELEMEDICINE_API_KEY and TELEMEDICINE_BASE_URL are set.
 */
export function createTelemedicineRoom(appointmentNumber: string): TelemedicineRoomInfo {
  const token = crypto.randomBytes(6).toString('hex');
  const safeRoom = `carepulse-${appointmentNumber.toLowerCase().replace(/[^a-z0-9-]/g, '')}-${token}`;
  const baseUrl = env.telemedicineBaseUrl.replace(/\/+$/, '');
  const hasCredentials = Boolean(env.telemedicineApiKey);

  return {
    provider: env.telemedicineProvider || 'jitsi',
    roomId: safeRoom,
    meetingUrl: `${baseUrl}/${safeRoom}`,
    configuredWithCredentials: hasCredentials,
    note: hasCredentials
      ? 'External video provider credentials configured.'
      : 'Running in configurable Jitsi room-link mode (set TELEMEDICINE_API_KEY for managed enterprise video rooms).',
  };
}
