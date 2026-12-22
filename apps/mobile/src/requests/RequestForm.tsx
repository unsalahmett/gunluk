import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { uuid } from 'expo-modules-core';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Text, { TextInput } from '../ui/AppText';
import GlassButton from '../ui/glass/GlassButton';
import GlassField from '../ui/glass/GlassField';
import Icon from '../ui/Icon';
import type { PickedAttachment } from './attachments/attachment-types';
import AttachmentPicker from './attachments/AttachmentPicker';
import ExistingAttachmentsEditor from './attachments/ExistingAttachmentsEditor';
import type { RequestAttachment } from './attachments/request-attachments-query';
import { DEFAULT_AUDIENCE, type Audience } from './audience';
import {
  EMPTY_PROJECT_PROPOSAL,
  isProjectProposalComplete,
  PROJECT_PROPOSAL_FIELDS,
  PROJECT_PROPOSAL_MAX_LENGTH,
  trimProjectProposal,
  type ProjectProposal,
} from './project-proposal';
import { requestTypeColors } from './request-badge-colors';
import { DESCRIPTION_MAX_LENGTH, TITLE_MAX_LENGTH, type RequestType } from './request-types';
import type { SubmitFailure, SubmitResult } from './submit/submit-request';

/**
 * 33 · GNL-2.R1 · Sade talep formu (PO revizesi 20 Aralık, Sueda'nın tasarımı #189): önce "Ne hakkında?" listesinden
 * tür seçilir (Destek / Geri bildirim, tablodan), sonra başlık, açıklama ve isteğe bağlı ek. Kategori (alt tür),
 * proje önerisi ve "Kim görebilir?" yeni talepte yok; talep varsayılan görünürlükle açılır, alıcıyı program ekibi
 * panelden seçer. Eski proje önerilerinin düzenlemesi (mode: 'edit') proje alanlarıyla açılmaya devam eder.
 */
export type NewRequest = {
  // Form açılınca bir kez üretilir, her denemede aynı gider: aynı talep iki kez oluşmaz (GNL-2.1-T6 · AC5).
  clientRequestId: string;
  typeId: string;
  /** Yeni talepte alt tür yok (33 · GNL-2.R1); her zaman null. */
  subtypeId: null;
  title: string;
  description: string;
  /** "Kim görebilir?" formda yok (33 · GNL-2.R1); her zaman varsayılan. */
  audience: Audience;
  /** Yeni talepte proje önerisi yok (33 · GNL-2.R1); her zaman null. */
  projectProposal: null;
  attachments: PickedAttachment[];
};

/** Düzenlemede değişebilen alanlar (GNL-2.4-T2). Tür ve "Kim görebilir" değiştirilemez (GNL-2.4-T1). */
export type RequestEdit = {
  title: string;
  description: string;
  // Proje önerisinin dört alanı (AC4); talep proje önerisi değilse null ve form alanları göstermez.
  projectProposal: ProjectProposal | null;
  // Ekler (AC1): talepte kalan mevcut ekler ve formda yeni seçilenler. Kaldırılanlar başlangıçtakilerle farktır.
  attachments: RequestAttachment[];
  newAttachments: PickedAttachment[];
};

type Props =
  | {
      mode?: 'create';
      // Tür ve alt tür listesi tablodan okunup verilir (request-types-query.ts).
      types: RequestType[];
      // Talebi gönderir ve sonucu döner (GNL-2.1-T6). Hatada alanlar ve ekler formda kalır, "Tekrar dene" aynı
      // talebi yeniden gönderir.
      onSubmit: (request: NewRequest) => Promise<SubmitResult>;
      // 33 · GNL-2.R1: gönderilince çağrılır; ekran talep detayını açar ve bildirimi gösterir.
      onSubmitted: (result: { requestId: string; trackingNo: string }) => void;
      // Sol üstteki kapat düğmesi.
      onBack: () => void;
    }
  | {
      // 19 · GNL-2.4-T2 · Düzenleme: form talebin mevcut başlığı, açıklaması ve (proje önerisiyse) dört proje
      // alanıyla açılır. Tür, alt tür ve "Kim görebilir" değiştirilemediği için gösterilmez. Mevcut ekler
      // kaldırılabilir, yeni ek eklenebilir (AC1); sayı sınırı mevcut ve yeni eklerin toplamına uygulanır.
      mode: 'edit';
      initial: RequestEdit;
      onSave: (changes: RequestEdit) => void;
      // Kaydetme sürerken "Kaydet" pasif olur; iki kez basılamaz.
      saving?: boolean;
      onBack: () => void;
    };

// Hata metni: ne oldu + ne yapmalı; teknik terim yok. offline metni 33 · GNL-2.R1'den.
const FAILURE_MESSAGES: Record<SubmitFailure, string> = {
  offline: 'Bağlantı yok, bağlantı gelince gönderebilirsin.',
  rejected: 'Talep gönderilemedi. Yazdıkların ve eklerin silinmedi; biraz sonra tekrar dene.',
};

type SendState =
  | { phase: 'idle' }
  | { phase: 'sending' }
  | { phase: 'failed'; failure: SubmitFailure }
  // Gönderildi: ekran detaya geçerken form ikinci kez gönderilmesin.
  | { phase: 'sent' };

export default function RequestForm(props: Props) {
  const insets = useSafeAreaInsets();
  const editing = props.mode === 'edit';
  const types = props.mode === 'edit' ? [] : props.types;
  const [clientRequestId] = useState(() => uuid.v4());
  const [send, setSend] = useState<SendState>({ phase: 'idle' });
  const [typeId, setTypeId] = useState<string | null>(null);
  const [title, setTitle] = useState(props.mode === 'edit' ? props.initial.title : '');
  const [description, setDescription] = useState(props.mode === 'edit' ? props.initial.description : '');
  // Proje alanları yalnız eski bir proje önerisi düzenlenirken görünür.
  const [proposal, setProposal] = useState<ProjectProposal>(
    props.mode === 'edit' && props.initial.projectProposal ? props.initial.projectProposal : EMPTY_PROJECT_PROPOSAL,
  );
  const [attachments, setAttachments] = useState<PickedAttachment[]>([]);
  // Düzenleme: talepte kalan mevcut ekler (Kaldır yalnız formdan çıkarır; talepten çıkması Kaydet ile).
  const [keptAttachments, setKeptAttachments] = useState<RequestAttachment[]>(
    props.mode === 'edit' ? props.initial.attachments : [],
  );
  // "Zorunlu alan" uyarısı alana ilk dokunup çıkınca görünür; boş açılan form kırmızı başlamaz.
  const [touched, setTouched] = useState<ReadonlySet<string>>(new Set());
  // 33 · GNL-2.R1: yeni talepte "Talebi oluştur" pasif değildir; eksik alanla basılınca gönderilmez ve uyarı çıkar.
  // "Zorunlu alan" işaretleri ilk denemeden sonra görünür (düzenlemede alana dokunulunca, eskisi gibi).
  const [attempted, setAttempted] = useState(false);
  const titleRef = useRef<ComponentRef<typeof TextInput>>(null);

  const selectedType = types.find((type) => type.id === typeId);

  const typeMissing = typeId === null;
  const titleMissing = title.trim().length === 0;
  const descriptionMissing = description.trim().length === 0;
  const sending = send.phase === 'sending';
  // Proje önerisi yeni talepte yok; düzenlemede talep eski bir proje önerisiyse mevcut proje alanları gelir.
  const isProposal = props.mode === 'edit' && props.initial.projectProposal !== null;
  const proposalMissing = isProposal && !isProjectProposalComplete(proposal);
  // Düzenlemede tür zaten seçilidir; "Kaydet" yalnız bir şey değişince açılır.
  const changed =
    props.mode === 'edit' &&
    (title.trim() !== props.initial.title ||
      description.trim() !== props.initial.description ||
      keptAttachments.length !== props.initial.attachments.length ||
      attachments.length > 0 ||
      (props.initial.projectProposal !== null &&
        PROJECT_PROPOSAL_FIELDS.some(
          (field) => proposal[field.key].trim() !== props.initial.projectProposal?.[field.key],
        )));
  const saving = props.mode === 'edit' && props.saving === true;
  const canSubmit = editing
    ? !titleMissing && !descriptionMissing && !proposalMissing && changed && !saving
    : !sending && send.phase !== 'sent';
  const missingFields = [
    typeMissing && !editing ? 'Tür' : null,
    titleMissing ? 'Başlık' : null,
    descriptionMissing ? 'Açıklama' : null,
    proposalMissing ? 'proje önerisi alanları' : null,
  ].filter((field): field is string => field !== null);
  // Uyarı: yalnız başlık eksikse onu söyler (AC: başlık boşsa uyarı); birden çok alan eksikse hepsini sayar.
  const missingWarning =
    !editing && attempted && missingFields.length > 0
      ? missingFields.length === 1 && titleMissing
        ? 'Başlık boş. Talebi göndermek için bir başlık yaz.'
        : `Talep gönderilmedi. Doldurman gerekenler: ${missingFields.join(', ')}.`
      : null;

  function touch(key: string) {
    setTouched((previous) => (previous.has(key) ? previous : new Set(previous).add(key)));
  }

  function setProposalField(field: keyof ProjectProposal, value: string) {
    setProposal((previous) => ({ ...previous, [field]: value }));
  }

  function selectType(newTypeId: string) {
    setTypeId(newTypeId);
  }

  async function submit() {
    if (!canSubmit) return;
    if (props.mode === 'edit') {
      props.onSave({
        title: title.trim(),
        description: description.trim(),
        projectProposal: isProposal ? trimProjectProposal(proposal) : null,
        attachments: keptAttachments,
        newAttachments: attachments,
      });
      return;
    }
    setAttempted(true);
    if (missingFields.length > 0 || typeId === null) {
      // Başlık eksikse imleç başlığa gider: kişi uyarıyla birlikte nereye yazacağını görür.
      if (titleMissing) titleRef.current?.focus();
      return;
    }
    setSend({ phase: 'sending' });
    const result = await props.onSubmit({
      clientRequestId,
      typeId,
      subtypeId: null,
      title: title.trim(),
      description: description.trim(),
      audience: DEFAULT_AUDIENCE,
      projectProposal: null,
      attachments,
    });
    if (result.ok) {
      setSend({ phase: 'sent' });
      props.onSubmitted({ requestId: result.requestId, trackingNo: result.trackingNo });
    } else {
      setSend({ phase: 'failed', failure: result.failure });
    }
  }

  const submitLabel = editing
    ? 'Kaydet'
    : sending || send.phase === 'sent'
      ? 'Gönderiliyor…'
      : send.phase === 'failed'
        ? 'Tekrar dene'
        : 'Talebi oluştur';

  const typeColors = selectedType ? requestTypeColors(selectedType.name) : null;
  const titleError = titleMissing && (touched.has('title') || attempted);
  const descriptionError = descriptionMissing && (touched.has('description') || attempted);
  // Yeni talepte iki adım (yerel tasarım çalışması): önce "Ne hakkında?" listesinden tür seçilir, sonra form açılır.
  // Tür değiştirilince yazılanlar silinmez.
  const choosingType = !editing && typeId === null;

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <GlassButton
          testID="top-bar-back"
          variant="clear"
          height={44}
          accessibilityLabel={editing ? 'Vazgeç' : 'Kapat'}
          onPress={saving ? () => undefined : props.onBack}
          icon={<Icon name="close" color={RENK.metin} size={20} />}
          style={styles.round}
        />
        <Text style={styles.topTitle} accessibilityRole="header" numberOfLines={1}>
          {editing ? 'Talebi düzenle' : 'Yeni talep'}
        </Text>
        {choosingType ? (
          <View style={styles.round} />
        ) : (
          <GlassButton
            testID="request-submit"
            label={editing ? 'Kaydet' : send.phase === 'failed' ? 'Tekrar dene' : 'Gönder'}
            accessibilityLabel={submitLabel}
            height={44}
            disabled={!canSubmit}
            busy={sending || saving}
            onPress={() => void submit()}
            icon={<Icon name={editing ? 'check' : 'send'} color={RENK.turuncuUstu} size={18} bold />}
          />
        )}
      </View>
      {missingWarning !== null && (
        <View style={styles.notice} testID="missing-warning" accessibilityRole="alert">
          <Text style={styles.failureText}>{missingWarning}</Text>
        </View>
      )}
      {send.phase === 'failed' && (
        <View style={styles.notice} testID="submit-error" accessibilityRole="alert">
          <Text style={styles.failureText}>
            {FAILURE_MESSAGES[send.failure]}
          </Text>
        </View>
      )}

      {choosingType ? (
        <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 32 }]}>
          <View style={styles.intro}>
            <Text style={styles.introTitle}>Ne hakkında?</Text>
            <Text style={styles.introText}>Türü seç; talebin doğru ekibe gider.</Text>
          </View>
          <View accessibilityRole="radiogroup" testID="request-type-menu" style={styles.group}>
            {types.map((type, index) => {
              const colors = requestTypeColors(type.name);
              const hint = TYPE_HINTS[type.name.trim().toLocaleLowerCase('tr-TR')];
              const last = index === types.length - 1;
              return (
                <Pressable
                  key={type.id}
                  testID={`request-type-${type.id}`}
                  onPress={() => selectType(type.id)}
                  accessibilityRole="radio"
                  accessibilityLabel={hint ? `${type.name}. ${hint}` : type.name}
                  accessibilityState={{ selected: false, checked: false }}
                  style={({ pressed }) => [styles.typeRow, pressed && styles.rowPressed]}
                >
                  <View style={[styles.typeCircle, { backgroundColor: colors.background }]}>
                    <Icon name="requests" color={colors.color} size={19} bold />
                  </View>
                  <View style={[styles.typeRowBody, !last && styles.divider]}>
                    <View style={styles.typeRowText}>
                      <Text style={styles.typeName}>{type.name}</Text>
                      {hint ? (
                        <Text style={styles.typeHint} numberOfLines={2}>
                          {hint}
                        </Text>
                      ) : null}
                    </View>
                    <Icon name="chevron-right" color="#B4B9C3" size={18} />
                  </View>
                </Pressable>
              );
            })}
          </View>
          <SlackHint />
        </ScrollView>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 32 }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          // Klavye açılınca kaydırma alanı içeri çekilir (iOS); odaklanan alan klavyenin altında kalmaz.
          automaticallyAdjustKeyboardInsets
        >
          {/* Seçilen tür: renkli başlık şeridi; "Değiştir" ilk adıma döner. */}
          {!editing && selectedType && typeColors ? (
            <View style={[styles.typeBanner, { backgroundColor: typeColors.background }]}>
              <View style={[styles.typeCircleSmall, { backgroundColor: RENK.yuzey }]}>
                <Icon name="requests" color={typeColors.color} size={16} bold />
              </View>
              <Text style={[styles.bannerText, { color: typeColors.color }]} numberOfLines={1}>
                {selectedType.name}
              </Text>
              <Pressable
                testID="request-type-change"
                onPress={() => setTypeId(null)}
                accessibilityRole="button"
                accessibilityLabel="Türü değiştir"
                hitSlop={10}
                style={styles.bannerChange}
              >
                <Text style={[styles.bannerChangeText, { color: typeColors.color }]}>Değiştir</Text>
              </Pressable>
            </View>
          ) : null}

          <View style={styles.section}>
            <Text style={styles.sectionLabel}>{'Talebin'.toLocaleUpperCase('tr-TR')}</Text>
            <View style={[styles.group, (titleError || descriptionError) && styles.groupError]}>
              <View style={[styles.fieldRow, styles.divider]}>
                <TextInput
                  ref={titleRef}
                  testID="request-title"
                  value={title}
                  onChangeText={setTitle}
                  onBlur={() => touch('title')}
                  maxLength={TITLE_MAX_LENGTH}
                  placeholder="Başlık"
                  placeholderTextColor="#A9AFBA"
                  style={styles.titleInput}
                  accessibilityLabel="Başlık"
                />
                <Text style={styles.counter}>{TITLE_MAX_LENGTH - title.length}</Text>
              </View>
              <TextInput
                testID="request-description"
                value={description}
                onChangeText={setDescription}
                onBlur={() => touch('description')}
                maxLength={DESCRIPTION_MAX_LENGTH}
                placeholder="Ne oldu, ne denedin? Ayrıntı ne kadar çoksa o kadar hızlı çözülür."
                placeholderTextColor="#A9AFBA"
                multiline
                style={styles.descriptionInput}
                accessibilityLabel="Açıklama"
              />
            </View>
            {titleError || descriptionError ? (
              <Text style={styles.fieldError}>
                {titleError && descriptionError ? 'Başlık ve açıklama zorunlu' : titleError ? 'Başlık zorunlu' : 'Açıklama zorunlu'}
              </Text>
            ) : null}
          </View>

          {isProposal &&
            PROJECT_PROPOSAL_FIELDS.map((field) => {
              const value = proposal[field.key];
              const missing = value.trim().length === 0;
              return (
                <GlassField
                  key={field.key}
                  label={field.title}
                  value={value}
                  onChangeText={(text) => setProposalField(field.key, text)}
                  onBlur={() => touch(field.key)}
                  // 500'de yazı durur (AC2).
                  maxLength={PROJECT_PROPOSAL_MAX_LENGTH}
                  multiline
                  minHeight={96}
                  hint={`${value.length} / ${PROJECT_PROPOSAL_MAX_LENGTH}`}
                  error={missing && (touched.has(field.key) || attempted) ? 'Zorunlu alan' : null}
                />
              );
            })}

          {editing && (
            <ExistingAttachmentsEditor
              attachments={keptAttachments}
              onRemove={(id) => setKeptAttachments((current) => current.filter((a) => a.id !== id))}
              disabled={saving}
            />
          )}
          {/* 33 · GNL-2.R1: isteğe bağlı ek. Sınırlar (sayı, boyut, biçim) bugünkü gibi; veritabanı da denetler. */}
          <AttachmentPicker value={attachments} onChange={setAttachments} existingCount={keptAttachments.length} />

          {!editing ? <SlackHint /> : null}
        </ScrollView>
      )}
    </View>
  );
}

// Tür listesindeki kısa açıklamalar (arayüz metni; türler tablodan gelir, eşleşmeyen türde açıklama görünmez).
const TYPE_HINTS: Record<string, string> = {
  destek: 'Bir sorun ya da ihtiyaç: hesap, ekipman, mekân, program',
  'geri bildirim': 'Program ya da uygulama hakkında görüş ve öneri',
};

/** 33 · GNL-2.R1: formun altında kısa yönlendirme; acil ekip işleri talep değil, Slack. */
function SlackHint() {
  return (
    <View style={styles.slackHint} testID="request-slack-hint">
      <Icon name="chat" color={RENK.ikincil} size={16} />
      <Text style={styles.slackHintText}>{"Acil ekip işleri için Slack'ten ekibine yaz."}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  slackHint: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4 },
  slackHintText: { flex: 1, fontFamily: FONT.medium, fontSize: 13, lineHeight: 18, color: RENK.ikincil },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
  round: { width: 44 },
  topTitle: { flex: 1, textAlign: 'center', fontFamily: FONT.bold, fontSize: 17, lineHeight: 22, color: RENK.metin },
  container: { paddingHorizontal: 16, paddingTop: 8, gap: 22 },
  notice: { marginHorizontal: 16, marginTop: 4, marginBottom: 4, borderRadius: 14, padding: 12, backgroundColor: RENK.hataZemin },
  failureText: { fontFamily: FONT.semibold, fontSize: 14, lineHeight: 20, color: RENK.hata },
  intro: { gap: 4, paddingHorizontal: 4, marginTop: 4 },
  introTitle: { fontFamily: FONT.bold, fontSize: 28, lineHeight: 34, letterSpacing: -0.4, color: RENK.metin },
  introText: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 21, color: RENK.ikincil },
  group: {
    backgroundColor: RENK.yuzey,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  groupError: { borderColor: RENK.hata },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(33,33,33,0.12)' },
  rowPressed: { backgroundColor: '#F6F7FA' },
  typeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 14 },
  typeCircle: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  typeRowBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 14, paddingRight: 14 },
  typeRowText: { flex: 1, gap: 2 },
  typeName: { fontFamily: FONT.bold, fontSize: 16, lineHeight: 21, color: RENK.metin },
  typeHint: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 18, color: RENK.ikincil },
  typeBanner: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 8, paddingRight: 14, height: 48, borderRadius: 24 },
  typeCircleSmall: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  bannerText: { flex: 1, fontFamily: FONT.bold, fontSize: 15 },
  bannerChange: { paddingVertical: 6 },
  bannerChangeText: { fontFamily: FONT.semibold, fontSize: 14, textDecorationLine: 'underline' },
  section: { gap: 8 },
  sectionLabel: {
    fontFamily: FONT.bold,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.4,
    color: RENK.ikincil,
    marginLeft: 4,
  },
  fieldRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, minHeight: 54 },
  titleInput: { flex: 1, fontFamily: FONT.bold, fontSize: 17, color: RENK.metin, paddingVertical: 14 },
  counter: { fontFamily: FONT.medium, fontSize: 12, color: '#A9AFBA' },
  descriptionInput: {
    fontFamily: FONT.regular,
    fontSize: 16,
    lineHeight: 23,
    color: RENK.metin,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
    minHeight: 150,
    textAlignVertical: 'top',
  },
  fieldError: { fontFamily: FONT.semibold, fontSize: 13, lineHeight: 18, color: RENK.hata, marginLeft: 4 },
});
