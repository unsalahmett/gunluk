import type { Metadata } from "next";
import { Suspense } from "react";
import AccessDenied from "@/components/AccessDenied";
import StudioBookingReview from "@/components/StudioBookingReview";
import { checkStudioReviewAccess } from "@/lib/panel-access";
import { fetchPendingStudioBookings, formatRequestedAt, formatSlot } from "@/lib/studio-bookings-query";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Stüdyo onayı",
};

// R · R-25 · Program ekibinin Stüdyo (Sprint Odası) rezervasyon isteklerini onayladığı ya da reddettiği sayfa.
// Yalnız Program ekibi (gunluk / studio_bookings / update); asıl koruma veritabanı işlevlerindedir.
// Oturum isteğe bağlı okunduğu için Suspense içinde çalışır (cacheComponents).
export default function StudioPage() {
  return (
    <Suspense fallback={<p>Yükleniyor…</p>}>
      <StudioContent />
    </Suspense>
  );
}

async function StudioContent() {
  const access = await checkStudioReviewAccess();
  if (access.status === "denied") {
    return <AccessDenied />;
  }

  const bookings = await fetchPendingStudioBookings();

  return (
    <main className={styles.page}>
      <div className="page-head">
        <h1>Stüdyo onayı</h1>
        <p>Bekleyen rezervasyon istekleri, en eskisi üstte. Onaylanan saat Stüdyo planında dolu görünür.</p>
      </div>
      {bookings.length === 0 ? (
        <p className={styles.empty}>Bekleyen istek yok.</p>
      ) : (
        <ul className={styles.list} aria-label="Bekleyen rezervasyon istekleri">
          {bookings.map((booking) => (
            <li key={booking.booking_id} className={styles.item}>
              <div className={styles.info}>
                <p className={styles.person}>{booking.person_name}</p>
                <p className={styles.slot}>
                  {booking.room_name} · {formatSlot(booking.starts_at, booking.ends_at)}
                </p>
                <p className={styles.purpose}>{booking.purpose}</p>
                <p className={styles.requested}>İstek: {formatRequestedAt(booking.requested_at)}</p>
              </div>
              <StudioBookingReview bookingId={booking.booking_id} />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
