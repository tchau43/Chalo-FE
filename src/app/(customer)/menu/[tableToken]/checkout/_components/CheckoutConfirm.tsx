"use client";

import { SpinnerIcon } from "@/components/shared/icons/SpinnerIcon";
import { CheckoutStartResult } from "@/services/order/order.types";

interface CheckoutConfirmProps {
  session: CheckoutStartResult | null;
  isStarting: boolean;
  isCompleting: boolean;
  onStart: () => void;
  onComplete: () => void;
}

export function CheckoutConfirm({
  session,
  isStarting,
  isCompleting,
  onStart,
  onComplete,
}: CheckoutConfirmProps) {
  const isBusy = isStarting || isCompleting;

  return (
    <section className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900">
      <div className="space-y-2">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
          Xác nhận thanh toán
        </h2>
        <p className="text-sm leading-6 text-gray-500 dark:text-gray-400">
          Tạo phiên checkout để khóa danh sách đơn cần thanh toán, sau đó xác nhận
          hoàn tất khi khách đã thanh toán tại quầy hoặc qua phương thức nội bộ.
        </p>
      </div>

      {session && (
        <div className="mt-4 rounded-xl bg-gray-50 p-3 text-sm dark:bg-gray-800/70">
          <div className="flex items-center justify-between gap-3 text-gray-600 dark:text-gray-300">
            <span>Mã phiên</span>
            <span className="font-mono text-xs">
              {session.sessionId.slice(-8).toUpperCase()}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between gap-3 text-gray-600 dark:text-gray-300">
            <span>Hết hạn</span>
            <span>{new Date(session.expiresAt).toLocaleTimeString("vi-VN")}</span>
          </div>
        </div>
      )}

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={onStart}
          disabled={isBusy || Boolean(session)}
          className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-orange-200 px-4 font-semibold text-orange-700 transition hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-orange-900/50 dark:text-orange-300 dark:hover:bg-orange-900/20"
        >
          {isStarting && <SpinnerIcon className="mr-2 size-4" />}
          Tạo phiên
        </button>
        <button
          type="button"
          onClick={onComplete}
          disabled={isBusy || !session}
          className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-orange-500 px-4 font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isCompleting && <SpinnerIcon className="mr-2 size-4" />}
          Hoàn tất thanh toán
        </button>
      </div>
    </section>
  );
}
