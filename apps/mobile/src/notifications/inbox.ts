// R · T-03 · Uygulama içi bildirim kutusu (revizyon 03). Bildirimler divizyon-veri'deki gunluk.notifications
// tablosundan gelir (20261221190000_gunluk_bildirim_kutusu.sql); okundu bilgisi de orada tutulur, cihazlar arasında aynı.
// Kişi yalnız kendi bildirimlerini görür: bunu RLS sağlar, burada süzme yapılmaz.
// Üretilen DB tipleri henüz yok; satır tipi elle yazıldı.

import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { RENK } from '../giris/tema';
import { supabase } from '../lib/supabase';
import type { IconName } from '../ui/Icon';

export type InboxKind = 'request' | 'record' | 'reminder' | 'studio' | 'live' | 'event';

export type InboxItem = {
  id: string;
  kind: InboxKind;
  title: string;
  body: string;
  /** Kaç dakika önce geldi (created_at'ten hesaplanır). */
  minutesAgo: number;
  /** Dokununca açılacak rota. */
  href: string;
  /** Satırın altında görünen eylem etiketi (ör. "Anlık Akış'ta paylaş"); dokunuş yine href'i açar. */
  action?: string;
  /** Okunmamışsa true. */
  unread: boolean;
};

export const INBOX_KIND_STYLE: Record<InboxKind, { icon: IconName; color: string; soft: string }> = {
  request: { icon: 'requests', color: '#2F7FD0', soft: '#E3EFFB' },
  record: { icon: 'heart', color: '#D2457A', soft: '#FBE6EE' },
  reminder: { icon: 'pencil', color: RENK.aink, soft: RENK.yumusak },
  studio: { icon: 'studio', color: '#7E4FC0', soft: '#EFE7FA' },
  live: { icon: 'camera', color: RENK.aink, soft: RENK.yumusak },
  event: { icon: 'calendar', color: '#23955A', soft: '#E2F4EA' },
};

/** Kutuda gösterilen en çok bildirim sayısı (en yenisi üstte). */
export const INBOX_LIMIT = 50;

export const NOTIFICATION_COLUMNS = 'id, kind, title, body, href, action_label, created_at, read_at';

export type NotificationRow = {
  id: string;
  kind: string;
  title: string;
  body: string;
  href: string;
  action_label: string | null;
  created_at: string;
  read_at: string | null;
};

function isInboxKind(kind: string): kind is InboxKind {
  return kind in INBOX_KIND_STYLE;
}

/** Tablo satırlarını ekrana çevirir; en yenisi üstte. Uygulamanın tanımadığı bir tür (ileride eklenirse) atlanır. */
export function toInboxItems(rows: NotificationRow[], now: Date = new Date()): InboxItem[] {
  return rows
    .filter((row) => isInboxKind(row.kind))
    .map((row) => ({
      id: row.id,
      kind: row.kind as InboxKind,
      title: row.title,
      body: row.body,
      minutesAgo: Math.max(0, Math.floor((now.getTime() - new Date(row.created_at).getTime()) / 60000)),
      href: row.href,
      action: row.action_label ?? undefined,
      unread: row.read_at === null,
    }))
    .sort((a, b) => a.minutesAgo - b.minutesAgo);
}

export async function loadInbox(): Promise<InboxItem[]> {
  const { data, error } = await supabase
    .schema('gunluk')
    .from('notifications')
    .select(NOTIFICATION_COLUMNS)
    .order('created_at', { ascending: false })
    .limit(INBOX_LIMIT)
    .returns<NotificationRow[]>();
  if (error) throw error;
  return toInboxItems(data ?? []);
}

// Zildeki sayıyı tutan bileşenler: kutu açılıp okundu sayılınca hepsine haber verilir.
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

export async function markAllRead(): Promise<void> {
  const { error } = await supabase.schema('gunluk').rpc('mark_all_notifications_read');
  if (error) {
    console.error('Bildirimler okundu işaretlenemedi', error);
    return;
  }
  notifyListeners();
}

async function fetchUnreadCount(): Promise<number> {
  const { count, error } = await supabase
    .schema('gunluk')
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .is('read_at', null);
  if (error) throw error;
  return count ?? 0;
}

/**
 * Okunmamış bildirim sayısı (zildeki rozet). Açılışta, uygulama öne gelince ve kutu okundu sayılınca yeniden okunur.
 * Okunamazsa rozet görünmez; hata kaydedilir.
 */
export function useUnreadCount(): number {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let alive = true;
    const update = () => {
      fetchUnreadCount().then(
        (value) => {
          if (alive) setCount(value);
        },
        (error: unknown) => console.error('Okunmamış bildirim sayısı okunamadı', error),
      );
    };
    update();
    listeners.add(update);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') update();
    });
    return () => {
      alive = false;
      listeners.delete(update);
      subscription.remove();
    };
  }, []);
  return count;
}

/** "25 dk", "2 sa", "Dün", "3 gün". */
export function inboxTimeLabel(minutesAgo: number): string {
  if (minutesAgo < 60) return `${minutesAgo} dk`;
  const hours = Math.floor(minutesAgo / 60);
  if (hours < 24) return `${hours} sa`;
  const days = Math.floor(hours / 24);
  return days === 1 ? 'Dün' : `${days} gün`;
}
