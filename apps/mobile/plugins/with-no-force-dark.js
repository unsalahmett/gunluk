// Revize (Eda/Şükran, 23 Aralık): uygulama açık temaya kilitli (app.json userInterfaceStyle: light), ama Xiaomi (MIUI)
// gibi bazı Android telefonlar "karanlık mod"da uygulamaları kendi kendine karartıyor; renkler bozuk görünüyordu.
// Uygulama temasına android:forceDarkAllowed=false eklenir: sistem uygulamayı zorla karartmaz.
const { withAndroidStyles, AndroidConfig } = require('expo/config-plugins');

module.exports = function withNoForceDark(config) {
  return withAndroidStyles(config, (mod) => {
    mod.modResults = AndroidConfig.Styles.assignStylesValue(mod.modResults, {
      add: true,
      name: 'android:forceDarkAllowed',
      value: 'false',
      parent: AndroidConfig.Styles.getAppThemeGroup(),
    });
    return mod;
  });
};
