import { CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PublicLayout } from '../../layouts/PublicLayout';

export function AboutPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
        <h1 className="text-3xl font-bold text-slate-900">About CarePulse Medical Center</h1>
        <p className="mt-4 text-base leading-relaxed text-slate-600">
          CarePulse Medical Center is an integrated multi-specialty hospital designed to unify outpatient care, emergency medicine, laboratory diagnostics, inpatient wards, and digital telemedicine under a single patient-centric platform.
        </p>
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <div className="healthcare-card p-6">
            <h2 className="text-lg font-semibold text-slate-900">Our Mission</h2>
            <p className="mt-2 text-sm text-slate-600">
              Deliver safe, timely, evidence-informed healthcare with transparent clinical communication and streamlined hospital operations.
            </p>
          </div>
          <div className="healthcare-card p-6">
            <h2 className="text-lg font-semibold text-slate-900">Core Standards</h2>
            <ul className="mt-2 space-y-2 text-sm text-slate-600">
              <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-brand-600" /> Role-segregated privacy controls</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-brand-600" /> Real-time clinical coordination</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-brand-600" /> 24/7 emergency & inpatient readiness</li>
            </ul>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

export function ServicesPage() {
  const services = [
    { title: 'Outpatient Consultations', desc: 'Scheduled specialist appointments across 13+ clinical departments.' },
    { title: 'Telemedicine Video Visits', desc: 'Remote consultations with meeting links and digital follow-up notes.' },
    { title: 'Diagnostic Laboratory', desc: 'Hematology, biochemistry, endocrinology, and rapid PDF lab reporting.' },
    { title: 'Hospital Pharmacy', desc: 'Batch-verified medication dispensing with expiry and stock safety controls.' },
    { title: 'Inpatient & ICU Care', desc: 'Dedicated general, surgical, and ICU beds with continuous nursing care.' },
    { title: 'Transparent Billing', desc: 'Itemized consultation, lab, pharmacy, and admission invoicing with PDF receipts.' },
  ];

  return (
    <PublicLayout>
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <h1 className="text-3xl font-bold text-slate-900">Our Healthcare Services</h1>
        <p className="mt-2 text-sm text-slate-600">
          Comprehensive inpatient, outpatient, diagnostic, and digital health services.
        </p>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((s) => (
            <div key={s.title} className="healthcare-card p-6">
              <h2 className="text-base font-semibold text-slate-900">{s.title}</h2>
              <p className="mt-2 text-sm text-slate-600">{s.desc}</p>
            </div>
          ))}
        </div>
        <div className="mt-10">
          <Link
            to="/book-appointment"
            className="inline-flex rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
          >
            Schedule a Service Visit
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
}

export function SpecialtiesPage() {
  const specialties = [
    'Interventional Cardiology',
    'Clinical Neurology',
    'Orthopedics & Joint Care',
    'Pediatrics & Child Health',
    'Gynecology & Obstetrics',
    'General & Preventive Medicine',
    'Oncology Support',
    'Ophthalmology',
    'Emergency & Critical Care',
  ];

  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
        <h1 className="text-3xl font-bold text-slate-900">Medical Specialties</h1>
        <p className="mt-2 text-sm text-slate-600">
          Explore our board-certified specialty teams and book directly with a specialist.
        </p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 md:grid-cols-3">
          {specialties.map((spec) => (
            <Link
              key={spec}
              to={`/doctors?search=${encodeURIComponent(spec.split(' ')[0])}`}
              className="healthcare-card block p-5 transition-colors hover:border-brand-300 hover:bg-pastel-blue"
            >
              <h2 className="text-sm font-semibold text-slate-900">{spec}</h2>
              <span className="mt-1 block text-xs text-brand-600">View specialists →</span>
            </Link>
          ))}
        </div>
      </div>
    </PublicLayout>
  );
}

export function FaqPage() {
  const faqs = [
    {
      q: 'How do I book an appointment online?',
      a: 'Register or sign in as a Patient, visit Book Appointment, choose a doctor and date, and select any open time slot. Overlapping slots are automatically prevented.',
    },
    {
      q: 'Can I access my laboratory reports and prescriptions?',
      a: 'Yes. Signed-in patients can view and download PDF prescriptions, lab reports, and invoices directly from their dashboard.',
    },
    {
      q: 'Are medical documents shared publicly?',
      a: 'No. Uploaded documents are stored privately and streamed only after verifying your authenticated role and ownership.',
    },
    {
      q: 'How do telemedicine video consultations work?',
      a: 'Select Telemedicine as your visit type when booking. A dedicated meeting link is generated and accessible from your Telemedicine dashboard.',
    },
  ];

  return (
    <PublicLayout>
      <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
        <h1 className="text-3xl font-bold text-slate-900">Frequently Asked Questions</h1>
        <div className="mt-8 space-y-4">
          {faqs.map((item) => (
            <div key={item.q} className="healthcare-card p-6">
              <h2 className="text-base font-semibold text-slate-900">{item.q}</h2>
              <p className="mt-2 text-sm text-slate-600">{item.a}</p>
            </div>
          ))}
        </div>
      </div>
    </PublicLayout>
  );
}

export function LegalPage({ type }: { type: 'privacy' | 'terms' }) {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
        <h1 className="text-3xl font-bold text-slate-900">
          {type === 'privacy' ? 'Privacy Policy' : 'Terms and Conditions'}
        </h1>
        <div className="healthcare-card mt-6 space-y-4 p-6 text-sm leading-relaxed text-slate-600">
          {type === 'privacy' ? (
            <>
              <p>
                CarePulse Medical Center enforces strict role-based access control, encrypted password hashing, session validation, and audit logging to safeguard user and clinical records.
              </p>
              <p>
                Notice: This software environment uses synthetic demonstration records and is not intended to store live protected health information without a formal security and compliance assessment.
              </p>
            </>
          ) : (
            <>
              <p>
                Use of the CarePulse Healthcare Management portal is governed by authorized role permissions. Users must protect account credentials and refrain from unauthorized access attempts.
              </p>
              <p>
                All sample clinical, diagnostic, and financial values shown in demonstration mode are synthetic and for software evaluation only.
              </p>
            </>
          )}
        </div>
      </div>
    </PublicLayout>
  );
}
