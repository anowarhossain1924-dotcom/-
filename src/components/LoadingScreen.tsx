import React from 'react';
import { Wifi, WifiOff } from 'lucide-react';

interface LoadingScreenProps {
  visible: boolean;
  isOnline: boolean;
}

export default function LoadingScreen({ visible, isOnline }: LoadingScreenProps) {
  return (
    <div
      aria-live="polite"
      aria-busy={visible}
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-gradient-to-br from-blue-950 via-blue-900 to-slate-950 text-white transition-opacity duration-500 ${
        visible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
    >
      <div className="relative flex items-center justify-center mb-6">
        {/* Outer pulsing glow */}
        <div className="absolute w-28 h-28 rounded-full bg-amber-400/15 animate-ping" />
        {/* Outer spinning arc */}
        <div className="w-24 h-24 rounded-full border-4 border-blue-400/20 border-t-amber-400 border-r-amber-300 animate-spin" />
        {/* Inner counter ring */}
        <div
          className="absolute w-16 h-16 rounded-full border-4 border-white/10 border-b-white/90 animate-spin"
          style={{ animationDirection: 'reverse', animationDuration: '1.15s' }}
        />
        {/* Center signal dot */}
        <div className="absolute w-8 h-8 rounded-full bg-amber-400/20 flex items-center justify-center text-amber-300">
          {isOnline ? <Wifi size={16} /> : <WifiOff size={16} />}
        </div>
      </div>

      <h2 className="text-xl sm:text-2xl font-black tracking-wide text-amber-400 font-sans text-center px-4">
        আদর্শ শিশু কানন স্কুল
      </h2>
      <p className="text-xs sm:text-sm text-blue-100/90 mt-2 font-medium text-center px-6">
        {isOnline ? 'সর্বশেষ তথ্য লোড হচ্ছে, অনুগ্রহ করে অপেক্ষা করুন...' : 'অফলাইন সংরক্ষিত তথ্য লোড হচ্ছে...'}
      </p>

      {/* Progress dots */}
      <div className="flex items-center gap-2 mt-5">
        <span className="w-2 h-2 rounded-full bg-amber-400 animate-bounce" style={{ animationDelay: '0ms' }} />
        <span className="w-2 h-2 rounded-full bg-amber-400 animate-bounce" style={{ animationDelay: '150ms' }} />
        <span className="w-2 h-2 rounded-full bg-amber-400 animate-bounce" style={{ animationDelay: '300ms' }} />
      </div>
    </div>
  );
}
