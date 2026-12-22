// Program takvimi doğrulaması ve İstanbul saati dönüşümleri testi (08 · GNL-8.5-T1). Veritabanı gerekmez.
// Çalıştırma (repo kökünden): npm run test:unit --workspace @gunluk/web
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  type CalendarEvent,
  eventToValues,
  formatEventTime,
  isoToIstanbul,
  istanbulToIso,
  sprintOutsideError,
  sprintRangeError,
  validateEvent,
  validateIteration,
  validateSprint,
} from "./program-calendar.ts";

const EVENT = {
  title: "Demo günü",
  sprintId: "3",
  kind: "demo",
  startDate: "2026-12-01",
  startTime: "10:00",
  endDate: "",
  endTime: "",
};

test("İstanbul saati sunucunun saat diliminden bağımsız çevrilir", () => {
  assert.equal(istanbulToIso("2026-12-01", "01:30"), "2026-11-30T22:30:00.000Z");
  assert.deepEqual(isoToIstanbul("2026-11-30T22:30:00+00:00"), { date: "2026-12-01", time: "01:30" });
});

test("iterasyon: ad, geçerli tarih ve sıra zorunlu", () => {
  const ok = { name: " İ1 ", startsOn: "2026-12-01", endsOn: "2026-12-01" };
  const result = validateIteration(ok);
  assert.ok(result.ok);
  assert.equal(result.value.name, "İ1");
  for (const bad of [
    null,
    { ...ok, name: "  " },
    { ...ok, startsOn: "" },
    { ...ok, endsOn: "2026-02-30" },
    { ...ok, endsOn: "2026-11-30" },
  ]) {
    assert.equal(validateIteration(bad).ok, false, JSON.stringify(bad));
  }
});

test("sprint: iterasyon zorunlu ve tarihler iterasyonun içinde", () => {
  const iteration = { name: "İ1", startsOn: "2026-12-01", endsOn: "2026-12-31" };
  assert.equal(validateSprint({ ...iteration, iterationId: "" }).ok, false);
  assert.equal(sprintRangeError(iteration, iteration), null);
  assert.match(sprintRangeError({ startsOn: "2026-11-30", endsOn: "2026-12-05" }, iteration) ?? "", /İ1/);
  assert.match(sprintRangeError({ startsOn: "2026-12-30", endsOn: "2027-01-01" }, iteration) ?? "", /İ1/);
});

test("iterasyon daraltılırken dışarıda kalan sprintin adı verilir", () => {
  const sprints = [
    { name: "Sprint 1", startsOn: "2026-12-01", endsOn: "2026-12-10" },
    { name: "Sprint 2", startsOn: "2026-12-11", endsOn: "2026-12-20" },
  ];
  assert.equal(sprintOutsideError({ startsOn: "2026-12-01", endsOn: "2026-12-20" }, sprints), null);
  assert.match(sprintOutsideError({ startsOn: "2026-12-01", endsOn: "2026-12-19" }, sprints) ?? "", /"Sprint 2"/);
});

test("etkinlik: bitiş isteğe bağlı; yalnız saat verilirse bitiş günü başlangıç günü", () => {
  const open = validateEvent(EVENT);
  assert.ok(open.ok);
  assert.equal(open.value.endsAt, null);

  const timed = validateEvent({ ...EVENT, endTime: "11:00" });
  assert.ok(timed.ok);
  assert.equal(timed.value.endsAt, "2026-12-01T08:00:00.000Z");
});

test("etkinlik: eksik ya da tutarsız değerler reddedilir", () => {
  for (const bad of [
    { kind: "" },
    { kind: "parti" },
    { sprintId: "" },
    { sprintId: "1.5" },
    { startTime: "" },
    { endDate: "2026-12-02" },
    { endTime: "09:59" },
    { endDate: "2026-11-30", endTime: "12:00" },
  ]) {
    assert.equal(validateEvent({ ...EVENT, ...bad }).ok, false, JSON.stringify(bad));
  }
});

test("düzenleme formu aynı günlük ve çok günlük etkinliği değiştirmeden geri yazar", () => {
  for (const endsAt of [null, "2026-12-01T09:00:00.000Z", "2026-12-03T14:15:00.000Z"]) {
    const event: CalendarEvent = {
      id: 1,
      title: "Kamp",
      kind: "diger",
      sprintId: 3,
      startsAt: "2026-12-01T07:00:00.000Z",
      endsAt,
    };
    const result = validateEvent(eventToValues(event));
    assert.ok(result.ok);
    assert.equal(result.value.startsAt, event.startsAt);
    assert.equal(result.value.endsAt, endsAt);
  }
  assert.equal(formatEventTime("2026-12-01T07:00:00Z", "2026-12-01T09:00:00Z"), "01.12.2026 10:00 – 12:00");
});
