import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { getSupabaseEnv } from "./env";

// Sunucu bileşenleri, Server Function'lar ve Route Handler'lar için Supabase istemcisi.
// Her istekte yeni istemci oluşturulur; istekler arasında paylaşılmaz.
export async function createClient() {
  const cookieStore = await cookies();
  // Oturum çerezi varken supabase-js oturumun süresini Date.now() ile kontrol ediyor. cacheComponents'ta bu,
  // çerezler hazır olsa da prerender sırasında hata veriyor (GNL-3.2-T1 QA raporu). connection() sonrası kod
  // yalnız gerçek istekte çalışır.
  await connection();
  const { url, publishableKey } = getSupabaseEnv();

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Sunucu bileşeninde çerez yazılamaz; bu beklenen bir durum.
          // Yenilenen oturumu proxy (src/proxy.ts) çereze yazar.
        }
      },
    },
  });
}
