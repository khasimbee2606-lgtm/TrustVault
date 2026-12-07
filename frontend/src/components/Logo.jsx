import React from 'react';

export function Logo({ light = false, compact = false }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`flex h-9 w-9 items-center justify-center rounded-xl shadow-sm ${
          light
            ? 'bg-white/15 border border-white/25 text-white'
            : 'bg-gradient-to-br from-[#047857] to-[#064E3B] text-white'
        }`}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M12 2L4 5.5V11.5C4 16.75 7.4 21.55 12 23C16.6 21.55 20 16.75 20 11.5V5.5L12 2Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect
            x="9"
            y="10.5"
            width="6"
            height="5"
            rx="1"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="M10.2 10.5V9C10.2 8.00589 11.0059 7.2 12 7.2C12.9941 7.2 13.8 8.00589 13.8 9V10.5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </div>
      {!compact && (
        <div className="flex flex-col leading-none">
          <span
            className={`font-bold tracking-tight text-lg ${
              light ? 'text-white' : 'text-[#064E3B]'
            }`}
          >
            TrustVault
          </span>
          <span
            className={`text-[10px] font-medium uppercase tracking-widest mt-0.5 ${
              light ? 'text-[#D1FAE5]/85' : 'text-[#047857]'
            }`}
          >
            Secure Drive
          </span>
        </div>
      )}
    </div>
  );
}
