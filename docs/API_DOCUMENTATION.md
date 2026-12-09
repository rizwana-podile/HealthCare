# API Documentation — CarePulse HMS

Interactive OpenAPI / Swagger UI is served at `GET /api/docs` (raw JSON at `GET /api/openapi.json`).

## Authentication & Users
- `POST /api/auth/register` — Register patient account
- `POST /api/auth/login` — Sign in and receive JWT access + refresh tokens
- `POST /api/auth/refresh` — Rotate refresh token
- `POST /api/auth/logout` — Revoke active session
- `GET /api/auth/me` / `PATCH /api/auth/me` — Profile read/update
- `POST /api/auth/change-password` / `forgot-password` / `reset-password`
- `GET /api/auth/sessions` / `DELETE /api/auth/sessions/:sessionId`
- `GET / POST / PATCH /api/users` — Admin user & role management

## Clinical, Scheduling & Operations
- `GET / POST / PATCH / DELETE /api/departments`
- `GET / PATCH /api/doctors` & `GET /api/doctors/me/patients`
- `GET / POST / PATCH /api/patients` & `PUT /api/patients/:id/medical-history`
- `GET / PATCH /api/staff`, `POST / PATCH /api/staff/:id/care-tasks`, `/api/staff/attendance/*`, `/api/staff/leaves/*`
- `GET /api/appointments/available-slots`, `GET / POST /api/appointments`, `PATCH /api/appointments/:id/reschedule`, `PATCH /api/appointments/:id/status`
- `GET / POST /api/medical-records`
- `GET / POST /api/prescriptions`, `GET /api/prescriptions/:id/pdf`
- `GET / POST /api/laboratory/tests`, `GET / POST /api/laboratory/orders`, `PATCH /api/laboratory/orders/:id/status`, `POST /api/laboratory/results`, `GET /api/laboratory/orders/:id/pdf`
- `GET / POST /api/pharmacy/medicines`, `GET / POST /api/pharmacy/suppliers`, `GET / POST /api/pharmacy/inventory`, `POST /api/pharmacy/dispense/:prescriptionId`
- `GET / POST /api/billing/invoices`, `GET /api/billing/invoices/:id/pdf`, `GET / POST /api/billing/payments`, `POST /api/billing/payments/:id/refund`
- `GET / POST /api/admissions`, `GET /api/admissions/beds`, `POST /api/admissions/:id/transfer`, `POST /api/admissions/:id/discharge`, `GET /api/admissions/:id/discharge-pdf`
- `GET / PATCH /api/notifications`
- `GET /api/reports/overview`, `GET /api/reports/export/csv`, `GET /api/reports/export/pdf`
- `GET /api/documents`, `POST /api/documents/upload`, `GET /api/documents/:id/download`, `DELETE /api/documents/:id`
- `GET / PUT /api/settings`, `GET /api/audit-logs`, `POST /api/contact`, `GET /api/health`
