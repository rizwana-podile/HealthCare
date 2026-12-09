export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'CarePulse Healthcare Management System API',
    version: '1.0.0',
    description:
      'REST API for full-stack Hospital & Healthcare Management across 9 RBAC roles (Super Admin, Hospital Admin, Doctor, Nurse, Receptionist, Patient, Lab Technician, Pharmacist, Billing Staff).',
  },
  servers: [
    {
      url: '/api',
      description: 'Primary API server',
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/health': { get: { summary: 'Health check', tags: ['System'], responses: { '200': { description: 'OK' } } } },
    '/auth/register': { post: { summary: 'Register patient account', tags: ['Auth'], responses: { '201': { description: 'Registered' } } } },
    '/auth/login': { post: { summary: 'Login with email & password', tags: ['Auth'], responses: { '200': { description: 'Authenticated' } } } },
    '/auth/refresh': { post: { summary: 'Rotate refresh token', tags: ['Auth'], responses: { '200': { description: 'Refreshed' } } } },
    '/auth/logout': { post: { summary: 'Revoke active session', tags: ['Auth'], responses: { '200': { description: 'Logged out' } } } },
    '/auth/me': { get: { summary: 'Get authenticated profile', tags: ['Auth'], responses: { '200': { description: 'Profile' } } } },
    '/users': { get: { summary: 'List users (Admin)', tags: ['Users'], responses: { '200': { description: 'Users list' } } } },
    '/departments': { get: { summary: 'List departments', tags: ['Departments'], responses: { '200': { description: 'Departments list' } } } },
    '/doctors': { get: { summary: 'List doctors', tags: ['Doctors'], responses: { '200': { description: 'Doctors list' } } } },
    '/patients': { get: { summary: 'List patients', tags: ['Patients'], responses: { '200': { description: 'Patients list' } } } },
    '/staff': { get: { summary: 'List staff', tags: ['Staff'], responses: { '200': { description: 'Staff list' } } } },
    '/appointments': { get: { summary: 'List appointments', tags: ['Appointments'], responses: { '200': { description: 'Appointments list' } } } },
    '/medical-records': { get: { summary: 'List medical records', tags: ['Clinical'], responses: { '200': { description: 'Records' } } } },
    '/prescriptions': { get: { summary: 'List prescriptions', tags: ['Prescriptions'], responses: { '200': { description: 'Prescriptions' } } } },
    '/laboratory/tests': { get: { summary: 'List lab test catalog', tags: ['Laboratory'], responses: { '200': { description: 'Tests' } } } },
    '/laboratory/orders': { get: { summary: 'List lab orders', tags: ['Laboratory'], responses: { '200': { description: 'Orders' } } } },
    '/pharmacy/medicines': { get: { summary: 'List medicines', tags: ['Pharmacy'], responses: { '200': { description: 'Medicines' } } } },
    '/inventory': { get: { summary: 'List inventory batches & alerts', tags: ['Inventory'], responses: { '200': { description: 'Inventory' } } } },
    '/billing/invoices': { get: { summary: 'List invoices', tags: ['Billing'], responses: { '200': { description: 'Invoices' } } } },
    '/payments': { get: { summary: 'List payments', tags: ['Payments'], responses: { '200': { description: 'Payments' } } } },
    '/admissions': { get: { summary: 'List inpatient admissions', tags: ['Admissions'], responses: { '200': { description: 'Admissions' } } } },
    '/beds': { get: { summary: 'List wards, rooms, and beds', tags: ['Beds'], responses: { '200': { description: 'Beds' } } } },
    '/notifications': { get: { summary: 'List user notifications', tags: ['Notifications'], responses: { '200': { description: 'Notifications' } } } },
    '/reports/overview': { get: { summary: 'Live analytics & reports overview', tags: ['Reports'], responses: { '200': { description: 'Analytics' } } } },
    '/documents': { get: { summary: 'List authorized documents', tags: ['Documents'], responses: { '200': { description: 'Documents' } } } },
    '/audit-logs': { get: { summary: 'List security audit logs (Admin)', tags: ['Audit'], responses: { '200': { description: 'Audit logs' } } } },
  },
};
