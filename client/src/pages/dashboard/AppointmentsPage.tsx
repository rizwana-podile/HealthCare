import React, { useEffect, useState } from 'react';
import { CalendarPlus, Video } from 'lucide-react';
import { StatusBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input, Select, Textarea } from '../../components/ui/FormControls';
import { Modal } from '../../components/ui/Modal';
import { Breadcrumbs, ErrorState } from '../../components/ui/States';
import { DataTable } from '../../components/ui/Table';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { api, getApiErrorMessage } from '../../services/api';

const STATUS_OPTIONS = [
  'Pending',
  'Confirmed',
  'Checked In',
  'In Consultation',
  'Completed',
  'Cancelled',
  'No Show',
];

export function AppointmentsPage({ telemedicineOnly = false }: { telemedicineOnly?: boolean }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [appointments, setAppointments] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [rescheduleItem, setRescheduleItem] = useState<any>(null);
  const [rescheduleForm, setRescheduleForm] = useState({
    appointmentDate: '',
    startTime: '',
    endTime: '',
  });

  const [form, setForm] = useState({
    patientId: '',
    doctorId: '',
    appointmentDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    startTime: '10:00',
    endTime: '10:30',
    type: telemedicineOnly ? 'telemedicine' : 'in_person',
    reason: '',
  });

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [apptsRes, docsRes] = await Promise.all([
        api.get('/appointments', {
          params: {
            ...(statusFilter ? { status: statusFilter } : {}),
            ...(telemedicineOnly ? { type: 'telemedicine' } : {}),
            page,
            limit: 20,
          },
        }),
        api.get('/doctors?limit=50'),
      ]);
      setAppointments(apptsRes.data.data || []);
      setTotalPages(apptsRes.data.meta?.totalPages || 1);
      const docList = docsRes.data.data || [];
      setDoctors(docList);
      if (!form.doctorId && docList[0]) {
        setForm((f) => ({ ...f, doctorId: docList[0]._id }));
      }

      if (user && ['super_admin', 'hospital_admin', 'receptionist'].includes(user.role)) {
        const patRes = await api.get('/patients?limit=50');
        const patList = patRes.data.data || [];
        setPatients(patList);
        if (!form.patientId && patList[0]) {
          setForm((f) => ({ ...f, patientId: patList[0]._id }));
        }
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, telemedicineOnly, page]);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/appointments', form);
      showToast('Appointment scheduled', 'success');
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const updateStatus = async (id: string, status: string) => {
    try {
      await api.patch(`/appointments/${id}/status`, { status });
      showToast(`Appointment updated to ${status}`, 'success');
      loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleItem) return;
    try {
      await api.patch(`/appointments/${rescheduleItem._id}/reschedule`, rescheduleForm);
      showToast('Appointment rescheduled', 'success');
      setRescheduleItem(null);
      loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const canBook = user && ['super_admin', 'hospital_admin', 'receptionist', 'patient'].includes(user.role);

  return (
    <DashboardLayout>
      <Breadcrumbs
        items={[
          { label: 'Dashboard', to: '/dashboard' },
          { label: telemedicineOnly ? 'Telemedicine' : 'Appointments' },
        ]}
      />

      <Card
        title={telemedicineOnly ? 'Telemedicine Video Consultations' : 'Appointment Schedule & Management'}
        subtitle="Real-time slot conflict detection and status tracking"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
            >
              <option value="">All Statuses</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            {canBook && (
              <Button size="sm" onClick={() => setModalOpen(true)}>
                <CalendarPlus className="h-4 w-4" /> Book Appointment
              </Button>
            )}
          </div>
        }
      >
        {error ? (
          <ErrorState message={error} onRetry={loadData} />
        ) : (
          <DataTable
            loading={loading}
            data={appointments}
            keyExtractor={(r) => r._id}
            columns={[
              {
                key: 'num',
                header: 'Reference',
                render: (r) => (
                  <div>
                    <p className="font-semibold text-slate-900">{r.appointmentNumber}</p>
                    <p className="text-xs text-slate-500">{r.type === 'telemedicine' ? 'Telemedicine' : 'In-Person'}</p>
                  </div>
                ),
              },
              {
                key: 'patient',
                header: 'Patient',
                render: (r) => `${r.patientId?.userId?.firstName || ''} ${r.patientId?.userId?.lastName || ''}`,
              },
              {
                key: 'doctor',
                header: 'Doctor',
                render: (r) => `Dr. ${r.doctorId?.userId?.firstName || ''} ${r.doctorId?.userId?.lastName || ''}`,
              },
              {
                key: 'when',
                header: 'Date & Time',
                render: (r) => `${r.appointmentDate} • ${r.startTime}-${r.endTime}`,
              },
              {
                key: 'status',
                header: 'Status',
                render: (r) => <StatusBadge status={r.status} />,
              },
              {
                key: 'actions',
                header: 'Actions',
                render: (r) => (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {r.telemedicine?.meetingUrl && r.status !== 'Cancelled' && (
                      <a
                        href={r.telemedicine.meetingUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-md bg-brand-50 px-2 py-1 text-xs font-medium text-brand-700 hover:bg-brand-100"
                      >
                        <Video className="h-3.5 w-3.5" /> Join
                      </a>
                    )}
                    {!['Completed', 'Cancelled'].includes(r.status) && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setRescheduleItem(r);
                          setRescheduleForm({
                            appointmentDate: r.appointmentDate,
                            startTime: r.startTime,
                            endTime: r.endTime,
                          });
                        }}
                      >
                        Reschedule
                      </Button>
                    )}
                    {user?.role === 'patient' ? (
                      r.status === 'Pending' || r.status === 'Confirmed' ? (
                        <Button size="sm" variant="outline" onClick={() => updateStatus(r._id, 'Cancelled')}>
                          Cancel
                        </Button>
                      ) : null
                    ) : (
                      <select
                        value={r.status}
                        onChange={(e) => updateStatus(r._id, e.target.value)}
                        className="rounded-md border border-slate-200 px-2 py-1 text-xs"
                      >
                        {STATUS_OPTIONS.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    )}
                  </div>
                ),
              },
            ]}
          />
        )}
        {totalPages > 1 && (
          <div className="mt-4 flex items-center justify-end gap-2 text-xs">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <span className="text-slate-600">Page {page} of {totalPages}</span>
            <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              Next
            </Button>
          </div>
        )}
      </Card>

      <Modal
        open={Boolean(rescheduleItem)}
        onClose={() => setRescheduleItem(null)}
        title={`Reschedule ${rescheduleItem?.appointmentNumber || ''}`}
      >
        <form onSubmit={handleReschedule} className="space-y-3">
          <Input
            label="New Date"
            type="date"
            required
            value={rescheduleForm.appointmentDate}
            onChange={(e) => setRescheduleForm({ ...rescheduleForm, appointmentDate: e.target.value })}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Start Time"
              type="time"
              required
              value={rescheduleForm.startTime}
              onChange={(e) => setRescheduleForm({ ...rescheduleForm, startTime: e.target.value })}
            />
            <Input
              label="End Time"
              type="time"
              required
              value={rescheduleForm.endTime}
              onChange={(e) => setRescheduleForm({ ...rescheduleForm, endTime: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setRescheduleItem(null)}>Cancel</Button>
            <Button type="submit">Save Schedule</Button>
          </div>
        </form>
      </Modal>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Schedule Appointment">
        <form onSubmit={handleBook} className="space-y-4">
          {user?.role !== 'patient' && (
            <Select
              label="Patient"
              value={form.patientId}
              onChange={(e) => setForm({ ...form, patientId: e.target.value })}
              options={patients.map((p) => ({
                value: p._id,
                label: `${p.patientCode} — ${p.userId?.firstName} ${p.userId?.lastName}`,
              }))}
            />
          )}
          <Select
            label="Doctor"
            value={form.doctorId}
            onChange={(e) => setForm({ ...form, doctorId: e.target.value })}
            options={doctors.map((d) => ({
              value: d._id,
              label: `Dr. ${d.userId?.firstName} ${d.userId?.lastName} (${d.specialization})`,
            }))}
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <Input
              label="Date"
              type="date"
              required
              value={form.appointmentDate}
              onChange={(e) => setForm({ ...form, appointmentDate: e.target.value })}
            />
            <Input
              label="Start Time"
              type="time"
              required
              value={form.startTime}
              onChange={(e) => setForm({ ...form, startTime: e.target.value })}
            />
            <Input
              label="End Time"
              type="time"
              required
              value={form.endTime}
              onChange={(e) => setForm({ ...form, endTime: e.target.value })}
            />
          </div>
          <Select
            label="Type"
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value as any })}
            options={[
              { label: 'In-Person Consultation', value: 'in_person' },
              { label: 'Telemedicine Video', value: 'telemedicine' },
            ]}
          />
          <Textarea
            label="Reason for Visit"
            required
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Confirm Booking</Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
