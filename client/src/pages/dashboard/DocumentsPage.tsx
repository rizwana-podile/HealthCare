import React, { useEffect, useState } from 'react';
import { Download, Trash2, Upload } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input, Select } from '../../components/ui/FormControls';
import { Breadcrumbs, ErrorState } from '../../components/ui/States';
import { DataTable } from '../../components/ui/Table';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { api, getApiErrorMessage } from '../../services/api';
import { downloadProtectedFile } from '../../utils/download';

export function DocumentsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [documents, setDocuments] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('medical_record');
  const [ownerPatientId, setOwnerPatientId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/documents');
      setDocuments(res.data.data || []);
      if (user && user.role !== 'patient') {
        const patRes = await api.get('/patients?limit=50');
        const list = patRes.data.data || [];
        setPatients(list);
        if (!ownerPatientId && list[0]) setOwnerPatientId(list[0]._id);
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

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      showToast('Select a file to upload', 'error');
      return;
    }
    const fd = new FormData();
    fd.append('file', file);
    fd.append('title', title || file.name);
    fd.append('category', category);
    if (user?.role !== 'patient' && ownerPatientId) {
      fd.append('ownerPatientId', ownerPatientId);
    }

    setUploading(true);
    try {
      await api.post('/documents/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      showToast('Document uploaded securely', 'success');
      setTitle('');
      setFile(null);
      loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleArchive = async (id: string) => {
    try {
      await api.delete(`/documents/${id}`);
      showToast('Document archived', 'success');
      loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <DashboardLayout>
      <Breadcrumbs items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Documents' }]} />
      <div className="space-y-6">
        <Card title="Upload Private Medical Document" subtitle="Allowed: PDF, PNG, JPG, WEBP, TXT (max 10 MB)">
          <form onSubmit={handleUpload} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Input label="Document Title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Lab Report Scan" />
            <Select
              label="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              options={[
                { label: 'Medical Record', value: 'medical_record' },
                { label: 'Lab Report', value: 'lab_report' },
                { label: 'Prescription', value: 'prescription' },
                { label: 'Invoice', value: 'invoice' },
                { label: 'Admission', value: 'admission' },
                { label: 'Discharge Summary', value: 'discharge_summary' },
              ]}
            />
            {user?.role !== 'patient' && (
              <Select
                label="Patient"
                value={ownerPatientId}
                onChange={(e) => setOwnerPatientId(e.target.value)}
                options={patients.map((p) => ({ value: p._id, label: `${p.patientCode} — ${p.userId?.firstName} ${p.userId?.lastName}` }))}
              />
            )}
            <div className="space-y-1">
              <label className="block text-sm font-medium text-slate-700">File</label>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,.txt"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-slate-600"
              />
            </div>
            <div className="sm:col-span-full flex justify-end">
              <Button type="submit" loading={uploading}>
                <Upload className="h-4 w-4" /> Upload Securely
              </Button>
            </div>
          </form>
        </Card>

        <Card title="Authorized Document Vault">
          {error ? (
            <ErrorState message={error} onRetry={loadData} />
          ) : (
            <DataTable
              loading={loading}
              data={documents}
              keyExtractor={(r) => r._id}
              columns={[
                { key: 'title', header: 'Title', render: (r) => <span className="font-medium text-slate-900">{r.title}</span> },
                { key: 'cat', header: 'Category', render: (r) => r.category },
                { key: 'file', header: 'File Name', render: (r) => r.originalName },
                { key: 'size', header: 'Size', render: (r) => `${Math.ceil(r.sizeBytes / 1024)} KB` },
                {
                  key: 'act',
                  header: 'Actions',
                  render: (r) => (
                    <div className="flex gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => downloadProtectedFile(`/documents/${r._id}/download`, r.originalName)}
                      >
                        <Download className="h-3.5 w-3.5" /> Download
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => handleArchive(r._id)}>
                        <Trash2 className="h-3.5 w-3.5 text-red-600" />
                      </Button>
                    </div>
                  ),
                },
              ]}
            />
          )}
        </Card>
      </div>
    </DashboardLayout>
  );
}
