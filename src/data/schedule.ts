export interface CorridorScheduleStage {
  id: 'pickup' | 'dispatch' | 'arrival' | 'delivery';
  stepNumber: string;
  title: string;
  locationLabel: string;
  dateRole: 'today' | 'tomorrow';
  timeWindow: string;
  detail: string;
  statusTag: string;
}

export interface CommodityBaseFare {
  id: string;
  label: string;
  matchKey: string;
  baseFare: number;
  note: string;
}

export interface WeightBracketRate {
  id: string;
  label: string;
  matchKey: string;
  addOn: number;
  note: string;
}

export interface ServicePolicyItem {
  id: string;
  title: string;
  summary: string;
  ownerConfirmationNote?: string;
}

export const CORRIDOR_FACTS = {
  businessName: 'Joshi Couriers',
  teamNames: 'Anant Joshi & Akash Joshi',
  teamSummary: 'Father & Son Direct Operations',
  vehicleModel: 'Mahindra Maxximo',
  highway: 'NH-752I',
  distanceKm: 50,
  stopsCount: 9,
  originCoordsLabel: '19.8347° N (Jalna)',
  destinationCoordsLabel: '19.5892° N (Partur)',
  phoneDisplay: '+91 94040 40606',
  phoneHref: 'tel:+919404040606',
  whatsappNumber: '919404040606',
  whatsappBaseUrl: 'https://wa.me/919404040606',
  supportEmailConfigured: false,
  fareRange: '₹70 - ₹130',
  baseFare: '₹70',
  maxFare: '₹130',
  maxWeightKg: 25,
  weightLimitUnit: 'per individual parcel or bundle',
  bookingCutoff: 'Before 8:30 PM',
  dispatchWindow: '4:00 AM - 5:00 AM',
  arrivalWindow: '6:00 AM - 6:30 AM',
  deliveryWindow: '6:30 AM - 8:30 AM',
  estimatedCompletion: 'By ~9:00 AM',
  paymentTermShort: 'Pay courier fee on delivery (Cash / UPI)',
  paymentTermClarification:
    'No advance booking fee. Courier charges are settled upon delivery via Cash or UPI. We collect courier delivery charges only, not product or invoice Cash on Delivery.',
} as const;

export const DAILY_CORRIDOR_STAGES: CorridorScheduleStage[] = [
  {
    id: 'pickup',
    stepNumber: '01',
    title: 'Jalna Pickup Collection',
    locationLabel: 'Jalna Markets & Doorstep',
    dateRole: 'today',
    timeWindow: 'Same Day (Confirm before 8:30 PM)',
    detail:
      'Collected from shops, wholesalers, clinics, and homes in Jalna, or at designated highway checkpoints.',
    statusTag: 'Same-Day Pickup',
  },
  {
    id: 'dispatch',
    stepNumber: '02',
    title: 'Morning Corridor Departure',
    locationLabel: 'Mahindra Maxximo Corridor Van',
    dateRole: 'tomorrow',
    timeWindow: '4:00 AM - 5:00 AM',
    detail:
      'Direct NH-752I highway departure from Jalna without intermediate central warehouse sorting.',
    statusTag: 'Departure Window',
  },
  {
    id: 'arrival',
    stepNumber: '03',
    title: 'Corridor & Partur Arrival',
    locationLabel: 'Highway Stops & Partur Hub',
    dateRole: 'tomorrow',
    timeWindow: '6:00 AM - 6:30 AM',
    detail:
      'Scheduled arrival across intermediate checkpoints (Ramnagar to Watur Phata) and Partur hub.',
    statusTag: 'Arrival Window',
  },
  {
    id: 'delivery',
    stepNumber: '04',
    title: 'Morning Delivery & Handover',
    locationLabel: 'Partur Doorstep & Shops',
    dateRole: 'tomorrow',
    timeWindow: '6:30 AM - 8:30 AM (Est. completion ~9:00 AM)',
    detail:
      'Direct handover as local shops open. Courier delivery fee settled via Cash or UPI.',
    statusTag: 'Delivery Window',
  },
];

export const COMMODITY_BASE_RATES: CommodityBaseFare[] = [
  {
    id: 'documents',
    label: 'Documents / Legal Papers & General Boxes',
    matchKey: 'Documents / Legal Papers',
    baseFare: 70,
    note: 'Sealed envelopes, invoices, and general boxes',
  },
  {
    id: 'medicines',
    label: 'Pharmacy & Sealed Medical Supplies',
    matchKey: 'Medicines / Medical Samples',
    baseFare: 75,
    note: 'Ambient cabin carry only (not cold-chain refrigerated)',
  },
  {
    id: 'clothing',
    label: 'Retail, Clothing & Wholesale Bundles',
    matchKey: 'Retail & Wholesale Bundles (Garments / Goods)',
    baseFare: 80,
    note: 'Garment sacks, footwear boxes, and shop stock',
  },
  {
    id: 'machinery',
    label: 'Machinery & Auto Spare Parts',
    matchKey: 'Auto / Machinery Spare Parts',
    baseFare: 100,
    note: 'Workshop tools, tractor spares, and hardware items',
  },
];

export const WEIGHT_BRACKET_RATES: WeightBracketRate[] = [
  {
    id: 'under-1',
    label: 'Under 1 kg (Light)',
    matchKey: 'Under 1 kg (Light)',
    addOn: 0,
    note: 'Standard base fare applies',
  },
  {
    id: '1-3',
    label: '1 to 3 kg (Medium)',
    matchKey: '1 to 3 kg (Medium)',
    addOn: 15,
    note: '+₹15 added to base rate',
  },
  {
    id: '3-5',
    label: '3 to 5 kg (Standard)',
    matchKey: '3 to 5 kg (Standard)',
    addOn: 30,
    note: '+₹30 added to base rate',
  },
  {
    id: '5-15',
    label: '5 to 15 kg (Heavy)',
    matchKey: '5 to 15 kg (Heavy)',
    addOn: 45,
    note: '+₹45 added to base rate',
  },
  {
    id: '15-25',
    label: '15 to 25 kg (Bulk / Commercial)',
    matchKey: '15 to 25 kg (Bulk/Commercial)',
    addOn: 60,
    note: '+₹60 added (standard single-parcel fare capped at ₹130)',
  },
];

export function computeStandardCorridorFare(parcelType: string, weightCategory: string): number {
  let fee = 70;
  if (parcelType.includes('Documents')) fee = 70;
  else if (parcelType.includes('Medicines')) fee = 75;
  else if (parcelType.includes('Clothing') || parcelType.includes('Garments')) fee = 80;
  else if (parcelType.includes('Auto') || parcelType.includes('Machinery')) fee = 100;
  else if (parcelType.includes('Food') || parcelType.includes('Sweets')) fee = 75;

  if (weightCategory.includes('1 to 3')) fee += 15;
  else if (weightCategory.includes('3 to 5')) fee += 30;
  else if (weightCategory.includes('5 to 15') || weightCategory.includes('5 to 10')) fee += 45;
  else if (weightCategory.includes('10+') || weightCategory.includes('15 to 25')) fee += 60;

  return Math.min(Math.max(fee, 70), 130);
}

export const PARCEL_RULES_SUMMARY = {
  weightPolicy:
    '25 kg maximum weight per individual parcel or single liftable bundle. Multi-bundle wholesale dispatches or shipments above 25 kg require direct confirmation on WhatsApp or phone for vehicle space.',
  packagingRequirement:
    'Senders must pack, seal, and cushion all goods securely before pickup. Fragile, glass, or liquid-containing bottles must be leak-proof and cushioned inside rigid outer packaging.',
  cabinHandlingNote:
    'Parcels travel inside our enclosed Mahindra Maxximo cabin without third-party warehouse sorting. Cabin transport is at ambient temperature only and is not cold-chain or temperature-controlled.',
  prohibitedItems: [
    'Flammable fuels, oils, solvents, and hazardous chemicals',
    'Pressurized gas cylinders, aerosols, or explosive materials',
    'Unsealed, leaking, or poorly packed loose liquids',
    'Perishable items requiring refrigerated cold-chain storage',
    'Illegal, restricted, or prohibited contraband items',
  ],
} as const;

export const CONFIRMED_POLICIES: ServicePolicyItem[] = [
  {
    id: 'cancellation',
    title: 'Cancellation Before 8:30 PM Cutoff',
    summary:
      'Bookings may be cancelled or updated before the 8:30 PM evening pickup cutoff by calling or messaging +91 94040 40606 with no advance booking charge.',
  },
  {
    id: 'failed-delivery-coord',
    title: 'Recipient Unreachable Coordination',
    summary:
      'If a recipient is unreachable during the 6:30 AM - 8:30 AM morning delivery window, the driver calls both recipient and sender to coordinate pickup or next-run handover.',
  },
  {
    id: 'rejected-parcels',
    title: 'Refused or Unaccepted Parcels',
    summary:
      'Parcels containing prohibited items, unsealed leaking liquids, damaged outer cartons, or undeclared loads above 25 kg per piece may be declined at pickup.',
  },
  {
    id: 'delayed-shipments',
    title: 'Highway & Weather Delays',
    summary:
      'The daily NH-752I run targets 6:30 AM - 8:30 AM delivery (typically ~9:00 AM completion). Heavy rain, highway diversions, or vehicle checks can extend arrival, with phone/WhatsApp updates.',
  },
  {
    id: 'ambient-handling',
    title: 'Ambient Cabin & Sender Packaging Duty',
    summary:
      'Enclosed ambient-temperature vehicle transport only (no cold-chain refrigeration). Senders are responsible for rigid sealing, fragile cushioning, accurate addresses, and reachable numbers.',
  },
  {
    id: 'payment-scope',
    title: 'Courier Delivery Charge Scope',
    summary:
      'Courier charges (₹70 - ₹130 per parcel up to 25 kg) are settled on delivery via Cash or UPI. Joshi Couriers collects only the courier fee, not product or invoice Cash on Delivery.',
  },
];

export const OWNER_CONFIRMATION_POLICIES: ServicePolicyItem[] = [
  {
    id: 'declared-value-insurance',
    title: 'Declared-Value Limits, Insurance & Damage Claims',
    summary:
      'Formal declared-value compensation limits, damage/loss claim settlement terms, and third-party insurance coverage are not published online. Confirm terms directly with Anant or Akash Joshi before pickup.',
  },
  {
    id: 'post-pickup-fees',
    title: 'Post-Pickup Cancellation, Re-Attempt & Return Fees',
    summary:
      'Exact charges for cancelling after parcel collection, scheduling a failed-delivery re-attempt, or returning a parcel to origin are confirmed directly on call based on dispatch stage.',
  },
  {
    id: 'oversize-multi-bundle',
    title: 'Multi-Bundle & Over-25 kg Pricing',
    summary:
      'Multi-bundle wholesale lots or single parcels exceeding 25 kg require direct space confirmation and rate quotation over phone or WhatsApp prior to vehicle loading.',
  },
  {
    id: 'desk-hours-high-value',
    title: 'Support Desk Hours & High-Value Approval',
    summary:
      'Official customer desk call/WhatsApp response windows and prior approval for high-value items are confirmed directly on +91 94040 40606 (no automated round-the-clock call center).',
  },
];

export const SERVICE_POLICIES: ServicePolicyItem[] = CONFIRMED_POLICIES;

export function formatIstDateLabel(dayOffset: number): string {
  const now = new Date();
  const target = new Date(now.getTime() + dayOffset * 24 * 60 * 60 * 1000);
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    }).format(target);
  } catch {
    return target.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
  }
}

export function getWhatsAppBookingUrl(message?: string): string {
  const defaultMsg =
    'Hi Joshi Couriers, I want to book a parcel pickup on the Jalna to Partur corridor.';
  return `${CORRIDOR_FACTS.whatsappBaseUrl}?text=${encodeURIComponent(message || defaultMsg)}`;
}
