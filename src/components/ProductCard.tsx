"use client";

import { useState } from "react";
import { Plus, Check } from "lucide-react";
import { formatPHP } from "@/lib/serial";
import {
  getCategoryLabel,
  getGenderLabel,
  type Product,
} from "@/types/product";

interface ProductCardProps {
  product: Product;
  onAddToQuote: (product: Product, size: string) => void;
  onInspect: (product: Product) => void;
}

export function ProductCard({
  product,
  onAddToQuote,
  onInspect,
}: ProductCardProps) {
  const [selectedSize, setSelectedSize] = useState<string>(
    product.sizes[0] ?? "Free Size"
  );
  const [justAdded, setJustAdded] = useState(false);

  const handleQuickAdd = () => {
    if (!product.inStock) return;
    onAddToQuote(product, selectedSize);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1100);
  };

  return (
    <article className="group flex flex-col border border-zinc-200 bg-white">
      <button
        type="button"
        onClick={() => onInspect(product)}
        className="relative aspect-[3/4] w-full overflow-hidden bg-[#F2F0EB] text-left focus:outline-none"
      >
        <img
          src={product.imageUrl}
          alt={product.title}
          className={`h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] ${
            !product.inStock ? "opacity-55 grayscale-[35%]" : ""
          }`}
        />

        <span className="font-mono-code absolute top-2.5 left-2.5 border border-zinc-300/80 bg-[#F8F7F4]/95 px-2 py-0.5 text-[11px] font-medium tracking-wider text-zinc-800">
          {product.serialCode}
        </span>

        {!product.inStock && (
          <span className="font-mono-code absolute top-2.5 right-2.5 border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[10px] font-medium tracking-widest text-stone-100 uppercase">
            Sold Out
          </span>
        )}
      </button>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <p className="text-[11px] font-medium tracking-wider text-zinc-500 uppercase">
            {getGenderLabel(product.gender)} &middot;{" "}
            {getCategoryLabel(product.category)}
          </p>

          <div className="mt-1 flex items-start justify-between gap-3">
            <button
              type="button"
              onClick={() => onInspect(product)}
              className="text-left text-sm font-medium leading-snug text-zinc-900 hover:underline"
            >
              {product.title}
            </button>
            <span className="font-mono-code shrink-0 text-sm font-semibold text-zinc-900">
              {formatPHP(product.price)}
            </span>
          </div>

          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-zinc-500">
            {product.description || "Ready on-hand local stock piece."}
          </p>
        </div>

        <div className="mt-4 border-t border-zinc-100 pt-3">
          <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
            {product.sizes.map((size) => {
              const active = selectedSize === size;
              return (
                <button
                  key={size}
                  type="button"
                  disabled={!product.inStock}
                  onClick={() => setSelectedSize(size)}
                  className={`font-mono-code border px-2 py-0.5 text-[11px] transition-colors ${
                    active
                      ? "border-zinc-900 bg-zinc-900 text-white"
                      : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400"
                  } disabled:cursor-not-allowed disabled:opacity-40`}
                >
                  {size}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={!product.inStock}
            onClick={handleQuickAdd}
            className={`flex w-full items-center justify-center gap-1.5 border py-2 text-xs font-medium tracking-wide uppercase transition-colors ${
              !product.inStock
                ? "cursor-not-allowed border-zinc-200 bg-zinc-100 text-zinc-400"
                : justAdded
                ? "border-zinc-900 bg-zinc-800 text-white"
                : "border-zinc-900 bg-white text-zinc-900 hover:bg-zinc-900 hover:text-white"
            }`}
          >
            {!product.inStock ? (
              "Unavailable"
            ) : justAdded ? (
              <>
                <Check className="h-3.5 w-3.5" />
                Added to Quote
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5" />
                Add to Quote
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}

