import React, { useCallback, useEffect, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { gsap, useGSAP } from '../lib/gsap';
import heroCorridorImage from '../assets/images/hero_maxximo_final_1797803683036.jpg';
import heroMobileImage from '../assets/images/hero_maxximo_mobile.jpg';
import { CORRIDOR_FACTS } from '../data/schedule';

interface HeroProps {
  onOpenBooking: () => void;
}

const HERO_FACTS = [
  {
    label: 'Booking cutoff',
    value: CORRIDOR_FACTS.bookingCutoff,
    note: 'Same-day Jalna pickup',
  },
  {
    label: 'Morning departure',
    value: CORRIDOR_FACTS.dispatchWindow,
    note: `Direct ${CORRIDOR_FACTS.highway} run`,
  },
  {
    label: 'Delivery window',
    value: CORRIDOR_FACTS.deliveryWindow,
    note: `Est. done ${CORRIDOR_FACTS.estimatedCompletion.toLowerCase()}`,
  },
  {
    label: 'Standard fare',
    value: CORRIDOR_FACTS.fareRange,
    note: `Up to ${CORRIDOR_FACTS.maxWeightKg} kg · Cash / UPI`,
  },
];

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const lerp = (a: number, b: number, t: number) => a + (b - a) * clamp(t, 0, 1);

function computeScrimAlpha(
  hx: number,
  hy: number,
  width: number,
  height: number
): number {
  const isDesktop = width >= 1024;
  let alpha = 0;

  if (isDesktop) {
    // Matches hidden lg:block left-to-right scrim
    const xr = width > 0 ? hx / width : 0;
    let leftAlpha = 0;
    if (xr <= 0.35) leftAlpha = lerp(0.92, 0.78, xr / 0.35);
    else if (xr <= 0.5) leftAlpha = lerp(0.78, 0.22, (xr - 0.35) / 0.15);
    else if (xr <= 0.6) leftAlpha = lerp(0.22, 0, (xr - 0.5) / 0.1);
    alpha = 1 - (1 - alpha) * (1 - leftAlpha);

    // Matches hidden lg:block bottom scrim
    const yFromBottom = height > 0 ? (height - hy) / height : 1;
    let bottomAlpha = 0;
    if (yFromBottom <= 0.15) bottomAlpha = lerp(0.84, 0.38, yFromBottom / 0.15);
    else if (yFromBottom <= 0.26)
      bottomAlpha = lerp(0.38, 0, (yFromBottom - 0.15) / 0.11);
    alpha = 1 - (1 - alpha) * (1 - bottomAlpha);
  } else {
    // Matches lg:hidden gentle top-to-bottom scrim for dedicated 9:16 portrait mobile hero
    const yr = height > 0 ? hy / height : 0;
    let mobileAlpha = 0;
    if (yr <= 0.34) mobileAlpha = lerp(0.58, 0.38, yr / 0.34);
    else if (yr <= 0.5) mobileAlpha = lerp(0.38, 0.08, (yr - 0.34) / 0.16);
    else if (yr <= 0.64) mobileAlpha = lerp(0.08, 0, (yr - 0.5) / 0.14);
    else if (yr <= 0.78) mobileAlpha = lerp(0, 0.22, (yr - 0.64) / 0.14);
    else mobileAlpha = lerp(0.22, 0.88, (yr - 0.78) / 0.22);
    alpha = 1 - (1 - alpha) * (1 - mobileAlpha);
  }

  // Matches top h-16 (64px) header edge fade
  if (hy <= 64) {
    const topAlpha = lerp(0.4, 0, hy / 64);
    alpha = 1 - (1 - alpha) * (1 - topAlpha);
  }

  return clamp(alpha, 0, 1);
}

function buildLetterShadow(luminance: number, isLightGoldText: boolean): string {
  // Ramp smoothly: minimal shadow over dark asphalt/scrim, crisp contour shadow over bright white van/sun
  const threshold = isLightGoldText ? 0.12 : 0.14;
  const span = isLightGoldText ? 0.48 : 0.5;
  const t = clamp((luminance - threshold) / span, 0, 1);
  // Ease-out curve so mid-bright areas like windows already get crisp separation
  const strength = Math.pow(t, 0.72);

  if (strength < 0.06) {
    return '0 1px 2px rgba(4, 8, 18, 0.22)';
  }

  const crispEdge = +(0.25 + strength * 0.74).toFixed(2);
  const tightDrop = +(0.28 + strength * 0.68).toFixed(2);
  const contourHalo = +(strength * 0.88).toFixed(2);
  const softLift = +(strength * 0.62).toFixed(2);

  const layers = [
    `0 0 1.5px rgba(2, 6, 16, ${crispEdge})`,
    `0 1px 3px rgba(2, 6, 16, ${tightDrop})`,
    `0 2px 7px rgba(2, 6, 16, ${contourHalo})`,
    `0 0 14px rgba(2, 6, 16, ${softLift})`,
  ];

  // Extra tight letter definition when overlapping bright white van paint / sunlit glass
  if (strength > 0.52) {
    const deepEdge = +((strength - 0.52) * 1.9).toFixed(2);
    layers.unshift(`0 0 1px rgba(0, 0, 0, ${clamp(deepEdge, 0, 0.96)})`);
    layers.push(`0 3px 18px rgba(2, 6, 16, ${clamp(strength * 0.55, 0, 0.55)})`);
  }

  return layers.join(', ');
}

interface AdaptiveWordsProps {
  text: string;
  tone?: 'white' | 'gold';
}

const AdaptiveWords: React.FC<AdaptiveWordsProps> = ({ text, tone = 'white' }) => {
  const words = text.split(' ');
  return (
    <>
      {words.map((word, index) => (
        <React.Fragment key={`${word}-${index}`}>
          <span
            data-adaptive-word={tone}
            className="transition-[text-shadow] duration-200"
            style={{ textShadow: '0 1px 3px rgba(2, 6, 16, 0.45)' }}
          >
            {word}
          </span>
          {index < words.length - 1 ? ' ' : null}
        </React.Fragment>
      ))}
    </>
  );
};

export const Hero: React.FC<HeroProps> = ({ onOpenBooking }) => {
  const heroRef = useRef<HTMLElement>(null);
  const desktopImgRef = useRef<HTMLImageElement>(null);
  const mobileImgRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const updateWordShadows = useCallback(() => {
    const heroEl = heroRef.current;
    const isDesktop = window.innerWidth >= 1024;
    const isTablet = window.innerWidth >= 640 && !isDesktop;
    const imgEl = isDesktop ? desktopImgRef.current : mobileImgRef.current;
    if (!heroEl || !imgEl || !imgEl.complete || imgEl.naturalWidth === 0) return;

    const heroRect = heroEl.getBoundingClientRect();
    if (heroRect.width === 0 || heroRect.height === 0) return;

    const wordNodes = heroEl.querySelectorAll<HTMLElement>('[data-adaptive-word]');

    if (!canvasRef.current) {
      canvasRef.current = document.createElement('canvas');
    }
    const canvas = canvasRef.current;
    const sampleMaxW = 320;
    const sampleScale = Math.min(1, sampleMaxW / imgEl.naturalWidth);
    const sw = Math.max(1, Math.round(imgEl.naturalWidth * sampleScale));
    const sh = Math.max(1, Math.round(imgEl.naturalHeight * sampleScale));

    if (canvas.width !== sw || canvas.height !== sh) {
      canvas.width = sw;
      canvas.height = sh;
    }

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    let imageData: Uint8ClampedArray;
    try {
      ctx.drawImage(imgEl, 0, 0, sw, sh);
      imageData = ctx.getImageData(0, 0, sw, sh).data;
    } catch {
      return;
    }

    // Replicate object-cover + object-[72%_52%] (mobile) / object-[72%_58%] (tablet) / object-[70%_62%] (desktop)
    const natW = imgEl.naturalWidth;
    const natH = imgEl.naturalHeight;
    const coverScale = Math.max(heroRect.width / natW, heroRect.height / natH);
    const drawW = natW * coverScale;
    const drawH = natH * coverScale;
    const posX = isDesktop ? 0.7 : 0.72;
    const posY = isDesktop ? 0.62 : isTablet ? 0.58 : 0.52;
    const offsetX = (heroRect.width - drawW) * posX;
    const offsetY = (heroRect.height - drawH) * posY;

    // Scrim RGB (#040812)
    const scrimR = 4 / 255;
    const scrimG = 8 / 255;
    const scrimB = 18 / 255;

    const sampleLuminance = (hx: number, hy: number): number => {
      const ix = (hx - offsetX) / coverScale;
      const iy = (hy - offsetY) / coverScale;
      const px = clamp(Math.round(ix * sampleScale), 0, sw - 1);
      const py = clamp(Math.round(iy * sampleScale), 0, sh - 1);
      const idx = (py * sw + px) * 4;

      const rImg = imageData[idx] / 255;
      const gImg = imageData[idx + 1] / 255;
      const bImg = imageData[idx + 2] / 255;

      const a = computeScrimAlpha(hx, hy, heroRect.width, heroRect.height);
      const r = rImg * (1 - a) + scrimR * a;
      const g = gImg * (1 - a) + scrimG * a;
      const b = bImg * (1 - a) + scrimB * a;

      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };

    wordNodes.forEach((node) => {
      const rect = node.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const x0 = rect.left - heroRect.left;
      const y0 = rect.top - heroRect.top;
      const x1 = x0 + rect.width;
      const y1 = y0 + rect.height;

      const samples: number[] = [];
      const xSteps = 4;
      const ySteps = 3;
      for (let yi = 0; yi < ySteps; yi++) {
        const hy = y0 + (y1 - y0) * (yi / (ySteps - 1));
        for (let xi = 0; xi < xSteps; xi++) {
          const hx = x0 + (x1 - x0) * (xi / (xSteps - 1));
          samples.push(sampleLuminance(hx, hy));
        }
      }

      samples.sort((a, b) => a - b);
      const avg = samples.reduce((sum, val) => sum + val, 0) / samples.length;
      const peak = samples[Math.min(samples.length - 1, Math.floor(samples.length * 0.85))];
      const effectiveLuminance = 0.4 * avg + 0.6 * peak;

      const isGold = node.dataset.adaptiveWord === 'gold';
      node.style.textShadow = buildLetterShadow(effectiveLuminance, isGold);
    });
  }, []);

  const scheduleUpdate = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      updateWordShadows();
    });
  }, [updateWordShadows]);

  useEffect(() => {
    scheduleUpdate();

    const heroEl = heroRef.current;
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' && heroEl
        ? new ResizeObserver(() => scheduleUpdate())
        : null;
    if (resizeObserver && heroEl) {
      resizeObserver.observe(heroEl);
    }

    window.addEventListener('resize', scheduleUpdate, { passive: true });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => scheduleUpdate()).catch(() => {});
    }

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, [scheduleUpdate]);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.jc-hero-rise', {
          y: 16,
          stagger: 0.07,
          duration: 0.55,
          ease: 'power3.out',
          clearProps: 'transform',
          onComplete: scheduleUpdate,
        });
      });
    },
    { scope: heroRef }
  );

  return (
    <section
      id="home"
      ref={heroRef}
      className="relative w-full overflow-hidden bg-[#060B16] text-white"
    >
      {/* Full-bleed dawn corridor photograph: portrait 9:16 on mobile/tablet, landscape on desktop */}
      <div className="absolute inset-0 bg-[#040812]" aria-hidden="true">
        <img
          ref={mobileImgRef}
          src={heroMobileImage}
          alt="Joshi Couriers white Mahindra Maxximo minivan driving from Jalna to Partur at sunrise"
          referrerPolicy="no-referrer"
          loading="eager"
          onLoad={scheduleUpdate}
          className="lg:hidden w-full h-full object-cover object-[72%_52%] sm:object-[72%_58%] opacity-100"
        />
        <img
          ref={desktopImgRef}
          src={heroCorridorImage}
          alt="Joshi Couriers white Mahindra Maxximo minivan driving from Jalna to Partur at sunrise"
          referrerPolicy="no-referrer"
          loading="eager"
          onLoad={scheduleUpdate}
          className="hidden lg:block w-full h-full object-cover object-[70%_62%] opacity-100"
        />
        {/* Mobile/tablet gentle vertical scrim: preserves dark sky readability and leaves sunrise + van vivid */}
        <div className="lg:hidden absolute inset-0 bg-[linear-gradient(to_bottom,rgba(4,8,18,0.58)_0%,rgba(4,8,18,0.38)_34%,rgba(4,8,18,0.08)_50%,rgba(4,8,18,0)_64%,rgba(4,8,18,0.22)_78%,rgba(4,8,18,0.88)_100%)]" />
        {/* Desktop left-edge text contrast scrim that clears completely before the van */}
        <div className="hidden lg:block absolute inset-0 bg-[linear-gradient(to_right,rgba(4,8,18,0.92)_0%,rgba(4,8,18,0.78)_35%,rgba(4,8,18,0.22)_50%,rgba(4,8,18,0)_60%)]" />
        {/* Desktop subtle bottom fade only behind the 4-column schedule strip */}
        <div className="hidden lg:block absolute inset-0 bg-[linear-gradient(to_top,rgba(4,8,18,0.84)_0%,rgba(4,8,18,0.38)_15%,rgba(4,8,18,0)_26%)]" />
        {/* Light top edge scrim for seamless transition from sticky header */}
        <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#040812]/40 to-transparent" />
      </div>

      {/* Primary Hero Content */}
      <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10 pt-7 sm:pt-12 lg:pt-28 pb-6 sm:pb-10 lg:pb-20 min-h-[calc(100dvh-64px)] lg:min-h-0 flex flex-col justify-between lg:block">
        <div className="max-w-2xl">
          <p className="jc-hero-rise text-xs sm:text-sm font-semibold text-sky-200 tracking-wide mb-3 sm:mb-4 lg:mb-5">
            <AdaptiveWords
              text={`Direct Jalna to Partur courier · ${CORRIDOR_FACTS.highway} · ${CORRIDOR_FACTS.distanceKm} km · ${CORRIDOR_FACTS.stopsCount} stops`}
            />
          </p>

          <h1 className="jc-hero-rise font-display text-[clamp(2.05rem,5.4vw,4.3rem)] font-extrabold tracking-[-0.03em] leading-[1.06] sm:leading-[1.05] text-white text-balance">
            <AdaptiveWords text="Jalna to Partur." />
            <br />
            <span className="text-[#FCD34D]">
              <AdaptiveWords text="Delivered before markets open." tone="gold" />
            </span>
          </h1>

          <p className="jc-hero-rise mt-3 sm:mt-5 lg:mt-6 text-[15px] sm:text-lg text-slate-100 leading-relaxed max-w-[56ch]">
            <AdaptiveWords text="Confirm bookings in Jalna" />{' '}
            <strong className="font-bold text-white">
              <AdaptiveWords text={CORRIDOR_FACTS.bookingCutoff.toLowerCase()} />
            </strong>{' '}
            <AdaptiveWords text="for next-morning handover between" />{' '}
            <strong className="font-bold text-white tabular-nums">
              <AdaptiveWords text={CORRIDOR_FACTS.deliveryWindow} />
            </strong>
            <AdaptiveWords
              text={`. Built for retail shops, pharmacies, auto spares, and parcels up to ${CORRIDOR_FACTS.maxWeightKg} kg per piece.`}
            />
          </p>

          <div className="jc-hero-rise mt-5 sm:mt-7 lg:mt-9 space-y-2.5 lg:space-y-3.5">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 lg:gap-y-3">
              <button
                type="button"
                onClick={onOpenBooking}
                id="hero-book-pickup-btn"
                className="group hover-gleam w-full sm:w-auto min-h-[50px] sm:min-h-[54px] lg:min-h-[58px] px-6 sm:px-9 py-3 lg:py-3.5 rounded-xl bg-[#EF8E01] hover:bg-[#D88001] active:scale-[0.98] text-[#050A14] font-extrabold text-base sm:text-lg shadow-[0_10px_28px_rgba(239,142,1,0.28)] hover:shadow-[0_14px_34px_rgba(239,142,1,0.38)] inline-flex items-center justify-center gap-2.5 transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#040812] focus-visible:ring-[#EF8E01]"
              >
                <span>Book a Pickup Now</span>
                <ArrowRight className="w-5 h-5 stroke-[2.75] transition-transform duration-150 group-hover:translate-x-1" />
              </button>

              <a
                href="#pricing"
                className="min-h-[44px] inline-flex items-center gap-1.5 text-sm sm:text-base font-semibold text-white hover:text-[#FCD34D] underline decoration-white/60 underline-offset-4 hover:decoration-[#FCD34D] transition-colors whitespace-nowrap"
              >
                <span>
                  <AdaptiveWords text="Check rates & stops" />
                </span>
                <ArrowRight className="w-4 h-4 drop-shadow-[0_1px_4px_rgba(2,6,16,0.85)]" />
              </a>
            </div>

            <p className="text-xs sm:text-sm font-medium text-slate-200">
              <AdaptiveWords text="No advance fee · Pay courier charge on delivery via Cash or UPI" />
            </p>
          </div>
        </div>

        {/* Breathing window on mobile/tablet so the sunrise and white van stay clearly visible between copy and schedule strip */}
        <div className="lg:hidden flex-1 min-h-[210px] sm:min-h-[260px]" aria-hidden="true" />

        {/* Full-Width Hairline Operational Facts Strip */}
        <div className="jc-hero-rise pt-4 sm:pt-5 lg:pt-7 lg:mt-28 border-t border-white/25 grid grid-cols-2 lg:grid-cols-4 gap-x-5 sm:gap-x-8 gap-y-4 sm:gap-y-5 lg:gap-y-6">
          {HERO_FACTS.map((fact) => (
            <div key={fact.label} className="space-y-1">
              <p className="text-xs font-semibold text-slate-100">
                <AdaptiveWords text={fact.label} />
              </p>
              <p className="font-display text-base sm:text-xl font-bold text-white tabular-nums tracking-tight">
                <AdaptiveWords text={fact.value} />
              </p>
              <p className="text-xs font-medium text-slate-200">
                <AdaptiveWords text={fact.note} />
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

