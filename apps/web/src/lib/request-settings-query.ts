import "server-only";

import { createClient } from "@/lib/supabase/server";

// ---------------------------------------------------------------------------------------------
// GNL-8.1-T2 · Talep ayarları: konular, alt konular, gruplar, üyeler ve konu → grup yönlendirmesi.
// Tablolar oturum açan herkese okunur; yazma izni RLS'te (gunluk / request_settings / update).
// ---------------------------------------------------------------------------------------------

/** Aktif bir konunun sorumlu grup durumu; uyarı gerektirenler ekranda yazıyla işaretlenir. */
export type TopicRoutingWarning = "none" | "no-group" | "group-closed";

export type SettingsSubtopic = { id: string; name: string; sortOrder: number; isActive: boolean };

export type SettingsTopic = {
  id: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
  /** Konu düzeyindeki yönlendirme satırının grubu (subtype_id boş); yoksa null. */
  groupId: string | null;
  warning: TopicRoutingWarning;
  subtopics: SettingsSubtopic[];
};

export type SettingsMember = { userId: string; name: string; isActive: boolean };

export type SettingsGroup = { id: string; name: string; isActive: boolean; members: SettingsMember[] };

export type SettingsPerson = { id: string; name: string };

export type RequestSettingsData = {
  topics: SettingsTopic[];
  groups: SettingsGroup[];
  /** Üye eklerken seçilebilen herkes: yalnız aktif kullanıcılar, ad ve soyada göre. */
  people: SettingsPerson[];
};

/** Yalnız aktif konular için uyarı üretir; kapalı konuda uyarı yok. */
export function topicRoutingWarning(
  isActive: boolean,
  groupId: string | null,
  groupIsActive: boolean | undefined,
): TopicRoutingWarning {
  if (!isActive) return "none";
  if (groupId === null) return "no-group";
  return groupIsActive === false ? "group-closed" : "none";
}

function displayName(name: string | null, surname: string | null): string {
  return `${name ?? ""} ${surname ?? ""}`.trim() || "—";
}

type UserRow = { id: string; name: string | null; surname: string | null; is_active: boolean };

export async function fetchRequestSettings(): Promise<RequestSettingsData> {
  const supabase = await createClient();
  const gunluk = supabase.schema("gunluk");

  const [typesResult, subtypesResult, routingResult, groupsResult, membersResult, activeUsersResult] =
    await Promise.all([
      gunluk
        .from("request_types")
        .select("id, name, sort_order, is_active")
        .order("sort_order")
        .order("name")
        .overrideTypes<{ id: string; name: string; sort_order: number; is_active: boolean }[], { merge: false }>(),
      gunluk
        .from("request_subtypes")
        .select("id, type_id, name, sort_order, is_active")
        .order("sort_order")
        .order("name")
        .overrideTypes<
          { id: string; type_id: string; name: string; sort_order: number; is_active: boolean }[],
          { merge: false }
        >(),
      // Yalnız konu düzeyindeki satırlar; alt konu satırları gösterilmez ve değiştirilmez.
      gunluk
        .from("request_routing")
        .select("type_id, group_id")
        .is("subtype_id", null)
        .overrideTypes<{ type_id: string; group_id: string }[], { merge: false }>(),
      gunluk
        .from("groups")
        .select("id, name, is_active")
        .order("name")
        .overrideTypes<{ id: string; name: string; is_active: boolean }[], { merge: false }>(),
      gunluk
        .from("group_members")
        .select("group_id, user_id")
        .overrideTypes<{ group_id: string; user_id: string }[], { merge: false }>(),
      supabase
        .schema("ortak")
        .from("users")
        .select("id, name, surname, is_active")
        .eq("is_active", true)
        .order("name")
        .order("surname")
        .overrideTypes<UserRow[], { merge: false }>(),
    ]);

  const failed = [
    typesResult,
    subtypesResult,
    routingResult,
    groupsResult,
    membersResult,
    activeUsersResult,
  ].find((result) => result.error);
  if (failed?.error) {
    console.error("Panel: talep ayarları okunamadı", failed.error);
    throw new Error("Talep ayarları yüklenemedi.");
  }

  const activeUsers = activeUsersResult.data ?? [];
  const memberRows = membersResult.data ?? [];

  // Pasif kullanıcı üyeler de görünür ("(pasif)" etiketiyle) ve çıkarılabilir; adlarını ayrıca oku.
  const activeIds = new Set(activeUsers.map((u) => u.id));
  const inactiveMemberIds = [...new Set(memberRows.map((m) => m.user_id).filter((id) => !activeIds.has(id)))];
  let inactiveUsers: UserRow[] = [];
  if (inactiveMemberIds.length > 0) {
    const { data, error } = await supabase
      .schema("ortak")
      .from("users")
      .select("id, name, surname, is_active")
      .in("id", inactiveMemberIds)
      .overrideTypes<UserRow[], { merge: false }>();
    if (error) {
      console.error("Panel: grup üyelerinin adları okunamadı", error);
      throw new Error("Talep ayarları yüklenemedi.");
    }
    inactiveUsers = data ?? [];
  }
  const usersById = new Map([...activeUsers, ...inactiveUsers].map((u) => [u.id, u]));

  const groups: SettingsGroup[] = (groupsResult.data ?? []).map((g) => ({
    id: g.id,
    name: g.name,
    isActive: g.is_active,
    members: memberRows
      .filter((m) => m.group_id === g.id)
      .map((m) => {
        const user = usersById.get(m.user_id);
        return {
          userId: m.user_id,
          name: user ? displayName(user.name, user.surname) : "—",
          // Okunamayan kullanıcı pasif sayılır; yine de çıkarılabilir.
          isActive: user?.is_active ?? false,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name, "tr")),
  }));

  const groupActiveById = new Map(groups.map((g) => [g.id, g.isActive]));
  const routingByType = new Map((routingResult.data ?? []).map((r) => [r.type_id, r.group_id]));
  const subtopicsByType = new Map<string, SettingsSubtopic[]>();
  for (const s of subtypesResult.data ?? []) {
    const list = subtopicsByType.get(s.type_id) ?? [];
    list.push({ id: s.id, name: s.name, sortOrder: s.sort_order, isActive: s.is_active });
    subtopicsByType.set(s.type_id, list);
  }

  const topics: SettingsTopic[] = (typesResult.data ?? []).map((t) => {
    const groupId = routingByType.get(t.id) ?? null;
    return {
      id: t.id,
      name: t.name,
      sortOrder: t.sort_order,
      isActive: t.is_active,
      groupId,
      warning: topicRoutingWarning(t.is_active, groupId, groupId ? groupActiveById.get(groupId) : undefined),
      subtopics: subtopicsByType.get(t.id) ?? [],
    };
  });

  return {
    topics,
    groups,
    people: activeUsers.map((u) => ({ id: u.id, name: displayName(u.name, u.surname) })),
  };
}
