'use client';

import { useState } from 'react';

interface RazorpayPayButtonProps {
  studentId: string;
  installmentIds: string[];
  label?: string;
}

export function RazorpayPayButton({
  studentId,
  installmentIds,
  label = 'Pay via UPI / Card'
}: RazorpayPayButtonProps) {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadScript(): Promise<boolean> {
    if (document.getElementById('rzp-checkout-js')) return true;
    return new Promise((resolve) => {
      const s = document.createElement('script');
      s.id = 'rzp-checkout-js';
      s.src = 'https://checkout.razorpay.com/v1/checkout.js';
      s.onload = () => resolve(true);
      s.onerror = () => resolve(false);
      document.body.appendChild(s);
    });
  }

  async function startCheckout() {
    setError(null);
    setStatus(null);
    setLoading(true);

    try {
      const res = await fetch('/api/payments/razorpay/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ student_id: studentId, installment_ids: installmentIds })
      });
      const data = (await res.json()) as {
        razorpay_order_id?: string;
        amount_paise?: number;
        currency?: string;
        key_id?: string;
        error?: string;
      };

      if (!res.ok || !data.razorpay_order_id || !data.key_id) {
        setError(data.error || 'Could not initiate payment order.');
        return;
      }

      const loaded = await loadScript();
      if (!loaded) {
        setError('Unable to load Razorpay Checkout. Check your connection.');
        return;
      }

      const RazorpayCtor = (
        window as unknown as {
          Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
        }
      ).Razorpay;
      if (!RazorpayCtor) {
        setError('Razorpay SDK unavailable.');
        return;
      }

      const checkout = new RazorpayCtor({
        key: data.key_id,
        amount: data.amount_paise,
        currency: data.currency || 'INR',
        order_id: data.razorpay_order_id,
        name: 'Fee Payment',
        handler: async (resp: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const vRes = await fetch('/api/payments/razorpay/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(resp)
          });
          const vData = (await vRes.json()) as { message?: string; error?: string };
          if (!vRes.ok) {
            setError(vData.error || 'Signature verification failed.');
            return;
          }
          setStatus(vData.message || 'Verified. Receipt will appear once webhook confirms capture.');
        }
      });

      checkout.open();
    } catch {
      setError('Network error while starting payment.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={loading || installmentIds.length === 0}
        onClick={startCheckout}
        className="bg-bottle text-white font-semibold text-sm px-4 py-2.5 hover:bg-bottle-dark disabled:opacity-60 cursor-pointer"
      >
        {loading ? 'Preparing...' : label}
      </button>
      {error && (
        <div role="alert" className="border-l-4 border-danger bg-danger-tint px-3 py-2 text-xs text-danger">
          {error}
        </div>
      )}
      {status && (
        <div role="status" className="border-l-4 border-bottle bg-bottle-tint px-3 py-2 text-xs text-bottle">
          {status}
        </div>
      )}
    </div>
  );
}
