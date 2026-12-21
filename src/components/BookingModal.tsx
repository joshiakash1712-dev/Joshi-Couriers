import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  MessageCircle,
  Phone,
  CheckCircle2,
  MapPin,
  Package,
  ShieldCheck,
  ArrowRightLeft,
  ArrowRight,
  ArrowLeft,
  Lock,
  Loader2,
  Check,
  Clock,
  FileText,
  Pill,
  ShoppingBag,
  Wrench,
  Box,
  Edit3,
  AlertCircle,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { PickupFormData } from '../types';
import { ROUTE_LOCATIONS } from '../data/locations';
import { LocationSearchSelect } from './LocationSearchSelect';
import { useAuthParcel } from '../context/AuthParcelContext';
import { useToast } from '../hooks/useToast';
import { useBodyScrollLock, useModalScrollForwarding } from '../hooks/useBodyScrollLock';
import { mapGoogleAuthError } from '../lib/authErrors';
import {
  CORRIDOR_FACTS,
  PARCEL_RULES_SUMMARY,
  computeStandardCorridorFare,
} from '../data/schedule';

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialFromId?: string;
  initialToId?: string;
  onViewMyParcels?: () => void;
  onOpenAuth?: () => void;
}

type BookingStep = 1 | 2 | 3 | 4;

const WIZARD_STEPS: Array<{ id: BookingStep; label: string; title: string }> = [
  { id: 1, label: 'Route', title: 'Select pickup & delivery route' },
  { id: 2, label: 'Details', title: 'Sender & receiver information' },
  { id: 3, label: 'Parcel', title: 'Contents, weight & fare estimate' },
  { id: 4, label: 'Review', title: 'Confirm your pickup booking' },
];

const POPULAR_ROUTES = [
  { from: 'jalna', to: 'partur', fromLabel: 'Jalna', toLabel: 'Partur' },
  { from: 'jalna', to: 'watur-phata', fromLabel: 'Jalna', toLabel: 'Watur Phata' },
  { from: 'jalna', to: 'watur', fromLabel: 'Jalna', toLabel: 'Watur' },
  { from: 'jalna', to: 'viregaon', fromLabel: 'Jalna', toLabel: 'Viregaon' },
  { from: 'jalna', to: 'ramnagar', fromLabel: 'Jalna', toLabel: 'Ramnagar' },
  { from: 'watur-phata', to: 'partur', fromLabel: 'Watur Phata', toLabel: 'Partur' },
];

const PARCEL_TYPE_OPTIONS = [
  {
    value: 'Documents / Legal Papers',
    label: 'Documents / Legal Papers',
    hint: 'Envelopes, bills, files',
    baseFare: 70,
    icon: FileText,
  },
  {
    value: 'Medicines / Medical Samples',
    label: 'Medicines / Medical Samples',
    hint: 'Sealed ambient carry',
    baseFare: 75,
    icon: Pill,
  },
  {
    value: 'Retail & Wholesale Bundles (Garments / Goods)',
    label: 'Retail & Wholesale Bundles (Garments / Goods)',
    hint: 'Shop stock & cloth sacks',
    baseFare: 80,
    icon: ShoppingBag,
  },
  {
    value: 'Auto / Machinery Spare Parts',
    label: 'Auto / Machinery Spare Parts',
    hint: 'Tools, tractor & hardware parts',
    baseFare: 100,
    icon: Wrench,
  },
  {
    value: 'General Box / Other',
    label: 'General Box / Other',
    hint: 'Standard sealed cartons',
    baseFare: 70,
    icon: Box,
  },
];

const WEIGHT_OPTIONS = [
  { value: 'Under 1 kg (Light)', label: 'Under 1 kg', tag: 'Light' },
  { value: '1 to 3 kg (Medium)', label: '1 to 3 kg', tag: 'Medium' },
  { value: '3 to 5 kg (Standard)', label: '3 to 5 kg', tag: 'Standard' },
  { value: '5 to 15 kg (Heavy)', label: '5 to 15 kg', tag: 'Heavy' },
  { value: '15 to 25 kg (Bulk/Commercial)', label: '15 to 25 kg', tag: 'Bulk' },
];

export const BookingModal: React.FC<BookingModalProps> = ({
  isOpen,
  onClose,
  initialFromId = 'jalna',
  initialToId = 'partur',
  onViewMyParcels,
  onOpenAuth,
}) => {
  const { currentUser, createParcelBooking, signInWithGoogle } = useAuthParcel();
  const toast = useToast();
  const backdropRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  useBodyScrollLock(isOpen);
  useModalScrollForwarding(backdropRef, isOpen);

  const [currentStep, setCurrentStep] = useState<BookingStep>(1);
  const [maxVisitedStep, setMaxVisitedStep] = useState<BookingStep>(1);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [createdParcelId, setCreatedParcelId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const googleSignInLockRef = useRef(false);
  const submitLockRef = useRef(false);

  const [formData, setFormData] = useState<PickupFormData>({
    fromLocationId: initialFromId,
    toLocationId: initialToId,
    senderName: '',
    senderPhone: '',
    pickupAddress: '',
    receiverName: '',
    receiverPhone: '',
    deliveryAddress: '',
    parcelType: 'Documents / Legal Papers',
    weightCategory: 'Under 1 kg (Light)',
    notes: '',
  });

  // Autofill sender details if logged in
  useEffect(() => {
    if (currentUser) {
      setFormData((prev) => ({
        ...prev,
        senderName: prev.senderName || currentUser.name,
        senderPhone: prev.senderPhone || currentUser.phone,
        pickupAddress: prev.pickupAddress || currentUser.defaultAddress,
      }));
    }
  }, [currentUser, isOpen]);

  // Handle ESC key to close modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Sync route presets and reset wizard whenever modal opens/closes
  useEffect(() => {
    if (isOpen) {
      setFormError(null);
      setCurrentStep(1);
      setMaxVisitedStep(1);
      setDirection(1);
      setFormData((prev) => ({
        ...prev,
        fromLocationId: initialFromId,
        toLocationId: initialToId,
      }));
    } else {
      setSubmitted(false);
      setCreatedParcelId(null);
      setFormError(null);
      setCurrentStep(1);
      setMaxVisitedStep(1);
      submitLockRef.current = false;
    }
  }, [isOpen, initialFromId, initialToId]);

  // Reset scroll position to top when changing step
  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [currentStep, submitted]);

  const fromLocation =
    ROUTE_LOCATIONS.find((l) => l.id === formData.fromLocationId) || ROUTE_LOCATIONS[0];
  const toLocation =
    ROUTE_LOCATIONS.find((l) => l.id === formData.toLocationId) ||
    ROUTE_LOCATIONS[ROUTE_LOCATIONS.length - 1];

  const handleSwapLocations = () => {
    setFormError(null);
    setFormData((prev) => ({
      ...prev,
      fromLocationId: prev.toLocationId,
      toLocationId: prev.fromLocationId,
    }));
  };

  const calculateDistance = () => {
    return Math.abs(toLocation.distanceKm - fromLocation.distanceKm) || 15;
  };

  const getEstimatedFee = () => {
    return computeStandardCorridorFare(formData.parcelType, formData.weightCategory);
  };

  const validateStep = (step: BookingStep): string | null => {
    if (step === 1) {
      if (formData.fromLocationId === formData.toLocationId) {
        return 'Pickup stop and delivery destination must be different locations.';
      }
      return null;
    }

    if (step === 2) {
      if (!formData.senderName.trim()) {
        return 'Please enter the sender name or business name.';
      }
      const phoneDigits = (formData.senderPhone || '').replace(/\D/g, '');
      if (phoneDigits.length < 10) {
        return 'Please enter a valid 10-digit sender phone or WhatsApp number.';
      }
      if (!formData.pickupAddress.trim()) {
        return `Please enter the pickup address or landmark in ${fromLocation.name}.`;
      }
      const receiverDigits = (formData.receiverPhone || '').replace(/\D/g, '');
      if (formData.receiverPhone && formData.receiverPhone.trim() && receiverDigits.length < 10) {
        return 'Please enter a valid 10-digit receiver number, or leave it blank.';
      }
      return null;
    }

    return null;
  };

  const goToStep = (target: BookingStep) => {
    if (target === currentStep) return;

    if (target > currentStep) {
      // Validate every step between currentStep and target
      for (let s = currentStep; s < target; s += 1) {
        const err = validateStep(s as BookingStep);
        if (err) {
          setFormError(err);
          setCurrentStep(s as BookingStep);
          return;
        }
      }
    }

    setFormError(null);
    setDirection(target > currentStep ? 1 : -1);
    setCurrentStep(target);
    if (target > maxVisitedStep) {
      setMaxVisitedStep(target);
    }
  };

  const handleNext = () => {
    const err = validateStep(currentStep);
    if (err) {
      setFormError(err);
      return;
    }
    setFormError(null);
    if (currentStep < 4) {
      const next = (currentStep + 1) as BookingStep;
      setDirection(1);
      setCurrentStep(next);
      if (next > maxVisitedStep) {
        setMaxVisitedStep(next);
      }
    }
  };

  const handleBack = () => {
    setFormError(null);
    if (currentStep > 1) {
      setDirection(-1);
      setCurrentStep((currentStep - 1) as BookingStep);
    }
  };

  const generateWhatsAppUrl = (trackingId?: string | null) => {
    const text =
      `*New Parcel Pickup Request - ${CORRIDOR_FACTS.businessName}*` +
      (trackingId ? ` [%23${trackingId}]` : '') +
      `%0A%0A` +
      `Pickup Point: ${fromLocation.name} (${fromLocation.marathiName}) [PIN: ${fromLocation.pincode}]%0A` +
      `Delivery Destination: ${toLocation.name} (${toLocation.marathiName}) [PIN: ${toLocation.pincode}]%0A` +
      `Route: ${CORRIDOR_FACTS.highway} Jalna-Partur corridor (~${calculateDistance()} km)%0A%0A` +
      `Sender Name: ${formData.senderName || 'Customer'}%0A` +
      `Sender Phone: ${formData.senderPhone || 'Not provided'}%0A` +
      `Pickup Address in ${fromLocation.name}: ${formData.pickupAddress || 'To be shared on call'}%0A%0A` +
      (formData.receiverName ? `Receiver Name: ${formData.receiverName}%0A` : '') +
      (formData.receiverPhone ? `Receiver Phone: ${formData.receiverPhone}%0A` : '') +
      (formData.deliveryAddress
        ? `Drop Address in ${toLocation.name}: ${formData.deliveryAddress}%0A`
        : '') +
      `Contents: ${formData.parcelType}%0A` +
      `Weight Bracket: ${formData.weightCategory}%0A` +
      `Est. Courier Fee: ₹${getEstimatedFee()} (Pay Courier Charges on Delivery)%0A` +
      (formData.notes ? `Special Instructions: ${formData.notes}%0A` : '') +
      `%0APlease confirm pickup before ${CORRIDOR_FACTS.bookingCutoff}.`;
    return `${CORRIDOR_FACTS.whatsappBaseUrl}?text=${text}`;
  };

  const handleQuickGoogleSignIn = async () => {
    if (googleSignInLockRef.current || isSigningIn) return;
    googleSignInLockRef.current = true;
    setIsSigningIn(true);
    try {
      await signInWithGoogle();
      setFormError(null);
      toast.success('Signed in. You can now confirm your parcel booking.', {
        title: 'Account Verified',
        duration: 3500,
      });
    } catch (err: any) {
      const mapped = mapGoogleAuthError(err);
      toast.error(mapped.message, {
        title: mapped.title,
      });
    } finally {
      googleSignInLockRef.current = false;
      setIsSigningIn(false);
    }
  };

  const handleConfirmBooking = async () => {
    if (submitLockRef.current || isSubmitting) return;
    setFormError(null);

    const step1Err = validateStep(1);
    if (step1Err) {
      setFormError(step1Err);
      setDirection(-1);
      setCurrentStep(1);
      return;
    }

    const step2Err = validateStep(2);
    if (step2Err) {
      setFormError(step2Err);
      setDirection(-1);
      setCurrentStep(2);
      return;
    }

    if (!currentUser) {
      const msg = 'Please sign in to save your parcel booking in your account.';
      setFormError(msg);
      toast.error(msg, {
        title: 'Sign In Required',
      });
      if (onOpenAuth) onOpenAuth();
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);
    try {
      const fee = getEstimatedFee();
      const created = await createParcelBooking(formData, fee);
      setCreatedParcelId(created.id);

      toast.success(
        `Pickup request for parcel ${created.id} saved for morning dispatch from ${fromLocation.name} to ${toLocation.name}.`,
        {
          title: 'Pickup Request Confirmed',
          duration: 7000,
          meta: {
            trackingId: created.id,
            route: `${fromLocation.name} to ${toLocation.name}`,
            fee,
          },
          action: onViewMyParcels
            ? {
                label: 'View in My Parcels',
                onClick: () => {
                  onClose();
                  onViewMyParcels();
                },
              }
            : undefined,
        }
      );

      setSubmitted(true);
    } catch (err: any) {
      if (err?.message === 'AUTH_REQUIRED') {
        const msg = 'Please sign in to save your parcel booking.';
        setFormError(msg);
        toast.error(msg, {
          title: 'Authentication Required',
        });
        if (onOpenAuth) onOpenAuth();
      } else {
        const msg =
          err?.message ||
          'Could not save your parcel booking. Please check your connection and try again.';
        setFormError(msg);
        toast.error(msg, {
          title: 'Booking Save Failed',
        });
      }
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (currentStep < 4) {
      handleNext();
      return;
    }
    handleConfirmBooking();
  };

  const fee = getEstimatedFee();
  const distanceKm = calculateDistance();
  const progressPercent = (currentStep / 4) * 100;
  const activeStepMeta = WIZARD_STEPS[currentStep - 1];
  const hasReceiverDetails = Boolean(
    formData.receiverName?.trim() ||
      formData.receiverPhone?.trim() ||
      formData.deliveryAddress?.trim()
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={backdropRef}
          key="booking-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 overflow-hidden overscroll-none touch-none bg-[#040812]/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-6 min-h-[100dvh]"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            key="booking-modal-card"
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-modal="true"
            aria-label="Book Parcel Pickup"
            className="relative w-full max-w-xl bg-white dark:bg-[#0B1221] rounded-t-2xl sm:rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800/90 overflow-hidden flex flex-col max-h-[94dvh] sm:max-h-[90dvh] touch-auto"
          >
            {/* Modal Header */}
            <div className="bg-[#081226] border-b border-white/10 text-white px-5 pt-4 pb-3.5 sm:px-6 sm:pt-5 sm:pb-4 pr-16 relative shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="absolute top-3.5 right-3.5 text-slate-300 hover:text-white active:text-white p-2 rounded-lg hover:bg-white/10 active:bg-white/20 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-2 text-[11px] font-bold text-[#FBBF24] uppercase tracking-wider mb-0.5">
                <Package className="w-3.5 h-3.5 shrink-0" />
                <span>Next-Morning Corridor Booking</span>
              </div>
              <h3 className="font-display text-lg sm:text-xl font-bold tracking-tight text-white">
                {submitted ? 'Booking Saved' : 'Book a Pickup'}
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">
                {submitted
                  ? 'Your dispatch record is confirmed for tomorrow morning.'
                  : `${CORRIDOR_FACTS.bookingCutoff} cutoff for ${CORRIDOR_FACTS.deliveryWindow} delivery · Pay on delivery`}
              </p>
            </div>

            {/* Step Progress Navigation Bar (hidden on success screen) */}
            {!submitted && (
              <div className="bg-[#0A162E] border-b border-white/10 shrink-0 relative">
                <nav
                  aria-label="Booking steps"
                  className="px-3 sm:px-6 py-2.5 grid grid-cols-4 gap-1 sm:gap-2"
                >
                  {WIZARD_STEPS.map((step) => {
                    const isActive = currentStep === step.id;
                    const isCompleted = currentStep > step.id;
                    const canJump =
                      isCompleted || step.id === currentStep || step.id <= maxVisitedStep;

                    return (
                      <button
                        key={step.id}
                        type="button"
                        onClick={() => {
                          if (canJump || step.id === currentStep + 1) {
                            goToStep(step.id);
                          }
                        }}
                        aria-current={isActive ? 'step' : undefined}
                        className={`flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 px-1.5 sm:px-2.5 py-2 rounded-lg transition-colors min-h-[40px] ${
                          isActive
                            ? 'bg-white/10 text-white cursor-default'
                            : isCompleted
                            ? 'text-emerald-300 hover:bg-white/[0.06] cursor-pointer'
                            : canJump
                            ? 'text-slate-300 hover:bg-white/[0.06] cursor-pointer'
                            : 'text-slate-500 cursor-pointer hover:text-slate-300'
                        }`}
                      >
                        <span
                          className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 transition-colors ${
                            isActive
                              ? 'bg-[#EF8E01] text-[#060B16]'
                              : isCompleted
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50'
                              : 'bg-white/10 text-slate-400'
                          }`}
                        >
                          {isCompleted ? <Check className="w-3 h-3 stroke-[3]" /> : step.id}
                        </span>
                        <span className="text-[11px] sm:text-xs font-semibold whitespace-nowrap truncate">
                          {step.label}
                        </span>
                      </button>
                    );
                  })}
                </nav>

                {/* Thin progress hairline */}
                <div className="h-[2px] w-full bg-white/10 overflow-hidden">
                  <motion.div
                    className="h-full bg-[#EF8E01]"
                    initial={false}
                    animate={{ width: `${progressPercent}%` }}
                    transition={{ duration: 0.25, ease: 'easeOut' }}
                  />
                </div>
              </div>
            )}

            <AnimatePresence mode="wait">
              {submitted ? (
                <motion.div
                  key="booking-success-view"
                  ref={scrollAreaRef}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                  data-modal-scroll="true"
                  className="p-5 sm:p-7 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center space-y-5 flex-1 overflow-y-auto overscroll-contain"
                >
                  <motion.div
                    initial={{ scale: 0.85 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                    className="w-16 h-16 mx-auto bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 text-emerald-600 dark:text-emerald-400 rounded-xl flex items-center justify-center"
                  >
                    <CheckCircle2 className="w-8 h-8" />
                  </motion.div>

                  <div>
                    <div className="inline-flex items-center gap-1.5 bg-blue-50 dark:bg-[#0B3D91]/30 text-[#0B3D91] dark:text-blue-200 px-3.5 py-1 rounded-lg text-xs font-mono font-bold mb-2 border border-blue-200/80 dark:border-blue-500/30">
                      <Package className="w-3.5 h-3.5 text-[#0B3D91] dark:text-[#FBBF24]" />
                      <span>Tracking ID: {createdParcelId || 'JC-REGISTERED'}</span>
                    </div>
                    <h4 className="font-display text-2xl font-bold tracking-tight text-[#0B1324] dark:text-slate-100">
                      Pickup Request Confirmed
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
                      Saved under your account for next-morning corridor dispatch.
                    </p>
                  </div>

                  <div className="bg-[#F6F8FB] dark:bg-[#081226] rounded-xl text-xs text-slate-700 dark:text-slate-300 text-left divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800">
                    <div className="px-4 py-3 flex items-center justify-between gap-3">
                      <span className="text-slate-500 dark:text-slate-400">Route</span>
                      <span className="font-semibold text-[#0B1324] dark:text-white inline-flex items-center gap-1.5">
                        {fromLocation.name}
                        <ArrowRight className="w-3 h-3 text-[#EF8E01]" />
                        {toLocation.name}
                        <span className="text-slate-500 dark:text-slate-400 font-normal">
                          (~{distanceKm} km)
                        </span>
                      </span>
                    </div>
                    <div className="px-4 py-3 flex items-center justify-between gap-3">
                      <span className="text-slate-500 dark:text-slate-400">Delivery Window</span>
                      <span className="font-semibold text-[#0B1324] dark:text-white">
                        {CORRIDOR_FACTS.deliveryWindow}
                      </span>
                    </div>
                    <div className="px-4 py-3 flex items-start justify-between gap-3">
                      <span className="text-slate-500 dark:text-slate-400 shrink-0">Sender</span>
                      <span className="font-semibold text-[#0B1324] dark:text-white text-right">
                        {formData.senderName || 'Customer'} ({formData.senderPhone})
                      </span>
                    </div>
                    <div className="px-4 py-3 flex items-start justify-between gap-3">
                      <span className="text-slate-500 dark:text-slate-400 shrink-0">Receiver</span>
                      <span className="font-semibold text-[#0B1324] dark:text-white text-right">
                        {formData.receiverName
                          ? `${formData.receiverName}${formData.receiverPhone ? ` (${formData.receiverPhone})` : ''}`
                          : 'To be confirmed on call'}
                      </span>
                    </div>
                    <div className="px-4 py-3 flex items-center justify-between gap-3">
                      <span className="text-slate-500 dark:text-slate-400">Courier Fee</span>
                      <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                        ₹{fee} · Cash / UPI on delivery
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2.5 pt-1">
                    <a
                      href={generateWhatsAppUrl(createdParcelId)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-3 px-4 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 active:bg-emerald-900 rounded-lg flex items-center justify-center gap-2 transition-colors min-h-[46px]"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Send Dispatch Copy on WhatsApp</span>
                    </a>

                    <div className="flex flex-col sm:flex-row gap-2.5">
                      {onViewMyParcels && (
                        <button
                          type="button"
                          onClick={() => {
                            setSubmitted(false);
                            onClose();
                            onViewMyParcels();
                          }}
                          className="w-full py-3 px-4 text-xs font-bold text-white bg-[#0B3D91] hover:bg-[#082F70] active:bg-[#062254] rounded-lg flex items-center justify-center gap-1.5 transition-colors min-h-[44px] cursor-pointer"
                        >
                          <Package className="w-4 h-4" />
                          <span>View in My Parcels</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setSubmitted(false);
                          onClose();
                        }}
                        className={`w-full py-3 px-4 text-xs font-bold rounded-lg transition-colors min-h-[44px] cursor-pointer ${
                          onViewMyParcels
                            ? 'text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-[#0C1426] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80'
                            : 'text-[#060B16] bg-[#EF8E01] hover:bg-[#D88001] active:bg-[#C07200]'
                        }`}
                      >
                        Done
                      </button>
                    </div>
                  </div>
                </motion.div>
              ) : (
                <form
                  key="booking-wizard-form"
                  onSubmit={handleFormSubmit}
                  className="flex flex-col flex-1 min-h-0"
                >
                  {/* Scrollable Step Body */}
                  <div
                    ref={scrollAreaRef}
                    data-modal-scroll="true"
                    className="flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6 sm:py-6 text-left"
                  >
                    {/* Step Heading */}
                    <div className="mb-4 flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#9A5200] dark:text-[#FBBF24]">
                          Step {currentStep} of 4
                        </span>
                        <h4 className="font-display text-base sm:text-lg font-bold text-[#0B1324] dark:text-white leading-snug">
                          {activeStepMeta.title}
                        </h4>
                      </div>
                    </div>

                    <AnimatePresence mode="wait" custom={direction}>
                      <motion.div
                        key={`step-${currentStep}`}
                        custom={direction}
                        initial={{ opacity: 0, x: direction * 18 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: direction * -18 }}
                        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                      >
                        {/* STEP 1: ROUTE */}
                        {currentStep === 1 && (
                          <div className="space-y-5">
                            <div className="flex items-center justify-end -mb-3">
                              <button
                                type="button"
                                onClick={handleSwapLocations}
                                className="text-xs font-bold text-[#0B3D91] dark:text-blue-300 hover:text-[#082F70] dark:hover:text-blue-100 flex items-center gap-1.5 bg-[#F6F8FB] dark:bg-[#081226] px-3 py-1.5 min-h-[38px] sm:min-h-[34px] rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                title="Swap Pickup and Delivery Locations"
                              >
                                <ArrowRightLeft className="w-3.5 h-3.5 text-[#9A5200] dark:text-[#FBBF24]" />
                                <span>Swap route</span>
                              </button>
                            </div>

                            <div className="space-y-3.5">
                              <LocationSearchSelect
                                id="booking-pickup-location"
                                label="Pickup From"
                                value={formData.fromLocationId}
                                onChange={(locId) => {
                                  setFormError(null);
                                  setFormData((prev) => ({ ...prev, fromLocationId: locId }));
                                }}
                                excludeId={formData.toLocationId}
                                required
                              />

                              <LocationSearchSelect
                                id="booking-delivery-destination"
                                label="Deliver To"
                                value={formData.toLocationId}
                                onChange={(locId) => {
                                  setFormError(null);
                                  setFormData((prev) => ({ ...prev, toLocationId: locId }));
                                }}
                                excludeId={formData.fromLocationId}
                                required
                              />
                            </div>

                            {/* Popular Route Pairs */}
                            <div className="pt-1 border-t border-slate-200 dark:border-slate-800">
                              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-2.5 mt-3">
                                Popular Corridor Pairs
                              </span>
                              <div className="flex flex-wrap gap-2">
                                {POPULAR_ROUTES.map((pair) => {
                                  const isSelected =
                                    formData.fromLocationId === pair.from &&
                                    formData.toLocationId === pair.to;
                                  return (
                                    <button
                                      key={`${pair.from}-${pair.to}`}
                                      type="button"
                                      onClick={() => {
                                        setFormError(null);
                                        setFormData((prev) => ({
                                          ...prev,
                                          fromLocationId: pair.from,
                                          toLocationId: pair.to,
                                        }));
                                      }}
                                      className={`text-xs font-semibold px-3 py-1.5 min-h-[40px] sm:min-h-[34px] rounded-lg border transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                                        isSelected
                                          ? 'bg-[#0B3D91] text-white border-[#0B3D91]'
                                          : 'bg-[#F6F8FB] dark:bg-[#081226] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600'
                                      }`}
                                    >
                                      <span>{pair.fromLabel}</span>
                                      <ArrowRight className="w-3 h-3 opacity-80 shrink-0" />
                                      <span>{pair.toLabel}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Corridor summary line */}
                            <div className="p-3.5 rounded-lg bg-[#F6F8FB] dark:bg-[#081226] border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0B1324] dark:text-white">
                                <MapPin className="w-3.5 h-3.5 text-[#EF8E01] shrink-0" />
                                <span>{fromLocation.name}</span>
                                <ArrowRight className="w-3 h-3 text-[#EF8E01] shrink-0" />
                                <span>{toLocation.name}</span>
                              </span>
                              <span className="text-slate-600 dark:text-slate-400 inline-flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5 text-[#0B3D91] dark:text-sky-300 shrink-0" />
                                <span>~{distanceKm} km via {CORRIDOR_FACTS.highway} · {CORRIDOR_FACTS.deliveryWindow}</span>
                              </span>
                            </div>
                          </div>
                        )}

                        {/* STEP 2: SENDER & RECEIVER DETAILS */}
                        {currentStep === 2 && (
                          <div className="space-y-5">
                            {/* Sender Section */}
                            <div className="space-y-3.5">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                                  Sender (Pickup in {fromLocation.name})
                                </span>
                                <span className="text-[11px] font-semibold text-red-600 dark:text-red-400">
                                  Required
                                </span>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label
                                    htmlFor="booking-sender-name"
                                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                                  >
                                    Name / Business Name *
                                  </label>
                                  <input
                                    id="booking-sender-name"
                                    type="text"
                                    placeholder="e.g. Sunil / Anand Medical"
                                    value={formData.senderName}
                                    onChange={(e) => {
                                      setFormError(null);
                                      setFormData({ ...formData, senderName: e.target.value });
                                    }}
                                    className="w-full px-3.5 py-2.5 min-h-[44px] text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081226] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0B3D91] dark:focus:ring-[#FBBF24] font-medium"
                                  />
                                </div>

                                <div>
                                  <label
                                    htmlFor="booking-sender-phone"
                                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                                  >
                                    Phone / WhatsApp *
                                  </label>
                                  <input
                                    id="booking-sender-phone"
                                    type="tel"
                                    inputMode="tel"
                                    placeholder="e.g. 98220XXXXX"
                                    value={formData.senderPhone}
                                    onChange={(e) => {
                                      setFormError(null);
                                      setFormData({ ...formData, senderPhone: e.target.value });
                                    }}
                                    className="w-full px-3.5 py-2.5 min-h-[44px] text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081226] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0B3D91] dark:focus:ring-[#FBBF24] font-medium"
                                  />
                                </div>
                              </div>

                              <div>
                                <label
                                  htmlFor="booking-pickup-address"
                                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                                >
                                  Pickup Address / Shop / Phata in {fromLocation.name} *
                                </label>
                                <input
                                  id="booking-pickup-address"
                                  type="text"
                                  placeholder={`e.g. Near Bus Stand, Main Market Road, ${fromLocation.name}`}
                                  value={formData.pickupAddress}
                                  onChange={(e) => {
                                    setFormError(null);
                                    setFormData({ ...formData, pickupAddress: e.target.value });
                                  }}
                                  className="w-full px-3.5 py-2.5 min-h-[44px] text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081226] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0B3D91] dark:focus:ring-[#FBBF24] font-medium"
                                />
                              </div>
                            </div>

                            {/* Divider */}
                            <div className="border-t border-slate-200 dark:border-slate-800" />

                            {/* Receiver Section */}
                            <div className="space-y-3.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                                  Receiver (Drop in {toLocation.name})
                                </span>
                                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                  Optional
                                </span>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label
                                    htmlFor="booking-receiver-name"
                                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                                  >
                                    Receiver Name
                                  </label>
                                  <input
                                    id="booking-receiver-name"
                                    type="text"
                                    placeholder="e.g. Patil Traders"
                                    value={formData.receiverName || ''}
                                    onChange={(e) => {
                                      setFormError(null);
                                      setFormData({ ...formData, receiverName: e.target.value });
                                    }}
                                    className="w-full px-3.5 py-2.5 min-h-[44px] text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081226] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0B3D91] dark:focus:ring-[#FBBF24] font-medium"
                                  />
                                </div>

                                <div>
                                  <label
                                    htmlFor="booking-receiver-phone"
                                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                                  >
                                    Receiver Phone
                                  </label>
                                  <input
                                    id="booking-receiver-phone"
                                    type="tel"
                                    inputMode="tel"
                                    placeholder="e.g. 98220XXXXX"
                                    value={formData.receiverPhone || ''}
                                    onChange={(e) => {
                                      setFormError(null);
                                      setFormData({ ...formData, receiverPhone: e.target.value });
                                    }}
                                    className="w-full px-3.5 py-2.5 min-h-[44px] text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081226] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0B3D91] dark:focus:ring-[#FBBF24] font-medium"
                                  />
                                </div>
                              </div>

                              <div>
                                <label
                                  htmlFor="booking-delivery-address"
                                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                                >
                                  Drop Address / Shop / Phata in {toLocation.name}
                                </label>
                                <input
                                  id="booking-delivery-address"
                                  type="text"
                                  placeholder={`Leave blank if sharing on delivery call`}
                                  value={formData.deliveryAddress || ''}
                                  onChange={(e) => {
                                    setFormError(null);
                                    setFormData({ ...formData, deliveryAddress: e.target.value });
                                  }}
                                  className="w-full px-3.5 py-2.5 min-h-[44px] text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081226] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0B3D91] dark:focus:ring-[#FBBF24] font-medium"
                                />
                              </div>
                            </div>
                          </div>
                        )}

                        {/* STEP 3: PARCEL SPECIFICATIONS */}
                        {currentStep === 3 && (
                          <div className="space-y-5">
                            {/* Contents selector */}
                            <div>
                              <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 block mb-2.5">
                                What are you sending?
                              </span>
                              <div className="grid grid-cols-1 gap-2">
                                {PARCEL_TYPE_OPTIONS.map((opt) => {
                                  const Icon = opt.icon;
                                  const selected = formData.parcelType === opt.value;
                                  return (
                                    <button
                                      key={opt.value}
                                      type="button"
                                      onClick={() =>
                                        setFormData((prev) => ({ ...prev, parcelType: opt.value }))
                                      }
                                      className={`w-full px-3.5 py-2.5 min-h-[48px] rounded-lg border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                                        selected
                                          ? 'border-[#0B3D91] dark:border-[#FBBF24] bg-blue-50/70 dark:bg-[#0B3D91]/25 text-[#0B1324] dark:text-white'
                                          : 'border-slate-200 dark:border-slate-700/80 bg-[#F6F8FB] dark:bg-[#081226] text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
                                      }`}
                                    >
                                      <div className="flex items-center gap-3 min-w-0">
                                        <span
                                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                            selected
                                              ? 'bg-[#0B3D91] text-white dark:bg-[#EF8E01] dark:text-[#060B16]'
                                              : 'bg-white dark:bg-[#0C1426] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                                          }`}
                                        >
                                          <Icon className="w-4 h-4" />
                                        </span>
                                        <div className="min-w-0">
                                          <p className="text-xs sm:text-sm font-bold truncate">
                                            {opt.label}
                                          </p>
                                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                            {opt.hint}
                                          </p>
                                        </div>
                                      </div>
                                      <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-200 shrink-0 tabular-nums">
                                        ₹{opt.baseFare}+
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Weight Bracket selector */}
                            <div>
                              <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 block mb-2.5">
                                Estimated Weight (Up to {CORRIDOR_FACTS.maxWeightKg} kg)
                              </span>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {WEIGHT_OPTIONS.map((opt) => {
                                  const selected = formData.weightCategory === opt.value;
                                  const bracketFare = computeStandardCorridorFare(
                                    formData.parcelType,
                                    opt.value
                                  );
                                  return (
                                    <button
                                      key={opt.value}
                                      type="button"
                                      onClick={() =>
                                        setFormData((prev) => ({
                                          ...prev,
                                          weightCategory: opt.value,
                                        }))
                                      }
                                      className={`px-3.5 py-2.5 min-h-[48px] rounded-lg border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                        selected
                                          ? 'border-[#0B3D91] dark:border-[#FBBF24] bg-blue-50/70 dark:bg-[#0B3D91]/25 text-[#0B1324] dark:text-white'
                                          : 'border-slate-200 dark:border-slate-700/80 bg-[#F6F8FB] dark:bg-[#081226] text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
                                      }`}
                                    >
                                      <div className="min-w-0">
                                        <p className="text-xs sm:text-sm font-bold">{opt.label}</p>
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                          {opt.tag}
                                        </p>
                                      </div>
                                      <span
                                        className={`text-sm font-mono font-bold tabular-nums shrink-0 ${
                                          selected
                                            ? 'text-[#0B3D91] dark:text-[#FBBF24]'
                                            : 'text-emerald-700 dark:text-emerald-400'
                                        }`}
                                      >
                                        ₹{bracketFare}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Optional Handling Notes */}
                            <div>
                              <label
                                htmlFor="booking-notes"
                                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                              >
                                Handling Notes (Optional)
                              </label>
                              <textarea
                                id="booking-notes"
                                rows={2}
                                value={formData.notes || ''}
                                onChange={(e) =>
                                  setFormData({ ...formData, notes: e.target.value })
                                }
                                placeholder="e.g. Call before pickup, fragile box, shop opens at 7 AM"
                                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081226] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0B3D91] dark:focus:ring-[#FBBF24] font-medium resize-none"
                              />
                            </div>
                          </div>
                        )}

                        {/* STEP 4: REVIEW & CONFIRM */}
                        {currentStep === 4 && (
                          <div className="space-y-4">
                            {/* Sign in prompt only at final step when signed out */}
                            {!currentUser && (
                              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/45 border border-amber-200 dark:border-amber-700/70 space-y-3 text-xs">
                                <div className="flex items-start gap-2.5">
                                  <div className="w-8 h-8 rounded-lg bg-[#EF8E01] text-[#060B16] flex items-center justify-center shrink-0">
                                    <Lock className="w-4 h-4" />
                                  </div>
                                  <div>
                                    <h5 className="font-bold text-amber-950 dark:text-amber-100 text-sm">
                                      Sign in to confirm and save this booking
                                    </h5>
                                    <p className="text-amber-900 dark:text-amber-200/90 text-xs mt-0.5 leading-relaxed">
                                      Your details stay right here while you sign in so your tracking ID is saved under your account.
                                    </p>
                                  </div>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={handleQuickGoogleSignIn}
                                    disabled={isSigningIn}
                                    className="px-3.5 py-2 rounded-lg bg-white dark:bg-[#081226] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-600 font-bold text-xs flex items-center gap-2 cursor-pointer min-h-[42px] transition-colors disabled:opacity-60"
                                  >
                                    {isSigningIn && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                    <span>
                                      {isSigningIn ? 'Connecting Google...' : 'Continue with Google'}
                                    </span>
                                  </button>
                                  {onOpenAuth && (
                                    <button
                                      type="button"
                                      onClick={onOpenAuth}
                                      className="px-3.5 py-2 rounded-lg bg-[#0B3D91] hover:bg-[#082F70] text-white font-bold text-xs cursor-pointer min-h-[42px] transition-colors"
                                    >
                                      Sign In with Email
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}

                            {/* Clean Review Ledger */}
                            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F6F8FB] dark:bg-[#081226] divide-y divide-slate-200 dark:divide-slate-800 text-xs sm:text-sm">
                              {/* Route Summary Row */}
                              <div className="p-4 flex items-start justify-between gap-3">
                                <div className="min-w-0 space-y-0.5">
                                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                    Route &amp; Schedule
                                  </p>
                                  <p className="font-bold text-[#0B1324] dark:text-white inline-flex flex-wrap items-center gap-1.5">
                                    <span>{fromLocation.name}</span>
                                    <ArrowRight className="w-3.5 h-3.5 text-[#EF8E01] shrink-0" />
                                    <span>{toLocation.name}</span>
                                  </p>
                                  <p className="text-xs text-slate-600 dark:text-slate-400">
                                    ~{distanceKm} km via {CORRIDOR_FACTS.highway} · Morning slot{' '}
                                    {CORRIDOR_FACTS.deliveryWindow}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => goToStep(1)}
                                  className="text-xs font-bold text-[#0B3D91] dark:text-[#FBBF24] hover:underline inline-flex items-center gap-1 shrink-0 min-h-[36px] px-1 cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>Edit</span>
                                </button>
                              </div>

                              {/* Details Summary Row */}
                              <div className="p-4 flex items-start justify-between gap-3">
                                <div className="min-w-0 space-y-1.5">
                                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                    Sender &amp; Receiver
                                  </p>
                                  <div className="space-y-0.5">
                                    <p className="font-bold text-[#0B1324] dark:text-white">
                                      {formData.senderName}{' '}
                                      <span className="font-mono font-medium text-slate-600 dark:text-slate-300">
                                        · {formData.senderPhone}
                                      </span>
                                    </p>
                                    <p className="text-xs text-slate-600 dark:text-slate-400">
                                      Pickup: {formData.pickupAddress}
                                    </p>
                                  </div>
                                  <p className="text-xs text-slate-600 dark:text-slate-400">
                                    {hasReceiverDetails ? (
                                      <>
                                        Receiver:{' '}
                                        <span className="font-semibold text-[#0B1324] dark:text-slate-200">
                                          {formData.receiverName || 'Recipient'}
                                        </span>
                                        {formData.receiverPhone ? ` (${formData.receiverPhone})` : ''}
                                        {formData.deliveryAddress
                                          ? `, ${formData.deliveryAddress}`
                                          : ''}
                                      </>
                                    ) : (
                                      'Receiver details: Not added (to be shared on call)'
                                    )}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => goToStep(2)}
                                  className="text-xs font-bold text-[#0B3D91] dark:text-[#FBBF24] hover:underline inline-flex items-center gap-1 shrink-0 min-h-[36px] px-1 cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>Edit</span>
                                </button>
                              </div>

                              {/* Parcel Summary Row */}
                              <div className="p-4 flex items-start justify-between gap-3">
                                <div className="min-w-0 space-y-0.5">
                                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                    Parcel Specs
                                  </p>
                                  <p className="font-bold text-[#0B1324] dark:text-white">
                                    {formData.parcelType}
                                  </p>
                                  <p className="text-xs text-slate-600 dark:text-slate-400">
                                    Weight: {formData.weightCategory}
                                  </p>
                                  {formData.notes?.trim() && (
                                    <p className="text-xs text-slate-600 dark:text-slate-400 pt-0.5">
                                      Note: {formData.notes.trim()}
                                    </p>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => goToStep(3)}
                                  className="text-xs font-bold text-[#0B3D91] dark:text-[#FBBF24] hover:underline inline-flex items-center gap-1 shrink-0 min-h-[36px] px-1 cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>Edit</span>
                                </button>
                              </div>

                              {/* Total Fee Row */}
                              <div className="p-4 bg-emerald-50/70 dark:bg-emerald-950/25 flex items-center justify-between gap-3">
                                <div>
                                  <p className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                                    Estimated Courier Fee
                                  </p>
                                  <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
                                    Pay on delivery via Cash or UPI
                                  </p>
                                </div>
                                <span className="font-display text-2xl font-bold text-emerald-800 dark:text-emerald-300 tabular-nums">
                                  ₹{fee}
                                </span>
                              </div>
                            </div>

                            {/* Packaging & Policy Note */}
                            <div className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400 px-1">
                              <ShieldCheck className="w-4 h-4 text-[#0B3D91] dark:text-[#FBBF24] shrink-0 mt-0.5" />
                              <p className="leading-relaxed">
                                No advance booking fee. Max {CORRIDOR_FACTS.maxWeightKg} kg{' '}
                                {CORRIDOR_FACTS.weightLimitUnit}.{' '}
                                {PARCEL_RULES_SUMMARY.packagingRequirement}
                              </p>
                            </div>
                          </div>
                        )}
                      </motion.div>
                    </AnimatePresence>
                  </div>

                  {/* Sticky Action Footer */}
                  <div className="px-4 sm:px-6 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] bg-white dark:bg-[#0B1221] border-t border-slate-200 dark:border-slate-800 shrink-0 space-y-2.5">
                    {formError && (
                      <div
                        role="alert"
                        className="px-3 py-2.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs font-semibold text-red-800 dark:text-red-200 flex items-start gap-2"
                      >
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{formError}</span>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-3">
                      {currentStep === 1 ? (
                        <a
                          href={CORRIDOR_FACTS.phoneHref}
                          className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#0B3D91] dark:hover:text-[#FBBF24] inline-flex items-center gap-1.5 min-h-[44px] px-1 transition-colors whitespace-nowrap"
                        >
                          <Phone className="w-3.5 h-3.5 shrink-0" />
                          <span className="hidden min-[400px]:inline">Call desk</span>
                          <span className="min-[400px]:hidden">Call</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={handleBack}
                          disabled={isSubmitting}
                          className="min-h-[46px] px-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] hover:bg-slate-100 dark:hover:bg-slate-800 text-xs sm:text-sm font-bold text-[#0B1324] dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60 whitespace-nowrap"
                        >
                          <ArrowLeft className="w-4 h-4" />
                          <span>Back</span>
                        </button>
                      )}

                      <div className="flex items-center gap-3 ml-auto">
                        {currentStep < 4 && (
                          <div className="hidden min-[420px]:block text-right leading-tight">
                            <span className="block text-[10px] uppercase tracking-wider font-bold text-slate-500 dark:text-slate-400">
                              Est. Fee
                            </span>
                            <span className="font-mono text-sm font-bold text-[#0B1324] dark:text-white tabular-nums">
                              ₹{fee}
                            </span>
                          </div>
                        )}

                        {currentStep < 4 ? (
                          <button
                            type="submit"
                            className="min-h-[46px] px-5 sm:px-6 rounded-lg bg-[#EF8E01] hover:bg-[#D88001] active:bg-[#C07200] text-[#060B16] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 shadow-sm shadow-[#EF8E01]/20 cursor-pointer transition-colors whitespace-nowrap"
                          >
                            <span>
                              {currentStep === 1
                                ? 'Continue to Details'
                                : currentStep === 2
                                ? 'Continue to Parcel'
                                : 'Review Booking'}
                            </span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        ) : (
                          <button
                            type="submit"
                            id="modal-submit-whatsapp"
                            disabled={isSubmitting}
                            className="min-h-[46px] px-5 sm:px-6 rounded-lg bg-[#EF8E01] hover:bg-[#D88001] active:bg-[#C07200] text-[#060B16] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm shadow-[#EF8E01]/20 cursor-pointer transition-colors disabled:opacity-60 whitespace-nowrap"
                          >
                            {isSubmitting ? (
                              <>
                                <Loader2 className="w-4 h-4 animate-spin text-[#060B16]" />
                                <span>Saving...</span>
                              </>
                            ) : (
                              <>
                                <Package className="w-4 h-4 text-[#060B16]" />
                                <span>{currentUser ? 'Confirm Pickup' : 'Sign In & Confirm'}</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </form>
              )}
            </AnimatePresence>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
