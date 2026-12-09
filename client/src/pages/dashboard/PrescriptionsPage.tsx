import React, { useEffect, useState } from 'react';
import { Download, Plus } from 'lucide-react';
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
import { downloadProtectedFile } from '../../utils/download';

export function PrescriptionsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [medicines, setMedicines] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    patientId: '',
    diagnosis: '',
    generalInstructions: '',
    medicineId: '',
    dosage: '500mg',
    frequency: 'Twice daily',
    durationDays: 5,
    quantityPrescribed: 10,
  });

  const canPrescribe = user && ['doctor', 'super_admin', 'hospital_admin'].includes(user.role);
  const canDispense = user && ['pharmacist', 'super_admin', 'hospital_admin'].includes(user.role);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const rxRes = await api.get('/prescriptions?limit=50');
      setPrescriptions(rxRes.data.data || []);
      if (canPrescribe) {
        const [patRes, medRes] = await Promise.all([
          api.get('/patients?limit=50'),
          api.get('/pharmacy/medicines?limit=50'),
        ]);
        const pList = patRes.data.data || [];
        const mList = medRes.data.data || [];
        setPatients(pList);
        setMedicines(mList);
        setForm((f) => ({
          ...f,
          patientId: f.patientId || pList[0]?._id || '',
          medicineId: f.medicineId || mList[0]?._id || '',
        }));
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
    const selectedMed = medicines.find((m) => m._id === form.medicineId);
    try {
      await api.post('/prescriptions', {
        patientId: form.patientId,
        diagnosis: form.diagnosis,
        generalInstructions: form.generalInstructions,
        items: [
          {
            medicineId: selectedMed?._id,
            medicineName: selectedMed?.name || 'Prescribed Medication',
            dosage: form.dosage,
            frequency: form.frequency,
            durationDays: Number(form.durationDays),
            quantityPrescribed: Number(form.quantityPrescribed),
          },
        ],
      });
      showToast('Prescription created', 'success');
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleDispense = async (id: string) => {
    try {
      await api.post(`/pharmacy/dispense/${id}`);
      showToast('Prescription dispensed and inventory updated', 'success');
      loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <DashboardLayout>
      <Breadcrumbs items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Prescriptions' }]} />
      <Card
        title="Prescriptions & Medication Orders"
        actions={
          canPrescribe && (
            <Button size="sm" onClick={() => setModalOpen(true)}>
              <Plus className="h-4 w-4" /> Issue Prescription
            </Button>
          )
        }
      >
        {error ? (
          <ErrorState message={error} onRetry={loadData} />
        ) : (
          <DataTable
            loading={loading}
            data={prescriptions}
            keyExtractor={(r) => r._id}
            columns={[
              { key: 'num', header: 'Rx #', render: (r) => <span className="font-mono text-xs font-semibold text-brand-700">{r.prescriptionNumber}</span> },
              { key: 'patient', header: 'Patient', render: (r) => `${r.patientId?.userId?.firstName || ''} ${r.patientId?.userId?.lastName || ''}` },
              { key: 'diag', header: 'Diagnosis', render: (r) => r.diagnosis },
              {
                key: 'items',
                header: 'Medicines',
                render: (r) => (r.items || []).map((i: any) => `${i.medicineName} (${i.dosage} x${i.quantityPrescribed})`).join(', '),
              },
              { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
              {
                key: 'act',
                header: 'Actions',
                render: (r) => (
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => downloadProtectedFile(`/prescriptions/${r._id}/pdf`, `${r.prescriptionNumber}.pdf`)}
                    >
                      <Download className="h-3.5 w-3.5" /> PDF
                    </Button>
                    {canDispense && r.status === 'Pending' && (
                      <Button size="sm" onClick={() => handleDispense(r._id)}>
                        Dispense
                      </Button>
                    )}
                  </div>
                ),
              },
            ]}
          />
        )}
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Issue New Prescription">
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
          <Input label="Diagnosis" required value={form.diagnosis} onChange={(e) => setForm({ ...form, diagnosis: e.target.value })} />
          <Select
            label="Medicine"
            value={form.medicineId}
            onChange={(e) => setForm({ ...form, medicineId: e.target.value })}
            options={medicines.map((m) => ({
              value: m._id,
              label: `${m.name} (Stock: ${m.totalStock ?? 0})`,
            }))}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Dosage" required value={form.dosage} onChange={(e) => setForm({ ...form, dosage: e.target.value })} />
            <Input label="Frequency" required value={form.frequency} onChange={(e) => setForm({ ...form, frequency: e.target.value })} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Duration (Days)" type="number" min={1} required value={form.durationDays} onChange={(e) => setForm({ ...form, durationDays: Number(e.target.value) })} />
            <Input label="Quantity" type="number" min={1} required value={form.quantityPrescribed} onChange={(e) => setForm({ ...form, quantityPrescribed: Number(e.target.value) })} />
          </div>
          <Textarea label="General Instructions" value={form.generalInstructions} onChange={(e) => setForm({ ...form, generalInstructions: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Create Prescription</Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
