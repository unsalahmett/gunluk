import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import IzinYokEkrani from '../giris/IzinYokEkrani';
import { RENK } from '../giris/tema';
import { izinVarMi } from '../oturum/izin';
import { cancelTodayReminder } from '../notifications/daily-reminder';
import { useNotificationPrompt } from '../notifications/NotificationPromptProvider';
import { fetchIsActive } from '../oturum/membership';
import { useOturum } from '../oturum/OturumSaglayici';
import BlockEditor, { type EditorEntry } from '../records/block-editor/BlockEditor';
import type { Draft } from '../records/block-editor/draft-data';
import { loadDraft } from '../records/block-editor/draft-store';
import type { SaveResult } from '../records/record-rules';
import { saveEntry } from '../records/save-entry';
import GlassButton from '../ui/glass/GlassButton';
import GlassView from '../ui/glass/GlassView';
import ScreenTopBar from '../ui/ScreenTopBar';
import StackScene from '../ui/StackScene';
import Text from '../ui/AppText';
import { FONT } from '../theme/fonts';

type PermissionState = 'checking' | 'allowed' | 'denied' | 'passive' | 'error';

// Kaydet: kaydı başlık, bloklar ve bloklardan üretilen düz metinle yazar (10 · GNL-1.1-T2); başarıda editör kutlamayı gösterir,
// ardından Akış'a döner, yeni kayıt listenin en üstünde görünür (AC5). Hatada editör açık kalır, metin korunur (AC6).
// 01 · GNL-7.2-T1: kutlamadan sonra bildirim izni penceresi tetiklenir (gerekirse kökteki pencere açılır).

// Native başlık kapalı; sekme dışı ekran zemini ve cam üst çubuk (kapat solda). Kaydet, formun içinde sağ üsttedir.
function Frame({ children }: { children: ReactNode }) {
  return (
    <StackScene>
      <ScreenTopBar title="Yeni kayıt" backIcon="close" backLabel="Kapat" />
      {children}
    </StackScene>
  );
}

// Kayıt oluşturma ekranı. Forma yalnızca oturum açmış ve gunluk/entries/create izni olan
// kullanıcı girer (AC1). Karar veritabanındaki izinden gelir; rol adına bakılmaz.
// Asıl koruma gunluk.entries RLS'indedir, buradaki kontrol yalnızca arayüz içindir.
// 04 · GNL-4.2-T1: pasif katılımcı forma bir bağlantıyla gelse bile yazamaz; ekran bunu söyler.
export default function CreateRecordScreen() {
  const { cikisYap, kullanici } = useOturum();
  const userId = kullanici?.id ?? null;
  const [state, setState] = useState<PermissionState>('checking');
  const [attempt, setAttempt] = useState(0);
  const { requestNotificationPrompt } = useNotificationPrompt();

  const handleCreate = useCallback(async (entry: EditorEntry): Promise<SaveResult> => {
    const result = await saveEntry(entry);
    // Bugünkü hatırlatma kayıttan hemen sonra iptal edilir; kutlama sürerken kapansa da kayıt yazılmıştır.
    if (result.ok) void cancelTodayReminder();
    return result;
  }, []);

  const handleCreated = useCallback(() => {
    router.dismissTo('/');
    requestNotificationPrompt();
  }, [requestNotificationPrompt]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([izinVarMi('entries', 'create'), userId ? fetchIsActive(userId) : Promise.resolve(true)])
      .then(([allowed, active]) => {
        if (cancelled) return;
        if (!allowed) setState('denied');
        else setState(active ? 'allowed' : 'passive');
      })
      .catch((error: unknown) => {
        // Hata yutulmaz, kaydedilir; kullanıcıya iç ayrıntı gösterilmez.
        console.error('Kayıt izni kontrol edilemedi', error);
        if (!cancelled) setState('error');
      });
    return () => {
      cancelled = true;
    };
  }, [attempt, userId]);

  const retry = useCallback(() => {
    setState('checking');
    setAttempt((n) => n + 1);
  }, []);

  if (state === 'checking') {
    return (
      <Frame>
        <View style={styles.center}>
          <ActivityIndicator color={RENK.metin} />
        </View>
      </Frame>
    );
  }

  // Tam ekran bilgilendirme ekranı kendi güvenli alanını uygular; geri için sistem hareketi yeterli.
  if (state === 'denied') {
    return <IzinYokEkrani tur="yazma-izni-yok" onCikis={() => void cikisYap()} />;
  }

  if (state === 'passive') {
    return (
      <Frame>
        <View style={styles.center}>
          <GlassView variant="flat" radius={14} style={styles.notice}>
            <Text style={styles.noticeText}>Programdan ayrıldığın için yeni kayıt bırakamazsın. Eski kayıtların Günlük’te duruyor.</Text>
          </GlassView>
          <GlassButton label="Günlük’e dön" onPress={() => router.replace('/')} />
        </View>
      </Frame>
    );
  }

  if (state === 'error') {
    return (
      <Frame>
        <View style={styles.center}>
          <GlassView variant="flat" radius={14} style={styles.notice}>
            <Text style={styles.noticeText}>İzin kontrolü yapılamadı. Bağlantını kontrol edip tekrar dene.</Text>
          </GlassView>
          <GlassButton label="Tekrar dene" onPress={retry} />
        </View>
      </Frame>
    );
  }

  // Editör kendi üst çubuğunu çizer (Kaydet sağ üstte).
  return (
    <StackScene>
      <EditorWithDraft userId={userId} onCreate={handleCreate} onCreated={handleCreated} />
    </StackScene>
  );
}

type EditorWithDraftProps = {
  userId: string | null;
  onCreate: (entry: EditorEntry) => Promise<SaveResult>;
  onCreated: () => void;
};

/** "Son kaldığın nokta"dan gelindiyse (?draft=1) önce taslak okunur, editör onunla açılır (R · T-06). */
function EditorWithDraft({ userId, onCreate, onCreated }: EditorWithDraftProps) {
  const { draft: fromDraft } = useLocalSearchParams<{ draft?: string }>();
  const resume = fromDraft === '1' && userId !== null;
  const [state, setState] = useState<{ phase: 'loading' | 'failed' } | { phase: 'ready'; draft: Draft | null }>(
    resume ? { phase: 'loading' } : { phase: 'ready', draft: null },
  );
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!resume) return;
    let cancelled = false;
    loadDraft(userId)
      .then((draft) => {
        if (!cancelled) setState({ phase: 'ready', draft });
      })
      .catch((error: unknown) => {
        // Boş editör açılmaz: çıkışta yazılan yeni taslak, okunamayan taslağın üstüne yazılırdı.
        console.error('Taslak okunamadı', error);
        if (!cancelled) setState({ phase: 'failed' });
      });
    return () => {
      cancelled = true;
    };
  }, [resume, userId, attempt]);

  if (state.phase === 'ready') {
    return <BlockEditor draft={state.draft} draftUserId={userId} onCreate={onCreate} onCreated={onCreated} />;
  }
  return (
    <>
      <ScreenTopBar title="Yeni kayıt" backIcon="close" backLabel="Kapat" />
      <View style={styles.center}>
        {state.phase === 'loading' ? (
          <ActivityIndicator color={RENK.metin} />
        ) : (
          <>
            <GlassView variant="flat" radius={14} style={styles.notice}>
              <Text style={styles.noticeText}>Taslağın şu an açılamadı. Tekrar dener misin?</Text>
            </GlassView>
            <GlassButton
              label="Tekrar dene"
              onPress={() => {
                setState({ phase: 'loading' });
                setAttempt((n) => n + 1);
              }}
            />
          </>
        )}
      </View>
    </>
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
  noticeText: { fontFamily: FONT.medium, fontSize: 14, lineHeight: 20, color: RENK.metin },
});
