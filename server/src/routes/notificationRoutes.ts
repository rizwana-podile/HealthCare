import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { requireValidObjectId } from '../middleware/validate.js';
import { Notification } from '../models/Notification.js';
import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import { NotFoundError } from '../utils/errors.js';

const router = Router();
router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ recipientId: req.user!.id })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      Notification.countDocuments({ recipientId: req.user!.id, isRead: false }),
    ]);

    return sendSuccess(res, { notifications, unreadCount }, 'Notifications retrieved');
  }),
);

router.patch(
  '/read-all',
  asyncHandler(async (req, res) => {
    await Notification.updateMany(
      { recipientId: req.user!.id, isRead: false },
      { $set: { isRead: true, readAt: new Date() } },
    );
    return sendSuccess(res, null, 'All notifications marked as read');
  }),
);

router.patch(
  '/:id/read',
  requireValidObjectId(),
  asyncHandler(async (req, res) => {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipientId: req.user!.id },
      { $set: { isRead: true, readAt: new Date() } },
      { returnDocument: 'after' },
    );
    if (!notification) throw new NotFoundError('Notification');
    return sendSuccess(res, notification, 'Notification marked as read');
  }),
);

export default router;
