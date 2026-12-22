// Talep kutusu filtrelerinin adres ↔ filtre dönüşümü testi (27 · GNL-3.6-T4 İterasyon filtresi). Veritabanı gerekmez.
// Çalıştırma (repo kökünden): npm run test:unit --workspace @gunluk/web
import assert from "node:assert/strict";
import { test } from "node:test";

import { NO_FILTERS, activeFilterOptions, hasAnyFilter, parseRequestFilters, writeRequestFilters } from "./request-filters.ts";

const GROUP = "0b6f1c2e-3d4a-4b5c-8d9e-0f1a2b3c4d5e";

test("iterasyon adresten okunur ve diğer filtrelerle birlikte durur", () => {
  const filters = parseRequestFilters({ iteration: "2", group: GROUP, status: "open" });
  assert.equal(filters.iterationId, "2");
  assert.equal(filters.groupId, GROUP);
  assert.equal(filters.status, "open");
  assert.ok(hasAnyFilter(filters));
});

test("iterasyon yoksa ya da bozuksa 'Tümü' (filtre yok)", () => {
  for (const iteration of [undefined, "", "0", "01", "-1", "1.5", "abc", "1234567890123456789", "1;drop"]) {
    assert.equal(parseRequestFilters({ iteration }).iterationId, null, `iteration=${iteration}`);
  }
  assert.equal(parseRequestFilters({ iteration: ["3", "4"] }).iterationId, "3");
  assert.equal(hasAnyFilter(parseRequestFilters({})), false);
});

test("iterasyon adrese yazılır, boşsa yazılmaz; okuma ile yazma birbirini tutar", () => {
  assert.equal(writeRequestFilters(new URLSearchParams(), NO_FILTERS).toString(), "");

  const filters = { ...NO_FILTERS, iterationId: "7", groupId: GROUP, overdue: true };
  const params = writeRequestFilters(new URLSearchParams({ tab: "all" }), filters);
  assert.equal(params.get("iteration"), "7");
  assert.equal(params.get("tab"), "all");
  assert.deepEqual(parseRequestFilters(Object.fromEntries(params)), filters);
});

// 10 · GNL-3.6-T3 (revize, 20 Aralık) · tür filtresi yalnız etkin türleri gösterir (Destek, Geri bildirim)
const TURLER = [
  { id: "t-destek", name: "Destek", is_active: true },
  { id: "t-geri", name: "Geri bildirim", is_active: true },
  { id: "t-teknik", name: "Teknik destek", is_active: false },
  { id: "t-oneri", name: "Proje önerisi", is_active: false },
];

test("tür filtresi: yalnız etkin türler listelenir", () => {
  assert.deepEqual(activeFilterOptions(TURLER, null, "(pasif)"), [
    { value: "t-destek", label: "Destek" },
    { value: "t-geri", label: "Geri bildirim" },
  ]);
});

test("tür filtresi: adreste seçili pasif tür etiketle kalır, seçim düşmez", () => {
  assert.deepEqual(
    activeFilterOptions(TURLER, "t-oneri", "(pasif)").map((o) => o.label),
    ["Destek", "Geri bildirim", "Proje önerisi (pasif)"],
  );
});

test("grup filtresi: kapalı grup yalnız seçiliyse kalır", () => {
  const gruplar = [
    { id: "g1", name: "Teknik ekip", is_active: true },
    { id: "g2", name: "Eski grup", is_active: false },
  ];
  assert.deepEqual(activeFilterOptions(gruplar, null, "(kapalı)").map((o) => o.value), ["g1"]);
  assert.deepEqual(activeFilterOptions(gruplar, "g2", "(kapalı)").map((o) => o.label), ["Teknik ekip", "Eski grup (kapalı)"]);
});
