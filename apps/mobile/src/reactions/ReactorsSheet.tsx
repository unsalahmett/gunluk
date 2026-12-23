import { useCallback } from "react";
import {
  Animated,
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RENK } from "../giris/tema";
import { FONT } from "../theme/fonts";
import { useAsyncData } from "../lib/use-async-data";
import { fetchReactors, type Reactor } from "./reactors-api";
import Text from "../ui/AppText";
import GlassView from "../ui/glass/GlassView";
import { useSheetRise } from "../ui/glass/use-sheet-rise";

type ReactorsSheetProps = {
  entryId: string;
  /** Oturumdaki kişi; kendi satırında "(sen)" yazar. */
  viewerId: string;
  visible: boolean;
  onClose: () => void;
};

export const REACTORS_ERROR_MESSAGE =
  "Tepkiler yüklenemedi. Bağlantını kontrol edip tekrar dene.";
const UNKNOWN_NAME = "İsimsiz kullanıcı";

/**
 * 10 · GNL-5.4-T1 · Kayıt detayında tepki özetine dokununca açılan alt sayfa: tepki bırakanların adı ve emojisi,
 * en yeni üstte (AC1). Kaydı görebilen herkes aynı listeyi görür (AC2, yetki RLS'te). Liste her açılışta yeniden
 * okunur (liste yalnız pencere açıkken bağlanır); tepkisini geri alan kişi listede olmaz (AC3).
 */
export default function ReactorsSheet({
  entryId,
  viewerId,
  visible,
  onClose,
}: ReactorsSheetProps) {
  const insets = useSafeAreaInsets();
  // Karartma yerinde solar, panel alttan kayar (slide karartmayı da kaydırıyordu).
  const riseStyle = useSheetRise(visible);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityLabel="Kapat"
      >
        {/* İçerideki dokunuşlar arka plana geçip pencereyi kapatmasın. */}
        <Animated.View style={riseStyle}>
        <Pressable
          style={{ padding: 12, paddingBottom: insets.bottom + 12 }}
          onPress={() => undefined}
          accessibilityViewIsModal
        >
          <GlassView variant="clear" radius={28} style={styles.sheet}>
            <View style={styles.handle} />
            <Text style={styles.title} accessibilityRole="header">
              Tepkiler
            </Text>

            {visible ? (
              <ReactorList entryId={entryId} viewerId={viewerId} />
            ) : null}

            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              style={({ pressed }) => [styles.close, pressed && styles.pressed]}
            >
              <Text style={styles.closeText}>Kapat</Text>
            </Pressable>
          </GlassView>
        </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

function ReactorList({
  entryId,
  viewerId,
}: {
  entryId: string;
  viewerId: string;
}) {
  const load = useCallback(() => fetchReactors(entryId), [entryId]);
  const { data, failed, loading, reload } = useAsyncData<Reactor[]>(load);

  return (
    <>
      {loading && !data ? (
        <ActivityIndicator
          style={styles.loading}
          color={RENK.vurgu}
          accessibilityLabel="Yükleniyor"
        />
      ) : failed || !data ? (
        <View style={styles.message}>
          <Text style={styles.error}>{REACTORS_ERROR_MESSAGE}</Text>
          <Pressable
            onPress={reload}
            accessibilityRole="button"
            style={({ pressed }) => [styles.retry, pressed && styles.pressed]}
          >
            <Text style={styles.retryText}>Tekrar dene</Text>
          </Pressable>
        </View>
      ) : data.length === 0 ? (
        <Text style={[styles.message, styles.empty]}>
          Bu kayda henüz tepki bırakılmadı.
        </Text>
      ) : (
        <FlatList
          style={styles.list}
          data={data}
          keyExtractor={(item) => item.userId}
          renderItem={({ item }) => {
            const name = item.name ?? UNKNOWN_NAME;
            const label = item.userId === viewerId ? `${name} (sen)` : name;
            return (
              <View
                style={styles.row}
                accessibilityLabel={`${label}, ${item.emoji} tepkisi`}
              >
                <Text style={styles.name} numberOfLines={1}>
                  {label}
                </Text>
                <Text style={styles.emoji}>{item.emoji}</Text>
              </View>
            );
          }}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(30,34,40,0.32)",
  },
  sheet: {
    backgroundColor: "rgba(255,255,255,0.7)",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 20,
    gap: 12,
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: RENK.cizgi,
  },
  title: {
    fontFamily: FONT.bold,
    fontSize: 18,
    lineHeight: 24,
    color: RENK.metin,
  },
  loading: { paddingVertical: 24 },
  message: { paddingVertical: 16, gap: 12 },
  empty: { fontSize: 15, lineHeight: 22, color: RENK.ikincil },
  error: {
    fontFamily: FONT.semibold,
    fontSize: 15,
    lineHeight: 22,
    color: RENK.hata,
  },
  // Revize (Şükran, 23 Aralık): panelin yüzdelik maxHeight'ı ölçüsü belirsiz bir kutuya göre hesaplanınca liste
  // sıfır yüksekliğe çöküyor, "1 kişi tepki bıraktı" denip kimse görünmüyordu. Liste kendi boyunda, en çok 360 olur.
  list: { flexGrow: 0, flexShrink: 0, maxHeight: 360 },
  row: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  name: { flex: 1, fontSize: 15, lineHeight: 22, color: RENK.metin },
  emoji: { fontSize: 22, lineHeight: 28 },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: RENK.cizgi },
  retry: { alignSelf: "flex-start", height: 44, justifyContent: "center" },
  retryText: { fontFamily: FONT.semibold, fontSize: 15, color: RENK.baglanti },
  close: {
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 26,
    backgroundColor: "#FFFFFF",
  },
  closeText: { fontFamily: FONT.bold, fontSize: 16, color: RENK.metin },
  pressed: { opacity: 0.7 },
});
