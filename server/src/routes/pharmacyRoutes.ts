import { Router } from 'express';
import { ADMIN_ROLES, ROLES } from '../constants/roles.js';
import { recordAuditLog } from '../middleware/audit.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { requireValidObjectId, validate } from '../middleware/validate.js';
import { Inventory } from '../models/Inventory.js';
import { Medicine } from '../models/Medicine.js';
import { Prescription } from '../models/Prescription.js';
import { PrescriptionItem } from '../models/PrescriptionItem.js';
import { Supplier } from '../models/Supplier.js';
import { User } from '../models/User.js';
import { createNotification } from '../services/notificationService.js';
import { asyncHandler, sendCreated, sendSuccess } from '../utils/apiResponse.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../utils/errors.js';
import { escapeRegex, parsePagination } from '../utils/pagination.js';
import { medicineUpdateSchema } from '../validators/domainValidators.js';

const router = Router();
router.use(authenticate);

// Medicine catalog
router.get(
  '/medicines',
  asyncHandler(async (req, res) => {
    const { page, limit, skip, search } = parsePagination(req, 'name');
    const filter: Record<string, unknown> = { isActive: true };
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: rx }, { genericName: rx }, { medicineCode: rx }, { category: rx }];
    }

    const [medicines, total] = await Promise.all([
      Medicine.find(filter).sort({ name: 1 }).skip(skip).limit(limit).lean(),
      Medicine.countDocuments(filter),
    ]);

    const medIds = medicines.map((m) => m._id);
    const batches = await Inventory.find({
      medicineId: { $in: medIds },
      expiryDate: { $gt: new Date() },
      quantityAvailable: { $gt: 0 },
    }).lean();

    const stockByMed = new Map<string, number>();
    for (const b of batches) {
      const key = b.medicineId.toString();
      stockByMed.set(key, (stockByMed.get(key) || 0) + b.quantityAvailable);
    }

    const enriched = medicines.map((m) => {
      const totalStock = stockByMed.get(m._id.toString()) || 0;
      return {
        ...m,
        totalStock,
        isLowStock: totalStock <= m.reorderLevel,
      };
    });

    return sendSuccess(res, enriched, 'Medicines retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  }),
);

router.post(
  '/medicines',
  authorize(...ADMIN_ROLES, ROLES.PHARMACIST),
  asyncHandler(async (req, res) => {
    const med = await Medicine.create(req.body);
    await recordAuditLog({
      req,
      action: 'CREATE_MEDICINE',
      resourceType: 'Medicine',
      resourceId: med._id.toString(),
      statusCode: 201,
    });
    return sendCreated(res, med, 'Medicine created');
  }),
);

router.patch(
  '/medicines/:id',
  authorize(...ADMIN_ROLES, ROLES.PHARMACIST),
  requireValidObjectId(),
  validate({ body: medicineUpdateSchema }),
  asyncHandler(async (req, res) => {
    if (req.body.isActive !== undefined && !ADMIN_ROLES.includes(req.user!.role)) {
      throw new ForbiddenError('Only administrators can change medicine activation status via PATCH');
    }

    const allowedFields = [
      'medicineCode',
      'name',
      'genericName',
      'category',
      'dosageForm',
      'strength',
      'manufacturer',
      'unitPrice',
      'reorderLevel',
      'requiresPrescription',
      ...(ADMIN_ROLES.includes(req.user!.role) ? ['isActive'] : []),
    ];

    const updates: Record<string, unknown> = {};
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }

    const med = await Medicine.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { returnDocument: 'after', runValidators: true },
    );
    if (!med) throw new NotFoundError('Medicine');
    return sendSuccess(res, med, 'Medicine updated');
  }),
);

router.delete(
  '/medicines/:id',
  authorize(...ADMIN_ROLES, ROLES.PHARMACIST),
  requireValidObjectId(),
  asyncHandler(async (req, res) => {
    const med = await Medicine.findByIdAndUpdate(
      req.params.id,
      { $set: { isActive: false } },
      { returnDocument: 'after' },
    );
    if (!med) throw new NotFoundError('Medicine');
    return sendSuccess(res, med, 'Medicine safely deactivated');
  }),
);

// Suppliers
router.get(
  '/suppliers',
  authorize(...ADMIN_ROLES, ROLES.PHARMACIST),
  asyncHandler(async (_req, res) => {
    const suppliers = await Supplier.find({ isActive: true }).sort({ name: 1 }).lean();
    return sendSuccess(res, suppliers, 'Suppliers retrieved');
  }),
);

router.post(
  '/suppliers',
  authorize(...ADMIN_ROLES, ROLES.PHARMACIST),
  asyncHandler(async (req, res) => {
    const supplier = await Supplier.create(req.body);
    return sendCreated(res, supplier, 'Supplier created');
  }),
);

// Inventory batches & alerts
router.get(
  '/inventory',
  authorize(...ADMIN_ROLES, ROLES.PHARMACIST, ROLES.DOCTOR),
  asyncHandler(async (_req, res) => {
    const now = new Date();
    const batches = await Inventory.find()
      .populate('medicineId', 'medicineCode name genericName category reorderLevel unitPrice')
      .populate('supplierId', 'name')
      .sort({ expiryDate: 1 })
      .lean();

    const mapped = batches.map((b: any) => {
      const isExpired = new Date(b.expiryDate) <= now;
      const reorderLevel = b.medicineId?.reorderLevel ?? 20;
      const status = isExpired
        ? 'Expired'
        : b.quantityAvailable === 0
          ? 'Depleted'
          : b.quantityAvailable <= reorderLevel
            ? 'Low Stock'
            : 'Available';
      return { ...b, computedStatus: status };
    });

    const lowStockAlerts = mapped.filter((m) => m.computedStatus === 'Low Stock');
    const expiredAlerts = mapped.filter((m) => m.computedStatus === 'Expired');

    return sendSuccess(res, {
      batches: mapped,
      alerts: {
        lowStockCount: lowStockAlerts.length,
        expiredCount: expiredAlerts.length,
        lowStockItems: lowStockAlerts,
        expiredItems: expiredAlerts,
      },
    });
  }),
);

router.post(
  '/inventory',
  authorize(...ADMIN_ROLES, ROLES.PHARMACIST),
  asyncHandler(async (req, res) => {
    const med = await Medicine.findById(req.body.medicineId);
    if (!med) throw new NotFoundError('Medicine');

    const qty = Number(req.body.quantityAvailable);
    const expiryDate = new Date(req.body.expiryDate);
    const status =
      expiryDate <= new Date()
        ? 'Expired'
        : qty === 0
          ? 'Depleted'
          : qty <= med.reorderLevel
            ? 'Low Stock'
            : 'Available';

    const batch = await Inventory.create({
      ...req.body,
      expiryDate,
      status,
    });

    return sendCreated(res, batch, 'Inventory batch recorded');
  }),
);

router.patch(
  '/inventory/:id',
  authorize(...ADMIN_ROLES, ROLES.PHARMACIST),
  requireValidObjectId(),
  asyncHandler(async (req, res) => {
    const batch = await Inventory.findById(req.params.id);
    if (!batch) throw new NotFoundError('Inventory batch');
    if (req.body.quantityAvailable !== undefined) {
      batch.quantityAvailable = Math.max(0, Number(req.body.quantityAvailable));
    }
    if (req.body.sellingPrice !== undefined) batch.sellingPrice = Number(req.body.sellingPrice);
    if (req.body.expiryDate) batch.expiryDate = new Date(req.body.expiryDate);

    const med = await Medicine.findById(batch.medicineId);
    batch.status =
      batch.expiryDate <= new Date()
        ? 'Expired'
        : batch.quantityAvailable === 0
          ? 'Depleted'
          : med && batch.quantityAvailable <= med.reorderLevel
            ? 'Low Stock'
            : 'Available';
    await batch.save();
    return sendSuccess(res, batch, 'Inventory batch updated');
  }),
);

// Dispense prescription with strict stock & expiry validation
router.post(
  '/dispense/:prescriptionId',
  authorize(ROLES.PHARMACIST, ...ADMIN_ROLES),
  requireValidObjectId('prescriptionId'),
  asyncHandler(async (req, res) => {
    const rx = await Prescription.findById(req.params.prescriptionId);
    if (!rx) throw new NotFoundError('Prescription');
    if (rx.status === 'Dispensed') {
      throw new BadRequestError('Prescription has already been fully dispensed');
    }
    if (rx.status === 'Cancelled') {
      throw new BadRequestError('Cannot dispense a cancelled prescription');
    }

    const items = await PrescriptionItem.find({ prescriptionId: rx._id });
    if (items.length === 0) {
      throw new BadRequestError('Prescription contains no medicine items');
    }

    const now = new Date();

    // First validate all items have sufficient non-expired inventory before deducting
    for (const item of items) {
      const remaining = item.quantityPrescribed - item.quantityDispensed;
      if (remaining <= 0) continue;

      let medId = item.medicineId;
      if (!medId) {
        const medByName = await Medicine.findOne({
          name: new RegExp(`^${escapeRegex(item.medicineName)}$`, 'i'),
        });
        if (medByName) medId = medByName._id as any;
      }

      if (!medId) {
        throw new BadRequestError(
          `Medicine "${item.medicineName}" is not linked to pharmacy inventory catalog`,
        );
      }

      const validBatches = await Inventory.find({
        medicineId: medId,
        expiryDate: { $gt: now },
        quantityAvailable: { $gt: 0 },
      }).sort({ expiryDate: 1 });

      const availableTotal = validBatches.reduce((sum, b) => sum + b.quantityAvailable, 0);
      if (availableTotal < remaining) {
        throw new BadRequestError(
          `Insufficient non-expired stock for "${item.medicineName}". Needed: ${remaining}, Available: ${availableTotal}`,
        );
      }
    }

    // Deduct FEFO (First Expired, First Out)
    for (const item of items) {
      let remaining = item.quantityPrescribed - item.quantityDispensed;
      if (remaining <= 0) continue;

      let medId = item.medicineId;
      if (!medId) {
        const medByName = await Medicine.findOne({
          name: new RegExp(`^${escapeRegex(item.medicineName)}$`, 'i'),
        });
        medId = medByName?._id as any;
      }

      const validBatches = await Inventory.find({
        medicineId: medId,
        expiryDate: { $gt: now },
        quantityAvailable: { $gt: 0 },
      }).sort({ expiryDate: 1 });

      const medDoc = await Medicine.findById(medId);

      for (const batch of validBatches) {
        if (remaining <= 0) break;
        const deduct = Math.min(batch.quantityAvailable, remaining);
        batch.quantityAvailable -= deduct;
        batch.status =
          batch.quantityAvailable === 0
            ? 'Depleted'
            : medDoc && batch.quantityAvailable <= medDoc.reorderLevel
              ? 'Low Stock'
              : 'Available';
        await batch.save();
        remaining -= deduct;
      }

      item.quantityDispensed = item.quantityPrescribed;
      await item.save();

      if (medDoc) {
        const postStock = await Inventory.aggregate([
          { $match: { medicineId: medDoc._id, expiryDate: { $gt: now } } },
          { $group: { _id: null, total: { $sum: '$quantityAvailable' } } },
        ]);
        const currentQty = postStock[0]?.total || 0;
        if (currentQty <= medDoc.reorderLevel) {
          const pharmacists = await User.find({
            role: { $in: [ROLES.PHARMACIST, ROLES.HOSPITAL_ADMIN] },
            isActive: true,
          }).select('_id');
          for (const staffUser of pharmacists) {
            await createNotification({
              recipientId: staffUser._id,
              type: 'low_stock_alert',
              title: 'Low Pharmacy Stock Alert',
              message: `${medDoc.name} stock is low (${currentQty} units remaining; reorder level ${medDoc.reorderLevel}).`,
              channel: 'in_app',
            });
          }
        }
      }
    }

    rx.status = 'Dispensed';
    rx.dispensedBy = req.user!.id as any;
    rx.dispensedAt = new Date();
    await rx.save();

    await recordAuditLog({
      req,
      action: 'DISPENSE_PRESCRIPTION',
      resourceType: 'Prescription',
      resourceId: rx._id.toString(),
    });

    return sendSuccess(res, rx, 'Prescription dispensed and inventory updated');
  }),
);

export default router;
