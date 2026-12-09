# System Architecture — CarePulse Healthcare Management System

## 1. High-Level Architecture
CarePulse uses a decoupled **client-server REST architecture**:
- **Presentation Tier (`client/`):** React 19 + TypeScript SPA compiled by Vite and styled with Tailwind CSS (`#f6faff` pastel-ice light theme).
- **API & Domain Tier (`server/`):** Express.js + TypeScript REST API structured into `routes -> validators -> middleware -> controllers/services -> models`.
- **Persistence Tier (MongoDB):** 28 normalized Mongoose collections with foreign-key references, unique constraints, and compound indexes.
- **Integration Tier (`server/src/integrations/`):** Pluggable adapters for SMTP email, telemedicine video rooms, and backend payment verification.

## 2. Request Lifecycle
1. **Security & Parsing:** `helmet()`, strict `cors()`, `express.json({ limit: '2mb' })`, `cookie-parser`, `express-rate-limit`.
2. **Sanitization:** `sanitizeRequest` strips `$`-prefixed MongoDB operator keys and applies `xss` cleaning.
3. **Authentication & RBAC:** `authenticate` verifies JWT signature + active MongoDB session ID; `authorize(...roles)` enforces role permissions; ownership helpers restrict patient/doctor scope.
4. **Validation:** Zod schemas reject malformed bodies/params with structured `400 VALIDATION_ERROR` responses.
5. **Audit Logging:** Security-sensitive operations persist immutable records in `AuditLogs`.
6. **Error Handling:** Centralized `errorHandler` formats `AppError`, Mongoose, Zod, and Multer errors safely without leaking stack traces in production.
