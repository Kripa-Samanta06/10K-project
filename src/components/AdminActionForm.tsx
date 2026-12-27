'use client';

import { useRef, useState, useTransition, type ReactNode } from 'react';

interface ActionResult {
  ok: boolean;
  error?: string;
}

interface AdminActionFormProps {
  action: (formData: FormData) => Promise<ActionResult>;
  submitLabel: string;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
}

export function AdminActionForm({
  action,
  submitLabel,
  children,
  className = 'space-y-4',
  resetOnSuccess = true
}: AdminActionFormProps) {
  const formRef = useRef<HTMLFormElement | null>(null);
  const [isPending, startTransition] = useTransition();
  const [status, setStatus] = useState<{ type: 'idle' | 'ok' | 'error'; message?: string }>({
    type: 'idle'
  });

  function handleAction(formData: FormData) {
    setStatus({ type: 'idle' });
    startTransition(async () => {
      try {
        const res = await action(formData);
        if (res.ok) {
          setStatus({ type: 'ok', message: 'Saved successfully.' });
          if (resetOnSuccess) {
            formRef.current?.reset();
          }
        } else {
          setStatus({ type: 'error', message: res.error || 'Action failed.' });
        }
      } catch {
        setStatus({ type: 'error', message: 'Unexpected server error.' });
      }
    });
  }

  return (
    <form ref={formRef} action={handleAction} className={className}>
      {status.type === 'error' && (
        <div role="alert" className="border-l-4 border-danger bg-danger-tint px-3 py-2 text-sm text-danger">
          {status.message}
        </div>
      )}
      {status.type === 'ok' && (
        <div role="status" className="border-l-4 border-bottle bg-bottle-tint px-3 py-2 text-sm text-bottle font-medium">
          {status.message}
        </div>
      )}
      {children}
      <button
        type="submit"
        disabled={isPending}
        className="bg-bottle text-white font-semibold text-sm px-5 py-2.5 hover:bg-bottle-dark disabled:opacity-60 cursor-pointer"
      >
        {isPending ? 'Saving...' : submitLabel}
      </button>
    </form>
  );
}
