import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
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
      // Talebi gönderir ve sonucu döner (GNL-2.1-T6). Başarıda "Talebiniz iletildi" görünür; hatada alanlar ve
      // ekler formda kalır, "Tekrar dene" aynı talebi yeniden gönderir.
      onSubmit: (request: NewRequest) => Promise<SubmitResult>;
      // Başarı ekranındaki "Taleplerim'e dön" düğmesi.
      onDone: () => void;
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

// Hata metni: ne oldu + ne yapmalı; teknik terim yok.
const FAILURE_MESSAGES: Record<SubmitFailure, string> = {
  offline: 'Bağlantı yok. Yazdıkların ve eklerin silinmedi; bağlantın gelince tekrar dene.',
  rejected: 'Talep gönderilemedi. Yazdıkların ve eklerin silinmedi; biraz sonra tekrar dene.',
};

type SendState =
  | { phase: 'idle' }
  | { phase: 'sending' }
  | { phase: 'failed'; failure: SubmitFailure }
  | { phase: 'sent'; trackingNo: string };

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
    : !typeMissing && !titleMissing && !descriptionMissing && !proposalMissing && !sending;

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
    if (typeId === null) return;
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
    setSend(result.ok ? { phase: 'sent', trackingNo: result.trackingNo } : { phase: 'failed', failure: result.failure });
  }

  if (send.phase === 'sent') {
    return (
      <View style={styles.sent} testID="request-sent">
        <Text style={styles.sentTitle} accessibilityRole="header">
          Talebiniz iletildi
        </Text>
        <Text style={styles.sentText}>Takip numarası</Text>
        <Text style={styles.trackingNo} selectable testID="tracking-no">
          {send.trackingNo}
        </Text>
        <Pressable
          style={styles.submit}
          onPress={props.mode === 'edit' ? undefined : props.onDone}
          accessibilityRole="button"
        >
          <Text style={styles.submitText}>{"Taleplerim'e dön"}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.heading}>{editing ? 'Talebi düzenle' : 'Yeni talep'}</Text>

      {!editing && <FieldLabel label="Tür" missing={typeMissing} />}
      <View style={styles.options}>
        {types.map((type) => (
          <Option
            key={type.id}
            label={type.name}
            selected={type.id === typeId}
            onPress={() => selectType(type.id)}
          />
        ))}
      </View>

      {subtypes.length > 0 && (
        <>
          <FieldLabel label="Alt tür (isteğe bağlı)" missing={false} />
          <View style={styles.options}>
            {subtypes.map((subtype) => (
              <Option
                key={subtype.id}
                label={subtype.name}
                selected={subtype.id === subtypeId}
                // Seçili alt türe tekrar basınca seçim kalkar; alt tür zorunlu değil.
                onPress={() => setSubtypeId(subtype.id === subtypeId ? null : subtype.id)}
              />
            ))}
          </View>
        </>
      )}

      <FieldLabel label="Başlık" missing={titleMissing} />
      <TextInput
        style={[styles.input, titleMissing && styles.inputMissing]}
        value={title}
        onChangeText={setTitle}
        maxLength={TITLE_MAX_LENGTH}
        placeholder="Kısaca ne istiyorsun?"
        accessibilityLabel="Başlık"
      />
      <Text style={styles.counter}>
        {title.length}/{TITLE_MAX_LENGTH}
      </Text>

      <FieldLabel label="Açıklama" missing={descriptionMissing} />
      <TextInput
        style={[styles.input, styles.multiline, descriptionMissing && styles.inputMissing]}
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
          const missing = value.trim().length === 0;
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

      {send.phase === 'failed' && (
        <View style={styles.failure} testID="submit-error" accessibilityRole="alert">
          <Text style={styles.failureText}>{FAILURE_MESSAGES[send.failure]}</Text>
        </View>
      )}

      <Pressable
        style={[styles.submit, !canSubmit && styles.submitDisabled]}
        onPress={() => void submit()}
        disabled={!canSubmit}
        accessibilityRole="button"
        accessibilityState={{ disabled: !canSubmit, busy: sending || saving }}
      >
        <Text style={styles.submitText}>
          {editing
            ? saving
              ? 'Kaydediliyor…'
              : 'Kaydet'
            : sending
              ? 'Gönderiliyor…'
              : send.phase === 'failed'
                ? 'Tekrar dene'
                : 'Gönder'}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

function FieldLabel({ label, missing }: { label: string; missing: boolean }) {
  return (
    <View style={styles.fieldLabel}>
      <Text style={styles.label}>{label}</Text>
      {missing && <Text style={styles.missingText}>Zorunlu alan</Text>}
    </View>
  );
}

function Option({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={[styles.option, selected && styles.optionSelected]}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
    >
      <Text>{label}</Text>
    </Pressable>
  );
}

const RED = '#c62828';
const BLUE = '#1565c0';

// Dokunma alanı en az 44 px (erişilebilirlik; giriş ekranında da aynı kural, #46).
const MIN_TOUCH_SIZE = 44;

const styles = StyleSheet.create({
  container: { padding: 16, gap: 6 },
  sent: { flex: 1, justifyContent: 'center', padding: 24, gap: 8 },
  sentTitle: { fontSize: 22, fontWeight: '700', textAlign: 'center' },
  sentText: { fontSize: 15, textAlign: 'center' },
  trackingNo: { fontSize: 24, fontWeight: '700', textAlign: 'center', marginBottom: 16 },
  failure: { borderWidth: 1, borderColor: RED, borderRadius: 8, padding: 12, marginTop: 8 },
  failureText: { fontSize: 14, color: RED },
  heading: { fontSize: 22, fontWeight: '700', marginBottom: 8 },
  fieldLabel: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  label: { fontSize: 15, fontWeight: '600' },
  missingText: { fontSize: 13, color: RED },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: {
    minHeight: MIN_TOUCH_SIZE,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#bbb',
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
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
  submitDisabled: { backgroundColor: '#9e9e9e' },
  submitText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
