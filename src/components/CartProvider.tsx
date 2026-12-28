"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { CART_STORAGE_KEY } from "@/lib/constants";

export type CartProduct = {
  id: string;
  name: string;
  priceCents: number;
  stock: number;
  imagePath: string;
};

export type CartLine = CartProduct & {
  quantity: number;
};

type CartContextValue = {
  items: CartLine[];
  itemCount: number;
  hydrated: boolean;
  addGeneration: number;
  addItem: (product: CartProduct, quantity?: number) => string | null;
  setQuantity: (productId: string, quantity: number) => string | null;
  removeItem: (productId: string) => void;
  clearCart: () => void;
  syncStock: (products: Array<{ id: string; stock: number; priceCents: number; name: string }>) => void;
};

const CartContext = createContext<CartContextValue | null>(null);
const EMPTY_CART: CartLine[] = [];

let cartItems: CartLine[] = EMPTY_CART;
let hydrated = false;
let addGeneration = 0;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function readStoredCart(): CartLine[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as CartLine[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistCart(items: CartLine[]) {
  window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
}

function ensureHydrated() {
  if (!hydrated && typeof window !== "undefined") {
    cartItems = readStoredCart();
    hydrated = true;
  }
}

function subscribe(listener: () => void) {
  ensureHydrated();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  ensureHydrated();
  return cartItems;
}

function getHydratedSnapshot() {
  ensureHydrated();
  return hydrated;
}

function getServerCartSnapshot() {
  return EMPTY_CART;
}

function getServerHydratedSnapshot() {
  return false;
}

function getAddGenerationSnapshot() {
  return addGeneration;
}

function getServerAddGenerationSnapshot() {
  return 0;
}

function setCartItems(next: CartLine[]) {
  cartItems = next;
  if (typeof window !== "undefined") {
    persistCart(next);
  }
  emit();
}

export function CartProvider({ children }: { children: ReactNode }) {
  const items = useSyncExternalStore(subscribe, getSnapshot, getServerCartSnapshot);
  const isHydrated = useSyncExternalStore(
    subscribe,
    getHydratedSnapshot,
    getServerHydratedSnapshot,
  );
  const latestAddGeneration = useSyncExternalStore(
    subscribe,
    getAddGenerationSnapshot,
    getServerAddGenerationSnapshot,
  );

  const addItem = useCallback((product: CartProduct, quantity = 1) => {
    const existing = cartItems.find((item) => item.id === product.id);
    const nextQuantity = (existing?.quantity ?? 0) + quantity;

    if (product.stock <= 0) {
      return `${product.name} is out of stock.`;
    }

    if (nextQuantity > product.stock) {
      return product.stock === 1
        ? `Only 1 unit of ${product.name} is available.`
        : `Only ${product.stock} units of ${product.name} are available.`;
    }

    addGeneration += 1;

    if (existing) {
      setCartItems(
        cartItems.map((item) =>
          item.id === product.id ? { ...item, ...product, quantity: nextQuantity } : item,
        ),
      );
    } else {
      setCartItems([...cartItems, { ...product, quantity }]);
    }

    return null;
  }, []);

  const setQuantity = useCallback((productId: string, quantity: number) => {
    const existing = cartItems.find((item) => item.id === productId);
    if (!existing) {
      return null;
    }

    if (quantity <= 0) {
      setCartItems(cartItems.filter((item) => item.id !== productId));
      return null;
    }

    if (quantity > existing.stock) {
      return existing.stock === 1
        ? `Only 1 unit of ${existing.name} is available.`
        : `Only ${existing.stock} units of ${existing.name} are available.`;
    }

    setCartItems(
      cartItems.map((item) => (item.id === productId ? { ...item, quantity } : item)),
    );
    return null;
  }, []);

  const removeItem = useCallback((productId: string) => {
    setCartItems(cartItems.filter((item) => item.id !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setCartItems([]);
  }, []);

  const syncStock = useCallback(
    (products: Array<{ id: string; stock: number; priceCents: number; name: string }>) => {
      const byId = new Map(products.map((product) => [product.id, product]));
      let changed = false;
      const next = cartItems.map((item) => {
        const latest = byId.get(item.id);
        if (!latest) {
          return item;
        }
        if (
          item.name === latest.name &&
          item.stock === latest.stock &&
          item.priceCents === latest.priceCents
        ) {
          return item;
        }
        changed = true;
        return {
          ...item,
          name: latest.name,
          stock: latest.stock,
          priceCents: latest.priceCents,
        };
      });

      if (changed) {
        setCartItems(next);
      }
    },
    [],
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      itemCount: items.reduce((count, item) => count + item.quantity, 0),
      hydrated: isHydrated,
      addGeneration: latestAddGeneration,
      addItem,
      setQuantity,
      removeItem,
      clearCart,
      syncStock,
    }),
    [items, isHydrated, latestAddGeneration, addItem, setQuantity, removeItem, clearCart, syncStock],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within CartProvider.");
  }
  return context;
}
