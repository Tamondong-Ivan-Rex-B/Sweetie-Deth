"use client";

import { useState } from "react";
import { ArrowLeft, X, Plus, Minus, Check } from "lucide-react";
import { ImageGallery } from "@/components/ImageGallery";
import { formatPHP } from "@/lib/serial";
import {
  getCategoryLabel,
  getGenderLabel,
  type Product,
} from "@/types/product";

interface ProductModalProps {
  product: Product | null;
  inQuoteQty?: number;
  onClose: () => void;
  onAddToQuote: (product: Product, size: string, quantity: number) => void;
}

export function ProductModal({
  product,
  inQuoteQty = 0,
  onClose,
  onAddToQuote,
}: ProductModalProps) {
  const [size, setSize] = useState<string>(product?.sizes[0] ?? "Free Size");
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  if (!product) return null;

  const isAvailable = product.inStock && product.stockCount > 0;
  const remainingStock = isAvailable
    ? Math.max(0, product.stockCount - inQuoteQty)
    : 0;
  const safeQuantity = Math.min(quantity, Math.max(1, remainingStock));

  const activeSize = product.sizes.includes(size)
    ? size
    : product.sizes[0] ?? "Free Size";

  const handleAdd = () => {
    if (!isAvailable || remainingStock <= 0) return;
    onAddToQuote(product, activeSize, safeQuantity);
    setAdded(true);
    window.setTimeout(() => {
      setAdded(false);
      onClose();
    }, 650);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/45 backdrop-blur-[2px] md:items-center md:p-4"
      onClick={onClose}
    >
      <div
        className="relative flex h-[100dvh] w-full max-w-2xl flex-col overflow-hidden bg-[#F8F7F4] md:grid md:h-auto md:max-h-[90vh] md:grid-cols-2 md:border md:border-zinc-300"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile Sticky Back Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-zinc-200 bg-white px-4 py-3 md:hidden">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 text-xs font-medium text-zinc-900"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>
          <span className="font-mono-code border border-zinc-300 bg-[#F8F7F4] px-2 py-0.5 text-[11px] font-medium text-zinc-800">
            {product.serialCode}
          </span>
        </div>

        {/* Desktop Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close item details"
          className="absolute top-3 right-3 z-20 hidden border border-zinc-200 bg-white p-1.5 text-zinc-600 hover:border-zinc-900 hover:text-zinc-900 md:block"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Scrollable Content on Mobile / Split Columns on Desktop */}
        <div className="flex-1 overflow-y-auto overscroll-contain md:contents">
          <div className="group md:self-center">
            <ImageGallery
              images={
                product.images.length > 0 ? product.images : [product.imageUrl]
              }
              alt={product.title}
            />
          </div>

          <div className="flex flex-col justify-between p-4 sm:p-6 md:max-h-[90vh] md:overflow-y-auto">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono-code border border-zinc-300 bg-white px-2 py-0.5 text-xs font-medium text-zinc-900">
                  {product.serialCode}
                </span>
                {!isAvailable && (
                  <span className="font-mono-code bg-zinc-900 px-2 py-0.5 text-[10px] tracking-widest text-white uppercase">
                    Sold Out
                  </span>
                )}
              </div>

              <p className="mt-3 text-[11px] font-medium tracking-wider text-zinc-500 uppercase md:mt-4">
                {getGenderLabel(product.gender)} &middot;{" "}
                {getCategoryLabel(product.category)}
              </p>

              <h2 className="mt-1 text-lg font-semibold leading-snug text-zinc-900">
                {product.title}
              </h2>

              <p className="font-mono-code mt-2 text-lg font-semibold text-zinc-900">
                {formatPHP(product.price)}
              </p>

              <p className="mt-3 text-sm leading-relaxed text-zinc-600 md:mt-4">
                {product.description || "Local on-hand stock item."}
              </p>
            </div>

            <div className="mt-5 space-y-4 border-t border-zinc-200 pt-4 pb-2 md:mt-6 md:pb-0">
              <div>
                <span className="block text-[11px] font-medium tracking-wider text-zinc-500 uppercase">
                  Size
                </span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {product.sizes.map((s) => (
                    <button
                      key={s}
                      type="button"
                      disabled={!isAvailable}
                      onClick={() => setSize(s)}
                      className={`font-mono-code border px-3 py-1 text-xs transition-colors ${
                        activeSize === s
                          ? "border-zinc-900 bg-zinc-900 text-white"
                          : "border-zinc-300 bg-white text-zinc-800 hover:border-zinc-500"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-medium tracking-wider text-zinc-500 uppercase">
                    Quantity
                  </span>
                  <p className="font-mono-code text-[11px] text-zinc-500">
                    {isAvailable
                      ? inQuoteQty > 0
                        ? `${remainingStock} left (${inQuoteQty} in quote)`
                        : `${product.stockCount} in stock`
                      : "Out of stock"}
                  </p>
                </div>
                <div className="flex items-center border border-zinc-300 bg-white">
                  <button
                    type="button"
                    disabled={
                      !isAvailable || safeQuantity <= 1 || remainingStock <= 0
                    }
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="p-2 text-zinc-700 hover:bg-zinc-100 disabled:opacity-40"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="font-mono-code w-9 text-center text-xs font-medium">
                    {remainingStock <= 0 ? 0 : safeQuantity}
                  </span>
                  <button
                    type="button"
                    disabled={!isAvailable || safeQuantity >= remainingStock}
                    onClick={() =>
                      setQuantity((q) => Math.min(remainingStock, q + 1))
                    }
                    className="p-2 text-zinc-700 hover:bg-zinc-100 disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Desktop Add to Quote Button */}
              <button
                type="button"
                disabled={!isAvailable || remainingStock <= 0}
                onClick={handleAdd}
                className="hidden w-full items-center justify-center gap-2 bg-zinc-900 py-3 text-xs font-medium tracking-widest text-white uppercase transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-300 disabled:text-zinc-500 md:flex"
              >
                {!isAvailable ? (
                  "Currently Sold Out"
                ) : remainingStock <= 0 ? (
                  `Stock Limit Reached (${product.stockCount})`
                ) : added ? (
                  <>
                    <Check className="h-4 w-4" />
                    Added to Quote
                  </>
                ) : (
                  `Add to Quote — ${formatPHP(product.price * safeQuantity)}`
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Sticky Bottom Add to Quote Bar */}
        <div className="shrink-0 border-t border-zinc-200 bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
          <button
            type="button"
            disabled={!isAvailable || remainingStock <= 0}
            onClick={handleAdd}
            className="flex w-full items-center justify-center gap-2 bg-zinc-900 py-3 text-xs font-medium tracking-widest text-white uppercase transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-300 disabled:text-zinc-500"
          >
            {!isAvailable ? (
              "Currently Sold Out"
            ) : remainingStock <= 0 ? (
              `Stock Limit Reached (${product.stockCount})`
            ) : added ? (
              <>
                <Check className="h-4 w-4" />
                Added to Quote
              </>
            ) : (
              `Add to Quote — ${formatPHP(product.price * safeQuantity)}`
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

