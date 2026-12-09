import React, { useEffect, useState } from 'react';
import { BedDouble, Download, LogOut } from 'lucide-react';
import { StatusBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, StatCard } from '../../components/ui/Card';
import { Select, Textarea } from '../../components/ui/FormControls';
import { Modal } from '../../components/ui/Modal';
import { Breadcrumbs } from '../../components/ui/States';
import { DataTable } from '../../components/ui/Table';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { api, getApiErrorMessage } from '../../services/api';
import { downloadProtectedFile } from '../../utils/download';

export function AdmissionsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [admissions, setAdmissions] = useState<any[]>([]);
  const [beds, setBeds] = useState<any[]>([]);
  const [occupancy, setOccupancy] = useState({ totalBeds: 0, occupiedBeds: 0, availableBeds: 0, occupancyRate: 0 });
  const [patients, setPatients] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [admitModal, setAdmitModal] = useState(false);
  const [transferItem, setTransferItem] = useState<any>(null);
  const [targetBedId, setTargetBedId] = useState('');
  const [transferReason, setTransferReason] = useState('');
  const [dischargeItem, setDischargeItem] = useState<any>(null);
  const [dischargeSummary, setDischargeSummary] = useState('');

  const [admitForm, setAdmitForm] = useState({
    patientId: '',
    admittingDoctorId: '',
    bedId: '',
    admissionReason: '',
  });

  const canAdmit = user && ['super_admin', 'hospital_admin', 'doctor', 'nurse', 'receptionist'].includes(user.role);
  const canDischarge = user && ['super_admin', 'hospital_admin', 'doctor', 'nurse'].includes(user.role);

  const loadData = async () => {
    setLoading(true);
    try {
      const admRes = await api.get('/admissions');
      setAdmissions(admRes.data.data || []);

      if (user?.role !== 'patient') {
        const [bedRes, docRes, patRes] = await Promise.all([
          api.get('/admissions/beds'),
          api.get('/doctors?limit=50'),
          api.get('/patients?limit=50'),
        ]);
        const bedList = bedRes.data.data?.beds || [];
        const docList = docRes.data.data || [];
        const patList = patRes.data.data || [];
        setBeds(bedList);
        setOccupancy(bedRes.data.data?.occupancy || occupancy);
        setDoctors(docList);
        setPatients(patList);
        const firstOpenBed = bedList.find((b: any) => b.status === 'Available');
        setAdmitForm((f) => ({
          ...f,
          patientId: f.patientId || patList[0]?._id || '',
          admittingDoctorId: f.admittingDoctorId || docList[0]?._id || '',
          bedId: f.bedId || firstOpenBed?._id || '',
        }));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAdmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admissions', admitForm);
      showToast('Patient admitted and bed allocated', 'success');
      setAdmitModal(false);
      loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleDischarge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dischargeItem) return;
    try {
      await api.post(`/admissions/${dischargeItem._id}/discharge`, { dischargeSummary });
      showToast('Patient discharged and bed released', 'success');
      setDischargeItem(null);
      setDischargeSummary('');
      loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferItem || !targetBedId) return;
    try {
      await api.post(`/admissions/${transferItem._id}/transfer`, {
        targetBedId,
        reason: transferReason,
      });
      showToast('Patient transferred to selected bed', 'success');
      setTransferItem(null);
      setTransferReason('');
      loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const availableBeds = beds.filter((b) => b.status === 'Available');

  return (
    <DashboardLayout>
      <Breadcrumbs items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Admissions & Beds' }]} />

      <div className="space-y-6">
        {user?.role !== 'patient' && (
          <div className="grid gap-4 sm:grid-cols-4">
            <StatCard label="Total Beds" value={occupancy.totalBeds} icon={<BedDouble className="h-5 w-5" />} />
            <StatCard label="Occupied Beds" value={occupancy.occupiedBeds} icon={<BedDouble className="h-5 w-5" />} tone="amber" />
            <StatCard label="Available Beds" value={occupancy.availableBeds} icon={<BedDouble className="h-5 w-5" />} tone="emerald" />
            <StatCard label="Occupancy Rate" value={`${occupancy.occupancyRate}%`} icon={<BedDouble className="h-5 w-5" />} />
          </div>
        )}

        <Card
          title="Inpatient Admissions"
          actions={
            canAdmit && availableBeds.length > 0 && (
              <Button size="sm" onClick={() => setAdmitModal(true)}>
                <BedDouble className="h-4 w-4" /> Admit Patient
              </Button>
            )
          }
        >
          <DataTable
            loading={loading}
            data={admissions}
            keyExtractor={(r) => r._id}
            columns={[
              { key: 'num', header: 'Admission #', render: (r) => <span className="font-mono text-xs font-semibold text-brand-700">{r.admissionNumber}</span> },
              { key: 'patient', header: 'Patient', render: (r) => `${r.patientId?.userId?.firstName || ''} ${r.patientId?.userId?.lastName || ''}` },
              { key: 'loc', header: 'Ward / Bed', render: (r) => `${r.wardId?.name || ''} • ${r.bedId?.bedNumber || ''}` },
              { key: 'reason', header: 'Reason', render: (r) => r.admissionReason },
              { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
              {
                key: 'act',
                header: 'Actions',
                render: (r) => (
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => downloadProtectedFile(`/admissions/${r._id}/discharge-pdf`, `${r.admissionNumber}.pdf`)}
                    >
                      <Download className="h-3.5 w-3.5" /> Summary PDF
                    </Button>
                    {canDischarge && r.status !== 'Discharged' && availableBeds.length > 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setTransferItem(r);
                          setTargetBedId(availableBeds[0]?._id || '');
                        }}
                      >
                        Transfer
                      </Button>
                    )}
                    {canDischarge && r.status !== 'Discharged' && (
                      <Button size="sm" variant="secondary" onClick={() => setDischargeItem(r)}>
                        <LogOut className="h-3.5 w-3.5" /> Discharge
                      </Button>
                    )}
                  </div>
                ),
              },
            ]}
          />
        </Card>

        {beds.length > 0 && (
          <Card title="Live Ward & Bed Status">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {beds.map((bed) => (
                <div key={bed._id} className="rounded-xl border border-brand-100 bg-pastel-ice p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-slate-900">{bed.bedNumber}</span>
                    <StatusBadge status={bed.status} />
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    {bed.wardId?.name} • Room {bed.roomId?.roomNumber}
                  </p>
                  <p className="text-[11px] text-slate-500">${bed.roomId?.dailyRate}/day</p>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>

      <Modal open={admitModal} onClose={() => setAdmitModal(false)} title="Admit Inpatient & Allocate Bed">
        <form onSubmit={handleAdmit} className="space-y-3">
          <Select
            label="Patient"
            value={admitForm.patientId}
            onChange={(e) => setAdmitForm({ ...admitForm, patientId: e.target.value })}
            options={patients.map((p) => ({ value: p._id, label: `${p.patientCode} — ${p.userId?.firstName} ${p.userId?.lastName}` }))}
          />
          <Select
            label="Admitting Doctor"
            value={admitForm.admittingDoctorId}
            onChange={(e) => setAdmitForm({ ...admitForm, admittingDoctorId: e.target.value })}
            options={doctors.map((d) => ({ value: d._id, label: `Dr. ${d.userId?.firstName} ${d.userId?.lastName}` }))}
          />
          <Select
            label="Available Bed"
            value={admitForm.bedId}
            onChange={(e) => setAdmitForm({ ...admitForm, bedId: e.target.value })}
            options={availableBeds.map((b) => ({
              value: b._id,
              label: `${b.bedNumber} (${b.wardId?.name} - Room ${b.roomId?.roomNumber})`,
            }))}
          />
          <Textarea
            label="Admission Reason"
            required
            value={admitForm.admissionReason}
            onChange={(e) => setAdmitForm({ ...admitForm, admissionReason: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAdmitModal(false)}>Cancel</Button>
            <Button type="submit">Confirm Admission</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(transferItem)}
        onClose={() => setTransferItem(null)}
        title={`Transfer Bed — ${transferItem?.admissionNumber || ''}`}
      >
        <form onSubmit={handleTransfer} className="space-y-3">
          <Select
            label="Target Available Bed"
            value={targetBedId}
            onChange={(e) => setTargetBedId(e.target.value)}
            options={availableBeds.map((b) => ({
              value: b._id,
              label: `${b.bedNumber} (${b.wardId?.name} - Room ${b.roomId?.roomNumber})`,
            }))}
          />
          <Textarea
            label="Transfer Reason"
            required
            value={transferReason}
            onChange={(e) => setTransferReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setTransferItem(null)}>Cancel</Button>
            <Button type="submit">Confirm Transfer</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(dischargeItem)}
        onClose={() => setDischargeItem(null)}
        title={`Discharge Patient — ${dischargeItem?.admissionNumber || ''}`}
      >
        <form onSubmit={handleDischarge} className="space-y-3">
          <Textarea
            label="Discharge Summary & Follow-up Instructions"
            required
            value={dischargeSummary}
            onChange={(e) => setDischargeSummary(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDischargeItem(null)}>Cancel</Button>
            <Button type="submit">Discharge & Release Bed</Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
