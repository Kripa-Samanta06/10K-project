'use client';

import { useState } from 'react';
import { Play } from 'lucide-react';

interface YouTubeFacadeProps {
  videoId: string;
  title: string;
}

// Privacy-friendly click-to-load embed using youtube-nocookie.com
export function YouTubeFacade({ videoId, title }: YouTubeFacadeProps) {
  const [loaded, setLoaded] = useState(false);

  if (!/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
    return null;
  }

  if (loaded) {
    return (
      <div className="aspect-video w-full border border-ink bg-ink">
        <iframe
          className="w-full h-full"
          src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setLoaded(true)}
      className="w-full aspect-video border border-ink bg-paper-tint px-4 py-6 text-left flex flex-col justify-between hover:bg-bottle-tint cursor-pointer"
    >
      <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-bottle">
        <Play size={14} aria-hidden="true" />
        Unlisted YouTube lesson
      </span>
      <div>
        <div className="font-heading font-bold text-lg text-ink">{title}</div>
        <div className="text-sm text-ink-muted mt-1">
          Click to load video (no YouTube request is sent until you tap).
        </div>
      </div>
    </button>
  );
}
