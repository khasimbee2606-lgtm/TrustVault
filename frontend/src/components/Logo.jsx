import React, { useId } from 'react';

export function Logo({ light = false, compact = false, size = 'md', showTagline = true }) {
  const uid = useId().replace(/:/g, '');
  const dims =
    size === 'lg'
      ? 'h-14 w-14'
      : size === 'sm'
      ? 'h-9 w-9'
      : 'h-10 w-10';

  const titleClass =
    size === 'lg'
      ? 'text-2xl sm:text-3xl'
      : size === 'sm'
      ? 'text-base'
      : 'text-lg';

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <div className={`${dims} shrink-0 drop-shadow-sm`} aria-hidden="true">
        <svg
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-full w-full"
        >
          <defs>
            <linearGradient id={`bg-${uid}`} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="50%" stopColor="#FACC15" />
              <stop offset="100%" stopColor="#A16207" />
            </linearGradient>
            <linearGradient id={`cloud-${uid}`} x1="16" y1="16" x2="48" y2="44" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFDF2" />
              <stop offset="55%" stopColor="#FEF9C3" />
              <stop offset="100%" stopColor="#FDE047" />
            </linearGradient>
            <linearGradient id={`shield-${uid}`} x1="25" y1="25" x2="39" y2="50" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#78350F" />
              <stop offset="55%" stopColor="#451A03" />
              <stop offset="100%" stopColor="#292524" />
            </linearGradient>
          </defs>

          {/* 3D Rounded Emblem Base */}
          <rect x="4" y="4" width="56" height="56" rx="16" fill={`url(#bg-${uid})`} />
          <rect
            x="5.5"
            y="5.5"
            width="53"
            height="53"
            rx="14.5"
            stroke="#FEF9C3"
            strokeOpacity="0.65"
            strokeWidth="1.5"
          />

          {/* Soft 3D Cloud Shadow */}
          <path
            d="M21 43H44.5C49.2 43 53 39.2 53 34.5C53 30.2 49.8 26.7 45.6 26.1C44.1 20.3 38.8 16 32.5 16C25.2 16 19.3 21.8 19.1 29.1C15.1 29.8 12 33.3 12 37.5C12 40.5 14.5 43 17.5 43H21Z"
            fill="#78350F"
            fillOpacity="0.22"
            transform="translate(0, 2)"
          />

          {/* Golden-Cream Cloud */}
          <path
            d="M21 42H44.5C49.2 42 53 38.2 53 33.5C53 29.2 49.8 25.7 45.6 25.1C44.1 19.3 38.8 15 32.5 15C25.2 15 19.3 20.8 19.1 28.1C15.1 28.8 12 32.3 12 36.5C12 39.5 14.5 42 17.5 42H21Z"
            fill={`url(#cloud-${uid})`}
            stroke="#A16207"
            strokeOpacity="0.35"
            strokeWidth="1.2"
          />

          {/* Dark-Brown & Gold Security Shield */}
          <path
            d="M32 25L23 28.8V35.2C23 41.1 26.8 46.5 32 48.5C37.2 46.5 41 41.1 41 35.2V28.8L32 25Z"
            fill={`url(#shield-${uid})`}
            stroke="#FACC15"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />

          {/* Golden Padlock Inside Shield */}
          <path
            d="M29.6 34.8V33.1C29.6 31.8 30.7 30.8 32 30.8C33.3 30.8 34.4 31.8 34.4 33.1V34.8"
            stroke="#FEF08A"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <rect x="28.3" y="34.8" width="7.4" height="5.8" rx="1.4" fill="#FACC15" />
          <circle cx="32" cy="37.7" r="1" fill="#451A03" />
        </svg>
      </div>

      {!compact && (
        <div className="flex flex-col leading-none min-w-0">
          <span
            className={`font-extrabold tracking-tight ${titleClass} ${
              light ? 'text-[#FFFDF2]' : 'text-[#292524]'
            }`}
          >
            TrustVault
          </span>
          {showTagline && (
            <span
              className={`text-[10px] sm:text-[11px] font-bold tracking-wide mt-0.5 truncate ${
                light ? 'text-[#FEF08A]' : 'text-[#A16207]'
              }`}
            >
              Your Files. Your Control.
            </span>
          )}
        </div>
      )}
    </div>
  );
}
