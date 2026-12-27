'use client';

import { useState } from 'react';
import { Play } from 'lucide-react';

export function PaidLecturePlayer({ lectureId, title }: { lectureId: string; title: string }) {
  const [embedUrl, setEmbedUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function loadLecture() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/lectures/${lectureId}/embed`);
      const data = (await res.json()) as { embedUrl?: string; error?: string };
      if (!res.ok || !data.embedUrl) {
        setError(data.error || 'Could not authorize this lecture.');
        return;
      }
      setEmbedUrl(data.embedUrl);
    } catch {
      setError('Network error while loading lecture.');
    } finally {
      setLoading(false);
    }
  }

  if (embedUrl) {
    return (
      <div className="aspect-video w-full border border-ink bg-ink">
        <iframe
          src={embedUrl}
          title={title}
          className="w-full h-full"
          allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
        />
      </div>
    );
  }

  return (
    <div className="border border-rule bg-paper-tint p-4 space-y-2">
      <div className="font-semibold text-ink">{title}</div>
      <button
        type="button"
        onClick={loadLecture}
        disabled={loading}
        className="inline-flex items-center gap-1.5 bg-bottle text-white text-sm font-semibold px-4 py-2 cursor-pointer"
      >
        <Play size={14} aria-hidden="true" />
        {loading ? 'Authorizing...' : 'Watch lecture'}
      </button>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
