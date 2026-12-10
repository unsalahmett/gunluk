import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IkincilButon } from '../../giris/GirisBilesenleri';
import { RENK } from '../../giris/tema';
import type { RequestDetails } from '../../requests/my-requests';
import { cancelRequest } from '../../requests/request-cancel';
import { fetchRequestDetail } from '../../requests/request-detail-query';
import { closeRequest, outcomeActions, reopenRequest } from '../../requests/request-outcome';
import RequestDetail from '../../requests/RequestDetail';
import RequestOutcomeActions from '../../requests/RequestOutcomeActions';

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

// Talep detayı (GNL-2.6-T3), "Düzenle" (GNL-2.4-T2), "İptal et" (GNL-2.4-T3),
// "Çözüldü, kapat" ve "Yeniden aç" (GNL-2.9-T2).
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
        setLoadState({ status: 'error' });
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
  // durum tablodan gelir, düğmeler yeniden okuma bitene kadar pasif kalır.
  async function decide(action: () => Promise<void>, failureTitle: string) {
    if (decidingRef.current) return;
    decidingRef.current = true;
    setDeciding(true);
    try {
      await action();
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
      router.replace('/profile');
    }
  }

  if (loadState.status === 'loading') {
    return (
      <SafeAreaView style={[styles.screen, styles.centered]}>
        <ActivityIndicator color={RENK.metin} />
      </SafeAreaView>
    );
  }

  if (loadState.status === 'error') {
    return (
      <SafeAreaView style={[styles.screen, styles.centered]}>
        <View style={styles.error}>
          <Text style={styles.errorTitle}>Talep yüklenemedi</Text>
          <Text style={styles.errorText}>Bağlantını kontrol edip tekrar dene.</Text>
          <IkincilButon baslik="Tekrar dene" onPress={retry} />
          <IkincilButon baslik="Taleplerime dön" onPress={goBack} />
        </View>
      </SafeAreaView>
    );
  }

  const request = loadState.request;
  // Hangi seçeneğin görüneceği talebin durumundan; kararı yine veritabanı verir.
  const outcome = request
    ? outcomeActions({ status: request.status, isOwner: request.isOwner, closedAt: request.closedAt })
    : { canClose: false, canReopen: false };

  return (
    <SafeAreaView style={styles.screen}>
      <RequestDetail
        request={request}
        onBack={goBack}
        // Düğmeleri veritabanının cevabı açar (can_edit_request); kural ekranda kopyalanmaz.
        onEdit={
          request?.canEdit
            ? () => router.push({ pathname: '/requests/edit/[id]', params: { id } })
            : undefined
        }
        onCancel={request?.canEdit ? () => void cancel() : undefined}
        cancelling={cancelling}
        // Mesaj gönderirken talep kapanmış çıktıysa sessizce yeniden okunur; mesaj alanı pasifleşir.
        onRequestChanged={() => setAttempt((n) => n + 1)}
        outcomeActions={
          <RequestOutcomeActions
            canClose={outcome.canClose}
            canReopen={outcome.canReopen}
            busy={deciding}
            onClose={() => void decide(() => closeRequest(id), 'Talep kapatılamadı')}
            onReopen={(reason) =>
              void decide(() => reopenRequest(id, reason), 'Talep yeniden açılamadı')
            }
          />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: RENK.zemin },
  centered: { justifyContent: 'center', padding: 24 },
  error: { gap: 12 },
  errorTitle: { fontSize: 18, fontWeight: '700', color: RENK.metin, textAlign: 'center' },
  errorText: { fontSize: 14, color: RENK.ikincil, textAlign: 'center' },
});
