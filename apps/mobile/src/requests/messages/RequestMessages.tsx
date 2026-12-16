import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../../giris/tema';
import { useOturum } from '../../oturum/OturumSaglayici';
import { formatEditedAt } from '../../records/record-labels';
import { FONT } from '../../theme/fonts';
import Text from '../../ui/AppText';
import Avatar from '../../ui/Avatar';
import GlassButton from '../../ui/glass/GlassButton';
import GlassField from '../../ui/glass/GlassField';
import AttachmentList from '../attachments/AttachmentList';
import { useRequestChanges } from '../use-request-changes';
import { fetchRequestMessages, type RequestMessage } from './request-messages-query';
import { canEditMessage, canSaveEdit, editTimeLeftMs } from './message-edit';
import { fetchServerOffsetMs } from './server-clock';
import { updateMessageBody, type UpdateMessageResult } from './update-message';

type Props = {
  requestId: string;
};

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; messages: RequestMessage[]; imageUrls: Map<string, string> };

const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

/** Gün anahtarı (cihazın saat dilimine göre); mesajlar gün gün gruplanır. */
function dayKey(iso: string): string {
  const date = new Date(iso);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

/** "Bugün", "Dün" ya da "11 Aralık" (başka yıldaysa yılıyla). Geçersiz tarihte boş. */
function dayLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (dayKey(iso) === dayKey(now.toISOString())) return 'Bugün';
  if (dayKey(iso) === dayKey(yesterday.toISOString())) return 'Dün';
  const base = `${date.getDate()} ${MONTHS[date.getMonth()]}`;
  return date.getFullYear() === now.getFullYear() ? base : `${base} ${date.getFullYear()}`;
}

/** Saat ve dakika: 14:30. */
function timeLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/**
 * Talep detayındaki Sohbet sekmesinin mesaj listesi (25 · GNL-2.10-T3). Mesajlar eskiden yeniye, gün etiketiyle;
 * kendi mesajların sağda amber, diğerleri solda beyaz ("ad · rol"). Bölüm kendi hatasını gösterir;
 * mesajlar okunamazsa detayın geri kalanı açık kalır.
 */
export default function RequestMessages({ requestId }: Props) {
  const [loadState, setLoadState] = useState<LoadState>({ status: 'loading' });
  // Her artışta mesajlar yeniden istenir ("Tekrar dene").
  const [attempt, setAttempt] = useState(0);
  const { kullanici } = useOturum();
  // Sunucu saati ile telefon saati farkı (GNL-2.11-T1: 15 dakika sistem saatine göre). Okunamazsa null:
  // "Düzenle" hiç görünmez, yanlış saatle yanlış izin verilmez.
  const [serverOffsetMs, setServerOffsetMs] = useState<number | null>(null);

  useEffect(() => {
    let stale = false;
    void fetchServerOffsetMs().then((offset) => {
      if (!stale) setServerOffsetMs(offset);
    });
    return () => {
      stale = true;
    };
  }, [requestId]);

  // Anlık güncelleme (GNL-2.6-T4, GNL-2.10 AC7): yeni mesaj gelince ya da bir mesaj çözüm olarak
  // işaretlenince bölüm yeniden okunur. Mesajlar ekranda kalır; yükleniyor göstergesi çıkmaz.
  useRequestChanges(
    `request_id=eq.${requestId}`,
    () => setAttempt((n) => n + 1),
    'request_messages',
  );

  useEffect(() => {
    // Ekran kapandıysa ya da yeni istek başladıysa eski cevap yok sayılır.
    let stale = false;
    fetchRequestMessages(requestId).then(
      ({ messages, imageUrls }) => {
        if (stale) return;
        setLoadState({ status: 'ready', messages, imageUrls });
      },
      (error: unknown) => {
        // Kullanıcıya iç ayrıntı gösterilmez; hata yutulmaz, kaydedilir.
        console.error('Talep mesajları okunamadı', error);
        // Sessiz yenileme başarısızsa son okunan mesajlar ekranda kalır; hata ekranı yalnız ilk okumada çıkar.
        if (!stale) setLoadState((prev) => (prev.status === 'ready' ? prev : { status: 'error' }));
      },
    );
    return () => {
      stale = true;
    };
  }, [requestId, attempt]);

  function retry() {
    setLoadState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }

  // Düzenlemeden sonra liste ekranı boşaltmadan yeniden okunur.
  function refresh() {
    setAttempt((n) => n + 1);
  }

  return (
    <View style={styles.container}>
      {loadState.status === 'loading' ? (
        <ActivityIndicator color={RENK.metin} accessibilityLabel="Mesajlar yükleniyor" />
      ) : loadState.status === 'error' ? (
        <>
          <Text accessibilityRole="alert" style={styles.error}>
            Mesajlar yüklenemedi.
          </Text>
          <GlassButton label="Tekrar dene" variant="clear" height={48} onPress={retry} style={styles.retry} />
        </>
      ) : loadState.messages.length === 0 ? (
        <Text style={styles.empty}>Henüz mesaj yok</Text>
      ) : (
        loadState.messages.map((message, index) => {
          const previous = loadState.messages[index - 1];
          const newDay = previous === undefined || dayKey(previous.createdAt) !== dayKey(message.createdAt);
          return (
            <View key={message.id} style={styles.entry}>
              {newDay ? (
                <View style={styles.dayChip}>
                  <Text style={styles.dayText}>{dayLabel(message.createdAt)}</Text>
                </View>
              ) : null}
              <MessageItem
                message={message}
                imageUrls={loadState.imageUrls}
                userId={kullanici?.id ?? null}
                serverOffsetMs={serverOffsetMs}
                onEdited={refresh}
              />
            </View>
          );
        })
      )}
    </View>
  );
}

const EDIT_FAILURE_MESSAGES: Record<Exclude<UpdateMessageResult, 'ok'>, string> = {
  expired: 'Düzenleme süresi doldu. Mesaj değişmedi.',
  offline: 'Bağlantı yok. Yazdığın metin silinmedi; bağlantın gelince tekrar dene.',
  failed: 'Mesaj güncellenemedi. Yazdığın metin silinmedi; biraz sonra tekrar dene.',
};

/**
 * "Düzenle" yalnız mesajı yazan kişide ve gönderimden sonraki 15 dakika boyunca görünür (GNL-2.11-T1 · AC1, AC3).
 * Ekran açıkken süre dolarsa düğme de kaybolur: süre bitince bir kez yeniden çizilir.
 */
function useCanEdit(message: RequestMessage, userId: string | null, serverOffsetMs: number | null): boolean {
  // Sunucu saatine çevrilmiş "şimdi". Render sırasında saat okunmaz: değer ilk kez ve süre dolduğunda güncellenir.
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    if (serverOffsetMs === null) return;
    const current = () => Date.now() + serverOffsetMs;
    const update = () => setNowMs(current());
    const first = setTimeout(update, 0);
    const left = editTimeLeftMs(message, current());
    const expiry = left > 0 ? setTimeout(update, left + 50) : undefined;
    return () => {
      clearTimeout(first);
      if (expiry !== undefined) clearTimeout(expiry);
    };
  }, [message, serverOffsetMs]);

  return serverOffsetMs !== null && nowMs !== null && canEditMessage(message, userId, nowMs);
}

function MessageItem({
  message,
  imageUrls,
  userId,
  serverOffsetMs,
  onEdited,
}: {
  message: RequestMessage;
  imageUrls: Map<string, string>;
  userId: string | null;
  serverOffsetMs: number | null;
  onEdited: () => void;
}) {
  const canEdit = useCanEdit(message, userId, serverOffsetMs);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.body);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<Exclude<UpdateMessageResult, 'ok'> | null>(null);

  const own = userId !== null && message.senderId === userId;
  // Süre dolunca düzenleme alanı kapanır; yazılan metin kaydedilmez, mesaj değişmez.
  const showEditor = editing && canEdit;
  const canSave = canSaveEdit(message.body, draft);

  function startEditing() {
    setDraft(message.body);
    setFailure(null);
    setEditing(true);
  }

  async function save() {
    if (saving || !canSave) return;
    setSaving(true);
    setFailure(null);
    const result = await updateMessageBody(message.id, draft);
    setSaving(false);
    if (result === 'ok') {
      setEditing(false);
      onEdited();
      return;
    }
    // Süre dolduysa liste yenilenir: "Düzenle" kalkar, mesaj olduğu gibi görünür. Diğer hatalarda metin formda kalır.
    if (result === 'expired') onEdited();
    setFailure(result);
  }

  return (
    <View style={[styles.message, own ? styles.messageOwn : styles.messageOther, showEditor && styles.messageEditing]}>
      {own ? null : (
        <View style={styles.senderRow}>
          <Avatar initials={message.senderInitials} size={24} uri={message.senderAvatarUri} />
          <Text style={styles.sender} numberOfLines={1}>
            <Text style={styles.senderName}>{message.senderName}</Text>
            {` · ${message.roleLabel}`}
          </Text>
        </View>
      )}
      <View style={[styles.bubble, own ? styles.bubbleOwn : styles.bubbleOther]}>
        {showEditor ? (
          <>
            <GlassField
              testID="message-edit-input"
              value={draft}
              onChangeText={setDraft}
              multiline
              minHeight={80}
              editable={!saving}
              accessibilityLabel="Mesajı düzenle"
            />
            {failure !== null ? (
              <Text accessibilityRole="alert" testID="message-edit-error" style={styles.error}>
                {EDIT_FAILURE_MESSAGES[failure]}
              </Text>
            ) : null}
            <View style={styles.actions}>
              <GlassButton
                label="Kaydet"
                height={44}
                busy={saving}
                disabled={!canSave}
                onPress={() => void save()}
              />
              <GlassButton label="Vazgeç" variant="clear" height={44} disabled={saving} onPress={() => setEditing(false)} />
            </View>
          </>
        ) : (
          <>
            <Text style={styles.body} selectable>
              {message.body}
            </Text>
            {canEdit ? (
              <Pressable
                onPress={startEditing}
                accessibilityRole="button"
                accessibilityLabel="Düzenle"
                testID="message-edit-button"
                style={({ pressed }) => [styles.editButton, pressed && styles.pressed]}
              >
                <Text style={styles.editText}>Düzenle</Text>
              </Pressable>
            ) : null}
          </>
        )}
        <AttachmentList attachments={message.attachments} imageUrls={imageUrls} />
      </View>
      <Text style={styles.time}>
        {own ? 'Sen · ' : ''}
        {timeLabel(message.createdAt)}
        {message.editedAt ? ` · Düzenlendi ${formatEditedAt(message.editedAt)}` : ''}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  entry: { gap: 12 },
  empty: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 20, color: RENK.ikincil, textAlign: 'center', paddingVertical: 24 },
  dayChip: { alignSelf: 'center', paddingHorizontal: 14, paddingVertical: 5, borderRadius: 999, backgroundColor: RENK.yuzey },
  dayText: { fontFamily: FONT.semibold, fontSize: 13, lineHeight: 18, color: RENK.pasifIkon },
  message: { maxWidth: '84%', gap: 4 },
  messageEditing: { width: '100%', maxWidth: '100%', alignItems: 'stretch' },
  messageOwn: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  messageOther: { alignSelf: 'flex-start', alignItems: 'flex-start' },
  senderRow: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' },
  sender: { flexShrink: 1, fontFamily: FONT.regular, fontSize: 13, lineHeight: 18, color: RENK.ikincil, paddingHorizontal: 4 },
  senderName: { fontFamily: FONT.bold, color: RENK.metin },
  bubble: { gap: 8, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 20 },
  bubbleOwn: { backgroundColor: RENK.vurgu, borderBottomRightRadius: 6 },
  bubbleOther: { backgroundColor: RENK.yuzey, borderBottomLeftRadius: 6 },
  body: { fontFamily: FONT.regular, fontSize: 16, lineHeight: 22, color: RENK.metin },
  time: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 18, color: RENK.ikincil, paddingHorizontal: 4 },
  error: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    overflow: 'hidden',
    fontFamily: FONT.semibold,
    fontSize: 14,
    color: RENK.hata,
    backgroundColor: RENK.hataZemin,
  },
  retry: { alignSelf: 'center' },
  pressed: { opacity: 0.7 },
  actions: { flexDirection: 'row', gap: 8 },
  editButton: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  editText: { fontFamily: FONT.bold, fontSize: 14, lineHeight: 20, color: RENK.metin },
});
