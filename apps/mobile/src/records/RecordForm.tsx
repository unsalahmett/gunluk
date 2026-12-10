import { useEffect, useState } from 'react';
import {
  Keyboard,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { uuid } from 'expo-modules-core';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AnaButon, UyariKutusu } from '../giris/GirisBilesenleri';
import EntryImagesField from '../entry-images/EntryImagesField';
import { useEntryImageUploads, type ExistingEntryImage } from '../entry-images/use-entry-image-uploads';
import { RENK } from '../giris/tema';
import EntryKindSelector from './EntryKindSelector';
import { formatToday } from './record-date';
import { kindHint } from './record-hints';
import type { RecordKind } from './record-types';
import type { NewEntry } from './save-entry';
import {
  BODY_MAX_LENGTH,
  canSave,
  formatCount,
  isNearLimit,
  type SaveFailure,
  type SaveResult,
} from './record-rules';
import { useToday } from './use-today';

type RecordFormProps = {
  /**
   * Kaydı yazar ve sonucu döner (22 · GNL-1.1-T3). Başarıda ekranı kapatmak çağıranın işidir; hatada metin ve tür
   * formda kalır, "Tekrar dene" aynı kaydı yeniden gönderir.
   * Tarih gönderilmez: kaydın tarihi her zaman bugündür (11 · GNL-1.2-T3).
   * `id` form açılınca üretilir; görseller bu kimliğin klasörüne yüklenir ve kayıt aynı kimlikle yazılır.
   * `imagePaths`: yüklenmiş görsellerin yolları, eklenme sırasıyla (25 · GNL-1.7-T2).
   */
  onSave: (record: NewEntry) => Promise<SaveResult>;
  /**
   * Düzenleme (31 · GNL-1.12-T2, AC2): form kaydın kimliği, türü, metni ve görselleriyle dolu açılır; doğrulamalar
   * oluşturmadakiyle aynıdır (AC3). Tarih değişmez, kaydın kendi tarihi gösterilir. Verilmezse yeni kayıt.
   */
  initial?: {
    id: string;
    kind: RecordKind;
    body: string;
    images: readonly ExistingEntryImage[];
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

export default function RecordForm({ onSave, initial }: RecordFormProps) {
  // Tür ve metin ayrı durumlardır: tür değişince yazılan metin korunur (GNL-1.3-T2 · AC4).
  const [kind, setKind] = useState<RecordKind | null>(initial?.kind ?? null);
  const [body, setBody] = useState(initial?.body ?? '');
  const [focused, setFocused] = useState(false);
  const [save, setSave] = useState<SaveState>({ phase: 'idle' });
  // Kaydın kimliği form açılınca üretilir: görseller kayıttan önce bu kimliğin klasörüne yüklenir ve kayıt
  // aynı kimlikle yazılır (GNL-1.5-T4, 25 · GNL-1.7-T2). Tekrar denemede de aynı kimlik gider, çift kayıt olmaz.
  // Düzenlemede kimlik kaydın kendisidir: yeni görseller aynı klasöre yüklenir.
  const [entryId] = useState(() => initial?.id ?? uuid.v4());
  const uploads = useEntryImageUploads(entryId, initial?.images);
  // Tür seçilmeden ve yükleme sürerken "Kaydet" bekler; görsel isteğe bağlıdır.
  const saveDisabled = !canSave(body, kind) || uploads.pending;
  const busy = save.phase === 'saving' || save.phase === 'saved';
  const todayLabel = formatToday(useToday());
  const dateLabel = initial?.dateLabel ?? todayLabel;
  // 33 · GNL-1.4-T2: seçili türün ipucu cümlesi metin alanında soluk ipucu (placeholder) olarak görünür (AC1).
  // Değer değil placeholder olduğu için yazmaya başlayınca kaybolur (AC2) ve kayda girmez (AC3); tür değişince
  // cümle de değişir (AC4). Cümleler PO onaylı, record-hints.ts'te (39 · GNL-1.4-T1). Tür seçilmemişse ipucu yok.
  const placeholder = kind === null ? '' : kindHint(kind);
  const insets = useSafeAreaInsets();
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  // Alan odaklıyken ya da doluyken 2 px koyu kenarlık, boşken 1 px belirgin kenarlık (tasarım sistemi §5.2).
  const emphasized = focused || body.length > 0;

  // Klavye yüksekliğini kendimiz okuruz (KeyboardAvoidingView konum hesabı bu ekranda şaştı).
  // Ekran alt kenara kadar uzandığı için Kaydet butonu klavyenin hemen üstüne bu yükseklikle oturur.
  // Android'de pencere klavyeyle zaten yeniden boyutlanır; orada ek boşluk verilmez.
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const showSub = Keyboard.addListener('keyboardWillShow', (event) =>
      setKeyboardHeight(event.endCoordinates.height),
    );
    const hideSub = Keyboard.addListener('keyboardWillHide', () => setKeyboardHeight(0));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const footerBottom = keyboardHeight > 0 ? keyboardHeight + 16 : insets.bottom + 16;

  // Kaydet ve Tekrar dene aynı işi yapar: o anki tür ve metni gönderir. İş sürerken ikinci dokunuş yok sayılır.
  const submit = async () => {
    if (kind === null || busy) return;
    Keyboard.dismiss();
    setSave({ phase: 'saving' });
    const imagePaths = uploads.uploadedPaths;
    // Gönderilen dosyalar istek sürerken form kapanırsa (X ya da başarıda ekranın kapanması) silinmez: kayıt onları
    // bağlıyor olabilir. Kayıt başarısız olursa yine bağlanmamış sayılır, form kapanınca silinir.
    // Düzenlemede kayda zaten bağlı görseller bu işaretlemenin dışındadır: başarısız kayıtta da silinmez.
    const newPaths = imagePaths.filter((path) => !uploads.isExisting(path));
    uploads.markLinked(newPaths);
    const result = await onSave({ id: entryId, kind, body, imagePaths });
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
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Bölümler arası 24: içerik aralığı (8) + 16. */}
        <View style={styles.kindSection}>
          <EntryKindSelector value={kind} onChange={setKind} />
        </View>

        <Text style={styles.label}>Metin</Text>
        <TextInput
          testID="record-body"
          accessibilityLabel="Metin"
          accessibilityHint={HINT}
          style={[styles.bodyInput, emphasized && styles.bodyInputActive]}
          value={body}
          onChangeText={setBody}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
                placeholder={placeholder}
          placeholderTextColor={RENK.ikincil}
          multiline
          textAlignVertical="top"
          maxLength={BODY_MAX_LENGTH}
        />
        <View style={styles.helperRow}>
          <Text style={styles.hint}>İpucu: {HINT}</Text>
          <Text
            testID="char-counter"
            style={[styles.counter, isNearLimit(body.length) && styles.counterNearLimit]}
          >
            {formatCount(body.length)} / {formatCount(BODY_MAX_LENGTH)}
          </Text>
        </View>

        {/* Tarih seçilmez, yalnızca bugün gösterilir; seçici ya da düzenlenebilir alan yok (11 · GNL-1.2-T3).
            Düzenlemede kaydın kendi tarihi gösterilir, o da değiştirilemez. */}
        <View
          testID="entry-date"
          accessible
          accessibilityLabel={`Tarih: ${dateLabel}`}
          style={styles.dateRow}
        >
          <Text style={styles.label}>Tarih</Text>
          <Text style={styles.dateValue}>{dateLabel}</Text>
        </View>

        <EntryImagesField uploads={uploads} />
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: footerBottom }]}>
        {save.phase === 'failed' ? (
          <View testID="save-error">
            <UyariKutusu>{FAILURE_MESSAGES[save.failure]}</UyariKutusu>
          </View>
        ) : null}
        <AnaButon baslik={buttonLabel} pasif={saveDisabled} mesgul={busy} onPress={() => void submit()} />
      </View>
    </View>
  );
}

// Ölçüler tasarım sisteminden: form ekranı kenarı 24, etiket–alan arası 8, alan yarıçapı 8,
// etiket 14/700, gövde 15/22, yardımcı metin 13/600.
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: RENK.zemin },
  content: { padding: 24, gap: 8 },
  kindSection: { marginBottom: 16 },
  label: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
    color: RENK.metin,
  },
  // Kenarlık 1 → 2 px olurken içerik kaymasın diye iç boşluk 1 px azalır.
  // Tasarımdaki başlangıç yüksekliği 92; metin uzadıkça alan büyür.
  bodyInput: {
    minHeight: 92,
    borderWidth: 1,
    borderColor: RENK.borderStrong,
    borderRadius: 8,
    backgroundColor: RENK.yuzey,
    color: RENK.metin,
    padding: 15,
    fontSize: 15,
    lineHeight: 22,
  },
  bodyInputActive: {
    borderWidth: 2,
    borderColor: RENK.metin,
    padding: 14,
  },
  helperRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  hint: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    color: RENK.ikincil,
  },
  counter: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    color: RENK.ikincil,
    fontVariant: ['tabular-nums'],
  },
  counterNearLimit: { color: RENK.hata },
  // Bölümler arası 24: içerik aralığı (8) + 16.
  dateRow: {
    marginTop: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dateValue: {
    fontSize: 15,
    lineHeight: 22,
    color: RENK.metin,
  },
  footer: {
    paddingHorizontal: 24,
    paddingTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: RENK.kenar,
  },
});
