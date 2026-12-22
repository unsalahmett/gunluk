import PlaceholderScreen from '../ui/PlaceholderScreen';
import ScreenTopBar from '../ui/ScreenTopBar';
import StackScene from '../ui/StackScene';

// Anlık paylaş: "+" seçim penceresinin ikinci seçeneği; yer tutucu. İçi R · T-11'de dolar.
export default function LiveShare() {
  return (
    <StackScene>
      <ScreenTopBar title="Anlık paylaş" backIcon="close" />
      <PlaceholderScreen title="Anlık paylaş" />
    </StackScene>
  );
}
