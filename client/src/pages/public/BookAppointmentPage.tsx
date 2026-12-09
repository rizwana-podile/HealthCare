import React, { useEffect, useState } from 'react';
import { Calendar, Video } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Select, Textarea } from '../../components/ui/FormControls';
import { AlertBanner } from '../../components/ui/States';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { PublicLayout } from '../../layouts/PublicLayout';
import { api, getApiErrorMessage } from '../../services/api';

export function BookAppointmentPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState<any[]>([]);
  const [doctorId, setDoctorId] = useState(searchParams.get('doctorId') || '');
  const [date, setDate] = useState(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [slots, setSlots] = useState<Array<{ startTime: string; endTime: string; available: boolean }>>([]);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [type, setType] = useState<'in_person' | 'telemedicine'>('in_person');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .get('/doctors?limit=50')
      .then((res) => {
        const list = res.data.data || [];
        setDoctors(list);
        if (!doctorId && list.length > 0) {
          setDoctorId(list[0]._id);
        }
      })
      .catch(() => {});
  }, [doctorId]);

  useEffect(() => {
    if (!doctorId || !date) return;
    api
      .get('/appointments/available-slots', { params: { doctorId, date } })
      .then((res) => {
        setSlots(res.data.data || []);
        setSelectedSlot('');
      })
      .catch(() => setSlots([]));
  }, [doctorId, date]);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      showToast('Please sign in or register as a patient to confirm your booking.', 'info');
      navigate('/login');
      return;
    }
    if (!selectedSlot) {
      showToast('Please select an available time slot.', 'error');
      return;
    }

    const slotObj = slots.find((s) => s.startTime === selectedSlot);
    setSubmitting(true);
    try {
      await api.post('/appointments', {
        doctorId,
        appointmentDate: date,
        startTime: selectedSlot,
        endTime: slotObj?.endTime,
        type,
        reason,
      });
      showToast('Appointment booked successfully!', 'success');
      navigate('/dashboard/appointments');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold text-slate-900">Book an Appointment</h1>
        <p className="mt-1 text-sm text-slate-600">
          Select a specialist, choose a date, and pick a real-time available slot.
        </p>

        {!user && (
          <div className="mt-4">
            <AlertBanner
              tone="info"
              title="Patient account required to confirm booking"
              message="You can preview live doctor availability below. Sign in or register to lock in your slot."
            />
          </div>
        )}

        <form onSubmit={handleBook} className="healthcare-card mt-6 space-y-5 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Select Specialist"
              value={doctorId}
              onChange={(e) => setDoctorId(e.target.value)}
              options={doctors.map((d) => ({
                value: d._id,
                label: `Dr. ${d.userId?.firstName} ${d.userId?.lastName} — ${d.specialization} ($${d.consultationFee})`,
              }))}
            />
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Appointment Date</label>
              <input
                type="date"
                min={new Date().toISOString().slice(0, 10)}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <span className="mb-2 block text-sm font-medium text-slate-700">Consultation Type</span>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setType('in_person')}
                className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium ${
                  type === 'in_person'
                    ? 'border-brand-600 bg-brand-50 text-brand-700'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                <Calendar className="h-4 w-4" /> In-Person Visit
              </button>
              <button
                type="button"
                onClick={() => setType('telemedicine')}
                className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium ${
                  type === 'telemedicine'
                    ? 'border-brand-600 bg-brand-50 text-brand-700'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                <Video className="h-4 w-4" /> Telemedicine Video
              </button>
            </div>
          </div>

          <div>
            <span className="mb-2 block text-sm font-medium text-slate-700">Available Time Slots</span>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {slots.map((slot) => (
                <button
                  key={slot.startTime}
                  type="button"
                  disabled={!slot.available}
                  onClick={() => setSelectedSlot(slot.startTime)}
                  className={`rounded-lg border px-2 py-2 text-xs font-medium transition-colors ${
                    !slot.available
                      ? 'cursor-not-allowed border-slate-100 bg-slate-100 text-slate-400 line-through'
                      : selectedSlot === slot.startTime
                        ? 'border-brand-600 bg-brand-600 text-white'
                        : 'border-brand-200 bg-pastel-ice text-brand-800 hover:bg-brand-50'
                  }`}
                >
                  {slot.startTime}
                </button>
              ))}
            </div>
          </div>

          <Textarea
            label="Reason for Visit"
            required
            placeholder="Briefly describe symptoms or consultation purpose..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {!user ? (
              <div className="flex gap-2">
                <Link to="/login" className="text-sm font-semibold text-brand-600 hover:underline">
                  Sign in to book
                </Link>
                <span className="text-slate-400">|</span>
                <Link to="/register" className="text-sm font-semibold text-brand-600 hover:underline">
                  Create Patient Account
                </Link>
              </div>
            ) : (
              <span className="text-xs text-slate-500">
                Instant confirmation & duplicate slot protection enabled.
              </span>
            )}
            <Button type="submit" loading={submitting}>
              Confirm Appointment
            </Button>
          </div>
        </form>
      </div>
    </PublicLayout>
  );
}
