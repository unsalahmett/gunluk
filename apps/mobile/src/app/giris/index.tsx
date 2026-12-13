import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AlanHatasi, AnaButon, UyariKutusu, girisStilleri as s } from '../../giris/GirisBilesenleri';
import type { GirisHatasi } from '../../giris/giris-islemleri';
import { epostaGecerliMi, CODE_LENGTH, kodGonder } from '../../giris/giris-islemleri';
import { RENK } from '../../giris/tema';

// 40 · Giriş ekranı, adım 1: e-posta. Tasarım: Giris-Eposta, -Dolu, -Gonderiliyor, -Kayitsiz, Giris-Baglanti-Yok.
export default function EpostaEkrani() {
  const [eposta, setEposta] = useState('');
  const [odakli, setOdakli] = useState(false);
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
    <SafeAreaView style={s.ekran}>
      <KeyboardAvoidingView
        style={s.ekran}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={s.icerik} keyboardShouldPersistTaps="handled">
          {hata === 'baglanti' ? (
            <UyariKutusu>İnternet bağlantısı yok. Bağlandığında tekrar dene.</UyariKutusu>
          ) : null}
          {hata === 'cok-deneme' ? (
            <UyariKutusu>Çok fazla deneme yaptın. Biraz bekleyip tekrar dene.</UyariKutusu>
          ) : null}

          <Logo />
          <Text style={s.baslik} accessibilityRole="header">
            Giriş yap
          </Text>
          <Text style={s.aciklama}>
            Divizyon’a kayıtlı e-posta adresini yaz. Sana {CODE_LENGTH} haneli bir kod gönderelim.
          </Text>

          <Text style={s.etiket} nativeID="eposta-etiketi">
            E-posta
          </Text>
          <TextInput
            value={eposta}
            onChangeText={(metin) => {
              setEposta(metin);
              if (hata) setHata(null);
            }}
            onFocus={() => setOdakli(true)}
            onBlur={() => setOdakli(false)}
            onSubmitEditing={() => gecerli && !gonderiliyor && void gonder()}
            placeholder="ad@ornek.com"
            placeholderTextColor={RENK.ikincil}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="send"
            editable={!gonderiliyor}
            accessibilityLabelledBy="eposta-etiketi"
            style={[
              s.girdi,
              odakli && s.girdiOdakli,
              (hata === 'kayitsiz' || hata === 'bilinmeyen') && s.girdiHatali,
            ]}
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

          <Text style={s.altNot}>
            Hesabın dört Divizyon uygulamasında ortak.{'\n'}Giriş yapamıyorsan program ekibine yaz.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Divizyon altıgeni yerine sade bir işaret; SVG için react-native-svg eklenince değişir. */
function Logo() {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: 44,
        height: 44,
        borderRadius: 12,
        backgroundColor: RENK.vurgu,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View style={{ width: 16, height: 16, borderRadius: 4, backgroundColor: RENK.zemin }} />
    </View>
  );
}
