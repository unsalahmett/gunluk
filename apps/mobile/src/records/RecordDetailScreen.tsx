import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';

import EntryKindBadge from './EntryKindBadge';
import OffProgramTag from './OffProgramTag';
import RemovedNotice from './RemovedNotice';
import TagList from './TagList';
import type { RecordDetail } from './record-types';
import { formatCreatedAt, formatEditedAt, formatProgramDay } from './record-labels';
import { useReloadOnFocus } from '../lib/use-reload-on-focus';
import { fetchRecord } from './record-detail-query';
import ReactionBar from '../reactions/ReactionBar';
import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import GlassButton from '../ui/glass/GlassButton';
import Text from '../ui/AppText';
import GainNote from './GainNote';
import RecordImageViewer from './RecordImageViewer';
import FeatureCard from '../featured/FeatureCard';
import CommentComposer from '../comments/CommentComposer';
import CommentList from '../comments/CommentList';
import type { EntryComment } from '../comments/comment-rules';
import { useEntryComments } from '../comments/use-entry-comments';
import { useMembership } from '../oturum/membership';
import { fromStoredBlocks } from './block-editor/blocks-json';
import RecordBlocks from './block-editor/RecordBlocks';

type Props = {
  recordId: string;
  /** Kayıt okununca çağrılır; route "Düzenle"yi sahibine göstermek için kullanır (31 · GNL-1.12-T2). */
  onLoaded?: (record: RecordDetail) => void;
  /** Kendi, yayındaki kaydında etkin hesapla "Öne çıkar" gösterilir (05 · GNL-9.2-T2); route karar verir. */
  canFeature?: boolean;
};

type State =
  | { status: 'loading' }
  | { status: 'ready'; record: RecordDetail }
  | { status: 'not_found' }
  | { status: 'error' };

// 21 · GNL-1.10-T3 (AC4): karta dokununca tam metin ve görsellerle detay açılır.
// Görünürlük bilgisi yok: PO revizyonuyla (6 Aralık, GNL-1.8) her kayıt programa kayıtlı herkese açık.
// 23 · GNL-1.2-T4 (AC4, AC5): oluşturulma tarihi-saati, program günü, sprint ve Program dışı gün etiketi.
// 24 · GNL-1.3-T3: tür etiketi EntryKindBadge (Akış ve Profil'le aynı bileşen).
// Görünüm tasarım dosyasından (Demo Tasarımı · Kayıt detayı): etiketler, altında tek satır gri bilgi
// (tarih-saat · program günü · sprint), metin, görseller; Düzenlendi altta bilgi kartında.
// Düzenlemeden (31 · GNL-1.12-T2) dönünce kayıt sessizce yeniden okunur (yükleniyor göstergesi çıkmaz).
// 07 · GNL-5.3-T2: metin ve görsellerin altında tepki çubuğu (akıştaki kartla aynı bileşen).
// 10 · GNL-5.4-T1: detayda tepki sayısına dokununca tepki bırakanlar listesi açılır.
// 05 · GNL-9.2-T2: kendi yayındaki kaydında metin ve görsellerin altında "Öne çıkar" kartı (tasarım GNL-9/10-T0).
// R · T-13: tepkilerin altında kalıcı yorumlar (gunluk.entry_comments), altta sabit yazma alanı (Sueda'nın tasarımı).
// Yayından kaldırılan kayıtta yorum bölümü yok (veritabanı da göstermez); pasif kişide yazma alanı yok.
// Diğer story'ler bu ekrana ekleme yapar: sil.
export default function RecordDetailScreen({ recordId, onLoaded, canFeature = false }: Props) {
  const [state, setState] = useState<State>({ status: 'loading' });
  // Tam ekran galeride açık görselin sırası (kapalıyken null); 26 · GNL-1.7-T3.
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  // "Tekrar dene" bu sayacı artırır; yükleme effect'i yeniden çalışır.
  const [attempt, setAttempt] = useState(0);
  // Route her çizimde yeni fonksiyon verebilir; kayıt bu yüzden yeniden okunmasın diye son hâli ref'te tutulur.
  const onLoadedRef = useRef(onLoaded);
  useEffect(() => {
    onLoadedRef.current = onLoaded;
  }, [onLoaded]);

  useEffect(() => {
    let cancelled = false;
    fetchRecord(recordId)
      .then((record) => {
        if (cancelled) return;
        setState(record ? { status: 'ready', record } : { status: 'not_found' });
        if (record) onLoadedRef.current?.(record);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        console.error('Kayıt detayı yüklenemedi', error);
        setState({ status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [recordId, attempt]);

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((previous) => previous + 1);
  }, []);

  const reload = useCallback(() => setAttempt((previous) => previous + 1), []);
  useReloadOnFocus(reload);

  if (state.status === 'loading') {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  if (state.status === 'not_found') {
    return (
      <View style={styles.center}>
        <Text style={styles.infoText}>Bu kayıt bulunamadı.</Text>
      </View>
    );
  }

  if (state.status === 'error') {
    return (
      <View style={styles.center}>
        <Text style={styles.infoText}>Kayıt yüklenemedi.</Text>
        <GlassButton label="Tekrar dene" onPress={retry} />
      </View>
    );
  }

  const { record } = state;
  // Bloklar okunup görsel sıraları kayıttaki görsellerle uyuşuyorsa blok görünümü; değilse null (düz metin).
  const blocks = fromStoredBlocks(record.blocks, record.images.length);
  const placed = new Set((blocks ?? []).flatMap((block) => (block.type === 'image' ? [block.position] : [])));
  const programDay = formatProgramDay(record.programDay);
  // Tasarımdaki tek bilgi satırı: "Perşembe, 3 Aralık 14:30 · 12. gün · Sprint 1". Boş olan parça atlanır.
  const metaParts = [formatCreatedAt(record.createdAt), programDay, record.sprintName];
  const metaLine = metaParts.filter((part): part is string => Boolean(part)).join(' · ');
  // Ekran okuyucu sprint adını "Sprint: …" diye okur (#62'deki gibi).
  const metaLabel = [metaParts[0], metaParts[1], record.sprintName ? `Sprint: ${record.sprintName}` : null]
    .filter((part): part is string => Boolean(part))
    .join(', ');

  return (
    <RecordWithComments
      entryId={record.id}
      viewerId={record.viewerId}
      ownerId={record.ownerId}
      commentsOpen={record.removalReason === null}
    >
      {/* 04 · GNL-8.2-T2: yayından kaldırılan kayıtta sahibi bilgiyi ve gerekçeyi görür. */}
      {record.removalReason !== null ? <RemovedNotice reason={record.removalReason} /> : null}

      <Text
        style={styles.secondary}
        accessibilityLabel={metaLabel}
      >
        {metaLine}
      </Text>

      <View style={styles.tags}>
        <EntryKindBadge kind={record.kind} />
        {record.isOffProgram ? <OffProgramTag /> : null}
      </View>

      {/* 10 · GNL-1.1-T2: başlık ve biçimli bloklar (görsel metnin içinde, yerinde). Bloklar yoksa ya da okunamıyorsa
          düz metin ve görseller eski biçimde gösterilir. */}
      {record.title ? (
        <Text style={styles.title} accessibilityRole="header" selectable>
          {record.title}
        </Text>
      ) : null}
      {blocks ? (
        <RecordBlocks
          blocks={blocks}
          renderImage={(position) => {
            const image = record.images[position - 1];
            return image ? (
              <RecordImageView
                uri={image.source.uri}
                label={`Görsel ${position} / ${record.images.length}`}
                onOpen={() => setOpenIndex(position - 1)}
              />
            ) : null;
          }}
        />
      ) : (
        <Text style={styles.body} selectable>
          {record.body}
        </Text>
      )}

      {record.gain ? <GainNote gain={record.gain} /> : null}

      <TagList tags={record.tags} />

      {/* Blok görünümünde yerleştirilmemiş görsel kalırsa sonda gösterilir; görsel kaybolmaz. */}
      {record.images.length > 0 && record.images.some((_, i) => !placed.has(i + 1)) ? (
        <View style={styles.images}>
          {record.images.map((image, i) => placed.has(i + 1) ? null : (
            <RecordImageView
              key={image.id}
              uri={image.source.uri}
              label={`Görsel ${i + 1} / ${record.images.length}`}
              onOpen={() => setOpenIndex(i)}
            />
          ))}
        </View>
      ) : null}
      {/* Görseller okunamadıysa sebepsiz boş kalmasın: ne olduğunu söyler, dokununca yeniden dener. */}
      {!record.imagesComplete ? (
        <Pressable onPress={reload} accessibilityRole="button" style={styles.imagesFailed}>
          <Text style={styles.imagesFailedText}>Görseller yüklenemedi. Tekrar dene.</Text>
        </Pressable>
      ) : null}
      <RecordImageViewer images={record.images} openIndex={openIndex} onClose={() => setOpenIndex(null)} />

      {canFeature && record.removalReason === null ? <FeatureCard entryId={record.id} sprintId={record.sprintId} /> : null}

      <ReactionBar entryId={record.id} viewerId={record.viewerId} initial={record.reactions} showReactors />

      {/* 32 · GNL-1.12-T3 (AC4): düzenlenen kayıtta etiket ve son düzenleme zamanı.
          Tasarımdaki bilgi kartı (Demo Tasarımı · Kayıt detayı): etiket solda, değer sağda. */}
      {record.editedAt ? (
        <View style={styles.infoCard}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Düzenlendi</Text>
            <Text style={styles.infoValue}>{formatEditedAt(record.editedAt)}</Text>
          </View>
        </View>
      ) : null}
    </RecordWithComments>
  );
}

/**
 * R · T-13 · Kayıt içeriği, altında yorumlar ve en altta sabit yazma alanı. Yorum listesi ve yazma alanı aynı durumu
 * paylaşır (use-entry-comments). Yayından kaldırılan kayıtta (`commentsOpen` false) yorum bölümü ve yazma alanı yok;
 * pasif kişide yazma alanı yok (veritabanı da reddeder).
 */
function RecordWithComments({
  entryId,
  viewerId,
  ownerId,
  commentsOpen,
  children,
}: {
  entryId: string;
  viewerId: string;
  ownerId: string;
  commentsOpen: boolean;
  children: ReactNode;
}) {
  const comments = useEntryComments(entryId, viewerId);
  const membership = useMembership();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [editing, setEditing] = useState<EntryComment | null>(null);
  // Geçen süre etiketleri ("5 dk") dakikada bir yenilenir; düzenleme süresi dolunca "Düzenle" kalkar.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const submit = async (text: string) => {
    if (editing) {
      const ok = await comments.edit(editing.id, text);
      if (ok) setEditing(null);
      return ok;
    }
    const ok = await comments.send(text);
    if (ok) {
      setNow(Date.now());
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    }
    return ok;
  };

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView ref={scrollRef} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {children}
        {commentsOpen ? (
          <CommentList
            comments={comments.comments}
            status={comments.status}
            viewerId={viewerId}
            entryOwnerId={ownerId}
            now={now}
            actionError={comments.actionError}
            onRetry={comments.reload}
            onEdit={setEditing}
            onDelete={(id) => {
              if (editing?.id === id) setEditing(null);
              void comments.remove(id);
            }}
          />
        ) : null}
      </ScrollView>
      {commentsOpen && membership === 'active' ? (
        <CommentComposer
          key={editing?.id ?? 'new'}
          initials={comments.me.initials}
          avatarUrl={comments.me.avatarUrl}
          sending={comments.sending}
          editingBody={editing?.body ?? null}
          onCancelEdit={() => setEditing(null)}
          onSend={submit}
        />
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  // Tasarım: 16 px kenar boşluğu, öğeler arası 14 px.
  fill: { flex: 1 },
  content: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 32,
    gap: 14,
  },
  secondary: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 18, color: RENK.ikincil },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  title: { fontFamily: FONT.bold, fontSize: 22, lineHeight: 28, color: RENK.metin },
  body: { fontFamily: FONT.regular, fontSize: 16, lineHeight: 24, color: RENK.metin },
  images: { gap: 10 },
  imageFrame: { borderRadius: 18, overflow: 'hidden', backgroundColor: RENK.bgMuted },
  imagesFailed: { minHeight: 44, justifyContent: 'center' },
  imagesFailedText: { fontFamily: FONT.semibold, fontSize: 14, lineHeight: 20, color: RENK.hata },
  infoCard: {
    backgroundColor: RENK.yuzey,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 4,
    shadowColor: '#1E2228',
    shadowOpacity: 0.07,
    shadowRadius: 17,
    shadowOffset: { width: 0, height: 5 },
    elevation: 2,
  },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 11 },
  infoLabel: { fontFamily: FONT.medium, fontSize: 14, color: RENK.ikincil },
  infoValue: { fontFamily: FONT.semibold, fontSize: 14, color: RENK.metin },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  infoText: { fontFamily: FONT.medium, fontSize: 15, color: RENK.metin },
});

/**
 * Kayıttaki bir görsel: tamamı görünür (kırpılmaz), oranı yüklenince bilinir. Dokununca tam ekran galeri açılır
 * (yana kaydırılır, elle büyütülür).
 */
function RecordImageView({ uri, label, onOpen }: { uri: string; label: string; onOpen: () => void }) {
  // Yüklenene kadar 4:3 yer tutulur; sonra görselin kendi oranına geçer.
  const [ratio, setRatio] = useState(4 / 3);
  return (
    <Pressable onPress={onOpen} accessibilityRole="imagebutton" accessibilityLabel={`${label}. Tam ekran aç`} style={styles.imageFrame}>
      <Image
        source={{ uri }}
        style={{ width: '100%', aspectRatio: ratio }}
        resizeMode="contain"
        onLoad={(event) => {
          const { width, height } = event.nativeEvent.source;
          if (width > 0 && height > 0) setRatio(width / height);
        }}
      />
    </Pressable>
  );
}
