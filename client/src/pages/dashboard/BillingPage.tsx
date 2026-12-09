import React, { useEffect, useState } from 'react';
import { CreditCard, Download, Plus, RotateCcw } from 'lucide-react';
import { StatusBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input, Select } from '../../components/ui/FormControls';
import { Modal } from '../../components/ui/Modal';
import { Breadcrumbs, ErrorState } from '../../components/ui/States';
import { DataTable } from '../../components/ui/Table';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { api, getApiErrorMessage } from '../../services/api';
import { downloadProtectedFile } from '../../utils/download';

export function BillingPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [invoices, setInvoices] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [invModal, setInvModal] = useState(false);
  const [payInvoice, setPayInvoice] = useState<any>(null);

  const [invForm, setInvForm] = useState({
    patientId: '',
    category: 'Consultation',
    description: 'Outpatient Consultation Fee',
    quantity: 1,
    unitPrice: 150,
    discountAmount: 0,
  });

  const [payForm, setPayForm] = useState({
    amount: 0,
    method: 'Online',
    gatewayTransactionId: `SBX-TXN-${Date.now().toString().slice(-6)}`,
  });

  const canCreateInvoice =
    user && ['super_admin', 'hospital_admin', 'billing_staff', 'receptionist'].includes(user.role);
  const canRefund = user && ['super_admin', 'hospital_admin', 'billing_staff'].includes(user.role);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [invRes, payRes] = await Promise.all([
        api.get('/billing/invoices?limit=50'),
        api.get('/billing/payments'),
      ]);
      setInvoices(invRes.data.data || []);
      setPayments(payRes.data.data || []);

      if (canCreateInvoice) {
        const patRes = await api.get('/patients?limit=50');
        const list = patRes.data.data || [];
        setPatients(list);
        if (!invForm.patientId && list[0]) setInvForm((f) => ({ ...f, patientId: list[0]._id }));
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

  const createInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/billing/invoices', {
        patientId: invForm.patientId,
        discountAmount: Number(invForm.discountAmount),
        items: [
          {
            category: invForm.category,
            description: invForm.description,
            quantity: Number(invForm.quantity),
            unitPrice: Number(invForm.unitPrice),
          },
        ],
      });
      showToast('Invoice generated', 'success');
      setInvModal(false);
      loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const submitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payInvoice) return;
    try {
      await api.post('/billing/payments', {
        invoiceId: payInvoice._id,
        amount: Number(payForm.amount),
        method: payForm.method,
        gatewayTransactionId: payForm.gatewayTransactionId,
      });
      showToast('Payment verified and recorded', 'success');
      setPayInvoice(null);
      loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const refundPayment = async (paymentId: string) => {
    try {
      await api.post(`/billing/payments/${paymentId}/refund`, { reason: 'Authorized billing refund' });
      showToast('Refund processed', 'success');
      loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <DashboardLayout>
      <Breadcrumbs items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Billing & Payments' }]} />
      <div className="space-y-6">
        <Card
          title="Invoices & Patient Balances"
          subtitle="Backend-verified payment tracking, partial payments, and PDF invoices"
          actions={
            canCreateInvoice && (
              <Button size="sm" onClick={() => setInvModal(true)}>
                <Plus className="h-4 w-4" /> Create Invoice
              </Button>
            )
          }
        >
          {error ? (
            <ErrorState message={error} onRetry={loadData} />
          ) : (
            <DataTable
              loading={loading}
              data={invoices}
              keyExtractor={(r) => r._id}
              columns={[
                { key: 'num', header: 'Invoice #', render: (r) => <span className="font-mono text-xs font-semibold text-brand-700">{r.invoiceNumber}</span> },
                { key: 'patient', header: 'Patient', render: (r) => `${r.patientId?.userId?.firstName || ''} ${r.patientId?.userId?.lastName || ''}` },
                { key: 'total', header: 'Total', render: (r) => `$${r.totalAmount.toFixed(2)}` },
                { key: 'paid', header: 'Paid', render: (r) => `$${r.paidAmount.toFixed(2)}` },
                { key: 'due', header: 'Balance Due', render: (r) => <strong className="text-slate-900">${r.balanceDue.toFixed(2)}</strong> },
                { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
                {
                  key: 'act',
                  header: 'Actions',
                  render: (r) => (
                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => downloadProtectedFile(`/billing/invoices/${r._id}/pdf`, `${r.invoiceNumber}.pdf`)}
                      >
                        <Download className="h-3.5 w-3.5" /> PDF
                      </Button>
                      {r.balanceDue > 0 && r.status !== 'Void' && (
                        <Button
                          size="sm"
                          onClick={() => {
                            setPayInvoice(r);
                            setPayForm({
                              amount: r.balanceDue,
                              method: user?.role === 'patient' ? 'Online' : 'Card',
                              gatewayTransactionId: `SBX-TXN-${Date.now().toString().slice(-6)}`,
                            });
                          }}
                        >
                          <CreditCard className="h-3.5 w-3.5" /> Pay
                        </Button>
                      )}
                    </div>
                  ),
                },
              ]}
            />
          )}
        </Card>

        <Card title="Payment & Refund History">
          <DataTable
            loading={loading}
            data={payments}
            keyExtractor={(r) => r._id}
            columns={[
              { key: 'num', header: 'Payment #', render: (r) => <span className="font-mono text-xs font-semibold text-brand-700">{r.paymentNumber}</span> },
              { key: 'inv', header: 'Invoice #', render: (r) => r.invoiceId?.invoiceNumber || '-' },
              { key: 'amt', header: 'Amount', render: (r) => `$${r.amount.toFixed(2)}` },
              { key: 'method', header: 'Method', render: (r) => r.method },
              { key: 'tx', header: 'Gateway Ref', render: (r) => r.gatewayTransactionId || '-' },
              { key: 'status', header: 'Verification', render: (r) => <StatusBadge status={r.verificationStatus} /> },
              ...(canRefund
                ? [
                    {
                      key: 'ref',
                      header: 'Refund',
                      render: (r: any) =>
                        r.verificationStatus === 'Verified' && !r.isRefund ? (
                          <Button size="sm" variant="outline" onClick={() => refundPayment(r._id)}>
                            <RotateCcw className="h-3.5 w-3.5" /> Refund
                          </Button>
                        ) : null,
                    },
                  ]
                : []),
            ]}
          />
        </Card>
      </div>

      <Modal open={invModal} onClose={() => setInvModal(false)} title="Generate Invoice">
        <form onSubmit={createInvoice} className="space-y-3">
          <Select
            label="Patient"
            value={invForm.patientId}
            onChange={(e) => setInvForm({ ...invForm, patientId: e.target.value })}
            options={patients.map((p) => ({ value: p._id, label: `${p.patientCode} — ${p.userId?.firstName} ${p.userId?.lastName}` }))}
          />
          <Select
            label="Charge Category"
            value={invForm.category}
            onChange={(e) => setInvForm({ ...invForm, category: e.target.value })}
            options={['Consultation', 'Laboratory', 'Pharmacy', 'Admission', 'Procedure', 'Other'].map((c) => ({ label: c, value: c }))}
          />
          <Input label="Description" required value={invForm.description} onChange={(e) => setInvForm({ ...invForm, description: e.target.value })} />
          <div className="grid gap-3 sm:grid-cols-3">
            <Input label="Quantity" type="number" min={1} required value={invForm.quantity} onChange={(e) => setInvForm({ ...invForm, quantity: Number(e.target.value) })} />
            <Input label="Unit Price ($)" type="number" step="0.01" min={0} required value={invForm.unitPrice} onChange={(e) => setInvForm({ ...invForm, unitPrice: Number(e.target.value) })} />
            <Input label="Discount ($)" type="number" step="0.01" min={0} value={invForm.discountAmount} onChange={(e) => setInvForm({ ...invForm, discountAmount: Number(e.target.value) })} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setInvModal(false)}>Cancel</Button>
            <Button type="submit">Issue Invoice</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(payInvoice)}
        onClose={() => setPayInvoice(null)}
        title={`Record Payment — ${payInvoice?.invoiceNumber || ''}`}
      >
        <form onSubmit={submitPayment} className="space-y-3">
          <Input
            label="Amount ($)"
            type="number"
            step="0.01"
            max={payInvoice?.balanceDue}
            min={0.01}
            required
            value={payForm.amount}
            onChange={(e) => setPayForm({ ...payForm, amount: Number(e.target.value) })}
          />
          <Select
            label="Payment Method"
            value={payForm.method}
            onChange={(e) => setPayForm({ ...payForm, method: e.target.value })}
            options={
              user?.role === 'patient'
                ? [
                    { label: 'Online Payment Gateway (Sandbox)', value: 'Online' },
                    { label: 'Card (Sandbox)', value: 'Card' },
                  ]
                : ['Cash', 'UPI', 'Card', 'Online'].map((m) => ({ label: m, value: m }))
            }
          />
          <Input
            label="Gateway Transaction Reference"
            value={payForm.gatewayTransactionId}
            onChange={(e) => setPayForm({ ...payForm, gatewayTransactionId: e.target.value })}
            helperText="Verified on backend (sandbox mode; never stores raw card numbers)."
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setPayInvoice(null)}>Cancel</Button>
            <Button type="submit">Verify & Submit Payment</Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
