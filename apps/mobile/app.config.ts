import type { ConfigContext, ExpoConfig } from "expo/config";

// Yalnız Ahmet'in fork'unda. app.json'a dokunmadan ekip projesinin yerine
// kişisel Expo projesini ve kişisel Apple hesabındaki bundle id'yi koyar.
const EXPO_USERNAME = "ahmetunsal";
const EAS_PROJECT_ID = "ebcddf86-4e80-4a99-ad7e-4149b062397b";
const IOS_BUNDLE_ID = "com.ahmetunsal.gunluk";

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  // Xcode target adı name'den türetiliyor; Türkçe karakter "GnlkTest" yapıp build'i kırıyor.
  name: "Gunluk Test",
  slug: config.slug ?? "gunluk",
  owner: EXPO_USERNAME,
  ios: {
    ...config.ios,
    bundleIdentifier: IOS_BUNDLE_ID,
    // Telefonda görünen ad Türkçe kalsın.
    infoPlist: { ...config.ios?.infoPlist, CFBundleDisplayName: "Günlük Test" },
    // Uygulama yalnız HTTPS kullanıyor: TestFlight'ta "Missing Compliance"ta takılmasın.
    config: { ...config.ios?.config, usesNonExemptEncryption: false },
  },
  extra: {
    ...config.extra,
    eas: { ...config.extra?.eas, projectId: EAS_PROJECT_ID },
  },
});
