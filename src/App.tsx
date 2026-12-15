import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { ClipboardList, LogIn, LogOut, Search, ShieldCheck, Truck } from 'lucide-react';
import { DriverDashboardView } from './components/DriverDashboardView';
import { DriverVehicleBanner } from './components/DriverVehicleBanner';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OrderFormView } from './components/OrderFormView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { TrackOrderView } from './components/TrackOrderView';
import {
  ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  DEFAULT_DRIVER_CONFIG,
  DriverConfig,
  OrderRecord,
} from './types/delivery';

type ActiveTab = 'order' | 'track' | 'driver';

function getTimestampMillis(ts: unknown): number {
  if (ts && typeof ts === 'object' && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (typeof ts === 'number') return ts;
  return 0;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('order');
  const [trackCodeParam, setTrackCodeParam] = useState<string>('');

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAuthorizedAdmin, setIsAuthorizedAdmin] = useState(false);

  const [driver, setDriver] = useState<DriverConfig>(DEFAULT_DRIVER_CONFIG);
  const [myOrders, setMyOrders] = useState<OrderRecord[]>([]);

  // 1. Auth state listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        if (firebaseUser.email === ADMIN_EMAIL && firebaseUser.emailVerified) {
          setIsAuthorizedAdmin(true);
        } else {
          try {
            const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
            setIsAuthorizedAdmin(adminSnap.exists() && firebaseUser.emailVerified);
          } catch {
            setIsAuthorizedAdmin(false);
          }
        }
      } else {
        setIsAuthorizedAdmin(false);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // 2. Public driver config listener (/settings/driver)
  useEffect(() => {
    const unsubscribe = onSnapshot(
      doc(db, 'settings', 'driver'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<DriverConfig>;
          setDriver({
            ...DEFAULT_DRIVER_CONFIG,
            ...data,
          });
        }
      },
      (error) => {
        console.warn('Using default driver configuration:', error.message);
      }
    );
    return unsubscribe;
  }, []);

  // 3. Signed-in customer's own orders (single-field filter to avoid composite index requirement)
  useEffect(() => {
    if (!authReady || !user) {
      setMyOrders([]);
      return;
    }

    const path = 'orders';
    const q = query(
      collection(db, path),
      where('customerUid', '==', user.uid),
      limit(20)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => d.data() as OrderRecord);
        list.sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
        setMyOrders(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );

    return unsubscribe;
  }, [authReady, user]);

  const handleSignIn = async (): Promise<User | null> => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      return result.user;
    } catch (error) {
      console.error('Sign in cancelled or failed:', error);
      return null;
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleGoToTrack = (code: string) => {
    setTrackCodeParam(code);
    setActiveTab('track');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col pb-20 md:pb-8" dir="rtl">
      {/* Three-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('order')}
            className="text-lg sm:text-xl font-extrabold font-display tracking-tight text-blue-950 whitespace-nowrap shrink-0 cursor-pointer"
          >
            توصيل دوبلو
          </button>

          {/* Zone 2: Clean Single-Line Nav Links (Desktop) */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-600">
            <button
              type="button"
              onClick={() => setActiveTab('order')}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === 'order'
                  ? 'text-blue-950 underline underline-offset-8 decoration-2 decoration-amber-500'
                  : 'hover:text-slate-950'
              }`}
            >
              طلب توصيل
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('track')}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === 'track'
                  ? 'text-blue-950 underline underline-offset-8 decoration-2 decoration-amber-500'
                  : 'hover:text-slate-950'
              }`}
            >
              تتبع طلبي
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('driver')}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === 'driver'
                  ? 'text-blue-950 underline underline-offset-8 decoration-2 decoration-amber-500'
                  : 'hover:text-slate-950'
              }`}
            >
              لوحة السائق
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton />
            {authReady && !user && (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-blue-900 hover:bg-blue-800 px-3.5 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>تسجيل الدخول</span>
              </button>
            )}
            {authReady && user && (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="max-w-[96px] truncate">{user.displayName?.split(' ')[0] || 'خروج'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Responsive Container */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Driver Identity & Service Summary Column */}
          <aside className="lg:col-span-5 space-y-5">
            <DriverVehicleBanner driver={driver} />

            <div className="hidden lg:block bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <h3 className="text-sm font-bold text-slate-900">كيف تتم خدمة التوصيل</h3>
              <ol className="space-y-3 text-xs text-slate-600 leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-lg bg-blue-50 text-blue-900 font-mono-num font-bold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span>
                    <strong className="text-slate-900 block">احسب التكلفة وأرسل الطلب</strong>
                    حدد مسار الشحنة ونوع الحمولة لتحصل على السعر التقديري الفوري.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-lg bg-blue-50 text-blue-900 font-mono-num font-bold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span>
                    <strong className="text-slate-900 block">تأكيد سريع من السائق</strong>
                    يتواصل معك السائق عبر وسيلتك المفضلة لتأكيد موعد الانطلاق.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-lg bg-blue-50 text-blue-900 font-mono-num font-bold flex items-center justify-center shrink-0">
                    3
                  </span>
                  <span>
                    <strong className="text-slate-900 block">متابعة حية برمز التتبع</strong>
                    تابع وصول العربة خطوة بخطوة حتى لحظة التسليم.
                  </span>
                </li>
              </ol>
            </div>
          </aside>

          {/* Active Interactive Workspace */}
          <section className="lg:col-span-7 min-w-0">
            {activeTab === 'order' && (
              <OrderFormView
                driver={driver}
                user={user}
                myOrders={myOrders}
                onSignIn={handleSignIn}
                onGoToTrack={handleGoToTrack}
              />
            )}

            {activeTab === 'track' && (
              <TrackOrderView initialCode={trackCodeParam} myOrders={myOrders} />
            )}

            {activeTab === 'driver' && (
              <DriverDashboardView
                user={user}
                driver={driver}
                isAuthorizedAdmin={isAuthorizedAdmin}
                onSignIn={handleSignIn}
                onSignOut={handleSignOut}
              />
            )}
          </section>
        </div>
      </main>

      {/* Mobile Bottom Thumb-Zone Tab Bar (<= 15% viewport height) */}
      <nav
        aria-label="التنقل الرئيسي"
        className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-3 h-16">
          <button
            type="button"
            onClick={() => setActiveTab('order')}
            className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors cursor-pointer ${
              activeTab === 'order' ? 'text-blue-950' : 'text-slate-500'
            }`}
          >
            <ClipboardList className={`w-5 h-5 ${activeTab === 'order' ? 'text-blue-900' : ''}`} />
            <span>طلب توصيل</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('track')}
            className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors cursor-pointer ${
              activeTab === 'track' ? 'text-blue-950' : 'text-slate-500'
            }`}
          >
            <Search className={`w-5 h-5 ${activeTab === 'track' ? 'text-blue-900' : ''}`} />
            <span>تتبع طلبي</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('driver')}
            className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors cursor-pointer ${
              activeTab === 'driver' ? 'text-blue-950' : 'text-slate-500'
            }`}
          >
            <ShieldCheck className={`w-5 h-5 ${activeTab === 'driver' ? 'text-blue-900' : ''}`} />
            <span>لوحة السائق</span>
          </button>
        </div>
      </nav>

      {/* Quiet Desktop Footer */}
      <footer className="hidden md:block border-t border-slate-200/80 mt-10">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Truck className="w-3.5 h-3.5 text-blue-900" />
            <span>توصيل سريع - فيات دوبلو</span>
          </span>
          <span>خدمة النقل الحضري والضواحي</span>
        </div>
      </footer>

      <OfflineIndicator />
    </div>
  );
}
