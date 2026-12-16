const { AndroidConfig, withAndroidManifest } = require("expo/config-plugins");

module.exports = ({ config }) => {
  const endpoint = process.env.EXPO_PUBLIC_TUTOR_URL ?? "http://127.0.0.1:8879";
  config.ios = {
    ...config.ios,
    bundleIdentifier: process.env.POHA_BUNDLE_ID || "com.masoudalizai.poha",
    infoPlist: { ...config.ios?.infoPlist, PohaAssetLayout: "v9-staged" },
    deploymentTarget: "17.0",
  };
  if (endpoint.startsWith("http://")) {
    return withAndroidManifest(config, (mod) => {
      AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults).$["android:usesCleartextTraffic"] = "true";
      return mod;
    });
  }
  return config;
};
