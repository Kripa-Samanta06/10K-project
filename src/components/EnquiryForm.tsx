'use client';

import { useEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import { pickLocalizedText } from '@/lib/i18n-text';
import type { Course } from '@/lib/types';

interface EnquiryFormProps {
  courses: Course[];
  turnstileSiteKey?: string;
  initialCourseId?: string;
  initialType?: 'demo_class' | 'enquiry';
}

interface SubmitSuccess {
  id: string;
  notifications: {
    staffEmail: string;
    parentEmail: string;
    parentWhatsApp: string;
  };
}

export function EnquiryForm({
  courses,
  turnstileSiteKey,
  initialCourseId = '',
  initialType = 'demo_class'
}: EnquiryFormProps) {
  const t = useTranslations('enquire');
  const locale = useLocale() as AppLocale;
  const widgetRef = useRef<HTMLDivElement | null>(null);

  const [requestType, setRequestType] = useState<'demo_class' | 'enquiry'>(initialType);
  const [studentName, setStudentName] = useState('');
  const [parentName, setParentName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [studentClass, setStudentClass] = useState('');
  const [courseId, setCourseId] = useState(initialCourseId);
  const [demoSlot, setDemoSlot] = useState('');
  const [message, setMessage] = useState('');
  const [callbackConsent, setCallbackConsent] = useState(false);
  const [whatsappOptIn, setWhatsappOptIn] = useState(false);
  const [website, setWebsite] = useState(''); // Honeypot
  const [turnstileToken, setTurnstileToken] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState<SubmitSuccess | null>(null);

  useEffect(() => {
    if (!turnstileSiteKey || !widgetRef.current) return;
    const scriptId = 'cf-turnstile-script';

    const renderWidget = () => {
      const win = window as unknown as {
        turnstile?: {
          render: (
            el: HTMLElement,
            opts: { sitekey: string; callback: (token: string) => void }
          ) => void;
        };
      };
      if (win.turnstile && widgetRef.current && widgetRef.current.childNodes.length === 0) {
        win.turnstile.render(widgetRef.current, {
          sitekey: turnstileSiteKey,
          callback: (token: string) => setTurnstileToken(token)
        });
      }
    };

    if (document.getElementById(scriptId)) {
      renderWidget();
      return;
    }

    const script = document.createElement('script');
    script.id = scriptId;
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.onload = renderWidget;
    document.head.appendChild(script);
  }, [turnstileSiteKey]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);
    setFieldErrors({});

    try {
      const res = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          request_type: requestType,
          student_name: studentName,
          parent_name: parentName,
          phone,
          email,
          student_class: studentClass,
          course_id: courseId || '',
          preferred_demo_slot: demoSlot,
          message,
          preferred_locale: locale,
          callback_consent: callbackConsent,
          whatsapp_opt_in: whatsappOptIn,
          turnstile_token: turnstileToken,
          website
        })
      });

      const data = (await res.json()) as {
        id?: string;
        error?: string;
        fieldErrors?: Record<string, string>;
        notifications?: SubmitSuccess['notifications'];
      };

      if (!res.ok || !data.id || !data.notifications) {
        setErrorMessage(data.error || 'Could not submit your enquiry. Please try again.');
        if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        return;
      }

      setSuccess({ id: data.id, notifications: data.notifications });
    } catch {
      setErrorMessage('Network error. Check your mobile data connection and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (success) {
    return (
      <div
        role="status"
        className="border-l-4 border-bottle bg-bottle-tint p-5 space-y-2.5"
      >
        <h2 className="font-heading font-bold text-xl text-bottle">{t('successTitle')}</h2>
        <p className="text-base text-ink">{t('successBody', { id: success.id })}</p>
        <p className="text-sm text-ink-muted">
          {t('notifyNote', {
            emailStatus: `${success.notifications.staffEmail} / ${success.notifications.parentEmail}`,
            waStatus: success.notifications.parentWhatsApp
          })}
        </p>
        <div className="pt-2">
          <button
            type="button"
            onClick={() => {
              setSuccess(null);
              setStudentName('');
              setParentName('');
              setPhone('');
              setEmail('');
              setStudentClass('');
              setDemoSlot('');
              setMessage('');
              setCallbackConsent(false);
              setWhatsappOptIn(false);
            }}
            className="border border-ink px-4 py-2 text-sm font-semibold text-ink bg-paper cursor-pointer"
          >
            Submit another enquiry
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {errorMessage && (
        <div role="alert" className="border-l-4 border-danger bg-danger-tint p-4 text-sm text-danger font-medium">
          {errorMessage}
        </div>
      )}

      {/* Honeypot anti-spam field */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="website">Website</label>
        <input
          id="website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      {/* Request Type */}
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-ink">{t('requestType')}</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label
            className={`border px-4 py-3 cursor-pointer flex items-center gap-2.5 text-base ${
              requestType === 'demo_class'
                ? 'border-bottle bg-bottle-tint font-semibold text-bottle'
                : 'border-rule bg-paper text-ink'
            }`}
          >
            <input
              type="radio"
              name="request_type"
              checked={requestType === 'demo_class'}
              onChange={() => setRequestType('demo_class')}
              className="accent-[#114b36]"
            />
            {t('typeDemo')}
          </label>
          <label
            className={`border px-4 py-3 cursor-pointer flex items-center gap-2.5 text-base ${
              requestType === 'enquiry'
                ? 'border-bottle bg-bottle-tint font-semibold text-bottle'
                : 'border-rule bg-paper text-ink'
            }`}
          >
            <input
              type="radio"
              name="request_type"
              checked={requestType === 'enquiry'}
              onChange={() => setRequestType('enquiry')}
              className="accent-[#114b36]"
            />
            {t('typeEnquiry')}
          </label>
        </div>
      </fieldset>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="student_name" className="block text-sm font-semibold text-ink mb-1">
            {t('studentName')} *
          </label>
          <input
            id="student_name"
            type="text"
            required
            value={studentName}
            onChange={(e) => setStudentName(e.target.value)}
            className="w-full border border-ink px-3 py-2.5 text-base bg-paper"
          />
          {fieldErrors.student_name && (
            <p className="text-xs text-danger mt-1">{fieldErrors.student_name}</p>
          )}
        </div>

        <div>
          <label htmlFor="parent_name" className="block text-sm font-semibold text-ink mb-1">
            {t('parentName')} *
          </label>
          <input
            id="parent_name"
            type="text"
            required
            value={parentName}
            onChange={(e) => setParentName(e.target.value)}
            className="w-full border border-ink px-3 py-2.5 text-base bg-paper"
          />
          {fieldErrors.parent_name && (
            <p className="text-xs text-danger mt-1">{fieldErrors.parent_name}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="phone" className="block text-sm font-semibold text-ink mb-1">
            {t('phone')} *
          </label>
          <input
            id="phone"
            type="tel"
            required
            placeholder="9876543210"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full border border-ink px-3 py-2.5 text-base bg-paper tabular-nums"
          />
          {fieldErrors.phone && (
            <p className="text-xs text-danger mt-1">{fieldErrors.phone}</p>
          )}
        </div>

        <div>
          <label htmlFor="email" className="block text-sm font-semibold text-ink mb-1">
            {t('email')}
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full border border-ink px-3 py-2.5 text-base bg-paper"
          />
          {fieldErrors.email && (
            <p className="text-xs text-danger mt-1">{fieldErrors.email}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="student_class" className="block text-sm font-semibold text-ink mb-1">
            {t('studentClass')} *
          </label>
          <input
            id="student_class"
            type="text"
            required
            value={studentClass}
            onChange={(e) => setStudentClass(e.target.value)}
            className="w-full border border-ink px-3 py-2.5 text-base bg-paper"
          />
          {fieldErrors.student_class && (
            <p className="text-xs text-danger mt-1">{fieldErrors.student_class}</p>
          )}
        </div>

        <div>
          <label htmlFor="course_id" className="block text-sm font-semibold text-ink mb-1">
            {t('course')}
          </label>
          <select
            id="course_id"
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            className="w-full border border-ink px-3 py-2.5 text-base bg-paper"
          >
            <option value="">{t('selectCourse')}</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {pickLocalizedText(course.title, locale)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {requestType === 'demo_class' && (
        <div>
          <label htmlFor="preferred_demo_slot" className="block text-sm font-semibold text-ink mb-1">
            {t('demoSlot')}
          </label>
          <input
            id="preferred_demo_slot"
            type="text"
            value={demoSlot}
            onChange={(e) => setDemoSlot(e.target.value)}
            className="w-full border border-ink px-3 py-2.5 text-base bg-paper"
          />
        </div>
      )}

      <div>
        <label htmlFor="message" className="block text-sm font-semibold text-ink mb-1">
          {t('message')}
        </label>
        <textarea
          id="message"
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="w-full border border-ink px-3 py-2.5 text-base bg-paper"
        />
      </div>

      <div className="space-y-3 border-t border-rule pt-4">
        <label className="flex items-start gap-2.5 text-sm text-ink cursor-pointer">
          <input
            type="checkbox"
            checked={callbackConsent}
            onChange={(e) => setCallbackConsent(e.target.checked)}
            className="mt-1 accent-[#114b36]"
            required
          />
          <span>
            {t('callbackConsent')}{' '}
            <Link href="/legal/privacy" className="text-bottle font-semibold underline underline-offset-2">
              {t('privacyLink')}
            </Link>
          </span>
        </label>
        {fieldErrors.callback_consent && (
          <p className="text-xs text-danger">{fieldErrors.callback_consent}</p>
        )}

        <label className="flex items-start gap-2.5 text-sm text-ink-muted cursor-pointer">
          <input
            type="checkbox"
            checked={whatsappOptIn}
            onChange={(e) => setWhatsappOptIn(e.target.checked)}
            className="mt-1 accent-[#114b36]"
          />
          <span>{t('whatsappOptIn')}</span>
        </label>
      </div>

      {turnstileSiteKey ? (
        <div ref={widgetRef} className="min-h-[65px]" />
      ) : (
        <p className="text-xs text-ink-muted">{t('spamNote')}</p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full sm:w-auto bg-bottle text-white font-semibold text-base px-7 py-3 hover:bg-bottle-dark disabled:opacity-60 cursor-pointer"
      >
        {submitting ? t('submitting') : t('submit')}
      </button>
    </form>
  );
}
