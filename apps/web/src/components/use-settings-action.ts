"use client";

import { useState, useTransition } from "react";
import type { SettingsResult } from "@/app/(panel)/request-settings/actions";

// GNL-8.1-T2 · Talep ayarları denetimlerinin ortak davranışı: bekleme durumu ve işlemin hata mesajı.
const CONNECTION_ERROR = "Kaydedilemedi. Bağlantınızı kontrol edip tekrar deneyin.";

export function useSettingsAction() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(action: () => Promise<SettingsResult>, onDone?: () => void) {
    startTransition(async () => {
      try {
        const result = await action();
        if (result.status === "error") {
          setError(result.message);
        } else {
          setError(null);
          onDone?.();
        }
      } catch {
        // Sunucuya ulaşılamadı (ör. bağlantı kesik)
        setError(CONNECTION_ERROR);
      }
    });
  }

  return { pending, error, run };
}
