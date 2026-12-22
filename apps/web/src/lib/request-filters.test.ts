// Talepler sayfasının adres ↔ süzme dönüşümü testi. Veritabanı gerekmez.
// Çalıştırma (repo kökünden): npm run test:unit --workspace @gunluk/web
import assert from "node:assert/strict";
import { test } from "node:test";

import { NO_FILTERS, hasAnyFilter, parseRequestFilters, requestsHref, writeRequestFilters } from "./request-filters.ts";

test("adreste bir şey yoksa süzme yok: bütün talepler", () => {
  assert.deepEqual(parseRequestFilters({}), NO_FILTERS);
  assert.equal(hasAnyFilter(parseRequestFilters({})), false);
  assert.equal(requestsHref(), "/requests");
});

test("kaldırılan filtrelerin eski adres parametreleri yok sayılır", () => {
  const filters = parseRequestFilters({
    tab: "awaiting",
    type: "0b6f1c2e-3d4a-4b5c-8d9e-0f1a2b3c4d5e",
    group: "0b6f1c2e-3d4a-4b5c-8d9e-0f1a2b3c4d5e",
    iteration: "2",
    from: "2026-12-01",
    to: "2026-12-10",
    overdue: "1",
  });
  assert.deepEqual(filters, NO_FILTERS);
});

test("durum adresten okunur; bozuk değer yok sayılır", () => {
  assert.equal(parseRequestFilters({ status: "open" }).status, "open");
  assert.equal(parseRequestFilters({ status: ["closed", "open"] }).status, "closed");
  for (const status of ["", "Open", "open;drop", "a".repeat(41)]) {
    assert.equal(parseRequestFilters({ status }).status, null, `status=${status}`);
  }
});

test("arama metni okunur, sözdizimi karakterleri ayıklanır ve adrese geri yazılır", () => {
  assert.equal(parseRequestFilters({ q: "  TLP-12  " }).query, "TLP-12");
  assert.equal(parseRequestFilters({ q: "a,b).or(c%_*" }).query, "a b .or c");
  assert.equal(parseRequestFilters({ q: "  ,()  " }).query, null);
  assert.ok(hasAnyFilter(parseRequestFilters({ q: "wifi" })));
  const params = writeRequestFilters(new URLSearchParams(), { ...NO_FILTERS, query: "wifi şifre" });
  assert.equal(params.get("q"), "wifi şifre");
  assert.equal(parseRequestFilters(Object.fromEntries(params)).query, "wifi şifre");
});

test("sayfa adresi: süzme korunur, 1. sayfa yazılmaz", () => {
  assert.equal(requestsHref(NO_FILTERS, 1), "/requests");
  assert.equal(requestsHref(NO_FILTERS, 3), "/requests?page=3");
  assert.equal(requestsHref({ status: "open", query: "wifi" }, 2), "/requests?status=open&q=wifi&page=2");
});
