import { useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputInstance } from 'react-native';
import { uuid } from 'expo-modules-core';

import type { PickedAttachment } from './attachments/attachment-types';
import AttachmentPicker from './attachments/AttachmentPicker';
import ExistingAttachmentsEditor from './attachments/ExistingAttachmentsEditor';
import type { RequestAttachment } from './attachments/request-attachments-query';
import { AUDIENCE_OPTIONS, DEFAULT_AUDIENCE, type Audience } from './audience';
import {
  EMPTY_PROJECT_PROPOSAL,
  isProjectProposal,
  isProjectProposalComplete,
  PROJECT_PROPOSAL_FIELDS,
  PROJECT_PROPOSAL_MAX_LENGTH,
  projectProposalToSend,
  trimProjectProposal,
  type ProjectProposal,
} from './project-proposal';
import { DESCRIPTION_MAX_LENGTH, TITLE_MAX_LENGTH, type RequestType } from './request-types';
import SelectField from './SelectField';
import type { SubmitFailure, SubmitResult } from './submit/submit-request';

export type NewRequest = {
  // Form açılınca bir kez üretilir, her denemede aynı gider: aynı talep iki kez oluşmaz (GNL-2.1-T6 · AC5).
  clientRequestId: string;
  typeId: string;
  subtypeId: string | null;
  title: string;
  description: string;
  audience: Audience;
  // Yalnız "Proje önerisi" türünde dolu; diğer türlerde her zaman null (GNL-2.3-T2).
  projectProposal: ProjectProposal | null;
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
      // Üst çubuğun solundaki öğe (geri düğmesi); sağında "Talebi oluştur" durur.
      leading?: ReactNode;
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
  const editing = props.mode === 'edit';
  const types = props.mode === 'edit' ? [] : props.types;
  const [clientRequestId] = useState(() => uuid.v4());
  const [send, setSend] = useState<SendState>({ phase: 'idle' });
  const [typeId, setTypeId] = useState<string | null>(null);
  const [subtypeId, setSubtypeId] = useState<string | null>(null);
  const [title, setTitle] = useState(props.mode === 'edit' ? props.initial.title : '');
  const [description, setDescription] = useState(props.mode === 'edit' ? props.initial.description : '');
  const [audience, setAudience] = useState<Audience>(DEFAULT_AUDIENCE);
  // Tür değişince yazılanlar silinmez; kullanıcı geri dönerse kaybolmaz. Ama yalnız proje önerisinde
  // görünür ve gönderilir (projectProposalToSend).
  const [proposal, setProposal] = useState<ProjectProposal>(
    props.mode === 'edit' && props.initial.projectProposal ? props.initial.projectProposal : EMPTY_PROJECT_PROPOSAL,
  );
  const [attachments, setAttachments] = useState<PickedAttachment[]>([]);
  // Düzenleme: talepte kalan mevcut ekler (Kaldır yalnız formdan çıkarır; talepten çıkması Kaydet ile).
  const [keptAttachments, setKeptAttachments] = useState<RequestAttachment[]>(
    props.mode === 'edit' ? props.initial.attachments : [],
  );
  // 33 · GNL-2.R1: yeni talepte "Talebi oluştur" pasif değildir; eksik alanla basılınca gönderilmez ve uyarı çıkar.
  // "Zorunlu alan" işaretleri ilk denemeden sonra görünür (düzenlemede her zaman).
  const [attempted, setAttempted] = useState(false);
  const titleRef = useRef<TextInputInstance>(null);

  const selectedType = types.find((type) => type.id === typeId);
  const subtypes = selectedType?.subtypes ?? [];

  const typeMissing = typeId === null;
  const titleMissing = title.trim().length === 0;
  const descriptionMissing = description.trim().length === 0;
  const sending = send.phase === 'sending';
  // Düzenlemede tür listesi gelmez (tür değiştirilemez); talebin proje önerisi olup olmadığını mevcut proje
  // alanları söyler (detay sorgusu yalnız proje önerisinde doldurur). Yeni talepte seçilen türün koduna bakılır.
  const isProposal =
    props.mode === 'edit' ? props.initial.projectProposal !== null : isProjectProposal(selectedType?.code);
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
  const showMissing = editing || attempted;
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

  function setProposalField(field: keyof ProjectProposal, value: string) {
    setProposal((previous) => ({ ...previous, [field]: value }));
  }

  function selectType(newTypeId: string) {
    setTypeId(newTypeId);
    // Tür değişince eski türün alt türü geçersiz olur.
    setSubtypeId(null);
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
      subtypeId,
      title: title.trim(),
      description: description.trim(),
      audience,
      projectProposal: projectProposalToSend(selectedType?.code, proposal),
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
    ? saving
      ? 'Kaydediliyor…'
      : 'Kaydet'
    : sending || send.phase === 'sent'
      ? 'Gönderiliyor…'
      : send.phase === 'failed'
        ? 'Tekrar dene'
        : 'Talebi oluştur';

  const submitButton = (
    <Pressable
      testID="request-submit"
      style={[editing ? styles.submit : styles.submitTop, !canSubmit && styles.submitDisabled]}
      onPress={() => void submit()}
      disabled={!canSubmit}
      accessibilityRole="button"
      accessibilityState={{ disabled: !canSubmit, busy: sending || saving }}
    >
      <Text style={styles.submitText}>{submitLabel}</Text>
    </Pressable>
  );

  // Uyarılar yeni talepte üst çubuğun hemen altında: düğme üstte olduğu için kişi uyarıyı orada görür.
  const notices = (
    <>
      {missingWarning !== null && (
        <View style={styles.failure} testID="missing-warning" accessibilityRole="alert">
          <Text style={styles.failureText}>{missingWarning}</Text>
        </View>
      )}
      {send.phase === 'failed' && (
        <View style={styles.failure} testID="submit-error" accessibilityRole="alert">
          <Text style={styles.failureText}>{FAILURE_MESSAGES[send.failure]}</Text>
        </View>
      )}
    </>
  );

  // 33 · GNL-2.R1 · Alan sırası: tür (açılır seçim), varsa alt tür, başlık, açıklama, kim görebilir, ekler.
  // Yeni talepte "Talebi oluştur" üst çubukta sabit durur; klavye açılınca da görünür kalır. Kaydırma alanı
  // klavye kadar içeri çekilir (iOS: automaticallyAdjustKeyboardInsets; Android'de pencere klavyeyle küçülür),
  // odaklanan alan klavyenin altında kalmaz.
  const fields = (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <Text style={styles.heading}>{editing ? 'Talebi düzenle' : 'Yeni talep'}</Text>

      {!editing && (
        <>
          <FieldLabel label="Tür" missing={showMissing && typeMissing} />
          <SelectField<string | null>
            testID="request-type-select"
            label="Tür"
            placeholder="Tür seç"
            options={types.map((type) => ({ value: type.id, label: type.name }))}
            value={typeId}
            onChange={(value) => {
              if (value !== null) selectType(value);
            }}
            invalid={showMissing && typeMissing}
          />
        </>
      )}

      {subtypes.length > 0 && (
        <>
          <FieldLabel label="Alt tür (isteğe bağlı)" missing={false} />
          <SelectField<string | null>
            testID="request-subtype-select"
            label="Alt tür"
            placeholder="Seçilmedi"
            // Alt tür zorunlu değil: "Seçilmedi" seçimi kaldırır.
            options={[
              { value: null, label: 'Seçilmedi' },
              ...subtypes.map((subtype) => ({ value: subtype.id, label: subtype.name })),
            ]}
            value={subtypeId}
            onChange={setSubtypeId}
          />
        </>
      )}

      <FieldLabel
        label="Başlık"
        missing={showMissing && titleMissing}
        right={
          <Text style={styles.counterInline} accessibilityLabel={`${title.length} / ${TITLE_MAX_LENGTH} karakter`}>
            {title.length}/{TITLE_MAX_LENGTH}
          </Text>
        }
      />
      <TextInput
        ref={titleRef}
        style={[styles.input, showMissing && titleMissing && styles.inputMissing]}
        value={title}
        onChangeText={setTitle}
        maxLength={TITLE_MAX_LENGTH}
        placeholder="Kısaca ne istiyorsun?"
        accessibilityLabel="Başlık"
      />

      <FieldLabel label="Açıklama" missing={showMissing && descriptionMissing} />
      <TextInput
        style={[styles.input, styles.multiline, showMissing && descriptionMissing && styles.inputMissing]}
        value={description}
        onChangeText={setDescription}
        maxLength={DESCRIPTION_MAX_LENGTH}
        placeholder="Ayrıntıları yaz"
        multiline
        textAlignVertical="top"
        accessibilityLabel="Açıklama"
      />
      <Text style={styles.counter}>
        {description.length}/{DESCRIPTION_MAX_LENGTH}
      </Text>

      {isProposal &&
        PROJECT_PROPOSAL_FIELDS.map((field) => {
          const value = proposal[field.key];
          const missing = showMissing && value.trim().length === 0;
          return (
            <View key={field.key} style={styles.field}>
              <FieldLabel label={field.title} missing={missing} />
              <TextInput
                style={[styles.input, styles.proposalInput, missing && styles.inputMissing]}
                value={value}
                onChangeText={(text) => setProposalField(field.key, text)}
                // 500'de yazı durur (AC2).
                maxLength={PROJECT_PROPOSAL_MAX_LENGTH}
                multiline
                textAlignVertical="top"
                accessibilityLabel={field.title}
              />
              <Text style={styles.counter}>
                {value.length}/{PROJECT_PROPOSAL_MAX_LENGTH}
              </Text>
            </View>
          );
        })}

      {!editing && <FieldLabel label="Kim görebilir?" missing={false} />}
      {!editing && AUDIENCE_OPTIONS.map((option) => (
        <Pressable
          key={option.value}
          style={[styles.audience, option.value === audience && styles.optionSelected]}
          onPress={() => setAudience(option.value)}
          accessibilityRole="radio"
          accessibilityState={{ selected: option.value === audience }}
        >
          <Text style={styles.audienceLabel}>{option.label}</Text>
          <Text style={styles.audienceDescription}>{option.description}</Text>
        </Pressable>
      ))}

      {editing && (
        <ExistingAttachmentsEditor
          attachments={keptAttachments}
          onRemove={(id) => setKeptAttachments((current) => current.filter((a) => a.id !== id))}
          disabled={saving}
        />
      )}
      <AttachmentPicker value={attachments} onChange={setAttachments} existingCount={keptAttachments.length} />

      {/* Düzenlemede "Kaydet" eskisi gibi formun sonunda (bu task yeni talep formu içindir). */}
      {editing && notices}
      {editing && submitButton}
    </ScrollView>
  );

  if (editing) return fields;

  return (
    <View style={styles.root}>
      <View style={styles.topBar}>
        <View style={styles.leading}>{props.leading}</View>
        {submitButton}
      </View>
      {(missingWarning !== null || send.phase === 'failed') && <View style={styles.notices}>{notices}</View>}
      {fields}
    </View>
  );
}

function FieldLabel({ label, missing, right }: { label: string; missing: boolean; right?: ReactNode }) {
  return (
    <View style={styles.fieldLabel}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.fieldLabelRight}>
        {missing && <Text style={styles.missingText}>Zorunlu alan</Text>}
        {right}
      </View>
    </View>
  );
}

const RED = '#c62828';
const BLUE = '#1565c0';

// Dokunma alanı en az 44 px (erişilebilirlik; giriş ekranında da aynı kural, #46).
const MIN_TOUCH_SIZE = 44;

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  leading: { flexShrink: 1 },
  notices: { paddingHorizontal: 16 },
  container: { padding: 16, gap: 6 },
  failure: { borderWidth: 1, borderColor: RED, borderRadius: 8, padding: 12, marginTop: 8 },
  failureText: { fontSize: 14, color: RED },
  heading: { fontSize: 22, fontWeight: '700', marginBottom: 8 },
  fieldLabel: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  fieldLabelRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  counterInline: { fontSize: 12, color: '#666' },
  label: { fontSize: 15, fontWeight: '600' },
  missingText: { fontSize: 13, color: RED },
  optionSelected: { borderColor: BLUE, backgroundColor: '#e3f2fd' },
  input: {
    minHeight: MIN_TOUCH_SIZE,
    borderWidth: 1,
    borderColor: '#bbb',
    borderRadius: 8,
    padding: 10,
    fontSize: 15,
  },
  inputMissing: { borderColor: RED },
  multiline: { minHeight: 120 },
  field: { gap: 6 },
  proposalInput: { minHeight: 80 },
  counter: { alignSelf: 'flex-end', fontSize: 12, color: '#666' },
  audience: {
    minHeight: MIN_TOUCH_SIZE,
    borderWidth: 1,
    borderColor: '#bbb',
    borderRadius: 8,
    padding: 10,
    gap: 2,
  },
  audienceLabel: { fontSize: 15, fontWeight: '600' },
  audienceDescription: { fontSize: 13, color: '#555' },
  submit: {
    minHeight: MIN_TOUCH_SIZE,
    marginTop: 20,
    backgroundColor: BLUE,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitTop: {
    minHeight: MIN_TOUCH_SIZE,
    backgroundColor: BLUE,
    borderRadius: 22,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitDisabled: { backgroundColor: '#9e9e9e' },
  submitText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
