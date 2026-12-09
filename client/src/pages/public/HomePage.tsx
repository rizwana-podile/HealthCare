import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CalendarCheck,
  Clock,
  FlaskConical,
  HeartPulse,
  Pill,
  ShieldCheck,
  Stethoscope,
  Video,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PublicLayout } from '../../layouts/PublicLayout';
import { api } from '../../services/api';

const SAMPLE_TESTIMONIALS = [
  {
    name: 'Morgan R. (Sample Patient)',
    department: 'Cardiology',
    quote:
      'Booking my follow-up appointment and reviewing my lab summary in one portal saved hours and kept every instruction crystal clear.',
  },
  {
    name: 'Ananya K. (Sample Patient)',
    department: 'Pediatrics',
    quote:
      'The telemedicine check-in worked seamlessly from home, and our prescription was ready for pharmacy pickup right after the call.',
  },
  {
    name: 'David T. (Sample Patient)',
    department: 'Orthopedics',
    quote:
      'Transparent billing and instant PDF receipts made managing my family visits straightforward and stress-free.',
  },
];

export function HomePage() {
  const [departments, setDepartments] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);

  useEffect(() => {
    api
      .get('/departments?limit=6')
      .then((res) => setDepartments(res.data.data || []))
      .catch(() => {});
    api
      .get('/doctors?limit=4')
      .then((res) => setDoctors(res.data.data || []))
      .catch(() => {});
  }, []);

  return (
    <PublicLayout>
      {/* Hero */}
      <section className="border-b border-brand-100 bg-gradient-to-b from-white to-pastel-blue px-4 py-16 sm:px-6 lg:py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3.5 py-1 text-xs font-semibold text-brand-700">
              <HeartPulse className="h-3.5 w-3.5" /> Connected Clinical & Hospital Platform
            </span>
            <h1 className="mt-5 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
              Modern Healthcare, <span className="text-brand-600">Unified Around Every Patient</span>
            </h1>
            <p className="mt-4 text-lg text-slate-600">
              CarePulse Medical Center connects outpatient consultations, diagnostics, pharmacy, inpatient care, telemedicine, and transparent billing inside one secure platform.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/book-appointment"
                className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-brand-700"
              >
                Book an Appointment <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/doctors"
                className="inline-flex items-center gap-2 rounded-xl border border-brand-200 bg-white px-6 py-3 text-sm font-semibold text-brand-700 hover:bg-brand-50"
              >
                Explore Specialists
              </Link>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { icon: <Stethoscope className="h-5 w-5 text-brand-600" />, title: 'Specialist Care', desc: '13+ hospital departments with verified schedules.' },
              { icon: <Video className="h-5 w-5 text-brand-600" />, title: 'Telemedicine', desc: 'Secure online video visits with integrated records.' },
              { icon: <FlaskConical className="h-5 w-5 text-brand-600" />, title: 'Digital Lab Reports', desc: 'Fast sample tracking and verified PDF reports.' },
              { icon: <Pill className="h-5 w-5 text-brand-600" />, title: 'Clinical Pharmacy', desc: 'Batch-tracked inventory and prescription dispensing.' },
            ].map((item) => (
              <div key={item.title} className="rounded-2xl border border-brand-100 bg-white p-5 shadow-card">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50">
                  {item.icon}
                </div>
                <h3 className="mt-3 text-base font-semibold text-slate-900">{item.title}</h3>
                <p className="mt-1 text-sm text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Hospital Introduction & Why Choose Us */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-3">
          <div className="lg:col-span-1">
            <h2 className="text-2xl font-bold text-slate-900">Why Choose CarePulse?</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Built for coordinated care across physicians, nurses, diagnostics, and hospital administration so patients spend less time waiting and more time healing.
            </p>
            <Link
              to="/about"
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700"
            >
              Learn more about our hospital <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-3 lg:col-span-2">
            {[
              { icon: <ShieldCheck className="h-5 w-5 text-brand-600" />, title: 'Role-Secured Records', desc: 'Strict backend authorization protects every clinical and billing record.' },
              { icon: <Clock className="h-5 w-5 text-brand-600" />, title: 'Real-Time Scheduling', desc: 'Conflict-free slot availability prevents double bookings.' },
              { icon: <CalendarCheck className="h-5 w-5 text-brand-600" />, title: 'End-to-End Continuity', desc: 'Consultations flow seamlessly into lab orders, prescriptions, and billing.' },
            ].map((feat) => (
              <div key={feat.title} className="rounded-xl border border-brand-100 bg-white p-5 shadow-card">
                <div className="mb-3 inline-flex rounded-lg bg-pastel-blue p-2.5">{feat.icon}</div>
                <h3 className="text-sm font-semibold text-slate-900">{feat.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{feat.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Departments */}
      <section className="border-y border-brand-100 bg-white px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">Clinical Departments</h2>
              <p className="mt-1 text-sm text-slate-600">
                Multidisciplinary medical departments staffed by experienced specialists.
              </p>
            </div>
            <Link to="/departments" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
              View all departments →
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {departments.length > 0 ? (
              departments.map((dept) => (
                <div key={dept._id} className="rounded-xl border border-brand-100 bg-pastel-ice p-5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700">
                      <Building2 className="h-4 w-4" /> {dept.code}
                    </span>
                    <span className="text-xs text-slate-500">{dept.location}</span>
                  </div>
                  <h3 className="mt-2 text-base font-semibold text-slate-900">{dept.name}</h3>
                  <p className="mt-1 text-xs text-slate-600 line-clamp-2">{dept.description}</p>
                </div>
              ))
            ) : (
              <div className="col-span-full rounded-xl border border-brand-100 bg-pastel-ice p-6 text-center text-sm text-slate-500">
                Connect the API server and seed database to display live clinical departments.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Featured Doctors */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Featured Specialists</h2>
            <p className="mt-1 text-sm text-slate-600">
              Book in-person or telemedicine visits directly with our physicians.
            </p>
          </div>
          <Link to="/doctors" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
            Browse all doctors →
          </Link>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {doctors.map((doc) => (
            <div key={doc._id} className="rounded-xl border border-brand-100 bg-white p-5 shadow-card">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 font-bold text-brand-700">
                {doc.userId?.firstName?.[0]}
                {doc.userId?.lastName?.[0]}
              </div>
              <h3 className="mt-3 text-base font-semibold text-slate-900">
                Dr. {doc.userId?.firstName} {doc.userId?.lastName}
              </h3>
              <p className="text-xs font-medium text-brand-600">{doc.specialization}</p>
              <p className="mt-1 text-xs text-slate-500">{doc.departmentId?.name}</p>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                <span className="font-semibold text-slate-700">${doc.consultationFee} visit</span>
                <Link
                  to={`/book-appointment?doctorId=${doc._id}`}
                  className="font-semibold text-brand-600 hover:text-brand-700"
                >
                  Book Slot →
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Sample Patient Testimonials */}
      <section className="border-t border-brand-100 bg-pastel-blue px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-7xl">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-slate-900">Patient Stories (Sample Data)</h2>
            <p className="mt-1 text-sm text-slate-600">
              Illustrative sample feedback showcasing the CarePulse patient experience.
            </p>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {SAMPLE_TESTIMONIALS.map((t) => (
              <blockquote key={t.name} className="rounded-xl border border-brand-100 bg-white p-6 shadow-card">
                <p className="text-sm leading-relaxed text-slate-700">“{t.quote}”</p>
                <footer className="mt-4 border-t border-slate-100 pt-3 text-xs">
                  <strong className="text-slate-900">{t.name}</strong>
                  <span className="ml-2 text-brand-600">• {t.department}</span>
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
