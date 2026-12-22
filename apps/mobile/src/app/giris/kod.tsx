import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AnaButon, GirisLogo, UyariKutusu, girisStilleri as s } from '../../giris/GirisBilesenleri';
import type { GirisHatasi } from '../../giris/giris-islemleri';
import {
  TEKRAR_GONDERME_SANIYE,
  epostayiGizle,
  CODE_LENGTH,
  kodGonder,
  koduDogrula,
} from '../../giris/giris-islemleri';
import { RENK } from '../../giris/tema';
import Text from '../../ui/AppText';
import GlassField from '../../ui/glass/GlassField';
import StackScene from '../../ui/StackScene';
import { FONT } from '../../theme/fonts';

// 40 · Giriş ekranı, adım 2: kod. Tasarım: Giris-Kod, -Dogrulaniyor, -Yanlis, -Suresi-Doldu, Giris-Cok-Deneme.
export default function KodEkrani() {
  const { eposta } = useLocalSearchParams<{ eposta: string }>();
  const [kod, setKod] = useState('');
  const [dogrulaniyor, setDogrulaniyor] = useState(false);
  const [hata, setHata] = useState<GirisHatasi | null>(null);
  const [kalanSaniye, setKalanSaniye] = useState(TEKRAR_GONDERME_SANIYE);
  const [yenidenGonderiliyor, setYenidenGonderiliyor] = useState(false);

  // "Kodu tekrar gönder" geri sayımı.
  useEffect(() => {
    if (kalanSaniye <= 0) return;
    const zamanlayici = setTimeout(() => setKalanSaniye((saniye) => saniye - 1), 1000);
    return () => clearTimeout(zamanlayici);
  }, [kalanSaniye]);

  if (!eposta) {
    // Ekran e-posta olmadan açıldıysa (ör. geri tuşu geçmişi) ilk adıma dön.
    return <Redirect href="/giris" />;
  }

  async function dogrula(girilenKod: string) {
    setDogrulaniyor(true);
    setHata(null);
    const sonuc = await koduDogrula(eposta, girilenKod);
    setDogrulaniyor(false);
    // Başarıda kök düzen (Stack.Protected) uygulama ekranlarına kendisi geçer. Burada '/' adresine gidilmez:
    // bildirimden gelindiyse o sırada açılan talep ekranının yerine Günlük gelirdi (GNL-7.3-T2).
    if (!sonuc.tamam) setHata(sonuc.hata);
  }

  async function tekrarGonder() {
    setYenidenGonderiliyor(true);
    setHata(null);
    setKod('');
    const sonuc = await kodGonder(eposta);
    setYenidenGonderiliyor(false);
    if (sonuc.tamam) {
      setKalanSaniye(TEKRAR_GONDERME_SANIYE);
    } else {
      setHata(sonuc.hata);
    }
  }

  const kodTamam = kod.length === CODE_LENGTH;

  return (
    <StackScene>
      <KeyboardAvoidingView
        style={styles.doldur}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={s.icerik} keyboardShouldPersistTaps="handled">
          <GirisLogo />
          <Text style={s.baslik} accessibilityRole="header">
            Kodu gir
          </Text>
          <Text style={s.aciklama}>
            {epostayiGizle(eposta)} adresine {CODE_LENGTH} haneli bir kod gönderdik.
          </Text>

          {hata === 'baglanti' ? (
            <UyariKutusu baglantiYok>İnternet bağlantısı yok. Bağlandığında tekrar dene.</UyariKutusu>
          ) : null}
          {hata === 'cok-deneme' ? (
            <UyariKutusu>
              Çok fazla deneme yaptın. Güvenliğin için biraz bekleyip yeni bir kod iste.
            </UyariKutusu>
          ) : null}

          <GlassField
            label="Kod"
            hint={`${CODE_LENGTH} haneli`}
            accessibilityLabel={`${CODE_LENGTH} haneli kod`}
            placeholder="12345678"
            value={kod}
            onChangeText={(metin) => {
              const rakamlar = metin.replace(/\D/g, '').slice(0, CODE_LENGTH);
              setKod(rakamlar);
              if (hata) setHata(null);
            }}
            onSubmitEditing={() => kodTamam && !dogrulaniyor && void dogrula(kod)}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            maxLength={CODE_LENGTH}
            autoFocus
            editable={!dogrulaniyor}
            style={styles.kodGirdisi}
            error={
              hata === 'gecersiz-kod'
                ? 'Kod yanlış ya da süresi dolmuş. Tekrar dene ya da yeni bir kod iste.'
                : hata === 'bilinmeyen'
                  ? 'Giriş yapılamadı. Biraz sonra tekrar dene.'
                  : null
            }
          />

          <AnaButon
            baslik={dogrulaniyor ? 'Doğrulanıyor' : 'Giriş yap'}
            onPress={() => void dogrula(kod)}
            pasif={!kodTamam}
            mesgul={dogrulaniyor}
          />

          <View style={styles.satir}>
            <Pressable onPress={() => router.back()} accessibilityRole="button">
              <Text style={styles.baglanti}>E-postayı değiştir</Text>
            </Pressable>
            {kalanSaniye > 0 ? (
              <Text style={styles.sayac}>Tekrar gönder · {sureyiBicimle(kalanSaniye)}</Text>
            ) : (
              <Pressable
                onPress={() => void tekrarGonder()}
                disabled={yenidenGonderiliyor}
                accessibilityRole="button"
              >
                <Text style={s.baglantiMetni}>
                  {yenidenGonderiliyor ? 'Gönderiliyor…' : 'Kodu tekrar gönder'}
                </Text>
              </Pressable>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </StackScene>
  );
}

/** 42 → "0:42" */
function sureyiBicimle(saniye: number): string {
  return `${Math.floor(saniye / 60)}:${String(saniye % 60).padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  doldur: { flex: 1 },
  kodGirdisi: {
    fontSize: 18,
    lineHeight: 24,
    fontFamily: FONT.semibold,
    letterSpacing: 5,
  },
  baglanti: {
    fontFamily: FONT.bold,
    fontSize: 16,
    lineHeight: 22,
    color: RENK.metin,
    paddingVertical: 11,
  },
  satir: {
    marginTop: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sayac: {
    fontSize: 14,
    lineHeight: 20,
    color: RENK.ikincil,
    paddingVertical: 12,
  },
});
