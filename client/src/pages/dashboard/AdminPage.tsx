import React, { useEffect, useState } from 'react';
import { ShieldPlus } from 'lucide-react';
import { StatusBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input, Select } from '../../components/ui/FormControls';
import { Modal } from '../../components/ui/Modal';
import { Breadcrumbs } from '../../components/ui/States';
import { DataTable } from '../../components/ui/Table';
import { useToast } from '../../context/ToastContext';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { api, getApiErrorMessage } from '../../services/api';
import { ROLE_LABELS, UserRole } from '../../types';

export function AdminPage() {
  const { showToast } = useToast();
  const [users, setUsers] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [userModal, setUserModal] = useState(false);

  const [newUser, setNewUser] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: 'CarePulse@2026',
    role: 'nurse' as UserRole,
    designation: 'Clinical Staff',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [usersRes, logsRes, setRes] = await Promise.all([
        api.get('/users?limit=50'),
        api.get('/audit-logs?limit=30'),
        api.get('/settings'),
      ]);
      setUsers(usersRes.data.data || []);
      setAuditLogs(logsRes.data.data || []);
      setSettings(setRes.data.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const createUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/users', newUser);
      showToast('User account created', 'success');
      setUserModal(false);
      loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const toggleActive = async (u: any) => {
    try {
      await api.patch(`/users/${u._id}`, { isActive: !u.isActive });
      showToast(`User ${u.isActive ? 'deactivated' : 'activated'}`, 'success');
      loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put('/settings', {
        hospitalName: settings.hospitalName,
        taxRatePercent: Number(settings.taxRatePercent),
        appointmentSlotMinutes: Number(settings.appointmentSlotMinutes),
        phone: settings.phone,
        email: settings.email,
      });
      showToast('Hospital configuration saved', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <DashboardLayout>
      <Breadcrumbs items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Administration' }]} />
      <div className="space-y-6">
        <Card
          title="User & Role Management"
          actions={
            <Button size="sm" onClick={() => setUserModal(true)}>
              <ShieldPlus className="h-4 w-4" /> Create User
            </Button>
          }
        >
          <DataTable
            loading={loading}
            data={users}
            keyExtractor={(r) => r._id}
            columns={[
              { key: 'name', header: 'Name', render: (r) => `${r.firstName} ${r.lastName}` },
              { key: 'email', header: 'Email', render: (r) => r.email },
              { key: 'role', header: 'Role', render: (r) => ROLE_LABELS[r.role as UserRole] || r.role },
              { key: 'status', header: 'Account', render: (r) => <StatusBadge status={r.isActive ? 'Available' : 'Cancelled'} /> },
              {
                key: 'act',
                header: 'Control',
                render: (r) => (
                  <Button size="sm" variant="outline" onClick={() => toggleActive(r)}>
                    {r.isActive ? 'Deactivate' : 'Activate'}
                  </Button>
                ),
              },
            ]}
          />
        </Card>

        {settings && (
          <Card title="Hospital Operational Settings">
            <form onSubmit={saveSettings} className="grid gap-4 sm:grid-cols-3">
              <Input
                label="Hospital Name"
                value={settings.hospitalName}
                onChange={(e) => setSettings({ ...settings, hospitalName: e.target.value })}
              />
              <Input
                label="Default Tax Rate (%)"
                type="number"
                value={settings.taxRatePercent}
                onChange={(e) => setSettings({ ...settings, taxRatePercent: e.target.value })}
              />
              <Input
                label="Slot Duration (min)"
                type="number"
                value={settings.appointmentSlotMinutes}
                onChange={(e) => setSettings({ ...settings, appointmentSlotMinutes: e.target.value })}
              />
              <div className="sm:col-span-3 flex justify-end">
                <Button type="submit">Save Configuration</Button>
              </div>
            </form>
          </Card>
        )}

        <Card title="Security Audit Logs">
          <DataTable
            loading={loading}
            data={auditLogs}
            keyExtractor={(r) => r._id}
            columns={[
              { key: 'time', header: 'Time', render: (r) => new Date(r.createdAt).toLocaleString() },
              { key: 'actor', header: 'Actor', render: (r) => `${r.actorEmail || 'System'} (${r.actorRole || '-'})` },
              { key: 'action', header: 'Action', render: (r) => <span className="font-mono text-xs font-semibold text-brand-700">{r.action}</span> },
              { key: 'res', header: 'Resource', render: (r) => `${r.resourceType} ${r.resourceId || ''}` },
            ]}
          />
        </Card>
      </div>

      <Modal open={userModal} onClose={() => setUserModal(false)} title="Create Role Account">
        <form onSubmit={createUser} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="First Name" required value={newUser.firstName} onChange={(e) => setNewUser({ ...newUser, firstName: e.target.value })} />
            <Input label="Last Name" required value={newUser.lastName} onChange={(e) => setNewUser({ ...newUser, lastName: e.target.value })} />
          </div>
          <Input label="Email" type="email" required value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} />
          <Input label="Initial Password" type="password" required value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} />
          <Select
            label="Role"
            value={newUser.role}
            onChange={(e) => setNewUser({ ...newUser, role: e.target.value as UserRole })}
            options={Object.entries(ROLE_LABELS).map(([val, label]) => ({ value: val, label }))}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setUserModal(false)}>Cancel</Button>
            <Button type="submit">Create Account</Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
