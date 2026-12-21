import { ParcelItem } from '../../types';
import { getParcelStatusMeta, normalizeToBusinessStatus } from '../../utils/parcelStatus';

export function getTodayIso(): string {
  return new Date().toISOString().split('T')[0];
}

export function getCurrentMonthIso(): string {
  return new Date().toISOString().slice(0, 7);
}

export function formatShortDate(value?: string): string {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(value?: string): string {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatCurrency(amount?: number): string {
  const safe = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  return `₹${safe.toLocaleString('en-IN')}`;
}

export function sanitizeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  // Mitigate CSV formula injection for spreadsheet apps
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<unknown>>
): void {
  const csvLines = [
    headers.map(sanitizeCsvCell).join(','),
    ...rows.map((row) => row.map(sanitizeCsvCell).join(',')),
  ];
  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportParcelsCsv(parcels: ParcelItem[], label = 'manifest'): void {
  const headers = [
    'Tracking ID',
    'Status',
    'From',
    'To',
    'Sender Name',
    'Sender Phone',
    'Sender Business',
    'Pickup Address',
    'Receiver Name',
    'Receiver Phone',
    'Delivery Address',
    'Item Type',
    'Weight',
    'Fare (INR)',
    'Payment Mode',
    'Payment Status',
    'Collection Date',
    'Scheduled Delivery',
    'Notes',
    'Created At',
  ];
  const rows = parcels.map((p) => [
    p.id,
    getParcelStatusMeta(p.status).label,
    p.fromCity,
    p.toCity,
    p.senderName,
    p.senderPhone,
    p.senderBusiness || '',
    p.pickupAddress,
    p.receiverName,
    p.receiverPhone,
    p.deliveryAddress,
    p.parcelType,
    p.weightCategory,
    p.fare,
    p.paymentMode === 'upi_on_delivery' ? 'UPI on Delivery' : 'Cash on Delivery',
    p.paymentStatus === 'collected' ? 'Collected' : 'Pending',
    p.collectionDate || '',
    p.scheduledDeliveryDate || '',
    p.notes || '',
    p.createdAt,
  ]);
  downloadCsv(`joshi-couriers-${label}-${getTodayIso()}.csv`, headers, rows);
}

export function getSenderWhatsAppUrl(parcel: ParcelItem): string {
  const statusLabel = getParcelStatusMeta(parcel.status).label;
  const text =
    `*Joshi Couriers - Parcel Status Update* [${parcel.id}]\n\n` +
    `Hello ${parcel.senderName},\n` +
    `Your parcel *${parcel.id}* to ${parcel.receiverName} (${parcel.toCity}) is currently: *${statusLabel}*.\n` +
    `Transporter: Anant Joshi & Akash Joshi.\n` +
    `Expected morning delivery window: 6:30 AM - 8:30 AM.\n\n` +
    `Thank you for shipping with Joshi Couriers Jalna.`;
  const cleanPhone = parcel.senderPhone ? parcel.senderPhone.replace(/\D/g, '') : '';
  const phoneParam = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
  return `https://wa.me/${phoneParam}?text=${encodeURIComponent(text)}`;
}

export function getReceiverWhatsAppUrl(parcel: ParcelItem): string {
  const statusLabel = getParcelStatusMeta(parcel.status).label;
  const text =
    `*Joshi Couriers - Delivery Notification* [${parcel.id}]\n\n` +
    `Hello ${parcel.receiverName},\n` +
    `A parcel from *${parcel.senderName}* (${parcel.fromCity}) is scheduled for you via Joshi Couriers.\n\n` +
    `*Parcel ID:* ${parcel.id}\n` +
    `*Status:* ${statusLabel}\n` +
    `*Drop Location:* ${parcel.deliveryAddress}\n` +
    `*Amount Due:* ₹${parcel.fare} (${parcel.paymentStatus === 'collected' ? 'Already Paid' : 'Cash / UPI on Delivery'})\n` +
    `*Delivery Window:* Tomorrow morning 6:30 AM - 8:30 AM\n\n` +
    `Driver Contact: Akash Joshi (+91 94040 40606)`;
  const cleanPhone = parcel.receiverPhone ? parcel.receiverPhone.replace(/\D/g, '') : '';
  const phoneParam = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
  return `https://wa.me/${phoneParam}?text=${encodeURIComponent(text)}`;
}

export function buildTripManifestText(parcels: ParcelItem[]): string {
  const activeParcels = parcels.filter((p) => normalizeToBusinessStatus(p.status) !== 'shipped');
  const parcelList = activeParcels.length > 0 ? activeParcels : parcels;

  let text = `*JOSHI COURIERS - DAILY CORRIDOR DISPATCH SHEET*\n`;
  text += `*Fleet Vehicle:* Mahindra Maxximo (MH21 V 6370)\n`;
  text += `*Transporter Team:* Anant Joshi & Akash Joshi (+91 94040 40606)\n`;
  text += `*Dispatch Date:* ${new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })}\n`;
  text += `*Corridor:* Jalna (4:00-5:00 AM) to Partur (6:00-6:30 AM)\n`;
  text += `*Delivery Window:* 6:30 - 8:30 AM Doorstep Delivery\n`;
  text += `-------------------------------------------\n\n`;

  let totalCOD = 0;
  parcelList.forEach((p, idx) => {
    const isPaid = p.paymentStatus === 'collected';
    if (!isPaid) totalCOD += Number(p.fare) || 0;
    const statusLabel = getParcelStatusMeta(p.status).label.toUpperCase();
    text += `${idx + 1}. [${p.id}] ${p.fromCity} to ${p.toCity} (${statusLabel})\n`;
    text += `   To: ${p.receiverName} (${p.receiverPhone})\n`;
    text += `   Drop: ${p.deliveryAddress}\n`;
    text += `   Item: ${p.parcelType} [${p.weightCategory}]\n`;
    text += `   Fare: ₹${p.fare} [${isPaid ? 'PAID' : 'COLLECT ON DELIVERY'}]\n`;
    if (p.notes) text += `   Note: ${p.notes}\n`;
    text += `\n`;
  });

  text += `-------------------------------------------\n`;
  text += `*TOTAL CONSIGNMENTS:* ${parcelList.length}\n`;
  text += `*TOTAL TO COLLECT:* ₹${totalCOD}\n`;
  text += `Joshi Couriers: Direct Hand-to-Hand Morning Delivery.`;
  return text;
}

export function getStatusTextClass(status: string): string {
  const canonical = normalizeToBusinessStatus(status);
  switch (canonical) {
    case 'pending_approval':
      return 'text-[#9A5200] dark:text-[#FBBF24]';
    case 'ordered':
      return 'text-[#0B3D91] dark:text-sky-300';
    case 'picked':
      return 'text-indigo-700 dark:text-indigo-300';
    case 'shipped':
      return 'text-emerald-700 dark:text-emerald-400';
  }
}
