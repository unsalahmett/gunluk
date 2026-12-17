"use client";

import { useState } from "react";
import {
  addGroupMember,
  createGroup,
  removeGroupMember,
  renameGroup,
  setGroupActive,
} from "@/app/(panel)/request-settings/actions";
import type { SettingsGroup, SettingsPerson } from "@/lib/request-settings-query";
import AddItemForm from "./AddItemForm";
import styles from "./GroupSettings.module.css";
import SettingsItemRow from "./SettingsItemRow";
import { useSettingsAction } from "./use-settings-action";

// GNL-8.1-T2 · "Gruplar" bölümü: ekle, adlandır, kapat/aç; üye ekle ve çıkar.
// Üye ekleme listesi tüm aktif kullanıcıları içerir; pasif kullanıcı üyeler "(pasif)" etiketiyle görünür ve çıkarılabilir.

type Props = { groups: SettingsGroup[]; people: SettingsPerson[] };

export default function GroupSettings({ groups, people }: Props) {
  return (
    <div>
      <AddItemForm noun="Grup" onAdd={(name) => createGroup(name)} />
      {groups.length === 0 ? (
        <p>Henüz grup yok.</p>
      ) : (
        <ul className={styles.list}>
          {groups.map((group) => (
            <li key={group.id} className={styles.group}>
              <SettingsItemRow
                key={group.name}
                noun="Grup"
                name={group.name}
                isActive={group.isActive}
                onRename={(name) => renameGroup(group.id, name)}
                onSetActive={(active) => setGroupActive(group.id, active)}
              >
                <Members group={group} people={people} />
              </SettingsItemRow>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Members({ group, people }: { group: SettingsGroup; people: SettingsPerson[] }) {
  const [userId, setUserId] = useState("");
  const { pending, error, run } = useSettingsAction();
  const selectId = `add-member-${group.id}`;

  const memberIds = new Set(group.members.map((m) => m.userId));
  const candidates = people.filter((p) => !memberIds.has(p.id));

  return (
    <div className={styles.members}>
      <h3 className={styles.subheading}>Üyeler ({group.members.length})</h3>
      {group.members.length === 0 ? (
        <p className={styles.empty}>Üye yok.</p>
      ) : (
        <ul className={styles.memberList}>
          {group.members.map((m) => (
            <li key={m.userId} className={styles.member}>
              <span>
                {m.name}
                {!m.isActive && " (pasif)"}
              </span>
              <button
                type="button"
                disabled={pending}
                aria-label={`${m.name} adlı üyeyi gruptan çıkar`}
                onClick={() => run(() => removeGroupMember(group.id, m.userId))}
              >
                Çıkar
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className={styles.add}>
        <label htmlFor={selectId} className={styles.label}>
          Üye ekle ({group.name})
        </label>
        <select id={selectId} value={userId} disabled={pending} onChange={(e) => setUserId(e.target.value)}>
          <option value="">Kişi seçin</option>
          {candidates.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={pending || userId === ""}
          onClick={() => run(() => addGroupMember(group.id, userId), () => setUserId(""))}
        >
          {pending ? "Kaydediliyor…" : "Ekle"}
        </button>
      </div>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}
