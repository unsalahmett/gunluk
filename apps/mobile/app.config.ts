import type { ConfigContext, ExpoConfig } from "expo/config";

// Yalnız Ahmet'in fork'unda. app.json'a dokunmadan ekip projesinin yerine
// kişisel Expo projesini ve kişisel Apple hesabındaki bundle id'yi koyar.
const EXPO_USERNAME = "ahmetunsal";
const EAS_PROJECT_ID = "ebcddf86-4e80-4a99-ad7e-4149b062397b";
const IOS_BUNDLE_ID = "com.ahmetunsal.gunluk";
// Ekip uygulamasıyla aynı telefonda yan yana kurulabilsin diye ayrı paket adı.
const ANDROID_PACKAGE = "com.ahmetunsal.gunluk";
const APPLE_TEAM_ID = "TXQRJ7H27Z";
const UPDATE_CHANNEL = "testflight";

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  // Xcode target adı name'den türetiliyor; Türkçe karakter "GnlkTest" yapıp build'i kırıyor.
  name: "Gunluk Test",
  slug: config.slug ?? "gunluk",
  owner: EXPO_USERNAME,
  // EAS Update: JS değişiklikleri build almadan telefona gider. Native taraf
  // değişirse fingerprint değişir, eski build'ler uyumsuz güncellemeyi almaz.
  runtimeVersion: { policy: "fingerprint" },
  updates: {
    url: `https://u.expo.dev/${EAS_PROJECT_ID}`,
    // Build EAS'ta alınmadığı için kanalı EAS yazmıyor; burada veriyoruz.
    requestHeaders: { "expo-channel-name": UPDATE_CHANNEL },
    // Açılışta yeni güncellemeyi 10 sn'ye kadar bekle: PO uygulamayı bir kez açınca yeni hali görsün.
    fallbackToCacheTimeout: 10000,
  },
  ios: {
    ...config.ios,
    bundleIdentifier: IOS_BUNDLE_ID,
    appleTeamId: APPLE_TEAM_ID,
    // GitHub Actions build numarasını verir (run_number + 100).
    buildNumber: process.env.IOS_BUILD_NUMBER ?? config.ios?.buildNumber,
    // Telefonda görünen ad Türkçe kalsın.
    infoPlist: { ...config.ios?.infoPlist, CFBundleDisplayName: "Günlük Test" },
    // Uygulama yalnız HTTPS kullanıyor: TestFlight'ta "Missing Compliance"ta takılmasın.
    config: { ...config.ios?.config, usesNonExemptEncryption: false },
  },
  android: {
    ...config.android,
    package: ANDROID_PACKAGE,
  },
  extra: {
    ...config.extra,
    eas: { ...config.extra?.eas, projectId: EAS_PROJECT_ID },
  },
});
