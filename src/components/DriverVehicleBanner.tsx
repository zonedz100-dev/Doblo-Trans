import React, { useState } from 'react';
import { PhoneCall, ShieldCheck, Truck } from 'lucide-react';
import { DriverConfig } from '../types/delivery';

interface DriverVehicleBannerProps {
  driver: DriverConfig;
}

export const DriverVehicleBanner: React.FC<DriverVehicleBannerProps> = ({ driver }) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <section
      aria-label="بطاقة تعريف السائق والعربة"
      className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs"
    >
      <div className="relative h-44 sm:h-52 lg:h-56 w-full bg-slate-900 overflow-hidden">
        {!imgFailed ? (
          <img
            src="/src/assets/images/doblo_delivery_van_1797292107391.jpg"
            alt="عربة التوصيل فيات دوبلو"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-center"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-blue-950 via-blue-900 to-slate-900 flex flex-col items-center justify-center text-white/90 gap-2 p-4">
            <Truck className="w-12 h-12 text-amber-400" />
            <span className="text-sm font-semibold">{driver.vehicle}</span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />

        <div className="absolute bottom-0 inset-x-0 p-4 sm:p-5 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-amber-300 mb-0.5 truncate">
              نقل سريع وموثوق داخل المدينة والضواحي
            </p>
            <h2 className="text-lg sm:text-xl font-bold text-white truncate">
              السائق: {driver.name}
            </h2>
            <p className="text-xs sm:text-sm text-slate-200 truncate">{driver.vehicle}</p>
          </div>

          <a
            href={`tel:${driver.phoneDisplay}`}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs sm:text-sm px-4 py-2.5 transition-colors whitespace-nowrap shrink-0 shadow-sm"
          >
            <PhoneCall className="w-4 h-4 shrink-0" />
            <span>اتصل الآن</span>
          </a>
        </div>
      </div>

      <div className="px-4 sm:px-5 py-3.5 bg-slate-50/70 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
            <ShieldCheck className="w-4 h-4 text-blue-900" />
            <span>تسعيرة واضحة ومباشرة</span>
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span className="font-mono-num">{driver.kmRate} دج / كم</span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span className="font-mono-num">{driver.itemRate} دج / قطعة إضافية</span>
        </div>
        <span className="font-mono-num font-semibold text-slate-700" dir="ltr">
          {driver.phoneDisplay}
        </span>
      </div>
    </section>
  );
};
