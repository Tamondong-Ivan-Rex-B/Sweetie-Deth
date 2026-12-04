"use client";

import { useState } from "react";
import { X, Plus, Minus, Check } from "lucide-react";
import { ImageGallery } from "@/components/ImageGallery";
import { formatPHP } from "@/lib/serial";
import {
  getCategoryLabel,
  getGenderLabel,
  type Product,
} from "@/types/product";

interface ProductModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToQuote: (product: Product, size: string, quantity: number) => void;
}

export function ProductModal({
  product,
  onClose,
  onAddToQuote,
}: ProductModalProps) {
  const [size, setSize] = useState<string>(product?.sizes[0] ?? "Free Size");
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  if (!product) return null;

  const activeSize = product.sizes.includes(size)
    ? size
    : product.sizes[0] ?? "Free Size";

  const handleAdd = () => {
    if (!product.inStock) return;
    onAddToQuote(product, activeSize, quantity);
    setAdded(true);
    window.setTimeout(() => {
      setAdded(false);
      onClose();
    }, 650);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="relative grid w-full max-w-2xl grid-cols-1 overflow-hidden border border-zinc-300 bg-[#F8F7F4] md:grid-cols-2"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close item details"
          className="absolute top-3 right-3 z-10 border border-zinc-200 bg-white p-1.5 text-zinc-600 hover:border-zinc-900 hover:text-zinc-900"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="group">
          <ImageGallery
            images={
              product.images.length > 0 ? product.images : [product.imageUrl]
            }
            alt={product.title}
          />
        </div>

        <div className="flex flex-col justify-between p-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono-code border border-zinc-300 bg-white px-2 py-0.5 text-xs font-medium text-zinc-900">
                {product.serialCode}
              </span>
              {!product.inStock && (
                <span className="font-mono-code bg-zinc-900 px-2 py-0.5 text-[10px] tracking-widest text-white uppercase">
                  Sold Out
                </span>
              )}
            </div>

            <p className="mt-4 text-[11px] font-medium tracking-wider text-zinc-500 uppercase">
              {getGenderLabel(product.gender)} &middot;{" "}
              {getCategoryLabel(product.category)}
            </p>

            <h2 className="mt-1 text-lg font-semibold leading-snug text-zinc-900">
              {product.title}
            </h2>

            <p className="font-mono-code mt-2 text-lg font-semibold text-zinc-900">
              {formatPHP(product.price)}
            </p>

            <p className="mt-4 text-sm leading-relaxed text-zinc-600">
              {product.description || "Local on-hand stock item."}
            </p>
          </div>

          <div className="mt-6 space-y-4 border-t border-zinc-200 pt-4">
            <div>
              <span className="block text-[11px] font-medium tracking-wider text-zinc-500 uppercase">
                Size
              </span>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {product.sizes.map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={!product.inStock}
                    onClick={() => setSize(s)}
                    className={`font-mono-code border px-3 py-1 text-xs transition-colors ${activeSize === s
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
              <span className="text-[11px] font-medium tracking-wider text-zinc-500 uppercase">
                Quantity
              </span>
              <div className="flex items-center border border-zinc-300 bg-white">
                <button
                  type="button"
                  disabled={!product.inStock || quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="p-2 text-zinc-700 hover:bg-zinc-100 disabled:opacity-40"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="font-mono-code w-9 text-center text-xs font-medium">
                  {quantity}
                </span>
                <button
                  type="button"
                  disabled={!product.inStock}
                  onClick={() => setQuantity((q) => q + 1)}
                  className="p-2 text-zinc-700 hover:bg-zinc-100 disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <button
              type="button"
              disabled={!product.inStock}
              onClick={handleAdd}
              className="flex w-full items-center justify-center gap-2 bg-zinc-900 py-3 text-xs font-medium tracking-widest text-white uppercase transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-300 disabled:text-zinc-500"
            >
              {!product.inStock ? (
                "Currently Sold Out"
              ) : added ? (
                <>
                  <Check className="h-4 w-4" />
                  Added to Quote
                </>
              ) : (
                `Add to Quote — ${formatPHP(product.price * quantity)}`
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

