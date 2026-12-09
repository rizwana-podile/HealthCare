import React, { useEffect, useState } from 'react';
import { PackagePlus, Pill } from 'lucide-react';
import { StatusBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input, Select } from '../../components/ui/FormControls';
import { Modal } from '../../components/ui/Modal';
import { AlertBanner, Breadcrumbs } from '../../components/ui/States';
import { DataTable } from '../../components/ui/Table';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { api, getApiErrorMessage } from '../../services/api';

export function PharmacyPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [medicines, setMedicines] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<{ lowStockCount: number; expiredCount: number }>({
    lowStockCount: 0,
    expiredCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [medModal, setMedModal] = useState(false);
  const [batchModal, setBatchModal] = useState(false);

  const [medForm, setMedForm] = useState({
    medicineCode: '',
    name: '',
    genericName: '',
    category: 'General',
    dosageForm: 'Tablet',
    strength: '500mg',
    unitPrice: 1.0,
    reorderLevel: 25,
  });

  const [batchForm, setBatchForm] = useState({
    medicineId: '',
    batchNumber: '',
    quantityAvailable: 50,
    unitCost: 0.5,
    sellingPrice: 1.0,
    expiryDate: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
  });

  const canManage = user && ['pharmacist', 'super_admin', 'hospital_admin'].includes(user.role);

  const loadData = async () => {
    setLoading(true);
    try {
      const [medsRes, invRes] = await Promise.all([
        api.get('/pharmacy/medicines', { params: { search, limit: 50 } }),
        api.get('/pharmacy/inventory'),
      ]);
      const medList = medsRes.data.data || [];
      setMedicines(medList);
      setBatches(invRes.data.data?.batches || []);
      setAlerts(invRes.data.data?.alerts || { lowStockCount: 0, expiredCount: 0 });
      if (!batchForm.medicineId && medList[0]) {
        setBatchForm((b) => ({ ...b, medicineId: medList[0]._id }));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const deactivateMedicine = async (id: string) => {
    try {
      await api.delete(`/pharmacy/medicines/${id}`);
      showToast('Medicine deactivated from catalog', 'success');
      loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const addMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/pharmacy/medicines', {
        ...medForm,
        unitPrice: Number(medForm.unitPrice),
        reorderLevel: Number(medForm.reorderLevel),
      });
      showToast('Medicine added to catalog', 'success');
      setMedModal(false);
      loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const addBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/pharmacy/inventory', {
        ...batchForm,
        quantityAvailable: Number(batchForm.quantityAvailable),
        unitCost: Number(batchForm.unitCost),
        sellingPrice: Number(batchForm.sellingPrice),
      });
      showToast('Inventory batch added', 'success');
      setBatchModal(false);
      loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <DashboardLayout>
      <Breadcrumbs items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Pharmacy & Inventory' }]} />

      {(alerts.lowStockCount > 0 || alerts.expiredCount > 0) && (
        <div className="mb-4">
          <AlertBanner
            tone="warning"
            title="Inventory Attention Required"
            message={`${alerts.lowStockCount} batch(es) are below reorder level and ${alerts.expiredCount} batch(es) are expired.`}
          />
        </div>
      )}

      <div className="space-y-6">
        <Card
          title="Medicine Catalog"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                placeholder="Search medicine..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
              />
              {canManage && (
                <>
                  <Button size="sm" variant="secondary" onClick={() => setBatchModal(true)}>
                    <PackagePlus className="h-4 w-4" /> Add Stock Batch
                  </Button>
                  <Button size="sm" onClick={() => setMedModal(true)}>
                    <Pill className="h-4 w-4" /> Add Medicine
                  </Button>
                </>
              )}
            </div>
          }
        >
          <DataTable
            loading={loading}
            data={medicines}
            keyExtractor={(r) => r._id}
            columns={[
              { key: 'code', header: 'Code', render: (r) => <span className="font-mono text-xs font-semibold text-brand-700">{r.medicineCode}</span> },
              { key: 'name', header: 'Medicine', render: (r) => `${r.name} (${r.genericName})` },
              { key: 'cat', header: 'Category', render: (r) => r.category },
              { key: 'price', header: 'Unit Price', render: (r) => `$${Number(r.unitPrice).toFixed(2)}` },
              { key: 'stock', header: 'Available Stock', render: (r) => `${r.totalStock ?? 0} units` },
              { key: 'status', header: 'Alert', render: (r) => <StatusBadge status={r.isLowStock ? 'Low Stock' : 'Available'} /> },
              ...(canManage
                ? [
                    {
                      key: 'act',
                      header: 'Action',
                      render: (r: any) => (
                        <Button size="sm" variant="outline" onClick={() => deactivateMedicine(r._id)}>
                          Deactivate
                        </Button>
                      ),
                    },
                  ]
                : []),
            ]}
          />
        </Card>

        <Card title="Inventory Batches & Expiry Tracking">
          <DataTable
            loading={loading}
            data={batches}
            keyExtractor={(r) => r._id}
            columns={[
              { key: 'med', header: 'Medicine', render: (r) => r.medicineId?.name || '-' },
              { key: 'batch', header: 'Batch #', render: (r) => r.batchNumber },
              { key: 'qty', header: 'Qty Available', render: (r) => r.quantityAvailable },
              { key: 'exp', header: 'Expiry Date', render: (r) => new Date(r.expiryDate).toLocaleDateString() },
              { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.computedStatus} /> },
            ]}
          />
        </Card>
      </div>

      <Modal open={medModal} onClose={() => setMedModal(false)} title="Add Medicine">
        <form onSubmit={addMedicine} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Medicine Code" required value={medForm.medicineCode} onChange={(e) => setMedForm({ ...medForm, medicineCode: e.target.value.toUpperCase() })} />
            <Input label="Brand Name" required value={medForm.name} onChange={(e) => setMedForm({ ...medForm, name: e.target.value })} />
          </div>
          <Input label="Generic Name" required value={medForm.genericName} onChange={(e) => setMedForm({ ...medForm, genericName: e.target.value })} />
          <div className="grid gap-3 sm:grid-cols-3">
            <Input label="Category" required value={medForm.category} onChange={(e) => setMedForm({ ...medForm, category: e.target.value })} />
            <Input label="Dosage Form" required value={medForm.dosageForm} onChange={(e) => setMedForm({ ...medForm, dosageForm: e.target.value })} />
            <Input label="Strength" required value={medForm.strength} onChange={(e) => setMedForm({ ...medForm, strength: e.target.value })} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Unit Price ($)" type="number" step="0.01" required value={medForm.unitPrice} onChange={(e) => setMedForm({ ...medForm, unitPrice: Number(e.target.value) })} />
            <Input label="Reorder Level" type="number" required value={medForm.reorderLevel} onChange={(e) => setMedForm({ ...medForm, reorderLevel: Number(e.target.value) })} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setMedModal(false)}>Cancel</Button>
            <Button type="submit">Save Medicine</Button>
          </div>
        </form>
      </Modal>

      <Modal open={batchModal} onClose={() => setBatchModal(false)} title="Receive Stock Batch">
        <form onSubmit={addBatch} className="space-y-3">
          <Select
            label="Medicine"
            value={batchForm.medicineId}
            onChange={(e) => setBatchForm({ ...batchForm, medicineId: e.target.value })}
            options={medicines.map((m) => ({ value: m._id, label: m.name }))}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Batch Number" required value={batchForm.batchNumber} onChange={(e) => setBatchForm({ ...batchForm, batchNumber: e.target.value })} />
            <Input label="Quantity" type="number" min={1} required value={batchForm.quantityAvailable} onChange={(e) => setBatchForm({ ...batchForm, quantityAvailable: Number(e.target.value) })} />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Input label="Unit Cost ($)" type="number" step="0.01" required value={batchForm.unitCost} onChange={(e) => setBatchForm({ ...batchForm, unitCost: Number(e.target.value) })} />
            <Input label="Selling Price ($)" type="number" step="0.01" required value={batchForm.sellingPrice} onChange={(e) => setBatchForm({ ...batchForm, sellingPrice: Number(e.target.value) })} />
            <Input label="Expiry Date" type="date" required value={batchForm.expiryDate} onChange={(e) => setBatchForm({ ...batchForm, expiryDate: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setBatchModal(false)}>Cancel</Button>
            <Button type="submit">Add Batch</Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
