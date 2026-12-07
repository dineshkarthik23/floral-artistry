export type OrderItemImage = {
  url: string;
  publicId?: string;
};

export type OrderItem = {
  productId: string;
  name: string;
  sku?: string;
  pricePaise: number;
  quantity: number;
  image?: OrderItemImage;
};

export type OrderAddress = {
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  deliveryInstructions?: string;
};

export type CustomerOrder = {
  _id: string;
  orderNumber: string;
  items: OrderItem[];
  deliveryAddress: OrderAddress;
  subtotalPaise: number;
  shippingPaise: number;
  discountPaise: number;
  totalPaise: number;
  orderStatus: string;
  paymentStatus: string;
  createdAt: string;
  updatedAt: string;
};

export type OrderPagination = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};
