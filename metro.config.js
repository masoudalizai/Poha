const { getDefaultConfig } = require("expo/metro-config");
const path = require("node:path");

const config = getDefaultConfig(__dirname);
const expoDomAdapter = /[\\/]expo[\\/](?:src|build)[\\/]dom[\\/]webview[\\/]ExpoDOMWebView\.(?:ts|js)$/;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  // The wrapper imports the real WebView, so only redirect Expo's DOM adapter.
  if (platform === "ios" && moduleName === "@expo/dom-webview" && expoDomAdapter.test(context.originModulePath)) {
    return { type: "sourceFile", filePath: path.join(__dirname, "src/tutor-redesign/expo-dom-webview.tsx") };
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
