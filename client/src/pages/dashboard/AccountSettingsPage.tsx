import React, { useEffect, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/FormControls';
import { Breadcrumbs } from '../../components/ui/States';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { api, getApiErrorMessage } from '../../services/api';

export function AccountSettingsPage() {
  const { user, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const [firstName, setFirstName] = useState(user?.firstName || '');
  const [lastName, setLastName] = useState(user?.lastName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [sessions, setSessions] = useState<any[]>([]);
  const [loginHistory, setLoginHistory] = useState<any[]>([]);

  const loadSecurity = async () => {
    try {
      const res = await api.get('/auth/sessions');
      setSessions(res.data.data?.activeSessions || []);
      setLoginHistory(res.data.data?.loginHistory || []);
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    loadSecurity();
  }, []);

  const updateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.patch('/auth/me', { firstName, lastName, phone });
      await refreshProfile();
      showToast('Profile updated', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/auth/change-password', { currentPassword, newPassword });
      showToast('Password updated', 'success');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const revokeSession = async (sessionId: string) => {
    await api.delete(`/auth/sessions/${sessionId}`);
    showToast('Session revoked', 'success');
    loadSecurity();
  };

  return (
    <DashboardLayout>
      <Breadcrumbs items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Account & Security' }]} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Profile Details">
          <form onSubmit={updateProfile} className="space-y-3">
            <Input label="First Name" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            <Input label="Last Name" value={lastName} onChange={(e) => setLastName(e.target.value)} />
            <Input label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <Button type="submit">Update Profile</Button>
          </form>
        </Card>

        <Card title="Change Password">
          <form onSubmit={changePassword} className="space-y-3">
            <Input label="Current Password" type="password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
            <Input label="New Password" type="password" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            <Button type="submit">Update Password</Button>
          </form>
        </Card>

        <Card title="Active Sessions">
          <div className="space-y-2">
            {sessions.map((s) => (
              <div key={s.sessionId} className="flex items-center justify-between rounded-lg border border-slate-100 p-3 text-xs">
                <div>
                  <p className="font-semibold text-slate-900">
                    {s.isCurrent ? 'Current Session' : 'Remote Session'} • {s.ipAddress || 'localhost'}
                  </p>
                  <p className="text-slate-500">{new Date(s.createdAt).toLocaleString()}</p>
                </div>
                {!s.isCurrent && (
                  <Button size="sm" variant="outline" onClick={() => revokeSession(s.sessionId)}>
                    Revoke
                  </Button>
                )}
              </div>
            ))}
          </div>
        </Card>

        <Card title="Recent Login History">
          <div className="space-y-2">
            {loginHistory.slice(0, 8).map((h, i) => (
              <div key={i} className="flex items-center justify-between rounded-lg border border-slate-100 p-2.5 text-xs">
                <span>{h.success ? 'Successful sign-in' : 'Failed attempt'} ({h.ipAddress || 'localhost'})</span>
                <span className="text-slate-400">{new Date(h.loggedInAt).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </DashboardLayout>
  );
}
