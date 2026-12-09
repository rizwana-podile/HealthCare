# Database Schema — CarePulse HMS (MongoDB / Mongoose)

All 28 schemas enable `timestamps: true` and are defined under `server/src/models/`:

1. **Users** — Core authentication, 9 roles, hashed passwords, active refresh sessions, login history, reset tokens, notification preferences.
2. **Patients** — Patient code, demographics, blood group, address, emergency contact, insurance info (`userId` unique ref).
3. **Doctors** — Doctor code, `departmentId`, specialization, qualifications, license number, consultation fee, availability slot windows.
4. **Staff** — Staff code, `staffType`, `departmentId`, shift, duty roster, embedded patient care tasks.
5. **Departments** — Unique name & code, head doctor ref, location, operating hours, soft deactivation (`isActive`).
6. **Appointments** — Unique `appointmentNumber`, patient/doctor/department refs, date, start/end time, 7 statuses, telemedicine room metadata.
7. **MedicalRecords** — Clinical visit records, vitals, diagnosis, ICD code, treatment plan, follow-up date.
8. **MedicalHistory** — Allergies, chronic conditions, past surgeries, family history, immunizations.
9. **Prescriptions** — Rx number, patient/doctor/appointment refs, diagnosis, dispensing status.
10. **PrescriptionItems** — Normalized medication line items (`dosage`, `frequency`, `durationDays`, `quantityPrescribed`, `quantityDispensed`).
11. **LaboratoryTests** — Test catalog (`testCode`, `category`, `sampleType`, `normalRange`, `unit`, `price`).
12. **LaboratoryOrders** — Patient/doctor/test refs, priority, sample collection metadata, status.
13. **LaboratoryResults** — Verified test results, abnormal flag, findings, synthetic-data disclaimer.
14. **Medicines** — Medicine catalog (`medicineCode`, `genericName`, `reorderLevel`, `unitPrice`).
15. **Inventory** — Batch-tracked stock (`medicineId`, `batchNumber` unique pair, `expiryDate`, `quantityAvailable`, `status`).
16. **Suppliers** — Pharmaceutical suppliers.
17. **Invoices** — Itemized hospital charges, authorized discounts, configurable tax, paid/balance amounts, status.
18. **Payments** — Payment transactions, method (`Cash | UPI | Card | Online`), backend `verificationStatus`, refund tracking.
19. **Wards** — Hospital wards (`General | ICU | Pediatric | Maternity | Surgical | Emergency`).
20. **Rooms** — Rooms per ward (`roomType`, `dailyRate`).
21. **Beds** — Individual beds (`status: Available | Occupied | Maintenance | Reserved`, `currentAdmissionId`).
22. **Admissions** — Inpatient admissions, ward/room/bed allocation, transfer history, discharge summary.
23. **Notifications** — In-app & email notification records with read state.
24. **Documents** — Private uploaded document metadata (`safeFileName`, `storagePath`, `ownerPatientId`).
25. **AuditLogs** — Immutable security and operational audit trail.
26. **Attendance** — Unique `(staffId, date)` attendance log.
27. **LeaveRequests** — Staff leave requests and admin approval workflow.
28. **HospitalSettings** — Singleton hospital configuration (`taxRatePercent`, `appointmentSlotMinutes`, contact info).
