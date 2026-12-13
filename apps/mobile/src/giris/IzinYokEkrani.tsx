import { StyleSheet, View } from "react-native";

import { IkincilButon } from "./GirisBilesenleri";
import { RENK } from "./tema";
import Text from "../ui/AppText";
import StackScene from "../ui/StackScene";
import GlassView from "../ui/glass/GlassView";
import Icon from "../ui/Icon";
import { FONT } from "../theme/fonts";

type Tur = "rol-yok" | "yazma-izni-yok";

const METINLER: Record<Tur, { baslik: string; aciklama: string }> = {
  // Tasarım: Giris-Rol-Yok
  "rol-yok": {
    baslik: "Hesabına henüz rol atanmamış",
    aciklama:
      "Giriş yaptın ama Günlük’ü kullanmak için bir rolün olması gerekiyor. Program ekibi rolünü tanımlayınca buradan devam edebilirsin.",
  },
  // Tasarım: Giris-Yazma-Izni-Yok
  "yazma-izni-yok": {
    // Bu ekranı yalnızca Direktörlük görür; katılımcı, mentor ve program ekibi kayıt oluşturabilir.
    baslik: "Direktörlük hesabıyla kayıt oluşturulmuyor",
    aciklama:
      "Günlük’te kayıt oluşturma katılımcılara, mentorlara ve program ekibine açık. Kayıtları web panelinden takip edebilirsin.",
  },
};

type Props = {
  tur: Tur;
  onCikis: () => void;
};

/**
 * Girişten sonra izin yoksa gösterilen bilgilendirme ekranı.
 * Örnek (10 · GNL-1.1-T2, AC1):
 *   if (!(await izinVarMi('entries', 'create'))) return <IzinYokEkrani tur="yazma-izni-yok" onCikis={...} />;
 */
export default function IzinYokEkrani({ tur, onCikis }: Props) {
  const metin = METINLER[tur];
  return (
    <StackScene>
      <View style={styles.ekran}>
        <View style={styles.orta}>
          <GlassView variant="clear" radius={32} style={styles.simge}>
            <View style={styles.simgeIc}>
              <Icon name="profile" color={RENK.gunlukVurgu} size={28} />
            </View>
          </GlassView>
          <Text style={styles.baslik} accessibilityRole="header">
            {metin.baslik}
          </Text>
          <Text style={styles.aciklama}>{metin.aciklama}</Text>
        </View>
        <IkincilButon baslik="Çıkış yap" onPress={onCikis} />
        <Text style={styles.not}>
          Bir sorun olduğunu düşünüyorsan program ekibine yaz.
        </Text>
      </View>
    </StackScene>
  );
}

const styles = StyleSheet.create({
  ekran: {
    flex: 1,
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  orta: {
    flex: 1,
    justifyContent: "center",
    gap: 14,
  },
  simge: {
    width: 64,
    height: 64,
  },
  simgeIc: { flex: 1, alignItems: "center", justifyContent: "center" },
  baslik: {
    marginTop: 10,
    fontFamily: FONT.bold,
    fontSize: 26,
    lineHeight: 32,
    color: RENK.metin,
  },
  aciklama: {
    fontSize: 15,
    lineHeight: 23,
    color: RENK.ikincil,
  },
  not: {
    marginTop: 12,
    fontSize: 14,
    textAlign: "center",
    color: RENK.ikincil,
  },
});
