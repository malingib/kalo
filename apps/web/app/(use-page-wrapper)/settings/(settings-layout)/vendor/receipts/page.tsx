"use client";

import { trpc } from "@kalo/trpc/react";
import React, { useMemo, useState } from "react";

interface LineItem {
  description: string;
  qty: number;
  unitPrice: number;
  total: number;
}
interface Receipt {
  id: string;
  receiptNumber: string;
  customerName: string | null;
  customerPhone: string | null;
  customerEmail: string | null;
  subtotal: number;
  platformFee: number;
  totalAmount: number;
  depositPaid: number;
  mpesaReceiptNumber: string | null;
  paymentMethod: string;
  issuedAt: string | Date;
  lineItemsJson: LineItem[];
  sentViaWhatsapp: boolean;
}

export default function ReceiptsPage() {
  const [selected, setSelected] = useState<Receipt | null>(null);
  const [search, setSearch] = useState("");
  const receiptsQuery = trpc.viewer.vendor.listReceipts.useQuery({ take: 100, skip: 0 });
  const receipts = useMemo(
    () =>
      (receiptsQuery.data ?? []).map((receipt) => ({
        ...receipt,
        issuedAt: receipt.issuedAt,
        lineItemsJson: receipt.lineItemsJson as unknown as LineItem[],
      })) as Receipt[],
    [receiptsQuery.data]
  );

  const filtered = receipts.filter((receipt) => {
    const query = search.trim().toLowerCase();
    if (!query) return true;
    return [
      receipt.customerName ?? "",
      receipt.customerPhone ?? "",
      receipt.mpesaReceiptNumber ?? "",
      receipt.receiptNumber,
    ].some((value) => value.toLowerCase().includes(query));
  });

  const fmt = (value: number) => `KES ${value.toLocaleString("en-KE")}`;
  const fmtDate = (value: string | Date) =>
    new Date(value).toLocaleString("en-KE", {
      timeZone: "Africa/Nairobi",
      dateStyle: "medium",
      timeStyle: "short",
    });

  return (
    <div className="mx-auto max-w-5xl p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Receipts</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Receipts issued for your bookings and recorded payments
        </p>
      </div>

      <input
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search by customer, M-Pesa code or receipt number"
        aria-label="Search receipts"
        className="w-full rounded-xl border border-gray-300 dark:border-gray-600 px-4 py-2.5 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
      />

      {receiptsQuery.isLoading && (
        <p className="py-10 text-center text-sm text-gray-500">Loading receipts…</p>
      )}
      {receiptsQuery.isError && !receiptsQuery.isLoading && (
        <div className="py-10 text-center space-y-2">
          <p role="alert" className="text-sm text-red-600">Receipts could not be loaded.</p>
          <button
            type="button"
            onClick={() => receiptsQuery.refetch()}
            className="text-sm underline underline-offset-2"
          >
            Try again
          </button>
        </div>
      )}
      {!receiptsQuery.isLoading && !receiptsQuery.isError && filtered.length === 0 && (
        <p className="py-10 text-center text-sm text-gray-500">
          {receipts.length ? "No receipts match your search." : "No receipts have been issued yet."}
        </p>
      )}

      {!receiptsQuery.isLoading && !receiptsQuery.isError && filtered.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-700 text-xs text-gray-500 dark:text-gray-400">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Receipt</th>
                  <th className="px-4 py-3 text-left font-medium">Customer</th>
                  <th className="px-4 py-3 text-left font-medium">M-Pesa code</th>
                  <th className="px-4 py-3 text-right font-medium">Amount</th>
                  <th className="px-4 py-3 text-left font-medium">Issued (EAT)</th>
                  <th className="px-4 py-3 text-left font-medium">WhatsApp</th>
                  <th className="px-4 py-3 text-right font-medium">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {filtered.map((receipt) => (
                  <tr key={receipt.id}>
                    <td className="px-4 py-3 font-mono text-xs">{receipt.receiptNumber}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-900 dark:text-white">{receipt.customerName || "Customer"}</p>
                      <p className="text-xs text-gray-500">{receipt.customerPhone || "No phone recorded"}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{receipt.mpesaReceiptNumber || "—"}</td>
                    <td className="px-4 py-3 text-right font-semibold">{fmt(receipt.totalAmount)}</td>
                    <td className="px-4 py-3 text-xs text-gray-500">{fmtDate(receipt.issuedAt)}</td>
                    <td className="px-4 py-3">
                      <span className={receipt.sentViaWhatsapp ? "text-green-700 dark:text-green-400" : "text-gray-500"}>
                        {receipt.sentViaWhatsapp ? "Sent" : "Not sent"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelected(receipt)}
                        className="text-xs font-medium underline underline-offset-2"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelected(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="receipt-title"
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl dark:bg-gray-800"
          >
            <div className="border-b border-gray-200 pb-4 dark:border-gray-700">
              <h2 id="receipt-title" className="text-lg font-bold text-gray-900 dark:text-white">Receipt</h2>
              <p className="font-mono text-xs text-gray-500">{selected.receiptNumber}</p>
              <p className="mt-1 text-xs text-gray-400">{fmtDate(selected.issuedAt)}</p>
            </div>

            <div className="space-y-1">
              <p className="text-xs text-gray-500">Customer</p>
              <p className="text-sm font-semibold">{selected.customerName || "Customer"}</p>
              <p className="text-xs text-gray-500">{selected.customerPhone || "No phone recorded"}</p>
              {selected.customerEmail && <p className="text-xs text-gray-500">{selected.customerEmail}</p>}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Line items</p>
              {selected.lineItemsJson.map((item, index) => (
                <div key={index} className="flex justify-between gap-4 text-sm">
                  <span>{item.description} × {item.qty}</span>
                  <span className="font-medium">{fmt(item.total)}</span>
                </div>
              ))}
            </div>

            <div className="space-y-2 border-t border-gray-200 pt-3 dark:border-gray-700">
              <div className="flex justify-between text-sm text-gray-500">
                <span>Subtotal</span><span>{fmt(selected.totalAmount - selected.platformFee)}</span>
              </div>
              {selected.depositPaid > 0 && (
                <div className="flex justify-between text-sm text-gray-500">
                  <span>Deposit recorded</span><span>{fmt(selected.depositPaid)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold">
                <span>Total</span><span>{fmt(selected.totalAmount)}</span>
              </div>
              <div className="flex justify-between text-xs text-gray-500">
                <span>Payment method</span><span>{selected.paymentMethod}</span>
              </div>
              {selected.mpesaReceiptNumber && (
                <div className="flex justify-between text-xs text-gray-500">
                  <span>M-Pesa receipt</span><span className="font-mono">{selected.mpesaReceiptNumber}</span>
                </div>
              )}
              <div className="flex justify-between text-xs text-gray-500">
                <span>WhatsApp delivery</span><span>{selected.sentViaWhatsapp ? "Sent" : "Not sent"}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelected(null)}
              className="w-full rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium dark:border-gray-600"
            >
              Close
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
