import { OrderDto } from "@/services/order/order.types";

interface CheckoutSummaryProps {
  orders: OrderDto[];
  tableName?: string;
  totalAmount: number;
}

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value);

export function CheckoutSummary({
  orders,
  tableName,
  totalAmount,
}: CheckoutSummaryProps) {
  return (
    <section className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-gray-500 dark:text-gray-400">Bàn</p>
          <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
            {tableName ?? "Đang tải"}
          </h2>
        </div>
        <span className="rounded-full bg-orange-50 px-3 py-1 text-sm font-medium text-orange-700 dark:bg-orange-900/30 dark:text-orange-300">
          {orders.length} đơn
        </span>
      </div>

      <div className="space-y-3">
        {orders.map((order) => (
          <div
            key={order.id}
            className="rounded-xl border border-gray-100 p-3 dark:border-gray-800"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-medium text-gray-900 dark:text-gray-100">
                  Đơn #{order.id.slice(-6).toUpperCase()}
                </p>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {order.items?.length ?? 0} món · {order.status}
                </p>
              </div>
              <p className="font-semibold text-gray-900 dark:text-gray-100">
                {formatCurrency(order.totalAmount)}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-5 border-t border-gray-100 pt-4 dark:border-gray-800">
        <div className="flex items-center justify-between text-lg font-semibold text-gray-900 dark:text-gray-100">
          <span>Tổng thanh toán</span>
          <span>{formatCurrency(totalAmount)}</span>
        </div>
      </div>
    </section>
  );
}
