"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { SpinnerIcon } from "@/components/shared/icons/SpinnerIcon";
import {
  useCheckoutComplete,
  useCheckoutPreview,
  useCheckoutStart,
  useGetOrderByToken,
} from "@/services/order/order.queries";
import { CheckoutStartResult, OrderDto } from "@/services/order/order.types";

import { CheckoutConfirm } from "./_components/CheckoutConfirm";
import { CheckoutSummary } from "./_components/CheckoutSummary";

const isPayableOrder = (order: OrderDto) =>
  !order.paidStatus && order.status !== "CANCELLED";

export default function CheckoutPage() {
  const params = useParams<{ tableToken: string }>();
  const router = useRouter();
  const tableToken = params.tableToken;
  const [session, setSession] = useState<CheckoutStartResult | null>(null);

  const ordersQuery = useGetOrderByToken(tableToken);
  const payableOrders = useMemo(
    () => (ordersQuery.data ?? []).filter(isPayableOrder),
    [ordersQuery.data],
  );
  const orderIds = useMemo(
    () => payableOrders.map((order) => order.id),
    [payableOrders],
  );

  const previewQuery = useCheckoutPreview(
    { tableToken, orderIds },
    orderIds.length > 0,
  );
  const startMutation = useCheckoutStart();
  const completeMutation = useCheckoutComplete(tableToken);

  const preview = previewQuery.data;
  const orders = preview?.orders ?? payableOrders;
  const totalAmount =
    preview?.totalAmount ??
    orders.reduce((sum, order) => sum + order.totalAmount, 0);

  const handleStart = async () => {
    const result = await startMutation.mutateAsync({ tableToken, orderIds });
    setSession(result);
  };

  const handleComplete = async () => {
    if (!session) return;
    await completeMutation.mutateAsync({
      tableToken,
      clientSecret: session.clientSecret,
    });
    router.replace(`/menu/${tableToken}/orders`);
  };

  if (ordersQuery.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-gray-950">
        <SpinnerIcon className="size-8 text-orange-500" />
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 pb-28 dark:bg-gray-950">
      <header className="sticky top-0 z-20 border-b border-gray-100 bg-white/90 px-4 py-3 backdrop-blur dark:border-gray-800 dark:bg-gray-900/90">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <Link
            href={`/menu/${tableToken}/orders`}
            className="rounded-2xl px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            Quay lại
          </Link>
          <h1 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
            Checkout
          </h1>
          <div className="w-16" />
        </div>
      </header>

      <div className="mx-auto max-w-2xl space-y-4 px-4 py-5">
        {orders.length === 0 ? (
          <section className="rounded-2xl border border-gray-100 bg-white p-6 text-center shadow-sm dark:border-gray-800 dark:bg-gray-900">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
              Không có đơn cần thanh toán
            </h2>
            <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
              Các đơn của bàn này đã được thanh toán hoặc chưa có đơn đang mở.
            </p>
            <Link
              href={`/menu/${tableToken}/orders`}
              className="mt-5 inline-flex min-h-11 items-center justify-center rounded-2xl bg-orange-500 px-5 font-semibold text-white hover:bg-orange-600"
            >
              Xem đơn hàng
            </Link>
          </section>
        ) : (
          <>
            {previewQuery.isFetching && (
              <div className="flex items-center gap-2 rounded-2xl bg-orange-50 px-4 py-3 text-sm text-orange-700 dark:bg-orange-900/20 dark:text-orange-300">
                <SpinnerIcon className="size-4" />
                Đang cập nhật tổng thanh toán
              </div>
            )}
            <CheckoutSummary
              orders={orders}
              tableName={preview?.tableName}
              totalAmount={totalAmount}
            />
            <CheckoutConfirm
              session={session}
              isStarting={startMutation.isPending}
              isCompleting={completeMutation.isPending}
              onStart={handleStart}
              onComplete={handleComplete}
            />
          </>
        )}
      </div>
    </main>
  );
}
