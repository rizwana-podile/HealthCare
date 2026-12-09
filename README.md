# CarePulse Medical Center — Healthcare Management System

A full-stack, enterprise-grade **MERN + TypeScript** Healthcare Management System connecting patients, clinicians, diagnostic laboratories, pharmacy operations, billing, inpatient wards, and hospital administration in one centralized platform.

---

## 1. Main Features
- **Public Healthcare Portal:** Home, About, Services, Specialties, Doctors directory, Departments directory, Real-time Appointment Booking, Contact, FAQ, Privacy Policy, Terms & Conditions.
- **9 Role-Based Dashboards & Access Control:** Super Administrator, Hospital Administrator, Doctor, Nurse, Receptionist, Patient, Laboratory Technician, Pharmacist, Billing Staff.
- **Patient & Doctor Management:** Patient registration, medical history, allergies, emergency contacts, doctor profiles, specializations, consultation fees, and weekly slot schedules.
- **Appointment & Telemedicine Scheduling:** Conflict & overlap prevention, 7 lifecycle statuses (`Pending`, `Confirmed`, `Checked In`, `In Consultation`, `Completed`, `Cancelled`, `No Show`), rescheduling, cancellation, and configurable video room links.
- **Clinical & Diagnostic Workflows:** Consultation records with vitals, multi-item prescriptions (+ PDF download), laboratory test catalog, orders, sample tracking, result entry, and PDF lab reports.
- **Pharmacy & Inventory:** Medicine catalog, supplier records, batch & expiry tracking, low-stock alerts, and FEFO stock-validated prescription dispensing.
- **Billing & Backend-Verified Payments:** Itemized invoices, configurable tax & authorized discounts, partial payments, refunds, backend transaction verification, and PDF invoices.
- **Inpatient & Bed Management:** Wards, rooms, beds, atomic conflict-free bed allocation, bed transfers, discharge workflows, and discharge summary PDFs.
- **Notifications, Documents, & Live Analytics:** In-app & configurable SMTP email notifications, private RBAC-protected document uploads/downloads, live MongoDB analytics with Recharts, CSV/PDF exports, and immutable security audit logs.

---

## 2. Technology Stack
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, React Router, Axios, React Hook Form, Zod, Recharts, Lucide React
- **Backend:** Node.js, Express.js, TypeScript, Mongoose, JWT (Access + Rotating Refresh Tokens), bcryptjs, Zod, Multer 2.x, PDFKit, Pino, Swagger/OpenAPI
- **Database:** MongoDB 7 (Docker Compose or MongoDB Atlas)
- **Testing:** Vitest, Supertest, MongoDB Memory Server, React Testing Library, Playwright
- **DevOps:** Docker, Docker Compose, Nginx, GitHub Actions CI

---

## 3. Architecture & Project Structure
```text
HealthCareNew/
  client/                 # React + TypeScript + Vite + Tailwind frontend
  server/                 # Express + TypeScript + Mongoose REST API
  e2e/                    # Playwright end-to-end test suite
  docs/                   # Architecture, Schema, API, Security, Testing, Deployment guides
  docker/                 # Nginx reverse proxy configuration
  .github/workflows/      # Automated CI pipeline
  docker-compose.yml      # MongoDB + Server + Client containers
  .env.example            # Environment variable template (no real secrets)
```
See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for full details.

---

## 4. Prerequisites
- **Node.js:** v20+ (verified on v26.8.1) & **npm** v10+ (verified on v11.19.0)
- **MongoDB:** Docker Desktop (`mongo:7.0`) OR MongoDB Server OR MongoDB Atlas URI
- **Git:** 2.40+

---

## 5. Installation & Environment Setup (Windows PowerShell)
```powershell
# 1. Prepend Node.js if system32 shims exist on PATH
$env:PATH = "C:\Program Files\nodejs;" + $env:PATH

# 2. Install root, server, and client dependencies
npm install
npm install --prefix server
npm install --prefix client

# 3. Create environment files from template
Copy-Item .env.example .env
Copy-Item .env.example server\.env
```
Update `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` in `.env` and `server/.env` with strong random strings.

---

## 6. Database Setup & Seed Data
### Option A: Docker Compose MongoDB (Recommended Locally)
Ensure **Docker Desktop** is running, then start MongoDB:
```powershell
docker compose up -d mongo
```
### Option B: MongoDB Atlas
Set `MONGODB_URI` in `server/.env` to your MongoDB Atlas connection string.

### Run Synthetic Seed Data
```powershell
npm run seed
# Or reset & re-seed:
npm run seed --prefix server -- --reset
```

---

## 7. Seeded Role Accounts (Development Only)
All seeded accounts use password **`CarePulse@2026`**:
- Super Administrator: `superadmin@carepulse.local`
- Hospital Administrator: `admin@carepulse.local`
- Doctor: `doctor@carepulse.local`
- Nurse: `nurse@carepulse.local`
- Receptionist: `receptionist@carepulse.local`
- Patient: `patient@carepulse.local`
- Laboratory Technician: `labtech@carepulse.local`
- Pharmacist: `pharmacist@carepulse.local`
- Billing Staff: `billing@carepulse.local`

---

## 8. Running the Application
```powershell
# Start both backend (port 5000) and frontend (port 5173)
npm run dev

# Or start individually:
npm run dev:server
npm run dev:client
```
- Frontend: `http://localhost:5173`
- Backend Health Check: `http://localhost:5000/api/health`
- Swagger API Docs: `http://localhost:5000/api/docs`

---

## 9. Testing, Linting, & Production Builds
```powershell
npm run typecheck
npm run lint
npm run build
npm run test
npm run test:e2e
```
See [docs/TESTING.md](docs/TESTING.md) for details.

---

## 10. Documentation Index
- [Architecture](docs/ARCHITECTURE.md)
- [Database Schema](docs/DATABASE_SCHEMA.md)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Security Architecture](docs/SECURITY.md)
- [Testing Guide](docs/TESTING.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [Development Guide](docs/DEVELOPMENT_GUIDE.md)

---

## 11. Known Limitations
- **External Email (SMTP):** Without `SMTP_HOST` configured, emails use Nodemailer's local JSON dev transport and are logged locally rather than sent over SMTP.
- **Telemedicine Video:** Uses configurable Jitsi room URLs by default unless external video provider credentials (`TELEMEDICINE_API_KEY`) are supplied.
- **Payment Gateway:** Operates in sandbox verification mode (`PAYMENT_GATEWAY_PROVIDER=sandbox`) and does not process real financial charges.
- **Sample Data Disclaimer:** Seeded clinical records and laboratory values are synthetic demonstration data only; do not use for clinical diagnosis or claim regulatory compliance without an independent audit.
