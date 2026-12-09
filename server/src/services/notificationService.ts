import { Types } from 'mongoose';
import { emailIntegration } from '../integrations/emailIntegration.js';
import { INotification, Notification } from '../models/Notification.js';
import { User } from '../models/User.js';

export async function createNotification(params: {
  recipientId: string | Types.ObjectId;
  type: INotification['type'];
  title: string;
  message: string;
  channel?: 'in_app' | 'email' | 'both';
  metadata?: Record<string, unknown>;
}) {
  const user = await User.findById(params.recipientId).select('email notificationPreferences isActive');
  if (!user || !user.isActive) return null;

  const channel = params.channel || 'both';
  let deliveryStatus: INotification['deliveryStatus'] = 'delivered';

  if ((channel === 'email' || channel === 'both') && user.notificationPreferences?.email !== false) {
    const emailResult = await emailIntegration.sendEmail({
      to: user.email,
      subject: `[CarePulse] ${params.title}`,
      text: params.message,
    });
    if (!emailResult.accepted) {
      deliveryStatus = 'failed';
    } else if (emailResult.mode === 'local_dev') {
      deliveryStatus = 'local_dev_logged';
    }
  }

  return Notification.create({
    recipientId: user._id,
    type: params.type,
    title: params.title,
    message: params.message,
    channel,
    deliveryStatus,
    metadata: params.metadata,
  });
}
