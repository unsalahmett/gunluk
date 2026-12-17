"use client";

import { useActionState, useState } from "react";
import { type ReassignResult, type ReassignTarget, reassignRequest } from "@/app/(panel)/requests/reassign-action";
import type { CurrentAssignment, ReassignOptions } from "@/lib/request-reassign";
import GlassSelect from "./GlassSelect";
import Segmented from "./Segmented";
import styles from "./ReassignForm.module.css";

// 16 · GNL-3.9-T1 · Talep detayında admin için "Yönlendir" bölümü. Yalnız yönlendirme izni olana gösterilir (AC1);
// yetkiyi asıl denetleyen veritabanıdır. Ya grup ya kişi seçilir (PO kararı): biri seçilince öteki kalkar.
// Yönlendirme durumu değiştirmez (AC2).

const CONNECTION_ERROR = "Talep yönlendirilemedi. Bağlantınızı kontrol edip tekrar deneyin.";

type Props = {
  requestId: string;
  options: ReassignOptions;
  current: CurrentAssignment;
};

export default function ReassignForm({ requestId, options, current }: Props) {
  const [kind, setKind] = useState<ReassignTarget["kind"]>(current.userId ? "user" : "group");
  const [groupId, setGroupId] = useState(current.groupId ?? "");
  const [userId, setUserId] = useState(current.userId ?? "");

  const selectedId = kind === "group" ? groupId : userId;
  const unchanged = kind === "group" ? groupId === (current.groupId ?? "") : userId === (current.userId ?? "");

  const [state, formAction, pending] = useActionState<ReassignResult, FormData>(async () => {
    try {
      return await reassignRequest(requestId, { kind, id: selectedId });
    } catch {
      // Sunucuya ulaşılamadı (ör. bağlantı kesik)
      return { status: "error", message: CONNECTION_ERROR };
    }
  }, { status: "idle" });

  const errorId = `reassign-${requestId}-error`;

  return (
    <form action={formAction} className={styles.form} aria-describedby={state.status === "error" ? errorId : undefined}>
      <Segmented
        label="Kime yönlendirilsin?"
        value={kind}
        onChange={setKind}
        options={[
          { value: "group", label: "Gruba" },
          { value: "user", label: "Kişiye" },
        ]}
      />

      {kind === "group" ? (
        <GlassSelect
          label="Grup"
          value={groupId}
          onChange={setGroupId}
          options={[{ value: "", label: "Grup seçin" }, ...options.groups.map((g) => ({ value: g.id, label: g.name }))]}
        />
      ) : (
        <GlassSelect
          label="Kişi"
          value={userId}
          onChange={setUserId}
          options={[{ value: "", label: "Kişi seçin" }, ...options.people.map((p) => ({ value: p.id, label: p.name }))]}
        />
      )}

      <p className={styles.hint}>
        {kind === "group"
          ? "Talep seçilen gruba atanır; elle atanmış kişi varsa kaldırılır."
          : "Talep seçilen kişiye atanır; atanmış grup varsa kaldırılır. Listede sorumlu grupların üyeleri var."}{" "}
        Talebin durumu değişmez.
      </p>

      {state.status === "error" && (
        <p id={errorId} role="alert" className={styles.error}>
          {state.message}
        </p>
      )}
      {state.status === "done" && !pending && (
        <p role="status" className={styles.done}>
          Talep yönlendirildi.
        </p>
      )}

      <button type="submit" disabled={selectedId === "" || unchanged || pending} className={styles.button}>
        {pending ? "Yönlendiriliyor…" : "Yönlendir"}
      </button>
    </form>
  );
}
