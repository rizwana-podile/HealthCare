import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ForgotPasswordPage, LoginPage, RegisterPage } from './pages/auth/AuthPages';
import { AccountSettingsPage } from './pages/dashboard/AccountSettingsPage';
import { AdminPage } from './pages/dashboard/AdminPage';
import { AdmissionsPage } from './pages/dashboard/AdmissionsPage';
import { AppointmentsPage } from './pages/dashboard/AppointmentsPage';
import { BillingPage } from './pages/dashboard/BillingPage';
import { DashboardOverviewPage } from './pages/dashboard/DashboardOverviewPage';
import { DepartmentsPage, DoctorsManagePage } from './pages/dashboard/DoctorsDepartmentsPage';
import { DocumentsPage } from './pages/dashboard/DocumentsPage';
import { LaboratoryPage } from './pages/dashboard/LaboratoryPage';
import { MedicalRecordsPage } from './pages/dashboard/MedicalRecordsPage';
import { NotificationsPage } from './pages/dashboard/NotificationsPage';
import { PatientSelfHealthPage, PatientsPage } from './pages/dashboard/PatientsPage';
import { PharmacyPage } from './pages/dashboard/PharmacyPage';
import { PrescriptionsPage } from './pages/dashboard/PrescriptionsPage';
import { ReportsPage } from './pages/dashboard/ReportsPage';
import { StaffManagePage } from './pages/dashboard/StaffManagePage';
import { BookAppointmentPage } from './pages/public/BookAppointmentPage';
import { ContactPage, PublicDepartmentsPage, PublicDoctorsPage } from './pages/public/DirectoryPages';
import { HomePage } from './pages/public/HomePage';
import {
  AboutPage,
  FaqPage,
  LegalPage,
  ServicesPage,
  SpecialtiesPage,
} from './pages/public/InfoPages';
import { ProtectedRoute } from './routes/ProtectedRoute';

export function AppRoutes() {
  return (
    <Routes>
      {/* Public Website */}
      <Route path="/" element={<HomePage />} />
      <Route path="/about" element={<AboutPage />} />
      <Route path="/services" element={<ServicesPage />} />
      <Route path="/specialties" element={<SpecialtiesPage />} />
      <Route path="/doctors" element={<PublicDoctorsPage />} />
      <Route path="/departments" element={<PublicDepartmentsPage />} />
      <Route path="/book-appointment" element={<BookAppointmentPage />} />
      <Route path="/contact" element={<ContactPage />} />
      <Route path="/faq" element={<FaqPage />} />
      <Route path="/privacy-policy" element={<LegalPage type="privacy" />} />
      <Route path="/terms" element={<LegalPage type="terms" />} />

      {/* Auth */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />

      {/* Protected Dashboards */}
      <Route path="/dashboard" element={<ProtectedRoute><DashboardOverviewPage /></ProtectedRoute>} />
      <Route path="/dashboard/appointments" element={<ProtectedRoute><AppointmentsPage /></ProtectedRoute>} />
      <Route path="/dashboard/telemedicine" element={<ProtectedRoute><AppointmentsPage telemedicineOnly /></ProtectedRoute>} />
      <Route
        path="/dashboard/patients"
        element={
          <ProtectedRoute
            allowedRoles={[
              'super_admin',
              'hospital_admin',
              'doctor',
              'nurse',
              'receptionist',
              'lab_tech',
              'pharmacist',
              'billing_staff',
            ]}
          >
            <PatientsPage />
          </ProtectedRoute>
        }
      />
      <Route path="/dashboard/my-health" element={<ProtectedRoute allowedRoles={['patient']}><PatientSelfHealthPage /></ProtectedRoute>} />
      <Route path="/dashboard/medical-records" element={<ProtectedRoute><MedicalRecordsPage /></ProtectedRoute>} />
      <Route path="/dashboard/prescriptions" element={<ProtectedRoute><PrescriptionsPage /></ProtectedRoute>} />
      <Route path="/dashboard/laboratory" element={<ProtectedRoute><LaboratoryPage /></ProtectedRoute>} />
      <Route
        path="/dashboard/pharmacy"
        element={
          <ProtectedRoute allowedRoles={['super_admin', 'hospital_admin', 'pharmacist', 'doctor']}>
            <PharmacyPage />
          </ProtectedRoute>
        }
      />
      <Route path="/dashboard/billing" element={<ProtectedRoute><BillingPage /></ProtectedRoute>} />
      <Route path="/dashboard/admissions" element={<ProtectedRoute><AdmissionsPage /></ProtectedRoute>} />
      <Route path="/dashboard/doctors" element={<ProtectedRoute><DoctorsManagePage /></ProtectedRoute>} />
      <Route path="/dashboard/departments" element={<ProtectedRoute><DepartmentsPage /></ProtectedRoute>} />
      <Route path="/dashboard/staff" element={<ProtectedRoute><StaffManagePage /></ProtectedRoute>} />
      <Route path="/dashboard/documents" element={<ProtectedRoute><DocumentsPage /></ProtectedRoute>} />
      <Route
        path="/dashboard/reports"
        element={
          <ProtectedRoute allowedRoles={['super_admin', 'hospital_admin', 'billing_staff', 'pharmacist', 'lab_tech']}>
            <ReportsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard/admin"
        element={
          <ProtectedRoute allowedRoles={['super_admin', 'hospital_admin']}>
            <AdminPage />
          </ProtectedRoute>
        }
      />
      <Route path="/dashboard/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
      <Route path="/dashboard/settings" element={<ProtectedRoute><AccountSettingsPage /></ProtectedRoute>} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
