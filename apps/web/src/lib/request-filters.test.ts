// Talep kutusu filtrelerinin adres ↔ filtre dönüşümü testi (27 · GNL-3.6-T4 İterasyon filtresi). Veritabanı gerekmez.
// Çalıştırma (repo kökünden): npm run test:unit --workspace @gunluk/web
import assert from "node:assert/strict";
import { test } from "node:test";

import { NO_FILTERS, hasAnyFilter, parseRequestFilters, writeRequestFilters } from "./request-filters.ts";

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
