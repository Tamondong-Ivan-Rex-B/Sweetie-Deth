"use client";

import { useState } from "react";
import { X, Minus, Plus, Trash2, FileDown, CheckCircle2 } from "lucide-react";
import { saveQuoteRecord } from "@/lib/catalog-service";
import { exportQuoteToPdf } from "@/lib/pdf-quote";
import { formatPHP } from "@/lib/serial";
import type { BuyerDetails, QuoteItem } from "@/types/product";

interface QuoteDrawerProps {
  open: boolean;
  items: QuoteItem[];
  onClose: () => void;
  onUpdateQuantity: (productId: string, size: string, delta: number) => void;
  onRemoveItem: (productId: string, size: string) => void;
  onClearQuote: () => void;
}

export function QuoteDrawer({
  open,
  items,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onClearQuote,
}: QuoteDrawerProps) {
  const [buyer, setBuyer] = useState<BuyerDetails>({
    name: "",
    contact: "",
    notes: "",
  });
  const [exporting, setExporting] = useState(false);
  const [lastExport, setLastExport] = useState<{
    quoteRef: string;
    fileName: string;
    savedToStore: boolean;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalAmount = items.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  );

  const handleExportPdf = async () => {
    if (items.length === 0) return;
    setExporting(true);
    setErrorMsg(null);
    try {
      const result = await exportQuoteToPdf(items, buyer);
      const saveResult = await saveQuoteRecord(result.quoteRef, items, buyer);
      setLastExport({
        ...result,
        savedToStore: saveResult.saved,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not generate quote PDF."
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-zinc-950/40 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <aside
        className="flex h-[100dvh] w-full max-w-md flex-col border-l border-zinc-200 bg-[#F8F7F4]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-200 bg-white px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold tracking-wider text-zinc-900 uppercase">
              Quote Sheet ({totalCount})
            </h2>
            <p className="text-xs text-zinc-500">
              Export your selected items as a PDF to send to Sweetie Deth.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quote drawer"
            className="border border-zinc-200 p-1.5 text-zinc-600 hover:border-zinc-900 hover:text-zinc-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="flex h-56 flex-col items-center justify-center border border-dashed border-zinc-300 bg-white p-6 text-center">
              <p className="text-sm font-medium text-zinc-800">
                Your quote list is empty.
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Add garments from the catalog to build an itemized PDF sheet.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item) => (
                <div
                  key={`${item.product.id}-${item.size}`}
                  className="flex gap-3 border border-zinc-200 bg-white p-3"
                >
                  <div className="h-24 w-18 shrink-0 overflow-hidden border border-zinc-200 bg-[#F2F0EB]">
                    <img
                      src={item.product.imageUrl}
                      alt={item.product.title}
                      className="h-full w-full object-cover"
                    />
                  </div>

                  <div className="flex flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-mono-code text-[11px] font-semibold text-zinc-700">
                          {item.product.serialCode}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onRemoveItem(item.product.id, item.size)
                          }
                          aria-label="Remove item"
                          className="text-zinc-400 hover:text-zinc-900"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="mt-0.5 text-xs font-medium text-zinc-900">
                        {item.product.title}
                      </p>
                      <p className="font-mono-code mt-0.5 text-[11px] text-zinc-500">
                        Size: {item.size} &middot;{" "}
                        {formatPHP(item.product.price)} &middot; Max:{" "}
                        {item.product.stockCount}
                      </p>
                    </div>

                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center border border-zinc-200">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQuantity(item.product.id, item.size, -1)
                          }
                          className="px-2 py-1 text-zinc-600 hover:bg-zinc-100"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="font-mono-code w-7 text-center text-xs">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={
                            items
                              .filter((e) => e.product.id === item.product.id)
                              .reduce((sum, e) => sum + e.quantity, 0) >=
                            item.product.stockCount
                          }
                          onClick={() =>
                            onUpdateQuantity(item.product.id, item.size, 1)
                          }
                          className="px-2 py-1 text-zinc-600 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <span className="font-mono-code text-xs font-semibold text-zinc-900">
                        {formatPHP(item.product.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}

              {/* Optional Buyer Info */}
              <div className="mt-5 border border-zinc-200 bg-white p-4">
                <p className="text-[11px] font-semibold tracking-wider text-zinc-700 uppercase">
                  Buyer Info (Optional on PDF)
                </p>
                <div className="mt-3 space-y-2.5">
                  <input
                    type="text"
                    placeholder="Your name"
                    value={buyer.name}
                    onChange={(e) =>
                      setBuyer((prev) => ({ ...prev, name: e.target.value }))
                    }
                    className="w-full border border-zinc-200 bg-[#F8F7F4] px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="Messenger name or mobile number"
                    value={buyer.contact}
                    onChange={(e) =>
                      setBuyer((prev) => ({ ...prev, contact: e.target.value }))
                    }
                    className="w-full border border-zinc-200 bg-[#F8F7F4] px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none"
                  />
                  <textarea
                    rows={2}
                    placeholder="Notes (e.g. pickup schedule, questions)"
                    value={buyer.notes}
                    onChange={(e) =>
                      setBuyer((prev) => ({ ...prev, notes: e.target.value }))
                    }
                    className="w-full resize-none border border-zinc-200 bg-[#F8F7F4] px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-zinc-200 bg-white px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {errorMsg && (
            <p className="mb-3 border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {errorMsg}
            </p>
          )}

          {lastExport && (
            <div className="mb-3 flex items-start gap-2 border border-zinc-300 bg-[#F8F7F4] px-3 py-2 text-xs text-zinc-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-zinc-900" />
              <div>
                <p className="font-medium">
                  Downloaded{" "}
                  <span className="font-mono-code">{lastExport.fileName}</span>
                </p>
                <p className="text-[11px] text-zinc-500">
                  Quote Ref: {lastExport.quoteRef}
                  {lastExport.savedToStore
                    ? " — Logged for Sweetie Deth admin."
                    : "."}{" "}
                  Send this PDF file to us to confirm your local stock order.
                </p>
              </div>
            </div>
          )}

          <div className="mb-3 flex items-baseline justify-between">
            <span className="text-xs font-medium tracking-wider text-zinc-500 uppercase">
              Estimated Total
            </span>
            <span className="font-mono-code text-lg font-semibold text-zinc-900">
              {formatPHP(totalAmount)}
            </span>
          </div>

          <div className="flex gap-2">
            {items.length > 0 && (
              <button
                type="button"
                onClick={onClearQuote}
                className="border border-zinc-300 px-3.5 py-2.5 text-xs font-medium text-zinc-700 hover:border-zinc-900 hover:text-zinc-900"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              disabled={items.length === 0 || exporting}
              onClick={handleExportPdf}
              className="flex flex-1 items-center justify-center gap-2 bg-zinc-900 py-2.5 text-xs font-medium tracking-widest text-white uppercase transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-300 disabled:text-zinc-500"
            >
              <FileDown className="h-4 w-4" />
              {exporting ? "Building PDF..." : "Export Quote PDF"}
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}

