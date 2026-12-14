// Yalnız Ahmet'in fork'unda (test uygulaması): QA'nın ekip reposundaki açık PR'ları aynı uygulamada denemesi için.
// Her PR'ın JS'i fork'ta ayrı bir EAS Update kanalına ("pr-<numara>") gönderilir; bu ekran kanalı değiştirip
// uygulamayı yeniden yükler. Açmak için: gunluk://pr-preview (liste) ya da gunluk://pr-preview?pr=12 (doğrudan).
// Fork'un android-test release sayfasındaki QR'lar bu adresi açar. Ekip reposunda bu dosya yoktur.
import * as Updates from 'expo-updates';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet } from 'react-native';

import { RENK } from '../giris/tema';
import Text from '../ui/AppText';

const REPO = 'Divizyon/gunluk';
const ANA_KANAL = 'testflight';

type Pr = { number: number; title: string; user: { login: string } };

async function kanalaGec(kanal: string | null): Promise<string> {
  if (!Updates.isEnabled) return 'Bu derlemede güncelleme kapalı (geliştirme sürümü).';
  Updates.setUpdateRequestHeadersOverride(kanal ? { 'expo-channel-name': kanal } : null);
  const sonuc = await Updates.checkForUpdateAsync();
  if (!sonuc.isAvailable) {
    // Kanal boşsa ya da güncelleme bu derlemeyle uyumsuzsa (native değişiklik) geri dön.
    if (kanal) Updates.setUpdateRequestHeadersOverride(null);
    return kanal
      ? 'Bu PR için uygun güncelleme yok. Henüz hazırlanmamış olabilir ya da yeni bir build gerektiriyor.'
      : 'Zaten ana sürümdesin.';
  }
  await Updates.fetchUpdateAsync();
  await Updates.reloadAsync();
  return '';
}

export default function PrPreview() {
  const { pr } = useLocalSearchParams<{ pr?: string }>();
  const [prlar, setPrlar] = useState<Pr[] | null>(null);
  const [mesaj, setMesaj] = useState('');
  const [mesgul, setMesgul] = useState(false);
  const aktifKanal = Updates.channel ?? ANA_KANAL;

  const gec = useCallback(async (kanal: string | null) => {
    setMesgul(true);
    setMesaj('');
    try {
      setMesaj(await kanalaGec(kanal));
    } catch (e) {
      console.error('Kanal değiştirilemedi', e);
      setMesaj('Güncelleme indirilemedi. İnternet bağlantını kontrol edip tekrar dene.');
    } finally {
      setMesgul(false);
    }
  }, []);

  useEffect(() => {
    fetch(`https://api.github.com/repos/${REPO}/pulls?state=open&per_page=50`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`GitHub ${r.status}`))))
      .then((liste: Pr[]) => setPrlar(liste))
      .catch((e: unknown) => {
        console.error('PR listesi alınamadı', e);
        setPrlar([]);
        setMesaj('PR listesi alınamadı.');
      });
  }, []);

  // QR'dan doğrudan bir PR'la açıldıysa hemen o PR'a geç.
  useEffect(() => {
    if (pr && /^\d+$/.test(pr) && aktifKanal !== `pr-${pr}`) void Promise.resolve().then(() => gec(`pr-${pr}`));
  }, [pr, aktifKanal, gec]);

  return (
    <ScrollView style={styles.zemin} contentContainerStyle={styles.icerik}>
      <Text style={styles.baslik}>PR önizleme</Text>
      <Text style={styles.ikincil}>
        Şu an: {aktifKanal === ANA_KANAL ? 'ana sürüm (dev)' : `PR #${aktifKanal.replace('pr-', '')}`}
      </Text>

      {mesgul && <ActivityIndicator color={RENK.metin} style={styles.bosluk} />}
      {mesaj !== '' && <Text style={styles.mesaj}>{mesaj}</Text>}

      <Pressable style={styles.satir} disabled={mesgul} onPress={() => void gec(null)}>
        <Text style={styles.satirBaslik}>Ana sürüme dön</Text>
        <Text style={styles.ikincil}>Ekibin dev dalındaki güncel hâl</Text>
      </Pressable>

      {prlar === null ? (
        <ActivityIndicator color={RENK.metin} style={styles.bosluk} />
      ) : (
        prlar.map((p) => (
          <Pressable key={p.number} style={styles.satir} disabled={mesgul} onPress={() => void gec(`pr-${p.number}`)}>
            <Text style={styles.satirBaslik}>
              #{p.number} {aktifKanal === `pr-${p.number}` ? '(şu an bu)' : ''}
            </Text>
            <Text style={styles.ikincil}>{p.title}</Text>
          </Pressable>
        ))
      )}

      <Pressable style={styles.kapat} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
        <Text style={styles.satirBaslik}>Kapat</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  zemin: { flex: 1, backgroundColor: RENK.zemin },
  icerik: { padding: 20, paddingTop: 64, gap: 12 },
  baslik: { fontSize: 24, fontWeight: '700', color: RENK.metin },
  ikincil: { fontSize: 14, color: RENK.ikincil },
  mesaj: { fontSize: 14, color: RENK.hata, backgroundColor: RENK.hataZemin, padding: 12, borderRadius: 8 },
  bosluk: { marginVertical: 12 },
  satir: { padding: 14, borderRadius: 12, borderWidth: 1, borderColor: RENK.kenar, backgroundColor: RENK.yuzey, gap: 4 },
  satirBaslik: { fontSize: 16, fontWeight: '600', color: RENK.metin },
  kapat: { padding: 14, alignItems: 'center' },
});
