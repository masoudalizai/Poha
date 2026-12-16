import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { subjects, subjectsForGrade, tr, type Grade, type Language, type Subject } from "./content";
import { Ink, shared, usePalette } from "./design";

const labels = {
  all: ["جستجو در همهٔ مضمون‌ها", "په ټولو مضمونونو کې لټون"],
  choose: ["انتخاب مضمون", "مضمون وټاکئ"],
} as const;

export default function SubjectBar({ language, grade, value, onChange, busy }: {
  language: Language;
  grade: Grade;
  value?: Subject;
  onChange: (subject?: Subject) => void;
  busy: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const palette = usePalette();

  function select(subject?: Subject) {
    onChange(subject);
    setExpanded(false);
  }

  return (
    <View style={[styles.bar, { backgroundColor: palette.surface, borderColor: palette.line }]}>
      <View style={styles.row}>
        <Pressable accessibilityRole="button" accessibilityState={{ selected: value === undefined, disabled: busy }}
          disabled={busy} onPress={() => select()}
          style={[styles.control, { borderColor: palette.line, backgroundColor: value === undefined ? palette.mint : palette.surface }]}>
          <Ink align="center" size={13} weight="700" tone={value === undefined ? "primary" : "text"}>{tr(language, labels.all)}</Ink>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded, disabled: busy }}
          accessibilityLabel={tr(language, labels.choose) + (value ? ", " + tr(language, subjects[value].label) : "")}
          disabled={busy} onPress={() => setExpanded((open) => !open)}
          style={[styles.control, { borderColor: palette.line, backgroundColor: value ? palette.mint : palette.surface }]}>
          <Ink size={14} tone="primary">▾</Ink>
          <Ink align="center" size={13} weight="700" tone={value ? "primary" : "text"} style={shared.shrink}>
            {value ? tr(language, subjects[value].label) : tr(language, labels.choose)}
          </Ink>
        </Pressable>
      </View>
      {expanded && !busy && (
        <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled"
          style={[styles.menu, { borderColor: palette.line }]}>
          {subjectsForGrade(grade).map((subject) => (
            <Pressable key={subject} accessibilityRole="button" accessibilityState={{ selected: value === subject }}
              onPress={() => select(subject)}
              style={({ pressed }) => [styles.option, {
                backgroundColor: pressed || value === subject ? palette.mint : palette.surface,
                borderColor: palette.line,
              }]}>
              <Ink size={14} weight={value === subject ? "700" : "500"} tone={value === subject ? "primary" : "text"}>
                {tr(language, subjects[subject].label)}
              </Ink>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { paddingHorizontal: 12, paddingVertical: 6, gap: 6, borderBottomWidth: 1 },
  row: { flexDirection: "row-reverse", gap: 6 },
  control: { flex: 1, minWidth: 0, minHeight: 44, borderWidth: 1, borderRadius: 11, paddingHorizontal: 6,
    flexDirection: "row", gap: 5, alignItems: "center", justifyContent: "center" },
  menu: { maxHeight: 208, borderWidth: 1, borderRadius: 11 },
  option: { minHeight: 44, paddingHorizontal: 12, paddingVertical: 8, justifyContent: "center", borderBottomWidth: StyleSheet.hairlineWidth },
});
