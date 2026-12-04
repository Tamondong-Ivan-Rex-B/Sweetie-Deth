import { generateHexSerial } from "@/lib/serial";
import { SEED_PRODUCTS } from "@/lib/seed-products";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import type {
  Product,
  ProductCategory,
  ProductGender,
  ProductInput,
} from "@/types/product";

const LOCAL_CATALOG_KEY = "sweetie_deth_catalog_v1";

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
  in_stock: boolean;
  created_at: string;
}

function mapRowToProduct(row: SupabaseProductRow): Product {
  return {
    id: row.id,
    serialCode: row.serial_code,
    title: row.title,
    description: row.description ?? "",
    price: Number(row.price),
    gender: row.gender,
    category: row.category,
    sizes: row.sizes && row.sizes.length > 0 ? row.sizes : ["Free Size"],
    imageUrl: row.image_url,
    inStock: row.in_stock,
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
    return Array.isArray(parsed) ? parsed : SEED_PRODUCTS;
  } catch {
    return SEED_PRODUCTS;
  }
}

function writeLocalCatalog(products: Product[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LOCAL_CATALOG_KEY, JSON.stringify(products));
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
      products: readLocalCatalog(),
      source: "local",
      error: error.message,
    };
  }

  return {
    products: (data as SupabaseProductRow[]).map(mapRowToProduct),
    source: "supabase",
  };
}

export async function createProduct(
  input: ProductInput,
  existingSerials: string[] = []
): Promise<Product> {
  const serialCode =
    input.serialCode && input.serialCode.trim().length > 0
      ? input.serialCode.trim().toUpperCase()
      : generateHexSerial(existingSerials);

  const supabase = getSupabaseClient();
  if (!supabase) {
    const current = readLocalCatalog();
    const newProduct: Product = {
      id: `local-${Date.now().toString(36)}`,
      serialCode,
      title: input.title.trim(),
      description: input.description.trim(),
      price: Number(input.price),
      gender: input.gender,
      category: input.category,
      sizes: input.sizes.length > 0 ? input.sizes : ["Free Size"],
      imageUrl: input.imageUrl || "/products/tee-charcoal.svg",
      inStock: input.inStock,
      createdAt: new Date().toISOString(),
    };
    writeLocalCatalog([newProduct, ...current]);
    return newProduct;
  }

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
      image_url: input.imageUrl || "/products/tee-charcoal.svg",
      in_stock: input.inStock,
    })
    .select()
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return mapRowToProduct(data as SupabaseProductRow);
}

export async function updateProduct(
  id: string,
  input: ProductInput
): Promise<Product> {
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
        imageUrl: input.imageUrl || item.imageUrl,
        inStock: input.inStock,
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
      image_url: input.imageUrl,
      in_stock: input.inStock,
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
  inStock: boolean
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    const current = readLocalCatalog();
    const next = current.map((item) =>
      item.id === id ? { ...item, inStock } : item
    );
    writeLocalCatalog(next);
    return;
  }

  const { error } = await supabase
    .from("products")
    .update({ in_stock: inStock })
    .eq("id", id);

  if (error) {
    throw new Error(error.message);
  }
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

function fileToCompressedDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const maxSide = 900;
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
        resolve(canvas.toDataURL("image/jpeg", 0.84));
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
  const supabase = getSupabaseClient();
  if (!supabase || !isSupabaseConfigured) {
    return fileToCompressedDataUrl(file);
  }

  const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const safeSerial = serialCode.replace(/[^a-zA-Z0-9-]/g, "");
  const filePath = `${safeSerial}-${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from("product-images")
    .upload(filePath, file, {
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

