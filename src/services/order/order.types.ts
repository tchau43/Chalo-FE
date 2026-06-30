// src/services/order/order.types.ts

import { PageParam } from "../types";

// ============================================================================
// 1. CORE ENUMS & CONSTANTS (Trạng thái và hằng số cốt lõi)
// ============================================================================
export const ORDER_STATUS = [
  "PENDING",
  "CONFIRMED",
  "PREPARING",
  "READY",
  "COMPLETED",
  "CANCELLED",
] as const;
export type OrderStatus = (typeof ORDER_STATUS)[number];

// ============================================================================
// 2. DTO - DATA TRANSFER OBJECTS 
// ============================================================================
export interface OrderItemDto {
  id: string;
  productId: string;
  productName: string;
  productImageUrl: string | null;
  price: number;
  quantity: number;
  subtotal: number;
  note: string | null;
}

export interface OrderDto {
  id: string;
  tableId: string;
  tableName: string;
  tableToken: string;
  items: OrderItemDto[];
  status: OrderStatus;
  paidStatus: boolean;
  totalAmount: number;
  estimateWaitMinutes: number | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// 3. PAYLOADS & PARAMS (Dữ liệu từ Client gửi lên Server qua API)
// ============================================================================
export interface CreateOrderPayload {
  tableToken: string;
  items: { productId: string; quantity: number; note?: string }[];
  note?: string;
}

export interface OrderPageParams extends PageParam {
  status?: OrderStatus;
  tableId?: string;
  date?: string;
  paidStatus?: boolean;
}

export interface PayOrderPayload {
  orderId: string;
}

export interface PayAllOrdersPayload {
  tableToken: string;
}

// ============================================================================
// 4. STATS & ANALYTICS (Dữ liệu trả về chuyên biệt cho phần Thống kê)
// ============================================================================
export interface RevenueDataPoint {
  label: string;
  revenue: number;
  orderCount: number;
}

export interface RevenueStatsResult {
  data: RevenueDataPoint[];
  totalRevenue: number;
  totalOrders: number;
}

export interface TopProductItem {
  productId: string;
  productName: string;
  totalQuantity: number;
  totalRevenue: number;
}

// ============================================================================
// 5. UI & LOCAL STATE (Dữ liệu dùng nội bộ để render Component/State Frontend)
// ============================================================================
export interface CartItem {
  productId: string;
  productName: string;
  productImageUrl: string | null;
  price: number;
  quantity: number;
  note?: string;
}

export interface CheckoutPreviewPayload {
  tableToken: string;
  orderIds?: string[];
}

export type CheckoutStartPayload = CheckoutPreviewPayload;

export interface CheckoutCompletePayload {
  tableToken: string;
  clientSecret: string;
}

export interface CheckoutPreviewResult {
  tableId: string;
  tableName: string;
  tableToken: string;
  orderIds: string[];
  totalAmount: number;
  orders: OrderDto[];
}

export interface CheckoutStartResult extends CheckoutPreviewResult {
  sessionId: string;
  clientSecret: string;
  expiresAt: string;
}

export interface CheckoutCompleteResult {
  sessionId: string;
  tableToken: string;
  orderIds: string[];
  totalAmount: number;
  status: string;
  orders: OrderDto[];
}
