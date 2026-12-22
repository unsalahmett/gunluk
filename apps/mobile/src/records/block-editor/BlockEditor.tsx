import { useCameraPermissions } from 'expo-camera';
import { uuid } from 'expo-modules-core';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Image,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type ScrollViewInstance,
  type TextInputInstance,
  type TextInputKeyPressEvent,
  type TextInputSelectionChangeEvent,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { getCameraAccess } from '../../camera/camera-access';
import CameraCapture, { type CapturedPhoto } from '../../camera/CameraCapture';
import CameraPermissionNotice from '../../camera/CameraPermissionNotice';
import CaptureReview from '../../camera/CaptureReview';
import { useImageLimits } from '../../camera/use-image-limits';
import { useReducedMotion } from '../../lib/use-reduced-motion';
import { useEntryImageUploads, type ExistingEntryImage } from '../../entry-images/use-entry-image-uploads';
import { RENK } from '../../giris/tema';
import { FONT } from '../../theme/fonts';
import Text from '../../ui/AppText';
import GlassButton from '../../ui/glass/GlassButton';
import GlassView from '../../ui/glass/GlassView';
import Icon from '../../ui/Icon';
import { showToast } from '../../ui/toast';
import { KIND_STYLES } from '../EntryKindBadge';
import { MONTHS, WEEKDAYS } from '../record-date';
import { kindHint } from '../record-hints';
import { kindLabel } from '../record-labels';
import { BODY_MAX_LENGTH, formatCount, hasContent, isNearLimit, type SaveFailure, type SaveResult } from '../record-rules';
import { kindGroupOf, PICKABLE_KINDS, type PickableKind, type RecordKind } from '../record-types';
import EditorImage from './EditorImage';
import FormatToolbar from './FormatToolbar';
import GainField from './GainField';
import { bodyOfBlocks, fromStoredBlocks, toStoredBlocks, type EditorBlock, type StoredBlock } from './blocks-json';
import { draftHasContent, type Draft, type DraftBlock } from './draft-data';
import { clearDraft, saveDraft } from './draft-store';
import type { ImageFilter } from './image-filters';
import { runStyle } from './run-style';
import ImageEditSheet, { type EditedImage } from './ImageEditSheet';
import { KIND_STEP } from './kind-step';
import KindStep from './KindStep';
import SavedCelebration from './SavedCelebration';
import {
  applyTextChange,
  commonMarks,
  EMPTY_TEXT,
  plainText,
  runs,
  setUnderline,
  toggleMark,
  type Marks,
  type RichText,
  type ToggleMark,
} from './rich-text';

/** Bir kayda eklenebilecek en çok görsel. Yerel prototip: canlı formda sınır veritabanındaki entry_max_images ayarıdır. */
export const MAX_IMAGES_PER_ENTRY = 10;
/** Başlık sınırı: gunluk.entries.title en çok 120 karakter (divizyon-veri). */
const TITLE_MAX_LENGTH = 120;

type TextBlock = { id: string; type: 'text'; value: RichText };
// uploadKey: görselin yükleme listesindeki anahtarı (useEntryImageUploads); kayda bu sırayla bağlanır. Yalnız taslaktan
// gelen görselde bir süre boştur: görsel sınırları okununca yüklenir.
type ImageBlock = {
  id: string;
  type: 'image';
  uri: string;
  width: number;
  height: number;
  uploadKey?: number;
  filter?: ImageFilter;
};
type Block = TextBlock | ImageBlock;

let nextId = 0;
const newId = () => `b${++nextId}`;
const textBlock = (value: RichText = EMPTY_TEXT): TextBlock => ({ id: newId(), type: 'text', value });

/** Taslaktaki blokları editör bloklarına çevirir (kimlikler yeniden verilir). */
function blocksFromDraft(draft: Draft): Block[] {
  return draft.blocks.map((block): Block => ({ id: newId(), ...block }));
}

function draftBlocksOf(blocks: readonly Block[]): DraftBlock[] {
  return blocks.map((block) =>
    block.type === 'text'
      ? { type: 'text', value: block.value }
      : { type: 'image', uri: block.uri, width: block.width, height: block.height },
  );
}

type Unsaved = Pick<Draft, 'title' | 'gain' | 'kind'> & { blocks: readonly Block[] };

/** Kaydedilmeden kapanan editörün içeriğini saklar. Boş içerik saklanmaz; taslaktan açılıp boşaltıldıysa taslak silinir. */
function keepDraft(userId: string, { blocks, ...rest }: Unsaved, resumed: boolean) {
  const draft: Draft = { ...rest, blocks: draftBlocksOf(blocks), savedAt: new Date().toISOString() };
  if (!draftHasContent(draft)) {
    if (resumed) clearDraft(userId).catch((error: unknown) => console.error('Taslak silinemedi', error));
    return;
  }
  saveDraft(userId, draft)
    .then(() => showToast('Yazdıklarını sakladık; kaldığın yerden devam edersin.'))
    .catch((error: unknown) => {
      console.error('Taslak saklanamadı', error);
      showToast('Yazdıkların saklanamadı.');
    });
}

function whenLabel(date: Date = new Date()): { weekday: string; dayMonth: string; time: string } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const pick = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  const year = pick('year');
  const month = pick('month');
  const day = pick('day');
  const pad = (value: number) => String(value).padStart(2, '0');
  return {
    weekday: WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()],
    dayMonth: `${day} ${MONTHS[month - 1]}`,
    time: `${pad(pick('hour'))}:${pad(pick('minute'))}`,
  };
}

/** Editörün kaydettiği kayıt: body bloklardan üretilir; imagePaths blokların görsel sırasıyla aynıdır (blocks'taki position). */
export type EditorEntry = {
  id: string;
  kind: RecordKind;
  title: string;
  /** Kazanım; boşsa kayda yazılmaz. */
  gain: string;
  body: string;
  blocks: StoredBlock[];
  imagePaths: string[];
};

/** Düzenleme modu: mevcut kayıt editörde açılır ve gerçekten kaydedilir (update_entry). */
export type BlockEditorEdit = {
  id: string;
  kind: RecordKind;
  title: string | null;
  gain: string | null;
  body: string;
  /** Kaydın saklanan blokları (gunluk.entries.blocks); yoksa ya da okunamıyorsa düz metin ve görsellerle açılır. */
  blocks: unknown;
  images: ExistingEntryImage[];
  createdAt: string;
  onSave: (entry: EditorEntry) => Promise<SaveResult>;
};

type Props = {
  edit?: BlockEditorEdit;
  /** Yeni kayıt: kaydı yazar. Başarıda kutlama görünür, ardından `onCreated` çağrılır. */
  onCreate?: (entry: EditorEntry) => Promise<SaveResult>;
  onCreated?: () => void;
  /** Yeni kayıt, "Son kaldığın nokta"dan: editör bu taslakla açılır (R · T-06). */
  draft?: Draft | null;
  /** Yeni kayıtta kaydetmeden çıkılınca taslağın saklanacağı kişi. */
  draftUserId?: string | null;
};

const FAILURE_MESSAGES: Record<SaveFailure, string> = {
  offline: 'İnternet gitti ama yazdıkların duruyor. Bağlantı gelince tekrar dene.',
  rejected: 'Kayıt kaydedilemedi. Yazdığın metin silinmedi; biraz sonra tekrar dene.',
};

/**
 * Blok tabanlı kayıt editörü (10 · GNL-1.1-T2, PO kararı 21 Aralık): üstte tarih-saat ve kaydet; başlık ve sıralı yazı/görsel
 * blokları; yazı kalın, italik, renkli alt çizgi ve üstü çizili biçimlenir, fotoğraf imlecin olduğu yere girer. Kayıt
 * gunluk.entries'e başlık, bloklar (jsonb) ve bloklardan üretilen düz metinle (body) yazılır; yeni kayıtta tür adımı önce gelir.
 * Görsel filtresi karara dahil değil: filtre seçeneği kapalı.
 */
export default function BlockEditor({ edit, onCreate, onCreated, draft, draftUserId = null }: Props = {}) {
  const insets = useSafeAreaInsets();
  const [now] = useState(() => whenLabel(edit ? new Date(edit.createdAt) : new Date()));
  const [title, setTitle] = useState(edit?.title ?? draft?.title ?? '');
  const [gain, setGain] = useState(edit?.gain ?? draft?.gain ?? '');
  // Görseller kaydın klasörüne yüklenir (yeni kayıtta form açılınca üretilen kimlikle); düzenlemede kayda bağlı olanlar yüklenmiş başlar.
  const [entryId] = useState(() => edit?.id ?? uuid.v4());
  const uploads = useEntryImageUploads(entryId, edit?.images);
  const { limits, failed: limitsFailed, reload: reloadLimits } = useImageLimits();
  const [blocks, setBlocks] = useState<Block[]>(() => {
    if (!edit) return draft ? blocksFromDraft(draft) : [textBlock()];
    // Bloklar okunabiliyorsa görseller yerlerinde; değilse eski biçim: düz metin, altında görseller (okunamayan blok kayıtta kalır,
    // kaydedince düz metinden yeniden üretilir).
    const stored = fromStoredBlocks(edit.blocks, uploads.images.length);
    if (stored === null) {
      return [
        textBlock(plainText(edit.body)),
        ...uploads.images.map(
          (image): ImageBlock => ({ id: newId(), type: 'image', uri: image.sourceUri, width: 0, height: 0, uploadKey: image.key }),
        ),
        ...(uploads.images.length > 0 ? [textBlock()] : []),
      ];
    }
    const placed = new Set<number>();
    const result: Block[] = [];
    for (const block of stored) {
      if (block.type === 'text') {
        result.push({ id: newId(), type: 'text', value: block.value });
        continue;
      }
      const image = uploads.images[block.position - 1];
      if (!image || placed.has(block.position)) continue;
      placed.add(block.position);
      result.push({ id: newId(), type: 'image', uri: image.sourceUri, width: 0, height: 0, uploadKey: image.key });
    }
    // Bloklarda yeri olmayan görsel sona eklenir; görsel kaybolmaz.
    uploads.images.forEach((image, index) => {
      if (placed.has(index + 1)) return;
      result.push({ id: newId(), type: 'image', uri: image.sourceUri, width: 0, height: 0, uploadKey: image.key });
    });
    return result.length > 0 ? result : [textBlock()];
  });
  // Ekranda üç tür (task 11): eski Anı / Öğrenme kayıtları gruplarının çipiyle seçili açılır.
  const initialKind = edit?.kind ?? draft?.kind ?? null;
  const [kind, setKind] = useState<RecordKind | null>(initialKind === null ? null : kindGroupOf(initialKind));
  // Yeni kayıt iki adımlı (task 12): önce tür, sonra yazma. Düzenlemede ve türü seçilmiş taslakta doğrudan yazmaya açılır.
  const [step, setStep] = useState<'kind' | 'write'>(initialKind !== null ? 'write' : 'kind');
  const [celebrating, setCelebrating] = useState(false);
  const [save, setSave] = useState<{ phase: 'idle' | 'saving' | 'saved' } | { phase: 'failed'; failure: SaveFailure }>({
    phase: 'idle',
  });
  const [kindWarning, setKindWarning] = useState(false);
  const kindScrollRef = useRef<ScrollViewInstance>(null);
  // Görsel düzenleyicide açık olan blok (kırp, döndür, filtre).
  const [editingId, setEditingId] = useState<string | null>(null);
  const [kindScrolled, setKindScrolled] = useState(false);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  // Seçim yokken düğmeye basılırsa biçim sonraki yazılacak harflere uygulanır.
  const [typing, setTyping] = useState<Marks | null>(null);
  const [keyboard, setKeyboard] = useState(0);
  const inputs = useRef(new Map<string, TextInputInstance>());

  const pendingFocus = useRef<string | null>(null);

  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (event) =>
      setKeyboard(event.endCoordinates.height),
    );
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboard(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  // Düzenleme: kayda bağlı görsellerin boyutu bilinmez; oranı doğru çizmek için bir kez okunur.
  useEffect(() => {
    blocks.forEach((block) => {
      if (block.type !== 'image' || block.width > 0) return;
      Image.getSize(
        block.uri,
        (width, height) =>
          setBlocks((current) => current.map((item) => (item.id === block.id && item.type === 'image' ? { ...item, width, height } : item))),
        () => undefined,
      );
    });
    // Yalnız açılışta: sonradan eklenen görsellerin boyutu seçiciden gelir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Yeni açılan yazı bloğuna imleç taşınır (görsel eklendikten ya da blok bölündükten sonra).
  useEffect(() => {
    const id = pendingFocus.current;
    if (id === null) return;
    pendingFocus.current = null;
    inputs.current.get(id)?.focus();
  }, [blocks]);

  // Düzenlemede sınıra uymadığı için yükleme listesinden düşen görselin bloğu da görünmez.
  const uploadByKey = new Map(uploads.images.map((image) => [image.key, image] as const));
  // Taslaktan gelip yüklenmeyi bekleyen görsel (uploadKey yok) görünür; o sürede Kaydet kapalıdır.
  const shown = blocks.filter((block) => block.type !== 'image' || block.uploadKey === undefined || uploadByKey.has(block.uploadKey));
  const imagesWaiting = shown.some((block) => block.type === 'image' && block.uploadKey === undefined);

  // Taslak (R · T-06): yeni kayıttan kaydetmeden çıkılınca (✕, geri hareketi) yazılanlar telefonda saklanır. Kaydetme
  // sürerken çıkılırsa sonuç beklenir: yalnız başarısız olursa saklanır (yazılmış kayıt taslak olarak geri gelmez).
  const latest = useRef<Unsaved>({ title, gain, kind, blocks: shown });
  useEffect(() => {
    latest.current = { title, gain, kind, blocks: shown };
  });
  const saveState = useRef<'open' | 'saving' | 'saved'>('open');
  const closed = useRef(false);
  const isNew = !edit;
  const resumed = !!draft;
  useEffect(() => {
    if (!isNew || draftUserId === null) return;
    closed.current = false;
    return () => {
      closed.current = true;
      if (saveState.current === 'open') keepDraft(draftUserId, latest.current, resumed);
    };
  }, [isNew, resumed, draftUserId]);

  // Taslağın görselleri sınırlar okununca yeni kaydın klasörüne yüklenir (önceki yüklemeler çıkışta silinmişti).
  const { add: addUpload } = uploads;
  useEffect(() => {
    if (!limits) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      const keys = new Map<string, number>();
      for (const block of latest.current.blocks) {
        if (block.type === 'image' && block.uploadKey === undefined) keys.set(block.id, addUpload(block.uri, limits));
      }
      if (keys.size === 0) return;
      setBlocks((current) =>
        current.map((block) => (block.type === 'image' && keys.has(block.id) ? { ...block, uploadKey: keys.get(block.id) } : block)),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [limits, addUpload]);

  const maxImages = limits?.maxImages ?? MAX_IMAGES_PER_ENTRY;
  const imageCount = shown.filter((block) => block.type === 'image').length;
  const focused = blocks.find((block): block is TextBlock => block.type === 'text' && block.id === focusedId) ?? null;
  const activeMarks = typing ?? (focused ? commonMarks(focused.value, selection.start, selection.end) : commonMarks(EMPTY_TEXT, 0, 0));

  const updateText = (id: string, change: (value: RichText) => RichText) =>
    setBlocks((current) => current.map((block) => (block.id === id && block.type === 'text' ? { ...block, value: change(block.value) } : block)));

  const toggle = (mark: ToggleMark) => {
    if (!focused) return;
    if (selection.start === selection.end) setTyping({ ...activeMarks, [mark]: !activeMarks[mark] });
    else updateText(focused.id, (value) => toggleMark(value, selection.start, selection.end, mark));
  };

  const underline = (color: string) => {
    if (!focused) return;
    if (selection.start === selection.end) setTyping({ ...activeMarks, underline: activeMarks.underline === color ? null : color });
    else updateText(focused.id, (value) => setUnderline(value, selection.start, selection.end, color));
  };

  // Fotoğraf yalnız kameradan çekilir; galeriden seçim yok (Sueda'nın 20 Aralık kararı: "fotoğraf çek olacak").
  const [, requestCameraPermission, getCameraPermission] = useCameraPermissions();
  const [camera, setCamera] = useState<'none' | 'camera' | 'notice'>('none');
  const [pendingPhoto, setPendingPhoto] = useState<CapturedPhoto | null>(null);
  const reducedMotion = useReducedMotion();

  const openCamera = async () => {
    if (maxImages - imageCount <= 0) return;
    if (!limits) {
      showToast('Görsel ayarları okunamadı. Biraz sonra tekrar dene.');
      return;
    }
    try {
      let access = getCameraAccess(await getCameraPermission());
      if (access === 'requestable') access = getCameraAccess(await requestCameraPermission());
      setCamera(access === 'granted' ? 'camera' : 'notice');
    } catch (error) {
      console.error('Kamera açılamadı', error);
      showToast('Kamera açılamadı. Tekrar dener misin?');
    }
  };

  const closeCamera = () => {
    setPendingPhoto(null);
    setCamera('none');
  };

  // Çekilen fotoğraf imlecin olduğu yere girer: yazı imleçten bölünür, fotoğrafın altında kalan yazıyla yeni blok açılır.
  const addPhoto = (photo: CapturedPhoto) => {
    if (maxImages - imageCount <= 0) return;
    const images: ImageBlock[] = [
      {
        id: newId(),
        type: 'image',
        uri: photo.uri,
        width: photo.width,
        height: photo.height,
        // Düzenlemede fotoğraf eklenir eklenmez yüklenmeye başlar (küçültülür, JPG'ye çevrilir, konum verisi düşer).
        uploadKey: limits ? uploads.add(photo.uri, limits) : undefined,
      },
    ];
    setEditingId(images[0].id);
    setBlocks((current) => {
      const at = focusedId ? current.findIndex((block) => block.id === focusedId) : -1;
      const target = at >= 0 ? current[at] : null;
      if (target && target.type === 'text') {
        const cut = selection.end;
        const before: TextBlock = { ...target, value: { text: target.value.text.slice(0, cut), marks: target.value.marks.slice(0, cut) } };
        const after = textBlock({ text: target.value.text.slice(cut), marks: target.value.marks.slice(cut) });
        pendingFocus.current = after.id;
        return [...current.slice(0, at), before, ...images, after, ...current.slice(at + 1)];
      }
      const after = textBlock();
      pendingFocus.current = after.id;
      return [...current, ...images, after];
    });
  };

  // Görsel kaldırılınca iki yanındaki yazı blokları birleşir.
  const removeImage = (id: string) => {
    const target = blocks.find((block) => block.id === id);
    if (target?.type === 'image' && target.uploadKey !== undefined) uploads.remove(target.uploadKey);
    setBlocks((current) => {
      const at = current.findIndex((block) => block.id === id);
      const prev = current[at - 1];
      const next = current[at + 1];
      if (prev?.type === 'text' && next?.type === 'text') {
        const joiner = prev.value.text && next.value.text ? plainText('\n') : EMPTY_TEXT;
        const merged: TextBlock = {
          ...prev,
          value: {
            text: prev.value.text + joiner.text + next.value.text,
            marks: [...prev.value.marks, ...joiner.marks, ...next.value.marks],
          },
        };
        return [...current.slice(0, at - 1), merged, ...current.slice(at + 2)];
      }
      return current.filter((block) => block.id !== id);
    });
  };

  // Boş yazı bloğunda geri silme: üstteki görsel kaldırılır (blok birleşir).
  const onKeyPress = (block: TextBlock, event: TextInputKeyPressEvent) => {
    if (event.nativeEvent.key !== 'Backspace' || selection.start !== 0 || selection.end !== 0) return;
    const at = blocks.findIndex((item) => item.id === block.id);
    const prev = blocks[at - 1];
    if (prev?.type === 'image') removeImage(prev.id);
  };

  const onSelect = (block: TextBlock, event: TextInputSelectionChangeEvent) => {
    const next = event.nativeEvent.selection;
    // İmleç yazarken bir harf ilerler; başka yere dokunulunca bekleyen biçim bırakılır.
    if (next.start !== next.end || Math.abs(next.start - selection.start) > 1 || block.id !== focusedId) setTyping(null);
    setSelection(next);
  };

  const imageLimitReached = imageCount >= maxImages;
  // Görsellerin sırası (ekran okuyucu etiketi için).
  const imagePositions = new Map(
    shown.filter((block) => block.type === 'image').map((block, index) => [block.id, index + 1] as const),
  );

  // Kayıt: görseller editördeki sırayla bağlanır; bloklar yalnız yüklenmiş görselleri taşır (yüklenmeyen görsel kayda girmez).
  // body bloklardan üretilir (arama, panel ve kartlar onu kullanır).
  const imagePaths: string[] = [];
  const savedBlocks: EditorBlock[] = shown.flatMap((block): EditorBlock[] => {
    if (block.type === 'text') return [{ type: 'text', value: block.value }];
    const image = block.uploadKey !== undefined ? uploadByKey.get(block.uploadKey) : undefined;
    if (!image || image.status !== 'uploaded') return [];
    imagePaths.push(image.storagePath);
    return [{ type: 'image', position: imagePaths.length }];
  });
  const body = bodyOfBlocks(savedBlocks);
  const busy = save.phase === 'saving' || save.phase === 'saved';
  // Karakter sınırı (2.000) yeni kayıtta da düzenlemede de geçerli: sayaç yazdıkça güncellenir, sınırda uyarı çıkar.
  const overLimit = body.length > BODY_MAX_LENGTH;
  const saveDisabled = !hasContent(body) || overLimit || uploads.pending || imagesWaiting;
  // Sert sınır: 2.001. karakter yazılamaz. Her yazı bloğunun maxLength'i kendi uzunluğu + kalan hak; boş bir blok yazılınca
  // kayıtta araya boş satır (2 karakter) gireceği için onun payı da düşülür. Yapıştırılan metin sığdığı kadar girer.
  const remaining = Math.max(0, BODY_MAX_LENGTH - body.length);
  const blockMaxLength = (text: string) => text.length + (hasContent(text) || body.length === 0 ? remaining : Math.max(0, remaining - 2));
  const atLimit = body.length >= BODY_MAX_LENGTH;
  const counterStyle = [styles.counter, atLimit ? styles.counterOver : isNearLimit(body.length) ? styles.counterNear : null];
  const counterLabel = `${formatCount(body.length)} / ${formatCount(BODY_MAX_LENGTH)}`;
  const counterA11y = `${body.length} karakter, en çok ${BODY_MAX_LENGTH}`;
  const submit = async () => {
    if (busy) return;
    if (kind === null) {
      // Yeni kayıtta tür ekranına dönülür; düzenlemede çiplerin üstünde uyarı çıkar.
      if (edit) setKindWarning(true);
      else setStep('kind');
      return;
    }
    if (saveDisabled) return;
    Keyboard.dismiss();
    setSave({ phase: 'saving' });
    saveState.current = 'saving';
    const newPaths = imagePaths.filter((path) => !uploads.isExisting(path));
    uploads.markLinked(newPaths);
    // Grup değişmediyse kaydın veritabanındaki eski değeri korunur (memory → interaction'a sessizce dönmesin).
    const savedKind = edit && kindGroupOf(edit.kind) === kind ? edit.kind : kind;
    const entry: EditorEntry = { id: entryId, kind: savedKind, title: title.trim(), gain: gain.trim(), body, blocks: toStoredBlocks(savedBlocks), imagePaths };
    const save = edit ? edit.onSave : onCreate;
    const result = save ? await save(entry) : ({ ok: false, failure: 'rejected' } as const);
    if (!result.ok) uploads.unmarkLinked(newPaths);
    saveState.current = result.ok ? 'saved' : 'open';
    if (!edit && draftUserId !== null) {
      if (result.ok) clearDraft(draftUserId).catch((error: unknown) => console.error('Taslak silinemedi', error));
      else if (closed.current) keepDraft(draftUserId, latest.current, resumed);
    }
    setSave(result.ok ? { phase: 'saved' } : { phase: 'failed', failure: result.failure });
    // Yeni kayıtta kutlama görünür; kapanışı `onCreated` yapar. Düzenlemede ekran kendi kapanır.
    if (result.ok && !edit) setCelebrating(true);
  };
  const failed = save.phase === 'failed';

  const editingBlock = blocks.find((block): block is ImageBlock => block.id === editingId && block.type === 'image') ?? null;
  // Düzenleyiciden dönen görsel bloğun yerine geçer. Düzenlemede eski yükleme kaldırılır, yeni dosya yüklenir.
  const applyEdit = (edited: EditedImage) => {
    const target = editingBlock;
    setEditingId(null);
    if (!target) return;
    const changedFile = edited.uri !== target.uri;
    let uploadKey = target.uploadKey;
    if (changedFile && limits) {
      if (target.uploadKey !== undefined) uploads.remove(target.uploadKey);
      uploadKey = uploads.add(edited.uri, limits);
    }
    setBlocks((current) =>
      current.map((block) =>
        block.id === target.id && block.type === 'image'
          ? { ...block, uri: edited.uri, width: edited.width, height: edited.height, filter: edited.filter, uploadKey }
          : block,
      ),
    );
  };

  return (
    <View style={styles.root}>
      {/* Üst çubuk: kapat · tarih ve saat (başlık yerine kaydın zamanı) · kaydet. Üçü tek satırda, dengeli. */}
      <View style={styles.topBar}>
        <GlassButton
          testID="top-bar-back"
          variant="clear"
          height={44}
          accessibilityLabel="Kapat"
          onPress={() => router.back()}
          icon={<Icon name="close" color={RENK.metin} size={20} />}
          style={styles.round}
        />
        <View style={styles.when} accessible accessibilityRole="header" accessibilityLabel={`${edit ? 'Kaydı düzenle' : 'Yeni kayıt'}, ${now.dayMonth} ${now.weekday}, saat ${now.time}`}>
          <Text style={styles.dateLine} numberOfLines={1}>
            {now.dayMonth} <Text style={styles.weekday}>{now.weekday}</Text>
          </Text>
          <Text style={styles.timeLine}>{edit ? `${now.time} · Düzenleniyor` : now.time}</Text>
        </View>
        {!edit && step === 'kind' ? (
          <View style={styles.round} />
        ) : failed ? (
          <GlassButton testID="editor-save" height={44} label="Tekrar dene" onPress={() => void submit()} busy={busy} />
        ) : (
          <GlassButton
            testID="editor-save"
            height={44}
            accessibilityLabel="Kaydet"
            icon={<Icon name="check" color={RENK.turuncuUstu} size={20} bold />}
            onPress={() => void submit()}
            busy={busy}
            disabled={saveDisabled}
            style={styles.round}
          />
        )}
      </View>

      {!edit && step === 'kind' ? (
        <KindStep
          value={kind === null ? null : kindGroupOf(kind)}
          onPick={(picked: PickableKind) => {
            setKind(picked);
            setKindWarning(false);
            setStep('write');
          }}
        />
      ) : (
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: keyboard + 120 }]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        {/* Tür seçimi açılır menü yerine yan yana çipler: seçenekler görünür, tek dokunuşla seçilir. */}
        {failed ? (
          <Text style={styles.failure} accessibilityRole="alert">
            {FAILURE_MESSAGES[save.failure]}
          </Text>
        ) : null}
        {!edit && kind !== null ? (
          // Yazma adımı (task 12): seçilen tür ve türe özel soru; "Değiştir" tür ekranına döner, yazılanlar kalır.
          <View style={styles.pickedKind}>
            <View style={styles.pickedRow}>
              <View style={[styles.pickedBadge, { backgroundColor: KIND_STYLES[kind].background }]}>
                <Icon name={KIND_STYLES[kind].icon} color={KIND_STYLES[kind].color} size={13} bold />
                <Text style={[styles.pickedLabel, { color: KIND_STYLES[kind].color }]}>{kindLabel(kind)}</Text>
              </View>
              <Pressable testID="editor-change-kind" onPress={() => setStep('kind')} accessibilityRole="button" hitSlop={10}>
                <Text style={styles.changeKind}>Değiştir</Text>
              </Pressable>
            </View>
            <Text style={styles.question}>{KIND_STEP[kindGroupOf(kind)].question}</Text>
          </View>
        ) : (
        <ScrollView
          ref={kindScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.kindScroll}
          contentContainerStyle={styles.kindRow}
          keyboardShouldPersistTaps="handled"
          accessibilityRole="radiogroup"
          accessibilityLabel="Kayıt türü"
        >
          {PICKABLE_KINDS.map((value) => {
            const tone = KIND_STYLES[value];
            const active = kind === value;
            return (
              <Pressable
                key={value}
                testID={`editor-kind-${value}`}
                onPress={() => {
                  setKind(active ? null : value);
                  setKindWarning(false);
                }}
                // Düzenlemede seçili tür ekranın dışında kalmasın: çip yerleşince sıra ona kayar (yalnız ilk açılışta).
                onLayout={(event) => {
                  if (!edit || kindScrolled || value !== kindGroupOf(edit.kind)) return;
                  setKindScrolled(true);
                  const x = Math.max(0, event.nativeEvent.layout.x - 20);
                  // Sıra ilk çizimde henüz kaydırılamaz; bir kare sonra kaydırılır.
                  requestAnimationFrame(() => kindScrollRef.current?.scrollTo({ x, animated: false }));
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                style={[styles.kindChip, active && { backgroundColor: tone.background, borderColor: tone.color }]}
              >
                <View style={[styles.kindIcon, { backgroundColor: active ? '#FFFFFF' : tone.background }]}>
                  <Icon name={tone.icon} color={tone.color} size={12} bold />
                </View>
                <Text style={[styles.kindText, active && { color: tone.color, fontFamily: FONT.bold }]}>{kindLabel(value)}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        )}
        {kindWarning ? <Text style={styles.kindWarning}>Tür seç</Text> : null}

        <TextInput
          testID="editor-title"
          value={title}
          onChangeText={setTitle}
          placeholder="Başlık"
          placeholderTextColor="#B8BDC9"
          style={styles.title}
          multiline
          submitBehavior="blurAndSubmit"
          onSubmitEditing={() => {
            const first = blocks.find((block) => block.type === 'text');
            if (first) inputs.current.get(first.id)?.focus();
          }}
          onFocus={() => setFocusedId(null)}
          maxLength={TITLE_MAX_LENGTH}
        />

        {shown.map((block, index) => {
          if (block.type === 'image') {
            const upload = block.uploadKey !== undefined ? uploadByKey.get(block.uploadKey) : undefined;
            return (
              <EditorImage
                key={block.id}
                uri={block.uri}
                width={block.width}
                height={block.height}
                position={imagePositions.get(block.id) ?? 0}
                onRemove={() => removeImage(block.id)}
                status={upload?.status}
                progress={upload?.progress}
                onRetry={upload ? () => uploads.retry(upload.key) : undefined}
                filter={block.filter}
                onEdit={() => setEditingId(block.id)}
              />
            );
          }
          const isFirst = index === 0;
          return (
            <TextInput
              key={block.id}
              ref={(input) => {
                if (input) inputs.current.set(block.id, input);
                else inputs.current.delete(block.id);
              }}
              multiline
              scrollEnabled={false}
              maxLength={blockMaxLength(block.value.text)}
              placeholder={isFirst ? (kind ? kindHint(kind) : 'Bugün neler oldu?') : 'Yazmaya devam et…'}
              placeholderTextColor="#B8BDC9"
              style={styles.body}
              onFocus={() => {
                setFocusedId(block.id);
                setTyping(null);
              }}
              onSelectionChange={(event) => onSelect(block, event)}
              onKeyPress={(event) => onKeyPress(block, event)}
              onChangeText={(next) => {
                updateText(block.id, (value) => applyTextChange(value, next, block.id === focusedId ? typing : null));
              }}
            >
              {runs(block.value).map((run, runIndex) => (
                <Text key={runIndex} style={runStyle(run.marks)}>
                  {run.text}
                </Text>
              ))}
            </TextInput>
          );
        })}

        {/* Yazarken sayaç klavyenin altında kalmasın diye biçim çubuğunun üstüne taşınır; burada yalnız yazı odakta değilken. */}
        {focused ? null : (
          <Text testID="editor-char-counter" accessibilityLabel={counterA11y} style={[counterStyle, styles.counterInline]}>
            {counterLabel}
          </Text>
        )}

        {/* Fotoğraf çekme yazının akışında: içeriğin sonunda; yazarken araç çubuğundan imlecin olduğu yere. */}
        <Pressable
          testID="editor-add-image"
          onPress={() => void openCamera()}
          disabled={imageLimitReached}
          accessibilityRole="button"
          accessibilityLabel={`Fotoğraf çek, ${imageCount} / ${maxImages}`}
          accessibilityState={{ disabled: imageLimitReached }}
          style={({ pressed }) => [styles.addInline, imageLimitReached && styles.disabled, pressed && styles.pressed]}
        >
          <View style={styles.addIcon}>
            <Icon name="camera" color={RENK.metin} size={18} />
          </View>
          <Text style={styles.addText}>{imageLimitReached ? 'Fotoğraf sınırına ulaştın' : 'Fotoğraf çek'}</Text>
          <Text style={styles.addCount}>
            {imageCount}/{maxImages}
          </Text>
        </Pressable>
        {/* Kazanım (R · T-09): yeni kayıtta ve düzenlemede; Deneyim ve öğrenme türünde açık ve vurgulu. */}
        {kind !== null ? (
          <GainField value={gain} onChange={setGain} emphasized={kindGroupOf(kind) === 'experience'} onFocus={() => setFocusedId(null)} />
        ) : null}
        {uploads.notice ? <Text style={styles.notice}>{uploads.notice}</Text> : null}
        {imagesWaiting && limitsFailed ? (
          <Pressable testID="editor-images-retry" onPress={() => void reloadLimits()} accessibilityRole="button" hitSlop={10}>
            <Text style={styles.notice}>
              Taslaktaki görseller yüklenemedi. <Text style={styles.changeKind}>Tekrar dene</Text>
            </Text>
          </Pressable>
        ) : null}
        {/* Yazarken sınır aşılamaz; aşım yalnız blok bölünüp araya boş satır girince olabilir, o zaman Kaydet kapanır. */}
        {overLimit ? (
          <Text testID="editor-limit-warning" accessibilityLiveRegion="polite" style={styles.notice}>
            Metin en çok {formatCount(BODY_MAX_LENGTH)} karakter olabilir. {formatCount(body.length - BODY_MAX_LENGTH)} karakter
            fazla; kaydetmek için kısalt.
          </Text>
        ) : atLimit ? (
          <Text testID="editor-limit-warning" accessibilityLiveRegion="polite" style={styles.notice}>
            Metin en çok {formatCount(BODY_MAX_LENGTH)} karakter olabilir; sınıra ulaştın.
          </Text>
        ) : null}

      </ScrollView>
      )}

      {focused ? (
        <View style={[styles.toolbar, { bottom: keyboard > 0 ? keyboard + 8 : insets.bottom + 12 }]} pointerEvents="box-none">
          {/* Yazarken görünen sayaç: çubuğun üstünde sağda küçük cam hap; sınır aşılınca fazlası da yazılır. */}
          <GlassView variant="clear" radius={12} style={styles.counterChip}>
            <Text testID="editor-char-counter" accessibilityLabel={counterA11y} accessibilityLiveRegion="polite" style={counterStyle}>
              {counterLabel}
              {overLimit ? ` · ${formatCount(body.length - BODY_MAX_LENGTH)} fazla` : atLimit ? ' · sınıra ulaştın' : ''}
            </Text>
          </GlassView>
          <FormatToolbar
            marks={activeMarks}
            onToggle={toggle}
            onUnderline={underline}
            imageDisabled={imageLimitReached}
            imageCount={imageCount}
            imageLimit={maxImages}
            onAddImage={() => void openCamera()}
            onDone={() => {
              Keyboard.dismiss();
              setFocusedId(null);
            }}
          />
        </View>
      ) : null}
      <ImageEditSheet
        image={
          editingBlock
            ? { uri: editingBlock.uri, width: editingBlock.width, height: editingBlock.height, filter: editingBlock.filter ?? 'none' }
            : null
        }
        // Görsel filtresi PO kararına dahil değil (ayrı konu): seçenek kapalı.
        allowFilters={false}
        onCancel={() => setEditingId(null)}
        onDone={applyEdit}
      />
      <Modal visible={camera !== 'none'} animationType={reducedMotion ? 'fade' : 'slide'} presentationStyle="fullScreen" onRequestClose={closeCamera}>
        <SafeAreaProvider>
          {camera === 'camera' ? (
            <View style={styles.cameraRoot}>
              <CameraCapture onCapture={setPendingPhoto} onClose={closeCamera} paused={pendingPhoto !== null} />
              {pendingPhoto ? (
                <CaptureReview
                  photo={pendingPhoto}
                  allowRotate
                  onRetake={() => setPendingPhoto(null)}
                  onUse={(photo) => {
                    addPhoto(photo);
                    closeCamera();
                  }}
                />
              ) : null}
            </View>
          ) : camera === 'notice' ? (
            <CameraPermissionNotice onDismiss={closeCamera} />
          ) : null}
        </SafeAreaProvider>
      </Modal>
      {celebrating ? <SavedCelebration onDone={() => onCreated?.()} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  cameraRoot: { flex: 1 },
  root: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 8, gap: 14 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
  round: { width: 44 },
  when: { flex: 1, alignItems: 'center' },
  dateLine: { fontFamily: FONT.bold, fontSize: 17, lineHeight: 22, color: RENK.metin },
  weekday: { fontFamily: FONT.medium, color: RENK.ikincil },
  timeLine: { fontFamily: FONT.medium, fontSize: 13, lineHeight: 18, color: RENK.ikincil },
  kindScroll: { marginHorizontal: -20, flexGrow: 0 },
  kindRow: { paddingHorizontal: 20, gap: 8 },
  kindChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 36,
    paddingLeft: 5,
    paddingRight: 13,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(33,33,33,0.08)',
    backgroundColor: 'rgba(255,255,255,0.7)',
  },
  kindIcon: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  kindText: { fontFamily: FONT.semibold, fontSize: 14, color: RENK.metin },
  title: { fontFamily: FONT.bold, fontSize: 28, lineHeight: 34, color: RENK.metin, padding: 0 },
  body: { fontFamily: FONT.regular, fontSize: 18, lineHeight: 28, color: '#3A3F47', padding: 0, minHeight: 28 },
  addInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    marginTop: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#D3D7DF',
  },
  addIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: RENK.bgMuted },
  addText: { flex: 1, fontFamily: FONT.semibold, fontSize: 15, lineHeight: 20, color: RENK.metin },
  addCount: { fontFamily: FONT.medium, fontSize: 13, lineHeight: 18, color: RENK.ikincil },
  failure: { fontFamily: FONT.medium, fontSize: 14, lineHeight: 20, color: RENK.hata },
  kindWarning: { fontFamily: FONT.semibold, fontSize: 13, lineHeight: 18, color: RENK.hata, marginTop: -6 },
  pickedKind: { gap: 8 },
  pickedRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pickedBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 999, paddingVertical: 6, paddingLeft: 10, paddingRight: 12 },
  pickedLabel: { fontFamily: FONT.bold, fontSize: 13 },
  changeKind: { fontFamily: FONT.semibold, fontSize: 14, color: RENK.turuncuKoyu },
  question: { fontFamily: FONT.bold, fontSize: 22, lineHeight: 28, letterSpacing: -0.3, color: RENK.metin },
  counter: { fontFamily: FONT.medium, fontSize: 12, lineHeight: 16, color: RENK.ikincil },
  counterInline: { alignSelf: 'flex-end', marginTop: -6 },
  counterChip: { alignSelf: 'flex-end', marginBottom: 8, paddingHorizontal: 10, paddingVertical: 4 },
  counterNear: { color: RENK.turuncuKoyu },
  counterOver: { fontFamily: FONT.bold, color: RENK.hata },
  notice: { fontFamily: FONT.medium, fontSize: 13, lineHeight: 18, color: RENK.hata },
  toolbar: { position: 'absolute', left: 12, right: 12, alignItems: 'center' },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.6 },
});
