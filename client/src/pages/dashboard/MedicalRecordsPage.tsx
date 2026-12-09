import React, { useEffect, useState } from 'react';
import { FilePlus2 } from 'lucide-react';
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

export function MedicalRecordsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [records, setRecords] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    patientId: '',
    chiefComplaint: '',
    diagnosis: '',
    treatmentPlan: '',
    consultationNotes: '',
    bloodPressure: '120/80',
    heartRate: 72,
    temperatureC: 36.8,
  });

  const canCreate = user && ['doctor', 'super_admin', 'hospital_admin'].includes(user.role);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/medical-records?limit=50');
      setRecords(res.data.data || []);
      if (canCreate) {
        const patRes = await api.get('/patients?limit=50');
        const list = patRes.data.data || [];
        setPatients(list);
        if (!form.patientId && list[0]) setForm((f) => ({ ...f, patientId: list[0]._id }));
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
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/medical-records', {
        patientId: form.patientId,
        chiefComplaint: form.chiefComplaint,
        diagnosis: form.diagnosis,
        treatmentPlan: form.treatmentPlan,
        consultationNotes: form.consultationNotes,
        vitals: {
          bloodPressure: form.bloodPressure,
          heartRate: Number(form.heartRate),
          temperatureC: Number(form.temperatureC),
        },
      });
      showToast('Consultation record saved', 'success');
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <DashboardLayout>
      <Breadcrumbs items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Medical Records' }]} />
      <Card
        title="Clinical Consultations & Medical Records"
        actions={
          canCreate && (
            <Button size="sm" onClick={() => setModalOpen(true)}>
              <FilePlus2 className="h-4 w-4" /> New Consultation Record
            </Button>
          )
        }
      >
        {error ? (
          <ErrorState message={error} onRetry={loadData} />
        ) : (
          <DataTable
            loading={loading}
            data={records}
            keyExtractor={(r) => r._id}
            columns={[
              { key: 'num', header: 'Record #', render: (r) => <span className="font-mono text-xs font-semibold text-brand-700">{r.recordNumber}</span> },
              { key: 'patient', header: 'Patient', render: (r) => `${r.patientId?.userId?.firstName || ''} ${r.patientId?.userId?.lastName || ''}` },
              { key: 'doctor', header: 'Doctor', render: (r) => `Dr. ${r.doctorId?.userId?.firstName || ''} ${r.doctorId?.userId?.lastName || ''}` },
              { key: 'diag', header: 'Diagnosis', render: (r) => r.diagnosis },
              { key: 'vitals', header: 'Vitals', render: (r) => r.vitals ? `BP ${r.vitals.bloodPressure || '-'} | HR ${r.vitals.heartRate || '-'}` : '-' },
              { key: 'date', header: 'Visit Date', render: (r) => new Date(r.visitDate).toLocaleDateString() },
            ]}
          />
        )}
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Clinical Consultation Record">
        <form onSubmit={handleCreate} className="space-y-3">
          <Select
            label="Patient"
            value={form.patientId}
            onChange={(e) => setForm({ ...form, patientId: e.target.value })}
            options={patients.map((p) => ({
              value: p._id,
              label: `${p.patientCode} — ${p.userId?.firstName} ${p.userId?.lastName}`,
            }))}
          />
          <Input label="Chief Complaint" required value={form.chiefComplaint} onChange={(e) => setForm({ ...form, chiefComplaint: e.target.value })} />
          <Input label="Diagnosis" required value={form.diagnosis} onChange={(e) => setForm({ ...form, diagnosis: e.target.value })} />
          <div className="grid gap-3 sm:grid-cols-3">
            <Input label="Blood Pressure" value={form.bloodPressure} onChange={(e) => setForm({ ...form, bloodPressure: e.target.value })} />
            <Input label="Heart Rate (bpm)" type="number" value={form.heartRate} onChange={(e) => setForm({ ...form, heartRate: Number(e.target.value) })} />
            <Input label="Temp (°C)" type="number" step="0.1" value={form.temperatureC} onChange={(e) => setForm({ ...form, temperatureC: Number(e.target.value) })} />
          </div>
          <Textarea label="Treatment Plan" required value={form.treatmentPlan} onChange={(e) => setForm({ ...form, treatmentPlan: e.target.value })} />
          <Textarea label="Clinical Notes" value={form.consultationNotes} onChange={(e) => setForm({ ...form, consultationNotes: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Save Record</Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
