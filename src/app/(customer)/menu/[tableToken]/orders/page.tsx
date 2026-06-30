// src/app/(customer)/menu/[tableToken]/orders/page.tsx
"use client";
import { SpinnerIcon } from "@/components/shared/icons/SpinnerIcon";
import {
  useGetOrderByToken,
  usePayAllOrders,
} from "@/services/order/order.queries";
import { OrderStatus } from "@/services/order/order.types";
import { useParams, useRouter } from "next/navigation";
import { OrderCard } from "./_components/OrderCard";
import { useState } from "react";
import { PayAllConfirmModal } from "./_components/PayAllConfirmModal";

export const STATUS_META: Record<
  OrderStatus,
  { label: string; emoji: string; bgColor: string; textColor: string }
> = {
  PENDING: {
    label: "Chờ xác nhận",
    emoji: "📋",
    bgColor: "bg-yellow-100 dark:bg-yellow-900/30",
    textColor: "text-yellow-700 dark:text-yellow-400",
  },
  CONFIRMED: {
    label: "Đã xác nhận",
    emoji: "✅",
    bgColor: "bg-blue-100 dark:bg-blue-900/30",
    textColor: "text-blue-700 dark:text-blue-400",
  },
  PREPARING: {
    label: "Đang pha chế",
    emoji: "☕",
    bgColor: "bg-orange-100 dark:bg-orange-900/30",
    textColor: "text-orange-700 dark:text-orange-400",
  },
  READY: {
    label: "Sẵn sàng",
    emoji: "🔔",
    bgColor: "bg-green-100 dark:bg-green-900/30",
    textColor: "text-green-700 dark:text-green-400",
  },
  COMPLETED: {
    label: "Đã phục vụ",
    emoji: "🎁",
    bgColor: "bg-gray-100 dark:bg-gray-800",
    textColor: "text-gray-600 dark:text-gray-400",
  },
  CANCELLED: {
    label: "Đã huỷ",
    emoji: "❌",
    bgColor: "bg-red-100 dark:bg-red-900/30",
    textColor: "text-red-700 dark:text-red-400",
  },
};

export default function OrdersPage() {
  const { tableToken } = useParams<{ tableToken: string }>();
  const router = useRouter();
  const [showPayAllConfirm, setShowPayAllConfirm] = useState<boolean>(false);

  const { data: orders, isLoading } = useGetOrderByToken(tableToken);
  const payAllMutation = usePayAllOrders(tableToken);

  const unpaidOrders = orders?.filter((o) => !o.paidStatus) ?? [];
  const unpaidTotal = unpaidOrders.reduce((sum, o) => sum + o.totalAmount, 0);
  const totalAllItems = orders
    ?.flatMap((o) => o.items)
    .reduce((sum, i) => sum + i.quantity, 0);

  const handlePayAll = async () => {
    await payAllMutation.mutateAsync({ tableToken });
    setShowPayAllConfirm(false);
  };

  return (
    <>
      {showPayAllConfirm && (
        <PayAllConfirmModal
          unpaidTotal={unpaidTotal}
          unpaidCount={unpaidOrders.length}
          onConfirm={handlePayAll}
          isPending={payAllMutation.isPending}
          onCancel={() => setShowPayAllConfirm(false)}
        />
      )}

      <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
        {/* header */}
        <header className="bg-white/80 dark:bg-gray-900/80 backdrop-blur-md border-b border-gray-100 dark:border-gray-800 px-4 py-3 flex items-center gap-3 sticky top-0 z-20">
          <button
            onClick={() => router.push(`/menu/${tableToken}`)}
            className="text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 transition-colors"
          >
            ← Quay lại
          </button>
          <div className="flex-1">
            <h1 className="text-base font-bold text-gray-900 dark:text-white">
              Đơn hàng của bàn
            </h1>
            {orders && orders.length > 1 && (
              <p className="text-xs text-gray-400 dark:text-gray-500">
                {orders.length} lần đặt · {totalAllItems} món
              </p>
            )}
          </div>
        </header>

        {/* content */}
        <main className="p-4 space-y-4 pb-32">
          {isLoading ? (
            <div className="flex items-center justify-center py-20">
              <SpinnerIcon className="size-8 animate-spin text-brand-400" />
            </div>
          ) : !orders || orders.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 gap-4 text-gray-400 dark:text-gray-500">
              <div className="size-20 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                <span className="text-4xl">📋</span>
              </div>
              <div className="text-center">
                <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                  Chưa có đơn hàng nào
                </p>
                <p className="text-xs text-gray-400 dark:text-gray-600 mt-1">
                  Hãy chọn món từ thực đơn để bắt đầu
                </p>
              </div>
              <button
                onClick={() => router.push(`/menu/${tableToken}`)}
                className="rounded-full bg-brand-500 px-6 py-2.5 text-sm font-medium text-white hover:bg-brand-600 transition-colors"
              >
                Xem thực đơn
              </button>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {orders.map((o) => (
                  <OrderCard
                    key={o.id}
                    order={o}
                    onClick={() =>
                      router.push(`/menu/${tableToken}/orders/${o.id}`)
                    }
                  />
                ))}
              </div>

              {orders.length > 1 && (
                <div className="rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 p-4 shadow-sm space-y-2">
                  <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                    Tổng kết
                  </p>
                  {/* Tổng tất cả */}
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500 dark:text-gray-400">
                      Tổng tất cả ({orders.length} đơn)
                    </span>
                    <span className="font-medium text-gray-900 dark:text-gray-100">
                      {orders
                        .reduce((s, o) => s + o.totalAmount, 0)
                        .toLocaleString("vi-VN")}
                      đ
                    </span>
                  </div>

                  {/* Đã thanh toán */}
                  {orders.some((o) => o.paidStatus) && (
                    <div className="flex justify-between text-sm">
                      <span className="text-green-600 dark:text-green-400">
                        Đã thanh toán{" "}
                        {orders.filter((o) => o.paidStatus).length} dơn
                      </span>
                      <span className="font-medium text-green-600 dark:text-green-400">
                        -{" "}
                        {orders
                          .filter((o) => o.status)
                          .reduce((s, o) => s + o.totalAmount, 0)
                          .toLocaleString("vi-VN")}
                        đ
                      </span>
                    </div>
                  )}

                  {/* Còn lại cần trả */}
                  <div className="flex justify-between pt-2 border-t border-gray-100 dark:border-gray-800">
                    <span className="text-sm font-semibold text-gray-900 dark:text-white">
                      Còn cần thanh toán
                    </span>
                    <span className="text-base font-bold text-brand-600 dark:text-brand-400">
                      {" "}
                      {unpaidTotal.toLocaleString("vi-VN")}đ
                    </span>
                  </div>
                </div>
              )}
            </>
          )}
        </main>

        {/* bottom CTA */}
        <div className="fixed bottom-0 left-0 right-0 bg-white dark:bg-gray-900 border-t border-gray-100 dark:border-gray-800 px-4 py-4 z-30 space-y-2.5">
          {unpaidOrders.length > 0 && (
            <button
              onClick={() => router.push(`/menu/${tableToken}/checkout`)}
              className="w-full rounded-2xl bg-green-500 py-3.5 text-base font-semibold text-white hover:bg-green-600 active:scale-[0.98] transition-all shadow-sm"
            >
              💳 Thanh toán tất cả — {unpaidTotal.toLocaleString("vi-VN")}đ
            </button>
          )}
          <button
            onClick={() => router.push(`/menu/${tableToken}`)}
            className="w-full rounded-2xl bg-brand-500 dark:bg-brand-600 py-3 text-sm font-semibold text-white hover:bg-brand-600 dark:hover:bg-brand-500 active:scale-[0.98] transition-all"
          >
            ☕ Đặt thêm món
          </button>
        </div>
      </div>
    </>
  );
}
