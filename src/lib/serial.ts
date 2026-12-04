const HEX_CHARS = "0123456789ABCDEF";

/**
 * Generates a compact 6-character hexadecimal serial number prefixed with "SD-"
 * (e.g. "SD-A4F91C"). Supports 16,777,216 unique stock codes.
 */
export function generateHexSerial(existingCodes: string[] = []): string {
  const existingSet = new Set(existingCodes.map((c) => c.toUpperCase()));

  for (let attempt = 0; attempt < 32; attempt += 1) {
    let hex = "";
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      const bytes = new Uint8Array(3);
      crypto.getRandomValues(bytes);
      hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase();
    } else {
      for (let i = 0; i < 6; i += 1) {
        hex += HEX_CHARS[Math.floor(Math.random() * 16)];
      }
    }

    const formatted = `SD-${hex}`;
    if (!existingSet.has(formatted)) {
      return formatted;
    }
  }

  const fallback = Date.now().toString(16).slice(-6).toUpperCase().padStart(6, "0");
  return `SD-${fallback}`;
}

/**
 * Normalizes user-entered hex serials into "SD-XXXXXX" format.
 */
export function normalizeHexSerial(raw: string): string {
  const cleaned = raw.toUpperCase().replace(/[^0-9A-F]/g, "");
  const trimmed = cleaned.slice(0, 6).padStart(6, "0");
  return `SD-${trimmed}`;
}

/**
 * Generates a short 4-hex quote reference code (e.g. "QT-9B2E") for PDFs.
 */
export function generateQuoteRef(): string {
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    const bytes = new Uint8Array(2);
    crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase();
    return `QT-${hex}`;
  }
  const hex = Math.floor(Math.random() * 0xffff)
    .toString(16)
    .padStart(4, "0")
    .toUpperCase();
  return `QT-${hex}`;
}

export function formatPHP(amount: number): string {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * ASCII-safe peso formatter for jsPDF standard fonts (which lack the ₱ glyph).
 */
export function formatPdfPHP(amount: number): string {
  const formatted = new Intl.NumberFormat("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
  return `PHP ${formatted}`;
}

