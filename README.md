# Coaching Centre Website & Portal (Phases 1, 2 & 3)

Tri-lingual (`en` / `hi` / `bn`) prospectus website, Student/Parent/Teacher portal, Razorpay fee collection, online tests, Bunny Stream paid video embeds, live classes (Zoom / Google Meet), moderated doubt forum, and installable PWA built with Next.js 16 (App Router, strict TypeScript), Tailwind CSS v4, `next-intl`, Supabase (PostgreSQL + Auth + Storage + RLS), Zod, Razorpay, `pdf-lib`, Resend, Meta WhatsApp Cloud API, Vitest, and Playwright.

## 1. Local Setup

1. Copy `.env.example` to `.env.local` and fill in your credentials (never commit `.env.local`).
2. Create a **Supabase** project in **ap-south-1 (Mumbai)** for development (and a separate one for production).
3. Apply SQL migrations in order:
   - `supabase/migrations/0001_enums_and_core.sql`
   - `supabase/migrations/0002_catalog_and_admissions.sql`
   - `supabase/migrations/0003_portal_academic_and_payments.sql`
   - `supabase/migrations/0004_rls_and_views.sql`
   - `supabase/migrations/0005_phase3_live_doubts.sql`
4. Optional (testing only — bracketed `[TBD]` placeholders, zero fake results/testimonials): run `supabase/seed.testing.sql`.
5. Create your first admin user in Supabase Auth → Users, then run:
   ```sql
   INSERT INTO profiles (id, role, full_name, is_active, approved_at)
   VALUES ('<AUTH_USER_UUID>', 'admin', '<Your Name>', true, now());
   ```
6. Install & run:
   ```bash
   npm install
   npm run dev
   ```

## 2. Verification Commands

```bash
npm run typecheck
npm run lint
npm run test
npm run build
npx playwright install chromium
npm run test:e2e
```

## 3. Google Business Profile Setup Checklist

- Use the **exact same** Centre Name, Street Address, PIN code, Phone, and Opening Hours entered in **Admin → Settings**.
- Verify physical location via video/postcard.
- Select primary category (e.g., *Coaching Center* / *Educational Consultant*) and secondary categories accurately.
- Upload genuine classroom, board, and exterior photos (never student faces without recorded parental consent).
- Add the website URL (`https://yourdomain.in/en`) and link to `/en/enquire` for demo bookings.
- Reply promptly to parent questions and reviews without revealing student private information.

## 4. Simple Staff Guide

1. **Enquiries:** Open **Admin → Enquiries**. Review new requests, call or WhatsApp opted-in parents, add notes, and move status through `new` → `contacted` → `demo booked` → `admitted` → `closed`.
2. **Courses, Batches & Fees:** Keep all three languages (`en`, `hi`, `bn`) updated whenever possible; missing Hindi/Bengali falls back cleanly to English.
3. **Notices:** Pin urgent notices to keep them at the top of the public notice board.
4. **Student Privacy & Consent:** Never upload a student name, photo, rank, or quote unless a verifiable parental consent record exists. If a parent withdraws consent, click **Withdraw immediately** in **Admin → Consents & DPDP** — the student disappears from public pages at once.

## 5. Estimated Monthly Costs (India, Small/Mid Coaching Centre)

| Service | Starting Tier | Approx. Monthly Cost (INR) |
|---|---|---|
| Vercel Hosting | Hobby (dev) / Pro (prod recommended for commercial) | ₹0 – ₹1,700/mo |
| Supabase (DB + Auth + Storage) | Free (dev) / Pro (prod with daily backups) | ₹0 – ₹2,100/mo |
| Domain (`.in`) + Cloudflare Turnstile | Annual domain + free Turnstile | ₹70 – ₹100/mo |
| Resend Email | Free (3,000 emails/mo) | ₹0 |
| Meta WhatsApp Business Cloud API | Pay per delivered utility template (~₹0.115 + GST each) | ₹50 – ₹500/mo |
| Bunny Stream (Phase 2 paid videos) | Pay-as-you-go storage + bandwidth | ₹85 – ₹500/mo |
| Razorpay (Phase 2 payments) | Per transaction fee (~2% + GST; UPI often promo/varies) | Usage-based |
