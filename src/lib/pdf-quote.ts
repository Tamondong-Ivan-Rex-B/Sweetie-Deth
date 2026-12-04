import { jsPDF } from "jspdf";
import { formatPdfPHP, generateQuoteRef } from "@/lib/serial";
import {
  getCategoryLabel,
  getGenderLabel,
  type BuyerDetails,
  type QuoteItem,
} from "@/types/product";

async function loadImageAsJpegDataUrl(url: string): Promise<string | null> {
  if (typeof window === "undefined") return null;

  const resolvedUrl = url.startsWith("/")
    ? `${window.location.origin}${url}`
    : url;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";

    const timer = window.setTimeout(() => resolve(null), 6000);

    img.onload = () => {
      window.clearTimeout(timer);
      try {
        const targetW = 240;
        const targetH = 320;
        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = "#F2F0EB";
        ctx.fillRect(0, 0, targetW, targetH);

        const scale = Math.min(
          targetW / (img.naturalWidth || targetW),
          targetH / (img.naturalHeight || targetH)
        );
        const drawW = (img.naturalWidth || targetW) * scale;
        const drawH = (img.naturalHeight || targetH) * scale;
        const offsetX = (targetW - drawW) / 2;
        const offsetY = (targetH - drawH) / 2;

        ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
        resolve(canvas.toDataURL("image/jpeg", 0.88));
      } catch {
        resolve(null);
      }
    };

    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };

    img.src = resolvedUrl;
  });
}

export async function exportQuoteToPdf(
  items: QuoteItem[],
  buyer: BuyerDetails
): Promise<{ quoteRef: string; fileName: string }> {
  if (items.length === 0) {
    throw new Error("Add at least one item before exporting a quote.");
  }

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = 210;
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  const quoteRef = generateQuoteRef();
  const createdLabel = new Date().toLocaleDateString("en-PH", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  // Pre-load thumbnails in parallel
  const thumbnails = await Promise.all(
    items.map((item) => loadImageAsJpegDataUrl(item.product.imageUrl))
  );

  // Header
  doc.setTextColor(24, 24, 27);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("SWEETIE DETH", margin, 20);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(113, 113, 122);
  doc.text("LOCAL STOCK QUOTE SHEET", margin, 25.5);

  doc.setFont("courier", "bold");
  doc.setFontSize(10);
  doc.setTextColor(24, 24, 27);
  doc.text(`REF: ${quoteRef}`, pageWidth - margin, 20, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(113, 113, 122);
  doc.text(`Date: ${createdLabel}`, pageWidth - margin, 25.5, {
    align: "right",
  });

  doc.setDrawColor(228, 228, 231);
  doc.setLineWidth(0.3);
  doc.line(margin, 30, pageWidth - margin, 30);

  let y = 37;

  // Optional Buyer Details Box
  const hasBuyerInfo =
    buyer.name.trim() || buyer.contact.trim() || buyer.notes.trim();

  if (hasBuyerInfo) {
    const noteLines = buyer.notes.trim()
      ? doc.splitTextToSize(`Notes: ${buyer.notes.trim()}`, contentWidth - 8)
      : [];
    const boxHeight =
      10 +
      (buyer.name.trim() ? 5 : 0) +
      (buyer.contact.trim() ? 5 : 0) +
      noteLines.length * 4.2;

    doc.setFillColor(248, 247, 244);
    doc.setDrawColor(228, 228, 231);
    doc.rect(margin, y - 4, contentWidth, boxHeight, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(113, 113, 122);
    doc.text("BUYER DETAILS", margin + 4, y + 1);
    let infoY = y + 6;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(24, 24, 27);

    if (buyer.name.trim()) {
      doc.text(`Name: ${buyer.name.trim()}`, margin + 4, infoY);
      infoY += 5;
    }
    if (buyer.contact.trim()) {
      doc.text(`Contact / Messenger: ${buyer.contact.trim()}`, margin + 4, infoY);
      infoY += 5;
    }
    if (noteLines.length > 0) {
      doc.setFontSize(8.8);
      doc.setTextColor(63, 63, 70);
      doc.text(noteLines, margin + 4, infoY);
    }

    y += boxHeight + 5;
  }

  // Table Column Header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(113, 113, 122);
  doc.text("ITEM & SERIAL", margin, y);
  doc.text("QTY / PRICE", pageWidth - margin, y, { align: "right" });
  doc.setDrawColor(24, 24, 27);
  doc.setLineWidth(0.35);
  doc.line(margin, y + 2, pageWidth - margin, y + 2);
  y += 7;

  // Render Items
  items.forEach((item, index) => {
    const thumbW = 21;
    const thumbH = 28;
    const textX = margin + thumbW + 5;
    const textMaxW = contentWidth - thumbW - 44;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    const descLines = doc
      .splitTextToSize(item.product.description || "Local stock piece.", textMaxW)
      .slice(0, 3);

    const rowHeight = Math.max(thumbH + 4, 20 + descLines.length * 4);

    // Page break if needed
    if (y + rowHeight > 268) {
      doc.addPage();
      y = 20;
      doc.setFont("courier", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(113, 113, 122);
      doc.text(`SWEETIE DETH • QUOTE ${quoteRef} (CONTINUED)`, margin, y);
      doc.setDrawColor(228, 228, 231);
      doc.setLineWidth(0.3);
      doc.line(margin, y + 2.5, pageWidth - margin, y + 2.5);
      y += 9;
    }

    // Thumbnail
    const thumb = thumbnails[index];
    if (thumb) {
      doc.addImage(thumb, "JPEG", margin, y, thumbW, thumbH);
      doc.setDrawColor(228, 228, 231);
      doc.setLineWidth(0.25);
      doc.rect(margin, y, thumbW, thumbH);
    } else {
      doc.setFillColor(242, 240, 235);
      doc.setDrawColor(228, 228, 231);
      doc.rect(margin, y, thumbW, thumbH, "FD");
      doc.setFont("courier", "normal");
      doc.setFontSize(7);
      doc.setTextColor(113, 113, 122);
      doc.text("NO IMG", margin + thumbW / 2, y + thumbH / 2, {
        align: "center",
      });
    }

    // Serial + Meta
    doc.setFont("courier", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(24, 24, 27);
    doc.text(item.product.serialCode, textX, y + 4);

    const meta = `${getGenderLabel(item.product.gender).toUpperCase()} · ${getCategoryLabel(
      item.product.category
    ).toUpperCase()} · SIZE ${item.size}`;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(113, 113, 122);
    doc.text(meta, textX, y + 8.5);

    // Title
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(24, 24, 27);
    const titleLines = doc
      .splitTextToSize(item.product.title, textMaxW)
      .slice(0, 2);
    doc.text(titleLines, textX, y + 14);

    const descStartY = y + 14 + titleLines.length * 4.5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.3);
    doc.setTextColor(82, 82, 91);
    doc.text(descLines, textX, descStartY);

    // Price & Qty on Right
    const lineTotal = item.product.price * item.quantity;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(24, 24, 27);
    doc.text(formatPdfPHP(lineTotal), pageWidth - margin, y + 5, {
      align: "right",
    });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.3);
    doc.setTextColor(113, 113, 122);
    doc.text(
      `${item.quantity} x ${formatPdfPHP(item.product.price)}`,
      pageWidth - margin,
      y + 10,
      { align: "right" }
    );

    y += rowHeight;
    doc.setDrawColor(228, 228, 231);
    doc.setLineWidth(0.25);
    doc.line(margin, y, pageWidth - margin, y);
    y += 5;
  });

  // Totals Footer
  if (y + 30 > 282) {
    doc.addPage();
    y = 24;
  }

  const totalQty = items.reduce((sum, item) => sum + item.quantity, 0);
  const grandTotal = items.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  );

  y += 2;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(82, 82, 91);
  doc.text(`Total Pieces: ${totalQty}`, margin, y + 4);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(24, 24, 27);
  doc.text(
    `ESTIMATED TOTAL: ${formatPdfPHP(grandTotal)}`,
    pageWidth - margin,
    y + 4,
    { align: "right" }
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(113, 113, 122);
  doc.text(
    "This quote reflects selected items from Sweetie Deth local stock. Send this PDF to confirm availability.",
    margin,
    y + 13
  );

  const fileName = `sweetie-deth-quote-${quoteRef}.pdf`;
  doc.save(fileName);

  return { quoteRef, fileName };
}

