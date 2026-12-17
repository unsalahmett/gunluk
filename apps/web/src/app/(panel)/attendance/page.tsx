import type { Metadata } from "next";
import { Suspense } from "react";
import AccessDenied from "@/components/AccessDenied";
import AttendanceFilters from "@/components/AttendanceFilters";
import AttendanceLegend from "@/components/AttendanceLegend";
import AttendanceTable from "@/components/AttendanceTable";
import EntryDetailPanel from "@/components/EntryDetailPanel";
import ParticipantHistory from "@/components/ParticipantHistory";
import { buildAttendanceGrid, isIsoDate } from "@/lib/attendance-grid";
import { type DateRange, fetchAttendance, fetchDefaultRange, fetchSquads } from "@/lib/attendance-query";
import { fetchEntryDetail } from "@/lib/entry-detail-query";
import { canModerateEntries } from "@/lib/entry-moderation";
import { checkRecordsAccess } from "@/lib/panel-access";
import { isUserId } from "@/lib/participant-history";
import { fetchParticipantHistory } from "@/lib/participant-history-query";
import { participantName } from "@/lib/record-format";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Katılım",
};

const ATTENDANCE_PATH = "/attendance";

// 19 · GNL-3.4-T2 · Katılım tablosu.
// 20 · GNL-3.4-T3 · Katılımcı adına tıklanınca (?participant=<kullanıcı id>) yanında kayıt geçmişi paneli.
// 24 · GNL-3.3-T4 · Mentor yalnız kendi ekibini görür ve seçer.
// Oturum ve filtreler isteğe bağlı olduğu için Suspense içinde okunur (cacheComponents).
export default function AttendancePage({ searchParams }: PageProps<"/attendance">) {
  return (
    <Suspense fallback={<p>Yükleniyor…</p>}>
      <AttendanceContent searchParams={searchParams} />
    </Suspense>
  );
}

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

async function AttendanceContent({ searchParams }: Pick<PageProps<"/attendance">, "searchParams">) {
  // Ekranı program ekibi (panel_records izni, scope "all") ve mentor (scope "squads") görür; Direktörlük kişi
  // bazlı veri görmez (PO, 7 Aralık).
  // Mentor (GNL-3.3-T4, AC4): seçicide yalnız kendi ekipleri; asıl sınır veritabanında (squad_attendance mentora
  // yalnız kendi ekiplerini döndürür, başka ekip istenirse 42501; divizyon-veri #126).
  const access = await checkRecordsAccess();
  if (access.status === "denied") {
    return <AccessDenied />;
  }
  const mentorSquads = access.scope.kind === "squads" ? access.scope.squads : null;

  const params = await searchParams;
  const squadParam = Number(firstValue(params.squad));
  const requestedSquadId = Number.isInteger(squadParam) && squadParam > 0 ? squadParam : null;
  // Mentor adrese başka ekip yazarsa hata sayfası yerine kendi ekibi açılır: tek ekibi varsa o, birden çoksa
  // hepsi (veritabanı "tüm ekipler"i mentorun ekipleriyle sınırlar).
  const squadId =
    mentorSquads === null || mentorSquads.some((s) => s.id === requestedSquadId)
      ? requestedSquadId
      : mentorSquads.length === 1
        ? mentorSquads[0].id
        : null;
  const fromParam = firstValue(params.from);
  const toParam = firstValue(params.to);
  const participantParam = firstValue(params.participant);
  const participantId = isUserId(participantParam) ? participantParam : null;
  // Seçili kayıt (?entry=<kayıt id>): kayıt detay paneli (06 · GNL-3.1-T4) açılır; kapatınca katılımcı paneli kalır.
  const entryParam = firstValue(params.entry);
  const entryId = participantId && isUserId(entryParam) ? entryParam : null;

  // Adreste tarih yoksa açık sprint (AC1); biri verildiyse yalnız o kullanılır.
  const range: DateRange =
    isIsoDate(fromParam) || isIsoDate(toParam)
      ? { from: isIsoDate(fromParam) ? fromParam : null, to: isIsoDate(toParam) ? toParam : null }
      : await fetchDefaultRange();

  const [squads, rows, loadedHistory, loadedEntry, canModerate] = await Promise.all([
    mentorSquads ?? fetchSquads(),
    fetchAttendance(squadId, range),
    participantId ? fetchParticipantHistory(participantId, range) : null,
    entryId ? fetchEntryDetail(entryId) : null,
    entryId ? canModerateEntries() : false,
  ]);
  const grid = buildAttendanceGrid(rows);
  // Mentor yalnız tablosundaki (kendi ekibindeki) katılımcının geçmişini açar. Kayıtlar programda herkese açık
  // olduğu için (6 Aralık) bu bir veri sınırı değil, ekranın tutarlılığı içindir.
  const history =
    mentorSquads !== null && !grid.rows.some((r) => r.userId === participantId) ? null : loadedHistory;
  // Kayıt detay paneli yalnız katılımcı geçmişi açıkken açılır (mentorun açamadığı geçmişin kaydı da açılmaz).
  const shownEntryId = history ? entryId : null;
  const entry = shownEntryId ? loadedEntry : null;

  // Paneli açan ve kapatan bağlantılar adresteki filtreleri olduğu gibi korur; tarih yoksa varsayılan
  // aralık (açık sprint) geçerli kalır.
  const attendanceHref = (participant: string | null, entry: string | null = null) => {
    const query = new URLSearchParams();
    if (squadId !== null) query.set("squad", String(squadId));
    if (isIsoDate(fromParam)) query.set("from", fromParam);
    if (isIsoDate(toParam)) query.set("to", toParam);
    if (participant) query.set("participant", participant);
    if (participant && entry) query.set("entry", entry);
    const text = query.toString();
    return text ? `${ATTENDANCE_PATH}?${text}` : ATTENDANCE_PATH;
  };

  // Ad tablodaki satırdan; katılımcı seçili ekipte değilse kayıttan; ikisi de yoksa genel ad.
  const participantLabel =
    grid.rows.find((r) => r.userId === participantId)?.name ??
    (history?.entries[0] ? participantName(history.entries[0]) : "Katılımcı");

  return (
    <main className={styles.page}>
      <div className="page-head">
        <h1>Katılım</h1>
        <p>Katılımcı × program günü · varsayılan: tüm ekipler, açık sprint</p>
      </div>
      <AttendanceFilters
        participantId={participantId}
        path={ATTENDANCE_PATH}
        squads={squads}
        allSquadsOption={mentorSquads === null || mentorSquads.length > 1}
        values={{ squadId, from: range.from ?? "", to: range.to ?? "" }}
      />
      <div className={history ? styles.withPanel : undefined}>
        <div className={styles.tableArea}>
          {grid.rows.length === 0 ? (
            // AC7
            <p>Seçilen aralıkta gösterilecek kayıt yok.</p>
          ) : (
            <section className="glass table-card">
              <AttendanceTable
                grid={grid}
                selectedUserId={participantId}
                participantHref={(userId) => attendanceHref(userId)}
              />
              <AttendanceLegend />
            </section>
          )}
        </div>
        {history ? (
          <ParticipantHistory
            name={participantLabel}
            range={range}
            history={history}
            closeHref={attendanceHref(null)}
            selectedEntryId={shownEntryId}
            entryHref={(id) => attendanceHref(participantId, id)}
          />
        ) : null}
      </div>
      {shownEntryId ? <EntryDetailPanel entry={entry} closeHref={attendanceHref(participantId)} canModerate={canModerate} /> : null}
    </main>
  );
}
