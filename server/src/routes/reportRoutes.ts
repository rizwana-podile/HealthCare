import { Router } from 'express';
import { ADMIN_ROLES, ROLES } from '../constants/roles.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { Appointment } from '../models/Appointment.js';
import { Bed } from '../models/Bed.js';
import { Department } from '../models/Department.js';
import { Doctor } from '../models/Doctor.js';
import { Inventory } from '../models/Inventory.js';
import { Invoice } from '../models/Invoice.js';
import { LaboratoryOrder } from '../models/LaboratoryOrder.js';
import { Patient } from '../models/Patient.js';
import { Payment } from '../models/Payment.js';
import { Staff } from '../models/Staff.js';
import { streamPdfDocument } from '../services/pdfService.js';
import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';

const router = Router();
router.use(
  authenticate,
  authorize(...ADMIN_ROLES, ROLES.BILLING_STAFF, ROLES.PHARMACIST, ROLES.LAB_TECH),
);

async function computeLiveOverview(fromDate?: string, toDate?: string) {
  const dateFilter: Record<string, unknown> = {};
  if (fromDate || toDate) {
    dateFilter.createdAt = {
      ...(fromDate ? { $gte: new Date(fromDate) } : {}),
      ...(toDate ? { $lte: new Date(`${toDate}T23:59:59Z`) } : {}),
    };
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const now = new Date();

  const [
    totalPatients,
    totalDoctors,
    totalStaff,
    totalAppointments,
    todaysAppointments,
    totalDepartments,
    beds,
    invoices,
    payments,
    labOrders,
    inventoryBatches,
    appointmentsByStatus,
    departmentStats,
    doctorStats,
  ] = await Promise.all([
    Patient.countDocuments({ isActive: true, ...dateFilter }),
    Doctor.countDocuments({ isActive: true }),
    Staff.countDocuments({ isActive: true }),
    Appointment.countDocuments(dateFilter),
    Appointment.countDocuments({ appointmentDate: todayStr }),
    Department.countDocuments({ isActive: true }),
    Bed.find({ isActive: true }).lean(),
    Invoice.find(dateFilter).lean(),
    Payment.find({ verificationStatus: 'Verified', isRefund: false, ...dateFilter }).lean(),
    LaboratoryOrder.find(dateFilter).lean(),
    Inventory.find().populate('medicineId', 'name reorderLevel').lean(),
    Appointment.aggregate([
      ...(Object.keys(dateFilter).length ? [{ $match: dateFilter }] : []),
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Appointment.aggregate([
      {
        $lookup: {
          from: 'departments',
          localField: 'departmentId',
          foreignField: '_id',
          as: 'dept',
        },
      },
      { $unwind: '$dept' },
      { $group: { _id: '$dept.name', appointments: { $sum: 1 } } },
      { $sort: { appointments: -1 } },
    ]),
    Appointment.aggregate([
      {
        $lookup: {
          from: 'doctors',
          localField: 'doctorId',
          foreignField: '_id',
          as: 'doc',
        },
      },
      { $unwind: '$doc' },
      {
        $lookup: {
          from: 'users',
          localField: 'doc.userId',
          foreignField: '_id',
          as: 'user',
        },
      },
      { $unwind: '$user' },
      {
        $group: {
          _id: '$doc._id',
          doctorName: { $first: { $concat: ['Dr. ', '$user.firstName', ' ', '$user.lastName'] } },
          specialization: { $first: '$doc.specialization' },
          totalAppointments: { $sum: 1 },
          completedAppointments: {
            $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] },
          },
        },
      },
      { $sort: { totalAppointments: -1 } },
      { $limit: 10 },
    ]),
  ]);

  const totalRevenue = Number(payments.reduce((s, p) => s + p.amount, 0).toFixed(2));
  const pendingBalance = Number(invoices.reduce((s, i) => s + i.balanceDue, 0).toFixed(2));
  const occupiedBeds = beds.filter((b) => b.status === 'Occupied').length;
  const totalBeds = beds.length;
  const lowStockCount = inventoryBatches.filter((b: any) => {
    const reorder = b.medicineId?.reorderLevel ?? 20;
    return new Date(b.expiryDate) > now && b.quantityAvailable <= reorder;
  }).length;
  const expiredCount = inventoryBatches.filter((b) => new Date(b.expiryDate) <= now).length;

  return {
    kpis: {
      totalPatients,
      totalDoctors,
      totalStaff,
      totalDepartments,
      totalAppointments,
      todaysAppointments,
      totalRevenue,
      pendingBalance,
      totalBeds,
      occupiedBeds,
      bedOccupancyRate: totalBeds > 0 ? Number(((occupiedBeds / totalBeds) * 100).toFixed(1)) : 0,
      totalLabOrders: labOrders.length,
      pendingLabOrders: labOrders.filter((o) => o.status !== 'Completed' && o.status !== 'Cancelled').length,
      lowStockCount,
      expiredCount,
    },
    appointmentsByStatus: appointmentsByStatus.map((s) => ({ status: s._id, count: s.count })),
    departmentStats: departmentStats.map((d) => ({ department: d._id, appointments: d.appointments })),
    doctorStats,
  };
}

router.get(
  '/overview',
  asyncHandler(async (req, res) => {
    const fromDate = typeof req.query.from === 'string' ? req.query.from : undefined;
    const toDate = typeof req.query.to === 'string' ? req.query.to : undefined;
    const overview = await computeLiveOverview(fromDate, toDate);
    return sendSuccess(res, overview, 'Analytics overview generated from live database records');
  }),
);

router.get(
  '/export/csv',
  asyncHandler(async (req, res) => {
    const overview = await computeLiveOverview(
      typeof req.query.from === 'string' ? req.query.from : undefined,
      typeof req.query.to === 'string' ? req.query.to : undefined,
    );

    const rows = [
      ['Metric', 'Value'],
      ...Object.entries(overview.kpis).map(([k, v]) => [k, String(v)]),
      ['', ''],
      ['Department', 'Appointments'],
      ...overview.departmentStats.map((d) => [d.department, String(d.appointments)]),
    ];

    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="carepulse-analytics-report.csv"');
    return res.send(csv);
  }),
);

router.get(
  '/export/pdf',
  asyncHandler(async (req, res) => {
    const overview = await computeLiveOverview(
      typeof req.query.from === 'string' ? req.query.from : undefined,
      typeof req.query.to === 'string' ? req.query.to : undefined,
    );

    return streamPdfDocument(
      res,
      'carepulse-analytics-report.pdf',
      'Hospital Operational & Financial Analytics Report',
      (doc) => {
        doc.fontSize(13).font('Helvetica-Bold').text('Key Performance Indicators');
        doc.fontSize(10).font('Helvetica').moveDown(0.5);
        Object.entries(overview.kpis).forEach(([k, v]) => {
          doc.text(`${k}: ${v}`);
        });

        doc.moveDown(1);
        doc.font('Helvetica-Bold').text('Department Appointment Breakdown:');
        doc.font('Helvetica').moveDown(0.3);
        overview.departmentStats.forEach((d) => {
          doc.text(`- ${d.department}: ${d.appointments} appointments`);
        });
      },
    );
  }),
);

export default router;
