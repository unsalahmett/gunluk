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
import Avatar from "./Avatar";
import GlassSelect from "./GlassSelect";
import styles from "./GroupSettings.module.css";
import SettingsItemRow from "./SettingsItemRow";
import { useSettingsAction } from "./use-settings-action";

// GNL-8.1-T2 · "Gruplar" paneli: ekle, adlandır, kapat/aç; üye ekle ve çıkar.
// 21 Aralık: her grup ayrı kart; üyeler avatarlı etiket (× ile çıkar), altta kişi seçip ekleme. Kartta grubun
// varsayılan grubu olduğu talep türleri de yazar (yönlendirme tek bakışta görünsün).
// Üye ekleme listesi tüm aktif kullanıcıları içerir; pasif kullanıcı üyeler "pasif" etiketiyle görünür ve çıkarılabilir.

/** Varsayılan grubu bu gruplardan biri olan talep türleri (yalnız tanımlı türler). */
type RoutedType = { id: string; name: string; groupId: string | null };

type Props = { groups: SettingsGroup[]; people: SettingsPerson[]; routedTypes: RoutedType[] };

export default function GroupSettings({ groups, people, routedTypes }: Props) {
  return (
    <section className={styles.panel} aria-labelledby="groups-heading">
      <header className={styles.head}>
        <div className={styles.title}>
          <h2 id="groups-heading">Gruplar</h2>
          <span className={styles.count}>{groups.length}</span>
        </div>
        <p className={styles.hint}>Talepleri yanıtlayan ekipler ve üyeleri.</p>
      </header>

      {groups.length === 0 ? (
        <p className={styles.empty}>Henüz grup yok.</p>
      ) : (
        <ul className={styles.list}>
          {groups.map((group) => {
            const owned = routedTypes.filter((t) => t.groupId === group.id);
            return (
              <li key={group.id} className={styles.group}>
                <SettingsItemRow
                  key={group.name}
                  noun="Grup"
                  name={group.name}
                  isActive={group.isActive}
                  onRename={(name) => renameGroup(group.id, name)}
                  onSetActive={(active) => setGroupActive(group.id, active)}
                >
                  <p className={styles.owns}>
                    {owned.length === 0 ? (
                      <span className={styles.none}>Varsayılan grubu olduğu tür yok</span>
                    ) : (
                      owned.map((t) => (
                        <span key={t.id} className={styles.topicTag}>
                          {t.name}
                        </span>
                      ))
                    )}
                  </p>
                  <Members group={group} people={people} />
                </SettingsItemRow>
              </li>
            );
          })}
        </ul>
      )}

      <div className={styles.foot}>
        <AddItemForm noun="Grup" onAdd={(name) => createGroup(name)} />
      </div>
    </section>
  );
}

function Members({ group, people }: { group: SettingsGroup; people: SettingsPerson[] }) {
  const [userId, setUserId] = useState("");
  const { pending, error, run } = useSettingsAction();

  const memberIds = new Set(group.members.map((m) => m.userId));
  const candidates = people.filter((p) => !memberIds.has(p.id));

  return (
    <div className={styles.members} data-pending={pending || undefined}>
      <h3 className={styles.subheading}>
        Üyeler <span>{group.members.length}</span>
      </h3>
      {group.members.length === 0 ? (
        <p className={styles.noMembers}>Bu grupta üye yok; talepler kimseye düşmez.</p>
      ) : (
        <ul className={styles.memberList}>
          {group.members.map((m) => (
            <li key={m.userId} className={m.isActive ? styles.member : `${styles.member} ${styles.passive}`}>
              <Avatar name={m.name} size={24} />
              <span className={styles.memberName}>{m.name}</span>
              {!m.isActive && <small>pasif</small>}
              <button
                type="button"
                className={styles.remove}
                disabled={pending}
                aria-label={`${m.name} adlı üyeyi gruptan çıkar`}
                title="Gruptan çıkar"
                onClick={() => run(() => removeGroupMember(group.id, m.userId))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className={styles.add}>
        <div className={styles.picker}>
          <GlassSelect
            bare
            label={`Üye ekle (${group.name})`}
            value={userId}
            options={[{ value: "", label: "Kişi seçip ekleyin" }, ...candidates.map((p) => ({ value: p.id, label: p.name }))]}
            onChange={setUserId}
          />
        </div>
        <button
          type="button"
          className={styles.addButton}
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
