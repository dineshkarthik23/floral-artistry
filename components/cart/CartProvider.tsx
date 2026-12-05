"use client";

import {
  createContext,
  type Dispatch,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
} from "react";

import type {
  CartAction,
  CartItem,
  CartItemInput,
  CartState,
} from "@/types/cart";

const CART_STORAGE_KEY = "floral-artistry-cart-v1";
const CART_STORAGE_VERSION = 1;
const initialState: CartState = { items: [] };

type StoredCart = {
  version: number;
  items: unknown;
};

type CartContextValue = {
  items: CartItem[];
  itemCount: number;
  subtotalPaise: number;
  hydrated: boolean;
  dispatch: Dispatch<CartAction>;
  addItem: (item: CartItemInput) => void;
  removeItem: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
};

const CartContext = createContext<CartContextValue | undefined>(undefined);

function isValidProductId(productId: unknown): productId is string {
  return typeof productId === "string" && productId.trim().length > 0;
}

function isValidQuantity(quantity: unknown): quantity is number {
  return typeof quantity === "number" && Number.isSafeInteger(quantity) && quantity >= 1;
}

function isValidPrice(pricePaise: unknown): pricePaise is number {
  return typeof pricePaise === "number" && Number.isSafeInteger(pricePaise) && pricePaise >= 0;
}

function sanitizeItem(value: unknown): CartItem | null {
  if (typeof value !== "object" || value === null) return null;

  const item = value as Record<string, unknown>;
  if (!isValidProductId(item.productId) || !isValidQuantity(item.quantity)) return null;

  return {
    productId: item.productId,
    quantity: item.quantity,
    ...(typeof item.name === "string" ? { name: item.name } : {}),
    ...(typeof item.slug === "string" ? { slug: item.slug } : {}),
    ...(typeof item.image === "string" ? { image: item.image } : {}),
    ...(isValidPrice(item.pricePaise) ? { pricePaise: item.pricePaise } : {}),
  };
}

function sanitizeStoredCart(value: unknown): CartState {
  if (typeof value !== "object" || value === null) return initialState;

  const stored = value as Partial<StoredCart>;
  if (stored.version !== CART_STORAGE_VERSION || !Array.isArray(stored.items)) {
    return initialState;
  }

  const items = stored.items
    .map(sanitizeItem)
    .filter((item): item is CartItem => item !== null);

  return { items };
}

function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case "ADD_ITEM": {
      if (!isValidProductId(action.item.productId) || !isValidQuantity(action.item.quantity)) {
        return state;
      }

      const existingItem = state.items.find((item) => item.productId === action.item.productId);
      if (!existingItem) {
        return { items: [...state.items, action.item] };
      }

      return {
        items: state.items.map((item) =>
          item.productId === action.item.productId
            ? { ...item, ...action.item, quantity: item.quantity + action.item.quantity }
            : item
        ),
      };
    }

    case "REMOVE_ITEM":
      return { items: state.items.filter((item) => item.productId !== action.productId) };

    case "UPDATE_QUANTITY":
      if (!isValidQuantity(action.quantity)) return state;
      return {
        items: state.items.map((item) =>
          item.productId === action.productId
            ? { ...item, quantity: action.quantity }
            : item
        ),
      };

    case "CLEAR_CART":
      return initialState;

    default:
      return state;
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, initialState);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const storedValue = window.localStorage.getItem(CART_STORAGE_KEY);
      if (storedValue) {
        dispatch({
          type: "CLEAR_CART",
        });
        const parsedValue: unknown = JSON.parse(storedValue);
        const storedState = sanitizeStoredCart(parsedValue);
        for (const item of storedState.items) {
          dispatch({ type: "ADD_ITEM", item });
        }
      }
    } catch {
      // Ignore unavailable storage and malformed data; the cart starts empty.
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;

    try {
      window.localStorage.setItem(
        CART_STORAGE_KEY,
        JSON.stringify({ version: CART_STORAGE_VERSION, items: state.items })
      );
    } catch {
      // Storage can be unavailable or full; in-memory cart behavior continues.
    }
  }, [hydrated, state.items]);

  const value = useMemo<CartContextValue>(() => {
    const itemCount = state.items.reduce((total, item) => total + item.quantity, 0);
    const subtotalPaise = state.items.reduce(
      (total, item) => total + (item.pricePaise ?? 0) * item.quantity,
      0
    );

    return {
      items: state.items,
      itemCount,
      subtotalPaise,
      hydrated,
      dispatch,
      addItem: (item) => dispatch({ type: "ADD_ITEM", item }),
      removeItem: (productId) => dispatch({ type: "REMOVE_ITEM", productId }),
      updateQuantity: (productId, quantity) =>
        dispatch({ type: "UPDATE_QUANTITY", productId, quantity }),
      clearCart: () => dispatch({ type: "CLEAR_CART" }),
    };
  }, [hydrated, state.items]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within CartProvider");
  }
  return context;
}
