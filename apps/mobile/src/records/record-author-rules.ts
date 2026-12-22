// 21 · GNL-1.10-T3 · Yazar satırının saf kuralı (node --test ile çalışır; veritabanına bağlı değildir).

export type MembershipRow = { member_role: string; squads: { name: string } | null };

/** Squad adını seçer: üye olduğu squad, mentor olduğu squad'dan önce gelir. */
export function pickSquadName(memberships: readonly MembershipRow[]): string | null {
  const ordered = [...memberships].sort((a, b) => (a.member_role === 'uye' ? -1 : 1) - (b.member_role === 'uye' ? -1 : 1));
  return ordered.find((membership) => membership.squads)?.squads?.name ?? null;
}

