import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  LogIn,
  MessageCircle,
  Package,
  Rocket,
  Search,
} from 'lucide-react';
import {
  buildWhatsAppOrderUrl,
  submitOrderAtomic,
  validateOrderInput,
} from '../services/deliveryService';
import {
  calculateDeliveryPrice,
  CARGO_OPTIONS,
  CONTACT_METHODS,
  ContactMethod,
  DriverConfig,
  FIELD_LIMITS,
  ORDER_STATUS_STEPS,
  OrderRecord,
} from '../types/delivery';

interface OrderFormViewProps {
  driver: DriverConfig;
  user: User | null;
  myOrders: OrderRecord[];
  onSignIn: () => Promise<User | null>;
  onGoToTrack: (code: string) => void;
}

export const OrderFormView: React.FC<OrderFormViewProps> = ({
  driver,
  user,
  myOrders,
  onSignIn,
  onGoToTrack,
}) => {
  const [name, setName] = useState(user?.displayName || '');
  const [phone, setPhone] = useState('');
  const [contactMethod, setContactMethod] = useState<ContactMethod>('مكالمة هاتفية');
  const [pickup, setPickup] = useState('');
  const [dropoff, setDropoff] = useState('');
  const [cargoId, setCargoId] = useState(CARGO_OPTIONS[0].id);
  const [itemsCount, setItemsCount] = useState(1);
  const [distance, setDistance] = useState(5);
  const [extraLoading, setExtraLoading] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<{
    orderId: string;
    trackCode: string;
    price: number;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const selectedCargo = useMemo(
    () => CARGO_OPTIONS.find((opt) => opt.id === cargoId) || CARGO_OPTIONS[0],
    [cargoId]
  );

  const totalPrice = useMemo(
    () =>
      calculateDeliveryPrice(
        selectedCargo.basePrice,
        distance,
        itemsCount,
        extraLoading,
        driver.kmRate,
        driver.itemRate
      ),
    [selectedCargo.basePrice, distance, itemsCount, extraLoading, driver.kmRate, driver.itemRate]
  );

  const whatsAppUrl = useMemo(
    () =>
      buildWhatsAppOrderUrl(driver.whatsappIntl, driver.vehicle, {
        name: name || 'زبون جديد',
        phone: phone || 'غير محدد',
        contactMethod,
        pickup: pickup || 'غير محدد',
        dropoff: dropoff || 'غير محدد',
        cargoType: selectedCargo.label,
        itemsCount,
        distance,
        extraLoading,
        price: totalPrice,
      }),
    [
      driver.whatsappIntl,
      driver.vehicle,
      name,
      phone,
      contactMethod,
      pickup,
      dropoff,
      selectedCargo.label,
      itemsCount,
      distance,
      extraLoading,
      totalPrice,
    ]
  );

  const canSendWhatsApp =
    name.trim().length >= FIELD_LIMITS.nameMin &&
    FIELD_LIMITS.phonePattern.test(phone.trim()) &&
    pickup.trim().length >= FIELD_LIMITS.addressMin &&
    dropoff.trim().length >= FIELD_LIMITS.addressMin;

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setCreatedOrder(null);

    const validationError = validateOrderInput({
      name,
      phone,
      contactMethod,
      pickup,
      dropoff,
      cargoType: selectedCargo.label,
      basePrice: selectedCargo.basePrice,
      itemsCount,
      distance,
      extraLoading,
      price: totalPrice,
    });

    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    setSubmitting(true);
    try {
      let activeUser = user;
      if (!activeUser) {
        activeUser = await onSignIn();
      }
      if (!activeUser) {
        setErrorMsg('يرجى تسجيل الدخول بحساب Google لحفظ الطلب في قاعدة البيانات وتفعيل التتبع الفوري.');
        setSubmitting(false);
        return;
      }

      const result = await submitOrderAtomic({
        customerUid: activeUser.uid,
        name,
        phone,
        contactMethod,
        pickup,
        dropoff,
        cargoType: selectedCargo.label,
        basePrice: selectedCargo.basePrice,
        itemsCount,
        distance,
        extraLoading,
        price: totalPrice,
      });

      setCreatedOrder({
        orderId: result.orderId,
        trackCode: result.trackCode,
        price: totalPrice,
      });
    } catch (err) {
      console.error(err);
      setErrorMsg('تعذر حفظ الطلب في السحابة حالياً. يمكنك المحاولة مجدداً أو الإرسال مباشرة عبر واتساب.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="space-y-6">
      {createdOrder && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-bold text-emerald-950">
                تم إرسال طلبك وحفظه بنجاح
              </h3>
              <p className="text-sm text-emerald-800 mt-1">
                احتفظ برمز التتبع التالي لمتابعة حالة شحنتك لحظة بلحظة:
              </p>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-emerald-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs text-slate-500 block">رمز التتبع الخاص بك</span>
              <span className="text-2xl font-bold font-mono-num text-blue-950 tracking-wider">
                #{createdOrder.trackCode}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyCode(createdOrder.trackCode)}
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                <span>{copiedCode ? 'تم النسخ' : 'نسخ الرمز'}</span>
              </button>
              <button
                type="button"
                onClick={() => onGoToTrack(createdOrder.trackCode)}
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
              >
                <Search className="w-4 h-4" />
                <span>تتبع طلبي الآن</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmitOrder}
        className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h1 className="text-xl font-bold text-slate-900">طلب توصيل جديد</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              أدخل تفاصيل الحمولة والمسار لمعرفة التكلفة الفورية وإرسال الطلب
            </p>
          </div>
          {!user && (
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5 text-blue-900" />
              <span>دخول سريع (Google)</span>
            </button>
          )}
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl bg-red-50 border border-red-200 p-3.5 text-sm text-red-800"
          >
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label htmlFor="cName" className="block text-sm font-semibold text-slate-700 mb-1.5">
              الاسم الكامل للزبون
            </label>
            <input
              id="cName"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={FIELD_LIMITS.nameMax}
              placeholder="أدخل اسمك الكامل"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cPhone" className="block text-sm font-semibold text-slate-700 mb-1.5">
                رقم الهاتف
              </label>
              <input
                id="cPhone"
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={FIELD_LIMITS.phoneMax}
                placeholder="0550000000"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-right font-mono-num text-slate-900 placeholder:text-slate-400 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                required
              />
            </div>

            <div>
              <label
                htmlFor="cContactMethod"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                وسيلة الاتصال المفضلة
              </label>
              <select
                id="cContactMethod"
                value={contactMethod}
                onChange={(e) => setContactMethod(e.target.value as ContactMethod)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
              >
                {CONTACT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cPickup" className="block text-sm font-semibold text-slate-700 mb-1.5">
                مكان الشحن (الانطلاق)
              </label>
              <input
                id="cPickup"
                type="text"
                value={pickup}
                onChange={(e) => setPickup(e.target.value)}
                maxLength={FIELD_LIMITS.addressMax}
                placeholder="مثال: علي منجلي وحدة 5"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                required
              />
            </div>

            <div>
              <label
                htmlFor="cDropoff"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                مكان التوصيل (الوجهة)
              </label>
              <input
                id="cDropoff"
                type="text"
                value={dropoff}
                onChange={(e) => setDropoff(e.target.value)}
                maxLength={FIELD_LIMITS.addressMax}
                placeholder="مثال: الخروب وسط"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cType" className="block text-sm font-semibold text-slate-700 mb-1.5">
                نوع الحمولة
              </label>
              <select
                id="cType"
                value={cargoId}
                onChange={(e) => setCargoId(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
              >
                {CARGO_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="cItemsCount"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                عدد القطع / المواد
              </label>
              <input
                id="cItemsCount"
                type="number"
                min={FIELD_LIMITS.itemsMin}
                max={FIELD_LIMITS.itemsMax}
                value={itemsCount}
                onChange={(e) =>
                  setItemsCount(Math.max(1, Math.min(FIELD_LIMITS.itemsMax, Number(e.target.value) || 1)))
                }
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono-num text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="cDistance"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                المسافة التقديرية (كم)
              </label>
              <input
                id="cDistance"
                type="number"
                min={FIELD_LIMITS.distanceMin}
                max={FIELD_LIMITS.distanceMax}
                value={distance}
                onChange={(e) =>
                  setDistance(
                    Math.max(1, Math.min(FIELD_LIMITS.distanceMax, Number(e.target.value) || 1))
                  )
                }
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono-num text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
              />
            </div>

            <div>
              <label htmlFor="cExtra" className="block text-sm font-semibold text-slate-700 mb-1.5">
                مساعدة في التحميل
              </label>
              <select
                id="cExtra"
                value={extraLoading}
                onChange={(e) => setExtraLoading(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
              >
                <option value={0}>نقل فقط</option>
                <option value={500}>مع التحميل والتنزيل (+500 دج)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Live Price Estimate */}
        <div className="rounded-2xl bg-amber-50/90 border border-amber-300/80 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-amber-950">التكلفة التقديرية الإجمالية</p>
              <p className="text-xs text-amber-800 mt-0.5">
                سيتم تأكيد الطلب والاتصال بك فوراً عبر {contactMethod}
              </p>
            </div>
            <div className="text-left">
              <span className="text-2xl sm:text-3xl font-extrabold font-mono-num text-amber-900">
                {totalPrice.toLocaleString('en-US')} دج
              </span>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-amber-200/70 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-amber-900/80 font-mono-num">
            <span>الأساسي: {selectedCargo.basePrice} دج</span>
            <span aria-hidden="true">·</span>
            <span>المسافة: {distance * driver.kmRate} دج</span>
            {itemsCount > 1 && (
              <>
                <span aria-hidden="true">·</span>
                <span>قطع إضافية: {(itemsCount - 1) * driver.itemRate} دج</span>
              </>
            )}
            {extraLoading > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>التحميل: {extraLoading} دج</span>
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[48px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-900 hover:bg-blue-800 disabled:opacity-60 text-white font-bold text-sm px-5 py-3 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Rocket className="w-4 h-4 shrink-0" />
            <span>{submitting ? 'جاري حفظ الطلب...' : 'إرسال الطلب وحفظه للتتبع'}</span>
          </button>

          {canSendWhatsApp ? (
            <a
              href={whatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[48px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm px-5 py-3 transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>إرسال مباشر عبر واتساب</span>
            </a>
          ) : (
            <button
              type="button"
              onClick={() =>
                setErrorMsg(
                  'يرجى إكمال الاسم ورقم الهاتف ومكان الشحن والتوصيل أولاً لإرسال الطلب عبر واتساب.'
                )
              }
              className="min-h-[48px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600/90 hover:bg-emerald-700 text-white font-bold text-sm px-5 py-3 transition-colors cursor-pointer whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>إرسال مباشر عبر واتساب</span>
            </button>
          )}
        </div>
      </form>

      {user && myOrders.length > 0 && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Package className="w-4 h-4 text-blue-900" />
              <span>طلباتك الأخيرة</span>
            </h2>
            <span className="text-xs text-slate-500 font-mono-num">{myOrders.length} طلب</span>
          </div>

          <div className="divide-y divide-slate-100">
            {myOrders.slice(0, 5).map((ord) => {
              const stepInfo = ORDER_STATUS_STEPS.find((s) => s.status === ord.status);
              return (
                <button
                  key={ord.orderId}
                  type="button"
                  onClick={() => onGoToTrack(ord.trackCode)}
                  className="w-full py-3 flex items-center justify-between gap-3 text-right hover:bg-slate-50 rounded-xl px-2 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <span className="font-mono-num text-blue-900">#{ord.trackCode}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="truncate">
                        {ord.pickup} ← {ord.dropoff}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      <span>{stepInfo?.label || 'قيد المعالجة'}</span>
                      <span aria-hidden="true" className="mx-1.5">·</span>
                      <span className="font-mono-num">{ord.price} دج</span>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-blue-900 shrink-0">تتبع</span>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
