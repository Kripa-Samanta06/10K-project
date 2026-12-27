import { expect, test } from '@playwright/test';

test.describe('Phase 1 mobile journeys (390x844)', () => {
  test('home page renders cleanly with no horizontal overflow and switches EN -> HI -> BN', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.goto('/en');
    await expect(page.locator('h1')).toBeVisible();

    const overflowEn = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(overflowEn).toBe(false);

    // Switch to Hindi
    await page.getByRole('button', { name: 'Hindi' }).click();
    await expect(page).toHaveURL(/\/hi$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi');

    // Switch to Bengali
    await page.getByRole('button', { name: 'Bengali' }).click();
    await expect(page).toHaveURL(/\/bn$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'bn');

    const overflowBn = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(overflowBn).toBe(false);

    expect(consoleErrors).toEqual([]);
  });

  test('public routes load without server errors and legal/noindex headers behave properly', async ({ page, request }) => {
    for (const path of [
      '/en/courses',
      '/en/batches',
      '/en/fees',
      '/en/faculty',
      '/en/results',
      '/en/notices',
      '/en/contact',
      '/en/enquire',
      '/en/legal/privacy',
      '/en/legal/terms',
      '/en/legal/refund-policy',
      '/en/legal/data-request'
    ]) {
      const res = await page.goto(path);
      expect(res?.status(), `Route ${path}`).toBe(200);
      await expect(page.locator('h1')).toBeVisible();
    }

    const adminRes = await request.get('/en/admin');
    expect(adminRes.headers()['x-robots-tag']).toContain('noindex');

    const loginRes = await request.get('/en/login');
    expect(loginRes.headers()['x-robots-tag']).toContain('noindex');

    const robotsRes = await request.get('/robots.txt');
    const robotsTxt = await robotsRes.text();
    expect(robotsTxt).toContain('Disallow: /en/admin');
    expect(robotsTxt).toContain('Disallow: /en/portal');

    const sitemapRes = await request.get('/sitemap.xml');
    const sitemapXml = await sitemapRes.text();
    expect(sitemapXml).toContain('/en/courses');
    expect(sitemapXml).not.toContain('/admin');
  });

  test('enquiry API validates bad input and fails honestly when DB keys are missing', async ({ request }) => {
    const badRes = await request.post('/api/enquiries', {
      data: { student_name: 'A' }
    });
    expect(badRes.status()).toBe(400);

    const validShapeRes = await request.post('/api/enquiries', {
      data: {
        request_type: 'demo_class',
        student_name: 'Test Student',
        parent_name: 'Test Parent',
        phone: '9876543210',
        student_class: 'Class 10',
        callback_consent: true,
        whatsapp_opt_in: false,
        preferred_locale: 'en',
        website: ''
      }
    });
    // Either 503 (DB/Turnstile not configured yet) or 201 (live Supabase configured)
    expect([201, 503]).toContain(validShapeRes.status());
  });

  test('Phase 2 & 3 portal routes, PWA manifest, service worker, and protected APIs behave safely', async ({ page, request }) => {
    for (const path of [
      '/en/portal/parent',
      '/en/portal/parent/attendance',
      '/en/portal/parent/fees',
      '/en/portal/parent/progress',
      '/en/portal/parent/consents',
      '/en/portal/student',
      '/en/portal/student/materials',
      '/en/portal/student/lectures',
      '/en/portal/student/tests',
      '/en/portal/student/progress',
      '/en/portal/teacher',
      '/en/portal/live',
      '/en/portal/doubts',
      '/en/admin/users',
      '/en/admin/reports',
      '/en/admin/doubts'
    ]) {
      const res = await page.goto(path);
      expect(res?.status(), `Route ${path}`).toBe(200);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      expect(overflow, `No horizontal overflow on ${path}`).toBe(false);
    }

    const portalRes = await request.get('/en/portal/parent');
    expect(portalRes.headers()['x-robots-tag']).toContain('noindex');

    const manifestRes = await request.get('/manifest.webmanifest');
    expect(manifestRes.status()).toBe(200);
    const manifestJson = (await manifestRes.json()) as { display?: string; theme_color?: string };
    expect(manifestJson.display).toBe('standalone');
    expect(manifestJson.theme_color).toBe('#114b36');

    const swRes = await request.get('/sw.js');
    expect(swRes.status()).toBe(200);
    const offlineRes = await request.get('/offline.html');
    expect(offlineRes.status()).toBe(200);

    // Protected Phase 2 APIs must reject unauthenticated/unconfigured callers (never leak data!)
    for (const apiPath of [
      '/api/files/signed-url?materialId=00000000-0000-0000-0000-000000000001',
      '/api/receipts/00000000-0000-0000-0000-000000000001/pdf',
      '/api/admin/reports/fees'
    ]) {
      const r = await request.get(apiPath);
      expect([401, 403, 503]).toContain(r.status());
    }

    const orderRes = await request.post('/api/payments/razorpay/order', {
      data: { student_id: '00000000-0000-0000-0000-000000000001', installment_ids: ['00000000-0000-0000-0000-000000000002'] }
    });
    expect([401, 403, 503]).toContain(orderRes.status());

    const whRes = await request.post('/api/webhooks/razorpay', { data: { event: 'payment.captured' } });
    expect([400, 503]).toContain(whRes.status());
  });

  test('login page offers 4 role dashboards and each dashboard shows strictly its own navigation', async ({ page }) => {
    await page.goto('/en/login');
    await expect(page.getByRole('button', { name: 'Parent', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Student', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Teacher', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Admin', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Student', exact: true }).click();
    await expect(page.getByRole('link', { name: /Open Student Dashboard/i })).toBeVisible();
    await page.getByRole('button', { name: 'Teacher', exact: true }).click();
    await expect(page.getByRole('link', { name: /Open Teacher Dashboard/i })).toBeVisible();
    await page.getByRole('button', { name: 'Admin', exact: true }).click();
    await expect(page.getByRole('link', { name: /Open Admin Dashboard/i })).toBeVisible();

    // Parent dashboard shows ONLY Parent nav items
    await page.goto('/en/portal/parent');
    const parentNav = await page.locator('nav[aria-label="Parent Portal navigation"]').innerText();
    expect(parentNav).toContain('Attendance');
    expect(parentNav).toContain('Consents');
    expect(parentNav).not.toContain('Online tests');
    expect(parentNav).not.toContain('My Batches');
    expect(parentNav).not.toContain('Admin');

    // Student dashboard shows ONLY Student nav items
    await page.goto('/en/portal/student');
    const studentNav = await page.locator('nav[aria-label="Student Portal navigation"]').innerText();
    expect(studentNav).toContain('Timetable');
    expect(studentNav).toContain('Online tests');
    expect(studentNav).not.toContain('Consents');
    expect(studentNav).not.toContain('My Batches');
    expect(studentNav).not.toContain('Admin');

    // Student timetable route works with no overflow
    await page.goto('/en/portal/student/timetable');
    await expect(page.locator('h1')).toContainText(/timetable/i);

    // Teacher dashboard shows ONLY Teacher nav items
    await page.goto('/en/portal/teacher');
    const teacherNav = await page.locator('nav[aria-label="Teacher Portal navigation"]').innerText();
    expect(teacherNav).toContain('My Batches');
    expect(teacherNav).toContain('Live classes');
    expect(teacherNav).not.toContain('Consents');
    expect(teacherNav).not.toContain('Online tests');
    expect(teacherNav).not.toContain('Admin');

    // Admin dashboard shows ONLY Admin nav items
    await page.goto('/en/admin');
    const adminNav = await page.locator('nav[aria-label="Admin sections"]').innerText();
    expect(adminNav).toContain('Enquiries');
    expect(adminNav).toContain('Users & Enrollments');
    expect(adminNav).not.toContain('Online tests');
    expect(adminNav).not.toContain('My Batches');
  });

  test('Sign In / Sign Up tabs work, /en/signup is noindex, and /api/auth/signup fails honestly without DB', async ({ page, request }) => {
    await page.goto('/en/login');
    await page.getByRole('tab', { name: 'Sign Up' }).click();
    await expect(page.getByRole('button', { name: /Request account → Parent/i })).toBeVisible();
    await page.getByRole('button', { name: 'Student', exact: true }).click();
    await expect(page.getByRole('button', { name: /Request account → Student/i })).toBeVisible();

    const signupPage = await request.get('/en/signup');
    expect(signupPage.status()).toBe(200);
    expect(signupPage.headers()['x-robots-tag']).toContain('noindex');

    const badSignup = await request.post('/api/auth/signup', { data: { role: 'parent' } });
    expect(badSignup.status()).toBe(400);

    const validShapeSignup = await request.post('/api/auth/signup', {
      data: {
        role: 'parent',
        full_name: 'Test Parent',
        phone: '9876543210',
        email: 'parent@example.com',
        password: 'Password123',
        confirm_password: 'Password123',
        preferred_locale: 'en',
        terms_accepted: true
      }
    });
    expect([201, 503]).toContain(validShapeSignup.status());
  });
});
