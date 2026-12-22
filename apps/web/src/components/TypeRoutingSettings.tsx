"use client";

import { setTypeDefaultGroup } from "@/app/(panel)/request-settings/actions";
import type { SettingsGroup, SettingsRequestType } from "@/lib/request-settings-query";
import GlassSelect from "./GlassSelect";
import styles from "./TypeRoutingSettings.module.css";
import { useSettingsAction } from "./use-settings-action";

// GNL-8.1-T2 · "Varsayılan gruplar" paneli: talep türü başına bir satırda grup seçimi.
// Yeni arayüz: başlıkta tür sayısı ve yönlendirilmemiş tür uyarısı; her tür tek satır (ad · → varsayılan grup).
// Grup yoksa ya da kapalıysa satır kırmızı kenarlı ve yazıyla uyarılır (renk tek başına yeterli değil).

const WARNING_TEXT = {
  "no-group": "Varsayılan grup yok",
  "group-closed": "Varsayılan grup kapalı",
} as const;

const NO_GROUP_VALUE = "";

type FoundType = Extract<SettingsRequestType, { status: "found" }>;

type Props = { requestTypes: SettingsRequestType[]; groups: Pick<SettingsGroup, "id" | "name" | "isActive">[] };

export default function TypeRoutingSettings({ requestTypes, groups }: Props) {
  const warnings = requestTypes.filter((t) => t.status === "missing" || t.warning !== "none").length;

  return (
    <section className={styles.panel} aria-labelledby="default-groups-heading">
      <header className={styles.head}>
        <div className={styles.title}>
          <h2 id="default-groups-heading">Varsayılan gruplar</h2>
          <span className={styles.count}>{requestTypes.length}</span>
          {warnings > 0 && <span className={styles.headWarn}>{warnings} tür yönlendirilmemiş</span>}
        </div>
        <p className={styles.hint}>Yeni talep, türünün varsayılan grubuna düşer.</p>
      </header>

      <div className={styles.columns} aria-hidden="true">
        <span>Talep türü</span>
        <span>Varsayılan grup</span>
      </div>

      <ul className={styles.list}>
        {requestTypes.map((type) => (
          <li
            key={type.code}
            className={styles.item}
            data-warn={type.status === "missing" || type.warning !== "none" || undefined}
          >
            {type.status === "found" ? (
              <RoutingSelect type={type} groups={groups} />
            ) : (
              <p className={styles.missing}>{type.name} türü henüz tanımlı değil.</p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function RoutingSelect({ type, groups }: { type: FoundType; groups: Props["groups"] }) {
  const { pending, error, run } = useSettingsAction();

  return (
    <div className={styles.row}>
      <span className={styles.name}>{type.name}</span>
      <div className={styles.routing} data-pending={pending || undefined}>
        <span className={styles.arrow} aria-hidden="true">
          →
        </span>
        <div className={styles.select} data-warn={type.warning !== "none" || undefined}>
          <GlassSelect
            bare
            label={`Varsayılan grup (${type.name})`}
            value={type.groupId ?? NO_GROUP_VALUE}
            options={[
              { value: NO_GROUP_VALUE, label: "Varsayılan grup yok" },
              ...groups
                // Kapalı gruplar seçilemez; yalnız türün mevcut grubu kapalıysa görünür kalır.
                .filter((g) => g.isActive || g.id === type.groupId)
                .map((g) => ({ value: g.id, label: g.isActive ? g.name : `${g.name} (kapalı)` })),
            ]}
            onChange={(v) => {
              if (pending) return;
              run(() => setTypeDefaultGroup(type.id, v === NO_GROUP_VALUE ? null : v));
            }}
          />
        </div>
        {pending && <span className={styles.srOnly}>Kaydediliyor…</span>}
      </div>
      {/* Uyarı kutunun içinde yazıyla görünür ("Varsayılan grup yok" / "… (kapalı)"); ekran okuyucuya ayrıca söylenir. */}
      {type.warning !== "none" && <strong className={styles.srOnly}>Uyarı: {WARNING_TEXT[type.warning]}</strong>}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}
