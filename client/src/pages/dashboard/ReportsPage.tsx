import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Breadcrumbs, ErrorState, LoadingSpinner } from '../../components/ui/States';
import { DataTable } from '../../components/ui/Table';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { api, getApiErrorMessage } from '../../services/api';
import { downloadProtectedFile } from '../../utils/download';

const CHART_COLORS = ['#0e8fe9', '#38aaf8', '#0271c7', '#7cc7fc', '#10b981', '#f59e0b'];

export function ReportsPage() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReport = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/reports/overview', {
        params: {
          ...(from ? { from } : {}),
          ...(to ? { to } : {}),
        },
      });
      setReport(res.data.data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const exportQuery = `${from || to ? '?' : ''}${new URLSearchParams({
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  }).toString()}`;

  return (
    <DashboardLayout>
      <Breadcrumbs items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Reports & Analytics' }]} />

      <Card
        title="Hospital Reports & Analytics"
        subtitle="Computed directly from live MongoDB collections"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" />
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" />
            <Button size="sm" variant="secondary" onClick={loadReport}>Apply Filter</Button>
            <Button size="sm" variant="outline" onClick={() => downloadProtectedFile(`/reports/export/csv${exportQuery}`, 'carepulse-analytics.csv')}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button size="sm" onClick={() => downloadProtectedFile(`/reports/export/pdf${exportQuery}`, 'carepulse-analytics.pdf')}>
              <Download className="h-3.5 w-3.5" /> PDF
            </Button>
          </div>
        }
      >
        {loading ? (
          <LoadingSpinner />
        ) : error ? (
          <ErrorState message={error} onRetry={loadReport} />
        ) : (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {Object.entries(report.kpis).map(([key, val]) => (
                <div key={key} className="rounded-xl border border-brand-100 bg-pastel-ice p-4">
                  <p className="text-xs font-medium uppercase text-slate-500">{key}</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">{String(val)}</p>
                </div>
              ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-xl border border-brand-100 p-4">
                <h3 className="mb-3 text-sm font-semibold text-slate-900">Department Workload</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={report.departmentStats}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="department" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="appointments" fill="#0e8fe9" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-xl border border-brand-100 p-4">
                <h3 className="mb-3 text-sm font-semibold text-slate-900">Appointments by Status</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={report.appointmentsByStatus} dataKey="count" nameKey="status" cx="50%" cy="50%" outerRadius={85} label>
                        {report.appointmentsByStatus.map((_: any, i: number) => (
                          <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div>
              <h3 className="mb-3 text-sm font-semibold text-slate-900">Doctor Performance Summary</h3>
              <DataTable<any>
                data={report.doctorStats}
                keyExtractor={(r) => r._id}
                columns={[
                  { key: 'doc', header: 'Doctor', render: (r) => r.doctorName },
                  { key: 'spec', header: 'Specialization', render: (r) => r.specialization },
                  { key: 'total', header: 'Total Appointments', render: (r) => r.totalAppointments },
                  { key: 'done', header: 'Completed', render: (r) => r.completedAppointments },
                ]}
              />
            </div>
          </div>
        )}
      </Card>
    </DashboardLayout>
  );
}
