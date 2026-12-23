"use client";

import { useSearchParams } from "next/navigation";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { SAMPLE_ROLES, SAMPLE_SQUADS, type Signup, type SignupStatus } from "@/lib/signup-sample";
import Avatar from "./Avatar";
import GlassSelect from "./GlassSelect";
import days from "./RequestsTable.module.css";
import styles from "./SignupApprovals.module.css";
import menu from "./StatusCards.module.css";
import Button from "./ui/Button";
import TableSearch from "./ui/Search";

type Filter = SignupStatus | "all";
type Decision = { kind: "approve" | "reject"; signup: Signup };

const STATUSES: { value: SignupStatus; label: string }[] = [
  { value: "pending", label: "Bekleyen" },
  { value: "approved", label: "Onaylanan" },
  { value: "rejected", label: "Reddedilen" },
];
const FILTERS: { value: Filter; label: string }[] = [...STATUSES, { value: "all", label: "Tümü" }];
const TOAST_MS = 8000;

const dayFormat = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", weekday: "long", timeZone: "UTC" });
const formatDay = (day: string) => dayFormat.format(new Date(`${day}T00:00:00Z`));
const fold = (text: string) => text.toLocaleLowerCase("tr-TR");

// Üyelik onayı (vitrin): durum menüsü, arama, onay ve ret pencereleri. Kararlar yalnız bu bileşenin içinde durur;
// sayfa yenilenince liste başa döner.
export default function SignupApprovals({ initial }: { initial: Signup[] }) {
  const query = (useSearchParams().get("q") ?? "").trim();
  const [signups, setSignups] = useState(initial);
  const [filter, setFilter] = useState<Filter>("pending");
  const [decision, setDecision] = useState<Decision | null>(null);
  const [toast, setToast] = useState<{ message: string; before: Signup } | null>(null);
  const results = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!toast) return;
    // Karar verilen satır ve pencere kapanır; odak kaybolmasın diye listeye taşınır.
    results.current?.focus({ preventScroll: true });
    const timer = window.setTimeout(() => setToast(null), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const count = (status: SignupStatus) => signups.filter((s) => s.status === status).length;
  // Bekleyenlerde en eski başvuru üstte (sırası gelen), diğerlerinde en yeni üstte.
  const order = filter === "pending" ? 1 : -1;
  const visible = signups
    .filter((s) => (filter === "all" || s.status === filter) && fold(`${s.name} ${s.email}`).includes(fold(query)))
    .sort((a, b) => order * `${a.day} ${a.time}`.localeCompare(`${b.day} ${b.time}`));
  const groups = [...new Set(visible.map((s) => s.day))];

  function replace(next: Signup) {
    setSignups((list) => list.map((s) => (s.id === next.id ? next : s)));
  }

  function decide(before: Signup, change: Partial<Signup>, message: string) {
    replace({ ...before, ...change });
    setDecision(null);
    setToast({ message, before });
  }

  return (
    <main className={styles.page}>
      <p className={styles.notice}>
        <em>Örnek</em> Bu sayfa henüz veritabanına bağlı değil. Kişiler kurgudur, kararlar kaydedilmez.
      </p>

      <div className={styles.layout}>
        <aside className={`${menu.menu} ${styles.menu}`} aria-label="Durumlar">
          <div className={menu.summary}>
            <span className={menu.kicker}>Onay bekleyen</span>
            <p className={menu.total}>
              <strong>{count("pending")}</strong>
              <span>kişi</span>
            </p>
            <span className={menu.ratio} aria-hidden="true">
              {STATUSES.filter(({ value }) => count(value) > 0).map(({ value }, k) => (
                <i key={value} data-status={value} style={{ "--w": count(value), "--k": k } as CSSProperties} />
              ))}
            </span>
          </div>
          <ul className={menu.list}>
            {FILTERS.map(({ value, label }, k) => (
              <li key={value} style={{ "--k": k } as CSSProperties}>
                <button
                  type="button"
                  className={menu.item}
                  data-status={value}
                  aria-current={filter === value ? "true" : undefined}
                  onClick={() => setFilter(value)}
                >
                  <span className={menu.label}>{label}</span>
                  <span className={menu.count}>{value === "all" ? signups.length : count(value)}</span>
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <section className={styles.results} aria-label="Başvurular" ref={results} tabIndex={-1}>
          <TableSearch placeholder="Ad ya da e-posta ara" label="Başvurularda ara: ad ya da e-posta" resultText={`${visible.length} sonuç`} />
          {visible.length === 0 ? <Empty filter={filter} searching={query !== ""} /> : null}
          {groups.map((day) => {
            const rows = visible.filter((s) => s.day === day);
            return (
              <section key={day} className={days.group} aria-label={formatDay(day)}>
                <h2 className={days.dayHead}>
                  <span className={days.dayName}>{formatDay(day)}</span>
                  <span className={days.dayCount}>{rows.length} başvuru</span>
                </h2>
                <ul className={days.list}>
                  {rows.map((signup) => (
                    <Row
                      key={signup.id}
                      signup={signup}
                      showStatus={filter === "all"}
                      onApprove={() => setDecision({ kind: "approve", signup })}
                      onReject={() => setDecision({ kind: "reject", signup })}
                      onReopen={() => decide(signup, { status: "pending", reason: undefined }, `${signup.name} yeniden bekleyenlere alındı.`)}
                    />
                  ))}
                </ul>
              </section>
            );
          })}
        </section>
      </div>

      {decision?.kind === "approve" ? (
        <ApproveDialog
          signup={decision.signup}
          onClose={() => setDecision(null)}
          onApprove={(squad, role) => decide(decision.signup, { status: "approved", squad, role }, `${decision.signup.name} onaylandı.`)}
        />
      ) : null}
      {decision?.kind === "reject" ? (
        <RejectDialog
          signup={decision.signup}
          onClose={() => setDecision(null)}
          onReject={(reason) => decide(decision.signup, { status: "rejected", reason: reason || undefined }, `${decision.signup.name} reddedildi.`)}
        />
      ) : null}

      <div role="status">
        {toast ? (
          <div className={styles.toast}>
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => {
                replace(toast.before);
                setToast(null);
              }}
            >
              Geri al
            </button>
          </div>
        ) : null}
      </div>
    </main>
  );
}

function Empty({ filter, searching }: { filter: Filter; searching: boolean }) {
  const [title, text] = searching
    ? ["Eşleşen başvuru yok", "Başka bir ad ya da e-posta deneyin."]
    : filter === "pending"
      ? ["Onay bekleyen kayıt yok", "Yeni başvurular burada görünür."]
      : ["Burada başvuru yok", "Karar verdiğiniz başvurular burada görünür."];
  return (
    <div className={styles.empty}>
      <strong>{title}</strong>
      <p>{text}</p>
    </div>
  );
}

type RowProps = { signup: Signup; showStatus: boolean; onApprove: () => void; onReject: () => void; onReopen: () => void };

function Row({ signup, showStatus, onApprove, onReject, onReopen }: RowProps) {
  const { name, email, time, squad, role, status, listed, reason } = signup;
  return (
    <li className={styles.row}>
      <Avatar name={name} size={40} />
      <div className={styles.person}>
        <p className={styles.name}>
          {name}
          {status === "pending" && !listed ? <span className={styles.tag}>Program listesinde yok</span> : null}
          {showStatus && status !== "pending" ? (
            <span className={styles.tag} data-status={status}>
              {status === "approved" ? "Onaylandı" : "Reddedildi"}
            </span>
          ) : null}
        </p>
        <p className={styles.email}>
          {email} · {time}
        </p>
        {status === "rejected" && reason ? <p className={styles.reason}>Neden: {reason}</p> : null}
      </div>
      <p className={styles.squad}>
        {squad || "Squad seçilmedi"} <small>{role}</small>
      </p>
      <div className={styles.actions}>
        {status === "pending" ? (
          <>
            <Button onClick={onReject} aria-label={`Reddet: ${name}`}>
              Reddet
            </Button>
            <Button variant="primary" onClick={onApprove} aria-label={`Onayla: ${name}`}>
              Onayla
            </Button>
          </>
        ) : (
          <Button onClick={onReopen} aria-label={`${status === "approved" ? "Onayı geri al" : "Yeniden değerlendir"}: ${name}`}>
            {status === "approved" ? "Onayı geri al" : "Yeniden değerlendir"}
          </Button>
        )}
      </div>
    </li>
  );
}

/** Tarayıcının <dialog> öğesi: odak kapanı, Esc ve arka plan hazır gelir. */
function useModal() {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return ref;
}

function ApproveDialog({ signup, onClose, onApprove }: { signup: Signup; onClose: () => void; onApprove: (squad: string, role: string) => void }) {
  const ref = useModal();
  const [squad, setSquad] = useState(signup.squad);
  const [role, setRole] = useState(signup.role);
  const [missing, setMissing] = useState(false);
  return (
    <dialog ref={ref} className={styles.dialog} aria-labelledby="signup-approve-title" onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (squad) onApprove(squad, role);
          else setMissing(true);
        }}
      >
        <h2 id="signup-approve-title">Üyeliği onayla</h2>
        <p className={styles.lead}>
          {signup.name} · {signup.email}
        </p>
        {signup.listed ? null : (
          <p className={styles.warning}>Bu e-posta program listesinde yok. Onaylamadan önce kişinin programda olduğunu doğrulayın.</p>
        )}
        <div className={styles.fields}>
          <div>
            <span className={styles.fieldLabel}>Squad</span>
            <GlassSelect
              label="Squad"
              value={squad}
              onChange={(value) => {
                setSquad(value);
                setMissing(false);
              }}
              options={[{ value: "", label: "Squad seçin" }, ...SAMPLE_SQUADS.map((value) => ({ value, label: value }))]}
            />
          </div>
          <div>
            <span className={styles.fieldLabel}>Rol</span>
            <GlassSelect label="Rol" value={role} onChange={setRole} options={SAMPLE_ROLES.map((value) => ({ value, label: value }))} />
          </div>
        </div>
        <p className={styles.error} role="alert">
          {missing ? "Onaylamak için squad seçin." : null}
        </p>
        <p className={styles.lead}>Onaylanan kişi bu e-postaya gelen giriş koduyla mobil uygulamaya girer.</p>
        <div className={styles.dialogActions}>
          <Button type="button" onClick={onClose}>
            Vazgeç
          </Button>
          <Button type="submit" variant="primary">
            Onayla
          </Button>
        </div>
      </form>
    </dialog>
  );
}

function RejectDialog({ signup, onClose, onReject }: { signup: Signup; onClose: () => void; onReject: (reason: string) => void }) {
  const ref = useModal();
  const [reason, setReason] = useState("");
  return (
    <dialog ref={ref} className={styles.dialog} aria-labelledby="signup-reject-title" onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onReject(reason.trim());
        }}
      >
        <h2 id="signup-reject-title">Kayıt reddedilsin mi?</h2>
        <p className={styles.lead}>
          {signup.name} · {signup.email}
        </p>
        <label className={styles.reasonField}>
          <span className={styles.fieldLabel}>Neden (isteğe bağlı)</span>
          <textarea value={reason} onChange={(event) => setReason(event.target.value)} rows={3} maxLength={200} />
        </label>
        <p className={styles.lead}>Bu kişi giriş yapamayacak. Nedeni yalnız program ekibi görür.</p>
        <div className={styles.dialogActions}>
          <Button type="button" onClick={onClose}>
            Vazgeç
          </Button>
          <Button type="submit" variant="danger">
            Reddet
          </Button>
        </div>
      </form>
    </dialog>
  );
}
