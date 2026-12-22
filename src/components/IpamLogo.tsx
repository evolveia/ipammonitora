import React, { useState } from 'react';

interface IpamLogoProps {
  variant?: 'white' | 'color' | 'mark-white';
  className?: string;
}

export const IpamLogo: React.FC<IpamLogoProps> = ({ variant = 'white', className = 'h-10' }) => {
  const [imgStage, setImgStage] = useState<'primary' | 'fallback' | 'svg'>('primary');

  if (variant === 'mark-white') {
    return (
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-label="IPAM Amazônia"
      >
        <path
          d="M4 4h11v56H4V4zm15 0h11v56H19V4zm15 0h11v56H34V4zm15 0h11v56H49V4z"
          fill="currentColor"
        />
        <path
          d="M4 18c6-5 11-7 11-14M10 11v18M19 10c5 2 8 6 11 14M34 25c4-7 7-11 11-16M39 19c4 0 6 2 6 6M49 16c5-1 8 1 11 5"
          stroke="#0D2417"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (imgStage === 'svg') {
    return (
      <div className={`inline-flex items-center gap-3 ${className}`} aria-label="IPAM Amazônia">
        <svg viewBox="0 0 56 48" className="h-full w-auto" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="0" y="0" width="11" height="48" fill={variant === 'white' ? '#FFFFFF' : '#2E6B3E'} />
          <rect x="15" y="0" width="11" height="48" fill={variant === 'white' ? '#FFFFFF' : '#2E6B3E'} />
          <rect x="30" y="0" width="11" height="48" fill={variant === 'white' ? '#FFFFFF' : '#2E6B3E'} />
          <rect x="45" y="0" width="11" height="48" fill={variant === 'white' ? '#FFFFFF' : '#2E6B3E'} />
          <path
            d="M0 15C5 10 8 7 11 2M6 8V25M15 8C20 11 23 15 26 22M30 22C34 15 37 10 41 5M45 14C49 13 53 15 56 18"
            stroke={variant === 'white' ? '#0D2417' : '#FFFFFF'}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </svg>
        <div className="flex flex-col leading-none">
          <span className={`font-bold tracking-wider text-xl ${variant === 'white' ? 'text-white' : 'text-[#3E3F39]'}`}>
            IPAM
          </span>
          <span className={`italic font-semibold text-xs ${variant === 'white' ? 'text-white/95' : 'text-[#2E6B3E]'}`}>
            Amazônia
          </span>
        </div>
      </div>
    );
  }

  const src =
    imgStage === 'primary'
      ? '/assets/logo-ipam-cor.png'
      : '/assets/logo-ipam-branca.png';

  return (
    <img
      src={src}
      alt="IPAM Amazônia"
      referrerPolicy="no-referrer"
      onError={() => setImgStage((prev) => (prev === 'primary' ? 'fallback' : 'svg'))}
      className={`${className} w-auto object-contain select-none ${
        variant === 'white' && imgStage === 'primary' ? 'brightness-0 invert' : ''
      }`}
    />
  );
};
