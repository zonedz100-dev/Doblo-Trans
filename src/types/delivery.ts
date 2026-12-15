export type ContactMethod = 'مكالمة هاتفية' | 'واتساب (WhatsApp)' | 'فايبر (Viber)';

export type OrderStatus = 1 | 2 | 3 | 4;

export interface CargoOption {
  id: string;
  label: string;
  basePrice: number;
}

export interface OrderRecord {
  orderId: string;
  trackCode: string;
  customerUid: string;
  name: string;
  phone: string;
  contactMethod: ContactMethod;
  pickup: string;
  dropoff: string;
  cargoType: string;
  basePrice: number;
  itemsCount: number;
  distance: number;
  extraLoading: number;
  price: number;
  status: OrderStatus;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface TrackingSummary {
  trackCode: string;
  orderId: string;
  customerUid: string;
  customerFirstName: string;
  pickup: string;
  dropoff: string;
  cargoType: string;
  itemsCount: number;
  distance: number;
  price: number;
  status: OrderStatus;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface DriverConfig {
  name: string;
  vehicle: string;
  phoneDisplay: string;
  whatsappIntl: string;
  kmRate: number;
  itemRate: number;
  updatedAt?: unknown;
}

export const DEFAULT_DRIVER_CONFIG: DriverConfig = {
  name: 'محمد بن علي',
  vehicle: 'فيات دوبلو (Fiat Doblo) - حمولة 800 كغ',
  phoneDisplay: '0550000000',
  whatsappIntl: '213550000000',
  kmRate: 60,
  itemRate: 100,
};

export const DRIVER_DEFAULT_PIN = '1234';

export const CARGO_OPTIONS: CargoOption[] = [
  { id: 'parcels', label: 'طرود ومشتريات (500 دج)', basePrice: 500 },
  { id: 'appliances', label: 'أجهزة كهرومنزلية (1000 دج)', basePrice: 1000 },
  { id: 'furniture', label: 'أثاث ومفروشات (1500 دج)', basePrice: 1500 },
  { id: 'materials', label: 'مواد بناء / سلع (1200 دج)', basePrice: 1200 },
];

export const CONTACT_METHODS: ContactMethod[] = [
  'مكالمة هاتفية',
  'واتساب (WhatsApp)',
  'فايبر (Viber)',
];

export const ORDER_STATUS_STEPS: { status: OrderStatus; label: string; description: string }[] = [
  { status: 1, label: 'تم الاستلام', description: 'وصل طلبك للسائق وبانتظار المراجعة' },
  { status: 2, label: 'تم التأكيد', description: 'تم تأكيد الموعد وتخصيص العربة' },
  { status: 3, label: 'في الطريق', description: 'الشحنة قيد النقل نحو وجهتك' },
  { status: 4, label: 'تم التسليم', description: 'وصلت الحمولة بنجاح' },
];

// Validation constants synchronized verbatim with firebase-blueprint.json
export const FIELD_LIMITS = {
  nameMin: 2,
  nameMax: 80,
  phoneMin: 7,
  phoneMax: 20,
  phonePattern: /^[0-9+\-\s]{7,20}$/,
  addressMin: 2,
  addressMax: 140,
  cargoTypeMax: 80,
  trackCodePattern: /^[0-9]{4,8}$/,
  whatsappPattern: /^[0-9]{8,15}$/,
  itemsMin: 1,
  itemsMax: 500,
  distanceMin: 1,
  distanceMax: 2000,
  rateMax: 5000,
} as const;

export function calculateDeliveryPrice(
  basePrice: number,
  distance: number,
  itemsCount: number,
  extraLoading: number,
  kmRate: number,
  itemRate: number
): number {
  const safeDist = Math.max(1, Math.min(FIELD_LIMITS.distanceMax, Math.round(distance || 0)));
  const safeItems = Math.max(1, Math.min(FIELD_LIMITS.itemsMax, Math.round(itemsCount || 1)));
  return Math.round(basePrice + safeDist * kmRate + (safeItems - 1) * itemRate + extraLoading);
}
