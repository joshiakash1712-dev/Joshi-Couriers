import React from 'react';
import { Calendar } from 'lucide-react';
import { CORRIDOR_FACTS } from '../data/schedule';

export const NoticeBar: React.FC = () => {
  return (
    <div className="w-full bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200/90 dark:border-blue-900/60 rounded-xl sm:rounded-2xl p-3.5 sm:p-4 flex items-center gap-3 text-xs sm:text-sm font-medium text-[#0038BD] dark:text-blue-300">
      <Calendar
        className="w-4 h-4 sm:w-5 sm:h-5 text-[#0038BD] dark:text-blue-400 shrink-0"
        strokeWidth={2.2}
      />
      <span className="min-w-0">
        Bookings confirmed in Jalna {CORRIDOR_FACTS.bookingCutoff.toLowerCase()} are dispatched tomorrow morning ({CORRIDOR_FACTS.dispatchWindow}) for delivery between {CORRIDOR_FACTS.deliveryWindow}.
      </span>
    </div>
  );
};
