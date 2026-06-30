"use client";
// src/services/order/order.queries.ts
import { QUERY_KEYS } from "@/constants";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  checkoutComplete,
  checkoutPreview,
  checkoutStart,
  createOrder,
  getActiveOrders,
  getEstimatedWait,
  getOrderById,
  getOrderPage,
  getOrdersByTableToken,
  getRevenueStats,
  getTopProducts,
  payAllOrders,
  payOrder,
  updateOrderStatus,
} from "./order.api";
import {
  CheckoutCompletePayload,
  CheckoutPreviewPayload,
  CheckoutStartPayload,
  CreateOrderPayload,
  OrderPageParams,
  OrderStatus,
  PayAllOrdersPayload,
  PayOrderPayload,
} from "./order.types";
import { toast } from "sonner";
import { Period } from "../types";

// ─── Queries ──────────────────────────────────────────────────────────────────
// ===ADMIN===
export const useGetOrderPage = (params: OrderPageParams) => {
  return useQuery({
    queryKey: QUERY_KEYS.ORDERS.PAGE(params),
    queryFn: () => getOrderPage(params),
    staleTime: 30_000,
  });
};

export const useGetOrderByToken = (tableToken: string) => {
  return useQuery({
    queryKey: QUERY_KEYS.ORDERS.BY_TABLE_TOKEN(tableToken),
    queryFn: () => getOrdersByTableToken(tableToken),
    staleTime: 30_000,
    refetchInterval: 30_000,
  });
};

export const useGetOrderById = (orderId: string) => {
  return useQuery({
    queryKey: QUERY_KEYS.ORDERS.DETAIL(orderId),
    queryFn: () => getOrderById(orderId),
    staleTime: 15_000,
    refetchInterval: 15_000,
  });
};

export const useGetEstimatedWait = (orderId?: string) => {
  return useQuery({
    queryKey: QUERY_KEYS.ORDERS.ESTIMATED_WAIT(orderId),
    queryFn: () => getEstimatedWait(orderId),
  });
};

// ===STAFF===
export const useGetActiveOrder = () =>
  useQuery({
    queryKey: QUERY_KEYS.ORDERS.ACTIVE,
    queryFn: () => getActiveOrders(),
    staleTime: 10_000,
  });

// ===Revenue===
export const useGetRevenueStats = (period: Period) => {
  return useQuery({
    queryKey: QUERY_KEYS.REVENUE.STATS(period),
    queryFn: () => getRevenueStats(period),
    staleTime: 5 * 60 * 1000,
  });
};

export const useGetTopProducts = (limit = 5) =>
  useQuery({
    queryKey: QUERY_KEYS.REVENUE.TOP_PRODUCTS(limit),
    queryFn: () => getTopProducts(limit),
    staleTime: 5 * 60 * 1000,
  });

// ─── Mutations ────────────────────────────────────────────────────────────────

export const useCreateOrder = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateOrderPayload) => {
      return createOrder(data);
    },
    onSuccess: (createdOrder, variables) => {
      qc.invalidateQueries({
        queryKey: QUERY_KEYS.ORDERS.BY_TABLE_TOKEN(variables.tableToken),
      });
      qc.invalidateQueries({ queryKey: QUERY_KEYS.ORDERS.ESTIMATED_WAIT() });
      qc.invalidateQueries({ queryKey: QUERY_KEYS.ORDERS.ACTIVE });

      qc.invalidateQueries({
        queryKey: QUERY_KEYS.ORDERS.ESTIMATED_WAIT(createdOrder.id),
      });
    },
    onError: (e: Error) => toast.error(e.message),
  });
};

export const useUpdateOrderStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      orderId,
      status,
    }: {
      orderId: string;
      status: OrderStatus;
    }) => updateOrderStatus(orderId, status),
    onSuccess: (updatedOrder) => {
      qc.invalidateQueries({ queryKey: QUERY_KEYS.ORDERS.ACTIVE });
      qc.invalidateQueries({ queryKey: QUERY_KEYS.ORDERS.ALL });
      qc.invalidateQueries({
        queryKey: QUERY_KEYS.ORDERS.DETAIL(updatedOrder.id),
      });
      toast.success("Cập nhật trạng thái đơn hàng thành công");
    },
    onError: (e: Error) => toast.error(e.message),
  });
};

// export const useRequestPayment = () => {
//   return useMutation({
//     mutationFn: (orderId: string) => requestPayment(orderId),
//     onSuccess: () => toast.success("Đã gửi yêu cầu thanh toán đến quầy"),
//     onError: (e: Error) => toast.error(e.message),
//   });
// };

export const usePayOrder = (tableToken: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: PayOrderPayload) => payOrder(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEYS.ORDERS.ACTIVE });
      qc.invalidateQueries({
        queryKey: QUERY_KEYS.ORDERS.BY_TABLE_TOKEN(tableToken),
      });
      toast.success("Thanh toán thành công!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
};

export const usePayAllOrders = (tableToken: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: PayAllOrdersPayload) => payAllOrders(data),
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: QUERY_KEYS.ORDERS.BY_TABLE_TOKEN(tableToken),
      });
      qc.invalidateQueries({ queryKey: QUERY_KEYS.ORDERS.ACTIVE });
      toast.success("Đã thanh toán tất cả đơn hàng!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
};

export const useCheckoutPreview = (
  payload: CheckoutPreviewPayload,
  enabled = true,
) => {
  return useQuery({
    queryKey: [
      "checkout",
      "preview",
      payload.tableToken,
      payload.orderIds?.join(",") ?? "all",
    ],
    queryFn: () => checkoutPreview(payload),
    enabled: enabled && Boolean(payload.tableToken),
    staleTime: 15_000,
  });
}

export const useCheckoutStart = () => {
  return useMutation({
    mutationFn: (data: CheckoutStartPayload) => checkoutStart(data),
    onError: (e: Error) => toast.error(e.message),
  });
}

export const useCheckoutComplete = (tableToken: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CheckoutCompletePayload) => checkoutComplete(data),
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: QUERY_KEYS.ORDERS.BY_TABLE_TOKEN(tableToken),
      });
      qc.invalidateQueries({ queryKey: QUERY_KEYS.ORDERS.ACTIVE });
      toast.success("Thanh toán hoàn tất!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
