"use client";

import {
  createSubtopic,
  createTopic,
  renameSubtopic,
  renameTopic,
  reorderSubtopic,
  reorderTopic,
  setSubtopicActive,
  setTopicActive,
  setTopicRouting,
} from "@/app/(panel)/request-settings/actions";
import type { SettingsGroup, SettingsTopic } from "@/lib/request-settings-query";
import AddItemForm from "./AddItemForm";
import SettingsItemRow from "./SettingsItemRow";
import styles from "./TopicSettings.module.css";
import { useSettingsAction } from "./use-settings-action";

// GNL-8.1-T2 · "Konular" bölümü: konu ve alt konu işlemleri, konu başına sorumlu grup seçimi.
// Aktif konuda sorumlu grup yoksa ya da kapalıysa yazıyla uyarılır (renk tek başına yeterli değil).

const WARNING_TEXT = {
  "no-group": "Sorumlu grup yok",
  "group-closed": "Sorumlu grup kapalı",
} as const;

const NO_GROUP_VALUE = "";

type Props = { topics: SettingsTopic[]; groups: Pick<SettingsGroup, "id" | "name" | "isActive">[] };

export default function TopicSettings({ topics, groups }: Props) {
  const nextTopicOrder = topics.reduce((max, t) => Math.max(max, t.sortOrder), -1) + 1;

  return (
    <div>
      <AddItemForm noun="Konu" defaultSortOrder={nextTopicOrder} onAdd={createTopic} />
      {topics.length === 0 ? (
        <p>Henüz konu yok.</p>
      ) : (
        <ul className={styles.list}>
          {topics.map((topic) => (
            <li key={topic.id} className={styles.topic}>
              <TopicItem topic={topic} groups={groups} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function TopicItem({ topic, groups }: { topic: SettingsTopic; groups: Props["groups"] }) {
  const nextSubtopicOrder = topic.subtopics.reduce((max, s) => Math.max(max, s.sortOrder), -1) + 1;

  return (
    <>
      <SettingsItemRow
        key={`${topic.name}|${topic.sortOrder}`}
        noun="Konu"
        name={topic.name}
        sortOrder={topic.sortOrder}
        isActive={topic.isActive}
        onRename={(name) => renameTopic(topic.id, name)}
        onReorder={(order) => reorderTopic(topic.id, order)}
        onSetActive={(active) => setTopicActive(topic.id, active)}
      >
        <RoutingSelect topic={topic} groups={groups} />
      </SettingsItemRow>

      <div className={styles.subtopics}>
        <h3 className={styles.subheading}>Alt konular</h3>
        {topic.subtopics.length === 0 ? (
          <p className={styles.empty}>Alt konu yok.</p>
        ) : (
          <ul className={styles.list}>
            {topic.subtopics.map((sub) => (
              <li key={sub.id}>
                <SettingsItemRow
                  key={`${sub.name}|${sub.sortOrder}`}
                  noun="Alt konu"
                  name={sub.name}
                  sortOrder={sub.sortOrder}
                  isActive={sub.isActive}
                  onRename={(name) => renameSubtopic(sub.id, name)}
                  onReorder={(order) => reorderSubtopic(sub.id, order)}
                  onSetActive={(active) => setSubtopicActive(sub.id, active)}
                />
              </li>
            ))}
          </ul>
        )}
        <AddItemForm
          noun="Alt konu"
          defaultSortOrder={nextSubtopicOrder}
          onAdd={(name, order) => createSubtopic(topic.id, name, order)}
        />
      </div>
    </>
  );
}

function RoutingSelect({ topic, groups }: { topic: SettingsTopic; groups: Props["groups"] }) {
  const { pending, error, run } = useSettingsAction();
  const selectId = `routing-${topic.id}`;

  return (
    <div className={styles.routing}>
      <label htmlFor={selectId} className={styles.routingLabel}>
        Sorumlu grup ({topic.name})
      </label>
      <select
        id={selectId}
        value={topic.groupId ?? NO_GROUP_VALUE}
        disabled={pending}
        onChange={(e) => run(() => setTopicRouting(topic.id, e.target.value === NO_GROUP_VALUE ? null : e.target.value))}
      >
        <option value={NO_GROUP_VALUE}>— seçilmedi —</option>
        {groups
          // Kapalı gruplar seçilemez; yalnız konunun mevcut grubu kapalıysa görünür kalır.
          .filter((g) => g.isActive || g.id === topic.groupId)
          .map((g) => (
            <option key={g.id} value={g.id}>
              {g.isActive ? g.name : `${g.name} (kapalı)`}
            </option>
          ))}
      </select>
      {pending && <span>Kaydediliyor…</span>}
      {topic.warning !== "none" && (
        <strong className={styles.warning}>⚠ {WARNING_TEXT[topic.warning]}</strong>
      )}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}
