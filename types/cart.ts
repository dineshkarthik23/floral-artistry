export type CartItem = {
  productId: string;
  quantity: number;
  name?: string;
  slug?: string;
  image?: string;
  pricePaise?: number;
};

export type CartState = {
  items: CartItem[];
};

export type CartAction =
  | { type: "SET_ITEMS"; items: CartItem[] }
  | { type: "ADD_ITEM"; item: CartItem }
  | { type: "REMOVE_ITEM"; productId: string }
  | { type: "UPDATE_QUANTITY"; productId: string; quantity: number }
  | { type: "CLEAR_CART" };

export type CartItemInput = CartItem;
