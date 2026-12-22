import "server-only";

import { createClient } from "@/lib/supabase/server";

// ---------------------------------------------------------------------------------------------
// GNL-8.1-T2 · Talep ayarları: talep türlerinin varsayılan grubu, gruplar ve üyeler.
// Tablolar oturum açan herkese okunur; yazma izni RLS'te (gunluk / request_settings / update).
// ---------------------------------------------------------------------------------------------

// Varsayılan grubu seçilen türler; dizi sırası ekrandaki sıradır. `name` yalnız tür veritabanında yoksa kullanılır.
const ROUTED_TYPES = [
  { code: "support", name: "Destek" },
  { code: "feedback", name: "Geri bildirim" },
];

/** Türün varsayılan grup durumu; uyarı gerektirenler ekranda yazıyla işaretlenir. */
export type TypeRoutingWarning = "none" | "no-group" | "group-closed";

export type SettingsRequestType =
  | {
      status: "found";
      code: string;
      id: string;
      name: string;
      /** Tür düzeyindeki yönlendirme satırının grubu (subtype_id boş); yoksa null. */
      groupId: string | null;
      warning: TypeRoutingWarning;
    }
  | { status: "missing"; code: string; name: string };

export type SettingsMember = { userId: string; name: string; isActive: boolean };

export type SettingsGroup = { id: string; name: string; isActive: boolean; members: SettingsMember[] };

export type SettingsPerson = { id: string; name: string };

export type RequestSettingsData = {
  requestTypes: SettingsRequestType[];
  groups: SettingsGroup[];
  /** Üye eklerken seçilebilen herkes: yalnız aktif kullanıcılar, ad ve soyada göre. */
  people: SettingsPerson[];
};

export function typeRoutingWarning(groupId: string | null, groupIsActive: boolean | undefined): TypeRoutingWarning {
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

  const [typesResult, routingResult, groupsResult, membersResult, activeUsersResult] =
    await Promise.all([
      gunluk
        .from("request_types")
        .select("id, code, name")
        .in(
          "code",
          ROUTED_TYPES.map((t) => t.code),
        )
        .overrideTypes<{ id: string; code: string; name: string }[], { merge: false }>(),
      // Yalnız tür düzeyindeki satırlar; subtype_id dolu satırlar gösterilmez ve değiştirilmez.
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
  const typesByCode = new Map((typesResult.data ?? []).map((t) => [t.code, t]));
  const requestTypes: SettingsRequestType[] = ROUTED_TYPES.map(({ code, name }) => {
    const type = typesByCode.get(code);
    if (!type) return { status: "missing", code, name };
    const groupId = routingByType.get(type.id) ?? null;
    return {
      status: "found",
      code,
      id: type.id,
      name: type.name,
      groupId,
      warning: typeRoutingWarning(groupId, groupId ? groupActiveById.get(groupId) : undefined),
    };
  });

  return {
    requestTypes,
    groups,
    people: activeUsers.map((u) => ({ id: u.id, name: displayName(u.name, u.surname) })),
  };
}
