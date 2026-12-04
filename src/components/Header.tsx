"use client";

import Link from "next/link";
import { FileText } from "lucide-react";

interface HeaderProps {
  quoteCount?: number;
  onOpenQuote?: () => void;
  activeRoute?: "store" | "admin";
}

export function Header({
  quoteCount = 0,
  onOpenQuote,
  activeRoute = "store",
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200 bg-[#F8F7F4]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        <div className="flex items-baseline gap-3">
          <Link
            href="/"
            className="text-base font-semibold tracking-[0.14em] text-zinc-900 uppercase"
          >
            Sweetie Deth
          </Link>
          <span className="hidden text-xs text-zinc-500 sm:inline">
            Local Stock Catalog
          </span>
        </div>

        <nav className="flex items-center gap-3">
          {activeRoute === "store" ? (
            <Link
              href="/admin"
              className="px-2.5 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:text-zinc-900"
            >
              Admin
            </Link>
          ) : (
            <Link
              href="/"
              className="border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 transition-colors hover:border-zinc-900"
            >
              View Storefront
            </Link>
          )}

          {onOpenQuote && (
            <button
              type="button"
              onClick={onOpenQuote}
              className="flex items-center gap-2 border border-zinc-900 bg-zinc-900 px-3.5 py-1.5 text-xs font-medium tracking-wide text-white transition-colors hover:bg-zinc-800"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Quote List</span>
              <span className="font-mono-code bg-white/15 px-1.5 py-0.5 text-[11px]">
                {quoteCount}
              </span>
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}

