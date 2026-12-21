import React, { useState } from 'react';
import { CORRIDOR_FACTS, getWhatsAppBookingUrl } from '../data/schedule';

interface FooterProps {
  onOpenBooking: () => void;
}

export const Footer: React.FC<FooterProps> = ({ onOpenBooking }) => {
  const [policyView, setPolicyView] = useState<'none' | 'terms' | 'privacy' | 'cancellation'>('none');

  return (
    <footer className="bg-[#040812] text-slate-300 border-t border-white/10 w-full">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10 pt-14 sm:pt-16 pb-[max(3.5rem,env(safe-area-inset-bottom))] sm:pb-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-3">
            <a
              href="#home"
              className="font-display text-xl font-extrabold tracking-tight text-white inline-block"
            >
              Joshi <span className="text-[#FBBF24]">Couriers</span>
            </a>
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
              Daily morning parcel corridor between Jalna and Partur along {CORRIDOR_FACTS.highway} ({CORRIDOR_FACTS.distanceKm} km), operated directly by {CORRIDOR_FACTS.teamNames}.
            </p>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold text-white">Navigation</h3>
            <ul className="space-y-1 text-sm text-slate-400">
              <li><a href="#services" className="py-1.5 inline-block hover:text-white transition-colors">Services</a></li>
              <li><a href="#delivery-routes" className="py-1.5 inline-block hover:text-white transition-colors">Routes</a></li>
              <li><a href="#pricing" className="py-1.5 inline-block hover:text-white transition-colors">Pricing</a></li>
              <li><a href="#faq" className="py-1.5 inline-block hover:text-white transition-colors">FAQs</a></li>
              <li><a href="#contact" className="py-1.5 inline-block hover:text-white transition-colors">Contact</a></li>
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold text-white">Daily timetable</h3>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li className="flex justify-between gap-4">
                <span>Cutoff</span>
                <span className="font-mono text-slate-200 tabular-nums">{CORRIDOR_FACTS.bookingCutoff}</span>
              </li>
              <li className="flex justify-between gap-4">
                <span>Dispatch</span>
                <span className="font-mono text-slate-200 tabular-nums">{CORRIDOR_FACTS.dispatchWindow}</span>
              </li>
              <li className="flex justify-between gap-4">
                <span>Delivery</span>
                <span className="font-mono text-[#FBBF24] tabular-nums">{CORRIDOR_FACTS.deliveryWindow}</span>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold text-white">Book directly</h3>
            <ul className="space-y-1 text-sm text-slate-400">
              <li>
                <button
                  type="button"
                  onClick={onOpenBooking}
                  className="py-1.5 inline-block text-[#FBBF24] hover:underline underline-offset-4 font-semibold cursor-pointer"
                >
                  Book a Pickup
                </button>
              </li>
              <li>
                <a href={CORRIDOR_FACTS.phoneHref} className="py-1.5 inline-block font-mono hover:text-white transition-colors tabular-nums">
                  {CORRIDOR_FACTS.phoneDisplay}
                </a>
              </li>
              <li>
                <a
                  href={getWhatsAppBookingUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-1.5 inline-block hover:text-white transition-colors"
                >
                  WhatsApp Desk
                </a>
              </li>
            </ul>
          </div>
        </div>

        {policyView !== 'none' && (
          <div className="mt-8 pt-6 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-sm text-slate-300">
            <p className="leading-relaxed max-w-[75ch]">
              {policyView === 'terms'
                ? 'Service Terms: Maximum 25 kg per individual parcel or bundle across 9 NH-752I stops. Prohibited, flammable, hazardous, cold-chain perishable, or unsealed liquids are not accepted. Courier delivery fee (₹70 - ₹130 standard) is payable via Cash or UPI on delivery.'
                : policyView === 'privacy'
                ? 'Privacy Policy: Sender and recipient names, phone numbers, addresses, and checkpoint logs are collected solely to complete pickup, dispatch, and parcel status verification.'
                : 'Cancellation Policy: Bookings may be cancelled or modified free of charge before the 8:30 PM cutoff via phone or WhatsApp (+91 94040 40606).'}
            </p>
            <button
              type="button"
              onClick={() => setPolicyView('none')}
              className="text-sm font-semibold text-white hover:text-[#FBBF24] cursor-pointer shrink-0 self-start sm:self-auto"
            >
              Close
            </button>
          </div>
        )}

        <div className="mt-10 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 text-center sm:text-left">
          <p>
            &copy; {new Date().getFullYear()} {CORRIDOR_FACTS.businessName} · Jalna to Partur Daily Service
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
            <button
              type="button"
              onClick={() => setPolicyView((prev) => (prev === 'terms' ? 'none' : 'terms'))}
              className="min-h-[40px] sm:min-h-0 px-1 hover:text-slate-200 transition-colors cursor-pointer"
            >
              Service Terms
            </button>
            <button
              type="button"
              onClick={() =>
                setPolicyView((prev) => (prev === 'cancellation' ? 'none' : 'cancellation'))
              }
              className="min-h-[40px] sm:min-h-0 px-1 hover:text-slate-200 transition-colors cursor-pointer"
            >
              Cancellation Policy
            </button>
            <button
              type="button"
              onClick={() => setPolicyView((prev) => (prev === 'privacy' ? 'none' : 'privacy'))}
              className="min-h-[40px] sm:min-h-0 px-1 hover:text-slate-200 transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
