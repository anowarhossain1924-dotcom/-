import React, { useState, useEffect } from 'react';
import { GraduationCap } from 'lucide-react';

interface LogoProps {
  className?: string;
  size?: number;
  logoUrl?: string;
}

export default function Logo({ className = '', size = 80, logoUrl }: LogoProps) {
  const [hasError, setHasError] = useState(false);
  const cleanUrl = logoUrl?.trim() || '';

  useEffect(() => {
    setHasError(false);
  }, [cleanUrl]);

  if (!cleanUrl || hasError) {
    return (
      <div
        aria-label="আদর্শ শিশু কানন স্কুল"
        style={{ width: `${size}px`, height: `${size}px` }}
        className={`rounded-full bg-gradient-to-br from-blue-900 to-blue-950 text-amber-400 flex items-center justify-center shrink-0 select-none ${className}`}
      >
        <GraduationCap size={Math.max(18, Math.round(size * 0.52))} />
      </div>
    );
  }

  return (
    <img
      src={cleanUrl}
      alt="আদর্শ শিশু কানন স্কুল লোগো"
      width={size}
      height={size}
      className={`object-contain rounded-full select-none transition-transform hover:scale-105 duration-300 ${className}`}
      style={{ width: `${size}px`, height: `${size}px` }}
      onError={() => setHasError(true)}
    />
  );
}
