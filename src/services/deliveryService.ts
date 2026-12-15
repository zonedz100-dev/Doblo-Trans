import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  ContactMethod,
  DriverConfig,
  FIELD_LIMITS,
  OrderStatus,
} from '../types/delivery';

export interface SubmitOrderInput {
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
}

function generateOrderId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `ord_${Date.now()}_${rand}`;
}

async function generateUniqueTrackCode(): Promise<string> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const code = Math.floor(1000 + Math.random() * 9000).toString();
    try {
      const snap = await getDoc(doc(db, 'tracking', code));
      if (!snap.exists()) {
        return code;
      }
    } catch {
      return code;
    }
  }
  return Math.floor(10000 + Math.random() * 90000).toString();
}

export function validateOrderInput(input: Omit<SubmitOrderInput, 'customerUid'>): string | null {
  const name = input.name.trim();
  const phone = input.phone.trim();
  const pickup = input.pickup.trim();
  const dropoff = input.dropoff.trim();

  if (name.length < FIELD_LIMITS.nameMin || name.length > FIELD_LIMITS.nameMax) {
    return 'يرجى إدخال الاسم الكامل للزبون (بين حرفين و 80 حرفاً).';
  }
  if (!FIELD_LIMITS.phonePattern.test(phone)) {
    return 'يرجى إدخال رقم هاتف صحيح (أرقام فقط أو + ومسافات، بين 7 و 20 خانة).';
  }
  if (pickup.length < FIELD_LIMITS.addressMin || pickup.length > FIELD_LIMITS.addressMax) {
    return 'يرجى تحديد مكان الشحن (الانطلاق) بشكل واضح.';
  }
  if (dropoff.length < FIELD_LIMITS.addressMin || dropoff.length > FIELD_LIMITS.addressMax) {
    return 'يرجى تحديد مكان التوصيل (الوجهة) بشكل واضح.';
  }
  if (input.itemsCount < FIELD_LIMITS.itemsMin || input.itemsCount > FIELD_LIMITS.itemsMax) {
    return 'عدد القطع يجب أن يكون بين 1 و 500.';
  }
  if (input.distance < FIELD_LIMITS.distanceMin || input.distance > FIELD_LIMITS.distanceMax) {
    return 'المسافة التقديرية يجب أن تكون بين 1 و 2000 كم.';
  }
  return null;
}

export async function submitOrderAtomic(
  input: SubmitOrderInput
): Promise<{ orderId: string; trackCode: string }> {
  const orderId = generateOrderId();
  const trackCode = await generateUniqueTrackCode();
  const cleanName = input.name.trim().slice(0, FIELD_LIMITS.nameMax);
  const firstName = (cleanName.split(/\s+/)[0] || cleanName).slice(0, 40);

  const batch = writeBatch(db);
  const orderRef = doc(db, 'orders', orderId);
  const trackingRef = doc(db, 'tracking', trackCode);

  const now = serverTimestamp();

  batch.set(orderRef, {
    orderId,
    trackCode,
    customerUid: input.customerUid,
    name: cleanName,
    phone: input.phone.trim().slice(0, FIELD_LIMITS.phoneMax),
    contactMethod: input.contactMethod,
    pickup: input.pickup.trim().slice(0, FIELD_LIMITS.addressMax),
    dropoff: input.dropoff.trim().slice(0, FIELD_LIMITS.addressMax),
    cargoType: input.cargoType.slice(0, FIELD_LIMITS.cargoTypeMax),
    basePrice: Math.round(input.basePrice),
    itemsCount: Math.round(input.itemsCount),
    distance: Math.round(input.distance),
    extraLoading: Math.round(input.extraLoading),
    price: Math.round(input.price),
    status: 1,
    createdAt: now,
    updatedAt: now,
  });

  batch.set(trackingRef, {
    trackCode,
    orderId,
    customerUid: input.customerUid,
    customerFirstName: firstName,
    pickup: input.pickup.trim().slice(0, FIELD_LIMITS.addressMax),
    dropoff: input.dropoff.trim().slice(0, FIELD_LIMITS.addressMax),
    cargoType: input.cargoType.slice(0, FIELD_LIMITS.cargoTypeMax),
    itemsCount: Math.round(input.itemsCount),
    distance: Math.round(input.distance),
    price: Math.round(input.price),
    status: 1,
    createdAt: now,
    updatedAt: now,
  });

  try {
    await batch.commit();
    return { orderId, trackCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}`);
  }
}

export async function updateOrderStatusAtomic(
  orderId: string,
  trackCode: string,
  newStatus: OrderStatus
): Promise<void> {
  const batch = writeBatch(db);
  const now = serverTimestamp();

  batch.update(doc(db, 'orders', orderId), {
    status: newStatus,
    updatedAt: now,
  });

  batch.update(doc(db, 'tracking', trackCode), {
    status: newStatus,
    updatedAt: now,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function saveDriverConfig(config: DriverConfig): Promise<void> {
  const path = 'settings/driver';
  try {
    await setDoc(doc(db, 'settings', 'driver'), {
      name: config.name.trim().slice(0, 80),
      vehicle: config.vehicle.trim().slice(0, 100),
      phoneDisplay: config.phoneDisplay.trim().slice(0, 20),
      whatsappIntl: config.whatsappIntl.replace(/\D/g, '').slice(0, 15),
      kmRate: Math.max(0, Math.min(FIELD_LIMITS.rateMax, Math.round(config.kmRate))),
      itemRate: Math.max(0, Math.min(FIELD_LIMITS.rateMax, Math.round(config.itemRate))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function buildWhatsAppOrderUrl(
  whatsappIntl: string,
  vehicle: string,
  details: {
    name: string;
    phone: string;
    contactMethod: ContactMethod;
    pickup: string;
    dropoff: string;
    cargoType: string;
    itemsCount: number;
    distance: number;
    extraLoading: number;
    price: number;
  }
): string {
  const loadingText = details.extraLoading > 0 ? 'نعم (+مساعدة في التحميل)' : 'نقل فقط';
  const message = [
    `*طلب توصيل جديد (${vehicle})*`,
    `الزبون: ${details.name.trim()} (${details.phone.trim()})`,
    `وسيلة التواصل: ${details.contactMethod}`,
    `من: ${details.pickup.trim()}`,
    `إلى: ${details.dropoff.trim()}`,
    `الحمولة: ${details.cargoType}`,
    `عدد المواد: ${details.itemsCount} | المسافة: ${details.distance} كم`,
    `التحميل: ${loadingText}`,
    `التكلفة التقديرية: ${details.price} دج`,
  ].join('\n');

  const cleanPhone = whatsappIntl.replace(/\D/g, '');
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}
