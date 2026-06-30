// src/services/order/order.api.ts
import { request } from "@/lib/api-client";
import {
  CheckoutCompletePayload,
  CheckoutCompleteResult,
  CheckoutPreviewPayload,
  CheckoutPreviewResult,
  CheckoutStartPayload,
  CheckoutStartResult,
  CreateOrderPayload,
  OrderDto,
  OrderPageParams,
  OrderStatus,
  PayAllOrdersPayload,
  PayOrderPayload,
  RevenueStatsResult,
  TopProductItem,
} from "./order.types";
import { API } from "@/constants";
import { PageResult, Period } from "../types";


export const getOrderPage = (
  params: OrderPageParams,
): Promise<PageResult<OrderDto>> => request.get(API.ORDER.PAGE, { params });

export const getOrderById = (id: string): Promise<OrderDto> =>
  request.get(API.ORDER.DETAIL, { params: { id } });

export const getOrdersByTableToken = (
  tableToken: string,
): Promise<OrderDto[]> => request.get(`${API.ORDER.BY_TOKEN}/${tableToken}`);

export const getActiveOrders = (): Promise<OrderDto[]> =>
  request.get(`${API.ORDER.ACTIVE}`);

export const getEstimatedWait = (
  orderId?: string,
): Promise<{ estimatedMinutes: number }> =>
  request.get(API.ORDER.ESTIMATED_WAIT, {
    params: orderId ? { orderId } : undefined,
  });

export const createOrder = (data: CreateOrderPayload): Promise<OrderDto> =>
  request.post(API.ORDER.CREATE, data);

export const updateOrderStatus = (
  orderId: string,
  status: OrderStatus,
): Promise<OrderDto> =>
  request.put(API.ORDER.UPDATE_STATUS, { id: orderId, status });

export const requestPayment = (orderId: string): Promise<void> =>
  request.post(API.ORDER.REQUEST_PAYMENT, { orderId });

export const payOrder = (data: PayOrderPayload): Promise<OrderDto> =>
  request.post(API.ORDER.PAY, data);

export const payAllOrders = (data: PayAllOrdersPayload): Promise<OrderDto[]> =>
  request.post(API.ORDER.PAY_ALL, data);

export const getRevenueStats = (
  period: Period,
): Promise<RevenueStatsResult> => {
  return request.get(API.ORDER.STATS_REVENUE, { params: { period } });
};

export const getTopProducts = (limit = 5): Promise<TopProductItem[]> =>
  request.get(API.ORDER.STATS_TOP_PRODUCTS, { params: { limit } });

export const checkoutPreview = (
  data: CheckoutPreviewPayload,
): Promise<CheckoutPreviewResult> => request.post(API.ORDER.CHECKOUT_PREVIEW, data)

export const checkoutStart = (
  data: CheckoutStartPayload,
): Promise<CheckoutStartResult> => request.post(API.ORDER.CHECKOUT_START, data)

export const checkoutComplete = (
  data: CheckoutCompletePayload,
): Promise<CheckoutCompleteResult> =>
  request.post(API.ORDER.CHECKOUT_COMPLETE, data)
