import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildBunnySignedEmbedUrl } from '@/lib/bunny';
import { canAccessStudentResource } from '@/lib/portal-auth';
import {
  computeCheckoutSignature,
  computeWebhookSignature,
  getIndianFinancialYear,
  verifyRazorpayCheckoutSignature,
  verifyRazorpayWebhookSignature
} from '@/lib/razorpay';
import { generateReceiptPdfBytes } from '@/lib/receipt-pdf';
import { gradeTestAttempt } from '@/lib/test-scoring';

describe('Razorpay HMAC & Financial Year', () => {
  it('verifies valid checkout signatures and rejects tampered signatures', () => {
    const sig = computeCheckoutSignature('order_123', 'pay_456', 'secret_abc');
    expect(
      verifyRazorpayCheckoutSignature({
        orderId: 'order_123',
        paymentId: 'pay_456',
        signature: sig,
        keySecret: 'secret_abc'
      })
    ).toBe(true);

    expect(
      verifyRazorpayCheckoutSignature({
        orderId: 'order_123',
        paymentId: 'pay_999',
        signature: sig,
        keySecret: 'secret_abc'
      })
    ).toBe(false);
  });

  it('verifies raw webhook body HMAC signatures and detects whitespace tampering', () => {
    const raw = '{"event":"payment.captured","payload":{"payment":{"entity":{"id":"pay_1"}}}}';
    const sig = computeWebhookSignature(raw, 'whsec_test');
    expect(verifyRazorpayWebhookSignature({ rawBody: raw, signature: sig, webhookSecret: 'whsec_test' })).toBe(true);
    expect(verifyRazorpayWebhookSignature({ rawBody: raw + ' ', signature: sig, webhookSecret: 'whsec_test' })).toBe(false);
  });

  it('computes Indian financial year accurately across March/April boundary', () => {
    expect(getIndianFinancialYear(new Date('2026-03-31T12:00:00Z'))).toBe('2025-26');
    expect(getIndianFinancialYear(new Date('2026-04-01T00:00:00Z'))).toBe('2026-27');
  });
});

describe('Bunny Stream expiring token auth', () => {
  it('generates deterministic SHA-256 embed URL with unix expiration', () => {
    const res = buildBunnySignedEmbedUrl({
      libraryId: '12345',
      securityKey: 'sec_key',
      videoId: 'vid-abc',
      ttlSeconds: 3600,
      nowEpochSeconds: 1700000000
    });
    expect(res.expiresAt).toBe(1700003600);
    expect(res.embedUrl).toContain('https://player.mediadelivery.net/embed/12345/vid-abc?token=');
    expect(res.embedUrl).toContain('&expires=1700003600');
    expect(res.token).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('Server-side online test scoring', () => {
  it('scores MCQ single, MCQ multi, numeric tolerance, and negative marking accurately', () => {
    const summary = gradeTestAttempt(
      [
        { id: 'q1', type: 'mcq_single', marks: 4, negative_marks: 1 },
        { id: 'q2', type: 'mcq_multi', marks: 4, negative_marks: 2 },
        { id: 'q3', type: 'numeric', marks: 3, negative_marks: 0 },
        { id: 'q4', type: 'mcq_single', marks: 4, negative_marks: 1 }
      ],
      [
        { question_id: 'q1', correct_option_ids: ['b'], numeric_value: null, numeric_tolerance: 0 },
        { question_id: 'q2', correct_option_ids: ['a', 'c'], numeric_value: null, numeric_tolerance: 0 },
        { question_id: 'q3', correct_option_ids: null, numeric_value: 9.8, numeric_tolerance: 0.1 },
        { question_id: 'q4', correct_option_ids: ['d'], numeric_value: null, numeric_tolerance: 0 }
      ],
      [
        { question_id: 'q1', selected_option_ids: ['b'], numeric_response: null }, // +4
        { question_id: 'q2', selected_option_ids: ['a'], numeric_response: null }, // wrong partial -> -2
        { question_id: 'q3', selected_option_ids: null, numeric_response: 9.85 } // within 0.1 -> +3
        // q4 unattempted -> 0
      ]
    );
    expect(summary.max_score).toBe(15);
    expect(summary.total_score).toBe(5);
    expect(summary.correct_count).toBe(2);
    expect(summary.incorrect_count).toBe(1);
    expect(summary.unattempted_count).toBe(1);
  });
});

describe('Cross-student & cross-parent isolation guards', () => {
  it('blocks one student or parent from accessing another student ID', () => {
    expect(
      canAccessStudentResource({
        role: 'student',
        userProfileId: 'u1',
        targetStudentId: 's2',
        linkedStudentIds: [],
        selfStudentId: 's1'
      })
    ).toBe(false);

    expect(
      canAccessStudentResource({
        role: 'parent',
        userProfileId: 'p1',
        targetStudentId: 's_other',
        linkedStudentIds: ['s1', 's2'],
        selfStudentId: null
      })
    ).toBe(false);

    expect(
      canAccessStudentResource({
        role: 'parent',
        userProfileId: 'p1',
        targetStudentId: 's2',
        linkedStudentIds: ['s1', 's2'],
        selfStudentId: null
      })
    ).toBe(true);

    expect(
      canAccessStudentResource({
        role: 'teacher',
        userProfileId: 't1',
        targetStudentId: 's1',
        linkedStudentIds: [],
        selfStudentId: null
      })
    ).toBe(false);
  });
});

describe('PDF receipt generation', () => {
  it('generates a valid binary PDF document', async () => {
    const bytes = await generateReceiptPdfBytes({
      receipt_number: 'REC-2026-27-00001',
      issued_at: '2026-12-27T10:00:00Z',
      centre_name: '[Coaching Centre Name]',
      centre_address: '[City, State]',
      centre_phone: '+910000000000',
      student_name: 'Student A',
      admission_no: 'ADM-001',
      payment_method: 'razorpay_upi',
      provider_payment_id: 'pay_test123',
      amount_paise: 250000,
      items: [{ label: 'Instalment 1', amount_paise: 250000 }]
    });
    expect(bytes.length).toBeGreaterThan(500);
    expect(Buffer.from(bytes.slice(0, 5)).toString('ascii')).toBe('%PDF-');
  });
});

describe('Phase 3 SQL RLS invariants', () => {
  it('enables RLS on live_classes, doubt_threads, and doubt_replies', () => {
    const sql = fs.readFileSync(
      path.resolve(process.cwd(), 'supabase/migrations/0005_phase3_live_doubts.sql'),
      'utf8'
    );
    expect(sql).toContain('ALTER TABLE live_classes ENABLE ROW LEVEL SECURITY;');
    expect(sql).toContain('ALTER TABLE doubt_threads ENABLE ROW LEVEL SECURITY;');
    expect(sql).toContain('ALTER TABLE doubt_replies ENABLE ROW LEVEL SECURITY;');
  });
});
