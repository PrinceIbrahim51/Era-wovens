'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
// import { api } from '@/lib/api'; // LEGACY: only used by the disabled backend cart summary

// ---------------------------------------------------------------- toasts
type Toast = { id: number; tone: 'success' | 'error' | 'info'; message: string; action?: { label: string; href: string } };
const ToastCtx = createContext<(t: Omit<Toast, 'id'>) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

// ---------------------------------------------------------------- cart summary (badge)
type CartSummary = { regularUnits: number; bulkUnits: number };
const CartCtx = createContext<{ summary: CartSummary; refresh: () => void }>({ summary: { regularUnits: 0, bulkUnits: 0 }, refresh: () => {} });
export const useCartSummary = () => useContext(CartCtx);

// ---------------------------------------------------------------- browser cart (Order-now flow)
// The bag lives in this browser. Only SKUs and quantities are stored; prices always come from the
// server-side catalogue when the order is placed.
export type LocalCartItem = { slug: string; sku: string; quantity: number };
const LOCAL_CART_KEY = 'erawovens.cart.v1';
export const MAX_LINE_QUANTITY = 500;
type LocalCart = {
  items: LocalCartItem[];
  units: number;
  ready: boolean;
  add: (slug: string, sku: string, quantity: number) => void;
  setQuantity: (sku: string, quantity: number) => void;
  remove: (sku: string) => void;
  clear: () => void;
};
const LocalCartCtx = createContext<LocalCart>({
  items: [], units: 0, ready: false, add: () => {}, setQuantity: () => {}, remove: () => {}, clear: () => {},
});
export const useLocalCart = () => useContext(LocalCartCtx);

function readCart(): LocalCartItem[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(LOCAL_CART_KEY) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((i): i is LocalCartItem => !!i && typeof i.slug === 'string' && typeof i.sku === 'string' && Number.isInteger(i.quantity))
      .filter((i) => /^[a-z0-9-]{1,160}$/.test(i.slug) && /^[A-Za-z0-9._-]{1,60}$/.test(i.sku) && i.quantity >= 1)
      .map((i) => ({ slug: i.slug, sku: i.sku, quantity: Math.min(i.quantity, MAX_LINE_QUANTITY) }))
      .slice(0, 50);
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------- wishlist (device-local convenience only)
// ---------------------------------------------------------------- ordering availability (catalogue preview)
const OrderingCtx = createContext(true);
export const useOrderingOpen = () => useContext(OrderingCtx);

const WISHLIST_KEY = 'erawovens.wishlist.v1';
const WishCtx = createContext<{ slugs: string[]; toggle: (slug: string) => void; has: (slug: string) => boolean }>({
  slugs: [], toggle: () => {}, has: () => false,
});
export const useWishlist = () => useContext(WishCtx);

function readWishlist(): string[] {
  try {
    const raw = window.localStorage.getItem(WISHLIST_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string' && /^[a-z0-9-]{1,120}$/.test(s)).slice(0, 50) : [];
  } catch {
    return [];
  }
}

export function Providers({ children, orderingOpen = true }: { children: ReactNode; orderingOpen?: boolean }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const seq = useRef(0);
  const push = useCallback((t: Omit<Toast, 'id'>) => {
    const id = ++seq.current;
    setToasts((all) => [...all.slice(-2), { ...t, id }]);
    window.setTimeout(() => setToasts((all) => all.filter((x) => x.id !== id)), 5000);
  }, []);

  // ---- LEGACY (disabled): bag badge from the backend cart-service. Kept for reference; the
  // ---- Order-now flow uses the browser cart below instead. Uncomment to restore.
  // const [summary, setSummary] = useState<CartSummary>({ regularUnits: 0, bulkUnits: 0 });
  // const refresh = useCallback(() => {
  //   api<CartSummary>('/api/v1/cart/summary').then(setSummary).catch(() => {});
  // }, []);
  // useEffect(() => { if (orderingOpen) refresh(); }, [refresh, orderingOpen]);

  const [items, setItems] = useState<LocalCartItem[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setItems(readCart());
    setReady(true);
    const onStorage = (e: StorageEvent) => { if (e.key === LOCAL_CART_KEY) setItems(readCart()); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  const persist = useCallback((update: (prev: LocalCartItem[]) => LocalCartItem[]) => {
    setItems((prev) => {
      const next = update(prev);
      try { window.localStorage.setItem(LOCAL_CART_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
      return next;
    });
  }, []);
  const localCart = useMemo<LocalCart>(() => ({
    items,
    ready,
    units: items.reduce((n, i) => n + i.quantity, 0),
    add: (slug, sku, quantity) => persist((prev) => {
      const existing = prev.find((i) => i.sku === sku);
      if (existing) return prev.map((i) => (i.sku === sku ? { ...i, quantity: Math.min(MAX_LINE_QUANTITY, i.quantity + quantity) } : i));
      return [...prev, { slug, sku, quantity: Math.min(MAX_LINE_QUANTITY, quantity) }].slice(0, 50);
    }),
    setQuantity: (sku, quantity) => persist((prev) => prev.map((i) => (i.sku === sku ? { ...i, quantity: Math.max(1, Math.min(MAX_LINE_QUANTITY, quantity)) } : i))),
    remove: (sku) => persist((prev) => prev.filter((i) => i.sku !== sku)),
    clear: () => persist(() => []),
  }), [items, ready, persist]);
  const summary: CartSummary = useMemo(() => ({ regularUnits: localCart.units, bulkUnits: 0 }), [localCart.units]);
  const refresh = useCallback(() => {}, []);

  const [slugs, setSlugs] = useState<string[]>([]);
  useEffect(() => { setSlugs(readWishlist()); }, []);
  const toggle = useCallback((slug: string) => {
    setSlugs((prev) => {
      const next = prev.includes(slug) ? prev.filter((s) => s !== slug) : [slug, ...prev].slice(0, 50);
      try { window.localStorage.setItem(WISHLIST_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
      return next;
    });
  }, []);
  const wish = useMemo(() => ({ slugs, toggle, has: (s: string) => slugs.includes(s) }), [slugs, toggle]);
  const cart = useMemo(() => ({ summary, refresh }), [summary, refresh]);

  return (
    <OrderingCtx.Provider value={orderingOpen}>
    <ToastCtx.Provider value={push}>
      <LocalCartCtx.Provider value={localCart}>
      <CartCtx.Provider value={cart}>
        <WishCtx.Provider value={wish}>
          {children}
          <div aria-live="polite" aria-atomic="false" className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:items-end sm:pr-6">
            {toasts.map((t) => (
              <div key={t.id} role={t.tone === 'error' ? 'alert' : 'status'}
                className={`pointer-events-auto flex max-w-sm items-center gap-4 rounded-xl px-5 py-3.5 text-sm shadow-xl ring-1 ${
                  t.tone === 'error' ? 'bg-white text-danger ring-danger/30' : 'bg-plum text-ivory ring-black/10'}`}>
                <span>{t.message}</span>
                {t.action ? <a href={t.action.href} className="shrink-0 font-semibold underline underline-offset-4">{t.action.label}</a> : null}
              </div>
            ))}
          </div>
        </WishCtx.Provider>
      </CartCtx.Provider>
      </LocalCartCtx.Provider>
    </ToastCtx.Provider>
    </OrderingCtx.Provider>
  );
}
