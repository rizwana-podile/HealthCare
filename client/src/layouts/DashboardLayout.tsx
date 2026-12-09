import React, { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  BedDouble,
  Bell,
  Building2,
  CalendarCheck,
  ClipboardList,
  CreditCard,
  FileText,
  FlaskConical,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  Pill,
  Settings,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Users,
  Video,
  X,
} from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { ROLE_LABELS, UserRole } from '../types';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  roles: UserRole[];
}

const ALL_STAFF_AND_ADMINS: UserRole[] = [
  'super_admin',
  'hospital_admin',
  'doctor',
  'nurse',
  'receptionist',
];

const NAV_ITEMS: NavItem[] = [
  {
    to: '/dashboard',
    label: 'Overview',
    icon: <LayoutDashboard className="h-4 w-4" />,
    roles: [
      'super_admin',
      'hospital_admin',
      'doctor',
      'nurse',
      'receptionist',
      'patient',
      'lab_tech',
      'pharmacist',
      'billing_staff',
    ],
  },
  {
    to: '/dashboard/appointments',
    label: 'Appointments',
    icon: <CalendarCheck className="h-4 w-4" />,
    roles: [...ALL_STAFF_AND_ADMINS, 'patient'],
  },
  {
    to: '/dashboard/telemedicine',
    label: 'Telemedicine',
    icon: <Video className="h-4 w-4" />,
    roles: ['super_admin', 'hospital_admin', 'doctor', 'patient', 'receptionist'],
  },
  {
    to: '/dashboard/patients',
    label: 'Patients',
    icon: <Users className="h-4 w-4" />,
    roles: [
      'super_admin',
      'hospital_admin',
      'doctor',
      'nurse',
      'receptionist',
      'lab_tech',
      'pharmacist',
      'billing_staff',
    ],
  },
  {
    to: '/dashboard/my-health',
    label: 'My Health Chart',
    icon: <Activity className="h-4 w-4" />,
    roles: ['patient'],
  },
  {
    to: '/dashboard/medical-records',
    label: 'Medical Records',
    icon: <ClipboardList className="h-4 w-4" />,
    roles: ['super_admin', 'hospital_admin', 'doctor', 'nurse', 'patient'],
  },
  {
    to: '/dashboard/prescriptions',
    label: 'Prescriptions',
    icon: <FileText className="h-4 w-4" />,
    roles: ['super_admin', 'hospital_admin', 'doctor', 'nurse', 'pharmacist', 'patient'],
  },
  {
    to: '/dashboard/laboratory',
    label: 'Laboratory',
    icon: <FlaskConical className="h-4 w-4" />,
    roles: ['super_admin', 'hospital_admin', 'doctor', 'nurse', 'lab_tech', 'patient'],
  },
  {
    to: '/dashboard/pharmacy',
    label: 'Pharmacy & Stock',
    icon: <Pill className="h-4 w-4" />,
    roles: ['super_admin', 'hospital_admin', 'pharmacist', 'doctor'],
  },
  {
    to: '/dashboard/billing',
    label: 'Billing & Payments',
    icon: <CreditCard className="h-4 w-4" />,
    roles: ['super_admin', 'hospital_admin', 'billing_staff', 'receptionist', 'patient'],
  },
  {
    to: '/dashboard/admissions',
    label: 'Admissions & Beds',
    icon: <BedDouble className="h-4 w-4" />,
    roles: ['super_admin', 'hospital_admin', 'doctor', 'nurse', 'receptionist', 'patient'],
  },
  {
    to: '/dashboard/doctors',
    label: 'Doctors',
    icon: <Stethoscope className="h-4 w-4" />,
    roles: ['super_admin', 'hospital_admin', 'receptionist', 'doctor'],
  },
  {
    to: '/dashboard/departments',
    label: 'Departments',
    icon: <Building2 className="h-4 w-4" />,
    roles: ['super_admin', 'hospital_admin', 'doctor', 'nurse', 'receptionist'],
  },
  {
    to: '/dashboard/staff',
    label: 'Staff & Attendance',
    icon: <UserCheck className="h-4 w-4" />,
    roles: [
      'super_admin',
      'hospital_admin',
      'nurse',
      'receptionist',
      'lab_tech',
      'pharmacist',
      'billing_staff',
    ],
  },
  {
    to: '/dashboard/documents',
    label: 'Documents',
    icon: <FileText className="h-4 w-4" />,
    roles: [
      'super_admin',
      'hospital_admin',
      'doctor',
      'nurse',
      'lab_tech',
      'billing_staff',
      'patient',
    ],
  },
  {
    to: '/dashboard/reports',
    label: 'Reports & Analytics',
    icon: <BarChart3 className="h-4 w-4" />,
    roles: ['super_admin', 'hospital_admin', 'billing_staff', 'pharmacist', 'lab_tech'],
  },
  {
    to: '/dashboard/admin',
    label: 'Users & Audit Logs',
    icon: <ShieldCheck className="h-4 w-4" />,
    roles: ['super_admin', 'hospital_admin'],
  },
  {
    to: '/dashboard/notifications',
    label: 'Notifications',
    icon: <Bell className="h-4 w-4" />,
    roles: [
      'super_admin',
      'hospital_admin',
      'doctor',
      'nurse',
      'receptionist',
      'patient',
      'lab_tech',
      'pharmacist',
      'billing_staff',
    ],
  },
  {
    to: '/dashboard/settings',
    label: 'Account & Security',
    icon: <Settings className="h-4 w-4" />,
    roles: [
      'super_admin',
      'hospital_admin',
      'doctor',
      'nurse',
      'receptionist',
      'patient',
      'lab_tech',
      'pharmacist',
      'billing_staff',
    ],
  },
];

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let active = true;
    api
      .get('/notifications')
      .then((res) => {
        if (active) setUnreadCount(res.data.data?.unreadCount || 0);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (!user) return null;

  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(user.role));

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white">
      <div>
        <div className="flex items-center justify-between border-b border-brand-100 px-5 py-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
              <HeartPulse className="h-4 w-4" />
            </div>
            <div>
              <span className="block text-sm font-bold text-slate-900">CarePulse HMS</span>
              <span className="block text-[11px] font-medium text-brand-600">
                {ROLE_LABELS[user.role]}
              </span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-slate-500 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="max-h-[calc(100vh-140px)] space-y-1 overflow-y-auto px-3 py-4">
          {visibleItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/dashboard'}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-brand-50 text-brand-700'
                    : 'text-slate-600 hover:bg-pastel-ice hover:text-brand-700'
                }`
              }
            >
              <span className="flex items-center gap-2.5">
                {item.icon}
                {item.label}
              </span>
              {item.to === '/dashboard/notifications' && unreadCount > 0 && (
                <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                  {unreadCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="border-t border-brand-100 p-3">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-pastel-ice">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-brand-100 bg-white lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-50 w-64 border-r border-brand-100 bg-white">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-brand-100 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-brand-50 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Welcome, {user.firstName} {user.lastName}
              </p>
              <p className="text-xs text-slate-500">{user.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/dashboard/notifications"
              className="relative rounded-lg border border-brand-100 bg-pastel-ice p-2 text-slate-600 hover:text-brand-700"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-brand-600 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </Link>
            <Link
              to="/"
              className="hidden rounded-lg border border-brand-200 px-3 py-1.5 text-xs font-medium text-brand-700 hover:bg-brand-50 sm:inline-flex"
            >
              Public Site
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
