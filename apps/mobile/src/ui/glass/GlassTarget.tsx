// Android'de bulanıklık için bulanıklaştırılacak içerik BlurTargetView içinde olmalı ve BlurView ona `blurTarget`
// ile bağlanmalıdır (expo-blur, SDK 58). iOS'ta buna gerek yoktur; bu bileşenler orada yalnız sarmalayıcıdır.
// Kullanım: ekranın en üstünde <GlassProvider>; bulanıklaşacak içerik <GlassTarget>'ın içinde, cam öğeler
// (üst düğmeler, alt bar) onun KARDEŞİ olarak sonra çizilir. Sağlayıcı yoksa cam, Android'de yarı saydam kalır.
import { BlurTargetView, BlurView } from 'expo-blur';
import { createContext, useContext, useRef, type ComponentProps, type ReactNode } from 'react';

// BlurView'ın `blurTarget` özelliğinin kabul ettiği referans tipi (expo-blur tiplerinden türetilir).
export type TargetRef = NonNullable<ComponentProps<typeof BlurView>['blurTarget']>;
type TargetElement = TargetRef extends { current: infer T } ? T : never;

const TargetContext = createContext<TargetRef | null>(null);
// Hedefin İÇİNDE olduğumuzu bildirir. İçerideki cam öğe aynı hedefi bulanıklaştırmaya çalışırsa Android'de
// RenderThread sonsuz döngüye girip uygulama çöker; bu yüzden içeridekiler hedefsiz (yarı saydam) çizilir.
const InsideTargetContext = createContext(false);

/** Cam öğelerin bulanıklaştıracağı içeriğin referansını taşır. */
export function GlassProvider({ children }: { children: ReactNode }) {
  const ref: TargetRef = useRef<TargetElement>(null);
  return <TargetContext.Provider value={ref}>{children}</TargetContext.Provider>;
}

/** Bulanıklaşacak içerik (ekran gövdesi, arka plan). Cam öğeler bunun dışında, üstünde durur. */
export function GlassTarget({
  attach = true,
  ...props
}: Omit<ComponentProps<typeof BlurTargetView>, 'ref'> & {
  /** Sekme ekranlarında yalnız odaktaki ekran hedef olur; arkada açık duran ekranlar referansı çalmaz. */
  attach?: boolean;
}) {
  const ref = useContext(TargetContext);
  return (
    <BlurTargetView {...props} ref={attach ? (ref ?? undefined) : undefined}>
      <InsideTargetContext.Provider value={true}>{props.children}</InsideTargetContext.Provider>
    </BlurTargetView>
  );
}

/**
 * Cam öğenin bağlanacağı hedef. Sağlayıcı yoksa ya da öğe hedefin içindeyse null (Android'de bulanıklık kapalı,
 * yarı saydam kalır). Yalnız hedefin dışındaki öğeler (alt bar gibi) gerçek bulanıklık alır.
 */
export function useBlurTarget(): TargetRef | null {
  const target = useContext(TargetContext);
  const inside = useContext(InsideTargetContext);
  return inside ? null : target;
}
