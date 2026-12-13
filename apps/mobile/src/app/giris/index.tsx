import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';

import { AlanHatasi, AnaButon, GirisLogo, UyariKutusu, girisStilleri as s } from '../../giris/GirisBilesenleri';
import type { GirisHatasi } from '../../giris/giris-islemleri';
import { epostaGecerliMi, CODE_LENGTH, kodGonder } from '../../giris/giris-islemleri';
import Text from '../../ui/AppText';
import GlassField from '../../ui/glass/GlassField';
import StackScene from '../../ui/StackScene';

// 40 · Giriş ekranı, adım 1: e-posta. Tasarım: Giris-Eposta, -Dolu, -Gonderiliyor, -Kayitsiz, Giris-Baglanti-Yok.
export default function EpostaEkrani() {
  const [eposta, setEposta] = useState('');
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [hata, setHata] = useState<GirisHatasi | null>(null);

  const temizEposta = eposta.trim().toLowerCase();
  const gecerli = epostaGecerliMi(temizEposta);

  async function gonder() {
    setGonderiliyor(true);
    setHata(null);
    const sonuc = await kodGonder(temizEposta);
    setGonderiliyor(false);
    if (sonuc.tamam) {
      router.push({ pathname: '/giris/kod', params: { eposta: temizEposta } });
    } else {
      setHata(sonuc.hata);
    }
  }

  const butonBasligi = gonderiliyor
    ? 'Kod gönderiliyor'
    : hata === 'baglanti'
      ? 'Tekrar dene'
      : 'Kod gönder';

  return (
    <StackScene>
      <KeyboardAvoidingView
        style={styles.doldur}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={s.icerik} keyboardShouldPersistTaps="handled">
          {hata === 'baglanti' ? (
            <UyariKutusu baglantiYok>İnternet bağlantısı yok. Bağlandığında tekrar dene.</UyariKutusu>
          ) : null}
          {hata === 'cok-deneme' ? (
            <UyariKutusu>Çok fazla deneme yaptın. Biraz bekleyip tekrar dene.</UyariKutusu>
          ) : null}

          <GirisLogo />
          <Text style={s.baslik} accessibilityRole="header">
            Giriş yap
          </Text>
          <Text style={s.aciklama}>
            Divizyon’a kayıtlı e-posta adresini yaz. Adresine {CODE_LENGTH} haneli bir kod göndereceğiz.
          </Text>

          <GlassField
            label="E-posta"
            value={eposta}
            onChangeText={(metin) => {
              setEposta(metin);
              if (hata) setHata(null);
            }}
            onSubmitEditing={() => gecerli && !gonderiliyor && void gonder()}
            placeholder="ad@ornek.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="send"
            editable={!gonderiliyor}
          />
          {hata === 'kayitsiz' ? (
            <AlanHatasi>Bu e-posta Divizyon’da kayıtlı değil. Programa kaydolduğun adresi dene.</AlanHatasi>
          ) : null}
          {hata === 'bilinmeyen' ? (
            <AlanHatasi>Kod gönderilemedi. Biraz sonra tekrar dene.</AlanHatasi>
          ) : null}

          <AnaButon
            baslik={butonBasligi}
            onPress={() => void gonder()}
            pasif={!gecerli}
            mesgul={gonderiliyor}
          />

          <Text style={s.altNot}>Şifre yok. Hesabın programa kayıtlı e-postanla açılır.</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </StackScene>
  );
}

const styles = StyleSheet.create({ doldur: { flex: 1 } });
