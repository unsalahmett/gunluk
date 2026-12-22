import { uuid } from 'expo-modules-core';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Text, { TextInput } from '../ui/AppText';
import GlassButton from '../ui/glass/GlassButton';
import GlassView from '../ui/glass/GlassView';
import Icon from '../ui/Icon';
import type { PickedAttachment } from './attachments/attachment-types';
import AttachmentPicker from './attachments/AttachmentPicker';
import { DEFAULT_AUDIENCE } from './audience';
import { requestTypeColors } from './request-badge-colors';
import { DESCRIPTION_MAX_LENGTH, TITLE_MAX_LENGTH, type RequestType } from './request-types';
import type { SubmitFailure, SubmitInput, SubmitResult } from './submit/submit-request';

type Props = {
  /** Etkin türler (Destek, Geri bildirim; tablodan). Yüklenemediyse null, yükleniyorsa 'loading'. */
  types: RequestType[] | null | 'loading';
  onRetryTypes: () => void;
  submit: (input: SubmitInput) => Promise<SubmitResult>;
  /** Gönderildi: sayfa listeyi yeniler, Açık sayfasına geçer ve bildirimi gösterir. */
  onSubmitted: (result: { requestId: string; trackingNo: string }) => void;
};

const FAILURE_MESSAGES: Record<SubmitFailure, string> = {
  offline: 'Bağlantı yok, bağlantı gelince gönderebilirsin.',
  rejected: 'Talep gönderilemedi. Yazdıkların ve eklerin silinmedi; biraz sonra tekrar dene.',
};

/**
 * 34 · GNL-2.R2 (Eda'nın demosu, 21 Aralık) ve 33 · GNL-2.R1: Talep ve Geri Bildirimler sayfasının üstündeki
 * katlanır yazma kutusu. Kapalıyken "Ne söylemek istersin?"; dokununca tür (Destek / Geri bildirim), başlık,
 * açıklama ve isteğe bağlı ek. Kategori, proje önerisi ve "Kim görebilir?" yok (talep varsayılan görünürlükle gider).
 * Başlık ayrı alan ve ek alanı Aziz'in onayıyla (21 Aralık). Gönderim ve ek yükleme mevcut akıştan
 * (createDeviceRequestSubmitter, GNL-2.1-T6): hata olursa yazılanlar ve ekler kutuda kalır, aynı talep iki kez oluşmaz.
 */
export default function RequestComposer({ types, onRetryTypes, submit, onSubmitted }: Props) {
  const [open, setOpen] = useState(false);
  const [clientRequestId, setClientRequestId] = useState(() => uuid.v4());
  const [typeId, setTypeId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [attachments, setAttachments] = useState<PickedAttachment[]>([]);
  const [attempted, setAttempted] = useState(false);
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<SubmitFailure | null>(null);

  const typeList = Array.isArray(types) ? types : [];
  // Tür seçilmediyse ilk tür (Destek) seçili açılır; kişi tek dokunuşla değiştirir.
  const selectedTypeId = typeId ?? typeList[0]?.id ?? null;
  const selectedType = typeList.find((type) => type.id === selectedTypeId);
  const titleMissing = title.trim() === '';
  const descriptionMissing = description.trim() === '';
  const feedback = selectedType?.code === 'feedback';

  function reset() {
    setClientRequestId(uuid.v4());
    setTypeId(null);
    setTitle('');
    setDescription('');
    setAttachments([]);
    setAttempted(false);
    setFailure(null);
  }

  async function send() {
    if (sending) return;
    setAttempted(true);
    if (!selectedTypeId || titleMissing || descriptionMissing) return;
    setSending(true);
    setFailure(null);
    const result = await submit({
      clientRequestId,
      typeId: selectedTypeId,
      subtypeId: null,
      title: title.trim(),
      description: description.trim(),
      audience: DEFAULT_AUDIENCE,
      projectProposal: null,
      attachments,
    });
    setSending(false);
    if (result.ok) {
      reset();
      setOpen(false);
      onSubmitted({ requestId: result.requestId, trackingNo: result.trackingNo });
    } else {
      setFailure(result.failure);
    }
  }

  if (!open) {
    return (
      <View style={styles.wrap}>
        <Pressable
          testID="request-composer-open"
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Yeni talep ya da geri bildirim yaz"
          style={({ pressed }) => pressed && styles.pressed}
        >
          <GlassView variant="flat" radius={20} style={styles.collapsed}>
            <Text style={styles.collapsedText}>Ne söylemek istersin?</Text>
            <Icon name="pencil" color={RENK.turuncuKoyu} size={20} />
          </GlassView>
        </Pressable>
        <SlackHint />
      </View>
    );
  }

  const titleError = attempted && titleMissing;
  const descriptionError = attempted && descriptionMissing;

  return (
    <View style={styles.wrap}>
      <GlassView variant="flat" radius={20} style={styles.box}>
        {types === 'loading' ? (
          <ActivityIndicator color={RENK.metin} accessibilityLabel="Talep türleri yükleniyor" />
        ) : types === null ? (
          <Pressable onPress={onRetryTypes} accessibilityRole="button" style={styles.typesError}>
            <Text style={styles.errorText}>Talep türleri yüklenemedi. Tekrar dene.</Text>
          </Pressable>
        ) : (
          <View accessibilityRole="radiogroup" style={styles.chips} testID="request-composer-types">
            {typeList.map((type) => {
              const selected = type.id === selectedTypeId;
              const colors = requestTypeColors(type.name);
              return (
                <Pressable
                  key={type.id}
                  testID={`request-composer-type-${type.id}`}
                  onPress={() => setTypeId(type.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected, checked: selected }}
                  style={[styles.chip, selected && { backgroundColor: colors.color }]}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{type.name}</Text>
                </Pressable>
              );
            })}
          </View>
        )}

        <View style={styles.titleRow}>
          <TextInput
            testID="request-composer-title"
            value={title}
            onChangeText={setTitle}
            maxLength={TITLE_MAX_LENGTH}
            placeholder={feedback ? 'Kısaca ne söylemek istersin?' : 'Kısaca sorun ne?'}
            placeholderTextColor="#A9AFBA"
            style={styles.titleInput}
            accessibilityLabel="Başlık"
            autoFocus
          />
          <Text style={styles.counter}>{TITLE_MAX_LENGTH - title.length}</Text>
        </View>
        <TextInput
          testID="request-composer-description"
          value={description}
          onChangeText={setDescription}
          maxLength={DESCRIPTION_MAX_LENGTH}
          placeholder={
            feedback ? 'Neyi, neden değiştirelim? Beğendiğin bir şey de olabilir.' : 'Ne oldu, ne zamandan beri?'
          }
          placeholderTextColor="#A9AFBA"
          multiline
          style={styles.descriptionInput}
          accessibilityLabel="Açıklama"
        />
        {titleError || descriptionError ? (
          <Text style={styles.errorText} accessibilityRole="alert">
            {titleError && descriptionError ? 'Başlık ve açıklama zorunlu' : titleError ? 'Başlık zorunlu' : 'Açıklama zorunlu'}
          </Text>
        ) : null}

        <AttachmentPicker value={attachments} onChange={setAttachments} />

        {failure ? (
          <Text style={styles.errorText} accessibilityRole="alert" testID="request-composer-error">
            {FAILURE_MESSAGES[failure]}
          </Text>
        ) : null}

        <View style={styles.actions}>
          <Pressable
            testID="request-composer-cancel"
            onPress={() => {
              if (sending) return;
              setOpen(false);
            }}
            accessibilityRole="button"
            hitSlop={10}
            style={styles.cancel}
          >
            <Text style={styles.cancelText}>Vazgeç</Text>
          </Pressable>
          <GlassButton
            testID="request-composer-send"
            label={failure ? 'Tekrar dene' : 'Gönder'}
            accessibilityLabel={failure ? 'Tekrar dene' : 'Gönder'}
            height={44}
            busy={sending}
            disabled={sending || types === 'loading' || types === null}
            onPress={() => void send()}
            icon={<Icon name="send" color={RENK.turuncuUstu} size={18} bold />}
          />
        </View>
      </GlassView>
      <SlackHint />
    </View>
  );
}

/** 33 · GNL-2.R1: acil ekip işleri talep değil, Slack. */
function SlackHint() {
  return (
    <View style={styles.slackHint} testID="request-slack-hint">
      <Icon name="chat" color={RENK.ikincil} size={15} />
      <Text style={styles.slackHintText}>{"Acil ekip işleri için Slack'ten ekibine yaz."}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  pressed: { opacity: 0.85 },
  collapsed: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, minHeight: 52 },
  collapsedText: { flex: 1, fontFamily: FONT.medium, fontSize: 16, color: '#8C93A1' },
  box: { padding: 14, gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, minHeight: 36, borderRadius: 18, justifyContent: 'center', backgroundColor: '#F2ECE4' },
  chipText: { fontFamily: FONT.bold, fontSize: 13, color: RENK.ikincil },
  chipTextSelected: { color: RENK.yuzey },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  titleInput: { flex: 1, fontFamily: FONT.bold, fontSize: 16, color: RENK.metin, paddingVertical: 6 },
  counter: { fontFamily: FONT.medium, fontSize: 12, color: '#A9AFBA' },
  descriptionInput: {
    fontFamily: FONT.regular,
    fontSize: 15,
    lineHeight: 21,
    color: RENK.metin,
    minHeight: 72,
    textAlignVertical: 'top',
    paddingVertical: 2,
  },
  typesError: { minHeight: 36, justifyContent: 'center' },
  errorText: { fontFamily: FONT.semibold, fontSize: 13, lineHeight: 18, color: RENK.hata },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 12 },
  cancel: { paddingHorizontal: 8, paddingVertical: 10 },
  cancelText: { fontFamily: FONT.bold, fontSize: 14, color: RENK.ikincil },
  slackHint: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 6 },
  slackHintText: { flex: 1, fontFamily: FONT.medium, fontSize: 12, lineHeight: 17, color: RENK.ikincil },
});
