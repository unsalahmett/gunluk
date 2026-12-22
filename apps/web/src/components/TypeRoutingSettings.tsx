"use client";

import { setTypeDefaultGroup } from "@/app/(panel)/request-settings/actions";
import type { SettingsGroup, SettingsRequestType } from "@/lib/request-settings-query";
import styles from "./TypeRoutingSettings.module.css";
import { useSettingsAction } from "./use-settings-action";

// GNL-8.1-T2 · "Varsayılan gruplar" bölümü: talep türü başına bir satırda grup seçimi.
// Grup yoksa ya da kapalıysa yazıyla uyarılır (renk tek başına yeterli değil).

const WARNING_TEXT = {
  "no-group": "Varsayılan grup yok",
  "group-closed": "Varsayılan grup kapalı",
} as const;

const NO_GROUP_VALUE = "";

type FoundType = Extract<SettingsRequestType, { status: "found" }>;

type Props = { requestTypes: SettingsRequestType[]; groups: Pick<SettingsGroup, "id" | "name" | "isActive">[] };

export default function TypeRoutingSettings({ requestTypes, groups }: Props) {
  return (
    <ul className={styles.list}>
      {requestTypes.map((type) => (
        <li key={type.code} className={styles.item}>
          {type.status === "found" ? (
            <RoutingSelect type={type} groups={groups} />
          ) : (
            <p className={styles.missing}>{type.name} türü henüz tanımlı değil.</p>
          )}
        </li>
      ))}
    </ul>
  );
}

function RoutingSelect({ type, groups }: { type: FoundType; groups: Props["groups"] }) {
  const { pending, error, run } = useSettingsAction();
  const selectId = `routing-${type.id}`;

  return (
    <div className={styles.routing}>
      <label htmlFor={selectId} className={styles.routingLabel}>
        {type.name}
      </label>
      <select
        id={selectId}
        value={type.groupId ?? NO_GROUP_VALUE}
        disabled={pending}
        onChange={(e) =>
          run(() => setTypeDefaultGroup(type.id, e.target.value === NO_GROUP_VALUE ? null : e.target.value))
        }
      >
        <option value={NO_GROUP_VALUE}>— seçilmedi —</option>
        {groups
          // Kapalı gruplar seçilemez; yalnız türün mevcut grubu kapalıysa görünür kalır.
          .filter((g) => g.isActive || g.id === type.groupId)
          .map((g) => (
            <option key={g.id} value={g.id}>
              {g.isActive ? g.name : `${g.name} (kapalı)`}
            </option>
          ))}
      </select>
      {pending && <span>Kaydediliyor…</span>}
      {type.warning !== "none" && <strong className={styles.warning}>⚠ {WARNING_TEXT[type.warning]}</strong>}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}
