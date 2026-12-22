// Talep ve Geri Bildirimler sayfası kuralları (34 · GNL-2.R2 · CU-z8r3febjgg). Cihaz ve veritabanı gerekmez.
// Çalıştırma (repo kökünden): npm run test:unit --workspace @gunluk/mobile
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  canReopen,
  closedBadge,
  feedbackDecision,
  hintText,
  isValidReason,
  metaLine,
  progressOf,
  shortDate,
  splitByTab,
  swipeAction,
  tabOf,
  type OwnRequest,
} from './own-requests-model.ts';

const NOW = Date.parse('2026-12-21T12:00:00Z'); // İstanbul 15:00
const DAY = 24 * 60 * 60 * 1000;

function req(over: Partial<OwnRequest>): OwnRequest {
  return {
    id: 'r1',
    trackingNo: 'TLP-00001',
    title: 'Kulaklık lazım',
    description: 'Mikrofonum çalışmıyor.',
    status: 'open',
    typeName: 'Destek',
    typeCode: 'support',
    createdAt: '2026-12-21T06:15:00Z',
    closedAt: null,
    statusChangedAt: '2026-12-21T06:15:00Z',
    claimedBy: [],
    feedbackStatus: null,
    ...over,
  };
}

test('sayfa: Kapandı Kapanan sayfasında, diğerleri Açık sayfasında, iptal hiç yok', () => {
  assert.equal(tabOf({ status: 'open' }), 'open');
  assert.equal(tabOf({ status: 'claimed' }), 'open');
  assert.equal(tabOf({ status: 'answered' }), 'open');
  assert.equal(tabOf({ status: 'closed' }), 'closed');
  assert.equal(tabOf({ status: 'cancelled' }), null);
});

test('sayfa: liste ikiye ayrılırken sıra korunur', () => {
  const list = [
    req({ id: 'a', status: 'closed' }),
    req({ id: 'b', status: 'open' }),
    req({ id: 'c', status: 'cancelled' }),
    req({ id: 'd', status: 'answered' }),
  ];
  const { open, closed } = splitByTab(list);
  assert.deepEqual(open.map((r) => r.id), ['b', 'd']);
  assert.deepEqual(closed.map((r) => r.id), ['a']);
});

test('kaydırma: Açık → Geri çek, Yanıtlandı → Çözüldü, Üstlenildi → yok', () => {
  assert.equal(swipeAction({ status: 'open', closedAt: null }, NOW), 'withdraw');
  assert.equal(swipeAction({ status: 'answered', closedAt: null }, NOW), 'resolve');
  assert.equal(swipeAction({ status: 'claimed', closedAt: null }, NOW), null);
});

test('kaydırma: Kapandı → 30 gün içinde Yeniden aç, sonra yok', () => {
  assert.equal(swipeAction({ status: 'closed', closedAt: new Date(NOW - 30 * DAY).toISOString() }, NOW), 'reopen');
  assert.equal(swipeAction({ status: 'closed', closedAt: new Date(NOW - 31 * DAY).toISOString() }, NOW), null);
  assert.equal(swipeAction({ status: 'closed', closedAt: null }, NOW), null);
});

test('yeniden açma: Yanıtlandı talep "Hayır" ile her zaman, Kapandı 30 gün içinde', () => {
  assert.equal(canReopen({ status: 'answered', closedAt: null }, NOW), true);
  assert.equal(canReopen({ status: 'open', closedAt: null }, NOW), false);
  assert.equal(canReopen({ status: 'closed', closedAt: 'bozuk' }, NOW), false);
});

test('ilerleme çubuğu yalnız Açık sayfadaki kartlarda', () => {
  assert.equal(progressOf('open'), 25);
  assert.equal(progressOf('claimed'), 55);
  assert.equal(progressOf('answered'), 80);
  assert.equal(progressOf('closed'), null);
});

test('tarih: bugün saatle, dün "Dün", daha eski gün ve ay (İstanbul saati)', () => {
  assert.equal(shortDate('2026-12-21T06:15:00Z', NOW), 'Bugün 09:15');
  assert.equal(shortDate('2026-12-20T20:59:00Z', NOW), 'Dün');
  assert.equal(shortDate('2026-12-20T21:01:00Z', NOW), 'Bugün 00:01');
  assert.equal(shortDate('2026-12-15T10:00:00Z', NOW), '15 Ara');
  assert.equal(shortDate('bozuk', NOW), '');
});

test('gri satır: duruma göre', () => {
  assert.equal(metaLine(req({ status: 'open' }), NOW), 'Alındı · Bugün 09:15');
  assert.equal(metaLine(req({ status: 'claimed', claimedBy: ['Ali'] }), NOW), 'Ali ilgileniyor');
  assert.equal(metaLine(req({ status: 'claimed', claimedBy: [] }), NOW), 'Ekip ilgileniyor');
  assert.equal(metaLine(req({ status: 'answered' }), NOW), 'Yanıtın var · çözüldü mü?');
  assert.equal(metaLine(req({ status: 'closed', closedAt: '2026-12-12T10:00:00Z' }), NOW), 'Kapandı · 12 Ara');
});

test('kart metni: destek ve geri bildirim farklı; süresi geçen kapanan talep yeniden açılamaz der', () => {
  assert.match(hintText(req({ status: 'open' }), NOW), /^Talebin ulaştı/);
  assert.match(hintText(req({ status: 'open', typeCode: 'feedback' }), NOW), /^Geri bildirimin ulaştı/);
  assert.match(hintText(req({ status: 'claimed', claimedBy: ['Elif'], typeCode: 'feedback' }), NOW), /Elif geri bildirimini/);
  assert.equal(
    hintText(req({ status: 'closed', closedAt: new Date(NOW - 2 * DAY).toISOString() }), NOW, "19 Aralık'ta"),
    "Talep 19 Aralık'ta kapandı. Sorun tekrar ederse yeniden açabilirsin.",
  );
  assert.equal(
    hintText(req({ status: 'closed', closedAt: new Date(NOW - 40 * DAY).toISOString() }), NOW),
    'Sorun devam ediyorsa yeni talep oluşturabilirsin.',
  );
  assert.equal(hintText(req({ status: 'answered' }), NOW), '');
});

test('gerekçe boş olamaz', () => {
  assert.equal(isValidReason('  '), false);
  assert.equal(isValidReason('Hâlâ açılmıyor'), true);
});

test('35 · durum metinleri: geri bildirim Alındı → Değerlendiriliyor', () => {
  const fb = { typeCode: 'feedback' };
  assert.equal(metaLine(req({ ...fb, status: 'open' }), NOW), 'Alındı · Bugün 09:15');
  assert.equal(metaLine(req({ ...fb, status: 'claimed', claimedBy: ['Elif'] }), NOW), 'Değerlendiriliyor');
  assert.equal(metaLine(req({ ...fb, status: 'answered' }), NOW), 'Değerlendiriliyor');
});

const EVALUATING = { code: 'evaluating', name: 'Değerlendiriliyor' };
const WILL = { code: 'will_implement', name: 'Uygulanacak' };
const NOT_NOW = { code: 'not_now', name: 'Şimdilik değil' };

test('35 · geri bildirim kararı: yalnız geri bildirimde ve karar verildiyse', () => {
  assert.equal(feedbackDecision({ typeCode: 'feedback', feedbackStatus: EVALUATING }), null);
  assert.equal(feedbackDecision({ typeCode: 'feedback', feedbackStatus: null }), null);
  assert.equal(feedbackDecision({ typeCode: 'support', feedbackStatus: WILL }), null);
  assert.deepEqual(feedbackDecision({ typeCode: 'feedback', feedbackStatus: WILL }), WILL);
});

test('35 · karar verilince gri satır ve kart metni kararı yazar, talep kapanmamış olsa da', () => {
  for (const status of ['open', 'claimed', 'answered']) {
    const will = req({ typeCode: 'feedback', status, feedbackStatus: WILL });
    assert.equal(metaLine(will, NOW), 'Uygulanacak');
    assert.equal(hintText(will, NOW), 'Ekip geri bildirimini değerlendirdi: Uygulanacak.');
    assert.equal(metaLine(req({ typeCode: 'feedback', status, feedbackStatus: NOT_NOW }), NOW), 'Şimdilik değil');
  }
  // Yeni geri bildirim evaluating ile açılır; kimse üstlenmeden "Alındı" yazmaya devam eder.
  assert.equal(metaLine(req({ typeCode: 'feedback', feedbackStatus: EVALUATING }), NOW), 'Alındı · Bugün 09:15');
});

test('35 · Kapanan: destekte Çözüldü, geri bildirimde karar, karar yoksa Kapandı; tarih gri satırda kalır', () => {
  assert.equal(closedBadge({ typeCode: 'support', feedbackStatus: null }), 'Çözüldü');
  assert.equal(closedBadge({ typeCode: 'feedback', feedbackStatus: WILL }), 'Uygulanacak');
  assert.equal(closedBadge({ typeCode: 'feedback', feedbackStatus: NOT_NOW }), 'Şimdilik değil');
  assert.equal(closedBadge({ typeCode: 'feedback', feedbackStatus: EVALUATING }), 'Kapandı');
  assert.equal(closedBadge({ typeCode: 'feedback', feedbackStatus: null }), 'Kapandı');
  const closed = req({ typeCode: 'feedback', status: 'closed', closedAt: '2026-12-12T10:00:00Z', feedbackStatus: WILL });
  assert.equal(metaLine(closed, NOW), 'Kapandı · 12 Ara');
});

test('35 · üstlenilmiş talep geri çekilemez: kaydırınca da kartta da Geri çek yok', () => {
  assert.equal(swipeAction({ status: 'claimed', closedAt: null }, NOW), null);
  assert.notEqual(swipeAction({ status: 'answered', closedAt: null }, NOW), 'withdraw');
});
