import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sweetie Deth — Local Stock Apparel",
  description:
    "Minimalist local stock clothing catalog. Browse available pieces, pick your sizes, and export an itemized PDF quote.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F8F7F4] text-zinc-900 selection:bg-zinc-900 selection:text-stone-50">
        {children}
      </body>
    </html>
  );
}

