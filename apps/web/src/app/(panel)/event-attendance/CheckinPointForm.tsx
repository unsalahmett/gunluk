"use client";

import { useActionState, useState } from "react";
import type { ActionResult, CheckinPoint } from "@/lib/event-attendance";
import { saveCheckinPoint } from "./actions";
import styles from "./page.module.css";

// 03 · GNL-6.4-T2 · Etkinliğin QR ayarları: konum (enlem, boylam), kabul edilen uzaklık ve okutma süresi.
// Varsayılanlar veritabanındakiyle aynı: 150 m, başlamadan 30 dk önce, bittikten 30 dk sonra.
// "Konumumu kullan": etkinlik yerindeyken tarayıcının konumu alanlara yazılır.

const CONNECTION_ERROR = "QR ayarları kaydedilemedi. Bağlantınızı kontrol edip tekrar deneyin.";

type Props = {
  eventId: number;
  current: CheckinPoint | null;
};

function numberOf(formData: FormData, name: string): number {
  const value = formData.get(name);
  return typeof value === "string" && value.trim() !== "" ? Number(value.replace(",", ".")) : Number.NaN;
}

export default function CheckinPointForm({ eventId, current }: Props) {
  const [latitude, setLatitude] = useState(current ? String(current.latitude) : "");
  const [longitude, setLongitude] = useState(current ? String(current.longitude) : "");
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState<string | null>(null);

  const [state, formAction, pending] = useActionState<ActionResult, FormData>(async (_previous, formData) => {
    try {
      return await saveCheckinPoint(eventId, {
        latitude: numberOf(formData, "latitude"),
        longitude: numberOf(formData, "longitude"),
        radiusM: numberOf(formData, "radius"),
        opensBeforeMin: numberOf(formData, "opens"),
        closesAfterMin: numberOf(formData, "closes"),
      });
    } catch {
      // Sunucuya ulaşılamadı (ör. bağlantı kesik)
      return { status: "error", message: CONNECTION_ERROR };
    }
  }, { status: "idle" });

  function fillMyLocation() {
    if (!("geolocation" in navigator)) {
      setLocateError("Tarayıcınız konum vermiyor. Enlem ve boylamı elle girin.");
      return;
    }
    setLocating(true);
    setLocateError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLatitude(position.coords.latitude.toFixed(6));
        setLongitude(position.coords.longitude.toFixed(6));
        setLocating(false);
      },
      () => {
        setLocateError("Konum alınamadı. Tarayıcıda konum izni verip tekrar deneyin ya da elle girin.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  const errorId = `checkin-point-${eventId}-error`;

  return (
    <form action={formAction} className={styles.form} aria-describedby={state.status === "error" ? errorId : undefined}>
      <div className={styles.fields}>
        <label className={styles.field}>
          <span>Enlem</span>
          <input
            name="latitude"
            inputMode="decimal"
            required
            value={latitude}
            onChange={(event) => setLatitude(event.target.value)}
          />
        </label>
        <label className={styles.field}>
          <span>Boylam</span>
          <input
            name="longitude"
            inputMode="decimal"
            required
            value={longitude}
            onChange={(event) => setLongitude(event.target.value)}
          />
        </label>
        <label className={styles.field}>
          <span>Kabul edilen uzaklık (m)</span>
          <input name="radius" type="number" min={10} max={5000} step={1} required defaultValue={current?.radiusM ?? 150} />
        </label>
        <label className={styles.field}>
          <span>Başlamadan önce (dk)</span>
          <input
            name="opens"
            type="number"
            min={0}
            max={1440}
            step={1}
            required
            defaultValue={current?.opensBeforeMin ?? 30}
          />
        </label>
        <label className={styles.field}>
          <span>Bittikten sonra (dk)</span>
          <input
            name="closes"
            type="number"
            min={0}
            max={1440}
            step={1}
            required
            defaultValue={current?.closesAfterMin ?? 30}
          />
        </label>
      </div>

      <button type="button" onClick={fillMyLocation} disabled={locating} className={styles.secondaryButton}>
        {locating ? "Konum alınıyor…" : "Konumumu kullan"}
      </button>
      {locateError ? <p className={styles.error}>{locateError}</p> : null}

      {state.status === "error" && (
        <p id={errorId} role="alert" className={styles.error}>
          {state.message}
        </p>
      )}
      {state.status === "done" && !pending && (
        <p role="status" className={styles.done}>
          QR ayarları kaydedildi.
        </p>
      )}

      <button type="submit" disabled={pending} className={styles.button}>
        {pending ? "Kaydediliyor…" : current ? "QR ayarlarını güncelle" : "QR oluştur"}
      </button>
    </form>
  );
}
