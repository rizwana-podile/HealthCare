import { useEffect, useState } from 'react';
import {
  Activity,
  BedDouble,
  CalendarCheck,
  CreditCard,
  FlaskConical,
  Pill,
  Stethoscope,
  Users,
  Video,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StatusBadge } from '../../components/ui/Badge';
import { Card, StatCard } from '../../components/ui/Card';
import { Breadcrumbs, ErrorState, LoadingSpinner } from '../../components/ui/States';
import { useAuth } from '../../context/AuthContext';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { api, getApiErrorMessage } from '../../services/api';
import { ROLE_LABELS } from '../../types';

export function DashboardOverviewPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState<any>({});

  const loadDashboard = async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      if (user.role === 'super_admin' || user.role === 'hospital_admin') {
        const [overviewRes, auditRes] = await Promise.all([
          api.get('/reports/overview'),
          api.get('/audit-logs?limit=8'),
        ]);
        setData({ overview: overviewRes.data.data, auditLogs: auditRes.data.data || [] });
      } else if (user.role === 'doctor') {
        const [apptsRes, patientsRes, labRes, rxRes] = await Promise.all([
          api.get('/appointments?limit=10'),
          api.get('/doctors/me/patients'),
          api.get('/laboratory/orders?limit=8'),
          api.get('/prescriptions?limit=8'),
        ]);
        setData({
          appointments: apptsRes.data.data || [],
          patients: patientsRes.data.data || [],
          labOrders: labRes.data.data || [],
          prescriptions: rxRes.data.data || [],
        });
      } else if (user.role === 'nurse') {
        const [staffRes, bedsRes, apptsRes] = await Promise.all([
          api.get('/staff/me'),
          api.get('/admissions/beds'),
          api.get('/appointments?limit=8'),
        ]);
        setData({
          staff: staffRes.data.data,
          beds: bedsRes.data.data,
          appointments: apptsRes.data.data || [],
        });
      } else if (user.role === 'receptionist') {
        const [apptsRes, patientsRes, doctorsRes] = await Promise.all([
          api.get('/appointments?limit=12'),
          api.get('/patients?limit=8'),
          api.get('/doctors?limit=10'),
        ]);
        setData({
          appointments: apptsRes.data.data || [],
          patients: patientsRes.data.data || [],
          doctors: doctorsRes.data.data || [],
        });
      } else if (user.role === 'patient') {
        const [meRes, apptsRes, rxRes, labRes, invRes] = await Promise.all([
          api.get('/patients/me'),
          api.get('/appointments?limit=8'),
          api.get('/prescriptions?limit=8'),
          api.get('/laboratory/orders?limit=8'),
          api.get('/billing/invoices?limit=8'),
        ]);
        setData({
          patientProfile: meRes.data.data,
          appointments: apptsRes.data.data || [],
          prescriptions: rxRes.data.data || [],
          labOrders: labRes.data.data || [],
          invoices: invRes.data.data || [],
        });
      } else if (user.role === 'lab_tech') {
        const [ordersRes, testsRes] = await Promise.all([
          api.get('/laboratory/orders?limit=15'),
          api.get('/laboratory/tests'),
        ]);
        setData({
          orders: ordersRes.data.data || [],
          tests: testsRes.data.data || [],
        });
      } else if (user.role === 'pharmacist') {
        const [invRes, rxRes] = await Promise.all([
          api.get('/pharmacy/inventory'),
          api.get('/prescriptions?limit=15'),
        ]);
        setData({
          inventory: invRes.data.data,
          prescriptions: rxRes.data.data || [],
        });
      } else if (user.role === 'billing_staff') {
        const [invRes, payRes, repRes] = await Promise.all([
          api.get('/billing/invoices?limit=12'),
          api.get('/billing/payments'),
          api.get('/reports/overview'),
        ]);
        setData({
          invoices: invRes.data.data || [],
          payments: payRes.data.data || [],
          overview: repRes.data.data,
        });
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, user?.role]);

  if (!user) return null;

  return (
    <DashboardLayout>
      <Breadcrumbs items={[{ label: 'Dashboard' }, { label: ROLE_LABELS[user.role] }]} />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {ROLE_LABELS[user.role]} Dashboard
          </h1>
          <p className="text-sm text-slate-500">
            Live hospital data synchronized with MongoDB.
          </p>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading dashboard metrics..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadDashboard} />
      ) : (
        <div className="space-y-6">
          {(user.role === 'super_admin' || user.role === 'hospital_admin') && data.overview && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="Total Patients" value={data.overview.kpis.totalPatients} icon={<Users className="h-5 w-5" />} />
                <StatCard label="Active Doctors" value={data.overview.kpis.totalDoctors} icon={<Stethoscope className="h-5 w-5" />} />
                <StatCard label="Today's Appointments" value={data.overview.kpis.todaysAppointments} helper={`${data.overview.kpis.totalAppointments} total`} icon={<CalendarCheck className="h-5 w-5" />} />
                <StatCard label="Verified Revenue" value={`$${data.overview.kpis.totalRevenue.toFixed(2)}`} helper={`$${data.overview.kpis.pendingBalance.toFixed(2)} pending`} icon={<CreditCard className="h-5 w-5" />} tone="emerald" />
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="Bed Occupancy" value={`${data.overview.kpis.bedOccupancyRate}%`} helper={`${data.overview.kpis.occupiedBeds}/${data.overview.kpis.totalBeds} beds occupied`} icon={<BedDouble className="h-5 w-5" />} />
                <StatCard label="Pending Lab Orders" value={data.overview.kpis.pendingLabOrders} helper={`${data.overview.kpis.totalLabOrders} total`} icon={<FlaskConical className="h-5 w-5" />} tone="amber" />
                <StatCard label="Pharmacy Alerts" value={data.overview.kpis.lowStockCount + data.overview.kpis.expiredCount} helper={`${data.overview.kpis.lowStockCount} low stock`} icon={<Pill className="h-5 w-5" />} tone="rose" />
                <StatCard label="Hospital Staff" value={data.overview.kpis.totalStaff} helper={`${data.overview.kpis.totalDepartments} departments`} icon={<Activity className="h-5 w-5" />} />
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <Card title="Appointments by Department">
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data.overview.departmentStats}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="department" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="appointments" fill="#0e8fe9" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>

                <Card title="Recent Security Audit Activity" actions={<Link to="/dashboard/admin" className="text-xs font-semibold text-brand-600">View all</Link>}>
                  <div className="space-y-2.5">
                    {data.auditLogs.map((log: any) => (
                      <div key={log._id} className="flex items-center justify-between rounded-lg border border-slate-100 bg-pastel-ice px-3 py-2 text-xs">
                        <div>
                          <span className="font-semibold text-slate-800">{log.action}</span>
                          <span className="ml-2 text-slate-500">{log.actorEmail || 'System'}</span>
                        </div>
                        <span className="text-slate-400">{new Date(log.createdAt).toLocaleTimeString()}</span>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            </>
          )}

          {user.role === 'doctor' && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="Appointments" value={data.appointments.length} icon={<CalendarCheck className="h-5 w-5" />} />
                <StatCard label="Assigned Patients" value={data.patients.length} icon={<Users className="h-5 w-5" />} />
                <StatCard label="Prescriptions Issued" value={data.prescriptions.length} icon={<Activity className="h-5 w-5" />} tone="emerald" />
                <StatCard label="Lab Orders" value={data.labOrders.length} icon={<FlaskConical className="h-5 w-5" />} tone="amber" />
              </div>

              <Card title="Upcoming & Recent Appointments" actions={<Link to="/dashboard/appointments" className="text-xs font-semibold text-brand-600">Manage all</Link>}>
                <div className="space-y-2.5">
                  {data.appointments.slice(0, 6).map((a: any) => (
                    <div key={a._id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 px-4 py-3 text-sm">
                      <div>
                        <p className="font-semibold text-slate-900">
                          {a.patientId?.userId?.firstName} {a.patientId?.userId?.lastName} — {a.reason}
                        </p>
                        <p className="text-xs text-slate-500">
                          {a.appointmentDate} at {a.startTime} ({a.type === 'telemedicine' ? 'Video Visit' : 'In-Person'})
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {a.telemedicine?.meetingUrl && (
                          <a href={a.telemedicine.meetingUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700">
                            <Video className="h-3.5 w-3.5" /> Join Video
                          </a>
                        )}
                        <StatusBadge status={a.status} />
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </>
          )}

          {user.role === 'nurse' && (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <StatCard label="Assigned Care Tasks" value={data.staff?.careTasks?.length || 0} icon={<Activity className="h-5 w-5" />} />
                <StatCard label="Occupied Beds" value={`${data.beds?.occupancy?.occupiedBeds || 0} / ${data.beds?.occupancy?.totalBeds || 0}`} icon={<BedDouble className="h-5 w-5" />} tone="amber" />
                <StatCard label="Appointments Today" value={data.appointments?.length || 0} icon={<CalendarCheck className="h-5 w-5" />} />
              </div>
              <Card title="Patient Care Tasks" actions={<Link to="/dashboard/staff" className="text-xs font-semibold text-brand-600">Open tasks</Link>}>
                <div className="space-y-2">
                  {(data.staff?.careTasks || []).map((t: any) => (
                    <div key={t._id} className="flex items-center justify-between rounded-lg border border-slate-100 p-3 text-sm">
                      <div>
                        <p className="font-semibold text-slate-900">{t.title}</p>
                        <p className="text-xs text-slate-500">{t.description}</p>
                      </div>
                      <StatusBadge status={t.status} />
                    </div>
                  ))}
                </div>
              </Card>
            </>
          )}

          {user.role === 'receptionist' && (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <StatCard label="Total Appointments" value={data.appointments.length} icon={<CalendarCheck className="h-5 w-5" />} />
                <StatCard label="Registered Patients" value={data.patients.length} icon={<Users className="h-5 w-5" />} />
                <StatCard label="Active Doctors" value={data.doctors.length} icon={<Stethoscope className="h-5 w-5" />} />
              </div>
              <Card title="Front Desk Appointment Queue" actions={<Link to="/dashboard/appointments" className="text-xs font-semibold text-brand-600">Open scheduler</Link>}>
                <div className="space-y-2">
                  {data.appointments.slice(0, 6).map((a: any) => (
                    <div key={a._id} className="flex items-center justify-between rounded-lg border border-slate-100 p-3 text-sm">
                      <div>
                        <p className="font-semibold text-slate-900">
                          {a.appointmentNumber} — {a.patientId?.userId?.firstName} {a.patientId?.userId?.lastName}
                        </p>
                        <p className="text-xs text-slate-500">
                          Dr. {a.doctorId?.userId?.firstName} {a.doctorId?.userId?.lastName} • {a.appointmentDate} {a.startTime}
                        </p>
                      </div>
                      <StatusBadge status={a.status} />
                    </div>
                  ))}
                </div>
              </Card>
            </>
          )}

          {user.role === 'patient' && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="My Appointments" value={data.appointments.length} icon={<CalendarCheck className="h-5 w-5" />} />
                <StatCard label="Prescriptions" value={data.prescriptions.length} icon={<Pill className="h-5 w-5" />} tone="emerald" />
                <StatCard label="Lab Reports" value={data.labOrders.length} icon={<FlaskConical className="h-5 w-5" />} />
                <StatCard
                  label="Balance Due"
                  value={`$${data.invoices.reduce((s: number, i: any) => s + (i.balanceDue || 0), 0).toFixed(2)}`}
                  icon={<CreditCard className="h-5 w-5" />}
                  tone="amber"
                />
              </div>
              <div className="grid gap-6 lg:grid-cols-2">
                <Card title="Upcoming Appointments" actions={<Link to="/book-appointment" className="text-xs font-semibold text-brand-600">+ Book New</Link>}>
                  <div className="space-y-2.5">
                    {data.appointments.slice(0, 5).map((a: any) => (
                      <div key={a._id} className="flex items-center justify-between rounded-lg border border-slate-100 p-3 text-sm">
                        <div>
                          <p className="font-semibold text-slate-900">
                            Dr. {a.doctorId?.userId?.firstName} {a.doctorId?.userId?.lastName}
                          </p>
                          <p className="text-xs text-slate-500">{a.appointmentDate} at {a.startTime}</p>
                        </div>
                        <StatusBadge status={a.status} />
                      </div>
                    ))}
                  </div>
                </Card>
                <Card title="Allergies & Medical Summary" actions={<Link to="/dashboard/my-health" className="text-xs font-semibold text-brand-600">Full chart</Link>}>
                  <p className="text-xs text-slate-500">
                    Patient Code: <strong>{data.patientProfile?.patient?.patientCode}</strong> | Blood Group:{' '}
                    <strong>{data.patientProfile?.patient?.bloodGroup}</strong>
                  </p>
                  <div className="mt-3 space-y-2">
                    {(data.patientProfile?.medicalHistory?.allergies || []).map((al: any, i: number) => (
                      <div key={i} className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                        <strong>{al.allergen}</strong> ({al.severity}) — {al.reaction}
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            </>
          )}

          {user.role === 'lab_tech' && (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <StatCard label="Total Lab Orders" value={data.orders.length} icon={<FlaskConical className="h-5 w-5" />} />
                <StatCard label="Pending / Processing" value={data.orders.filter((o: any) => o.status !== 'Completed' && o.status !== 'Cancelled').length} icon={<Activity className="h-5 w-5" />} tone="amber" />
                <StatCard label="Catalog Tests" value={data.tests.length} icon={<Activity className="h-5 w-5" />} tone="emerald" />
              </div>
              <Card title="Laboratory Queue" actions={<Link to="/dashboard/laboratory" className="text-xs font-semibold text-brand-600">Process orders</Link>}>
                <div className="space-y-2">
                  {data.orders.slice(0, 6).map((o: any) => (
                    <div key={o._id} className="flex items-center justify-between rounded-lg border border-slate-100 p-3 text-sm">
                      <div>
                        <p className="font-semibold text-slate-900">{o.orderNumber} — {o.testId?.name}</p>
                        <p className="text-xs text-slate-500">Patient: {o.patientId?.userId?.firstName} {o.patientId?.userId?.lastName} • Priority: {o.priority}</p>
                      </div>
                      <StatusBadge status={o.status} />
                    </div>
                  ))}
                </div>
              </Card>
            </>
          )}

          {user.role === 'pharmacist' && (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <StatCard label="Inventory Batches" value={data.inventory?.batches?.length || 0} icon={<Pill className="h-5 w-5" />} />
                <StatCard label="Low Stock Alerts" value={data.inventory?.alerts?.lowStockCount || 0} icon={<Activity className="h-5 w-5" />} tone="amber" />
                <StatCard label="Pending Prescriptions" value={data.prescriptions.filter((r: any) => r.status === 'Pending').length} icon={<Activity className="h-5 w-5" />} />
              </div>
              <Card title="Dispensing & Stock Alerts" actions={<Link to="/dashboard/pharmacy" className="text-xs font-semibold text-brand-600">Open Pharmacy</Link>}>
                <div className="space-y-2">
                  {(data.inventory?.alerts?.lowStockItems || []).map((item: any) => (
                    <div key={item._id} className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                      <span><strong>{item.medicineId?.name}</strong> (Batch {item.batchNumber})</span>
                      <span>{item.quantityAvailable} units remaining</span>
                    </div>
                  ))}
                </div>
              </Card>
            </>
          )}

          {user.role === 'billing_staff' && (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <StatCard label="Verified Revenue" value={`$${data.overview?.kpis?.totalRevenue?.toFixed(2) || '0.00'}`} icon={<CreditCard className="h-5 w-5" />} tone="emerald" />
                <StatCard label="Outstanding Balance" value={`$${data.overview?.kpis?.pendingBalance?.toFixed(2) || '0.00'}`} icon={<CreditCard className="h-5 w-5" />} tone="amber" />
                <StatCard label="Invoices Issued" value={data.invoices.length} icon={<Activity className="h-5 w-5" />} />
              </div>
              <Card title="Recent Invoices" actions={<Link to="/dashboard/billing" className="text-xs font-semibold text-brand-600">Open Billing</Link>}>
                <div className="space-y-2">
                  {data.invoices.slice(0, 6).map((inv: any) => (
                    <div key={inv._id} className="flex items-center justify-between rounded-lg border border-slate-100 p-3 text-sm">
                      <div>
                        <p className="font-semibold text-slate-900">{inv.invoiceNumber} — {inv.patientId?.userId?.firstName} {inv.patientId?.userId?.lastName}</p>
                        <p className="text-xs text-slate-500">Total: ${inv.totalAmount.toFixed(2)} | Balance: ${inv.balanceDue.toFixed(2)}</p>
                      </div>
                      <StatusBadge status={inv.status} />
                    </div>
                  ))}
                </div>
              </Card>
            </>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
