import { WebView as ExpoWebView, type DomWebViewProps, type DomWebViewRef } from "@expo/dom-webview";
import { forwardRef, useImperativeHandle, useRef } from "react";

function finishCommand(result: unknown) {
  // Expo's imperative methods are typed as void but return promises on iOS.
  if (result === undefined) return;
  return Promise.resolve(result).catch((error: unknown) => {
    if (error instanceof Error && /^Unable to find the 'DomWebView' view with tag '-?\d+'$/.test(error.message)) return;
    throw error;
  });
}

export const WebView = forwardRef<DomWebViewRef, DomWebViewProps>((props, ref) => {
  const view = useRef<DomWebViewRef>(null);
  useImperativeHandle(ref, () => ({
    injectJavaScript: (script) => finishCommand(view.current?.injectJavaScript(script)),
    reload: () => finishCommand(view.current?.reload()),
    scrollTo: (options) => finishCommand(view.current?.scrollTo(options)),
  }), []);

  return <ExpoWebView {...props} ref={view} />;
});
