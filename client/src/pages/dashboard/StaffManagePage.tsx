import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock } from 'lucide-react';
import { StatusBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input, Select, Textarea } from '../../components/ui/FormControls';
import { Modal } from '../../components/ui/Modal';
import { Breadcrumbs } from '../../components/ui/States';
import { DataTable } from '../../components/ui/Table';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { api, getApiErrorMessage } from '../../services/api';

export function StaffManagePage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [staffList, setStaffList] = useState<any[]>([]);
  const [myStaff, setMyStaff] = useState<any>(null);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [leaves, setLeaves] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [leaveOpen, setLeaveOpen] = useState(false);

  const [leaveForm, setLeaveForm] = useState({
    leaveType: 'Casual',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    reason: '',
  });

  const isAdmin = user && ['super_admin', 'hospital_admin'].includes(user.role);

  const loadData = async () => {
    setLoading(true);
    try {
      const [attRes, lvRes] = await Promise.all([
        api.get('/staff/attendance/list'),
        api.get('/staff/leaves/list'),
      ]);
      setAttendance(attRes.data.data || []);
      setLeaves(lvRes.data.data || []);

      if (user && ['super_admin', 'hospital_admin', 'nurse', 'receptionist'].includes(user.role)) {
        const staffRes = await api.get('/staff?limit=50');
        setStaffList(staffRes.data.data || []);
      }
      if (user && !['super_admin', 'doctor', 'patient'].includes(user.role)) {
        const meRes = await api.get('/staff/me');
        setMyStaff(meRes.data.data);
      }
    } catch {
      // Handled gracefully
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const markAttendance = async () => {
    try {
      await api.post('/staff/attendance', { status: 'Present', shift: myStaff?.shiftType || 'Morning' });
      showToast('Attendance checked in for today', 'success');
      loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const submitLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/staff/leaves', leaveForm);
      showToast('Leave request submitted', 'success');
      setLeaveOpen(false);
      loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const reviewLeave = async (id: string, status: 'Approved' | 'Rejected') => {
    try {
      await api.patch(`/staff/leaves/${id}`, { status });
      showToast(`Leave request ${status}`, 'success');
      loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const updateCareTask = async (staffId: string, taskId: string, status: string) => {
    try {
      await api.patch(`/staff/${staffId}/care-tasks/${taskId}`, { status });
      showToast('Care task updated', 'success');
      loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <DashboardLayout>
      <Breadcrumbs items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Staff & Attendance' }]} />

      <div className="space-y-6">
        {myStaff && (
          <Card
            title="My Staff Profile & Care Tasks"
            subtitle={`${myStaff.staffCode} • ${myStaff.designation} • ${myStaff.shiftType} Shift`}
            actions={
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" onClick={markAttendance}>
                  <CheckCircle2 className="h-4 w-4" /> Check In Today
                </Button>
                <Button size="sm" onClick={() => setLeaveOpen(true)}>
                  <Clock className="h-4 w-4" /> Request Leave
                </Button>
              </div>
            }
          >
            {myStaff.careTasks?.length > 0 ? (
              <div className="space-y-2">
                {myStaff.careTasks.map((task: any) => (
                  <div key={task._id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 p-3 text-sm">
                    <div>
                      <p className="font-semibold text-slate-900">{task.title}</p>
                      <p className="text-xs text-slate-500">{task.description}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={task.status} />
                      {task.status !== 'Completed' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateCareTask(myStaff._id, task._id, 'Completed')}
                        >
                          Mark Done
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">No active care tasks assigned.</p>
            )}
          </Card>
        )}

        {staffList.length > 0 && (
          <Card title="Hospital Staff Directory">
            <DataTable
              loading={loading}
              data={staffList}
              keyExtractor={(r) => r._id}
              columns={[
                { key: 'code', header: 'Staff Code', render: (r) => <span className="font-mono text-xs font-semibold text-brand-700">{r.staffCode}</span> },
                { key: 'name', header: 'Name', render: (r) => `${r.userId?.firstName || ''} ${r.userId?.lastName || ''}` },
                { key: 'desig', header: 'Designation', render: (r) => r.designation },
                { key: 'dept', header: 'Department', render: (r) => r.departmentId?.name || 'General' },
                { key: 'shift', header: 'Shift', render: (r) => r.shiftType },
              ]}
            />
          </Card>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="Attendance Log">
            <DataTable
              loading={loading}
              data={attendance}
              keyExtractor={(r) => r._id}
              columns={[
                { key: 'date', header: 'Date', render: (r) => r.date },
                { key: 'staff', header: 'Staff', render: (r) => `${r.staffId?.userId?.firstName || ''} ${r.staffId?.userId?.lastName || ''}` },
                { key: 'shift', header: 'Shift', render: (r) => r.shift },
                { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
              ]}
            />
          </Card>

          <Card title="Leave Requests">
            <DataTable
              loading={loading}
              data={leaves}
              keyExtractor={(r) => r._id}
              columns={[
                { key: 'staff', header: 'Staff', render: (r) => `${r.staffId?.userId?.firstName || ''} ${r.staffId?.userId?.lastName || ''}` },
                { key: 'type', header: 'Type', render: (r) => r.leaveType },
                { key: 'dates', header: 'Dates', render: (r) => `${r.startDate} → ${r.endDate}` },
                { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
                ...(isAdmin
                  ? [
                      {
                        key: 'act',
                        header: 'Review',
                        render: (r: any) =>
                          r.status === 'Pending' ? (
                            <div className="flex gap-1">
                              <Button size="sm" onClick={() => reviewLeave(r._id, 'Approved')}>Approve</Button>
                              <Button size="sm" variant="danger" onClick={() => reviewLeave(r._id, 'Rejected')}>Reject</Button>
                            </div>
                          ) : null,
                      },
                    ]
                  : []),
              ]}
            />
          </Card>
        </div>
      </div>

      <Modal open={leaveOpen} onClose={() => setLeaveOpen(false)} title="Submit Leave Request">
        <form onSubmit={submitLeave} className="space-y-3">
          <Select
            label="Leave Type"
            value={leaveForm.leaveType}
            onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value })}
            options={['Sick', 'Casual', 'Annual', 'Emergency'].map((t) => ({ label: t, value: t }))}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Start Date" type="date" required value={leaveForm.startDate} onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })} />
            <Input label="End Date" type="date" required value={leaveForm.endDate} onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })} />
          </div>
          <Textarea label="Reason" required value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setLeaveOpen(false)}>Cancel</Button>
            <Button type="submit">Submit Request</Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
