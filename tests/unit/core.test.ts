import { describe, expect, it } from 'vitest';
import {
  buildTelHref,
  buildWhatsAppHref,
  formatINRFromPaise,
  normalizeIndianPhoneE164,
  redactContact
} from '@/lib/format';
import { missingTranslations, pickLocalizedText } from '@/lib/i18n-text';
import { computeGstPaise, safeInternalRedirect } from '@/lib/security';
import { allowedEnquiryTransitions, dataRequestSchema, enquirySchema, signupSchema } from '@/lib/validation';

describe('format utilities', () => {
  it('formats paise into INR rupees accurately', () => {
    expect(formatINRFromPaise(1500000)).toContain('15,000');
    expect(formatINRFromPaise(50050)).toContain('500.5');
    expect(formatINRFromPaise(0)).toContain('0');
  });

  it('normalizes valid Indian mobile numbers to E.164', () => {
    expect(normalizeIndianPhoneE164('9876543210')).toBe('+919876543210');
    expect(normalizeIndianPhoneE164('+91 98765-43210')).toBe('+919876543210');
    expect(normalizeIndianPhoneE164('919876543210')).toBe('+919876543210');
    expect(normalizeIndianPhoneE164('12345')).toBeNull();
  });

  it('suppresses placeholder phone links', () => {
    expect(buildTelHref('+910000000000')).toBeNull();
    expect(buildWhatsAppHref('+910000000000')).toBeNull();
    expect(buildTelHref('+919876543210')).toBe('tel:+919876543210');
    expect(buildWhatsAppHref('+919876543210', 'Hi')).toBe(
      'https://wa.me/919876543210?text=Hi'
    );
  });

  it('redacts contacts for notification logs', () => {
    expect(redactContact('parent@example.com')).toBe('pa***@example.com');
    expect(redactContact('+919876543210')).toBe('***3210');
  });
});

describe('i18n text helpers', () => {
  it('picks localized value and falls back cleanly to English', () => {
    const text = { en: 'Mathematics', hi: 'गणित', bn: '' };
    expect(pickLocalizedText(text, 'hi')).toBe('गणित');
    expect(pickLocalizedText(text, 'bn')).toBe('Mathematics');
    expect(missingTranslations(text)).toEqual(['bn']);
  });
});

describe('security & tax helpers', () => {
  it('computes GST paise using integer basis points', () => {
    expect(computeGstPaise(100000, 1800)).toBe(18000);
    expect(computeGstPaise(100000, 0)).toBe(0);
  });

  it('rejects open redirects', () => {
    expect(safeInternalRedirect('https://evil.example', '/en/admin')).toBe('/en/admin');
    expect(safeInternalRedirect('//evil.example', '/en/admin')).toBe('/en/admin');
    expect(safeInternalRedirect('/en/admin/enquiries', '/en/admin')).toBe('/en/admin/enquiries');
  });
});

describe('Zod server validation', () => {
  it('accepts valid enquiry and rejects missing consent or honeypot spam', () => {
    const ok = enquirySchema.safeParse({
      request_type: 'demo_class',
      student_name: 'Student A',
      parent_name: 'Parent A',
      phone: '9876543210',
      email: 'parent@example.com',
      student_class: 'Class 10',
      callback_consent: true,
      whatsapp_opt_in: true,
      website: ''
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.phone).toBe('+919876543210');
    }

    const noConsent = enquirySchema.safeParse({
      request_type: 'enquiry',
      student_name: 'Student A',
      parent_name: 'Parent A',
      phone: '9876543210',
      student_class: 'Class 10',
      callback_consent: false
    });
    expect(noConsent.success).toBe(false);

    const bot = enquirySchema.safeParse({
      request_type: 'enquiry',
      student_name: 'Bot',
      parent_name: 'Bot',
      phone: '9876543210',
      student_class: 'Class 10',
      callback_consent: true,
      website: 'http://spam.example'
    });
    expect(bot.success).toBe(false);
  });

  it('validates DPDP data request minimum details', () => {
    expect(
      dataRequestSchema.safeParse({
        request_type: 'consent_withdrawal',
        requester_name: 'Guardian',
        requester_contact: '9876543210',
        details: 'Please withdraw photo consent immediately.'
      }).success
    ).toBe(true);

    expect(
      dataRequestSchema.safeParse({
        request_type: 'erasure',
        requester_name: 'G',
        requester_contact: 'x',
        details: 'short'
      }).success
    ).toBe(false);
  });

  it('enforces valid enquiry pipeline transitions', () => {
    expect(allowedEnquiryTransitions.new).toContain('contacted');
    expect(allowedEnquiryTransitions.admitted).not.toContain('new');
  });

  it('validates role-based signup payload and rejects password mismatch or missing consent', () => {
    const ok = signupSchema.safeParse({
      role: 'parent',
      full_name: 'Parent Name',
      phone: '9876543210',
      email: 'parent@example.com',
      password: 'Password123',
      confirm_password: 'Password123',
      preferred_locale: 'hi',
      terms_accepted: true
    });
    expect(ok.success).toBe(true);

    const mismatch = signupSchema.safeParse({
      role: 'student',
      full_name: 'Student Name',
      phone: '9876543210',
      email: 'student@example.com',
      password: 'Password123',
      confirm_password: 'DifferentPassword',
      terms_accepted: true
    });
    expect(mismatch.success).toBe(false);

    const noTerms = signupSchema.safeParse({
      role: 'teacher',
      full_name: 'Teacher Name',
      phone: '9876543210',
      email: 'teacher@example.com',
      password: 'Password123',
      confirm_password: 'Password123',
      terms_accepted: false
    });
    expect(noTerms.success).toBe(false);
  });
});
