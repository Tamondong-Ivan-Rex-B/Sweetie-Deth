# Sweetie Deth — Local Stock Apparel & PDF Quote Storefront

A minimalist local stock catalog and quote-sheet generator built with **Next.js (App Router)**, **Tailwind CSS**, **jsPDF**, and **Supabase** (with a built-in local browser demo mode when Supabase isn't connected yet).

## Features

- **Storefront (`/`)**:
  - Filter by **Fit / Section** (`All`, `Men`, `Women`, `Unisex`)
  - Filter by **Category** (`T-Shirt`, `Dress`, `Polo`, `Polo Shirt`, `Underwear`, `Hoodie & Sweater`, `Tank Top`, `Shorts & Bottoms`, `Outerwear`)
  - Search by garment name, description, or **6-character hexadecimal serial number** (e.g. `SD-104A9F`)
  - Pick sizes & quantities and export an itemized **PDF Quote Sheet** containing product thumbnails, hex serial codes, descriptions, prices in PHP, and optional buyer contact details
- **Admin Console (`/admin`)**:
  - Add, edit, mark sold out, or remove local stock listings
  - Auto-generate unique 6-character hex serial codes (`SD-XXXXXX`)
  - Upload garment photos directly to Supabase Storage (or local compressed data URLs in demo mode)

## Going Live: GitHub + Supabase + Vercel

1. **Create a free Supabase project** at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in Supabase and run [`supabase/schema.sql`](./supabase/schema.sql) to create the `products` table, Row Level Security policies, and `product-images` storage bucket.
3. In Supabase **Authentication -> Users**, create your admin login (email & password).
4. Push this repository to **GitHub**, then import it in **Vercel**.
5. In Vercel **Project Settings -> Environment Variables**, add:
   - `NEXT_PUBLIC_SUPABASE_URL` = `YOUR_SUPABASE_PROJECT_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = `YOUR_SUPABASE_ANON_KEY`
6. Redeploy on Vercel. Visit `/admin` to sign in and manage your live stock!

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000` for the storefront and `http://localhost:3000/admin` for the inventory console.

