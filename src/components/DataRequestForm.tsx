'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

export function DataRequestForm() {
  const t = useTranslations('legal');
  const [requestType, setRequestType] = useState<
    'access' | 'correction' | 'erasure' | 'consent_withdrawal' | 'grievance'
  >('consent_withdrawal');
  const [requesterName, setRequesterName] = useState('');
  const [requesterContact, setRequesterContact] = useState('');
  const [details, setDetails] = useState('');
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [referenceId, setReferenceId] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch('/api/data-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          request_type: requestType,
          requester_name: requesterName,
          requester_contact: requesterContact,
          details,
          website
        })
      });

      const data = (await res.json()) as { id?: string; error?: string };
      if (!res.ok || !data.id) {
        setError(data.error || 'Could not submit request. Please try again.');
        return;
      }
      setReferenceId(data.id);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (referenceId) {
    return (
      <div role="status" className="border-l-4 border-bottle bg-bottle-tint p-5 text-ink">
        <p className="font-semibold">{t('requestSuccess', { id: referenceId })}</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-w-xl" noValidate>
      {error && (
        <div role="alert" className="border-l-4 border-danger bg-danger-tint p-3.5 text-sm text-danger">
          {error}
        </div>
      )}

      <div className="hidden" aria-hidden="true">
        <input
          type="text"
          name="website"
          tabIndex={-1}
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      <div>
        <label htmlFor="req_type" className="block text-sm font-semibold text-ink mb-1">
          {t('requestType')}
        </label>
        <select
          id="req_type"
          value={requestType}
          onChange={(e) =>
            setRequestType(
              e.target.value as
                | 'access'
                | 'correction'
                | 'erasure'
                | 'consent_withdrawal'
                | 'grievance'
            )
          }
          className="w-full border border-ink px-3 py-2.5 text-base bg-paper"
        >
          <option value="consent_withdrawal">Withdraw parental consent</option>
          <option value="access">Access personal data</option>
          <option value="correction">Correct inaccurate data</option>
          <option value="erasure">Erase personal data</option>
          <option value="grievance">Privacy grievance</option>
        </select>
      </div>

      <div>
        <label htmlFor="req_name" className="block text-sm font-semibold text-ink mb-1">
          {t('requesterName')} *
        </label>
        <input
          id="req_name"
          type="text"
          required
          value={requesterName}
          onChange={(e) => setRequesterName(e.target.value)}
          className="w-full border border-ink px-3 py-2.5 text-base bg-paper"
        />
      </div>

      <div>
        <label htmlFor="req_contact" className="block text-sm font-semibold text-ink mb-1">
          {t('requesterContact')} *
        </label>
        <input
          id="req_contact"
          type="text"
          required
          value={requesterContact}
          onChange={(e) => setRequesterContact(e.target.value)}
          className="w-full border border-ink px-3 py-2.5 text-base bg-paper"
        />
      </div>

      <div>
        <label htmlFor="req_details" className="block text-sm font-semibold text-ink mb-1">
          {t('details')} *
        </label>
        <textarea
          id="req_details"
          rows={4}
          required
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          className="w-full border border-ink px-3 py-2.5 text-base bg-paper"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="bg-bottle text-white font-semibold px-6 py-3 hover:bg-bottle-dark disabled:opacity-60 cursor-pointer"
      >
        {submitting ? 'Submitting...' : t('submitRequest')}
      </button>
    </form>
  );
}
