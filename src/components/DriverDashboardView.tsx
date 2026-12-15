import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import {
  AlertCircle,
  CheckCircle2,
  Lock,
  LogIn,
  LogOut,
  MessageCircle,
  PhoneCall,
  Save,
  Settings,
  ShieldAlert,
} from 'lucide-react';
import { ADMIN_EMAIL, db, handleFirestoreError, OperationType } from '../firebase';
import {
  saveDriverConfig,
  updateOrderStatusAtomic,
} from '../services/deliveryService';
import {
  DRIVER_DEFAULT_PIN,
  DriverConfig,
  ORDER_STATUS_STEPS,
  OrderRecord,
  OrderStatus,
} from '../types/delivery';

interface DriverDashboardViewProps {
  user: User | null;
  driver: DriverConfig;
  isAuthorizedAdmin: boolean;
  onSignIn: () => Promise<User | null>;
  onSignOut: () => Promise<void>;
}

export const DriverDashboardView: React.FC<DriverDashboardViewProps> = ({
  user,
  driver,
  isAuthorizedAdmin,
  onSignIn,
  onSignOut,
}) => {
  const [pinInput, setPinInput] = useState('');
  const [pinUnlocked, setPinUnlocked] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'all'>('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Driver settings editor
  const [showSettings, setShowSettings] = useState(false);
  const [editDriver, setEditDriver] = useState<DriverConfig>(driver);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSuccess, setSettingsSuccess] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  useEffect(() => {
    setEditDriver(driver);
  }, [driver]);

  useEffect(() => {
    if (!user || !isAuthorizedAdmin || !pinUnlocked) {
      setOrders([]);
      return;
    }

    setLoadingOrders(true);
    const path = 'orders';
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setOrders(snapshot.docs.map((d) => d.data() as OrderRecord));
        setLoadingOrders(false);
      },
      (error) => {
        setLoadingOrders(false);
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );

    return unsubscribe;
  }, [user, isAuthorizedAdmin, pinUnlocked]);

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'all') return orders;
    return orders.filter((o) => o.status === statusFilter);
  }, [orders, statusFilter]);

  const stats = useMemo(() => {
    const active = orders.filter((o) => o.status < 4).length;
    const delivered = orders.filter((o) => o.status === 4).length;
    const revenue = orders.reduce((acc, o) => acc + (o.price || 0), 0);
    return { total: orders.length, active, delivered, revenue };
  }, [orders]);

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === DRIVER_DEFAULT_PIN) {
      setPinUnlocked(true);
      setPinError(null);
    } else {
      setPinError('الرمز السري غير صحيح. الرمز الافتراضي هو 1234.');
    }
  };

  const handleStatusChange = async (order: OrderRecord, newStatus: OrderStatus) => {
    setUpdatingId(order.orderId);
    try {
      await updateOrderStatusAtomic(order.orderId, order.trackCode, newStatus);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsError(null);
    setSettingsSuccess(false);
    setSavingSettings(true);
    try {
      await saveDriverConfig(editDriver);
      setSettingsSuccess(true);
      setTimeout(() => setSettingsSuccess(false), 3000);
    } catch {
      setSettingsError('تعذر حفظ إعدادات السائق. تأكد من صحة البيانات المدخلة.');
    } finally {
      setSavingSettings(false);
    }
  };

  if (!user) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 text-center shadow-xs space-y-4">
        <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-900 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <div className="max-w-sm mx-auto space-y-1.5">
          <h2 className="text-lg font-bold text-slate-900">دخول السائق إلى لوحة التحكم</h2>
          <p className="text-sm text-slate-600">
            لإدارة الطلبات الواردة وتحديث حالة التوصيل، يرجى تسجيل الدخول بحساب السائق المعتمد.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onSignIn()}
          className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-bold text-sm px-6 py-3 transition-colors cursor-pointer"
        >
          <LogIn className="w-4 h-4" />
          <span>تسجيل الدخول بحساب Google</span>
        </button>
      </div>
    );
  }

  if (!isAuthorizedAdmin) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 text-center shadow-xs space-y-4">
        <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <div className="max-w-md mx-auto space-y-1.5">
          <h2 className="text-lg font-bold text-slate-900">حساب غير مخول للوحة السائق</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            أنت مسجل الدخول حالياً بالحساب <span className="font-mono-num font-semibold">{user.email}</span>.
            الوصول إلى لوحة السائق مخصص لحساب الإدارة المعتمد (<span className="font-mono-num">{ADMIN_EMAIL}</span>).
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onSignOut()}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold text-sm px-5 py-2.5 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>تسجيل الخروج والتبديل لحساب السائق</span>
        </button>
      </div>
    );
  }

  if (!pinUnlocked) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs max-w-md mx-auto space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-900 flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">التحقق من الرمز السري للسائق</h2>
            <p className="text-xs text-slate-500">أدخل الرمز السري لفتح الطلبات الواردة</p>
          </div>
        </div>

        {pinError && (
          <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-800">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{pinError}</span>
          </div>
        )}

        <form onSubmit={handlePinSubmit} className="space-y-3">
          <input
            type="password"
            dir="ltr"
            inputMode="numeric"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder="أدخل الرمز السري (الافتراضي: 1234)"
            className="w-full min-h-[46px] rounded-xl border border-slate-300 px-4 py-2.5 text-center text-base font-mono-num tracking-widest focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
            required
          />
          <button
            type="submit"
            className="w-full min-h-[46px] rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-bold text-sm py-3 transition-colors cursor-pointer"
          >
            دخول إلى لوحة السائق
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <span className="text-xs text-slate-500 block">إجمالي الطلبات</span>
          <span className="text-2xl font-bold font-mono-num text-slate-900 mt-1 block">
            {stats.total}
          </span>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <span className="text-xs text-slate-500 block">طلبات نشطة</span>
          <span className="text-2xl font-bold font-mono-num text-blue-900 mt-1 block">
            {stats.active}
          </span>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <span className="text-xs text-slate-500 block">تم تسليمها</span>
          <span className="text-2xl font-bold font-mono-num text-emerald-700 mt-1 block">
            {stats.delivered}
          </span>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <span className="text-xs text-slate-500 block">إجمالي المداخيل</span>
          <span className="text-xl font-bold font-mono-num text-amber-800 mt-1 block">
            {stats.revenue.toLocaleString('en-US')} دج
          </span>
        </div>
      </div>

      {/* Main Driver Workspace */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-900">الطلبات الواردة (تحديث لحظي)</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              تغيير حالة الطلب يحدّث واجهة تتبع الزبون مباشرة
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4 text-blue-900" />
            <span>{showSettings ? 'إخفاء الإعدادات' : 'إعدادات السائق والأسعار'}</span>
          </button>
        </div>

        {showSettings && (
          <form
            onSubmit={handleSaveSettings}
            className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-4"
          >
            <h3 className="text-sm font-bold text-slate-900">تعديل بيانات السائق والتسعيرة</h3>

            {settingsError && (
              <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">
                {settingsError}
              </div>
            )}
            {settingsSuccess && (
              <div className="flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>تم حفظ التغييرات وتحديث البطاقة للزبائن بنجاح.</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">اسم السائق</label>
                <input
                  type="text"
                  value={editDriver.name}
                  onChange={(e) => setEditDriver({ ...editDriver, name: e.target.value })}
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">وصف العربة</label>
                <input
                  type="text"
                  value={editDriver.vehicle}
                  onChange={(e) => setEditDriver({ ...editDriver, vehicle: e.target.value })}
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">رقم الهاتف</label>
                <input
                  type="text"
                  dir="ltr"
                  value={editDriver.phoneDisplay}
                  onChange={(e) => setEditDriver({ ...editDriver, phoneDisplay: e.target.value })}
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono-num text-right"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">رقم واتساب الدولي</label>
                <input
                  type="text"
                  dir="ltr"
                  value={editDriver.whatsappIntl}
                  onChange={(e) => setEditDriver({ ...editDriver, whatsappIntl: e.target.value })}
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono-num text-right"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">سعر الكيلومتر (دج)</label>
                <input
                  type="number"
                  min={0}
                  max={5000}
                  value={editDriver.kmRate}
                  onChange={(e) => setEditDriver({ ...editDriver, kmRate: Number(e.target.value) || 0 })}
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono-num"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">سعر القطعة الإضافية (دج)</label>
                <input
                  type="number"
                  min={0}
                  max={5000}
                  value={editDriver.itemRate}
                  onChange={(e) =>
                    setEditDriver({ ...editDriver, itemRate: Number(e.target.value) || 0 })
                  }
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono-num"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold px-4 py-2 transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{savingSettings ? 'جاري الحفظ...' : 'حفظ الإعدادات'}</span>
            </button>
          </form>
        )}

        {/* Filter Segmented Control */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            الكل
          </button>
          {ORDER_STATUS_STEPS.map((st) => (
            <button
              key={st.status}
              type="button"
              onClick={() => setStatusFilter(st.status)}
              className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === st.status
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        {loadingOrders ? (
          <div className="py-10 text-center text-sm text-slate-500">
            جاري الاتصال بقاعدة البيانات...
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500 bg-slate-50 rounded-xl border border-slate-100">
            لا توجد طلبات ضمن هذا التصنيف حالياً.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredOrders.map((o) => {
              const cleanCustomerWa = o.phone.replace(/\D/g, '');
              const intlWa = cleanCustomerWa.startsWith('0')
                ? `213${cleanCustomerWa.slice(1)}`
                : cleanCustomerWa;

              return (
                <article
                  key={o.orderId}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-num font-bold text-blue-950 text-sm">
                          #{o.trackCode}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="font-bold text-slate-900 text-sm">{o.name}</span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="text-xs text-slate-600">{o.contactMethod}</span>
                      </div>
                      <p className="text-xs text-slate-700 mt-1">
                        {o.pickup} ← {o.dropoff}
                        <span aria-hidden="true" className="mx-1.5 text-slate-300">·</span>
                        <span className="font-mono-num">{o.distance} كم</span>
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {o.cargoType}
                        <span aria-hidden="true" className="mx-1.5 text-slate-300">·</span>
                        <span className="font-mono-num">العدد: {o.itemsCount}</span>
                        {o.extraLoading > 0 && (
                          <>
                            <span aria-hidden="true" className="mx-1.5 text-slate-300">·</span>
                            <span>مع التحميل</span>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="text-left">
                      <span className="font-mono-num text-base font-extrabold text-amber-800">
                        {o.price.toLocaleString('en-US')} دج
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/70">
                    <a
                      href={`tel:${o.phone}`}
                      className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-2 transition-colors whitespace-nowrap"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      <span>اتصال</span>
                    </a>

                    <a
                      href={`https://wa.me/${intlWa}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-white hover:bg-emerald-50 text-emerald-800 text-xs font-bold px-3.5 py-2 transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>واتساب</span>
                    </a>

                    <select
                      aria-label={`تغيير حالة الطلب ${o.trackCode}`}
                      disabled={updatingId === o.orderId}
                      value={o.status}
                      onChange={(e) =>
                        void handleStatusChange(o, Number(e.target.value) as OrderStatus)
                      }
                      className="flex-1 min-w-[160px] min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-blue-900 focus:outline-none"
                    >
                      {ORDER_STATUS_STEPS.map((st) => (
                        <option key={st.status} value={st.status}>
                          {st.status}. {st.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
