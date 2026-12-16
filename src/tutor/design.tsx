import { SymbolView } from "expo-symbols";
import { createContext, useContext, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";

export const light = {
  bg: "#F8F7F2", surface: "#FFFFFF", field: "#FDFCFA", line: "#DCDDD4",
  text: "#18352D", muted: "#56635C", primary: "#176B51", primaryText: "#FFFFFF",
  mint: "#E2F0E8", gold: "#D8B86A", sand: "#F7EED7", goldText: "#745416",
  outer: "#E8E9E1", danger: "#A13E34", errorBg: "#FCEDE9",
};
export const dark: typeof light = {
  bg: "#18231E", surface: "#223129", field: "#1C2A23", line: "#405248",
  text: "#EFF8F1", muted: "#B4C6B9", primary: "#8BD5B3", primaryText: "#102C23",
  mint: "#2A4C3C", gold: "#D8B86A", sand: "#433A26", goldText: "#F2D994",
  outer: "#121B16", danger: "#FFAC9E", errorBg: "#472E2A",
};

export const Palette = createContext(light);
export const usePalette = () => useContext(Palette);

type SymbolName = Extract<React.ComponentProps<typeof SymbolView>["name"], object>;
const icons = {
  book: { ios: "book.closed", android: "menu_book", web: "menu_book" },
  cap: { ios: "graduationcap", android: "school", web: "school" },
  chat: { ios: "bubble.left", android: "chat_bubble_outline", web: "chat_bubble_outline" },
  quiz: { ios: "checklist", android: "fact_check", web: "fact_check" },
  settings: { ios: "gearshape", android: "settings", web: "settings" },
  globe: { ios: "globe", android: "language", web: "language" },
  menu: { ios: "line.3.horizontal", android: "menu", web: "menu" },
  plus: { ios: "plus", android: "add", web: "add" },
  close: { ios: "xmark", android: "close", web: "close" },
  send: { ios: "paperplane", android: "send", web: "send" },
  stop: { ios: "stop.fill", android: "stop", web: "stop" },
  arrow: { ios: "arrow.left", android: "arrow_back", web: "arrow_back" },
  left: { ios: "chevron.left", android: "chevron_left", web: "chevron_left" },
  right: { ios: "chevron.right", android: "chevron_right", web: "chevron_right" },
  chevron: { ios: "chevron.down", android: "expand_more", web: "expand_more" },
  check: { ios: "checkmark", android: "check", web: "check" },
  offline: { ios: "arrow.down.to.line", android: "download", web: "download" },
  sun: { ios: "sun.max", android: "light_mode", web: "light_mode" },
  moon: { ios: "moon", android: "dark_mode", web: "dark_mode" },
  system: { ios: "display", android: "devices", web: "devices" },
  trash: { ios: "trash", android: "delete_outline", web: "delete_outline" },
  info: { ios: "info.circle", android: "info", web: "info" },
} satisfies Record<string, SymbolName>;

export type IconName = keyof typeof icons;

export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color?: string }) {
  const palette = usePalette();
  return <SymbolView name={icons[name]} size={size} tintColor={color ?? palette.primary} />;
}

export function Ink({ children, size = 16, weight = "500", tone = "text", align = "right", english = false, style }: {
  children: ReactNode; size?: number; weight?: TextStyle["fontWeight"];
  tone?: keyof typeof light; align?: TextStyle["textAlign"]; english?: boolean; style?: StyleProp<TextStyle>;
}) {
  const palette = usePalette();
  return (
    <Text style={[{
      color: palette[tone], fontSize: size, lineHeight: Math.ceil(size * 1.47),
      fontWeight: weight, textAlign: align, writingDirection: english ? "ltr" : "rtl",
    }, style]}>{children}</Text>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const palette = usePalette();
  return <View style={[shared.card, { backgroundColor: palette.surface, borderColor: palette.line }, style]}>{children}</View>;
}

export function IconTile({ icon, size = 44 }: { icon: IconName; size?: number }) {
  const palette = usePalette();
  return (
    <View style={[shared.center, { width: size, height: size, backgroundColor: palette.primary, borderRadius: 14 }]}>
      <Icon name={icon} size={Math.round(size * 0.52)} color={palette.primaryText} />
    </View>
  );
}

export function Button({ label, english, icon, onPress, outline, disabled, danger }: {
  label: string; english?: string; icon?: IconName; onPress: () => void;
  outline?: boolean; disabled?: boolean; danger?: boolean;
}) {
  const palette = usePalette();
  const tone = danger ? "danger" : outline ? "primary" : "primaryText";
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={english ? `${label} / ${english}` : label} disabled={disabled}
      onPress={onPress} style={({ pressed }) => [shared.button, {
        borderColor: danger ? palette.danger : palette.primary,
        backgroundColor: outline ? palette.surface : palette.primary,
        opacity: disabled ? 0.48 : pressed ? 0.76 : 1,
      }]}>
      {icon && <Icon name={icon} size={19} color={palette[tone]} />}
      <View style={shared.shrink}>
        <Ink align="center" size={17} weight="700" tone={tone}>{label}</Ink>
        {english && <Ink english align="center" size={12} tone={tone}>{english}</Ink>}
      </View>
    </Pressable>
  );
}

export function IconButton({ icon, label, onPress, solid, disabled }: {
  icon: IconName; label: string; onPress: () => void; solid?: boolean; disabled?: boolean;
}) {
  const palette = usePalette();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [shared.center, shared.iconButton, {
        borderColor: solid ? palette.primary : palette.line,
        backgroundColor: solid ? palette.primary : palette.surface,
        opacity: disabled ? 0.48 : pressed ? 0.72 : 1,
      }]}>
      <Icon name={icon} size={21} color={solid ? palette.primaryText : palette.primary} />
    </Pressable>
  );
}

export function Choice({ label, english, selected, onPress, icon, illustration, style }: {
  label: string; english: string; selected: boolean; onPress: () => void; icon?: IconName;
  illustration?: ReactNode; style?: StyleProp<ViewStyle>;
}) {
  const palette = usePalette();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }}
      accessibilityLabel={`${label} / ${english}`} onPress={onPress}
      style={({ pressed }) => [shared.choice, {
        backgroundColor: selected ? palette.mint : palette.field,
        borderColor: selected ? palette.primary : palette.line,
        opacity: pressed ? 0.72 : 1,
      }, style]}>
      {illustration && (
        <>
          <View style={[shared.center, shared.choiceIndicator, { borderColor: selected ? palette.primary : palette.muted }]}>
            {selected && <View style={[shared.choiceDot, { backgroundColor: palette.primary }]} />}
          </View>
          {illustration}
        </>
      )}
      {icon && <Icon name={icon} size={20} />}
      <Ink align="center" size={16} weight="700" tone={selected ? "primary" : "text"}>{label}</Ink>
      <Ink english align="center" size={12} tone="muted">{english}</Ink>
    </Pressable>
  );
}

export function ScreenHeading({ label, english, icon }: { label: string; english: string; icon: IconName }) {
  return (
    <View style={[shared.row, { justifyContent: "flex-end", gap: 12, marginBottom: 3 }]}>
      <View style={shared.shrink}>
        <Ink size={30} weight="800">{label}</Ink>
        <Ink english size={13} tone="muted">{english}</Ink>
      </View>
      <IconTile icon={icon} size={55} />
    </View>
  );
}

export const shared = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  row: { flexDirection: "row", alignItems: "center" },
  center: { alignItems: "center", justifyContent: "center" },
  equal: { flex: 1, minWidth: 0 },
  pair: { flexDirection: "row", gap: 9 },
  scroll: { paddingHorizontal: 18, paddingTop: 16, paddingBottom: 24, gap: 14 },
  card: { borderWidth: 1, borderRadius: 19, padding: 15 },
  button: { minHeight: 54, borderWidth: 1, borderRadius: 15, padding: 10, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 9 },
  iconButton: { width: 44, height: 44, borderWidth: 1, borderRadius: 13 },
  choice: { minWidth: 0, flex: 1, minHeight: 57, alignItems: "center", justifyContent: "center", borderWidth: 1, borderRadius: 13, padding: 7, gap: 1 },
  choiceIndicator: { position: "absolute", top: 8, right: 8, width: 15, height: 15, borderRadius: 8, borderWidth: 1 },
  choiceDot: { width: 7, height: 7, borderRadius: 4 },
});
