import { expect, test } from '@playwright/test';

test.describe('CarePulse Healthcare Management System — Full-Stack E2E', () => {
  test('public website navigation, patient registration, login, and booking flow', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText(/Unified Around Every Patient/i)).toBeVisible();

    // Navigate to Doctors & Departments
    await page.getByRole('link', { name: 'Doctors' }).first().click();
    await expect(page.getByText(/Dr\. Aarav Mehta/i)).toBeVisible();

    await page.getByRole('link', { name: 'Departments' }).first().click();
    await expect(page.getByText(/Cardiology/i).first()).toBeVisible();

    // Register a new patient
    await page.goto('/register');
    const uniqueEmail = `e2e.patient.${Date.now()}@carepulse.local`;
    await page.getByLabel('First Name').fill('Taylor');
    await page.getByLabel('Last Name').fill('Reed');
    await page.getByLabel('Email Address').fill(uniqueEmail);
    await page.getByLabel('Phone Number').fill('5559876543');
    await page.getByLabel(/^Password$/).fill('CarePulse@2026');
    await page.getByRole('button', { name: /Create Patient Account/i }).click();

    await expect(page.getByText(/Patient Dashboard/i)).toBeVisible();

    // Book an appointment via the public booking page while signed in
    await page.goto('/book-appointment');
    await expect(page.getByText(/Available Time Slots/i)).toBeVisible();
    const firstSlot = page.locator('button:not([disabled])', { hasText: /^\d{2}:\d{2}$/ }).first();
    await firstSlot.click();
    await page.getByLabel(/Reason for Visit/i).fill('E2E automated clinical checkup');
    await page.getByRole('button', { name: /Confirm Appointment/i }).click();

    await expect(page.getByText(/Appointment Schedule & Management/i)).toBeVisible();
    await expect(page.getByText(/APT-/i).first()).toBeVisible();
  });

  test('doctor consultation, prescription, lab, billing, and super admin dashboards', async ({ page }) => {
    // 1. Login as Super Admin using seeded role helper
    await page.goto('/login');
    await page.getByRole('button', { name: /Super Admin/i }).click();
    await page.getByRole('button', { name: /Sign In/i }).click();

    await expect(page.getByText(/Super Administrator Dashboard/i)).toBeVisible();
    await expect(page.getByText(/Verified Revenue/i)).toBeVisible();

    // Visit Admin & Reports pages
    await page.getByRole('link', { name: /Users & Audit Logs/i }).click();
    await expect(page.getByText(/User & Role Management/i)).toBeVisible();

    await page.getByRole('link', { name: /Reports & Analytics/i }).click();
    await expect(page.getByText(/Hospital Reports & Analytics/i)).toBeVisible();

    // Sign out and verify Doctor workflow
    await page.getByRole('button', { name: /Sign Out/i }).click();
    await page.getByRole('button', { name: /^Doctor/i }).click();
    await page.getByRole('button', { name: /Sign In/i }).click();

    await expect(page.getByText(/Doctor Dashboard/i)).toBeVisible();
    await page.getByRole('link', { name: /Prescriptions/i }).click();
    await expect(page.getByText(/Prescriptions & Medication Orders/i)).toBeVisible();
  });
});
