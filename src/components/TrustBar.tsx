import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { CORRIDOR_FACTS } from '../data/schedule';

export const TrustBar: React.FC = () => {
  return (
    <div className="w-full bg-white dark:bg-[#0D1629] border border-slate-200 dark:border-slate-800/90 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm shadow-sm">
      <div className="flex items-center gap-2.5 text-[#0038BD] dark:text-blue-400 font-extrabold">
        <ShieldCheck className="w-5 h-5 text-[#EF8E01] shrink-0" />
        <span>Trusted Local Corridor Service ({CORRIDOR_FACTS.teamNames})</span>
      </div>

      <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-4 gap-y-1 text-slate-700 dark:text-slate-300 font-semibold text-center">
        <span>Zero Central Sorting</span>
        <span className="text-[#EF8E01] font-bold" aria-hidden="true">·</span>
        <span>Hand-to-Hand Delivery</span>
        <span className="text-[#EF8E01] font-bold" aria-hidden="true">·</span>
        <span>Courier Fee via Cash / UPI on Delivery</span>
      </div>
    </div>
  );
};
