import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';

interface Props {
  urls: string[];
  initialIndex?: number;
  caption?: string;
  onClose: () => void;
}

export const MediaLightbox: React.FC<Props> = ({
  urls,
  initialIndex = 0,
  caption,
  onClose,
}) => {
  const [idx, setIdx] = useState(initialIndex);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (urls.length > 1 && e.key === 'ArrowRight') {
        setIdx((i) => (i + 1) % urls.length);
      }
      if (urls.length > 1 && e.key === 'ArrowLeft') {
        setIdx((i) => (i === 0 ? urls.length - 1 : i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [urls.length, onClose]);

  const current = urls[idx];
  if (!current) return null;

  const isVideo = /\.(mp4|webm|mov)$/i.test(current);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Visualizador de multimédia"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/92 backdrop-blur-md flex flex-col items-center justify-center p-4 animate-backdrop-in"
    >
      <div
        className="w-full max-w-5xl flex items-center justify-between text-white pb-3"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-xs text-zinc-300 font-mono tabular-nums">
          {urls.length > 1 ? `${idx + 1} / ${urls.length}` : ''}
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div
        className="relative flex-1 w-full max-w-5xl flex items-center justify-center min-h-0"
        onClick={(e) => e.stopPropagation()}
      >
        {isVideo ? (
          <video
            key={current}
            src={current}
            controls
            autoPlay
            playsInline
            className="max-h-[78vh] max-w-full rounded-xl bg-black animate-modal-in"
          />
        ) : (
          <img
            key={current}
            src={current}
            alt={caption?.slice(0, 100) || 'Imagem ampliada'}
            referrerPolicy="no-referrer"
            className="max-h-[78vh] max-w-full rounded-xl object-contain animate-modal-in select-none"
          />
        )}

        {urls.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Anterior"
              onClick={() => setIdx((i) => (i === 0 ? urls.length - 1 : i - 1))}
              className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/65 hover:bg-[#dc2626] text-white transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              aria-label="Seguinte"
              onClick={() => setIdx((i) => (i + 1) % urls.length)}
              className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/65 hover:bg-[#dc2626] text-white transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}
      </div>

      {caption && (
        <p
          onClick={(e) => e.stopPropagation()}
          className="mt-3 max-w-2xl text-center text-xs sm:text-sm text-zinc-300 line-clamp-2"
        >
          {caption}
        </p>
      )}
    </div>
  );
};
