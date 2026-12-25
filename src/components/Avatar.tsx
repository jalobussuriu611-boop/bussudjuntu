import React, { useState } from 'react';
import { isValidSafeUrl } from '../lib/firebase';

export const Avatar: React.FC<{
  src?: string | null;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  online?: boolean;
  className?: string;
}> = ({ src, name, size = 'md', online = false, className = '' }) => {
  const [failed, setFailed] = useState(false);

  const dims =
    size === 'xs'
      ? 'w-7 h-7 text-[11px]'
      : size === 'sm'
        ? 'w-9 h-9 text-xs'
        : size === 'md'
          ? 'w-10 h-10 text-sm'
          : size === 'lg'
            ? 'w-14 h-14 text-lg'
            : 'w-20 h-20 text-2xl';

  const initials = (name || 'B')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const safe = isValidSafeUrl(src) && !failed;

  return (
    <div className={`relative inline-flex shrink-0 ${dims} ${className}`}>
      {safe ? (
        <img
          src={src!}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full rounded-full object-cover bg-zinc-200 dark:bg-zinc-800"
        />
      ) : (
        <div
          aria-label={name}
          className="w-full h-full rounded-full bg-zinc-900 dark:bg-zinc-800 text-zinc-100 flex items-center justify-center font-display font-semibold select-none border border-white/10"
        >
          {initials}
        </div>
      )}
      {online && (
        <span
          aria-label="Online"
          className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#121215]"
        />
      )}
    </div>
  );
};
