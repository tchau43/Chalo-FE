# Đánh giá Phase 6 + Sửa lỗi + Phase 7

---

## PHẦN 1 — Đánh giá Phase 6

### ✅ Những gì đã đúng

- `useGetActiveOrder()` gọi đúng `/order/active` — đúng luồng
- SSE dùng hook typed `useSSE` với `SSEEventType/SSEPayload` — đúng
- Kanban 4 cột PENDING/CONFIRMED/PREPARING/READY, bỏ COMPLETED — đúng
- Âm thanh chỉ beep khi `prevCount > 0` — tránh false positive lúc mount — đúng
- `TableDto` đã dùng `activeOrders[]` thay `currentOrderId` — đúng
- `TableDrawer` hiển thị đầy đủ status + paidStatus từng đơn — đúng
- `order.handlers.ts` có handler `/order/active` đúng filter — đúng
- `useRequestPayment` đã comment out — đúng

### ⚠️ Các vấn đề cần sửa trước Phase 7

**1. `useSSE.ts` — còn `console.log` debug (line 7474)**
```ts
// Xóa dòng này:
console.log(">>>>>>>>>>>>>>>>>>>> e", e);
```

**2. `staff/orders/page.tsx` — import `useGetOrderPage` không dùng**
```ts
// Xóa khỏi import:
useGetOrderPage,  // không còn dùng trong Kanban
```

**3. `staff/orders/page.tsx` — `payment_request` case vẫn còn nhưng tính năng đã bỏ**
```ts
// Hiện tại:
case "payment_request":
  toast.info(`🙋 Bàn ${(data as SSEPayload["payment_request"]).tableName} yêu cầu thanh toán`)
  qc.invalidateQueries(...)

// Đây là SSE event từ BE — vẫn có thể xảy ra nếu BE cũ
// Giữ lại nhưng chỉ invalidate cache, bỏ toast (đã bỏ tính năng này phía customer)
```

**4. `order.queries.ts` — `requestPayment` vẫn được import dù hook đã comment out**
```ts
// Xóa khỏi import trong order.queries.ts:
requestPayment,
```

**5. `src/app/test/page.tsx` — file debug còn tồn tại**
Nên xóa hoặc chuyển về `src/app/test/` với route không public.

**6. `TableCard` — bug nhỏ: `orderCount && (...)` thay vì `orderCount > 0 && (...)`**
```tsx
// Hiện tại (truthy check có thể falsy nếu orderCount = 0 nhưng vẫn ok):
{table.status === "OCCUPIED" && orderCount && (

// Chuẩn hơn:
{table.status === "OCCUPIED" && orderCount > 0 && (
```

**7. `order.handlers.ts` — mock `by-token` filter chưa lọc `paidStatus`**
```ts
// Hiện tại — lọc theo status nhưng không lọc paidStatus:
.filter(o => o.tableToken === token && o.status !== "COMPLETED" && o.status !== "CANCELLED")

// Cần thêm: đơn COMPLETED nhưng chưa paid vẫn phải hiện với customer
.filter(o =>
  o.tableToken === token &&
  o.status !== "CANCELLED" &&
  !(o.status === "COMPLETED" && o.paidStatus === true)
)
```

---

## PHẦN 2 — Sửa lỗi Phase 1-6 (áp dụng trước Phase 7)

Đây là danh sách file cần patch, viết đủ để copy-paste trực tiếp.

### Fix 1 — `src/hooks/useSSE.ts` — Xóa console.log

```ts
// src/hooks/useSSE.ts
"use client";
import { OrderStatus } from "@/services/order/order.types";
import { useCallback, useEffect, useRef } from "react";

export const ALL_SSE_EVENTS = [
  "new_order",
  "order_status_changed",
  "payment_request",
  "payment_request_batch",
  "payment_completed",
] as const;

export type SSEEventType = (typeof ALL_SSE_EVENTS)[number];

export interface SSEPayload {
  new_order: { orderId: string; tableId: string; tableName: string };
  order_status_changed: {
    orderId: string;
    status: OrderStatus;
    tableId: string;
    tableName: string;
  };
  payment_request: { orderId: string; tableId: string; tableName: string };
  payment_request_batch: {
    orderIds: string[];
    tableId: string;
    tableName: string;
    totalAmount: number;
  };
  payment_completed: {
    sessionId: string;
    tableId: string;
    tableToken: string;
    orderIds: string[];
    totalAmount: number;
  };
}

interface UseSSEOptions {
  url: string;
  token: string | null;
  onEvent: <T extends SSEEventType>(type: T, data: SSEPayload[T]) => void;
  reconnectDelay?: number;
  enabled?: boolean;
}

export function useSSE({
  url,
  onEvent,
  token,
  enabled = true,
  reconnectDelay = 3000,
}: UseSSEOptions) {
  const esRef = useRef<EventSource | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onEventRef = useRef(onEvent);

  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  const connect = useCallback(() => {
    if (!enabled || !token) return;

    const sseUrl = `${url}?token=${encodeURIComponent(token)}`;
    const es = new EventSource(sseUrl);
    esRef.current = es;

    ALL_SSE_EVENTS.forEach((type) => {
      es.addEventListener(type, (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data);
          onEventRef.current(type, data);
        } catch {}
      });
    });

    es.onerror = () => {
      es.close();
      esRef.current = null;
      timerRef.current = setTimeout(connect, reconnectDelay);
    };
  }, [url, enabled, reconnectDelay, token]);

  useEffect(() => {
    connect();
    return () => {
      esRef.current?.close();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [connect]);
}
```

---

### Fix 2 — `src/services/order/order.queries.ts` — Xóa import `requestPayment`

```ts
"use client";
// src/services/order/order.queries.ts
import { QUERY_KEYS } from "@/constants";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createOrder,
  getActiveOrders,
  getEstimatedWait,
  getOrderById,
  getOrderPage,
  getOrdersByTableToken,
  payAllOrders,
  payOrder,
  updateOrderStatus,
  // requestPayment đã bỏ — không import nữa
} from "./order.api";
import {
  CreateOrderPayload,
  OrderPageParams,
  OrderStatus,
  PayAllOrdersPayload,
  PayOrderPayload,
} from "./order.types";
import { toast } from "sonner";

export const useGetOrderPage = (params: OrderPageParams) =>
  useQuery({
    queryKey: QUERY_KEYS.ORDERS.PAGE(params),
    queryFn: () => getOrderPage(params),
    staleTime: 30_000,
  });

export const useGetOrderByToken = (tableToken: string) =>
  useQuery({
    queryKey: QUERY_KEYS.ORDERS.BY_TABLE_TOKEN(tableToken),
    queryFn: () => getOrdersByTableToken(tableToken),
    staleTime: 30_000,
    refetchInterval: 30_000,
  });

export const useGetOrderById = (orderId: string) =>
  useQuery({
    queryKey: QUERY_KEYS.ORDERS.DETAIL(orderId),
    queryFn: () => getOrderById(orderId),
    staleTime: 15_000,
    refetchInterval: 15_000,
  });

export const useGetEstimatedWait = (orderId?: string) =>
  useQuery({
    queryKey: QUERY_KEYS.ORDERS.ESTIMATED_WAIT(orderId),
    queryFn: () => getEstimatedWait(orderId),
  });

export const useGetActiveOrder = () =>
  useQuery({
    queryKey: QUERY_KEYS.ORDERS.ACTIVE,
    queryFn: () => getActiveOrders(),
    staleTime: 10_000,
  });

export const useCreateOrder = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateOrderPayload) => createOrder(data),
    onSuccess: (createdOrder, variables) => {
      qc.invalidateQueries({
        queryKey: QUERY_KEYS.ORDERS.BY_TABLE_TOKEN(variables.tableToken),
      });
      qc.invalidateQueries({ queryKey: QUERY_KEYS.ORDERS.ESTIMATED_WAIT() });
      qc.invalidateQueries({
        queryKey: QUERY_KEYS.ORDERS.ESTIMATED_WAIT(createdOrder.id),
      });
      qc.invalidateQueries({ queryKey: QUERY_KEYS.ORDERS.ACTIVE });
    },
    onError: (e: Error) => toast.error(e.message),
  });
};

export const useUpdateOrderStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ orderId, status }: { orderId: string; status: OrderStatus }) =>
      updateOrderStatus(orderId, status),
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
```

---

### Fix 3 — `src/app/(staff)/staff/orders/page.tsx` — Xóa import thừa + fix payment_request

```tsx
"use client";
// src/app/(staff)/staff/orders/page.tsx
import { API, QUERY_KEYS } from "@/constants";
import { SSEPayload, useSSE } from "@/hooks/useSSE";
import {
  useGetActiveOrder,
  useUpdateOrderStatus,
} from "@/services/order/order.queries";
import { OrderDto, OrderStatus } from "@/services/order/order.types";
import { useAuthStore } from "@/stores/auth.store";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { KanbanColumn } from "./_components/KanbanColumn";
import { SpinnerIcon } from "@/components/shared/icons/SpinnerIcon";

export const KANBAN_COLUMNS: {
  status: OrderStatus;
  label: string;
  emoji: string;
  bgColor: string;
  textColor: string;
  borderColor: string;
}[] = [
  {
    status: "PENDING",
    label: "Chờ xác nhận",
    emoji: "📋",
    bgColor: "bg-yellow-50 dark:bg-yellow-950/20",
    textColor: "text-yellow-700 dark:text-yellow-400",
    borderColor: "border-yellow-200 dark:border-yellow-800/50",
  },
  {
    status: "CONFIRMED",
    label: "Đã xác nhận",
    emoji: "✅",
    bgColor: "bg-blue-50 dark:bg-blue-950/20",
    textColor: "text-blue-700 dark:text-blue-400",
    borderColor: "border-blue-200 dark:border-blue-800/50",
  },
  {
    status: "PREPARING",
    label: "Đang pha chế",
    emoji: "☕",
    bgColor: "bg-orange-50 dark:bg-orange-950/20",
    textColor: "text-orange-700 dark:text-orange-400",
    borderColor: "border-orange-200 dark:border-orange-800/50",
  },
  {
    status: "READY",
    label: "Sẵn sàng",
    emoji: "🔔",
    bgColor: "bg-green-50 dark:bg-green-950/20",
    textColor: "text-green-700 dark:text-green-400",
    borderColor: "border-green-200 dark:border-green-800/50",
  },
];

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080/api";

export const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  PENDING: "CONFIRMED",
  CONFIRMED: "PREPARING",
  PREPARING: "READY",
  READY: "COMPLETED",
};

export const NEXT_STATUS_LABEL: Partial<Record<OrderStatus, string>> = {
  PENDING: "Xác nhận",
  CONFIRMED: "Bắt đầu pha",
  PREPARING: "Sẵn sàng",
  READY: "Hoàn thành",
};

export default function StaffOrdersPage() {
  const qc = useQueryClient();
  const prevPendingCountRef = useRef<number>(0);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [isSSEConnected, setIsSSEConnected] = useState<boolean>(false);

  const accessToken = useAuthStore((s) => s.accessToken);

  const { data: activeOrders, isLoading, refetch } = useGetActiveOrder();
  const updateStatusMutation = useUpdateOrderStatus();

  useSSE({
    url: `${API_BASE}/${API.SSE.ORDER_EVENTS}`,
    token: accessToken,
    onEvent: (type, data) => {
      switch (type) {
        case "new_order":
          setIsSSEConnected(true);
          qc.invalidateQueries({ queryKey: QUERY_KEYS.ORDERS.ACTIVE });
          qc.invalidateQueries({ queryKey: QUERY_KEYS.ORDERS.ALL });
          break;
        case "order_status_changed":
          qc.invalidateQueries({ queryKey: QUERY_KEYS.ORDERS.ACTIVE });
          qc.invalidateQueries({ queryKey: QUERY_KEYS.ORDERS.ALL });
          break;
        case "payment_completed":
          qc.invalidateQueries({ queryKey: QUERY_KEYS.ORDERS.ACTIVE });
          qc.invalidateQueries({ queryKey: QUERY_KEYS.ORDERS.ALL });
          toast.success(
            `✅ Bàn đã thanh toán — ${(data as SSEPayload["payment_completed"]).totalAmount?.toLocaleString("vi-VN")}đ`,
            { duration: 5000 },
          );
          break;
        case "payment_request":
          // Tính năng request_payment phía customer đã bỏ,
          // nhưng BE vẫn có thể emit event này (backward compat) → chỉ refresh cache
          qc.invalidateQueries({ queryKey: QUERY_KEYS.ORDERS.ALL });
          break;
      }
    },
    enabled: !!accessToken,
    reconnectDelay: 3_000,
  });

  const pendingCount = (activeOrders ?? []).filter(
    (o) => o.status === "PENDING",
  ).length;

  useEffect(() => {
    if (pendingCount > prevPendingCountRef.current && prevPendingCountRef.current > 0) {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.value = 880;
        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.5);
      } catch {}
      toast.info("🔔 Có đơn hàng mới!", { duration: 4000 });
    }
    prevPendingCountRef.current = pendingCount;
  }, [pendingCount]);

  const handleStatusChange = async (orderId: string, status: OrderStatus) => {
    setUpdatingId(orderId);
    try {
      await updateStatusMutation.mutateAsync({ orderId, status });
    } finally {
      setUpdatingId(null);
    }
  };

  const ordersByStatus = KANBAN_COLUMNS.reduce<Record<OrderStatus, OrderDto[]>>(
    (acc, col) => {
      acc[col.status] = (activeOrders ?? []).filter(
        (o) => o.status === col.status,
      );
      return acc;
    },
    {} as Record<OrderStatus, OrderDto[]>,
  );

  const totalActive = activeOrders?.length ?? 0;

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shrink-0">
        <div>
          <h1 className="text-lg font-bold text-gray-900 dark:text-gray-100">
            Đơn hàng
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Real-time · {totalActive} đơn đang xử lý
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-green-600 dark:text-green-400">
            <span
              className={`size-2 rounded-full ${
                isSSEConnected ? "bg-green-500 animate-pulse" : "bg-gray-400"
              }`}
            />
            {isSSEConnected ? "Live" : "Connecting..."}
          </div>
          <button
            onClick={() => refetch()}
            className="rounded-lg border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
          >
            🔄 Làm mới
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex-1 flex items-center justify-center">
          <SpinnerIcon className="size-8 animate-spin text-brand-400" />
        </div>
      ) : (
        <div className="flex-1 overflow-x-auto p-4">
          <div className="flex gap-3 h-full pb-4">
            {KANBAN_COLUMNS.map((col) => (
              <KanbanColumn
                config={col}
                onStatusChange={handleStatusChange}
                updatingId={updatingId}
                orders={ordersByStatus[col.status] ?? []}
                key={col.status}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
```

---

### Fix 4 — `src/app/(staff)/staff/tables/_components/TableCard.tsx` — Fix truthy check

```tsx
// src/app/(staff)/staff/tables/_components/TableCard.tsx
import { TableDto } from "@/services/table";
import { STATUS_CONFIG } from "../page";

interface TableCardProps {
  table: TableDto;
  onClick: (table: TableDto) => void;
}

export const TableCard = ({ table, onClick }: TableCardProps) => {
  const cfg = STATUS_CONFIG[table.status];
  const orderCount = table.activeOrders.length;

  return (
    <button
      onClick={() => onClick(table)}
      className={`rounded-2xl border-2 p-4 text-left transition-all hover:shadow-md active:scale-[0.97] ${cfg.bgColor} ${cfg.borderColor}`}
    >
      <div className="flex items-center justify-between mb-3">
        <span className={`size-2.5 rounded-full ${cfg.dot}`} />
        <span
          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${cfg.badgeBg} ${cfg.textColor}`}
        >
          {cfg.label}
        </span>
      </div>

      <p className="text-base font-bold text-gray-900 dark:text-gray-100">
        {table.name}
      </p>

      {table.area && (
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
          {table.area}
        </p>
      )}

      {/* Fix: dùng > 0 thay vì truthy check */}
      {table.status === "OCCUPIED" && orderCount > 0 && (
        <p className={`text-xs font-semibold mt-2 ${cfg.textColor}`}>
          {orderCount} đơn đang xử lý
        </p>
      )}
    </button>
  );
};
```

---

### Fix 5 — `src/mocks/handlers/order.handlers.ts` — Fix filter `by-token`

Chỉ thay đoạn handler `by-token`:

```ts
// GET /api/order/by-token/:token (Customer)
// Filter: bỏ CANCELLED và bỏ (COMPLETED + đã paid) — đơn COMPLETED chưa paid vẫn hiện
http.get("*/api/order/by-token/:token", async ({ params }) => {
  await delay(300);
  const token = params.token as string;
  const tableOrders = orders
    .filter(
      (o) =>
        o.tableToken === token &&
        o.status !== "CANCELLED" &&
        !(o.status === "COMPLETED" && o.paidStatus === true),
    )
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  return ok(tableOrders);
}),
```

---

## PHẦN 3 — Phase 7

**Scope Phase 7 theo route.md:**
- Admin Dashboard — chart doanh thu (Recharts) + top sản phẩm + filter ngày/tuần/tháng
- Admin Settings — bật/tắt Estimated Wait Time + thông tin quán
- Admin Staff — CRUD tài khoản nhân viên
- In hóa đơn — `/print/receipt/[orderId]`

**Những gì bỏ qua (chưa có BE):**
- `sitemap.xml`, `robots.txt` — cần deploy trước
- Core Web Vitals audit — cần môi trường prod
- Error boundary / not-found.tsx / Suspense — thêm vào từng page khi làm

---

### 1. Mock handlers — Revenue + Top Products

Thêm vào `order.handlers.ts`:

```ts
// Thêm vào cuối mảng orderHandlers trong order.handlers.ts

  // GET /api/order/stats/revenue
  http.get("*/api/order/stats/revenue", async ({ request }) => {
    await delay(400);
    const url = new URL(request.url);
    const period = url.searchParams.get("period") ?? "week"; // day | week | month

    const today = new Date();
    const data: { label: string; revenue: number; orderCount: number }[] = [];

    if (period === "day") {
      // 7 ngày gần nhất
      for (let i = 6; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(d.getDate() - i);
        const label = d.toLocaleDateString("vi-VN", { weekday: "short", day: "numeric" });
        data.push({
          label,
          revenue: Math.floor(Math.random() * 3_000_000) + 500_000,
          orderCount: Math.floor(Math.random() * 40) + 10,
        });
      }
    } else if (period === "week") {
      // 8 tuần gần nhất
      for (let i = 7; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(d.getDate() - i * 7);
        const label = `T${Math.ceil((d.getDate()) / 7)} Th${d.getMonth() + 1}`;
        data.push({
          label,
          revenue: Math.floor(Math.random() * 15_000_000) + 3_000_000,
          orderCount: Math.floor(Math.random() * 200) + 50,
        });
      }
    } else {
      // 6 tháng gần nhất
      for (let i = 5; i >= 0; i--) {
        const d = new Date(today);
        d.setMonth(d.getMonth() - i);
        const label = `Th${d.getMonth() + 1}/${d.getFullYear()}`;
        data.push({
          label,
          revenue: Math.floor(Math.random() * 60_000_000) + 10_000_000,
          orderCount: Math.floor(Math.random() * 800) + 200,
        });
      }
    }

    const totalRevenue = data.reduce((s, d) => s + d.revenue, 0);
    const totalOrders = data.reduce((s, d) => s + d.orderCount, 0);
    return ok({ data, totalRevenue, totalOrders });
  }),

  // GET /api/order/stats/top-products
  http.get("*/api/order/stats/top-products", async ({ request }) => {
    await delay(350);
    const url = new URL(request.url);
    const limit = Number(url.searchParams.get("limit") ?? 5);

    const topProducts = [
      { productId: "prod_01", productName: "Cà phê đen đá", totalQuantity: 312, totalRevenue: 7_800_000 },
      { productId: "prod_08", productName: "Trà đào cam sả", totalQuantity: 280, totalRevenue: 12_600_000 },
      { productId: "prod_03", productName: "Bạc xỉu", totalQuantity: 245, totalRevenue: 8_575_000 },
      { productId: "prod_05", productName: "Espresso", totalQuantity: 198, totalRevenue: 6_930_000 },
      { productId: "prod_02", productName: "Cà phê sữa", totalQuantity: 187, totalRevenue: 5_610_000 },
      { productId: "prod_06", productName: "Matcha latte", totalQuantity: 143, totalRevenue: 7_150_000 },
      { productId: "prod_07", productName: "Sinh tố bơ", totalQuantity: 98, totalRevenue: 5_390_000 },
    ].slice(0, limit);

    return ok(topProducts);
  }),
```

---

### 2. `src/services/order/order.api.ts` — Thêm stats API

```ts
// Thêm vào cuối file order.api.ts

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

export const getRevenueStats = (
  period: "day" | "week" | "month",
): Promise<RevenueStatsResult> =>
  request.get(API.ORDER.STATS_REVENUE, { params: { period } });

export const getTopProducts = (limit = 5): Promise<TopProductItem[]> =>
  request.get(API.ORDER.STATS_TOP_PRODUCTS, { params: { limit } });
```

---

### 3. `src/services/order/order.queries.ts` — Thêm stats queries

Thêm vào cuối file `order.queries.ts`:

```ts
// Thêm import ở đầu:
import { getRevenueStats, getTopProducts } from "./order.api";

// Thêm vào cuối:
export const useGetRevenueStats = (period: "day" | "week" | "month") =>
  useQuery({
    queryKey: ["orders", "stats", "revenue", period],
    queryFn: () => getRevenueStats(period),
    staleTime: 5 * 60_000, // 5 phút
  });

export const useGetTopProducts = (limit = 5) =>
  useQuery({
    queryKey: ["orders", "stats", "top-products", limit],
    queryFn: () => getTopProducts(limit),
    staleTime: 5 * 60_000,
  });
```

---

### 4. `src/app/(admin)/admin/dashboard/page.tsx` — Dashboard hoàn chỉnh

```tsx
"use client";
// src/app/(admin)/admin/dashboard/page.tsx
import { SpinnerIcon } from "@/components/shared/icons/SpinnerIcon";
import {
  useGetRevenueStats,
  useGetTopProducts,
} from "@/services/order/order.queries";
import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type Period = "day" | "week" | "month";

const PERIOD_OPTIONS: { value: Period; label: string }[] = [
  { value: "day", label: "7 ngày" },
  { value: "week", label: "8 tuần" },
  { value: "month", label: "6 tháng" },
];

// ─── Custom Tooltip ────────────────────────────────────────────────────────────
const CustomTooltip = ({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { value: number; name: string }[];
  label?: string;
}) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-gray-100 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-lg px-4 py-3 text-sm">
      <p className="font-semibold text-gray-700 dark:text-gray-300 mb-2">
        {label}
      </p>
      {payload.map((p) => (
        <p key={p.name} className="text-gray-600 dark:text-gray-400">
          {p.name === "revenue" ? (
            <>
              Doanh thu:{" "}
              <span className="font-bold text-brand-600 dark:text-brand-400">
                {p.value.toLocaleString("vi-VN")}đ
              </span>
            </>
          ) : (
            <>
              Đơn hàng:{" "}
              <span className="font-bold text-blue-600 dark:text-blue-400">
                {p.value}
              </span>
            </>
          )}
        </p>
      ))}
    </div>
  );
};

// ─── StatCard ──────────────────────────────────────────────────────────────────
const StatCard = ({
  label,
  value,
  sub,
  emoji,
  color,
}: {
  label: string;
  value: string;
  sub?: string;
  emoji: string;
  color: string;
}) => (
  <div className="rounded-2xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 shadow-sm">
    <div className="flex items-start justify-between mb-3">
      <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
      <span className={`text-xl p-2 rounded-xl ${color}`}>{emoji}</span>
    </div>
    <p className="text-2xl font-black text-gray-900 dark:text-gray-100">
      {value}
    </p>
    {sub && (
      <p className="text-xs text-gray-400 dark:text-gray-600 mt-1">{sub}</p>
    )}
  </div>
);

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function AdminDashboardPage() {
  const [period, setPeriod] = useState<Period>("week");
  const [activeChart, setActiveChart] = useState<"revenue" | "orderCount">(
    "revenue",
  );

  const { data: revenueData, isLoading: isLoadingRevenue } =
    useGetRevenueStats(period);
  const { data: topProducts, isLoading: isLoadingTop } = useGetTopProducts(5);

  const maxRevenue = revenueData
    ? Math.max(...(revenueData.data ?? []).map((d) => d.revenue))
    : 0;

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-black text-gray-900 dark:text-gray-100">
          Dashboard
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Tổng quan hoạt động kinh doanh
        </p>
      </div>

      {/* Period selector */}
      <div className="flex gap-2">
        {PERIOD_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            onClick={() => setPeriod(opt.value)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors
              ${period === opt.value
                ? "bg-brand-400 text-white shadow-sm"
                : "bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700"}`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Stat cards */}
      {isLoadingRevenue ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div
              key={i}
              className="rounded-2xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 h-28 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Tổng doanh thu"
            value={`${((revenueData?.totalRevenue ?? 0) / 1_000_000).toFixed(1)}M đ`}
            sub={`${PERIOD_OPTIONS.find((o) => o.value === period)?.label} gần nhất`}
            emoji="💰"
            color="bg-brand-50 dark:bg-brand-900/20"
          />
          <StatCard
            label="Số đơn hàng"
            value={(revenueData?.totalOrders ?? 0).toLocaleString("vi-VN")}
            sub="Tất cả trạng thái"
            emoji="📋"
            color="bg-blue-50 dark:bg-blue-900/20"
          />
          <StatCard
            label="Trung bình / đơn"
            value={
              revenueData && revenueData.totalOrders > 0
                ? `${Math.round(revenueData.totalRevenue / revenueData.totalOrders).toLocaleString("vi-VN")}đ`
                : "—"
            }
            sub="Doanh thu / đơn"
            emoji="📊"
            color="bg-purple-50 dark:bg-purple-900/20"
          />
          <StatCard
            label="Sản phẩm bán chạy"
            value={topProducts?.[0]?.productName.split(" ").slice(0, 2).join(" ") ?? "—"}
            sub={
              topProducts?.[0]
                ? `${topProducts[0].totalQuantity} ly`
                : undefined
            }
            emoji="🏆"
            color="bg-amber-50 dark:bg-amber-900/20"
          />
        </div>
      )}

      {/* Revenue chart */}
      <div className="rounded-2xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
          <h2 className="text-base font-bold text-gray-900 dark:text-gray-100">
            Biểu đồ {activeChart === "revenue" ? "doanh thu" : "số đơn"}
          </h2>
          <div className="flex gap-2">
            <button
              onClick={() => setActiveChart("revenue")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors
                ${activeChart === "revenue"
                  ? "bg-brand-400 text-white"
                  : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400"}`}
            >
              Doanh thu
            </button>
            <button
              onClick={() => setActiveChart("orderCount")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors
                ${activeChart === "orderCount"
                  ? "bg-blue-500 text-white"
                  : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400"}`}
            >
              Số đơn
            </button>
          </div>
        </div>

        {isLoadingRevenue ? (
          <div className="h-64 flex items-center justify-center">
            <SpinnerIcon className="size-8 animate-spin text-brand-400" />
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <BarChart
              data={revenueData?.data ?? []}
              margin={{ top: 4, right: 8, left: 8, bottom: 4 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="currentColor"
                className="text-gray-100 dark:text-gray-800"
                vertical={false}
              />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: "currentColor" }}
                className="text-gray-500 dark:text-gray-400"
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "currentColor" }}
                className="text-gray-500 dark:text-gray-400"
                axisLine={false}
                tickLine={false}
                tickFormatter={
                  activeChart === "revenue"
                    ? (v: number) => `${(v / 1_000_000).toFixed(1)}M`
                    : undefined
                }
                width={activeChart === "revenue" ? 52 : 36}
              />
              <Tooltip content={<CustomTooltip />} />
              <Bar
                dataKey={activeChart}
                radius={[6, 6, 0, 0]}
                maxBarSize={48}
              >
                {(revenueData?.data ?? []).map((entry, index) => (
                  <Cell
                    key={index}
                    fill={
                      activeChart === "revenue"
                        ? entry.revenue === maxRevenue
                          ? "#f97316"
                          : "#fb923c"
                        : "#60a5fa"
                    }
                    opacity={
                      activeChart === "revenue"
                        ? entry.revenue === maxRevenue
                          ? 1
                          : 0.7
                        : 0.8
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Top products */}
      <div className="rounded-2xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 shadow-sm">
        <h2 className="text-base font-bold text-gray-900 dark:text-gray-100 mb-4">
          🏆 Top sản phẩm bán chạy
        </h2>
        {isLoadingTop ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div
                key={i}
                className="h-12 rounded-xl bg-gray-100 dark:bg-gray-800 animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {(topProducts ?? []).map((product, index) => {
              const maxQty = topProducts?.[0]?.totalQuantity ?? 1;
              const pct = Math.round((product.totalQuantity / maxQty) * 100);
              const medals = ["🥇", "🥈", "🥉"];
              return (
                <div key={product.productId} className="flex items-center gap-3">
                  <span className="text-lg w-6 shrink-0 text-center">
                    {medals[index] ?? `${index + 1}`}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-baseline mb-1">
                      <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 truncate pr-2">
                        {product.productName}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 shrink-0">
                        {product.totalQuantity} ly ·{" "}
                        <span className="font-semibold text-brand-600 dark:text-brand-400">
                          {(product.totalRevenue / 1_000_000).toFixed(1)}M đ
                        </span>
                      </p>
                    </div>
                    <div className="h-1.5 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-brand-400 transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
```

---

### 5. Mock handler cho Settings

Thêm vào `src/mocks/handlers/` một file mới:

```ts
// src/mocks/handlers/settings.handlers.ts
import { http, HttpResponse, delay } from "msw";

interface ShopSettings {
  shopName: string;
  address: string;
  phone: string;
  logoUrl: string | null;
  enableEstimatedWait: boolean;
}

let settings: ShopSettings = {
  shopName: "Chalo Coffee",
  address: "123 Đường Cà Phê, Q.1, TP.HCM",
  phone: "0909 123 456",
  logoUrl: null,
  enableEstimatedWait: true,
};

const ok = (data: unknown) =>
  HttpResponse.json({ code: 200, message: "success", data });

export const settingsHandlers = [
  http.get("*/api/settings", async () => {
    await delay(300);
    return ok(settings);
  }),

  http.put("*/api/settings", async ({ request }) => {
    await delay(400);
    const body = (await request.json()) as Partial<ShopSettings>;
    settings = { ...settings, ...body };
    return ok(settings);
  }),
];
```

Thêm vào `src/mocks/handlers/index.ts`:
```ts
import { settingsHandlers } from './settings.handlers';
export const handlers = [
  ...authHandlers,
  ...menuHandlers,
  ...tableHandlers,
  ...orderHandlers,
  ...settingsHandlers,  // ← thêm
];
```

Thêm vào `src/constants/api-endpoints.ts`:
```ts
SETTINGS: {
  GET: "/settings",
  UPDATE: "/settings",
},
```

---

### 6. `src/app/(admin)/admin/settings/page.tsx`

```tsx
"use client";
// src/app/(admin)/admin/settings/page.tsx
import { SpinnerIcon } from "@/components/shared/icons/SpinnerIcon";
import { Toggle } from "@/components/shared/ui/Toggle";
import { request } from "@/lib/api-client";
import { API } from "@/constants";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";

interface ShopSettings {
  shopName: string;
  address: string;
  phone: string;
  logoUrl: string | null;
  enableEstimatedWait: boolean;
}

const SETTINGS_KEY = ["admin", "settings"];

const getSettings = (): Promise<ShopSettings> =>
  request.get(API.SETTINGS.GET);

const updateSettings = (data: Partial<ShopSettings>): Promise<ShopSettings> =>
  request.put(API.SETTINGS.UPDATE, data);

export default function AdminSettingsPage() {
  const qc = useQueryClient();
  const { data: settings, isLoading } = useQuery({
    queryKey: SETTINGS_KEY,
    queryFn: getSettings,
  });

  const [form, setForm] = useState<Partial<ShopSettings>>({});

  useEffect(() => {
    if (settings) setForm(settings);
  }, [settings]);

  const updateMutation = useMutation({
    mutationFn: updateSettings,
    onSuccess: (updated) => {
      qc.setQueryData(SETTINGS_KEY, updated);
      toast.success("Đã lưu cài đặt");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const handleSave = () => updateMutation.mutate(form);

  if (isLoading)
    return (
      <div className="flex items-center justify-center h-64">
        <SpinnerIcon className="size-8 animate-spin text-brand-400" />
      </div>
    );

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-black text-gray-900 dark:text-gray-100">
          Cài đặt
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Cấu hình thông tin quán và tính năng
        </p>
      </div>

      {/* Thông tin quán */}
      <div className="rounded-2xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 shadow-sm space-y-4">
        <h2 className="text-base font-bold text-gray-900 dark:text-gray-100">
          Thông tin quán
        </h2>

        {(
          [
            { key: "shopName", label: "Tên quán", placeholder: "Chalo Coffee" },
            { key: "address", label: "Địa chỉ", placeholder: "123 Đường..." },
            { key: "phone", label: "Số điện thoại", placeholder: "0909..." },
          ] as const
        ).map(({ key, label, placeholder }) => (
          <div key={key}>
            <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1.5">
              {label}
            </label>
            <input
              value={(form[key] as string) ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
              placeholder={placeholder}
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-4 py-2.5 text-sm text-gray-900 dark:text-gray-100 outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-400/20 transition-colors"
            />
          </div>
        ))}
      </div>

      {/* Tính năng */}
      <div className="rounded-2xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 shadow-sm">
        <h2 className="text-base font-bold text-gray-900 dark:text-gray-100 mb-4">
          Tính năng
        </h2>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
              Hiển thị thời gian chờ
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              Bật khi quán đông để khách thông cảm. Tắt lúc vắng để giao diện
              gọn hơn.
            </p>
          </div>
          <Toggle
            checked={form.enableEstimatedWait ?? true}
            onChange={(v) =>
              setForm((f) => ({ ...f, enableEstimatedWait: v }))
            }
          />
        </div>
      </div>

      {/* Save button */}
      <button
        onClick={handleSave}
        disabled={updateMutation.isPending}
        className="w-full flex items-center justify-center gap-2 rounded-2xl bg-brand-400 hover:bg-brand-500 py-3.5 text-sm font-bold text-white transition-colors disabled:opacity-50 shadow-sm shadow-brand-400/20"
      >
        {updateMutation.isPending && (
          <SpinnerIcon className="size-4 animate-spin" />
        )}
        Lưu cài đặt
      </button>
    </div>
  );
}
```

---

### 7. `src/app/(admin)/admin/staff/page.tsx` — Quản lý nhân sự

```tsx
"use client";
// src/app/(admin)/admin/staff/page.tsx
import { SpinnerIcon } from "@/components/shared/icons/SpinnerIcon";
import { ConfirmDialog } from "@/components/shared/ui/ConfirmDialog";
import { request } from "@/lib/api-client";
import { API } from "@/constants";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

interface StaffUser {
  id: string;
  username: string;
  fullName: string;
  role: "ADMIN" | "MODERATOR";
  createdAt: string;
}

const STAFF_KEY = ["admin", "staff"];

const getStaff = (): Promise<{ list: StaffUser[]; total: number }> =>
  request.get(API.USER.PAGE, { params: { pageNo: 1, pageSize: 50 } });

const createStaff = (data: {
  username: string;
  fullName: string;
  password: string;
  role: "ADMIN" | "MODERATOR";
}): Promise<StaffUser> => request.post(API.USER.CREATE, data);

const deleteStaff = (id: string): Promise<null> =>
  request.delete(API.USER.DELETE, { params: { id } });

const ROLE_CONFIG = {
  ADMIN: {
    label: "Quản trị viên",
    bg: "bg-purple-100 dark:bg-purple-900/30",
    text: "text-purple-700 dark:text-purple-400",
  },
  MODERATOR: {
    label: "Nhân viên",
    bg: "bg-blue-100 dark:bg-blue-900/30",
    text: "text-blue-700 dark:text-blue-400",
  },
};

const emptyForm = {
  username: "",
  fullName: "",
  password: "",
  role: "MODERATOR" as "ADMIN" | "MODERATOR",
};

export default function AdminStaffPage() {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<StaffUser | null>(null);
  const [form, setForm] = useState(emptyForm);

  const { data, isLoading } = useQuery({
    queryKey: STAFF_KEY,
    queryFn: getStaff,
  });

  const createMutation = useMutation({
    mutationFn: createStaff,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: STAFF_KEY });
      toast.success("Tạo tài khoản thành công");
      setShowForm(false);
      setForm(emptyForm);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteStaff,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: STAFF_KEY });
      toast.success("Đã xóa tài khoản");
      setDeleteTarget(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const staff = data?.list ?? [];

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-gray-900 dark:text-gray-100">
            Nhân sự
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {staff.length} tài khoản
          </p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="rounded-xl bg-brand-400 hover:bg-brand-500 px-4 py-2.5 text-sm font-bold text-white transition-colors shadow-sm"
        >
          + Thêm tài khoản
        </button>
      </div>

      {/* Form tạo mới */}
      {showForm && (
        <div className="rounded-2xl border border-brand-200 dark:border-brand-800/50 bg-brand-50/30 dark:bg-brand-900/10 p-5 space-y-4">
          <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100">
            Tạo tài khoản mới
          </h2>
          <div className="grid grid-cols-2 gap-4">
            {(
              [
                { key: "fullName", label: "Họ tên", placeholder: "Nguyễn Văn A" },
                { key: "username", label: "Tên đăng nhập", placeholder: "nva_staff" },
                { key: "password", label: "Mật khẩu", placeholder: "••••••••", type: "password" },
              ] as const
            ).map(({ key, label, placeholder, type }) => (
              <div key={key} className={key === "fullName" ? "col-span-2" : ""}>
                <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1.5">
                  {label}
                </label>
                <input
                  type={type ?? "text"}
                  value={form[key]}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, [key]: e.target.value }))
                  }
                  placeholder={placeholder}
                  className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-4 py-2.5 text-sm text-gray-900 dark:text-gray-100 outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-400/20"
                />
              </div>
            ))}
            <div>
              <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1.5">
                Vai trò
              </label>
              <select
                value={form.role}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    role: e.target.value as "ADMIN" | "MODERATOR",
                  }))
                }
                className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-4 py-2.5 text-sm text-gray-900 dark:text-gray-100 outline-none focus:border-brand-400"
              >
                <option value="MODERATOR">Nhân viên</option>
                <option value="ADMIN">Quản trị viên</option>
              </select>
            </div>
          </div>
          <div className="flex gap-3 pt-1">
            <button
              onClick={() => {
                setShowForm(false);
                setForm(emptyForm);
              }}
              className="flex-1 rounded-xl border border-gray-200 dark:border-gray-700 py-2.5 text-sm font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
            >
              Huỷ
            </button>
            <button
              onClick={() => createMutation.mutate(form)}
              disabled={
                createMutation.isPending ||
                !form.username ||
                !form.fullName ||
                !form.password
              }
              className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-brand-400 hover:bg-brand-500 py-2.5 text-sm font-bold text-white transition-colors disabled:opacity-50"
            >
              {createMutation.isPending && (
                <SpinnerIcon className="size-4 animate-spin" />
              )}
              Tạo tài khoản
            </button>
          </div>
        </div>
      )}

      {/* Staff list */}
      {isLoading ? (
        <div className="flex items-center justify-center h-40">
          <SpinnerIcon className="size-8 animate-spin text-brand-400" />
        </div>
      ) : staff.length === 0 ? (
        <p className="text-center text-gray-400 py-20">Chưa có tài khoản nào</p>
      ) : (
        <div className="rounded-2xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {staff.map((s) => {
              const roleCfg = ROLE_CONFIG[s.role];
              return (
                <div
                  key={s.id}
                  className="flex items-center gap-4 px-5 py-4"
                >
                  {/* Avatar */}
                  <div className="size-10 rounded-full bg-brand-100 dark:bg-brand-900/30 flex items-center justify-center text-base font-bold text-brand-600 dark:text-brand-400 shrink-0">
                    {s.fullName.charAt(0).toUpperCase()}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 truncate">
                      {s.fullName}
                    </p>
                    <p className="text-xs text-gray-400 dark:text-gray-500 font-mono">
                      @{s.username}
                    </p>
                  </div>

                  {/* Role badge */}
                  <span
                    className={`text-[10px] font-semibold px-2.5 py-1 rounded-full shrink-0 ${roleCfg.bg} ${roleCfg.text}`}
                  >
                    {roleCfg.label}
                  </span>

                  {/* Delete */}
                  <button
                    onClick={() => setDeleteTarget(s)}
                    className="rounded-lg p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors shrink-0"
                  >
                    🗑️
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Confirm delete */}
      <ConfirmDialog
        open={!!deleteTarget}
        title="Xóa tài khoản"
        message={`Xóa tài khoản "${deleteTarget?.fullName}"? Hành động này không thể hoàn tác.`}
        confirmLabel="Xóa"
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
```

---

### 8. Mock handler cho User/Staff

Thêm vào `src/mocks/handlers/` file mới:

```ts
// src/mocks/handlers/user.handlers.ts
import { http, HttpResponse, delay } from "msw";

interface StaffUser {
  id: string;
  username: string;
  fullName: string;
  role: "ADMIN" | "MODERATOR";
  createdAt: string;
}

const generateId = () => `usr_${Math.random().toString(36).slice(2, 9)}`;

let users: StaffUser[] = [
  {
    id: "usr_admin_01",
    username: "admin",
    fullName: "Chủ quán",
    role: "ADMIN",
    createdAt: "2025-01-01",
  },
  {
    id: "usr_mod_01",
    username: "staff_01",
    fullName: "Nguyễn Thị Lan",
    role: "MODERATOR",
    createdAt: "2025-01-05",
  },
  {
    id: "usr_mod_02",
    username: "staff_02",
    fullName: "Trần Văn Minh",
    role: "MODERATOR",
    createdAt: "2025-02-10",
  },
];

const ok = (data: unknown) =>
  HttpResponse.json({ code: 200, message: "success", data });

export const userHandlers = [
  http.get("*/api/user/page", async () => {
    await delay(300);
    return ok({ list: users, total: users.length });
  }),

  http.post("*/api/user/create", async ({ request }) => {
    await delay(400);
    const body = (await request.json()) as Record<string, unknown>;
    const newUser: StaffUser = {
      id: generateId(),
      username: body.username as string,
      fullName: body.fullName as string,
      role: body.role as "ADMIN" | "MODERATOR",
      createdAt: new Date().toISOString().split("T")[0],
    };
    users.push(newUser);
    return ok(newUser);
  }),

  http.delete("*/api/user/delete", async ({ request }) => {
    await delay(300);
    const id = new URL(request.url).searchParams.get("id");
    const idx = users.findIndex((u) => u.id === id);
    if (idx === -1)
      return HttpResponse.json(
        { code: 404, message: "Không tìm thấy", data: null },
        { status: 404 },
      );
    users.splice(idx, 1);
    return ok(null);
  }),
];
```

Thêm vào `index.ts`:
```ts
import { userHandlers } from './user.handlers';
export const handlers = [
  ...authHandlers,
  ...menuHandlers,
  ...tableHandlers,
  ...orderHandlers,
  ...settingsHandlers,
  ...userHandlers,  // ← thêm
];
```

---

### 9. `src/app/print/receipt/[orderId]/page.tsx` — In hóa đơn

```tsx
// src/app/print/receipt/[orderId]/page.tsx
// Server Component — không cần "use client"
// Không nằm trong bất kỳ route group nào → truy cập trực tiếp

import { INTERNAL_API } from "@/constants/server";
import { API } from "@/constants";
import { OrderDto } from "@/services/order/order.types";

interface PageProps {
  params: Promise<{ orderId: string }>;
  searchParams: Promise<{ mode?: string }>;
}

async function fetchOrder(orderId: string): Promise<OrderDto | null> {
  try {
    const res = await fetch(
      `${INTERNAL_API}${API.ORDER.DETAIL}?id=${orderId}`,
      { cache: "no-store" },
    );
    if (!res.ok) return null;
    const json = await res.json();
    return json.data as OrderDto;
  } catch {
    return null;
  }
}

export default async function PrintReceiptPage({
  params,
  searchParams,
}: PageProps) {
  const { orderId } = await params;
  const { mode } = await searchParams;
  const isPreliminary = mode === "preliminary"; // "tạm tính" vs "hóa đơn"

  const order = await fetchOrder(orderId);

  if (!order) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-gray-500">Không tìm thấy đơn hàng</p>
      </div>
    );
  }

  const printedAt = new Date().toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <>
      {/* Nút in — chỉ hiện trên màn hình, ẩn khi in */}
      <div className="print:hidden flex gap-3 p-4 border-b bg-white sticky top-0 z-10">
        <button
          onClick={() => window.print()}
          className="rounded-xl bg-brand-400 hover:bg-brand-500 px-5 py-2.5 text-sm font-bold text-white transition-colors"
        >
          🖨️ In hóa đơn
        </button>
        <a
          href={`/print/receipt/${orderId}?mode=preliminary`}
          className={`rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors border ${
            isPreliminary
              ? "bg-amber-400 text-white border-amber-400"
              : "border-gray-200 text-gray-600 hover:bg-gray-50"
          }`}
        >
          📋 Tạm tính
        </a>
        <a
          href={`/print/receipt/${orderId}`}
          className={`rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors border ${
            !isPreliminary
              ? "bg-green-500 text-white border-green-500"
              : "border-gray-200 text-gray-600 hover:bg-gray-50"
          }`}
        >
          ✅ Hóa đơn
        </a>
        <button
          onClick={() => window.close()}
          className="ml-auto rounded-xl border border-gray-200 px-4 py-2.5 text-sm text-gray-500 hover:bg-gray-50 transition-colors"
        >
          Đóng
        </button>
      </div>

      {/* Receipt — xuất hiện cả trên màn hình lẫn khi in */}
      <div className="max-w-[80mm] mx-auto p-4 font-mono text-sm print:max-w-full print:p-2">
        {/* Header */}
        <div className="text-center mb-4">
          <p className="text-lg font-black tracking-wide">CHALO COFFEE</p>
          <p className="text-xs text-gray-500 mt-0.5">
            123 Đường Cà Phê, Q.1, TP.HCM
          </p>
          <p className="text-xs text-gray-500">ĐT: 0909 123 456</p>
        </div>

        <div className="border-t border-dashed border-gray-400 my-3" />

        {/* Order info */}
        <div className="space-y-1 text-xs">
          <div className="flex justify-between">
            <span className="text-gray-500">Hóa đơn:</span>
            <span className="font-bold">#{order.id.slice(-8).toUpperCase()}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Bàn:</span>
            <span className="font-semibold">{order.tableName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Thời gian:</span>
            <span>{printedAt}</span>
          </div>
          {isPreliminary && (
            <div className="mt-1">
              <span className="text-amber-600 font-bold text-[10px] border border-amber-400 px-1.5 py-0.5 rounded">
                TẠM TÍNH
              </span>
            </div>
          )}
        </div>

        <div className="border-t border-dashed border-gray-400 my-3" />

        {/* Items */}
        <div className="space-y-2">
          <div className="flex justify-between text-[10px] text-gray-400 font-semibold uppercase">
            <span>Món</span>
            <span>Thành tiền</span>
          </div>
          {order.items.map((item) => (
            <div key={item.id}>
              <div className="flex justify-between text-xs">
                <span className="flex-1 pr-2">{item.productName}</span>
                <span className="font-semibold shrink-0">
                  {item.subtotal.toLocaleString("vi-VN")}đ
                </span>
              </div>
              <p className="text-[10px] text-gray-400">
                {item.quantity} x {item.price.toLocaleString("vi-VN")}đ
                {item.note ? ` · ${item.note}` : ""}
              </p>
            </div>
          ))}
        </div>

        <div className="border-t border-dashed border-gray-400 my-3" />

        {/* Total */}
        <div className="flex justify-between font-black text-base">
          <span>TỔNG CỘNG</span>
          <span>{order.totalAmount.toLocaleString("vi-VN")}đ</span>
        </div>

        {order.paidStatus && !isPreliminary && (
          <p className="text-center text-green-600 font-bold text-xs mt-2">
            ✓ ĐÃ THANH TOÁN
          </p>
        )}

        {/* Footer */}
        <div className="border-t border-dashed border-gray-400 my-3" />
        <p className="text-center text-[10px] text-gray-400">
          Cảm ơn quý khách đã ghé thăm!
        </p>
        <p className="text-center text-[10px] text-gray-400">
          Hẹn gặp lại lần sau ☕
        </p>
      </div>

      {/* Print CSS */}
      <style>{`
        @media print {
          @page { margin: 4mm; size: 80mm auto; }
          body { background: white !important; }
          .print\\:hidden { display: none !important; }
        }
      `}</style>
    </>
  );
}
```

---

## Thứ tự thực hiện

```
Fixes Phase 1-6 (làm trước):
  1. src/hooks/useSSE.ts               — xóa console.log
  2. src/services/order/order.queries.ts — xóa import requestPayment
  3. src/app/(staff)/staff/orders/page.tsx — xóa import thừa, fix payment_request
  4. src/app/(staff)/staff/tables/_components/TableCard.tsx — fix > 0
  5. src/mocks/handlers/order.handlers.ts — fix by-token filter

Phase 7:
  6. src/mocks/handlers/order.handlers.ts  — thêm stats handlers
  7. src/mocks/handlers/settings.handlers.ts — file mới
  8. src/mocks/handlers/user.handlers.ts    — file mới
  9. src/mocks/handlers/index.ts            — import 2 handler mới
  10. src/constants/api-endpoints.ts        — thêm SETTINGS endpoint
  11. src/services/order/order.api.ts       — thêm stats types + functions
  12. src/services/order/order.queries.ts   — thêm stats queries
  13. src/app/(admin)/admin/dashboard/page.tsx  — Dashboard hoàn chỉnh
  14. src/app/(admin)/admin/settings/page.tsx   — Settings page
  15. src/app/(admin)/admin/staff/page.tsx      — Staff management
  16. src/app/print/receipt/[orderId]/page.tsx  — Print page (new route ngoài groups)
```