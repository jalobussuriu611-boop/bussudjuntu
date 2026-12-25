import React from 'react';

export const BussuLogo: React.FC<{ size?: number; showWordmark?: boolean; className?: string }> = ({
  size = 32,
  showWordmark = false,
  className = '',
}) => {
  const radius = Math.max(6, Math.round(size * 0.24));

  return (
    <span className={`group inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      <span
        style={{ width: size, height: size, borderRadius: radius }}
        className="relative shrink-0 overflow-hidden bg-[#09090b] ring-1 ring-white/10 shadow-sm inline-flex items-center justify-center transition-transform duration-300 ease-out group-hover:scale-105"
      >
        <img
          src="/src/assets/images/bussudjuntu_logo_emblem_1798125978423.jpg"
          alt="BussuDjuntu"
          width={size}
          height={size}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover scale-[1.32]"
        />
      </span>
      {showWordmark && (
        <span className="font-display font-bold tracking-tight text-lg text-zinc-950 dark:text-zinc-50 whitespace-nowrap shrink-0">
          Bussu<span className="text-[#dc2626]">Djuntu</span>
        </span>
      )}
    </span>
  );
};
