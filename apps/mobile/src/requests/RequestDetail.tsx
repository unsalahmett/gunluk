import { useEffect, useState, type ReactNode } from 'react';
import { Animated, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RENK } from '../giris/tema';
import { useReducedMotion } from '../lib/use-reduced-motion';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import GlassButton from '../ui/glass/GlassButton';
import GlassSheet from '../ui/glass/GlassSheet';
import Icon from '../ui/Icon';
import ScreenTopBar from '../ui/ScreenTopBar';
import { formatDate } from '../utils/format-date';
import RequestAttachments from './attachments/RequestAttachments';
import { AUDIENCE_OPTIONS } from './audience';
import MessageComposer from './messages/MessageComposer';
import RequestMessages from './messages/RequestMessages';
import type { RequestDetails } from './my-requests';
import ProjectProposalDetails from './ProjectProposalDetails';
import RequestAssignment from './RequestAssignment';
import { requestStatusName } from './request-badge-colors';
import { RequestStatusBadge } from './RequestBadges';
import RequestResolutions from './RequestResolutions';

type Props = {
  // null: talep yok ya da görme yetkisi yok. Asıl korumayı veritabanı (RLS, can_see_request) yapar;
  // yetkisi olmayana talep hiç gelmez, ekran yalnızca bunu kullanıcıya söyler.
  request: RequestDetails | null;
  onBack: () => void;
  // Verilmezse sağ üstteki "Düzenle" düğmesi görünmez (19 · GNL-2.4-T2). Kimin görebileceğine çağıran karar verir (request.canEdit).
  onEdit?: () => void;
  // Verilmezse "İptal et" düğmesi görünmez. Kimin görebileceğine çağıran karar verir (request.canEdit).
  onCancel?: () => void;
  // İptal isteği sürerken düğme pasif olur; iki kez basılamaz.
  cancelling?: boolean;
  // 28 · GNL-2.9-T2: "Çözüldü, kapat" ve "Yeniden aç" (RequestOutcomeActions). Verilmezse bölüm çizilmez.
  outcomeActions?: ReactNode;
  // Mesaj gönderilirken sunucu talebin kapandığını söylerse çağrılır: ekran talebi yeniden okur (AC5).
  onRequestChanged?: () => void;
};

type Tab = 'detail' | 'chat';

const TABS: { key: Tab; label: string }[] = [
  { key: 'detail', label: 'Detay' },
  { key: 'chat', label: 'Sohbet' },
];

export default function RequestDetail({
  request,
  onBack,
  onEdit,
  onCancel,
  cancelling = false,
  outcomeActions,
  onRequestChanged,
}: Props) {
  const insets = useSafeAreaInsets();
  // Her artışta mesaj bölümü yeniden kurulur ve mesajları yeniden okur (gönderimden sonra).
  const [messagesVersion, setMessagesVersion] = useState(0);
  const [tab, setTab] = useState<Tab>('detail');
  const [messageCount, setMessageCount] = useState<number | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);

  if (request === null) {
    return (
      <View style={styles.screen}>
        <ScreenTopBar title="Talep detayı" onBack={onBack} backLabel="Taleplerim" />
        <View style={styles.notFound}>
          {/* Yetkisiz ve olmayan talep için aynı mesaj: talebin var olup olmadığı belli edilmez. */}
          <Text style={styles.notFoundTitle}>Talep açılamadı</Text>
          <Text style={styles.notFoundDescription}>Bu talep bulunamadı ya da görme yetkin yok.</Text>
        </View>
      </View>
    );
  }

  const audience = AUDIENCE_OPTIONS.find((o) => o.value === request.audience);

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <GlassButton
          testID="top-bar-back"
          variant="clear"
          height={44}
          accessibilityLabel="Taleplerim"
          onPress={onBack}
          icon={<Icon name="chevron-left" color={RENK.metin} size={20} />}
          style={styles.back}
        />
        <View style={styles.headerTitle} pointerEvents="none">
          {tab === 'chat' ? (
            <>
              <Text style={styles.headerChatTitle} accessibilityRole="header" numberOfLines={1}>
                {request.title}
              </Text>
              <Text style={styles.headerSubtitle} numberOfLines={1}>
                {request.typeName} · {requestStatusName(request.status, request.statusLabel)}
              </Text>
            </>
          ) : (
            <Text style={styles.headerText} accessibilityRole="header" numberOfLines={1}>
              Talep detayı
            </Text>
          )}
        </View>
        <View style={styles.headerRight}>
          {onEdit ? (
            <GlassButton
              testID="request-edit"
              label="Düzenle"
              accessibilityLabel="Talebi düzenle"
              height={44}
              disabled={cancelling}
              onPress={onEdit}
              icon={<Icon name="pencil" color={RENK.turuncuUstu} size={18} />}
            />
          ) : null}
        </View>
      </View>
      <DetailTabs tab={tab} onChange={setTab} messageCount={messageCount} />

      {/* Detay ve Sohbet sekmelerinin altı #EDEFF4 (tasarım §2). İkisi de bağlı kalır: mesaj sayısı rozete baştan gelir. */}
      <View style={styles.content}>
        <View style={[styles.pane, tab !== 'detail' && styles.hidden]}>
          <ScrollView contentContainerStyle={[styles.detailContent, { paddingBottom: insets.bottom + 32 }]}>
            <View style={styles.card}>
              <View style={styles.cardHead}>
                <Icon name="requests" color={RENK.ikincil} size={18} />
                <Text style={styles.typeText} numberOfLines={1}>
                  {request.typeName} · {request.trackingNo.startsWith('#') ? request.trackingNo : `#${request.trackingNo}`}
                </Text>
                <RequestStatusBadge status={request.status} label={request.statusLabel} />
              </View>
              <Text style={styles.title} accessibilityRole="header">
                {request.title}
              </Text>
              <Text style={styles.description}>{request.description}</Text>
            </View>
            {/* 22 · GNL-2.3-T3: yalnız proje önerisinde dört alan; diğer türlerde bileşen hiçbir şey çizmez. */}
            <ProjectProposalDetails requestTypeCode={request.typeCode} proposal={request.projectProposal} />

            <View style={[styles.card, styles.infoGrid]}>
              {/* Talep sahibinin adı veride yok; yalnız kendi talebinde "Sen" yazılır. */}
              {request.isOwner ? <InfoCell label="Talep sahibi" value="Sen" /> : null}
              <InfoCell label="Açılma" value={formatDate(request.createdAt)} />
              <InfoCell label="Kim görebilir" value={audience?.label ?? request.audience} />
              {/* Alt türü olmayan talepte hücre hiç görünmez. */}
              {request.subtypeName !== null ? <InfoCell label="Alt tür" value={request.subtypeName} /> : null}
            </View>

            {/* 24 · GNL-2.5-T2: atanan grup/kişi ve üstlenenler; kendi verisini okur, ekran açıkken güncellenir. */}
            <RequestAssignment requestId={request.id} />

            {/* Ekler (GNL-2.2-T4, AC5): talebi görebilen herkese görünür; yetkiyi veritabanı korur. Eki yoksa bölüm çizilmez. */}
            <RequestAttachments requestId={request.id} />
            {/* 27 · GNL-2.8-T1: kesik çizgili çözüm kutusu; hiç çözüm yoksa bölüm çizilmez. */}
            <RequestResolutions requestId={request.id} />

            {outcomeActions}
            {onCancel ? (
              <Pressable
                testID="request-cancel"
                style={({ pressed }) => [styles.cancel, (cancelling || pressed) && styles.cancelDim]}
                onPress={() => setCancelOpen(true)}
                disabled={cancelling}
                accessibilityRole="button"
                accessibilityState={{ disabled: cancelling, busy: cancelling }}
              >
                <Text style={styles.cancelText}>{cancelling ? 'İptal ediliyor…' : 'Talebi iptal et'}</Text>
              </Pressable>
            ) : null}
          </ScrollView>
        </View>

        <KeyboardAvoidingView
          style={[styles.pane, tab !== 'chat' && styles.hidden]}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView contentContainerStyle={styles.chatContent} keyboardShouldPersistTaps="handled">
            {/* Yazışma (25 · GNL-2.10-T3): kendi yükleme ve hata durumu var; okunamazsa detay açık kalır. */}
            <RequestMessages key={messagesVersion} requestId={request.id} onCountChange={setMessageCount} />
          </ScrollView>
          {/* Mesaj yazma (CU-z8r3fe9h4v): kapalı ve iptal edilmiş talepte pasif, nedeni yazar. */}
          <View style={[styles.composer, { paddingBottom: insets.bottom + 12 }]}>
            <MessageComposer
              requestId={request.id}
              status={request.status}
              onSent={() => setMessagesVersion((n) => n + 1)}
              onClosed={onRequestChanged}
            />
          </View>
        </KeyboardAvoidingView>
      </View>

      {onCancel ? (
        <GlassSheet
          visible={cancelOpen}
          title="Talebi iptal et"
          description="Bu talebi iptal etmek istiyor musun? İptal edilen talep sorumluların listesinden kalkar ve bu işlem geri alınamaz."
          confirmLabel="İptal et"
          onCancel={() => setCancelOpen(false)}
          onConfirm={() => {
            setCancelOpen(false);
            onCancel();
          }}
        />
      ) : null}
    </View>
  );
}

// Detay / Sohbet sekmeleri: seçili sekmenin altındaki turuncu çizgi yaylanarak kayar (tasarım §6, 550 ms);
// "Hareketi azalt" açıksa anında. Sohbet'te mesaj sayısı koyu rozetle görünür.
function DetailTabs({
  tab,
  onChange,
  messageCount,
}: {
  tab: Tab;
  onChange: (tab: Tab) => void;
  messageCount: number | null;
}) {
  const reduced = useReducedMotion();
  const [position] = useState(() => new Animated.Value(0));
  const [width, setWidth] = useState(0);
  const target = tab === 'detail' ? 0 : 1;

  useEffect(() => {
    if (reduced) {
      position.setValue(target);
      return;
    }
    Animated.spring(position, {
      toValue: target,
      stiffness: 170,
      damping: 15,
      mass: 1,
      useNativeDriver: true,
    }).start();
  }, [target, reduced, position]);

  const half = width / 2;

  return (
    <View style={styles.tabs} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {TABS.map((item) => {
        const selected = item.key === tab;
        return (
          <Pressable
            key={item.key}
            testID={`request-tab-${item.key}`}
            onPress={() => onChange(item.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={styles.tab}
          >
            <Text style={[styles.tabText, selected && styles.tabTextSelected]}>{item.label}</Text>
            {item.key === 'chat' && messageCount !== null && messageCount > 0 ? (
              <View style={styles.badge} accessibilityLabel={`${messageCount} mesaj`}>
                <Text style={styles.badgeText}>{messageCount}</Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.underline,
          { width: Math.max(half - 32, 0), transform: [{ translateX: position.interpolate({ inputRange: [0, 1], outputRange: [0, half] }) }] },
        ]}
      />
    </View>
  );
}

function InfoCell({ label, value, muted = false }: { label: string; value: string; muted?: boolean }) {
  return (
    <View style={styles.infoCell}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={[styles.infoValue, muted && styles.infoValueMuted]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, minHeight: 68 },
  back: { width: 44, zIndex: 1 },
  // Başlık ekranın tam ortasında; düğmeler üstüne binmesin diye iki yandan 60 boşluk.
  headerTitle: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 76 },
  headerText: { fontFamily: FONT.bold, fontSize: 20, lineHeight: 26, letterSpacing: -0.2, color: RENK.metin },
  headerChatTitle: { fontFamily: FONT.bold, fontSize: 18, lineHeight: 24, letterSpacing: -0.2, color: RENK.metin },
  headerSubtitle: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 18, color: RENK.ikincil },
  headerRight: { marginLeft: 'auto', flexShrink: 0, zIndex: 1 },
  tabs: { flexDirection: 'row', backgroundColor: RENK.yuzey },
  tab: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  tabText: { fontFamily: FONT.semibold, fontSize: 16, lineHeight: 22, color: RENK.ikincil },
  tabTextSelected: { fontFamily: FONT.bold, color: RENK.metin },
  underline: { position: 'absolute', left: 16, bottom: 0, height: 3, borderRadius: 2, backgroundColor: RENK.turuncuKoyu },
  badge: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: RENK.metin,
  },
  badgeText: { fontFamily: FONT.bold, fontSize: 12, lineHeight: 16, color: RENK.yuzey },
  content: { flex: 1, backgroundColor: RENK.bgMuted },
  pane: { flex: 1 },
  hidden: { display: 'none' },
  detailContent: { padding: 16, gap: 10 },
  card: { padding: 16, gap: 10, borderRadius: 22, backgroundColor: RENK.yuzey },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  typeText: { flex: 1, minWidth: 0, fontFamily: FONT.regular, fontSize: 13, lineHeight: 18, color: RENK.ikincil },
  title: { fontFamily: FONT.bold, fontSize: 24, lineHeight: 30, letterSpacing: -0.3, color: RENK.metin },
  description: { fontFamily: FONT.regular, fontSize: 16, lineHeight: 24, color: RENK.metin },
  infoGrid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 0, rowGap: 14 },
  infoCell: { width: '50%', gap: 2, paddingRight: 8 },
  infoLabel: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 20, color: RENK.ikincil },
  infoValue: { fontFamily: FONT.bold, fontSize: 16, lineHeight: 22, color: RENK.metin },
  infoValueMuted: { fontFamily: FONT.regular, color: RENK.ikincil },
  cancel: {
    minHeight: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: RENK.yuzey,
  },
  cancelDim: { opacity: 0.6 },
  cancelText: { fontFamily: FONT.bold, fontSize: 15, color: RENK.hata },
  chatContent: { padding: 16, flexGrow: 1 },
  composer: { paddingHorizontal: 12, paddingTop: 10, backgroundColor: RENK.yuzey, borderTopWidth: 1, borderTopColor: RENK.cizgi },
  notFound: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24 },
  notFoundTitle: { fontFamily: FONT.bold, fontSize: 18, lineHeight: 24, color: RENK.metin },
  notFoundDescription: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 22, color: RENK.ikincil, textAlign: 'center' },
});
