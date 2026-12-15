import React, { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  AlertCircle,
  Check,
  MapPin,
  Package,
  Search,
  Truck,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  FIELD_LIMITS,
  ORDER_STATUS_STEPS,
  OrderRecord,
  TrackingSummary,
} from '../types/delivery';

interface TrackOrderViewProps {
  initialCode?: string;
  myOrders: OrderRecord[];
}

export const TrackOrderView: React.FC<TrackOrderViewProps> = ({ initialCode = '', myOrders }) => {
  const [inputCode, setInputCode] = useState(initialCode);
  const [activeCode, setActiveCode] = useState(initialCode);
  const [tracking, setTracking] = useState<TrackingSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialCode && initialCode !== activeCode) {
      setInputCode(initialCode);
      setActiveCode(initialCode);
    }
  }, [initialCode, activeCode]);

  useEffect(() => {
    const clean = activeCode.trim();
    if (!clean) {
      setTracking(null);
      setNotFound(false);
      setLoading(false);
      return;
    }

    if (!FIELD_LIMITS.trackCodePattern.test(clean)) {
      setTracking(null);
      setNotFound(false);
      setErrorMsg('يرجى إدخال رمز تتبع صحيح مكون من أرقام فقط (مثال: 4821).');
      return;
    }

    setErrorMsg(null);
    setLoading(true);
    setNotFound(false);

    const path = `tracking/${clean}`;
    const unsubscribe = onSnapshot(
      doc(db, 'tracking', clean),
      (snap) => {
        setLoading(false);
        if (!snap.exists()) {
          setTracking(null);
          setNotFound(true);
        } else {
          setTracking(snap.data() as TrackingSummary);
          setNotFound(false);
        }
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.GET, path);
      }
    );

    return unsubscribe;
  }, [activeCode]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveCode(inputCode.trim());
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">تتبع حالة طلبك مباشرة</h1>
        <p className="text-xs text-slate-500 mt-1">
          أدخل رمز التتبع المكون من 4 أرقام لمتابعة مراحل التوصيل لحظة بلحظة
        </p>
      </div>

      <form onSubmit={handleSearch} className="flex gap-2.5">
        <input
          type="text"
          dir="ltr"
          inputMode="numeric"
          value={inputCode}
          onChange={(e) => setInputCode(e.target.value)}
          placeholder="4821"
          aria-label="رمز التتبع"
          className="flex-1 min-h-[46px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base font-mono-num text-center tracking-widest text-slate-900 placeholder:text-slate-400 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
        />
        <button
          type="submit"
          className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-bold text-sm px-5 py-2.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Search className="w-4 h-4" />
          <span>بحث</span>
        </button>
      </form>

      {myOrders.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500 font-medium">رموز طلباتك:</span>
          {myOrders.slice(0, 4).map((o) => (
            <button
              key={o.orderId}
              type="button"
              onClick={() => {
                setInputCode(o.trackCode);
                setActiveCode(o.trackCode);
              }}
              className={`min-h-[36px] px-3 py-1 rounded-lg font-mono-num font-semibold border transition-colors cursor-pointer ${
                activeCode === o.trackCode
                  ? 'bg-blue-900 text-white border-blue-900'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              #{o.trackCode}
            </button>
          ))}
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2.5 rounded-xl bg-red-50 border border-red-200 p-3.5 text-sm text-red-800">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {loading && (
        <div className="py-10 text-center text-sm text-slate-500">
          جاري جلب حالة الطلب من قاعدة البيانات...
        </div>
      )}

      {notFound && !loading && (
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-6 text-center space-y-1.5">
          <Package className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-semibold text-slate-800">
            لم يتم العثور على طلب بالرمز <span className="font-mono-num">#{activeCode}</span>
          </p>
          <p className="text-xs text-slate-500">تأكد من كتابة الرمز الصحيح الذي استلمته عند الطلب.</p>
        </div>
      )}

      {tracking && !loading && (
        <div className="space-y-6 pt-2 border-t border-slate-100">
          <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono-num text-base font-bold text-blue-950">
                  #{tracking.trackCode}
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className="text-sm font-bold text-slate-900">
                  الزبون: {tracking.customerFirstName}
                </span>
              </div>
              <span className="font-mono-num text-base font-extrabold text-amber-800">
                {tracking.price.toLocaleString('en-US')} دج
              </span>
            </div>

            <div className="flex items-center gap-2 text-sm text-slate-700">
              <MapPin className="w-4 h-4 text-blue-900 shrink-0" />
              <span>
                {tracking.pickup} ← {tracking.dropoff}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>{tracking.cargoType}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">العدد: {tracking.itemsCount}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">المسافة: {tracking.distance} كم</span>
            </div>
          </div>

          {/* 4-Step Live Status Tracker */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Truck className="w-4 h-4 text-blue-900" />
              <span>مراحل تنفيذ التوصيل</span>
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {ORDER_STATUS_STEPS.map((step) => {
                const isCompleted = step.status <= tracking.status;
                const isCurrent = step.status === tracking.status;
                return (
                  <div
                    key={step.status}
                    className={`rounded-xl border p-3.5 transition-colors ${
                      isCurrent
                        ? 'bg-blue-950 text-white border-blue-950'
                        : isCompleted
                          ? 'bg-emerald-50 text-emerald-950 border-emerald-200'
                          : 'bg-slate-50 text-slate-400 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold font-mono-num ${
                          isCurrent
                            ? 'bg-amber-400 text-slate-950'
                            : isCompleted
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {isCompleted && !isCurrent ? <Check className="w-4 h-4" /> : step.status}
                      </span>
                      {isCurrent && (
                        <span className="text-[11px] font-semibold text-amber-300">المرحلة الحالية</span>
                      )}
                    </div>
                    <p className="text-sm font-bold">{step.label}</p>
                    <p
                      className={`text-[11px] mt-1 leading-relaxed ${
                        isCurrent
                          ? 'text-slate-200'
                          : isCompleted
                            ? 'text-emerald-800'
                            : 'text-slate-400'
                      }`}
                    >
                      {step.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
