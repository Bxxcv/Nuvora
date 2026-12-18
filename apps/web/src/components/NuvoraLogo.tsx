import React, { useId } from 'react';

interface NuvoraLogoProps {
  className?: string;
  size?: number;
  color?: string;
  cutoutColor?: string;
  withBadge?: boolean;
}

/**
 * Geometric cat-with-fish mark matching the attached Nuvora brand logo.
 */
export const NuvoraLogo: React.FC<NuvoraLogoProps> = ({
  className = '',
  size = 36,
  color = '#0044FF',
  withBadge = false,
}) => {
  const maskId = useId();

  const mark = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 115"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={withBadge ? '' : className}
      aria-label="Logo Nuvora POS"
    >
      <defs>
        <mask id={maskId}>
          <rect width="120" height="115" fill="white" />
          {/* Left Eye */}
          <ellipse cx="43.5" cy="51.5" rx="4.7" ry="6.2" fill="black" />
          {/* Right Eye */}
          <ellipse cx="76.5" cy="51.5" rx="4.7" ry="6.2" fill="black" />
          {/* Rounded Inverted Triangle Nose */}
          <path
            d="M55.2 58.2C54.2 58.2 53.7 59.3 54.4 60.1L58.7 64.5C59.4 65.2 60.6 65.2 61.3 64.5L65.6 60.1C66.3 59.3 65.8 58.2 64.8 58.2H55.2Z"
            fill="black"
          />
          {/* Upper Half of Fish (Negative Space inside Cat Head forming ':3' mouth) */}
          <path
            d="M27.6 63.6C26.7 63.0 25.6 64.0 26.2 65.0C28.2 68.7 31.2 72.4 33.8 75.0C35.2 76.4 35.2 76.8 33.5 76.8H84.2C85.0 76.8 85.4 76.0 84.8 75.4C79.4 70.0 72.5 67.1 65.4 67.3C62.8 67.4 61.4 68.8 60.0 69.8C58.6 68.8 57.2 67.4 54.6 67.3C47.7 67.1 41.3 69.5 36.8 73.1C34.2 69.0 30.8 65.7 27.6 63.6Z"
            fill="black"
          />
          {/* Small Circular Fish Eye on Lower Right Blue Body */}
          <circle cx="71.8" cy="80.8" r="3.4" fill="black" />
        </mask>
      </defs>

      <g mask={`url(#${maskId})`}>
        {/* Cat Head Silhouette */}
        <path
          d="M20.5 76.8C17.2 76.8 15.2 74.0 16.0 70.4L22.2 42.6C24.2 33.6 28.8 25.0 33.8 20.6C35.8 18.8 38.6 19.2 40.4 21.1L48.6 29.8C55.8 27.8 64.2 27.8 71.4 29.8L79.6 21.1C81.4 19.2 84.2 18.8 86.2 20.6C91.2 25.0 95.8 33.6 97.8 42.6L104.0 70.4C104.8 74.0 102.8 76.8 99.5 76.8H20.5Z"
          fill={color}
        />

        {/* Lower Protruding Half of the Fish (Solid Blue) */}
        <path
          d="M34.0 76.4C31.2 79.4 27.8 83.2 26.2 87.2C25.7 88.4 26.9 89.5 28.0 88.8C31.5 86.8 34.8 83.6 37.0 79.9C42.2 86.2 50.4 90.2 59.6 90.2C70.1 90.2 79.4 84.9 84.6 76.4H34.0Z"
          fill={color}
        />
      </g>
    </svg>
  );

  if (withBadge) {
    return (
      <div
        className={`inline-flex items-center justify-center rounded-xl bg-white shadow-sm ring-1 ring-white/20 ${className}`}
        style={{ width: size + 10, height: size + 10 }}
      >
        {mark}
      </div>
    );
  }

  return mark;
};

/**
 * Friendly Blue Cat Mascot Avatar inspired by the attached desk mascot artwork.
 */
export const NuvoraMascotAvatar: React.FC<{ size?: number; className?: string }> = ({
  size = 44,
  className = '',
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Maskot Nuvora POS"
    >
      <rect width="80" height="80" rx="22" fill="#E8F0FE" />
      {/* Shirt collar */}
      <path d="M18 80C20 66 28 60 40 60C52 60 60 66 62 80H18Z" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.5" />
      {/* Lanyard */}
      <path d="M32 61L40 73L48 61" stroke="#1D4ED8" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="35" y="71" width="10" height="9" rx="2" fill="#FACC15" stroke="#0F172A" strokeWidth="2" />
      {/* Cat Head */}
      <path
        d="M17 44C17 31 20 20 23 14C24.5 11.5 28 12 31 15L35 19.5C38.2 18.8 41.8 18.8 45 19.5L49 15C52 12 55.5 11.5 57 14C60 20 63 31 63 44C63 55 53 62 40 62C27 62 17 55 17 44Z"
        fill="#1547E5"
        stroke="#0F172A"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      {/* Inner Ears */}
      <path d="M23.5 25L25.5 17.5L31 23" fill="#BFDBFE" />
      <path d="M56.5 25L54.5 17.5L49 23" fill="#BFDBFE" />
      {/* White Muzzle */}
      <ellipse cx="40" cy="49.5" rx="13.5" ry="9.5" fill="#F8FAFC" />
      {/* Glasses Frames */}
      <rect x="24" y="32" width="13.5" height="10.5" rx="3.5" fill="#3B82F6" fillOpacity="0.22" stroke="#0F172A" strokeWidth="2.3" />
      <rect x="42.5" y="32" width="13.5" height="10.5" rx="3.5" fill="#3B82F6" fillOpacity="0.22" stroke="#0F172A" strokeWidth="2.3" />
      <path d="M37.5 36.5H42.5" stroke="#0F172A" strokeWidth="2.3" />
      <path d="M18.5 34.5L24 36" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M61.5 34.5L56 36" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" />
      {/* Happy Eyes */}
      <ellipse cx="30.8" cy="37.2" rx="2.4" ry="3.4" fill="#FFFFFF" />
      <ellipse cx="31.1" cy="37.2" rx="1.2" ry="2.2" fill="#0F172A" />
      <ellipse cx="49.2" cy="37.2" rx="2.4" ry="3.4" fill="#FFFFFF" />
      <ellipse cx="49.5" cy="37.2" rx="1.2" ry="2.2" fill="#0F172A" />
      {/* Nose & Big Smile */}
      <path d="M37.5 44.5H42.5L40 47.5L37.5 44.5Z" fill="#0F172A" />
      <path d="M33.5 51C36 55 44 55 46.5 51Z" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.9" strokeLinejoin="round" />
      {/* Whiskers */}
      <path d="M14 44L22 45.5M14.5 49.5L22 49" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" />
      <path d="M66 44L58 45.5M65.5 49.5L58 49" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
};
