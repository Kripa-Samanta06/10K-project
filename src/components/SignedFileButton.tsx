'use client';

import { useState } from 'react';

export function SignedFileButton({ materialId, label }: { materialId: string; label: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function openFile() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/files/signed-url?materialId=${encodeURIComponent(materialId)}`);
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setError(data.error || 'Unable to generate download link.');
        return;
      }
      window.open(data.url, '_blank', 'noopener,noreferrer');
    } catch {
      setError('Network error.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={openFile}
        disabled={loading}
        className="border border-bottle text-bottle text-xs font-semibold px-3 py-1.5 hover:bg-bottle-tint cursor-pointer"
      >
        {loading ? 'Generating link...' : label}
      </button>
      {error && <span className="text-xs text-danger">{error}</span>}
    </div>
  );
}
