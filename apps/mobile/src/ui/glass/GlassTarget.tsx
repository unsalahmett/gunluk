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
// Hedefin içinde çizilen cam (ör. ekran başlığındaki GlassButton) kendi hedefini bulanıklaştıramaz: Android'de
// BlurView kendi atasını çizmeye çalışır, çizim ağacı sonsuz döngüye girer ve uygulama RenderThread'de çöker
// (stack overflow). Bu yüzden hedefin içindeki cam hedefsiz kalır (yarı saydam degrade).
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
  const { children, ...rest } = props;
  return (
    <BlurTargetView {...rest} ref={attach ? (ref ?? undefined) : undefined}>
      <InsideTargetContext.Provider value>{children}</InsideTargetContext.Provider>
    </BlurTargetView>
  );
}

/** Cam öğenin bağlanacağı hedef; sağlayıcı yoksa null (Android'de bulanıklık kapalı kalır). */
export function useBlurTarget(): TargetRef | null {
  const target = useContext(TargetContext);
  const inside = useContext(InsideTargetContext);
  return inside ? null : target;
}
