'use client';

import React, { useEffect, useState } from 'react';
import { Clock, Flame } from 'lucide-react';
import { formatPriceLKR } from '@/lib/catalog';

interface SaleCountdownTimerProps {
  endDate: string;
  savingsMinor?: number;
  discountPercent?: number | null;
  variant?: 'full' | 'compact';
  onExpire?: () => void;
}

interface TimeRemaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
}

function calcRemaining(endMs: number): TimeRemaining {
  const diff = Math.max(0, endMs - Date.now());
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { days, hours, minutes, seconds, totalMs: diff };
}

export default function SaleCountdownTimer({
  endDate,
  savingsMinor = 0,
  discountPercent,
  variant = 'full',
  onExpire,
}: SaleCountdownTimerProps) {
  const endMs = Date.parse(endDate);
  const [remaining, setRemaining] = useState<TimeRemaining | null>(null);

  useEffect(() => {
    if (isNaN(endMs)) return;

    const update = () => {
      const next = calcRemaining(endMs);
      setRemaining(next);
      if (next.totalMs <= 0) {
        onExpire?.();
        return false;
      }
      return true;
    };

    const stillActive = update();
    if (!stillActive) return;

    const timer = setInterval(() => {
      if (!update()) {
        clearInterval(timer);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [endMs, onExpire]);

  if (isNaN(endMs) || !remaining || remaining.totalMs <= 0) {
    return null;
  }

  const pad = (n: number) => String(n).padStart(2, '0');

  if (variant === 'compact') {
    return (
      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200/80 text-rose-700 text-[10px] font-bold font-mono tracking-tight">
        <Clock className="w-2.5 h-2.5 text-rose-600 flex-shrink-0" />
        <span>
          {remaining.days > 0 ? `${remaining.days}d ` : ''}
          {pad(remaining.hours)}:{pad(remaining.minutes)}:{pad(remaining.seconds)}
        </span>
      </div>
    );
  }

  const formattedEnd = new Date(endMs).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  return (
    <div className="rounded-2xl border border-rose-200/90 bg-gradient-to-r from-rose-50 via-red-50/70 to-amber-50/70 p-3.5 sm:p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-rose-600 text-white shadow-xs animate-pulse">
            <Flame className="w-3.5 h-3.5 fill-amber-300 text-amber-300" />
          </span>
          <div>
            <span className="text-[11px] sm:text-xs font-black uppercase tracking-wider text-rose-700 block leading-none">
              Limited Time Offer — Ends In
            </span>
            <span className="text-[10px] font-medium text-slate-500 block mt-0.5">
              Valid until {formattedEnd}
            </span>
          </div>
        </div>

        {(savingsMinor > 0 || discountPercent) && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-600 text-white text-[11px] font-black shadow-xs">
            {savingsMinor > 0 ? `Save LKR ${formatPriceLKR(savingsMinor)}` : ''}
            {savingsMinor > 0 && discountPercent ? ' • ' : ''}
            {discountPercent ? `${discountPercent}% OFF` : ''}
          </span>
        )}
      </div>

      {/* 4-Box Live Digital Countdown */}
      <div className="grid grid-cols-4 gap-2 sm:gap-2.5">
        {[
          { label: 'DAYS', value: pad(remaining.days) },
          { label: 'HRS', value: pad(remaining.hours) },
          { label: 'MINS', value: pad(remaining.minutes) },
          { label: 'SECS', value: pad(remaining.seconds) },
        ].map((unit) => (
          <div
            key={unit.label}
            className="bg-gradient-to-b from-rose-600 to-red-700 text-white rounded-xl py-2 sm:py-2.5 px-1.5 text-center shadow-sm border border-rose-500/80"
          >
            <div className="text-lg sm:text-xl font-black font-mono leading-none tracking-tight text-white">
              {unit.value}
            </div>
            <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-rose-100 mt-1">
              {unit.label}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
