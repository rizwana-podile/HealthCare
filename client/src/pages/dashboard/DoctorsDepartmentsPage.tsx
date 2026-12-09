import React, { useEffect, useState } from 'react';
import { Building2, Plus } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input, Textarea } from '../../components/ui/FormControls';
import { Modal } from '../../components/ui/Modal';
import { Breadcrumbs, ErrorState } from '../../components/ui/States';
import { DataTable } from '../../components/ui/Table';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { api, getApiErrorMessage } from '../../services/api';

export function DoctorsManagePage() {
  const [doctors, setDoctors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDoctors = async () => {
    setLoading(true);
    try {
      const res = await api.get('/doctors?limit=50');
      setDoctors(res.data.data || []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDoctors();
  }, []);

  return (
    <DashboardLayout>
      <Breadcrumbs items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Doctors' }]} />
      <Card title="Physicians Directory & Schedules" subtitle="Verified clinical practitioners and consultation fees">
        {error ? (
          <ErrorState message={error} onRetry={loadDoctors} />
        ) : (
          <DataTable
            loading={loading}
            data={doctors}
            keyExtractor={(r) => r._id}
            columns={[
              { key: 'code', header: 'Code', render: (r) => <span className="font-mono text-xs font-semibold text-brand-700">{r.doctorCode}</span> },
              { key: 'name', header: 'Doctor', render: (r) => `Dr. ${r.userId?.firstName || ''} ${r.userId?.lastName || ''}` },
              { key: 'spec', header: 'Specialization', render: (r) => r.specialization },
              { key: 'dept', header: 'Department', render: (r) => r.departmentId?.name || '-' },
              { key: 'exp', header: 'Experience', render: (r) => `${r.experienceYears} yrs` },
              { key: 'fee', header: 'Fee', render: (r) => `$${r.consultationFee}` },
            ]}
          />
        )}
      </Card>
    </DashboardLayout>
  );
}

export function DepartmentsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [departments, setDepartments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', code: '', location: '', description: '' });

  const loadDepartments = async () => {
    setLoading(true);
    try {
      const res = await api.get('/departments?limit=50');
      setDepartments(res.data.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDepartments();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await api.patch(`/departments/${editingId}`, form);
        showToast('Department updated', 'success');
      } else {
        await api.post('/departments', form);
        showToast('Department created', 'success');
      }
      setModalOpen(false);
      setEditingId(null);
      setForm({ name: '', code: '', location: '', description: '' });
      loadDepartments();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleDeactivate = async (id: string) => {
    try {
      await api.delete(`/departments/${id}`);
      showToast('Department safely deactivated', 'success');
      loadDepartments();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const isAdmin = user && ['super_admin', 'hospital_admin'].includes(user.role);

  return (
    <DashboardLayout>
      <Breadcrumbs items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Departments' }]} />
      <Card
        title="Hospital Departments"
        actions={
          isAdmin && (
            <Button
              size="sm"
              onClick={() => {
                setEditingId(null);
                setForm({ name: '', code: '', location: '', description: '' });
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Add Department
            </Button>
          )
        }
      >
        <DataTable
          loading={loading}
          data={departments}
          keyExtractor={(r) => r._id}
          columns={[
            {
              key: 'code',
              header: 'Code',
              render: (r) => (
                <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-brand-700">
                  <Building2 className="h-3.5 w-3.5" /> {r.code}
                </span>
              ),
            },
            { key: 'name', header: 'Department', render: (r) => <span className="font-medium text-slate-900">{r.name}</span> },
            { key: 'location', header: 'Location', render: (r) => r.location || '-' },
            { key: 'hours', header: 'Operating Hours', render: (r) => r.operatingHours || '-' },
            ...(isAdmin
              ? [
                  {
                    key: 'act',
                    header: 'Actions',
                    render: (r: any) => (
                      <div className="flex gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditingId(r._id);
                            setForm({
                              name: r.name,
                              code: r.code,
                              location: r.location || '',
                              description: r.description || '',
                            });
                            setModalOpen(true);
                          }}
                        >
                          Edit
                        </Button>
                        <Button size="sm" variant="danger" onClick={() => handleDeactivate(r._id)}>
                          Deactivate
                        </Button>
                      </div>
                    ),
                  },
                ]
              : []),
          ]}
        />
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Edit Department' : 'Create Department'}>
        <form onSubmit={handleCreate} className="space-y-3">
          <Input label="Department Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Input label="Code (e.g., CARD)" required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} />
          <Input label="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
          <Textarea label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Save Department</Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
