import type { Metadata } from "next";
import QRCode from "qrcode";
import { Suspense } from "react";
import AccessDenied from "@/components/AccessDenied";
import { formatEventTime } from "@/lib/event-attendance";
import { checkEventAttendanceAccess, fetchCheckinPoint, fetchEvent } from "@/lib/event-attendance-query";
import FullscreenButton from "./FullscreenButton";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Etkinlik QR",
};

// 03 · GNL-6.4-T2 · Etkinlik QR'ının projeksiyonda gösterilecek tam ekran sayfası (?event=<id>).
// Panel çerçevesi (menü) olmadan açılır. QR yenilenirse bu sayfa da yenilenmelidir.
export default function EventQrPage({ searchParams }: PageProps<"/event-qr">) {
  return (
    <Suspense fallback={<p>Yükleniyor…</p>}>
      <EventQrContent searchParams={searchParams} />
    </Suspense>
  );
}

async function EventQrContent({ searchParams }: Pick<PageProps<"/event-qr">, "searchParams">) {
  const access = await checkEventAttendanceAccess();
  if (access.status === "denied" || !access.canManageQr) {
    return <AccessDenied />;
  }

  const params = await searchParams;
  const raw = Array.isArray(params.event) ? params.event[0] : params.event;
  const eventId = Number(raw);
  if (!Number.isInteger(eventId) || eventId <= 0) {
    return <p className={styles.message}>Etkinlik seçilmedi.</p>;
  }

  const [event, point] = await Promise.all([fetchEvent(eventId), fetchCheckinPoint(eventId)]);
  if (!event) {
    return <p className={styles.message}>Etkinlik bulunamadı.</p>;
  }
  if (!point) {
    return <p className={styles.message}>Bu etkinliğin QR&apos;ı yok. Önce panelden oluşturun.</p>;
  }

  const qrSvg = await QRCode.toString(point.token, { type: "svg", margin: 1, errorCorrectionLevel: "M" });

  return (
    <main className={styles.page}>
      <h1 className={styles.title}>{event.title}</h1>
      <p className={styles.time}>{formatEventTime(event.startsAt)}</p>
      <div className={styles.qr} role="img" aria-label="Etkinlik QR kodu" dangerouslySetInnerHTML={{ __html: qrSvg }} />
      <p className={styles.hint}>Divizyon Günlüğü uygulamasından okutun.</p>
      <FullscreenButton />
    </main>
  );
}
