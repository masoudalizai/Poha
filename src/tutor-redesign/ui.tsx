import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import { SymbolView } from "expo-symbols";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Image, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, View, type ImageSourcePropType, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { digits, subjects, type Grade, type Language, type Subject } from "../tutor/content";

export type Locale = Language | "english";
export const light = {
  paper: "#f7f4ee", outer: "#ede8e1", card: "#fffefd", field: "#fbf9f5", ink: "#0c3027",
  muted: "#4d5e5a", green: "#12684d", solid: "#116148", gold: "#bd9339", rule: "#d8c297",
  line: "#dcd7cd", mint: "#e1f0e5", sand: "#f3ebd9", danger: "#a53731",
  glass: "rgba(255,253,247,0.35)", glint: "rgba(255,255,255,0.92)",
};
export const dark: typeof light = {
  paper: "#172722", outer: "#111c18", card: "#21362e", field: "#1a2f27", ink: "#edf7ed",
  muted: "#baccc1", green: "#9adbba", solid: "#116148", gold: "#e1bb66", rule: "#766341",
  line: "#40574b", mint: "#2c4e40", sand: "#373123", danger: "#ffaea6",
  glass: "rgba(22,38,30,0.42)", glint: "rgba(220,250,231,0.22)",
};
export const Theme = createContext({ color: light, locale: "dari" as Locale, night: false });
export const useTheme = () => useContext(Theme);
export function say(locale: Locale, en: string, fa: string, ps: string) {
  return locale === "english" ? en : locale === "pashto" ? ps : fa;
}
export function gradeLabel(locale: Locale, grade: Grade | number) {
  return say(locale, "Grade " + grade, "صنف " + digits(grade), digits(grade) + "م ټولګی");
}
export function subjectLabel(locale: Locale, subject: Subject) {
  const value = subjects[subject];
  return say(locale, subject === "math" ? "Mathematics" : value.english, value.label[0], value.label[1]);
}
export const locales = [
  { id: "english", title: "English", english: "English", icon: "globe" },
  { id: "pashto", title: "پښتو", english: "Pashto", icon: "mountain" },
  { id: "dari", title: "دری", english: "Dari", icon: "gate" },
] as const;

type SymbolName = Extract<React.ComponentProps<typeof SymbolView>["name"], object>;
const symbols = {
  home: { ios: "house", android: "home", web: "home" },
  books: { ios: "books.vertical", android: "library_books", web: "library_books" },
  book: { ios: "book", android: "menu_book", web: "menu_book" },
  logo: { ios: "book.fill", android: "auto_stories", web: "auto_stories" },
  history: { ios: "clock.arrow.circlepath", android: "history", web: "history" },
  settings: { ios: "gearshape", android: "settings", web: "settings" },
  cap: { ios: "graduationcap", android: "school", web: "school" },
  globe: { ios: "globe", android: "language", web: "language" },
  mountain: { ios: "mountain.2", android: "landscape", web: "landscape" },
  gate: { ios: "building.columns", android: "account_balance", web: "account_balance" },
  chat: { ios: "bubble.left.and.bubble.right", android: "forum", web: "forum" },
  physics: { ios: "atom", android: "science", web: "science" },
  math: { ios: "plus.forwardslash.minus", android: "calculate", web: "calculate" },
  chemistry: { ios: "flask", android: "science", web: "science" },
  biology: { ios: "leaf", android: "eco", web: "eco" },
  computer: { ios: "laptopcomputer", android: "computer", web: "computer" },
  search: { ios: "magnifyingglass", android: "search", web: "search" },
  next: { ios: "chevron.right", android: "chevron_right", web: "chevron_right" },
  back: { ios: "arrow.left", android: "arrow_back", web: "arrow_back" },
  down: { ios: "chevron.down", android: "expand_more", web: "expand_more" },
  arrow: { ios: "arrow.right", android: "arrow_forward", web: "arrow_forward" },
  plus: { ios: "plus", android: "add", web: "add" },
  play: { ios: "play.circle", android: "play_circle", web: "play_circle" },
  calendar: { ios: "calendar", android: "calendar_today", web: "calendar_today" },
  download: { ios: "arrow.down.to.line", android: "download", web: "download" },
  check: { ios: "checkmark.circle", android: "check_circle", web: "check_circle" },
  edit: { ios: "pencil", android: "edit", web: "edit" },
  layers: { ios: "square.3.layers.3d", android: "layers", web: "layers" },
  sun: { ios: "sun.max", android: "light_mode", web: "light_mode" },
  moon: { ios: "moon", android: "dark_mode", web: "dark_mode" },
  system: { ios: "display", android: "desktop_windows", web: "desktop_windows" },
  box: { ios: "cube", android: "inventory_2", web: "inventory_2" },
  info: { ios: "info.circle", android: "info", web: "info" },
  more: { ios: "ellipsis", android: "more_vert", web: "more_vert" },
  send: { ios: "paperplane", android: "send", web: "send" },
  stop: { ios: "stop.fill", android: "stop", web: "stop" },
  trash: { ios: "trash", android: "delete", web: "delete" },
} satisfies Record<string, SymbolName>;
export type Glyph = keyof typeof symbols;

export function Mark({ icon, size = 22, tint, webFallback }: { icon: Glyph; size?: number; tint?: string; webFallback?: ReactNode }) {
  const { color } = useTheme();
  return Platform.OS === "web" && webFallback ? webFallback : <SymbolView name={symbols[icon]} size={size} tintColor={tint ?? color.green} />;
}

export function Copy({ children, size = 15, weight = "500", tint, align, dir, lines, style }: {
  children: ReactNode; size?: number; weight?: TextStyle["fontWeight"]; tint?: string;
  align?: TextStyle["textAlign"]; dir?: "ltr" | "rtl"; lines?: number; style?: StyleProp<TextStyle>;
}) {
  const { color, locale } = useTheme();
  return <Text numberOfLines={lines} style={[{
    color: tint ?? color.ink, fontSize: size, lineHeight: Math.ceil(size * (dir === "ltr" ? 1.2 : 1.36)),
    fontWeight: weight, writingDirection: dir ?? (locale === "english" ? "ltr" : "rtl"),
    textAlign: align ?? (locale === "english" ? "left" : "right"),
  }, style]}>{children}</Text>;
}

export function Words({ title, english, size = 18, align = "right", tint, secondary, lines, style }: {
  title: string; english?: string; size?: number; align?: TextStyle["textAlign"];
  tint?: string; secondary?: string; lines?: number; style?: StyleProp<ViewStyle>;
}) {
  const { color } = useTheme();
  return <View style={style}>
    <Copy size={size} weight="800" align={align} tint={tint} lines={lines}>{title}</Copy>
    {english && english !== title && <Copy size={Math.max(10, Math.round(size * 0.66))} dir="ltr" align={align} tint={secondary ?? color.muted} lines={lines}>{english}</Copy>}
  </View>;
}

export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { color } = useTheme();
  return <View style={[styles.panel, { backgroundColor: color.card, borderColor: color.line }, style]}>{children}</View>;
}

export function Action({ title, english, icon, onPress, outline, gold, disabled, style }: {
  title: string; english?: string; icon?: Glyph; onPress: () => void;
  outline?: boolean; gold?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const { color } = useTheme();
  const tint = outline ? color.green : gold ? "#153428" : "#fffdf5";
  return <Pressable accessibilityRole="button" accessibilityLabel={english && english !== title ? title + " / " + english : title} onPress={onPress} disabled={disabled}
    style={({ pressed }) => [styles.action, {
      backgroundColor: outline ? color.card : gold ? "#ebd18e" : color.solid,
      borderColor: outline ? color.green : gold ? "#ffedb9" : "#137451",
      opacity: disabled ? 0.49 : pressed ? 0.76 : 1,
    }, style]}>
    {icon && <Mark icon={icon} size={21} tint={tint} />}
    <Words title={title} english={english} size={16} align="center" tint={tint} secondary={tint} />
  </Pressable>;
}

export function Crop({ source, crop, style, opacity = 1 }: {
  source: ImageSourcePropType; crop: readonly [number, number, number, number]; style?: StyleProp<ViewStyle>; opacity?: number;
}) {
  const [width, setWidth] = useState(0);
  const [x, y, w, h] = crop;
  const scale = width / w;
  return <View pointerEvents="none" accessible={false} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    style={[{ width: "100%", aspectRatio: w / h, overflow: "hidden" }, style]}>
    {width > 0 && <Image accessible={false} source={source} resizeMode="stretch" fadeDuration={0}
      style={{ position: "absolute", width: 1024 * scale, height: 1536 * scale, left: -x * scale, top: -y * scale, opacity }} />}
  </View>;
}

const historyArt = require("../../UI/04 - Original History.png");
const settingsArt = require("../../UI/03 - Original Settings.png");
const booksArt = require("../../UI/05 - Original Textbook Library.png");

export function Brand({ kind = "history" }: { kind?: "history" | "settings" | "books" }) {
  const { color, locale, night } = useTheme();
  const source = kind === "settings" ? settingsArt : kind === "books" ? booksArt : historyArt;
  const crop = kind === "settings" ? [436, 73, 437, 110] as const : kind === "books" ? [435, 260, 447, 43] as const : [489, 76, 416, 102] as const;
  const logo = kind === "settings" ? [168, 92, 94, 72] as const : kind === "books" ? [176, 82, 113, 83] as const : [144, 99, 99, 76] as const;
  return <View style={[styles.row, { minHeight: 62, paddingHorizontal: 15 }]}>
    {night ? <Mark icon="logo" size={35} /> : <Crop source={source} crop={logo} style={{ width: 44 }} />}
    <View style={{ marginLeft: 7 }}>
      <Copy align="left" dir={locale === "english" ? "ltr" : "rtl"} size={21} weight="800">{say(locale, "Poha", "پوهه", "پوهه")}</Copy>
      <Copy align="left" size={11} tint={color.green}>{say(locale, "Offline classroom", "معلم مکتب آفلاین", "آفلاین ښوونځی")}</Copy>
    </View>
    <Crop source={source} crop={crop} style={{ flex: 1, width: undefined, marginLeft: 8 }} opacity={night ? 0.29 : 0.96} />
  </View>;
}

export function Heading({ title, english }: { title: string; english: string }) {
  const { color } = useTheme();
  return <View style={[styles.row, { justifyContent: "center", gap: 13, marginVertical: 4 }]}>
    <View style={[styles.rule, { backgroundColor: color.gold }]} />
    <Words title={title} english={english} size={29} align="center" />
    <View style={[styles.rule, { backgroundColor: color.gold }]} />
  </View>;
}

export const tabs = ["home", "books", "history", "settings"] as const;
export type Tab = typeof tabs[number];
const tabGap = 3;

export function Dock({ active, select }: { active: Tab; select: (tab: Tab) => void }) {
  const { color, locale, night } = useTheme();
  const native = Platform.OS === "ios" && isLiquidGlassAvailable();
  const web = Platform.OS === "web";
  const activeIndex = tabs.indexOf(active);
  const position = useRef(new Animated.Value(activeIndex)).current;
  const lift = useRef(new Animated.Value(0)).current;
  const rail = useRef<ComponentRef<typeof View>>(null);
  const dragging = useRef(false);
  const suppressClick = useRef(false);
  const [railWidth, setRailWidth] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [draggingGlass, setDraggingGlass] = useState(false);
  const tabWidth = Math.max(0, (railWidth - tabGap * (tabs.length - 1)) / tabs.length);
  const tabStep = tabWidth + tabGap;
  const pillTint = night ? "rgba(36,121,86,0.42)" : "rgba(148,221,180,0.33)";
  const webGlass = web ? {
    backdropFilter: "blur(8px) saturate(1.75)",
    WebkitBackdropFilter: "blur(8px) saturate(1.75)",
  } as ViewStyle : undefined;
  const webBubble = web ? {
    backdropFilter: "saturate(1.55)",
    WebkitBackdropFilter: "saturate(1.55)",
    boxShadow: night ? "inset 0 1px 2px #c0ffdb70, inset 0 -2px 4px #020f09a0, 0 4px 10px #041a144f"
      : "inset 0 1px 3px #fffffff0, inset 0 -2px 4px #24735535, 0 4px 10px #214c342a",
  } as ViewStyle : undefined;
  const labels = {
    home: ["Home", "خانه", "کور"], books: ["Books", "کتاب‌ها", "کتابونه"],
    history: ["History", "تاریخچه", "مخینه"], settings: ["Settings", "تنظیمات", "امستنې"],
  } as const;

  useEffect(() => {
    if (web) {
      const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
      const update = () => setReduceMotion(preference.matches);
      update();
      preference.addEventListener("change", update);
      return () => preference.removeEventListener("change", update);
    }
    let subscribed = true;
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (subscribed) setReduceMotion(enabled);
    });
    return () => {
      subscribed = false;
      subscription.remove();
    };
  }, [web]);

  const animate = useCallback((value: Animated.Value, toValue: number) => {
    if (reduceMotion) {
      value.setValue(toValue);
      return;
    }
    Animated.spring(value, {
      toValue, stiffness: 350, damping: 30, mass: 0.85,
      useNativeDriver: !web, isInteraction: false,
    }).start();
  }, [reduceMotion, web]);

  useEffect(() => {
    if (!dragging.current) animate(position, activeIndex);
  }, [activeIndex, animate, position]);

  useEffect(() => () => {
    position.stopAnimation();
    lift.stopAnimation();
  }, [position, lift]);

  const hold = useCallback((held: boolean) => animate(lift, held && !reduceMotion ? 1 : 0), [animate, lift, reduceMotion]);
  const indexAt = useCallback((delta: number) => Math.min(tabs.length - 1,
    Math.max(0, activeIndex + delta / tabStep)), [activeIndex, tabStep]);
  const drag = useCallback((delta: number) => {
    if (native && !dragging.current) setDraggingGlass(true);
    dragging.current = true;
    position.setValue(indexAt(delta));
  }, [indexAt, native, position]);
  const release = useCallback((delta: number, cancelled = false) => {
    const target = cancelled ? activeIndex : Math.round(indexAt(delta));
    dragging.current = false;
    if (native) setDraggingGlass(false);
    hold(false);
    if (target === activeIndex) animate(position, target);
    else select(tabs[target]);
  }, [activeIndex, animate, hold, indexAt, native, position, select]);

  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, {dx, dy, numberActiveTouches}) =>
      numberActiveTouches === 1 && Math.abs(dx) >= 5 && Math.abs(dx) > Math.abs(dy),
    onPanResponderGrant: () => { drag(0); hold(true); },
    onPanResponderMove: (_, {dx}) => drag(dx),
    onPanResponderRelease: (_, {dx}) => release(dx),
    onPanResponderTerminate: () => release(0, true),
  }), [drag, hold, release]);

  useEffect(() => {
    if (!web || tabWidth === 0) return;
    const element = rail.current as unknown as HTMLElement | null;
    if (!element) return;
    let pointer: { id: number; x: number; y: number } | undefined;

    function down(event: PointerEvent) {
      if (!event.isPrimary || event.button !== 0 || pointer) return;
      suppressClick.current = false;
      const tab = (event.target as Element).closest<HTMLElement>('[role="tab"][aria-selected="true"]');
      if (!tab || !element?.contains(tab)) return;
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
      tab.setPointerCapture(event.pointerId);
      hold(true);
    }
    function move(event: PointerEvent) {
      if (!pointer || pointer.id !== event.pointerId) return;
      const dx = event.clientX - pointer.x;
      if (!dragging.current && (Math.abs(dx) < 5 || Math.abs(dx) <= Math.abs(event.clientY - pointer.y))) return;
      drag(dx);
    }
    function end(event: PointerEvent) {
      if (!pointer || pointer.id !== event.pointerId) return;
      const cancelled = event.type !== "pointerup";
      const moved = dragging.current;
      const dx = event.clientX - pointer.x;
      pointer = undefined;
      if (moved) {
        suppressClick.current = !cancelled;
        release(dx, cancelled);
      } else {
        hold(false);
      }
    }
    function click(event: MouseEvent) {
      if (!suppressClick.current || event.detail === 0) return;
      suppressClick.current = false;
      event.preventDefault();
      event.stopPropagation();
    }

    element.addEventListener("pointerdown", down);
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerup", end);
    element.addEventListener("pointercancel", end);
    element.addEventListener("lostpointercapture", end);
    element.addEventListener("click", click, true);
    return () => {
      element.removeEventListener("pointerdown", down);
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerup", end);
      element.removeEventListener("pointercancel", end);
      element.removeEventListener("lostpointercapture", end);
      element.removeEventListener("click", click, true);
      if (pointer) {
        dragging.current = false;
        lift.setValue(0);
        position.setValue(activeIndex);
      }
    };
  }, [activeIndex, drag, hold, lift, position, release, tabWidth, web]);

  const bubble = tabWidth > 0 && <Animated.View style={[styles.tabPill, {
    width: tabWidth,
    // Let the native glass sample tab content only during a drag.
    zIndex: draggingGlass ? 1 : undefined,
    transform: [{ translateX: position.interpolate({
      inputRange: [0, tabs.length - 1],
      outputRange: [0, tabStep * (tabs.length - 1)],
      extrapolate: "clamp",
    }) },
    { translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) },
    { scaleX: lift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.09] }) },
    { scaleY: lift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.15] }) }],
  }, !native && [styles.fallbackPill, {
    borderColor: night ? "rgba(196,255,221,0.48)" : "rgba(255,255,255,0.96)",
    backgroundColor: pillTint,
  }, webBubble]]}>
    {native ? <GlassView pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 21 }]}
      glassEffectStyle={night ? "clear" : "regular"} key={night ? "dark" : "light"} tintColor={night ? "rgba(36,121,86,0.22)" : "rgba(173,236,202,0.48)"}
      colorScheme={night ? "dark" : "light"} /> : <Animated.View style={[styles.pillSheen, {
        backgroundColor: night ? "#caffdf" : "#fff",
        opacity: lift.interpolate({ inputRange: [0, 1], outputRange: night ? [0.09, 0.27] : [0.18, 0.58] }),
      }]} />}
  </Animated.View>;

  return <View style={styles.dockPosition}>
    <View {...(web ? { dir: "ltr" } : {})} accessibilityRole="tablist"
      style={[styles.dock, { borderColor: color.glint, backgroundColor: native ? "transparent" : color.glass },
        native && !night && { shadowOpacity: 0.07 }, web ? webGlass : { direction: "ltr" }]}>
      {native && <GlassView pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 27 }]} glassEffectStyle={night ? "clear" : "regular"} key={night ? "dark" : "light"}
        colorScheme={night ? "dark" : "light"} />}
      {native && !night && <View pointerEvents="none" style={[StyleSheet.absoluteFill,
        { borderRadius: 27, backgroundColor: "rgba(255,254,249,0.55)" }]} />}
      <View style={[styles.dockSheen, { borderColor: color.glint }]} />
      <View ref={rail} style={styles.tabRail} onLayout={(event) => setRailWidth(event.nativeEvent.layout.width)}>
        {bubble}
        {tabs.map((tab) => {
          const selected = tab === active;
          const [en, fa, ps] = labels[tab];
          const title = say(locale, en, fa, ps);
          const tint = selected ? (night ? "#f3fff7" : "#053d2c") : color.ink;
          return <View key={tab} style={styles.tabSlot} {...(selected && !web && tabWidth > 0 ? pan.panHandlers : {})}>
            <Pressable accessibilityRole="tab" accessibilityLabel={en}
              accessibilityState={{ selected }} aria-selected={selected}
              onPress={() => select(tab)}
              onPressIn={selected && !web ? () => hold(true) : undefined}
              onPressOut={selected && !web ? () => { if (!dragging.current) hold(false); } : undefined}
              style={[styles.tab, {
                backgroundColor: selected && tabWidth === 0 ? pillTint : "transparent",
              }, selected && web && styles.dragTarget]}>
              <Mark icon={tab} size={23} tint={tint} />
              <Words title={title} english={en} size={12} align="center" tint={tint} secondary={tint} />
            </Pressable>
          </View>;
        })}
      </View>
    </View>
  </View>;
}

const subjectColors: Partial<Record<Subject, readonly [Glyph, string, string]>> = {
  math: ["math", "#dcebf9", "#155486"], physics: ["physics", "#e8dff9", "#6243a2"],
  chemistry: ["chemistry", "#f8edcb", "#896114"], biology: ["biology", "#d9efdc", "#226540"],
  computer: ["computer", "#e0eef1", "#236475"], geography: ["globe", "#e3efe0", "#3b6c47"],
  geology: ["mountain", "#f0e8d5", "#795a30"], history: ["history", "#f0e6d2", "#795a30"],
};
export function SubjectMark({ subject, size = 43 }: { subject?: Subject; size?: number }) {
  const [icon, bg, tint] = (subject && subjectColors[subject]) || ["book", "#e4eee2", "#27634d"];
  return <View style={[styles.center, { width: size, height: size, borderRadius: size * 0.24, backgroundColor: bg }]}>
    <Mark icon={icon} size={size * 0.56} tint={tint} />
  </View>;
}

export function Page({ children }: { children: ReactNode }) {
  return <ScrollView style={styles.flex} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
    {children}
  </ScrollView>;
}

export const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0, minHeight: 0 },
  row: { flexDirection: "row", alignItems: "center" },
  center: { alignItems: "center", justifyContent: "center" },
  panel: { borderWidth: 1, borderRadius: 18, padding: 12, gap: 8 },
  action: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 44, borderRadius: 15, borderWidth: 1, paddingVertical: 7, paddingHorizontal: 11 },
  rule: { width: 40, height: 1.5, borderRadius: 2 },
  page: { padding: 12, paddingTop: 0, paddingBottom: 92, gap: 12 },
  dockPosition: { position: "absolute", left: 10, right: 10, bottom: 7 },
  dock: { minHeight: 66, borderRadius: 27, borderWidth: 1, padding: 4,
    shadowColor: "#16291e", shadowOpacity: 0.14, shadowRadius: 17, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
  dockSheen: { position: "absolute", pointerEvents: "none", top: 1, left: 5, right: 5, height: 24, borderTopWidth: 1,
    borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  tabRail: { flex: 1, flexDirection: "row", gap: tabGap },
  tabPill: { position: "absolute", pointerEvents: "none", start: 0, top: 0, bottom: 0, borderRadius: 21 },
  fallbackPill: { borderWidth: 1,
    shadowColor: "#115237", shadowOpacity: 0.2, shadowRadius: 7, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  pillSheen: { position: "absolute", top: 1, left: 3, right: 3, height: 18,
    borderTopLeftRadius: 19, borderTopRightRadius: 19, borderBottomLeftRadius: 10, borderBottomRightRadius: 10 },
  tabSlot: { flex: 1, minWidth: 0 },
  tab: { flex: 1, minHeight: 55, borderRadius: 21, alignItems: "center", justifyContent: "center", gap: 1 },
  dragTarget: { touchAction: "none", userSelect: "none", cursor: "grab" } as ViewStyle,
});
