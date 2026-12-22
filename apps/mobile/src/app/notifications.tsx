import PlaceholderScreen from '../ui/PlaceholderScreen';
import ScreenTopBar from '../ui/ScreenTopBar';
import StackScene from '../ui/StackScene';

// Bildirimler: sağ üstteki zilin hedefi; yer tutucu. Gelen kutusu R · T-03'te, tercihler #166'da gelir.
export default function Notifications() {
  return (
    <StackScene>
      <ScreenTopBar title="Bildirimler" />
      <PlaceholderScreen title="Bildirimler" />
    </StackScene>
  );
}
