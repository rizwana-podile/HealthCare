# Testing Guide — CarePulse HMS

## Test Suites
1. **Backend Integration & Security Tests (`server/src/tests/api.test.ts`)**
   - Uses **Vitest + Supertest + MongoDB Memory Server** (runs against real Mongoose queries and schemas).
   - Covers health check, auth lifecycle, RBAC & patient isolation, appointment conflict prevention, telemedicine links, consultation records, pharmacy stock validation & dispensing, lab workflows, backend payment verification, atomic bed allocation, private document access control, and live analytics exports.
2. **Frontend Unit & Component Tests (`client/src/tests/App.test.tsx`)**
   - Uses **Vitest + React Testing Library + jsdom**.
   - Covers public rendering, Zod form validation, patient registration navigation, and protected route redirects.
3. **End-to-End Browser Tests (`e2e/healthcare.spec.ts`)**
   - Uses **Playwright** against the live Vite frontend and Express + MongoDB Memory Server backend.

## Commands (Windows PowerShell)
```powershell
$env:PATH = "C:\Program Files\nodejs;" + $env:PATH
npm run test:server
npm run test:client
npm run test:e2e
```
