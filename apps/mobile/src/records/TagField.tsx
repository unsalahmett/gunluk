import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import GlassField from '../ui/glass/GlassField';
import Icon from '../ui/Icon';
import { TAG_MAX_COUNT, TAG_MAX_LENGTH, tagKey } from './record-rules';
import { fetchOwnTags } from './save-entry-tags';

type Props = {
  tags: readonly string[];
  onChange: (tags: string[]) => void;
  /** Girdideki (henüz eklenmemiş) metin; form tutar, Kaydet'te bekleyen metin etikete çevrilir. */
  text: string;
  onTextChange: (text: string) => void;
  /** "En fazla 5 etiket" uyarısı; form da gösterebilsin diye dışarıda tutulur. */
  limitWarning: boolean;
  onLimitWarningChange: (show: boolean) => void;
};

const MAX_SUGGESTIONS = 5;
const LIMIT_WARNING = `Bir kayda en fazla ${TAG_MAX_COUNT} etiket eklenebilir.`;
const LENGTH_WARNING = `Etiket en fazla ${TAG_MAX_LENGTH} karakter olabilir.`;

// 41 · GNL-1.14-T2: forma etiket alanı. Enter etiketi ekler (klavye açık kalır), eklenenler "x" ile kaldırılan haplardır;
// yazılan metne uyan, kişinin daha önce kullandığı etiketler öneri olarak çıkar. Girdiye maxLength konmaz: 31. karakter
// yazılabilsin ki uyarı görünsün. Sınırların asıl koruması veritabanındadır.
export default function TagField({ tags, onChange, text, onTextChange, limitWarning, onLimitWarningChange }: Props) {
  const [ownNames, setOwnNames] = useState<string[]>([]);

  // Öneriler form açılışında bir kez çekilir; okunamazsa öneri çıkmaz, form çalışır.
  useEffect(() => {
    let cancelled = false;
    fetchOwnTags()
      .then((own) => {
        if (!cancelled) setOwnNames(own.map((tag) => tag.name));
      })
      .catch((error: unknown) => console.error('Etiket önerileri okunamadı', error));
    return () => {
      cancelled = true;
    };
  }, []);

  const trimmed = text.trim();
  const tooLong = trimmed.length > TAG_MAX_LENGTH;
  const added = new Set(tags.map(tagKey));
  const prefix = tagKey(text);
  const suggestions =
    prefix === '' || tooLong
      ? []
      : ownNames
          .filter((name) => tagKey(name).startsWith(prefix) && !added.has(tagKey(name)))
          .sort((a, b) => a.localeCompare(b, 'tr'))
          .slice(0, MAX_SUGGESTIONS);

  const add = (raw: string) => {
    const name = raw.trim();
    if (name === '' || name.length > TAG_MAX_LENGTH) return;
    if (added.has(tagKey(name))) {
      onTextChange('');
      return;
    }
    if (tags.length >= TAG_MAX_COUNT) {
      onLimitWarningChange(true);
      return;
    }
    onChange([...tags, name]);
    onTextChange('');
  };

  const remove = (name: string) => {
    onChange(tags.filter((tag) => tag !== name));
    onLimitWarningChange(false);
  };

  return (
    <View style={styles.wrap}>
      <GlassField
        testID="record-tags"
        label="Etiketler"
        hint={`${tags.length} / ${TAG_MAX_COUNT}`}
        value={text}
        onChangeText={(next) => {
          onTextChange(next);
          onLimitWarningChange(false);
        }}
        onSubmitEditing={() => add(text)}
        submitBehavior="submit"
        returnKeyType="done"
        placeholder="Etiket yaz, Enter'a bas"
        autoCorrect={false}
        error={tooLong ? LENGTH_WARNING : limitWarning ? LIMIT_WARNING : null}
      />

      {suggestions.length > 0 ? (
        <View style={styles.row} accessibilityLabel="Etiket önerileri">
          {suggestions.map((name) => (
            <Pressable
              key={name}
              onPress={() => add(name)}
              accessibilityRole="button"
              accessibilityLabel={`${name} etiketini ekle`}
              style={styles.suggestion}
            >
              <Text style={styles.suggestionText}>{`#${name}`}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {tags.length > 0 ? (
        <View style={styles.row}>
          {tags.map((name) => (
            <Pressable
              key={name}
              onPress={() => remove(name)}
              accessibilityRole="button"
              accessibilityLabel={`${name} etiketini kaldır`}
              style={styles.chip}
            >
              <Text style={styles.chipText}>{`#${name}`}</Text>
              <Icon name="close" color={RENK.metin} size={14} />
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  // Dokunma alanı en az 44 px.
  chip: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 999,
    paddingHorizontal: 14,
    backgroundColor: RENK.bgMuted,
  },
  chipText: { fontFamily: FONT.medium, fontSize: 14, lineHeight: 20, color: RENK.metin },
  suggestion: {
    minHeight: 44,
    justifyContent: 'center',
    borderRadius: 999,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: RENK.borderStrong,
    backgroundColor: 'rgba(255,255,255,0.92)',
  },
  suggestionText: { fontFamily: FONT.medium, fontSize: 14, lineHeight: 20, color: RENK.metin },
});
