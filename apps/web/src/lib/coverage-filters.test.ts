// Ekip karşılaştırma dönem ve ekip seçiminin adres ↔ filtre dönüşümü testi (26 · GNL-3.5-T2). Veritabanı gerekmez.
// Çalıştırma (repo kökünden): npm run test:unit --workspace @gunluk/web
import assert from "node:assert/strict";
import { test } from "node:test";

import { defaultPeriod, parseCoverageFilters } from "./coverage-filters.ts";

const FALLBACK = { kind: "sprint", sprintId: 99 } as const;
const EMPTY_RANGE = { kind: "range", from: null, to: null } as const;

const sprint = (id: number, startsOn: string, endsOn: string) => ({ id, name: `Sprint ${id}`, startsOn, endsOn });

test("adreste dönem yoksa varsayılan dönem kullanılır; ekip seçimi yine okunur", () => {
  assert.deepEqual(parseCoverageFilters({}, FALLBACK), { period: FALLBACK, squadIds: null });
  assert.deepEqual(parseCoverageFilters({ squad: "2" }, FALLBACK), { period: FALLBACK, squadIds: [2] });
});

test("sprint=7 sprint dönemidir; from ve to verilse de yok sayılır", () => {
  assert.deepEqual(parseCoverageFilters({ sprint: "7" }, FALLBACK).period, { kind: "sprint", sprintId: 7 });
  assert.deepEqual(parseCoverageFilters({ sprint: "7", from: "2026-12-01", to: "2026-12-05" }, FALLBACK).period, {
    kind: "sprint",
    sprintId: 7,
  });
});

test("sprint boşsa tarih aralığı: tarihler okunur, yoksa iki uç da null (bütün program günleri)", () => {
  assert.deepEqual(parseCoverageFilters({ sprint: "", from: "2026-12-01", to: "2026-12-05" }, FALLBACK).period, {
    kind: "range",
    from: "2026-12-01",
    to: "2026-12-05",
  });
  assert.deepEqual(parseCoverageFilters({ sprint: "" }, FALLBACK).period, EMPTY_RANGE);
  assert.deepEqual(parseCoverageFilters({ from: "2026-12-01" }, FALLBACK).period, {
    kind: "range",
    from: "2026-12-01",
    to: null,
  });
});

test("geçersiz sprint değeri tarih aralığı sayılır", () => {
  for (const sprintValue of ["abc", "0", "-1", "1.5"]) {
    assert.deepEqual(
      parseCoverageFilters({ sprint: sprintValue, from: "2026-12-07", to: "2026-12-13" }, FALLBACK).period,
      { kind: "range", from: "2026-12-07", to: "2026-12-13" },
      `sprint=${sprintValue}`,
    );
  }
});

test("geçersiz tarihler null olur", () => {
  for (const bad of ["2026-02-30", "2026-1-5", "05-12-2026", "abc", ""]) {
    assert.deepEqual(
      parseCoverageFilters({ sprint: "", from: bad, to: bad }, FALLBACK).period,
      EMPTY_RANGE,
      `tarih=${bad}`,
    );
  }
});

test("sprint ve tarih birden çok verilirse ilk değer alınır", () => {
  assert.deepEqual(parseCoverageFilters({ sprint: ["3", "4"] }, FALLBACK).period, { kind: "sprint", sprintId: 3 });
  assert.deepEqual(parseCoverageFilters({ sprint: "", from: ["2026-12-01", "2026-12-02"] }, FALLBACK).period, {
    kind: "range",
    from: "2026-12-01",
    to: null,
  });
});

test("ekipler: tek, çok, tekrarsız; geçersizler atılır; hiç yoksa null (bütün ekipler)", () => {
  assert.deepEqual(parseCoverageFilters({ squad: "1" }, FALLBACK).squadIds, [1]);
  assert.deepEqual(parseCoverageFilters({ squad: ["1", "2", "3"] }, FALLBACK).squadIds, [1, 2, 3]);
  assert.deepEqual(parseCoverageFilters({ squad: ["2", "1", "2", "1"] }, FALLBACK).squadIds, [2, 1]);
  assert.deepEqual(parseCoverageFilters({ squad: ["1", "abc", "0", "-3", "1.5", ""] }, FALLBACK).squadIds, [1]);
  assert.equal(parseCoverageFilters({ squad: ["abc", "0"] }, FALLBACK).squadIds, null);
  assert.equal(parseCoverageFilters({}, FALLBACK).squadIds, null);
  assert.equal(parseCoverageFilters({ sprint: "5" }, FALLBACK).squadIds, null);
});

test("varsayılan dönem: bugünü kapsayan sprint kazanır (uçlar dahil)", () => {
  const sprints = [sprint(3, "2026-11-30", "2026-12-06"), sprint(4, "2026-12-07", "2026-12-13")];
  assert.deepEqual(defaultPeriod(sprints, "2026-12-10"), { kind: "sprint", sprintId: 4 });
  assert.deepEqual(defaultPeriod(sprints, "2026-12-07"), { kind: "sprint", sprintId: 4 });
  assert.deepEqual(defaultPeriod(sprints, "2026-12-13"), { kind: "sprint", sprintId: 4 });
  assert.deepEqual(defaultPeriod(sprints, "2026-12-06"), { kind: "sprint", sprintId: 3 });
});

test("varsayılan dönem: bugünü kapsayan yoksa en son başlamış sprint", () => {
  const sprints = [sprint(1, "2026-11-02", "2026-11-08"), sprint(2, "2026-11-16", "2026-11-22"), sprint(9, "2027-01-04", "2027-01-10")];
  assert.deepEqual(defaultPeriod(sprints, "2026-12-01"), { kind: "sprint", sprintId: 2 });
});

test("varsayılan dönem: yalnızca gelecek sprintler ya da boş liste ise bütün program günleri", () => {
  assert.deepEqual(defaultPeriod([sprint(5, "2027-01-04", "2027-01-10")], "2026-12-01"), EMPTY_RANGE);
  assert.deepEqual(defaultPeriod([], "2026-12-01"), EMPTY_RANGE);
});

test("varsayılan dönem: aynı gün başlayan çakışan iki sprintte (Seed Sprint 3 / Sprint 4) listedeki ilk kapsayan kazanır", () => {
  const seed3 = { id: 3, name: "Seed Sprint 3", startsOn: "2026-12-07", endsOn: "2026-12-11" };
  const sprint4 = { id: 4, name: "Sprint 4", startsOn: "2026-12-07", endsOn: "2026-12-13" };
  // fetchSprintOptions listeyi starts_on azalan, id azalan verir: Sprint 4 önde.
  assert.deepEqual(defaultPeriod([sprint4, seed3], "2026-12-09"), { kind: "sprint", sprintId: 4 });
  // Seed Sprint 3 bitince yalnızca Sprint 4 kapsar; sıra fark etmez.
  assert.deepEqual(defaultPeriod([seed3, sprint4], "2026-12-12"), { kind: "sprint", sprintId: 4 });
  assert.deepEqual(defaultPeriod([sprint4, seed3], "2026-12-12"), { kind: "sprint", sprintId: 4 });
});
