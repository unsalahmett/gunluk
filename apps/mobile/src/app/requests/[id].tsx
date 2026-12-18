import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { RENK } from '../../giris/tema';
import type { RequestDetails } from '../../requests/my-requests';
import { cancelRequest } from '../../requests/request-cancel';
import { fetchRequestDetail } from '../../requests/request-detail-query';
import { closeRequest, outcomeActions, reopenRequest } from '../../requests/request-outcome';
import RequestDetail from '../../requests/RequestDetail';
import { useRequestChanges } from '../../requests/use-request-changes';
import { FONT } from '../../theme/fonts';
import Text from '../../ui/AppText';
import GlassButton from '../../ui/glass/GlassButton';
import ScreenTopBar from '../../ui/ScreenTopBar';
import StackScene from '../../ui/StackScene';
import { showToast } from '../../ui/toast';

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  // request null: talep yok ya da görme yetkisi yok (RLS döndürmez); ekran "Talep açılamadı" der.
  | { status: 'ready'; request: RequestDetails | null };

/**
 * "Düzenle" ve "İptal et" açıkken talep bu aralıkla yeniden okunur: ekran açıkken ilk yanıt gelirse
 * canEdit false olur ve düğmeler kalkar (GNL-2.4-T2). Kaydetme ve iptali ayrıca veritabanı da reddeder.
 */
const EDITABLE_RECHECK_MS = 20_000;

// Talep detayı (GNL-2.6-T3). "Düzenle" (GNL-2.4-T2) ve "İptal et" (GNL-2.4-T3) sağ üstteki ⋯ menüsünde;
// "Kapat" ("Evet, çözüldü") ve "Yeniden aç" (GNL-2.9-T2) detaydaki durum kutusunda (GNL-2.R3).
// Veri request-detail-query.ts ile veritabanından gelir.
export default function RequestDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [loadState, setLoadState] = useState<LoadState>({ status: 'loading' });
  const [cancelling, setCancelling] = useState(false);
  // Kapatma ya da yeniden açma isteği sürerken düğmeler pasif (GNL-2.9-T2).
  const [deciding, setDeciding] = useState(false);
  // State bir sonraki çizimde güncellenir; aynı anda gelen ikinci dokunuşu bu bayrak durdurur.
  const decidingRef = useRef(false);

  // Her artışta talep yeniden istenir ("Tekrar dene").
  const [attempt, setAttempt] = useState(0);

  // Anlık güncelleme (GNL-2.6-T4): talep başka cihazda ya da panelde değişince yeniden okunur.
  // Ekran son hâliyle kalır; yükleniyor göstergesi çıkmaz.
  useRequestChanges(id ? `id=eq.${id}` : null, () => setAttempt((n) => n + 1));

  useEffect(() => {
    // Ekran kapandıysa ya da yeni istek başladıysa eski cevap yok sayılır.
    let stale = false;
    fetchRequestDetail(id).then(
      (request) => {
        if (stale) return;
        setLoadState({ status: 'ready', request });
        // İptal, kapatma ya da yeniden açma sonrası yeniden okuma bitti: düğmeler ancak şimdi
        // serbest kalır (iki kez basılamaz).
        setCancelling(false);
        setDeciding(false);
        decidingRef.current = false;
      },
      (error: unknown) => {
        // Kullanıcıya iç ayrıntı gösterilmez; hata yutulmaz, kaydedilir.
        console.error('Talep detayı okunamadı', error);
        if (stale) return;
        // Sessiz yenileme (anlık güncelleme, süreli kontrol) başarısızsa son okunan talep ekranda kalır.
        // "Tekrar dene" önce loading'e geçtiği için hata ekranı yalnız ilk okuma ve yeniden denemede çıkar.
        setLoadState((prev) => (prev.status === 'ready' ? prev : { status: 'error' }));
        setCancelling(false);
        setDeciding(false);
        decidingRef.current = false;
      },
    );
    return () => {
      stale = true;
    };
  }, [id, attempt]);

  // Düzenleme ekranından dönünce talep yeniden okunur (yeni başlık ve açıklama görünür). İlk açılışta efekt zaten okur.
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      setAttempt((n) => n + 1);
    }, []),
  );

  // Düğmeler görünürken ekran açık kaldıkça talep sessizce yeniden okunur (yükleniyor göstergesi çıkmaz).
  const canEdit = loadState.status === 'ready' && loadState.request?.canEdit === true;
  useFocusEffect(
    useCallback(() => {
      if (!canEdit) return;
      const timer = setInterval(() => setAttempt((n) => n + 1), EDITABLE_RECHECK_MS);
      return () => clearInterval(timer);
    }, [canEdit]),
  );

  function retry() {
    setLoadState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }

  async function cancel() {
    setCancelling(true);
    try {
      await cancelRequest(id);
    } catch (error: unknown) {
      // Kullanıcıya iç ayrıntı gösterilmez; hata yutulmaz, kaydedilir.
      // En olası neden: ekran açıkken talebe yanıt geldi. Yeniden okununca düğme kalkar.
      console.error('Talep iptal edilemedi', error);
      Alert.alert(
        'Talep iptal edilemedi',
        'Talebe yanıt gelmiş ya da bağlantı kopmuş olabilir. Talep yeniden yüklendi.',
      );
    }
    // Başarıda da hatada da talep yeniden okunur: durum ("İptal edildi") tablodan gelir.
    // Düğme yeniden okuma bitene kadar pasif kalır (yukarıdaki efekt serbest bırakır).
    setAttempt((n) => n + 1);
  }

  // "Çözüldü, kapat" ve "Yeniden aç": iptal akışıyla aynı. Başarıda da hatada da talep yeniden okunur;
  // durum tablodan gelir, düğmeler yeniden okuma bitene kadar pasif kalır. Başarıda kısa bildirim gösterilir.
  async function decide(action: () => Promise<void>, successMessage: string, failureTitle: string) {
    if (decidingRef.current) return;
    decidingRef.current = true;
    setDeciding(true);
    try {
      await action();
      showToast(successMessage);
    } catch (error: unknown) {
      // Kullanıcıya iç ayrıntı gösterilmez; hata yutulmaz, kaydedilir.
      // Olası neden: ekran açıkken durum değişti (ör. 30 gün doldu) ya da bağlantı koptu.
      console.error(failureTitle, error);
      Alert.alert(
        failureTitle,
        'Talebin durumu değişmiş ya da bağlantı kopmuş olabilir. Talep yeniden yüklendi.',
      );
    }
    setAttempt((n) => n + 1);
  }

  function goBack() {
    // Bağlantıyla doğrudan açıldıysa geri gidilecek ekran yoktur; listeye gidilir.
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/my-requests');
    }
  }

  if (loadState.status === 'loading') {
    return (
      <StackScene>
        <ScreenTopBar title="Talep detayı" onBack={goBack} backLabel="Talepler" />
        <View style={styles.centered}>
          <ActivityIndicator color={RENK.metin} accessibilityLabel="Talep yükleniyor" />
        </View>
      </StackScene>
    );
  }

  if (loadState.status === 'error') {
    return (
      <StackScene>
        <ScreenTopBar title="Talep detayı" onBack={goBack} backLabel="Talepler" />
        <View style={[styles.centered, styles.error]}>
          <Text style={styles.errorTitle}>Talep yüklenemedi</Text>
          <Text style={styles.errorText}>Bağlantını kontrol edip tekrar dene.</Text>
          <GlassButton label="Tekrar dene" height={48} onPress={retry} />
          <GlassButton label="Taleplere dön" variant="clear" height={48} onPress={goBack} />
        </View>
      </StackScene>
    );
  }

  const request = loadState.request;
  // Hangi seçeneğin görüneceği talebin durumundan; kararı yine veritabanı verir.
  const outcome = request
    ? outcomeActions({ status: request.status, isOwner: request.isOwner, closedAt: request.closedAt })
    : { canClose: false, canReopen: false };

  return (
    <StackScene>
      <RequestDetail
        request={request}
        onBack={goBack}
        // Menüdeki "Düzenle" ve "İptal et"i veritabanının cevabı açar (can_edit_request); kural ekranda kopyalanmaz.
        onEdit={
          request?.canEdit
            ? () => router.push({ pathname: '/requests/edit/[id]', params: { id } })
            : undefined
        }
        onCancel={request?.canEdit ? () => void cancel() : undefined}
        cancelling={cancelling}
        // Mesaj gönderirken talep kapanmış çıktıysa sessizce yeniden okunur; mesaj alanı pasifleşir.
        onRequestChanged={() => setAttempt((n) => n + 1)}
        canClose={outcome.canClose}
        canReopen={outcome.canReopen}
        deciding={deciding}
        onClose={() => void decide(() => closeRequest(id), 'Talebin kapandı.', 'Talep kapatılamadı')}
        // Bildirim metni basılan akışa göre, talebin durumundan seçilir: yanıtlanmış talepte "Hayır"
        // (sorumluya iletilir); aksi halde kapalı talepte "Yeniden aç".
        onReopen={(reason) =>
          void decide(
            () => reopenRequest(id, reason),
            request?.status === 'answered'
              ? 'Talebin yeniden açıldı, sorumluya iletildi.'
              : 'Talebin yeniden açıldı.',
            'Talep yeniden açılamadı',
          )
        }
      />
    </StackScene>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, justifyContent: 'center', padding: 24 },
  error: { gap: 12, alignItems: 'center' },
  errorTitle: { fontFamily: FONT.bold, fontSize: 18, lineHeight: 24, color: RENK.metin, textAlign: 'center' },
  errorText: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 22, color: RENK.ikincil, textAlign: 'center' },
});
