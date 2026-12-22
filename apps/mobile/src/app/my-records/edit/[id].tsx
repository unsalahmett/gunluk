import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { RENK } from '../../../giris/tema';
import { izinVarMi } from '../../../oturum/izin';
import { fetchIsActive } from '../../../oturum/membership';
import { useOturum } from '../../../oturum/OturumSaglayici';
import { fetchRecord } from '../../../records/record-detail-query';
import type { RecordDetail } from '../../../records/record-types';
import BlockEditor, { type EditorEntry } from '../../../records/block-editor/BlockEditor';
import { sameTags, type SaveResult } from '../../../records/record-rules';
import { saveEntryTags } from '../../../records/save-entry-tags';
import { updateEntry } from '../../../records/update-entry';
import GlassButton from '../../../ui/glass/GlassButton';
import GlassView from '../../../ui/glass/GlassView';
import ScreenTopBar from '../../../ui/ScreenTopBar';
import StackScene from '../../../ui/StackScene';
import { FONT } from '../../../theme/fonts';
import { showToast } from '../../../ui/toast';
import Text from '../../../ui/AppText';

const TAGS_FAILED_MESSAGE = 'Kayıt kaydedildi, etiketler eklenemedi. Düzenleyerek yeniden deneyebilirsin.';

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  // Kayıt yok, sahibi değil, güncelleme izni yok ya da hesap pasif: form açılmaz.
  | { status: 'notEditable' }
  | { status: 'ready'; record: RecordDetail };

// 31 · GNL-1.12-T2 · Kayıt düzenleme ekranı. Kayıt detayındaki "Düzenle" ile açılır.
// Kayıt formu (RecordForm) mevcut tür, metin ve görsellerle açılır (AC2); doğrulamalar oluşturmadakiyle aynı (AC3).
// Kaydet gunluk.update_entry ile kaydı görselleriyle tek işlemde günceller; kaldırılan görsellerin dosyaları
// kaydettikten sonra Storage'dan silinir. Başarıda detaya dönülür, detay yeniden okunur.
// Kim düzenleyebilir: kaydın sahibi ve gunluk/entries/update izni olan (AC1). Burada yalnız ekran içindir;
// asıl kural veritabanında (update_entry, entries güncelleme politikası).
// 04 · GNL-4.2-T1: pasif kişi kaydını düzenleyemez; ekran bağlantıyla açılsa da form gösterilmez.
export default function EditRecordScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { kullanici } = useOturum();
  const userId = kullanici?.id ?? null;
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let stale = false;
    // Üyelik okunamazsa kişi etkin sayılır (useMembership ile aynı); pasif kişinin kaydını veritabanı yine reddeder.
    const active = userId
      ? fetchIsActive(userId).catch((error: unknown) => {
          console.error('Üyelik durumu okunamadı', error);
          return true;
        })
      : Promise.resolve(false);
    Promise.all([fetchRecord(id), izinVarMi('entries', 'update'), active]).then(
      ([record, allowed, isActive]) => {
        if (stale) return;
        if (!record || !allowed || !isActive || record.ownerId !== userId) {
          setState({ status: 'notEditable' });
          return;
        }
        // Görsellerin bir kısmı okunamadıysa form açılmaz: eksik listeyle kaydetmek okunamayan görseli kayıttan
        // çıkarıp silerdi (update_entry listede olmayanı kaldırır).
        if (!record.imagesComplete) {
          setState({ status: 'error' });
          return;
        }
        setState({ status: 'ready', record });
      },
      (error: unknown) => {
        // Kullanıcıya iç ayrıntı gösterilmez; hata yutulmaz, kaydedilir.
        console.error('Düzenlenecek kayıt okunamadı', error);
        if (!stale) setState({ status: 'error' });
      },
    );
    return () => {
      stale = true;
    };
  }, [id, userId, attempt]);

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }, []);

  if (state.status === 'loading') {
    return (
      <Frame>
        <View style={styles.center}>
          <ActivityIndicator color={RENK.metin} />
        </View>
      </Frame>
    );
  }

  if (state.status === 'error') {
    return (
      <Frame>
        <View style={styles.center}>
          <GlassView variant="flat" radius={14} style={styles.notice}>
            <Text style={styles.message}>Kayıt yüklenemedi. Bağlantını kontrol edip tekrar dene.</Text>
          </GlassView>
          <GlassButton label="Tekrar dene" onPress={retry} />
        </View>
      </Frame>
    );
  }

  if (state.status === 'notEditable') {
    return (
      <Frame>
        <View style={styles.center}>
          <Text style={styles.message}>Bu kaydı yalnızca sahibi düzenleyebilir.</Text>
          <GlassButton variant="clear" label="Geri dön" onPress={() => router.back()} />
        </View>
      </Frame>
    );
  }

  const { record } = state;

  // 41 · GNL-1.14-T2: etiketler kayıttan sonra yazılır, değişmediyse dokunulmaz; yazılamazsa kayıt yine başarılıdır.
  async function save(entry: EditorEntry, tags: string[] = record.tags): Promise<SaveResult> {
    const result = await updateEntry(entry);
    if (result.ok) {
      const tagsResult = sameTags(tags, record.tags) ? { ok: true } : await saveEntryTags(entry.id, tags);
      showToast(tagsResult.ok ? 'Kaydedildi' : TAGS_FAILED_MESSAGE, tagsResult.ok ? undefined : 5000);
      router.back();
    }
    return result;
  }

  return (
    <StackScene>
      {/* Yeni kayıt editörünün düzenleme modu: aynı üst çubuk, tür çipleri, başlık, yazı/görsel blokları ve biçim çubuğu. Etiketler düzenlenmez, olduğu gibi kalır. */}
      <BlockEditor
        edit={{
          id: record.id,
          kind: record.kind,
          title: record.title,
          gain: record.gain,
          body: record.body,
          blocks: record.blocks,
          // Bütün görseller imzalı gelir (imagesComplete yukarıda denetlendi).
          images: record.images.flatMap((image) =>
            typeof image.source === 'object' && image.source !== null && 'uri' in image.source && image.source.uri
              ? [{ storagePath: image.storagePath, previewUri: image.source.uri }]
              : [],
          ),
          createdAt: record.createdAt,
          onSave: save,
        }}
      />
    </StackScene>
  );
}

// Native başlık kapalı; yeni kayıt ekranındaki gibi cam üst çubuk (kapat solda). Kaydet, formun içinde sağ üsttedir.
function Frame({ children }: { children: ReactNode }) {
  return (
    <StackScene>
      <ScreenTopBar title="Kaydı düzenle" backIcon="close" backLabel="Kapat" />
      {children}
    </StackScene>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
    gap: 16,
    padding: 24,
  },
  notice: { padding: 14 },
  message: {
    fontFamily: FONT.medium,
    fontSize: 15,
    lineHeight: 22,
    color: RENK.metin,
    textAlign: 'center',
  },
});
