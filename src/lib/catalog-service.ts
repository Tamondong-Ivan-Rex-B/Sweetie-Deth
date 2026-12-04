import { generateHexSerial } from "@/lib/serial";
import { SEED_PRODUCTS } from "@/lib/seed-products";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import type {
  BuyerDetails,
  Product,
  ProductCategory,
  ProductGender,
  ProductInput,
  QuoteItem,
  QuoteStatus,
  SavedQuote,
  SavedQuoteItem,
} from "@/types/product";

const LOCAL_CATALOG_KEY = "sweetie_deth_catalog_v2";
const LOCAL_QUOTES_KEY = "sweetie_deth_quotes_v1";

interface SupabaseProductRow {
  id: string;
  serial_code: string;
  title: string;
  description: string | null;
  price: number | string;
  gender: ProductGender;
  category: ProductCategory;
  sizes: string[] | null;
  image_url: string;
  images?: string[] | null;
  stock_count?: number | null;
  in_stock: boolean;
  created_at: string;
}

interface SupabaseQuoteRow {
  id: string;
  quote_ref: string;
  buyer_name: string | null;
  buyer_contact: string | null;
  buyer_notes: string | null;
  items: SavedQuoteItem[] | null;
  total_pieces: number;
  total_amount: number | string;
  status: QuoteStatus;
  created_at: string;
}

function normalizeImages(images?: string[] | null, fallbackUrl?: string): string[] {
  const cleaned = (images ?? []).map((u) => u.trim()).filter(Boolean);
  if (cleaned.length > 0) return cleaned;
  if (fallbackUrl && fallbackUrl.trim()) return [fallbackUrl.trim()];
  return ["/products/tee-charcoal.svg"];
}

function mapRowToProduct(row: SupabaseProductRow): Product {
  const images = normalizeImages(row.images, row.image_url);
  const stockCount =
    typeof row.stock_count === "number"
      ? Math.max(0, Math.floor(row.stock_count))
      : row.in_stock
      ? 10
      : 0;
  return {
    id: row.id,
    serialCode: row.serial_code,
    title: row.title,
    description: row.description ?? "",
    price: Number(row.price),
    gender: row.gender,
    category: row.category,
    sizes: row.sizes && row.sizes.length > 0 ? row.sizes : ["Free Size"],
    imageUrl: images[0],
    images,
    stockCount,
    inStock: Boolean(row.in_stock && stockCount > 0),
    createdAt: row.created_at,
  };
}

function mapRowToQuote(row: SupabaseQuoteRow): SavedQuote {
  return {
    id: row.id,
    quoteRef: row.quote_ref,
    buyerName: row.buyer_name ?? "",
    buyerContact: row.buyer_contact ?? "",
    buyerNotes: row.buyer_notes ?? "",
    items: Array.isArray(row.items) ? row.items : [],
    totalPieces: Number(row.total_pieces ?? 0),
    totalAmount: Number(row.total_amount ?? 0),
    status: row.status ?? "new",
    createdAt: row.created_at,
  };
}

function readLocalCatalog(): Product[] {
  if (typeof window === "undefined") {
    return SEED_PRODUCTS;
  }
  try {
    const raw = window.localStorage.getItem(LOCAL_CATALOG_KEY);
    if (!raw) {
      window.localStorage.setItem(
        LOCAL_CATALOG_KEY,
        JSON.stringify(SEED_PRODUCTS)
      );
      return SEED_PRODUCTS;
    }
    const parsed = JSON.parse(raw) as Product[];
    if (!Array.isArray(parsed)) return SEED_PRODUCTS;
    return parsed.map((item) => {
      const images = normalizeImages(item.images, item.imageUrl);
      const stockCount =
        typeof item.stockCount === "number"
          ? Math.max(0, Math.floor(item.stockCount))
          : item.inStock
          ? 10
          : 0;
      return {
        ...item,
        imageUrl: images[0],
        images,
        stockCount,
        inStock: Boolean(item.inStock && stockCount > 0),
      };
    });
  } catch {
    return SEED_PRODUCTS;
  }
}

function writeLocalCatalog(products: Product[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LOCAL_CATALOG_KEY, JSON.stringify(products));
}

function readLocalQuotes(): SavedQuote[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_QUOTES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedQuote[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalQuotes(quotes: SavedQuote[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LOCAL_QUOTES_KEY, JSON.stringify(quotes));
}

export async function fetchProducts(): Promise<{
  products: Product[];
  source: "supabase" | "local";
  error?: string;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { products: readLocalCatalog(), source: "local" };
  }

  const { data, error } = await supabase
    .from("products")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    return {
      products: [],
      source: "supabase",
      error: error.message,
    };
  }

  return {
    products: (data as SupabaseProductRow[]).map(mapRowToProduct),
    source: "supabase",
  };
}

export async function generateUniqueHexSerial(
  knownSerials: string[] = []
): Promise<string> {
  const combined = new Set(knownSerials.map((s) => s.trim().toUpperCase()));
  const supabase = getSupabaseClient();

  if (supabase) {
    const { data } = await supabase.from("products").select("serial_code");
    if (Array.isArray(data)) {
      data.forEach((row) => {
        if (row.serial_code) {
          combined.add(String(row.serial_code).toUpperCase());
        }
      });
    }
  } else {
    readLocalCatalog().forEach((p) => combined.add(p.serialCode.toUpperCase()));
  }

  return generateHexSerial(Array.from(combined));
}

export async function createProduct(
  input: ProductInput,
  existingSerials: string[] = []
): Promise<Product> {
  const isManualSerial = Boolean(input.serialCode && input.serialCode.trim().length > 0);
  let serialCode = isManualSerial
    ? input.serialCode!.trim().toUpperCase()
    : await generateUniqueHexSerial(existingSerials);

  const images = normalizeImages(input.images, input.imageUrl);
  const coverUrl = images[0];
  const stockCount = Math.max(0, Math.floor(Number(input.stockCount) || 0));
  const inStock = Boolean(input.inStock && stockCount > 0);

  const supabase = getSupabaseClient();
  if (!supabase) {
    const current = readLocalCatalog();
    if (current.some((p) => p.serialCode.toUpperCase() === serialCode)) {
      if (isManualSerial) {
        throw new Error(`Serial code ${serialCode} already exists.`);
      }
      serialCode = await generateUniqueHexSerial(
        current.map((p) => p.serialCode)
      );
    }

    const newProduct: Product = {
      id:
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `local-${Date.now().toString(36)}`,
      serialCode,
      title: input.title.trim(),
      description: input.description.trim(),
      price: Number(input.price),
      gender: input.gender,
      category: input.category,
      sizes: input.sizes.length > 0 ? input.sizes : ["Free Size"],
      imageUrl: coverUrl,
      images,
      stockCount,
      inStock,
      createdAt: new Date().toISOString(),
    };
    writeLocalCatalog([newProduct, ...current]);
    return newProduct;
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const { data, error } = await supabase
      .from("products")
      .insert({
        serial_code: serialCode,
        title: input.title.trim(),
        description: input.description.trim(),
        price: Number(input.price),
        gender: input.gender,
        category: input.category,
        sizes: input.sizes.length > 0 ? input.sizes : ["Free Size"],
        image_url: coverUrl,
        images,
        stock_count: stockCount,
        in_stock: inStock,
      })
      .select()
      .single();

    if (!error) {
      return mapRowToProduct(data as SupabaseProductRow);
    }

    if (error.code === "23505" && !isManualSerial) {
      serialCode = await generateUniqueHexSerial([
        ...existingSerials,
        serialCode,
      ]);
      continue;
    }

    throw new Error(error.message);
  }

  throw new Error("Could not generate a unique serial code. Please retry.");
}

export async function updateProduct(
  id: string,
  input: ProductInput
): Promise<Product> {
  const images = normalizeImages(input.images, input.imageUrl);
  const coverUrl = images[0];
  const stockCount = Math.max(0, Math.floor(Number(input.stockCount) || 0));
  const inStock = Boolean(input.inStock && stockCount > 0);

  const supabase = getSupabaseClient();
  if (!supabase) {
    const current = readLocalCatalog();
    let updatedItem: Product | null = null;
    const next = current.map((item) => {
      if (item.id !== id) return item;
      updatedItem = {
        ...item,
        serialCode: input.serialCode
          ? input.serialCode.trim().toUpperCase()
          : item.serialCode,
        title: input.title.trim(),
        description: input.description.trim(),
        price: Number(input.price),
        gender: input.gender,
        category: input.category,
        sizes: input.sizes.length > 0 ? input.sizes : ["Free Size"],
        imageUrl: coverUrl,
        images,
        stockCount,
        inStock,
      };
      return updatedItem;
    });
    if (!updatedItem) {
      throw new Error("Item not found in local catalog.");
    }
    writeLocalCatalog(next);
    return updatedItem;
  }

  const { data, error } = await supabase
    .from("products")
    .update({
      serial_code: input.serialCode?.trim().toUpperCase(),
      title: input.title.trim(),
      description: input.description.trim(),
      price: Number(input.price),
      gender: input.gender,
      category: input.category,
      sizes: input.sizes.length > 0 ? input.sizes : ["Free Size"],
      image_url: coverUrl,
      images,
      stock_count: stockCount,
      in_stock: inStock,
    })
    .eq("id", id)
    .select()
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return mapRowToProduct(data as SupabaseProductRow);
}

export async function toggleProductStock(
  id: string,
  inStock: boolean,
  currentStockCount = 0
): Promise<number> {
  const nextStockCount =
    inStock && currentStockCount <= 0 ? 1 : currentStockCount;

  const supabase = getSupabaseClient();
  if (!supabase) {
    const current = readLocalCatalog();
    const next = current.map((item) =>
      item.id === id
        ? {
            ...item,
            inStock,
            stockCount: inStock && item.stockCount <= 0 ? 1 : item.stockCount,
          }
        : item
    );
    writeLocalCatalog(next);
    return nextStockCount;
  }

  const { error } = await supabase
    .from("products")
    .update({
      in_stock: inStock,
      ...(inStock && currentStockCount <= 0 ? { stock_count: 1 } : {}),
    })
    .eq("id", id);

  if (error) {
    throw new Error(error.message);
  }

  return nextStockCount;
}

export async function removeProduct(id: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    const current = readLocalCatalog();
    writeLocalCatalog(current.filter((item) => item.id !== id));
    return;
  }

  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) {
    throw new Error(error.message);
  }
}

export async function seedSampleStock(): Promise<Product[]> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    writeLocalCatalog(SEED_PRODUCTS);
    return SEED_PRODUCTS;
  }

  const payload = SEED_PRODUCTS.map((p) => ({
    serial_code: p.serialCode,
    title: p.title,
    description: p.description,
    price: p.price,
    gender: p.gender,
    category: p.category,
    sizes: p.sizes,
    image_url: p.imageUrl,
    images: p.images,
    stock_count: p.stockCount,
    in_stock: p.inStock,
  }));

  const { data, error } = await supabase
    .from("products")
    .upsert(payload, { onConflict: "serial_code" })
    .select();

  if (error) {
    throw new Error(error.message);
  }

  return (data as SupabaseProductRow[]).map(mapRowToProduct);
}

interface CompressedImageResult {
  blob: Blob;
  dataUrl: string;
}

function compressImageFile(file: File): Promise<CompressedImageResult> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const maxSide = 1080;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width >= height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Could not initialize image canvas."));
          return;
        }
        ctx.fillStyle = "#F8F7F4";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error("Image compression failed."));
              return;
            }
            resolve({ blob, dataUrl });
          },
          "image/jpeg",
          0.82
        );
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export async function uploadProductImage(
  file: File,
  serialCode: string
): Promise<string> {
  const { blob, dataUrl } = await compressImageFile(file);

  const supabase = getSupabaseClient();
  if (!supabase || !isSupabaseConfigured) {
    return dataUrl;
  }

  const safeSerial = serialCode.replace(/[^a-zA-Z0-9-]/g, "");
  const uniqueSuffix = Math.random().toString(36).slice(2, 7);
  const filePath = `${safeSerial}-${Date.now()}-${uniqueSuffix}.jpg`;

  const { error: uploadError } = await supabase.storage
    .from("product-images")
    .upload(filePath, blob, {
      contentType: "image/jpeg",
      cacheControl: "3600",
      upsert: false,
    });

  if (uploadError) {
    throw new Error(uploadError.message);
  }

  const { data } = supabase.storage
    .from("product-images")
    .getPublicUrl(filePath);

  return data.publicUrl;
}

export async function saveQuoteRecord(
  quoteRef: string,
  items: QuoteItem[],
  buyer: BuyerDetails
): Promise<{ saved: boolean; error?: string }> {
  const mappedItems: SavedQuoteItem[] = items.map((entry) => ({
    productId: entry.product.id,
    serialCode: entry.product.serialCode,
    title: entry.product.title,
    imageUrl: entry.product.images[0] || entry.product.imageUrl,
    gender: entry.product.gender,
    category: entry.product.category,
    size: entry.size,
    quantity: entry.quantity,
    unitPrice: entry.product.price,
    lineTotal: entry.product.price * entry.quantity,
  }));

  const totalPieces = mappedItems.reduce((sum, i) => sum + i.quantity, 0);
  const totalAmount = mappedItems.reduce((sum, i) => sum + i.lineTotal, 0);

  const supabase = getSupabaseClient();
  if (!supabase) {
    const existing = readLocalQuotes();
    const record: SavedQuote = {
      id:
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `quote-${Date.now().toString(36)}`,
      quoteRef,
      buyerName: buyer.name.trim(),
      buyerContact: buyer.contact.trim(),
      buyerNotes: buyer.notes.trim(),
      items: mappedItems,
      totalPieces,
      totalAmount,
      status: "new",
      createdAt: new Date().toISOString(),
    };
    writeLocalQuotes([record, ...existing]);
    return { saved: true };
  }

  const { error } = await supabase.from("quotes").insert({
    quote_ref: quoteRef,
    buyer_name: buyer.name.trim(),
    buyer_contact: buyer.contact.trim(),
    buyer_notes: buyer.notes.trim(),
    items: mappedItems,
    total_pieces: totalPieces,
    total_amount: totalAmount,
    status: "new",
  });

  if (error) {
    return { saved: false, error: error.message };
  }

  return { saved: true };
}

export async function fetchQuotes(): Promise<{
  quotes: SavedQuote[];
  error?: string;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { quotes: readLocalQuotes() };
  }

  const { data, error } = await supabase
    .from("quotes")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    return { quotes: [], error: error.message };
  }

  return {
    quotes: (data as SupabaseQuoteRow[]).map(mapRowToQuote),
  };
}

export async function updateQuoteStatus(
  id: string,
  status: QuoteStatus
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    const current = readLocalQuotes();
    writeLocalQuotes(
      current.map((q) => (q.id === id ? { ...q, status } : q))
    );
    return;
  }

  const { error } = await supabase
    .from("quotes")
    .update({ status })
    .eq("id", id);

  if (error) {
    throw new Error(error.message);
  }
}

export async function removeQuote(id: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    const current = readLocalQuotes();
    writeLocalQuotes(current.filter((q) => q.id !== id));
    return;
  }

  const { error } = await supabase.from("quotes").delete().eq("id", id);
  if (error) {
    throw new Error(error.message);
  }
}

