import React, { useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input, Select } from '../../components/ui/FormControls';
import { Modal } from '../../components/ui/Modal';
import { Breadcrumbs, ErrorState, LoadingSpinner } from '../../components/ui/States';
import { DataTable } from '../../components/ui/Table';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { api, getApiErrorMessage } from '../../services/api';

export function PatientsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [patients, setPatients] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedChart, setSelectedChart] = useState<any>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [newPatient, setNewPatient] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    gender: 'Prefer not to say',
    bloodGroup: 'Unknown',
  });

  const loadPatients = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/patients', { params: { search, limit: 50 } });
      setPatients(res.data.data || []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPatients();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const openChart = async (patientId: string) => {
    try {
      const res = await api.get(`/patients/${patientId}`);
      setSelectedChart(res.data.data);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/patients', newPatient);
      showToast('Patient registered successfully', 'success');
      setCreateOpen(false);
      setNewPatient({
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        gender: 'Prefer not to say',
        bloodGroup: 'Unknown',
      });
      loadPatients();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const canRegister = user && ['super_admin', 'hospital_admin', 'receptionist'].includes(user.role);

  return (
    <DashboardLayout>
      <Breadcrumbs items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Patients' }]} />

      <Card
        title="Patient Registry"
        subtitle="Role-protected patient profiles and clinical chart summaries"
        actions={
          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Search name, code, email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
            />
            {canRegister && (
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <UserPlus className="h-4 w-4" /> Register Patient
              </Button>
            )}
          </div>
        }
      >
        {error ? (
          <ErrorState message={error} onRetry={loadPatients} />
        ) : (
          <DataTable
            loading={loading}
            data={patients}
            keyExtractor={(r) => r._id}
            columns={[
              { key: 'code', header: 'Code', render: (r) => <span className="font-mono text-xs font-semibold text-brand-700">{r.patientCode}</span> },
              { key: 'name', header: 'Patient Name', render: (r) => `${r.userId?.firstName || ''} ${r.userId?.lastName || ''}` },
              { key: 'email', header: 'Email', render: (r) => r.userId?.email },
              { key: 'blood', header: 'Blood Group', render: (r) => r.bloodGroup || 'Unknown' },
              { key: 'gender', header: 'Gender', render: (r) => r.gender },
              {
                key: 'action',
                header: 'Chart',
                render: (r) => (
                  <Button size="sm" variant="secondary" onClick={() => openChart(r._id)}>
                    View Chart
                  </Button>
                ),
              },
            ]}
          />
        )}
      </Card>

      <Modal
        open={Boolean(selectedChart)}
        onClose={() => setSelectedChart(null)}
        title={`Patient Chart — ${selectedChart?.patient?.patientCode || ''}`}
        maxWidth="max-w-3xl"
      >
        {selectedChart && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl bg-pastel-blue p-4">
              <p className="font-semibold text-slate-900">
                {selectedChart.patient?.userId?.firstName} {selectedChart.patient?.userId?.lastName}
              </p>
              <p className="text-xs text-slate-600">
                Email: {selectedChart.patient?.userId?.email} | Blood Group: {selectedChart.patient?.bloodGroup}
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-slate-900">Allergies & Conditions</h4>
              <p className="text-xs text-slate-600">
                Allergies:{' '}
                {(selectedChart.medicalHistory?.allergies || []).map((a: any) => a.allergen).join(', ') || 'None recorded'}
              </p>
              <p className="text-xs text-slate-600">
                Conditions: {(selectedChart.medicalHistory?.chronicConditions || []).join(', ') || 'None recorded'}
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-100 p-3">
                <p className="text-xs text-slate-500">Appointments</p>
                <p className="text-lg font-bold text-slate-900">{selectedChart.appointments?.length || 0}</p>
              </div>
              <div className="rounded-lg border border-slate-100 p-3">
                <p className="text-xs text-slate-500">Medical Records</p>
                <p className="text-lg font-bold text-slate-900">{selectedChart.medicalRecords?.length || 0}</p>
              </div>
              <div className="rounded-lg border border-slate-100 p-3">
                <p className="text-xs text-slate-500">Prescriptions</p>
                <p className="text-lg font-bold text-slate-900">{selectedChart.prescriptions?.length || 0}</p>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Register Walk-In Patient">
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="First Name" required value={newPatient.firstName} onChange={(e) => setNewPatient({ ...newPatient, firstName: e.target.value })} />
            <Input label="Last Name" required value={newPatient.lastName} onChange={(e) => setNewPatient({ ...newPatient, lastName: e.target.value })} />
          </div>
          <Input label="Email" type="email" required value={newPatient.email} onChange={(e) => setNewPatient({ ...newPatient, email: e.target.value })} />
          <Input label="Phone" value={newPatient.phone} onChange={(e) => setNewPatient({ ...newPatient, phone: e.target.value })} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Select label="Gender" value={newPatient.gender} onChange={(e) => setNewPatient({ ...newPatient, gender: e.target.value })} options={['Prefer not to say', 'Female', 'Male', 'Other'].map((g) => ({ label: g, value: g }))} />
            <Select label="Blood Group" value={newPatient.bloodGroup} onChange={(e) => setNewPatient({ ...newPatient, bloodGroup: e.target.value })} options={['Unknown', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((b) => ({ label: b, value: b }))} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Register Patient</Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}

export function PatientSelfHealthPage() {
  const { showToast } = useToast();
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [bloodGroup, setBloodGroup] = useState('Unknown');
  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [allergiesText, setAllergiesText] = useState('');

  useEffect(() => {
    api
      .get('/patients/me')
      .then((res) => {
        const d = res.data.data;
        setProfile(d);
        setBloodGroup(d.patient?.bloodGroup || 'Unknown');
        setEmergencyName(d.patient?.emergencyContact?.name || '');
        setEmergencyPhone(d.patient?.emergencyContact?.phone || '');
        setAllergiesText(
          (d.medicalHistory?.allergies || []).map((a: any) => a.allergen).join(', '),
        );
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.patient?._id) return;
    try {
      await api.patch(`/patients/${profile.patient._id}`, {
        bloodGroup,
        emergencyContact: { name: emergencyName, phone: emergencyPhone, relationship: 'Contact' },
      });
      await api.put(`/patients/${profile.patient._id}/medical-history`, {
        allergies: allergiesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .map((allergen) => ({ allergen, severity: 'Moderate', reaction: 'Self-reported' })),
        chronicConditions: profile.medicalHistory?.chronicConditions || [],
      });
      showToast('Health profile updated', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <DashboardLayout>
      <Breadcrumbs items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'My Health Chart' }]} />
      {loading ? (
        <LoadingSpinner />
      ) : (
        <Card title="My Health Profile & Allergies" subtitle={`Patient ID: ${profile?.patient?.patientCode}`}>
          <form onSubmit={handleSave} className="max-w-xl space-y-4">
            <Select
              label="Blood Group"
              value={bloodGroup}
              onChange={(e) => setBloodGroup(e.target.value)}
              options={['Unknown', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((b) => ({
                label: b,
                value: b,
              }))}
            />
            <Input label="Emergency Contact Name" value={emergencyName} onChange={(e) => setEmergencyName(e.target.value)} />
            <Input label="Emergency Contact Phone" value={emergencyPhone} onChange={(e) => setEmergencyPhone(e.target.value)} />
            <Input
              label="Known Allergies (comma-separated)"
              value={allergiesText}
              onChange={(e) => setAllergiesText(e.target.value)}
            />
            <Button type="submit">Save Health Profile</Button>
          </form>
        </Card>
      )}
    </DashboardLayout>
  );
}
