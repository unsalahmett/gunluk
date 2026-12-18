import { useState } from 'react';
import { Keyboard, ScrollView, StyleSheet, View } from 'react-native';
import { uuid } from 'expo-modules-core';

import EntryImagesField from '../entry-images/EntryImagesField';
import { useEntryImageUploads, type ExistingEntryImage } from '../entry-images/use-entry-image-uploads';
import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import GlassButton from '../ui/glass/GlassButton';
import GlassField from '../ui/glass/GlassField';
import GlassView from '../ui/glass/GlassView';
import Icon from '../ui/Icon';
import ScreenTopBar from '../ui/ScreenTopBar';
import EntryKindSelector from './EntryKindSelector';
import TagField from './TagField';
import { formatToday } from './record-date';
import { kindHint } from './record-hints';
import type { RecordKind } from './record-types';
import type { NewEntry } from './save-entry';
import {
  BODY_MAX_LENGTH,
  hasContent,
  formatCount,
  isNearLimit,
  TAG_MAX_COUNT,
  TAG_MAX_LENGTH,
  tagKey,
  type SaveFailure,
  type SaveResult,
} from './record-rules';
import { useToday } from './use-today';
import Text from '../ui/AppText';

type RecordFormProps = {
  /** Üst çubuk başlığı: "Yeni kayıt" ya da "Kaydı düzenle". */
  title: string;
  /**
   * Kaydı yazar ve sonucu döner (22 · GNL-1.1-T3). Başarıda ekranı kapatmak çağıranın işidir; hatada metin ve tür
   * formda kalır, "Tekrar dene" aynı kaydı yeniden gönderir.
   * Tarih gönderilmez: kaydın tarihi her zaman bugündür (11 · GNL-1.2-T3).
   * `id` form açılınca üretilir; görseller bu kimliğin klasörüne yüklenir ve kayıt aynı kimlikle yazılır.
   * `imagePaths`: yüklenmiş görsellerin yolları, eklenme sırasıyla (25 · GNL-1.7-T2).
   * `tags`: formdaki etiket adları (41 · GNL-1.14-T2); kayıttan sonra çağıran yazar (saveEntryTags).
   */
  onSave: (record: NewEntry, tags: string[]) => Promise<SaveResult>;
  /**
   * Düzenleme (31 · GNL-1.12-T2, AC2): form kaydın kimliği, türü, metni ve görselleriyle dolu açılır; doğrulamalar
   * oluşturmadakiyle aynıdır (AC3). Tarih değişmez, kaydın kendi tarihi gösterilir. Verilmezse yeni kayıt.
   */
  initial?: {
    id: string;
    kind: RecordKind;
    body: string;
    images: readonly ExistingEntryImage[];
    /** Kaydın mevcut etiketleri (41 · GNL-1.14-T2). */
    tags?: readonly string[];
    dateLabel: string;
  };
};

const HINT = 'Ne üzerinde çalıştın, nereye kadar geldin?';

// Hata metni (tasarım sistemi §8): ne oldu + ne yapmalı; teknik terim ve kod yok.
const FAILURE_MESSAGES: Record<SaveFailure, string> = {
  offline: 'Bağlantı yok. Yazdığın metin silinmedi; bağlantın gelince tekrar dene.',
  rejected: 'Kayıt kaydedilemedi. Yazdığın metin silinmedi; biraz sonra tekrar dene.',
};

type SaveState =
  | { phase: 'idle' }
  | { phase: 'saving' }
  | { phase: 'saved' }
  | { phase: 'failed'; failure: SaveFailure };

export default function RecordForm({ title, onSave, initial }: RecordFormProps) {
  // Tür ve metin ayrı durumlardır: tür değişince yazılan metin korunur (GNL-1.3-T2 · AC4).
  const [kind, setKind] = useState<RecordKind | null>(initial?.kind ?? null);
  const [body, setBody] = useState(initial?.body ?? '');
  const [tags, setTags] = useState<string[]>(() => [...(initial?.tags ?? [])]);
  // Girdideki eklenmemiş etiket metni ve sınır uyarısı burada durur: Kaydet bekleyen metni etikete çevirir.
  const [tagText, setTagText] = useState('');
  const [tagLimitWarning, setTagLimitWarning] = useState(false);
  const [save, setSave] = useState<SaveState>({ phase: 'idle' });
  // Kaydın kimliği form açılınca üretilir: görseller kayıttan önce bu kimliğin klasörüne yüklenir ve kayıt
  // aynı kimlikle yazılır (GNL-1.5-T4, 25 · GNL-1.7-T2). Tekrar denemede de aynı kimlik gider, çift kayıt olmaz.
  // Düzenlemede kimlik kaydın kendisidir: yeni görseller aynı klasöre yüklenir.
  const [entryId] = useState(() => initial?.id ?? uuid.v4());
  const uploads = useEntryImageUploads(entryId, initial?.images);
  // Metin boşken, sınırı aşarken ve yükleme sürerken "Kaydet" bekler; görsel isteğe bağlıdır. Tür seçilmemişse düğme
  // açıktır: dokununca alanın altında "Tür seçin" uyarısı çıkar ve kayıt gitmez (canSave kuralı submit'te korunur).
  const saveDisabled = !hasContent(body) || body.length > BODY_MAX_LENGTH || uploads.pending;
  const busy = save.phase === 'saving' || save.phase === 'saved';
  const todayLabel = formatToday(useToday());
  const dateLabel = initial?.dateLabel ?? todayLabel;
  // 33 · GNL-1.4-T2: seçili türün ipucu cümlesi metin alanında soluk ipucu (placeholder) olarak görünür (AC1).
  // Değer değil placeholder olduğu için yazmaya başlayınca kaybolur (AC2) ve kayda girmez (AC3); tür değişince
  // cümle de değişir (AC4). Cümleler PO onaylı, record-hints.ts'te (39 · GNL-1.4-T1). Tür seçilmemişse ipucu yok.
  const placeholder = kind === null ? '' : kindHint(kind);
  const [kindWarning, setKindWarning] = useState(false);

  // Kaydet ve Tekrar dene aynı işi yapar: o anki tür ve metni gönderir. İş sürerken ikinci dokunuş yok sayılır.
  const submit = async () => {
    if (busy) return;
    if (kind === null) {
      setKindWarning(true);
      return;
    }
    if (!hasContent(body) || body.length > BODY_MAX_LENGTH) return;
    // Enter'a basılmadan bırakılan etiket metni sessizce kaybolmaz: geçerliyse eklenir, geçersizse kayıt durur ve
    // alandaki uyarı görünür kalır (çok uzunsa uzunluk uyarısı zaten girdiden türer, sınır doluysa limit uyarısı açılır).
    let finalTags = tags;
    const pending = tagText.trim();
    if (pending !== '') {
      if (pending.length > TAG_MAX_LENGTH) return;
      if (!tags.some((tag) => tagKey(tag) === tagKey(pending))) {
        if (tags.length >= TAG_MAX_COUNT) {
          setTagLimitWarning(true);
          return;
        }
        finalTags = [...tags, pending];
      }
      setTags(finalTags);
      setTagText('');
    }
    Keyboard.dismiss();
    setSave({ phase: 'saving' });
    const imagePaths = uploads.uploadedPaths;
    // Gönderilen dosyalar istek sürerken form kapanırsa (X ya da başarıda ekranın kapanması) silinmez: kayıt onları
    // bağlıyor olabilir. Kayıt başarısız olursa yine bağlanmamış sayılır, form kapanınca silinir.
    // Düzenlemede kayda zaten bağlı görseller bu işaretlemenin dışındadır: başarısız kayıtta da silinmez.
    const newPaths = imagePaths.filter((path) => !uploads.isExisting(path));
    uploads.markLinked(newPaths);
    const result = await onSave({ id: entryId, kind, body, imagePaths }, finalTags);
    if (!result.ok) uploads.unmarkLinked(newPaths);
    setSave(result.ok ? { phase: 'saved' } : { phase: 'failed', failure: result.failure });
  };

  const buttonLabel =
    save.phase === 'saving'
      ? 'Kaydediliyor…'
      : save.phase === 'saved'
        ? 'Kaydedildi'
        : save.phase === 'failed'
          ? 'Tekrar dene'
          : 'Kaydet';

  return (
    <View style={styles.root}>
      <ScreenTopBar
        title={title}
        backIcon="close"
        backLabel="Kapat"
        right={
          <GlassButton
            testID="record-save"
            label={buttonLabel}
            height={44}
            disabled={saveDisabled}
            busy={busy}
            icon={busy ? undefined : <Icon name="check" color={RENK.turuncuUstu} size={18} bold />}
            onPress={() => void submit()}
          />
        }
      />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        {save.phase === 'failed' ? (
          <View testID="save-error">
            <GlassView variant="flat" radius={14} style={styles.notice}>
              {save.failure === 'offline' ? <Icon name="wifi-off" color={RENK.hata} size={20} /> : null}
              <Text style={styles.noticeText}>{FAILURE_MESSAGES[save.failure]}</Text>
            </GlassView>
          </View>
        ) : null}

        <EntryKindSelector
          value={kind}
          showWarning={kindWarning}
          onChange={(next) => {
            setKind(next);
            setKindWarning(false);
          }}
        />

        <GlassField
          testID="record-body"
          label="Metin"
          accessibilityHint={HINT}
          hint={
            <Text testID="char-counter" style={isNearLimit(body.length) ? styles.counterNearLimit : undefined}>
              {formatCount(body.length)} / {formatCount(BODY_MAX_LENGTH)}
            </Text>
          }
          value={body}
          onChangeText={setBody}
          placeholder={placeholder || HINT}
          multiline
          minHeight={140}
          maxLength={BODY_MAX_LENGTH}
        />

        <TagField
          tags={tags}
          onChange={setTags}
          text={tagText}
          onTextChange={setTagText}
          limitWarning={tagLimitWarning}
          onLimitWarningChange={setTagLimitWarning}
        />

        {/* Tarih seçilmez, yalnızca bugün gösterilir; seçici ya da düzenlenebilir alan yok (11 · GNL-1.2-T3).
            Düzenlemede kaydın kendi tarihi gösterilir, o da değiştirilemez. */}
        <View testID="entry-date" accessible accessibilityLabel={`Tarih: ${dateLabel}`} style={styles.dateSection}>
          <Text style={styles.label}>Tarih</Text>
          <Text style={styles.dateValue}>{dateLabel}</Text>
        </View>

        <EntryImagesField uploads={uploads} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: 32, gap: 24 },
  label: { fontFamily: FONT.bold, fontSize: 15, lineHeight: 20, color: RENK.metin },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  noticeText: { flex: 1, fontFamily: FONT.medium, fontSize: 14, lineHeight: 20, color: RENK.metin },
  counterNearLimit: { color: RENK.hata },
  dateSection: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dateValue: { fontFamily: FONT.regular, fontSize: 16, lineHeight: 22, color: RENK.metin },
});
