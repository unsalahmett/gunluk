import type { NextConfig } from "next";

// Supabase adresi ve anahtarları koda yazılmaz; Vercel ortam değişkenlerinden gelir (NEXT_PUBLIC_ olanlar build sırasında gömülür).

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // packages/shared derlenmemiş TypeScript olarak gelir; Next onu kendisi derlesin.
  transpilePackages: ["@gunluk/shared"],
};

export default nextConfig;
