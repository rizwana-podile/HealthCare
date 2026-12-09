import mongoose, { Document, Schema, Types } from 'mongoose';

export interface INotification extends Document {
  recipientId: Types.ObjectId;
  type:
    | 'appointment_confirmed'
    | 'appointment_cancelled'
    | 'appointment_reminder'
    | 'prescription_created'
    | 'lab_report_ready'
    | 'payment_confirmed'
    | 'admission_update'
    | 'discharge_update'
    | 'low_stock_alert'
    | 'password_reset'
    | 'system';
  title: string;
  message: string;
  channel: 'in_app' | 'email' | 'both';
  isRead: boolean;
  readAt?: Date;
  deliveryStatus: 'delivered' | 'queued' | 'local_dev_logged' | 'failed';
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    recipientId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: [
        'appointment_confirmed',
        'appointment_cancelled',
        'appointment_reminder',
        'prescription_created',
        'lab_report_ready',
        'payment_confirmed',
        'admission_update',
        'discharge_update',
        'low_stock_alert',
        'password_reset',
        'system',
      ],
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true },
    channel: { type: String, enum: ['in_app', 'email', 'both'], default: 'in_app' },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date },
    deliveryStatus: {
      type: String,
      enum: ['delivered', 'queued', 'local_dev_logged', 'failed'],
      default: 'delivered',
    },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true },
);

export const Notification = mongoose.model<INotification>('Notification', notificationSchema);
