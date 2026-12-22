// Kayıt detayında biçimli blokları çizer: başlık ekranda ayrı; burada yazı parçaları biçimleriyle, görseller yerinde.
// Bloklar okunamıyorsa (eski kayıt ya da bozuk veri) ekran düz metin ve görsellerle açılır (RecordDetailScreen).
import { StyleSheet, View } from 'react-native';
import type { ReactNode } from 'react';

import { RENK } from '../../giris/tema';
import { FONT } from '../../theme/fonts';
import Text from '../../ui/AppText';
import type { EditorBlock } from './blocks-json';
import { runs } from './rich-text';
import { runStyle } from './run-style';

type Props = {
  blocks: readonly EditorBlock[];
  /** Görsel bloğunu çizer: `position` kayıttaki görselin sırası (1'den). */
  renderImage: (position: number) => ReactNode;
};

export default function RecordBlocks({ blocks, renderImage }: Props) {
  return (
    <View style={styles.root}>
      {blocks.map((block, index) =>
        block.type === 'image' ? (
          <View key={index}>{renderImage(block.position)}</View>
        ) : (
          <Text key={index} style={styles.text} selectable>
            {runs(block.value).map((run, runIndex) => (
              <Text key={runIndex} style={runStyle(run.marks)}>
                {run.text}
              </Text>
            ))}
          </Text>
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 12 },
  text: { fontFamily: FONT.regular, fontSize: 16, lineHeight: 24, color: RENK.metin },
});
