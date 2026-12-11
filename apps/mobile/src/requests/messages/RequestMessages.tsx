import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { RENK } from '../../giris/tema';
import { useOturum } from '../../oturum/OturumSaglayici';
import { formatEditedAt } from '../../records/record-labels';
import { formatDateTime } from '../../utils/format-date-time';
import AttachmentList from '../attachments/AttachmentList';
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

/**
 * Talep detayındaki "Mesajlar" bölümü (25 · GNL-2.10-T3). Mesajlar eskiden yeniye; her mesajda
 * gönderenin adı, rolü, tarih-saati, metni ve ekleri görünür. Bölüm kendi hatasını gösterir;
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

  useEffect(() => {
    // Ekran kapandıysa ya da yeni istek başladıysa eski cevap yok sayılır.
    let stale = false;
    fetchRequestMessages(requestId).then(
      ({ messages, imageUrls }) => {
        if (!stale) setLoadState({ status: 'ready', messages, imageUrls });
      },
      (error: unknown) => {
        // Kullanıcıya iç ayrıntı gösterilmez; hata yutulmaz, kaydedilir.
        console.error('Talep mesajları okunamadı', error);
        if (!stale) setLoadState({ status: 'error' });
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
      <Text style={styles.heading} accessibilityRole="header">
        Mesajlar
      </Text>
      {loadState.status === 'loading' ? (
        <ActivityIndicator color={RENK.metin} accessibilityLabel="Mesajlar yükleniyor" />
      ) : loadState.status === 'error' ? (
        <>
          <Text accessibilityRole="alert" style={styles.error}>
            Mesajlar yüklenemedi.
          </Text>
          <Pressable
            onPress={retry}
            accessibilityRole="button"
            accessibilityLabel="Tekrar dene"
            style={({ pressed }) => [styles.retry, pressed && styles.pressed]}
          >
            <Text style={styles.retryText}>Tekrar dene</Text>
          </Pressable>
        </>
      ) : loadState.messages.length === 0 ? (
        <Text style={styles.empty}>Henüz mesaj yok</Text>
      ) : (
        loadState.messages.map((message) => (
          <MessageItem
            key={message.id}
            message={message}
            imageUrls={loadState.imageUrls}
            userId={kullanici?.id ?? null}
            serverOffsetMs={serverOffsetMs}
            onEdited={refresh}
          />
        ))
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

  // Süre dolunca düzenleme alanı kapanır; yazılan metin kaydedilmez, mesaj değişmez.
  const showEditor = editing && canEdit;

  function startEditing() {
    setDraft(message.body);
    setFailure(null);
    setEditing(true);
  }

  async function save() {
    if (saving || !canSaveEdit(message.body, draft)) return;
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
    <View style={styles.message}>
      <View style={styles.header}>
        <Text style={styles.sender}>{message.senderName}</Text>
      </View>
      <Text style={styles.meta}>
        {message.roleLabel} · {formatDateTime(message.createdAt)}
        {message.editedAt ? ` · Düzenlendi ${formatEditedAt(message.editedAt)}` : ''}
      </Text>
      {showEditor ? (
        <>
          <TextInput
            testID="message-edit-input"
            style={styles.editInput}
            value={draft}
            onChangeText={setDraft}
            multiline
            textAlignVertical="top"
            editable={!saving}
            accessibilityLabel="Mesajı düzenle"
          />
          {failure !== null ? (
            <Text accessibilityRole="alert" testID="message-edit-error" style={styles.error}>
              {EDIT_FAILURE_MESSAGES[failure]}
            </Text>
          ) : null}
          <View style={styles.actions}>
            <Pressable
              onPress={() => void save()}
              disabled={saving || !canSaveEdit(message.body, draft)}
              accessibilityRole="button"
              accessibilityState={{ disabled: saving || !canSaveEdit(message.body, draft), busy: saving }}
              style={({ pressed }) => [
                styles.action,
                styles.actionPrimary,
                (saving || !canSaveEdit(message.body, draft)) && styles.actionDisabled,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.actionPrimaryText}>{saving ? 'Kaydediliyor…' : 'Kaydet'}</Text>
            </Pressable>
            <Pressable
              onPress={() => setEditing(false)}
              disabled={saving}
              accessibilityRole="button"
              style={({ pressed }) => [styles.action, pressed && styles.pressed]}
            >
              <Text style={styles.actionText}>Vazgeç</Text>
            </Pressable>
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
              style={({ pressed }) => [styles.action, styles.editButton, pressed && styles.pressed]}
            >
              <Text style={styles.actionText}>Düzenle</Text>
            </Pressable>
          ) : null}
        </>
      )}
      <AttachmentList attachments={message.attachments} imageUrls={imageUrls} />
    </View>
  );
}

// Dokunma alanı en az 44 px (erişilebilirlik; giriş ekranında da aynı kural, #46).
const MIN_TOUCH_SIZE = 48;

const styles = StyleSheet.create({
  container: { gap: 10, marginTop: 16 },
  heading: { fontSize: 16, fontWeight: '700', color: RENK.metin },
  empty: { fontSize: 13, color: RENK.ikincil },
  message: {
    gap: 6,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: RENK.kenar,
    backgroundColor: RENK.yuzey,
  },
  header: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  sender: { flexShrink: 1, fontSize: 15, fontWeight: '600', color: RENK.metin },
  meta: { fontSize: 13, color: RENK.ikincil },
  body: { fontSize: 15, color: RENK.metin },
  error: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    overflow: 'hidden',
    fontSize: 14,
    color: RENK.hata,
    backgroundColor: RENK.hataZemin,
  },
  retry: {
    minHeight: MIN_TOUCH_SIZE,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: RENK.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: { fontSize: 15, fontWeight: '600', color: RENK.metin },
  pressed: { opacity: 0.7 },
  editInput: {
    minHeight: 80,
    borderWidth: 1,
    borderColor: RENK.borderStrong,
    borderRadius: 8,
    backgroundColor: RENK.yuzey,
    color: RENK.metin,
    padding: 10,
    fontSize: 15,
  },
  actions: { flexDirection: 'row', gap: 8 },
  action: {
    minHeight: MIN_TOUCH_SIZE,
    minWidth: MIN_TOUCH_SIZE,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: RENK.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editButton: { alignSelf: 'flex-start' },
  actionPrimary: { backgroundColor: RENK.metin, borderColor: RENK.metin },
  actionDisabled: { opacity: 0.4 },
  actionText: { fontSize: 15, fontWeight: '600', color: RENK.metin },
  actionPrimaryText: { fontSize: 15, fontWeight: '600', color: RENK.zemin },
});
