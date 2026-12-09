import React, { useEffect, useState } from 'react';
import { Download, FlaskConical } from 'lucide-react';
import { StatusBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input, Select, Textarea } from '../../components/ui/FormControls';
import { Modal } from '../../components/ui/Modal';
import { AlertBanner, Breadcrumbs, ErrorState } from '../../components/ui/States';
import { DataTable } from '../../components/ui/Table';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { api, getApiErrorMessage } from '../../services/api';
import { downloadProtectedFile } from '../../utils/download';

export function LaboratoryPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [orders, setOrders] = useState<any[]>([]);
  const [tests, setTests] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [orderModal, setOrderModal] = useState(false);
  const [resultModalOrder, setResultModalOrder] = useState<any>(null);

  const [orderForm, setOrderForm] = useState({ patientId: '', testId: '', priority: 'Routine', clinicalNotes: '' });
  const [resultForm, setResultForm] = useState({ resultValue: '', isAbnormal: false, findings: '' });

  const canOrder = user && ['doctor', 'super_admin', 'hospital_admin', 'lab_tech'].includes(user.role);
  const isLabStaff = user && ['lab_tech', 'super_admin', 'hospital_admin'].includes(user.role);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [ordersRes, testsRes] = await Promise.all([
        api.get('/laboratory/orders?limit=50'),
        api.get('/laboratory/tests'),
      ]);
      setOrders(ordersRes.data.data || []);
      const testList = testsRes.data.data || [];
      setTests(testList);
      setOrderForm((f) => ({ ...f, testId: f.testId || testList[0]?._id || '' }));

      if (canOrder) {
        const patRes = await api.get('/patients?limit=50');
        const pList = patRes.data.data || [];
        setPatients(pList);
        setOrderForm((f) => ({ ...f, patientId: f.patientId || pList[0]?._id || '' }));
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

  const createOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/laboratory/orders', orderForm);
      showToast('Lab test ordered', 'success');
      setOrderModal(false);
      loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const updateOrderStatus = async (id: string, status: string) => {
    try {
      await api.patch(`/laboratory/orders/${id}/status`, { status });
      showToast(`Order marked ${status}`, 'success');
      loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const submitResult = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resultModalOrder) return;
    try {
      await api.post('/laboratory/results', {
        orderId: resultModalOrder._id,
        ...resultForm,
      });
      showToast('Laboratory result verified and published', 'success');
      setResultModalOrder(null);
      setResultForm({ resultValue: '', isAbnormal: false, findings: '' });
      loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <DashboardLayout>
      <Breadcrumbs items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Laboratory' }]} />
      <div className="mb-4">
        <AlertBanner
          tone="info"
          title="Sample Diagnostic Notice"
          message="Laboratory tests and values in this environment use synthetic sample data only and are not clinically valid diagnoses."
        />
      </div>

      <Card
        title="Laboratory Orders & Diagnostic Reports"
        actions={
          canOrder && (
            <Button size="sm" onClick={() => setOrderModal(true)}>
              <FlaskConical className="h-4 w-4" /> Order Lab Test
            </Button>
          )
        }
      >
        {error ? (
          <ErrorState message={error} onRetry={loadData} />
        ) : (
          <DataTable
            loading={loading}
            data={orders}
            keyExtractor={(r) => r._id}
            columns={[
              { key: 'num', header: 'Order #', render: (r) => <span className="font-mono text-xs font-semibold text-brand-700">{r.orderNumber}</span> },
              { key: 'patient', header: 'Patient', render: (r) => `${r.patientId?.userId?.firstName || ''} ${r.patientId?.userId?.lastName || ''}` },
              { key: 'test', header: 'Test', render: (r) => `${r.testId?.name || ''} (${r.priority})` },
              {
                key: 'result',
                header: 'Result',
                render: (r) =>
                  r.result ? `${r.result.resultValue} ${r.result.unit || ''} (${r.result.isAbnormal ? 'Abnormal' : 'Normal'})` : 'Pending',
              },
              { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
              {
                key: 'act',
                header: 'Actions',
                render: (r) => (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {isLabStaff && r.status === 'Ordered' && (
                      <Button size="sm" variant="secondary" onClick={() => updateOrderStatus(r._id, 'Sample Collected')}>
                        Collect Sample
                      </Button>
                    )}
                    {isLabStaff && (r.status === 'Sample Collected' || r.status === 'Processing') && !r.result && (
                      <Button size="sm" onClick={() => setResultModalOrder(r)}>
                        Enter Result
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => downloadProtectedFile(`/laboratory/orders/${r._id}/pdf`, `${r.orderNumber}.pdf`)}
                    >
                      <Download className="h-3.5 w-3.5" /> PDF
                    </Button>
                  </div>
                ),
              },
            ]}
          />
        )}
      </Card>

      <Modal open={orderModal} onClose={() => setOrderModal(false)} title="Order Laboratory Test">
        <form onSubmit={createOrder} className="space-y-3">
          <Select
            label="Patient"
            value={orderForm.patientId}
            onChange={(e) => setOrderForm({ ...orderForm, patientId: e.target.value })}
            options={patients.map((p) => ({ value: p._id, label: `${p.patientCode} — ${p.userId?.firstName} ${p.userId?.lastName}` }))}
          />
          <Select
            label="Laboratory Test"
            value={orderForm.testId}
            onChange={(e) => setOrderForm({ ...orderForm, testId: e.target.value })}
            options={tests.map((t) => ({ value: t._id, label: `${t.name} ($${t.price})` }))}
          />
          <Select
            label="Priority"
            value={orderForm.priority}
            onChange={(e) => setOrderForm({ ...orderForm, priority: e.target.value })}
            options={['Routine', 'Urgent', 'STAT'].map((p) => ({ label: p, value: p }))}
          />
          <Textarea label="Clinical Notes" value={orderForm.clinicalNotes} onChange={(e) => setOrderForm({ ...orderForm, clinicalNotes: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOrderModal(false)}>Cancel</Button>
            <Button type="submit">Submit Order</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(resultModalOrder)}
        onClose={() => setResultModalOrder(null)}
        title={`Enter Lab Result — ${resultModalOrder?.orderNumber || ''}`}
      >
        <form onSubmit={submitResult} className="space-y-3">
          <Input
            label={`Observed Value (${resultModalOrder?.testId?.unit || ''})`}
            required
            value={resultForm.resultValue}
            onChange={(e) => setResultForm({ ...resultForm, resultValue: e.target.value })}
          />
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={resultForm.isAbnormal}
              onChange={(e) => setResultForm({ ...resultForm, isAbnormal: e.target.checked })}
            />
            Flag as outside reference range
          </label>
          <Textarea
            label="Findings Summary (Synthetic Sample)"
            required
            value={resultForm.findings}
            onChange={(e) => setResultForm({ ...resultForm, findings: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setResultModalOrder(null)}>Cancel</Button>
            <Button type="submit">Verify & Publish Result</Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
