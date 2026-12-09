import React, { useState } from 'react';
import { HeartPulse, Menu, PhoneCall, X } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const PUBLIC_NAV = [
  { to: '/', label: 'Home' },
  { to: '/about', label: 'About' },
  { to: '/services', label: 'Services' },
  { to: '/departments', label: 'Departments' },
  { to: '/doctors', label: 'Doctors' },
  { to: '/book-appointment', label: 'Book Appointment' },
  { to: '/contact', label: 'Contact' },
  { to: '/faq', label: 'FAQ' },
];

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-pastel-ice">
      {/* Top Emergency / Info Strip */}
      <div className="bg-brand-700 px-4 py-1.5 text-xs text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <span>CarePulse Medical Center — Mon–Sat 08:00–20:00 | 24/7 Emergency Care</span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <PhoneCall className="h-3.5 w-3.5" /> Emergency: +1 (555) 911-0000
          </span>
        </div>
      </div>

      {/* Main Header */}
      <header className="sticky top-0 z-30 border-b border-brand-100 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-base font-bold leading-tight text-slate-900">
                CarePulse
              </span>
              <span className="block text-[11px] font-medium text-brand-600">
                Medical Center
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-5 lg:flex">
            {PUBLIC_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `text-sm font-medium transition-colors ${
                    isActive ? 'text-brand-600' : 'text-slate-600 hover:text-brand-600'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-2.5 lg:flex">
            {user ? (
              <Link
                to="/dashboard"
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
              >
                Open Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg border border-brand-200 bg-white px-4 py-2 text-sm font-medium text-brand-700 hover:bg-brand-50"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
                >
                  Register
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="rounded-lg p-2 text-slate-600 hover:bg-brand-50 lg:hidden"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="border-t border-brand-100 bg-white px-4 py-3 lg:hidden">
            <div className="flex flex-col gap-2">
              {PUBLIC_NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-2 text-sm font-medium ${
                      isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-700'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <div className="mt-2 flex gap-2 border-t border-slate-100 pt-3">
                {user ? (
                  <Link
                    to="/dashboard"
                    onClick={() => setMobileOpen(false)}
                    className="w-full rounded-lg bg-brand-600 px-4 py-2 text-center text-sm font-medium text-white"
                  >
                    Open Dashboard
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/login"
                      onClick={() => setMobileOpen(false)}
                      className="flex-1 rounded-lg border border-brand-200 px-3 py-2 text-center text-sm font-medium text-brand-700"
                    >
                      Sign In
                    </Link>
                    <Link
                      to="/register"
                      onClick={() => setMobileOpen(false)}
                      className="flex-1 rounded-lg bg-brand-600 px-3 py-2 text-center text-sm font-medium text-white"
                    >
                      Register
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="border-t border-brand-100 bg-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2">
              <HeartPulse className="h-5 w-5 text-brand-600" />
              <span className="text-base font-bold text-slate-900">CarePulse Medical Center</span>
            </div>
            <p className="mt-3 text-sm text-slate-600">
              Integrated clinical care connecting patients, physicians, diagnostics, pharmacy, and hospital operations.
            </p>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-slate-900">Quick Links</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li><Link to="/about" className="hover:text-brand-600">About Us</Link></li>
              <li><Link to="/services" className="hover:text-brand-600">Our Services</Link></li>
              <li><Link to="/specialties" className="hover:text-brand-600">Specialties</Link></li>
              <li><Link to="/doctors" className="hover:text-brand-600">Find a Doctor</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-slate-900">Patient Portal</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li><Link to="/book-appointment" className="hover:text-brand-600">Book Appointment</Link></li>
              <li><Link to="/login" className="hover:text-brand-600">Portal Login</Link></li>
              <li><Link to="/register" className="hover:text-brand-600">Patient Registration</Link></li>
              <li><Link to="/faq" className="hover:text-brand-600">Help & FAQ</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-slate-900">Legal & Contact</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>450 Medical Plaza Avenue, Health District</li>
              <li>+1 (555) 234-5678</li>
              <li><Link to="/privacy-policy" className="hover:text-brand-600">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-brand-600">Terms & Conditions</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-brand-50 bg-pastel-blue px-4 py-4 text-center text-xs text-slate-600">
          © {new Date().getFullYear()} CarePulse Medical Center. Demonstration platform using synthetic healthcare data only.
        </div>
      </footer>
    </div>
  );
}
