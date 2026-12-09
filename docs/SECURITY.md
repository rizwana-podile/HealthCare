# Security Architecture — CarePulse HMS

## 1. Authentication & Session Security
- Passwords hashed with `bcryptjs` (cost factor 12 on user registration).
- Short-lived JWT Access Tokens + rotating Refresh Tokens stored as SHA-256 hashes per `sessionId`.
- Logout and password changes revoke server-side sessions immediately.
- Strict rate limiting applied to `/api/auth/*` (`authLimiter`) and global `/api/*` (`apiLimiter`).

## 2. Authorization & Data Isolation
- Every protected API validates JWT + active session + role via `authenticate` and `authorize(...roles)`.
- Ownership enforcement (`ensurePatientAccess`): Patients can only read/update their own charts, appointments, prescriptions, lab orders, invoices, and private documents.
- Doctors can only manage their own consultations, schedules, and assigned patient care.

## 3. Input, Injection, & File Security
- Zod schema validation on request bodies, queries, and ObjectId format validation on route params.
- `sanitizeRequest` middleware strips MongoDB `$`-operators and `.`-keys (NoSQL injection defense) and cleans strings with `xss`.
- HTTP security headers via `helmet()`, strict `cors()` origins, and `10 MB` file size / MIME whitelist (`PDF, PNG, JPG, WEBP, TXT`) on uploads.
- Private documents are stored outside public web roots and streamed only via `GET /api/documents/:id/download` after RBAC verification.
- Sensitive fields (`passwordHash`, `sessions`, tokens) are excluded from default Mongoose queries and redacted in Pino logs.
- Payment status is never trusted from frontend responses alone; `verifyPaymentWithBackend` validates transaction references and HMAC signatures when configured.
