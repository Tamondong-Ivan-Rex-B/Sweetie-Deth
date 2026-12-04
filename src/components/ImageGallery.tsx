"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface ImageGalleryProps {
  images: string[];
  alt: string;
  dimmed?: boolean;
  onImageClick?: () => void;
  children?: React.ReactNode;
}

export function ImageGallery({
  images,
  alt,
  dimmed = false,
  onImageClick,
  children,
}: ImageGalleryProps) {
  const safeImages = images.length > 0 ? images : ["/products/tee-charcoal.svg"];
  const [index, setIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);

  const activeIndex = index < safeImages.length ? index : 0;
  const hasMultiple = safeImages.length > 1;

  const prev = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setIndex((curr) => (curr - 1 + safeImages.length) % safeImages.length);
  };

  const next = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setIndex((curr) => (curr + 1) % safeImages.length);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.changedTouches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || !hasMultiple) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = touchStartX.current - endX;
    if (Math.abs(diff) > 35) {
      if (diff > 0) {
        setIndex((curr) => (curr + 1) % safeImages.length);
      } else {
        setIndex((curr) => (curr - 1 + safeImages.length) % safeImages.length);
      }
    }
    touchStartX.current = null;
  };

  return (
    <div
      className="relative aspect-[3/4] w-full overflow-hidden bg-[#F2F0EB] select-none"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div
        role={onImageClick ? "button" : undefined}
        tabIndex={onImageClick ? 0 : undefined}
        onClick={onImageClick}
        onKeyDown={(e) => {
          if (onImageClick && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            onImageClick();
          }
        }}
        className={`h-full w-full ${onImageClick ? "cursor-pointer" : ""}`}
      >
        <img
          src={safeImages[activeIndex]}
          alt={`${alt}${hasMultiple ? ` (${activeIndex + 1}/${safeImages.length})` : ""}`}
          draggable={false}
          className={`h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] ${
            dimmed ? "opacity-55 grayscale-[35%]" : ""
          }`}
        />
      </div>

      {children}

      {hasMultiple && (
        <>
          <button
            type="button"
            onClick={prev}
            aria-label="Previous image"
            className="absolute top-1/2 left-2 -translate-y-1/2 border border-zinc-300/90 bg-white/90 p-1 text-zinc-800 opacity-90 transition-opacity hover:border-zinc-900 hover:bg-white sm:opacity-0 sm:group-hover:opacity-100"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={next}
            aria-label="Next image"
            className="absolute top-1/2 right-2 -translate-y-1/2 border border-zinc-300/90 bg-white/90 p-1 text-zinc-800 opacity-90 transition-opacity hover:border-zinc-900 hover:bg-white sm:opacity-0 sm:group-hover:opacity-100"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>

          <div className="absolute bottom-2.5 left-1/2 flex -translate-x-1/2 items-center gap-1.5 border border-zinc-300/70 bg-[#F8F7F4]/90 px-2 py-1">
            {safeImages.map((_, dotIdx) => (
              <button
                key={dotIdx}
                type="button"
                aria-label={`View image ${dotIdx + 1}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setIndex(dotIdx);
                }}
                className={`h-1.5 transition-all ${
                  dotIdx === activeIndex
                    ? "w-3.5 bg-zinc-900"
                    : "w-1.5 bg-zinc-400 hover:bg-zinc-600"
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

