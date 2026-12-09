import React, { useEffect, useState } from 'react';
import { Building2, Mail, MapPin, Phone, Search, Stethoscope } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Input, Textarea } from '../../components/ui/FormControls';
import { LoadingSpinner } from '../../components/ui/States';
import { useToast } from '../../context/ToastContext';
import { PublicLayout } from '../../layouts/PublicLayout';
import { api, getApiErrorMessage } from '../../services/api';

export function PublicDoctorsPage() {
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [doctors, setDoctors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .get('/doctors', { params: { search, limit: 50 } })
      .then((res) => setDoctors(res.data.data || []))
      .catch(() => setDoctors([]))
      .finally(() => setLoading(false));
  }, [search]);

  return (
    <PublicLayout>
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Our Doctors</h1>
            <p className="mt-1 text-sm text-slate-600">Search by name, department, or clinical specialty.</p>
          </div>
          <div className="relative w-full max-w-xs">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search doctors or specialty..."
              className="w-full rounded-lg border border-brand-200 bg-white py-2 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading specialists..." />
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {doctors.map((doc) => (
              <div key={doc._id} className="healthcare-card flex flex-col justify-between p-6">
                <div>
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 font-bold text-brand-700">
                      <Stethoscope className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-semibold text-slate-900">
                        Dr. {doc.userId?.firstName} {doc.userId?.lastName}
                      </h2>
                      <p className="text-xs font-medium text-brand-600">{doc.specialization}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-slate-500">
                    Department: <strong>{doc.departmentId?.name}</strong> • {doc.experienceYears} yrs experience
                  </p>
                  <p className="mt-2 text-sm text-slate-600">{doc.bio || 'Experienced hospital specialist.'}</p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                  <span className="text-sm font-semibold text-slate-800">${doc.consultationFee}</span>
                  <Link
                    to={`/book-appointment?doctorId=${doc._id}`}
                    className="rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-700"
                  >
                    Book Appointment
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}

export function PublicDepartmentsPage() {
  const [departments, setDepartments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/departments?limit=50')
      .then((res) => setDepartments(res.data.data || []))
      .catch(() => setDepartments([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <PublicLayout>
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold text-slate-900">Hospital Departments</h1>
        <p className="mt-1 text-sm text-slate-600">Explore our specialized clinical wings and operating hours.</p>
        {loading ? (
          <LoadingSpinner label="Loading departments..." />
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {departments.map((dept) => (
              <div key={dept._id} className="healthcare-card p-6">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
                    <Building2 className="h-3.5 w-3.5" /> {dept.code}
                  </span>
                  <span className="text-xs text-slate-500">{dept.location}</span>
                </div>
                <h2 className="mt-3 text-lg font-semibold text-slate-900">{dept.name}</h2>
                <p className="mt-1.5 text-sm text-slate-600">{dept.description}</p>
                <p className="mt-3 text-xs text-slate-500">Hours: {dept.operatingHours}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}

export function ContactPage() {
  const { showToast } = useToast();
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/contact', form);
      showToast('Thank you! Your inquiry has been received.', 'success');
      setForm({ name: '', email: '', subject: '', message: '' });
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-2">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Contact CarePulse</h1>
          <p className="mt-2 text-sm text-slate-600">
            Reach our patient helpdesk, appointment coordinators, or hospital administration team.
          </p>
          <div className="mt-8 space-y-4">
            <div className="healthcare-card flex items-start gap-3 p-4">
              <MapPin className="mt-0.5 h-5 w-5 text-brand-600" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Hospital Address</h2>
                <p className="text-sm text-slate-600">450 Medical Plaza Avenue, Suite 200, Health District</p>
              </div>
            </div>
            <div className="healthcare-card flex items-start gap-3 p-4">
              <Phone className="mt-0.5 h-5 w-5 text-brand-600" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Phone & Emergency</h2>
                <p className="text-sm text-slate-600">Appointments: +1 (555) 234-5678 | Emergency: +1 (555) 911-0000</p>
              </div>
            </div>
            <div className="healthcare-card flex items-start gap-3 p-4">
              <Mail className="mt-0.5 h-5 w-5 text-brand-600" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Email</h2>
                <p className="text-sm text-slate-600">contact@carepulse.local</p>
              </div>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="healthcare-card space-y-4 p-6">
          <h2 className="text-lg font-semibold text-slate-900">Send a Message</h2>
          <Input
            label="Full Name"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <Input
            label="Email Address"
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <Input
            label="Subject"
            required
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
          />
          <Textarea
            label="Message"
            required
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
          />
          <Button type="submit" loading={submitting} className="w-full">
            Submit Inquiry
          </Button>
        </form>
      </div>
    </PublicLayout>
  );
}
