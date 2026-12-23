import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IconName =
  | 'feed'
  | 'calendar'
  | 'plus'
  | 'requests'
  | 'profile'
  | 'check'
  | 'book'
  | 'chat'
  | 'star'
  | 'flag'
  | 'pin'
  | 'pencil'
  | 'clock'
  | 'people'
  | 'chevron-left'
  | 'chevron-right'
  | 'logout'
  | 'filter'
  | 'grid'
  | 'list'
  | 'search'
  | 'close'
  | 'dots'
  | 'send'
  | 'paperclip'
  | 'image'
  | 'trash'
  | 'wifi-off'
  | 'heart'
  | 'comment'
  | 'chevron-down'
  | 'camera'
  | 'qr'
  | 'globe'
  | 'group'
  | 'settings'
  | 'rotate-left'
  | 'camera-flip'
  | 'flash'
  | 'flash-off'
  | 'journal'
  | 'sun'
  | 'moon'
  | 'studio'
  | 'bell'
  | 'share'
  | 'download';

type IconProps = {
  name: IconName;
  color: string;
  size?: number;
  /** Tür etiketi ikonları kalın ve yuvarlak uçludur (tasarım: stroke 2.4, round). */
  bold?: boolean;
  /** İçi dolu çizim (ör. öne çıkarılmış kayıttaki yıldız, 05 · GNL-9.2-T2). */
  filled?: boolean;
};

/** Uygulama ikonları; çizgiler tasarım dosyasındaki (Demo Tasarımı) SVG yollarıyla aynıdır. */
export default function Icon({ name, color, size = 20, bold = false, filled = false }: IconProps) {
  const strokeWidth = bold || name === 'plus' ? 2.4 : 2;
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? color : 'none'}
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap={bold ? 'round' : undefined}
      strokeLinejoin={bold ? 'round' : undefined}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {name === 'feed' ? <Path d="M4 10.5 12 4l8 6.5V20h-5v-6H9v6H4v-9.5Z" /> : null}
      {name === 'calendar' ? (
        <>
          <Rect x="4" y="5" width="16" height="15" rx="2" />
          <Path d="M4 10h16M9 3v4M15 3v4" />
        </>
      ) : null}
      {name === 'plus' ? <Path d="M12 5v14M5 12h14" /> : null}
      {name === 'requests' ? <Path d="M3 13h5l2 3h4l2-3h5M3 13l2.5-8h13L21 13v7H3v-7Z" /> : null}
      {name === 'profile' ? (
        <>
          <Circle cx="12" cy="8" r="4" />
          <Path d="M4 21c1.5-4.5 4.5-7 8-7s6.5 2.5 8 7" />
        </>
      ) : null}
      {name === 'check' ? <Path d="m5 12 5 5 9-10" /> : null}
      {name === 'journal' ? (
        <>
          <Rect x="5" y="3" width="14" height="18" rx="2.5" />
          <Path d="M9 3v18M12.5 8h3.5M12.5 11.5h3.5" />
        </>
      ) : null}
      {name === 'sun' ? (
        <>
          <Circle cx="12" cy="12" r="4" />
          <Path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" />
        </>
      ) : null}
      {name === 'moon' ? (
        <>
          {/* Hilal ve küçük yıldız: gece (19.00–06.00) "Bugün" sekmesinde güneşin yerine. */}
          <Path d="M15.5 4.2A8 8 0 1 0 19.8 15.6 6.4 6.4 0 0 1 15.5 4.2Z" />
          <Path d="M19 3.5v3M17.5 5h3" />
        </>
      ) : null}
      {name === 'studio' ? (
        <>
          <Path d="M4 21V5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5V21" />
          <Path d="M2.5 21h19M9 21v-6h6v6M8 8h3M13 8h3" />
        </>
      ) : null}
      {name === 'bell' ? (
        <>
          <Path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2H4.5l1.5-2Z" />
          <Path d="M10 21a2.2 2.2 0 0 0 4 0" />
        </>
      ) : null}
      {name === 'book' ? <Path d="M6 3h9a4 4 0 0 1 4 4v14H10a4 4 0 0 1-4-4V3Z" /> : null}
      {name === 'chat' ? <Path d="M4 5h16v11H9l-5 4V5Z" /> : null}
      {name === 'star' ? (
        <Path d="m12 3 2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7Z" />
      ) : null}
      {name === 'flag' ? <Path d="M5 21V4h11l-2 4 2 4H5" /> : null}
      {name === 'pin' ? (
        <>
          <Path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z" />
          <Circle cx="12" cy="9" r="2.5" />
        </>
      ) : null}
      {name === 'pencil' ? <Path d="M4 20h4L20 8l-4-4L4 16z" /> : null}
      {name === 'clock' ? (
        <>
          <Circle cx="12" cy="12" r="9" />
          <Path d="M12 7v5l3 2" />
        </>
      ) : null}
      {name === 'people' ? (
        <>
          <Circle cx="9" cy="8" r="3.5" />
          <Path d="M2.5 20c.8-3.5 3.3-5.5 6.5-5.5s5.7 2 6.5 5.5" />
        </>
      ) : null}
      {name === 'chevron-left' ? <Path d="m15 6-6 6 6 6" /> : null}
      {name === 'chevron-right' ? <Path d="m9 6 6 6-6 6" /> : null}
      {name === 'logout' ? <Path d="M15 4h4v16h-4M10 17l5-5-5-5M15 12H4" /> : null}
      {name === 'chevron-down' ? <Path d="m6 9 6 6 6-6" /> : null}
      {name === 'globe' ? (
        <>
          <Circle cx="12" cy="12" r="9" />
          <Path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9S14.5 18.3 12 21c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z" />
        </>
      ) : null}
      {name === 'settings' ? (
        <>
          <Circle cx="12" cy="12" r="3" />
          <Path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
        </>
      ) : null}
      {name === 'group' ? (
        <>
          <Circle cx="9" cy="8.5" r="3" />
          <Path d="M3 19c.6-3.2 2.8-5 6-5s5.4 1.8 6 5" />
          <Circle cx="17" cy="9" r="2.5" />
          <Path d="M17 14c2.2 0 3.7 1.4 4.2 4" />
        </>
      ) : null}
      {name === 'camera' ? (
        <>
          <Path d="M4 8h3l1.5-2h7L17 8h3v11H4V8Z" />
          <Circle cx="12" cy="13" r="3.5" />
        </>
      ) : null}
      {name === 'qr' ? (
        <>
          <Path d="M4 4h6v6H4V4ZM14 4h6v6h-6V4ZM4 14h6v6H4v-6Z" />
          <Path d="M14 14h2.5v2.5H14V14ZM17.5 17.5H20V20h-2.5v-2.5ZM14 20h2M20 14v1.5" />
        </>
      ) : null}
      {name === 'search' ? (
        <>
          <Circle cx="11" cy="11" r="6.5" />
          <Path d="m16 16 4.5 4.5" />
        </>
      ) : null}
      {name === 'close' ? <Path d="M6 6l12 12M18 6 6 18" /> : null}
      {name === 'dots' ? (
        <>
          <Circle cx="6" cy="12" r="1.2" fill={color} />
          <Circle cx="12" cy="12" r="1.2" fill={color} />
          <Circle cx="18" cy="12" r="1.2" fill={color} />
        </>
      ) : null}
      {name === 'send' ? <Path d="M12 19V5M6 11l6-6 6 6" /> : null}
      {name === 'paperclip' ? (
        <Path d="m20 11-8.5 8.5a5 5 0 0 1-7-7L13 4a3.3 3.3 0 0 1 4.7 4.7L9.2 17.2a1.7 1.7 0 0 1-2.4-2.4L14.5 7" />
      ) : null}
      {name === 'image' ? (
        <>
          <Rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
          <Circle cx="9" cy="10" r="1.6" />
          <Path d="m4 17 5-4.5 4 3.5 3-2.5 4 3.5" />
        </>
      ) : null}
      {name === 'flash' ? <Path d="M13 3 5 13.5h6L10 21l8-10.5h-6L13 3Z" /> : null}
      {name === 'flash-off' ? (
        <>
          <Path d="M13 3 5 13.5h6L10 21l8-10.5h-6L13 3Z" />
          <Path d="M4 4l16 16" />
        </>
      ) : null}
      {name === 'camera-flip' ? (
        <>
          <Path d="M4.5 11a7.5 7.5 0 0 1 13.2-4.2L19.5 9" />
          <Path d="M19.5 4.5V9H15" />
          <Path d="M19.5 13a7.5 7.5 0 0 1-13.2 4.2L4.5 15" />
          <Path d="M4.5 19.5V15H9" />
        </>
      ) : null}
      {name === 'rotate-left' ? (
        <>
          <Path d="M4 9a8 8 0 1 1 1.5 7.5" />
          <Path d="M4 4v5h5" />
        </>
      ) : null}
      {name === 'trash' ? <Path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" /> : null}
      {name === 'wifi-off' ? (
        <Path d="M3 3l18 18M5 9.5a11 11 0 0 1 4-2.2M19 9.5a11 11 0 0 0-5-2.6M8.5 13.2a6.5 6.5 0 0 1 3-1.1M15.5 13.2a6.5 6.5 0 0 0-1.4-1M10 17a3 3 0 0 1 4 0M12 20.5h.01" />
      ) : null}
      {name === 'heart' ? <Path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z" /> : null}
      {name === 'comment' ? <Path d="M5 5h14a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 17h-8l-5 3.5V17H5a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 5 5Z" /> : null}
      {name === 'share' ? <Path d="M12 15V4M8 8l4-4 4 4M5 13v6h14v-6" /> : null}
      {name === 'download' ? <Path d="M12 4v11M8 11l4 4 4-4M5 20h14" /> : null}
      {name === 'filter' ? <Path d="M4 6h16M7 12h10M10 18h4" /> : null}
      {name === 'grid' ? (
        <>
          <Rect x="4" y="4" width="7" height="7" rx="1.5" />
          <Rect x="13" y="4" width="7" height="7" rx="1.5" />
          <Rect x="4" y="13" width="7" height="7" rx="1.5" />
          <Rect x="13" y="13" width="7" height="7" rx="1.5" />
        </>
      ) : null}
      {name === 'list' ? (
        <>
          <Rect x="4" y="4" width="16" height="7" rx="1.5" />
          <Rect x="4" y="13" width="16" height="7" rx="1.5" />
        </>
      ) : null}
    </Svg>
  );
}
