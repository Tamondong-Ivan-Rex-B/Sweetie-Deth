"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Database,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { Header } from "@/components/Header";
import {
  createProduct,
  fetchProducts,
  removeProduct,
  seedSampleStock,
  toggleProductStock,
  updateProduct,
  uploadProductImage,
} from "@/lib/catalog-service";
import {
  formatPHP,
  generateHexSerial,
  normalizeHexSerial,
} from "@/lib/serial";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import {
  CATEGORY_OPTIONS,
  STANDARD_SIZES,
  getCategoryLabel,
  getGenderLabel,
  type Product,
  type ProductCategory,
  type ProductGender,
  type ProductInput,
} from "@/types/product";

const ADMIN_CATEGORIES = CATEGORY_OPTIONS.filter((c) => c.value !== "all");

function createEmptyForm(existingSerials: string[]): ProductInput {
  return {
    serialCode: generateHexSerial(existingSerials),
    title: "",
    description: "",
    price: 450,
    gender: "unisex",
    category: "t-shirt",
    sizes: ["S", "M", "L", "XL"],
    imageUrl: "/products/tee-charcoal.svg",
    inStock: true,
  };
}

export function AdminDashboard() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [authChecking, setAuthChecking] = useState(isSupabaseConfigured);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);

  // Supabase login fields
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductInput>(() => createEmptyForm([]));
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const loadCatalog = async () => {
    setLoading(true);
    const { products: loaded, error } = await fetchProducts();
    setProducts(loaded);
    if (!editingId) {
      setForm((prev) => ({
        ...prev,
        serialCode: generateHexSerial(loaded.map((p) => p.serialCode)),
      }));
    }
    if (error) {
      setErrorMessage(error);
    }
    setLoading(false);
  };

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setAuthChecking(false);
      loadCatalog();
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setAdminEmail(data.session?.user?.email ?? null);
      setAuthChecking(false);
      loadCatalog();
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setAdminEmail(session?.user?.email ?? null);
      }
    );

    return () => {
      listener.subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSupabaseLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseClient();
    if (!supabase) return;

    setAuthSubmitting(true);
    setAuthError(null);
    const { error } = await supabase.auth.signInWithPassword({
      email: emailInput.trim(),
      password: passwordInput,
    });

    if (error) {
      setAuthError(error.message);
    }
    setAuthSubmitting(false);
  };

  const handleSupabaseLogout = async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    setAdminEmail(null);
  };

  const handleToggleSize = (size: string) => {
    setForm((prev) => {
      const exists = prev.sizes.includes(size);
      const nextSizes = exists
        ? prev.sizes.filter((s) => s !== size)
        : [...prev.sizes, size];
      return {
        ...prev,
        sizes: nextSizes.length > 0 ? nextSizes : [size],
      };
    });
  };

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingImage(true);
    setErrorMessage(null);
    try {
      const code = form.serialCode || generateHexSerial();
      const uploadedUrl = await uploadProductImage(file, code);
      setForm((prev) => ({ ...prev, imageUrl: uploadedUrl }));
      setStatusMessage("Image ready.");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to process image."
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    if (!form.title.trim()) {
      setErrorMessage("Please enter an item title.");
      return;
    }

    setSaving(true);
    try {
      const normalizedSerial = form.serialCode
        ? normalizeHexSerial(form.serialCode)
        : generateHexSerial(products.map((p) => p.serialCode));

      const payload: ProductInput = {
        ...form,
        serialCode: normalizedSerial,
      };

      if (editingId) {
        const updated = await updateProduct(editingId, payload);
        setProducts((prev) =>
          prev.map((item) => (item.id === editingId ? updated : item))
        );
        setStatusMessage(`Updated ${updated.serialCode} — ${updated.title}`);
        setEditingId(null);
        setForm(createEmptyForm(products.map((p) => p.serialCode)));
      } else {
        const created = await createProduct(
          payload,
          products.map((p) => p.serialCode)
        );
        const nextList = [created, ...products];
        setProducts(nextList);
        setStatusMessage(`Added ${created.serialCode} — ${created.title}`);
        setForm(createEmptyForm(nextList.map((p) => p.serialCode)));
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to save listing."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleStartEdit = (product: Product) => {
    setEditingId(product.id);
    setForm({
      serialCode: product.serialCode,
      title: product.title,
      description: product.description,
      price: product.price,
      gender: product.gender,
      category: product.category,
      sizes: product.sizes,
      imageUrl: product.imageUrl,
      inStock: product.inStock,
    });
    setStatusMessage(null);
    setErrorMessage(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setForm(createEmptyForm(products.map((p) => p.serialCode)));
  };

  const handleToggleStock = async (product: Product) => {
    setErrorMessage(null);
    try {
      const nextStock = !product.inStock;
      await toggleProductStock(product.id, nextStock);
      setProducts((prev) =>
        prev.map((item) =>
          item.id === product.id ? { ...item, inStock: nextStock } : item
        )
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to update stock status."
      );
    }
  };

  const handleRemove = async (product: Product) => {
    setErrorMessage(null);
    try {
      await removeProduct(product.id);
      setProducts((prev) => prev.filter((item) => item.id !== product.id));
      if (editingId === product.id) {
        handleCancelEdit();
      }
      setStatusMessage(`Removed ${product.serialCode}.`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to remove listing."
      );
    }
  };

  const handleSeedStock = async () => {
    setErrorMessage(null);
    setSaving(true);
    try {
      const seeded = await seedSampleStock();
      setProducts(seeded);
      setStatusMessage(`Loaded ${seeded.length} sample stock items.`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not load sample stock."
      );
    } finally {
      setSaving(false);
    }
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter((item) =>
      `${item.serialCode} ${item.title} ${item.category} ${item.gender}`
        .toLowerCase()
        .includes(q)
    );
  }, [products, searchQuery]);

  const requiresSupabaseLogin = isSupabaseConfigured && !adminEmail;

  return (
    <div className="min-h-screen bg-[#F8F7F4]">
      <Header activeRoute="admin" />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-5 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono-code text-[11px] font-medium tracking-widest text-zinc-500 uppercase">
              Inventory Console
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900">
              Sweetie Deth Stock Manager
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono-code flex items-center gap-1.5 border border-zinc-300 bg-white px-3 py-1.5 text-[11px] text-zinc-700">
              <Database className="h-3.5 w-3.5" />
              {isSupabaseConfigured
                ? "Supabase Connected"
                : "Local Demo Mode (Browser Storage)"}
            </span>

            {adminEmail && (
              <button
                type="button"
                onClick={handleSupabaseLogout}
                className="flex items-center gap-1.5 border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:border-zinc-900 hover:text-zinc-900"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out ({adminEmail})
              </button>
            )}
          </div>
        </div>

        {!isSupabaseConfigured && (
          <div className="mt-5 border border-zinc-300 bg-white px-4 py-3 text-xs leading-relaxed text-zinc-700">
            <span className="font-semibold text-zinc-900">
              Local Demo Mode active:
            </span>{" "}
            Changes you make here are saved in your browser so you can test
            immediately. To manage live inventory across devices on Vercel,
            connect your Supabase project in{" "}
            <code className="font-mono-code bg-zinc-100 px-1 py-0.5">
              .env.local
            </code>{" "}
            and run{" "}
            <code className="font-mono-code bg-zinc-100 px-1 py-0.5">
              supabase/schema.sql
            </code>
            .
          </div>
        )}

        {authChecking ? (
          <div className="mt-10 border border-zinc-200 bg-white p-8 text-center text-xs text-zinc-500">
            Checking admin session...
          </div>
        ) : requiresSupabaseLogin ? (
          <div className="mx-auto mt-10 max-w-sm border border-zinc-200 bg-white p-6">
            <h2 className="text-sm font-semibold tracking-wider text-zinc-900 uppercase">
              Admin Sign In
            </h2>
            <p className="mt-1 text-xs text-zinc-500">
              Sign in with your Supabase Auth admin account to update listings.
            </p>

            <form onSubmit={handleSupabaseLogin} className="mt-4 space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-zinc-600 uppercase">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="mt-1 w-full border border-zinc-300 bg-[#F8F7F4] px-3 py-2 text-xs text-zinc-900 focus:border-zinc-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-zinc-600 uppercase">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="mt-1 w-full border border-zinc-300 bg-[#F8F7F4] px-3 py-2 text-xs text-zinc-900 focus:border-zinc-900 focus:outline-none"
                />
              </div>

              {authError && (
                <p className="border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full bg-zinc-900 py-2.5 text-xs font-medium tracking-widest text-white uppercase hover:bg-zinc-800 disabled:opacity-50"
              >
                {authSubmitting ? "Signing in..." : "Sign In"}
              </button>
            </form>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Add / Edit Listing Form */}
            <section className="lg:col-span-5">
              <div className="border border-zinc-200 bg-white p-5">
                <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                  <h2 className="text-xs font-semibold tracking-wider text-zinc-900 uppercase">
                    {editingId ? "Edit Stock Listing" : "Add New Stock Item"}
                  </h2>
                  {editingId && (
                    <button
                      type="button"
                      onClick={handleCancelEdit}
                      className="text-xs text-zinc-500 underline hover:text-zinc-900"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                  {/* Serial Code + Price */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-zinc-600 uppercase">
                        Hex Serial (6-char)
                      </label>
                      <div className="mt-1 flex">
                        <input
                          type="text"
                          value={form.serialCode ?? ""}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              serialCode: e.target.value.toUpperCase(),
                            }))
                          }
                          placeholder="SD-A4F91C"
                          className="font-mono-code w-full border border-zinc-300 bg-[#F8F7F4] px-2.5 py-2 text-xs text-zinc-900 focus:border-zinc-900 focus:outline-none"
                        />
                        <button
                          type="button"
                          title="Generate new hex serial"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              serialCode: generateHexSerial(
                                products.map((p) => p.serialCode)
                              ),
                            }))
                          }
                          className="border border-l-0 border-zinc-300 bg-white px-2.5 text-zinc-600 hover:text-zinc-900"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-zinc-600 uppercase">
                        Price (PHP)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="1"
                        required
                        value={form.price}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            price: Number(e.target.value),
                          }))
                        }
                        className="font-mono-code mt-1 w-full border border-zinc-300 bg-[#F8F7F4] px-2.5 py-2 text-xs text-zinc-900 focus:border-zinc-900 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Title */}
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600 uppercase">
                      Item Title
                    </label>
                    <input
                      type="text"
                      required
                      value={form.title}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, title: e.target.value }))
                      }
                      placeholder="e.g. Heavyweight Boxy Tee — Charcoal"
                      className="mt-1 w-full border border-zinc-300 bg-[#F8F7F4] px-3 py-2 text-xs text-zinc-900 focus:border-zinc-900 focus:outline-none"
                    />
                  </div>

                  {/* Fit & Category */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-zinc-600 uppercase">
                        Fit / Section
                      </label>
                      <select
                        value={form.gender}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            gender: e.target.value as ProductGender,
                          }))
                        }
                        className="mt-1 w-full border border-zinc-300 bg-[#F8F7F4] px-2.5 py-2 text-xs text-zinc-900 focus:border-zinc-900 focus:outline-none"
                      >
                        <option value="men">Men</option>
                        <option value="women">Women</option>
                        <option value="unisex">Unisex</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-zinc-600 uppercase">
                        Category
                      </label>
                      <select
                        value={form.category}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            category: e.target.value as ProductCategory,
                          }))
                        }
                        className="mt-1 w-full border border-zinc-300 bg-[#F8F7F4] px-2.5 py-2 text-xs text-zinc-900 focus:border-zinc-900 focus:outline-none"
                      >
                        {ADMIN_CATEGORIES.map((cat) => (
                          <option key={cat.value} value={cat.value}>
                            {cat.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Sizes */}
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600 uppercase">
                      Available Sizes
                    </label>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {STANDARD_SIZES.map((sz) => {
                        const active = form.sizes.includes(sz);
                        return (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => handleToggleSize(sz)}
                            className={`font-mono-code border px-2.5 py-1 text-[11px] transition-colors ${
                              active
                                ? "border-zinc-900 bg-zinc-900 text-white"
                                : "border-zinc-300 bg-white text-zinc-700 hover:border-zinc-500"
                            }`}
                          >
                            {sz}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Photo Upload + Preview */}
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600 uppercase">
                      Product Photo
                    </label>
                    <div className="mt-1.5 flex items-start gap-3">
                      <div className="h-24 w-18 shrink-0 overflow-hidden border border-zinc-300 bg-[#F2F0EB]">
                        {form.imageUrl && (
                          <img
                            src={form.imageUrl}
                            alt="Preview"
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>

                      <div className="flex-1 space-y-2">
                        <label className="flex cursor-pointer items-center justify-center gap-1.5 border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-800 hover:border-zinc-900">
                          <Upload className="h-3.5 w-3.5" />
                          <span>
                            {uploadingImage ? "Uploading..." : "Upload Photo"}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleImageFile}
                            className="hidden"
                          />
                        </label>
                        <input
                          type="text"
                          value={form.imageUrl}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              imageUrl: e.target.value,
                            }))
                          }
                          placeholder="Or paste image URL / /products/..."
                          className="w-full border border-zinc-300 bg-[#F8F7F4] px-2.5 py-1.5 text-[11px] text-zinc-700 focus:border-zinc-900 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Description */}
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600 uppercase">
                      Description
                    </label>
                    <textarea
                      rows={3}
                      value={form.description}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          description: e.target.value,
                        }))
                      }
                      placeholder="Fabric weight, measurements, fit notes..."
                      className="mt-1 w-full resize-none border border-zinc-300 bg-[#F8F7F4] px-3 py-2 text-xs text-zinc-900 focus:border-zinc-900 focus:outline-none"
                    />
                  </div>

                  {/* In Stock */}
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-800">
                    <input
                      type="checkbox"
                      checked={form.inStock}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          inStock: e.target.checked,
                        }))
                      }
                      className="accent-zinc-900"
                    />
                    <span>In stock (available for buyer quotes)</span>
                  </label>

                  {errorMessage && (
                    <p className="border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                      {errorMessage}
                    </p>
                  )}

                  {statusMessage && (
                    <p className="flex items-center gap-1.5 border border-zinc-300 bg-[#F8F7F4] px-3 py-2 text-xs text-zinc-800">
                      <Check className="h-3.5 w-3.5" />
                      {statusMessage}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={saving || uploadingImage}
                    className="flex w-full items-center justify-center gap-2 bg-zinc-900 py-2.5 text-xs font-medium tracking-widest text-white uppercase hover:bg-zinc-800 disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {saving
                      ? "Saving..."
                      : editingId
                      ? "Update Listing"
                      : "Publish Stock Listing"}
                  </button>
                </form>
              </div>
            </section>

            {/* Inventory List */}
            <section className="lg:col-span-7">
              <div className="border border-zinc-200 bg-white">
                <div className="flex flex-col justify-between gap-3 border-b border-zinc-200 p-4 sm:flex-row sm:items-center">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter inventory by serial or title..."
                      className="w-full border border-zinc-200 bg-[#F8F7F4] py-2 pr-3 pl-8 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleSeedStock}
                    disabled={saving}
                    className="shrink-0 border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:border-zinc-900 hover:text-zinc-900"
                  >
                    Load Sample Stock
                  </button>
                </div>

                {loading ? (
                  <div className="p-8 text-center text-xs text-zinc-500">
                    Loading inventory...
                  </div>
                ) : filteredProducts.length === 0 ? (
                  <div className="p-10 text-center text-xs text-zinc-500">
                    No stock items found. Add one on the left or load sample
                    stock.
                  </div>
                ) : (
                  <div className="divide-y divide-zinc-200">
                    {filteredProducts.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-center gap-3">
                          <div className="h-16 w-12 shrink-0 overflow-hidden border border-zinc-200 bg-[#F2F0EB]">
                            <img
                              src={item.imageUrl}
                              alt={item.title}
                              className="h-full w-full object-cover"
                            />
                          </div>

                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono-code border border-zinc-300 bg-[#F8F7F4] px-1.5 py-0.5 text-[11px] font-semibold text-zinc-900">
                                {item.serialCode}
                              </span>
                              <span className="text-[11px] text-zinc-500 uppercase">
                                {getGenderLabel(item.gender)} &middot;{" "}
                                {getCategoryLabel(item.category)}
                              </span>
                            </div>

                            <p className="mt-1 text-sm font-medium text-zinc-900">
                              {item.title}
                            </p>

                            <p className="font-mono-code mt-0.5 text-[11px] text-zinc-500">
                              {formatPHP(item.price)} &middot; Sizes:{" "}
                              {item.sizes.join(", ")}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-center">
                          <button
                            type="button"
                            onClick={() => handleToggleStock(item)}
                            className={`font-mono-code border px-2.5 py-1 text-[11px] transition-colors ${
                              item.inStock
                                ? "border-zinc-300 bg-white text-zinc-800 hover:border-zinc-900"
                                : "border-zinc-900 bg-zinc-900 text-white"
                            }`}
                          >
                            {item.inStock ? "In Stock" : "Sold Out"}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleStartEdit(item)}
                            aria-label={`Edit ${item.title}`}
                            className="border border-zinc-200 p-1.5 text-zinc-600 hover:border-zinc-900 hover:text-zinc-900"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleRemove(item)}
                            aria-label={`Remove ${item.title}`}
                            className="border border-zinc-200 p-1.5 text-zinc-500 hover:border-red-600 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

