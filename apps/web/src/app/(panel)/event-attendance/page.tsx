import type { Metadata } from "next";
import Link from "next/link";
import QRCode from "qrcode";
import { Suspense } from "react";
import AccessDenied from "@/components/AccessDenied";
import Avatar from "@/components/Avatar";
import GlassSelect from "@/components/GlassSelect";
import {
  EVENT_KIND_LABEL,
  type EventItem,
  formatEventTime,
  type RosterItem,
  STATUS_LABEL,
  STATUS_ORDER,
} from "@/lib/event-attendance";
import {
  checkEventAttendanceAccess,
  fetchCheckinPoint,
  fetchEvent,
  fetchEvents,
  fetchRoster,
} from "@/lib/event-attendance-query";
import CheckinPointForm from "./CheckinPointForm";
import RenewQrButton from "./RenewQrButton";
import RosterActions from "./RosterActions";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Etkinlik katılımı",
};

// 03 · GNL-6.4-T2 · Panelde etkinlik katılımı.
// Etkinlik seçilir (?event=<id>); QR tanımlanır, gösterilir, yenilenir; katılımcılar Online ya da Mazeretli işaretlenir.
// QR'ın içeriği yalnız anahtardır (token); mobil okuttuğunda gunluk.check_in(token, enlem, boylam) çağrılır.
// Online'ın nasıl belirleneceği kararlaştırılmadı (divizyon-veri docs/gunluk/etkinlik-katilimi.md); şimdilik elle.
// Oturum ve adres isteğe bağlı olduğu için Suspense içinde okunur (cacheComponents).
// Yeni arayüz: başlık üst çubukta; etkinlik seçimi tek satır araç çubuğu, etkinlik ve QR yan yana panel,
// katılım durumları sayılı kartlar, katılımcı tablosunda avatar ve durum rozeti.
export default function EventAttendancePage({ searchParams }: PageProps<"/event-attendance">) {
  return (
    <Suspense fallback={<p>Yükleniyor…</p>}>
      <EventAttendanceContent searchParams={searchParams} />
    </Suspense>
  );
}

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function eventLabel(event: EventItem): string {
  return `${formatEventTime(event.startsAt)} · ${event.title}`;
}

async function EventAttendanceContent({ searchParams }: Pick<PageProps<"/event-attendance">, "searchParams">) {
  const access = await checkEventAttendanceAccess();
  if (access.status === "denied") {
    return <AccessDenied />;
  }

  const params = await searchParams;
  const eventParam = Number(firstValue(params.event));
  const requestedId = Number.isInteger(eventParam) && eventParam > 0 ? eventParam : null;

  const events = await fetchEvents();
  // Adreste etkinlik yoksa listedeki ilk etkinlik (en yakın tarihli olan değil, en yenisi) seçilir.
  const eventId = requestedId ?? events[0]?.id ?? null;
  const event = eventId === null ? null : (events.find((e) => e.id === eventId) ?? (await fetchEvent(eventId)));
  // Adresle seçilen etkinlik iki haftalık aralığın dışındaysa da seçim listesinde görünsün.
  const options = event && !events.some((e) => e.id === event.id) ? [event, ...events] : events;

  return (
    <main className={styles.page}>
      {options.length === 0 ? (
        <p className={styles.empty}>Son iki hafta ve önümüzdeki iki hafta içinde etkinlik yok.</p>
      ) : (
        <form method="get" className={styles.picker}>
          <div className={styles.pickerField}>
            <span className={styles.label}>Etkinlik</span>
            <GlassSelect
              label="Etkinlik"
              name="event"
              defaultValue={event ? String(event.id) : undefined}
              options={options.map((e) => ({ value: String(e.id), label: eventLabel(e) }))}
            />
          </div>
          <button type="submit" className={styles.button}>
            Göster
          </button>
        </form>
      )}

      {eventId !== null && !event ? <p className={styles.empty}>Etkinlik bulunamadı.</p> : null}

      {event ? (
        <EventDetail event={event} canManageQr={access.canManageQr} canSeeRoster={access.canSeeRoster} />
      ) : null}
    </main>
  );
}

async function EventDetail({
  event,
  canManageQr,
  canSeeRoster,
}: {
  event: EventItem;
  canManageQr: boolean;
  canSeeRoster: boolean;
}) {
  const [point, roster] = await Promise.all([
    canManageQr ? fetchCheckinPoint(event.id) : null,
    canSeeRoster ? fetchRoster(event.id) : null,
  ]);
  const qrSvg = point ? await QRCode.toString(point.token, { type: "svg", margin: 1, errorCorrectionLevel: "M" }) : null;

  return (
    <>
      <div className={styles.top} data-single={!canManageQr || undefined}>
        <section className={styles.card} aria-labelledby="event-heading">
          <span className={styles.kind}>{EVENT_KIND_LABEL[event.kind] ?? event.kind}</span>
          <h2 id="event-heading" className={styles.eventTitle}>
            {event.title}
          </h2>
          <p className={styles.meta}>
            {formatEventTime(event.startsAt)}
            {event.endsAt ? ` – ${formatEventTime(event.endsAt)}` : ""}
          </p>
        </section>

        {canManageQr ? (
          <section className={styles.card} aria-labelledby="qr-heading">
            <h2 id="qr-heading" className={styles.cardTitle}>
              QR
            </h2>
            {point && qrSvg ? (
              <div className={styles.qrArea}>
                {/* SVG sunucuda qrcode kütüphanesiyle üretilir; içeriği yalnız rastgele anahtardır. */}
                <div className={styles.qr} role="img" aria-label="Etkinlik QR kodu" dangerouslySetInnerHTML={{ __html: qrSvg }} />
                <div className={styles.qrInfo}>
                  <p className={styles.hint}>
                    Okutma, etkinlik başlamadan {point.opensBeforeMin} dk önce açılır, bittikten {point.closesAfterMin} dk
                    sonra kapanır. Okutan kişi etkinlik yerine en fazla {point.radiusM} m uzakta olmalı.
                  </p>
                  <Link href={`/event-qr?event=${event.id}`} target="_blank" className={styles.button}>
                    Tam ekran aç
                  </Link>
                  <RenewQrButton eventId={event.id} />
                </div>
              </div>
            ) : (
              <p className={styles.hint}>Bu etkinliğin QR&apos;ı yok. Konumu girip QR oluşturun.</p>
            )}
            <CheckinPointForm key={point?.token ?? "new"} eventId={event.id} current={point} />
          </section>
        ) : null}
      </div>

      {roster ? <Roster eventId={event.id} roster={roster} /> : null}
    </>
  );
}

function Roster({ eventId, roster }: { eventId: number; roster: RosterItem[] }) {
  const counts = STATUS_ORDER.map((status) => ({
    status,
    count: roster.filter((r) => r.status === status).length,
  }));

  return (
    <>
      <ul className={styles.counts} aria-label="Katılım durumları">
        {counts.map(({ status, count }) => (
          <li key={status} className={styles.countCard} data-status={status}>
            <span className={styles.countLabel}>{STATUS_LABEL[status]}</span>
            <strong>{count}</strong>
            <span className={styles.countMeter} aria-hidden="true">
              <i style={{ width: `${roster.length === 0 ? 0 : (count / roster.length) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>

      <section className={`${styles.card} ${styles.rosterCard}`} aria-labelledby="roster-heading">
        <header className={styles.rosterHead}>
          <h2 id="roster-heading" className={styles.cardTitle}>
            Katılımcılar
          </h2>
          <span className={styles.badge}>{roster.length}</span>
        </header>
        {roster.length === 0 ? (
          <p className={styles.empty}>Etkinlik gününde ekiplerde aktif katılımcı yok.</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Katılımcı</th>
                  <th scope="col">Ekip</th>
                  <th scope="col">Durum</th>
                  <th scope="col">Ayrıntı</th>
                  <th scope="col">İşlem</th>
                </tr>
              </thead>
              <tbody>
                {roster.map((row) => (
                  <tr key={row.userId}>
                    <td>
                      <span className={styles.person}>
                        <Avatar name={row.name} />
                        <span className={styles.personName}>{row.name}</span>
                      </span>
                    </td>
                    <td className={styles.squad}>{row.squadName}</td>
                    <td>
                      <span className={styles.status} data-status={row.status}>
                        {STATUS_LABEL[row.status]}
                      </span>
                    </td>
                    <td className={styles.detail}>
                      {row.source === "qr" && row.checkedInAt ? `QR · ${formatEventTime(row.checkedInAt)}` : null}
                      {row.source === "manual" ? `Elle${row.markedByName ? ` · ${row.markedByName}` : ""}` : null}
                    </td>
                    <td>
                      <RosterActions eventId={eventId} userId={row.userId} name={row.name} status={row.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
