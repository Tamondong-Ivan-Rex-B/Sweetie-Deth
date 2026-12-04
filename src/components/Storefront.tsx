"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Menu, Search, SlidersHorizontal, X } from "lucide-react";
import { Header } from "@/components/Header";
import { ProductCard } from "@/components/ProductCard";
import { ProductModal } from "@/components/ProductModal";
import { QuoteDrawer } from "@/components/QuoteDrawer";
import { fetchProducts } from "@/lib/catalog-service";
import {
  CATEGORY_OPTIONS,
  GENDER_OPTIONS,
  type CategoryFilter,
  type GenderFilter,
  type Product,
  type QuoteItem,
} from "@/types/product";

const QUOTE_STORAGE_KEY = "sweetie_deth_quote_v1";

export function Storefront() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [dataSource, setDataSource] = useState<"supabase" | "local">("local");

  const [genderFilter, setGenderFilter] = useState<GenderFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [onlyInStock, setOnlyInStock] = useState(false);

  const [quoteItems, setQuoteItems] = useState<QuoteItem[]>([]);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [inspectedProduct, setInspectedProduct] = useState<Product | null>(
    null
  );

  useEffect(() => {
    let mounted = true;
    fetchProducts().then(({ products: loaded, source, error }) => {
      if (!mounted) return;
      setProducts(loaded);
      setDataSource(source);
      setLoadError(error ?? null);
      setLoading(false);

      if (loaded.length > 0) {
        const productMap = new Map(loaded.map((p) => [p.id, p]));
        setQuoteItems((prev) => {
          const usedByProduct = new Map<string, number>();
          const synced: QuoteItem[] = [];
          for (const entry of prev) {
            const latest = productMap.get(entry.product.id);
            if (!latest) {
              synced.push(entry);
              continue;
            }
            if (!latest.inStock || latest.stockCount <= 0) {
              continue;
            }
            const used = usedByProduct.get(latest.id) ?? 0;
            const remaining = Math.max(0, latest.stockCount - used);
            if (remaining <= 0) continue;
            const clampedQty = Math.min(entry.quantity, remaining);
            usedByProduct.set(latest.id, used + clampedQty);
            synced.push({
              ...entry,
              product: latest,
              quantity: clampedQty,
            });
          }
          return synced;
        });
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(QUOTE_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as QuoteItem[];
        if (Array.isArray(parsed)) {
          setQuoteItems(parsed);
        }
      }
    } catch {
      // Ignore malformed local quote cache
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        QUOTE_STORAGE_KEY,
        JSON.stringify(quoteItems)
      );
    } catch {
      // Ignore storage quota issues
    }
  }, [quoteItems]);

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return products.filter((item) => {
      if (genderFilter !== "all" && item.gender !== genderFilter) {
        return false;
      }
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }
      if (onlyInStock && !item.inStock) {
        return false;
      }
      if (query) {
        const haystack =
          `${item.serialCode} ${item.title} ${item.description} ${item.category}`.toLowerCase();
        if (!haystack.includes(query)) {
          return false;
        }
      }
      return true;
    });
  }, [products, genderFilter, categoryFilter, onlyInStock, searchQuery]);

  const getInQuoteCount = (productId: string) =>
    quoteItems
      .filter((entry) => entry.product.id === productId)
      .reduce((sum, entry) => sum + entry.quantity, 0);

  const handleAddToQuote = (
    product: Product,
    size: string,
    quantityToAdd = 1
  ) => {
    if (!product.inStock || product.stockCount <= 0) return;

    setQuoteItems((prev) => {
      const currentTotalForProduct = prev
        .filter((entry) => entry.product.id === product.id)
        .reduce((sum, entry) => sum + entry.quantity, 0);
      const remaining = Math.max(0, product.stockCount - currentTotalForProduct);
      if (remaining <= 0) return prev;

      const safeAdd = Math.min(quantityToAdd, remaining);
      const existingIndex = prev.findIndex(
        (entry) => entry.product.id === product.id && entry.size === size
      );
      if (existingIndex >= 0) {
        return prev.map((entry, idx) =>
          idx === existingIndex
            ? { ...entry, product, quantity: entry.quantity + safeAdd }
            : entry
        );
      }
      return [...prev, { product, size, quantity: safeAdd }];
    });
  };

  const handleUpdateQuantity = (
    productId: string,
    size: string,
    delta: number
  ) => {
    setQuoteItems((prev) => {
      const latestProduct = products.find((p) => p.id === productId);
      const totalForProduct = prev
        .filter((entry) => entry.product.id === productId)
        .reduce((sum, entry) => sum + entry.quantity, 0);

      return prev
        .map((entry) => {
          if (entry.product.id === productId && entry.size === size) {
            const maxStock =
              latestProduct?.stockCount ?? entry.product.stockCount;
            if (delta > 0 && totalForProduct >= maxStock) {
              return entry;
            }
            const allowedDelta =
              delta > 0
                ? Math.min(delta, Math.max(0, maxStock - totalForProduct))
                : delta;
            return {
              ...entry,
              product: latestProduct ?? entry.product,
              quantity: entry.quantity + allowedDelta,
            };
          }
          return entry;
        })
        .filter((entry) => entry.quantity > 0);
    });
  };

  const handleRemoveItem = (productId: string, size: string) => {
    setQuoteItems((prev) =>
      prev.filter(
        (entry) => !(entry.product.id === productId && entry.size === size)
      )
    );
  };

  const totalQuoteCount = quoteItems.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  const activeFilterCount =
    (genderFilter !== "all" ? 1 : 0) +
    (categoryFilter !== "all" ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0) +
    (onlyInStock ? 1 : 0);

  const activeGenderLabel =
    GENDER_OPTIONS.find((g) => g.value === genderFilter)?.label ?? "All";
  const activeCategoryLabel =
    CATEGORY_OPTIONS.find((c) => c.value === categoryFilter)?.label ??
    "All Items";

  const resetFilters = () => {
    setGenderFilter("all");
    setCategoryFilter("all");
    setSearchQuery("");
    setOnlyInStock(false);
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Header
        quoteCount={totalQuoteCount}
        onOpenQuote={() => setQuoteOpen(true)}
        onOpenMobileMenu={() => setMobileMenuOpen(true)}
        activeFilterCount={activeFilterCount}
        activeRoute="store"
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {/* Minimalist Intro */}
        <section className="border-b border-zinc-200 pb-6">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
                On-hand garments, ready to quote.
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm text-zinc-600">
                Browse our current local stock below. Pick your pieces and
                sizes, then export your itemized PDF quote with photos and
                serial codes to send directly to us.
              </p>
            </div>
            <div className="font-mono-code text-xs text-zinc-500">
              {loading
                ? "Loading stock..."
                : `${filteredProducts.length} of ${products.length} pieces`}
            </div>
          </div>
        </section>

        {/* Mobile Filter Bar (opens Hamburger Drawer) */}
        <section className="mt-4 flex items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="flex flex-1 items-center justify-between border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-800"
          >
            <span className="flex items-center gap-2 font-medium">
              <Menu className="h-3.5 w-3.5" />
              <span>
                {activeGenderLabel} &middot; {activeCategoryLabel}
              </span>
            </span>
            <span className="font-mono-code text-[11px] text-zinc-500">
              {activeFilterCount > 0 ? `${activeFilterCount} active` : "Filter"}
            </span>
          </button>

          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={resetFilters}
              className="shrink-0 border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-700"
            >
              Reset
            </button>
          )}
        </section>

        {/* Desktop Filter Controls */}
        <section className="mt-6 hidden space-y-4 md:block">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            {/* Gender Tabs */}
            <div className="inline-flex border border-zinc-200 bg-white p-0.5">
              {GENDER_OPTIONS.map((option) => {
                const active = genderFilter === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setGenderFilter(option.value)}
                    className={`px-3.5 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? "bg-zinc-900 text-white"
                        : "text-zinc-600 hover:text-zinc-900"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>

            {/* Search + In Stock Toggle */}
            <div className="flex flex-1 items-center gap-3 md:max-w-md">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search item or hex serial (e.g. SD-104A9F)"
                  className="w-full border border-zinc-200 bg-white py-2 pr-3 pl-8 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none"
                />
              </div>

              <label className="flex shrink-0 cursor-pointer items-center gap-2 border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700 select-none">
                <input
                  type="checkbox"
                  checked={onlyInStock}
                  onChange={(e) => setOnlyInStock(e.target.checked)}
                  className="accent-zinc-900"
                />
                <span>In stock</span>
              </label>
            </div>
          </div>

          {/* Category Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <SlidersHorizontal className="mr-1 h-3.5 w-3.5 shrink-0 text-zinc-400" />
            {CATEGORY_OPTIONS.map((cat) => {
              const active = categoryFilter === cat.value;
              return (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => setCategoryFilter(cat.value)}
                  className={`shrink-0 border px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "border-zinc-900 bg-zinc-900 text-white"
                      : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400"
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Catalog Grid */}
        <section className="mt-6">
          {loading ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="aspect-[3/4] animate-pulse border border-zinc-200 bg-[#EFECE6]"
                />
              ))}
            </div>
          ) : loadError ? (
            <div className="border border-dashed border-red-300 bg-white px-6 py-14 text-center">
              <p className="text-sm font-medium text-zinc-900">
                Could not load catalog from database.
              </p>
              <p className="font-mono-code mt-1 text-xs text-red-700">
                {loadError}
              </p>
            </div>
          ) : products.length === 0 ? (
            <div className="border border-dashed border-zinc-300 bg-white px-6 py-16 text-center">
              <p className="text-sm font-medium text-zinc-900">
                No stock items listed yet.
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Sign in to Admin to publish items or load sample stock.
              </p>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="border border-dashed border-zinc-300 bg-white px-6 py-16 text-center">
              <p className="text-sm font-medium text-zinc-900">
                No matching items found.
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Try clearing your category filter or searching another serial
                code.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 border border-zinc-900 px-4 py-2 text-xs font-medium text-zinc-900 hover:bg-zinc-900 hover:text-white"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  inQuoteQty={getInQuoteCount(product.id)}
                  onAddToQuote={(item, size) =>
                    handleAddToQuote(item, size, 1)
                  }
                  onInspect={(item) => setInspectedProduct(item)}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-2 px-4 py-5 text-xs text-zinc-500 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <p>
            <span className="font-semibold tracking-wider text-zinc-800 uppercase">
              Sweetie Deth
            </span>{" "}
            &middot; Local Stock Inquiry &amp; PDF Quote Storefront
          </p>
          <p className="font-mono-code text-[11px]">
            Catalog Source:{" "}
            {dataSource === "supabase" ? "Supabase Live" : "Local Stock Demo"}
          </p>
        </div>
      </footer>

      <ProductModal
        key={inspectedProduct?.id ?? "closed"}
        product={inspectedProduct}
        inQuoteQty={
          inspectedProduct ? getInQuoteCount(inspectedProduct.id) : 0
        }
        onClose={() => setInspectedProduct(null)}
        onAddToQuote={handleAddToQuote}
      />

      <QuoteDrawer
        open={quoteOpen}
        items={quoteItems}
        onClose={() => setQuoteOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onClearQuote={() => setQuoteItems([])}
      />

      {/* Mobile Hamburger Filter & Categories Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-zinc-950/45 backdrop-blur-[1px] md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="flex h-[100dvh] w-full max-w-xs flex-col border-r border-zinc-200 bg-[#F8F7F4]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-200 bg-white px-4 py-3.5">
              <div>
                <h2 className="text-xs font-semibold tracking-widest text-zinc-900 uppercase">
                  Menu &amp; Filters
                </h2>
                <p className="text-[11px] text-zinc-500">
                  {filteredProducts.length} of {products.length} pieces
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close filter menu"
                className="border border-zinc-200 p-1.5 text-zinc-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
              {/* Search */}
              <div>
                <label className="block text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
                  Search Item or Serial
                </label>
                <div className="relative mt-1.5">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="e.g. Polo or SD-104A9F"
                    className="w-full border border-zinc-300 bg-white py-2 pr-3 pl-8 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none"
                  />
                </div>
              </div>

              {/* Fit / Gender */}
              <div>
                <span className="block text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
                  Section
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {GENDER_OPTIONS.map((option) => {
                    const active = genderFilter === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setGenderFilter(option.value)}
                        className={`border py-2 text-xs font-medium transition-colors ${
                          active
                            ? "border-zinc-900 bg-zinc-900 text-white"
                            : "border-zinc-200 bg-white text-zinc-700"
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* In Stock Toggle */}
              <label className="flex cursor-pointer items-center justify-between border border-zinc-200 bg-white px-3 py-2.5 text-xs text-zinc-800">
                <span>In stock only</span>
                <input
                  type="checkbox"
                  checked={onlyInStock}
                  onChange={(e) => setOnlyInStock(e.target.checked)}
                  className="accent-zinc-900"
                />
              </label>

              {/* Categories */}
              <div>
                <span className="block text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
                  Categories
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {CATEGORY_OPTIONS.map((cat) => {
                    const active = categoryFilter === cat.value;
                    return (
                      <button
                        key={cat.value}
                        type="button"
                        onClick={() => setCategoryFilter(cat.value)}
                        className={`border px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                          active
                            ? "border-zinc-900 bg-zinc-900 text-white"
                            : "border-zinc-200 bg-white text-zinc-700"
                        }`}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-zinc-200 pt-3">
                <Link
                  href="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block border border-zinc-300 bg-white py-2 text-center text-xs font-medium text-zinc-700"
                >
                  Open Admin Console
                </Link>
              </div>
            </div>

            <div className="flex gap-2 border-t border-zinc-200 bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={resetFilters}
                className="border border-zinc-300 px-3.5 py-2.5 text-xs font-medium text-zinc-700"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 bg-zinc-900 py-2.5 text-xs font-medium tracking-wider text-white uppercase"
              >
                Show {filteredProducts.length} Items
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

