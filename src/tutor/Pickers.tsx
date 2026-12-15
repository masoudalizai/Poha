import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Platform, ScrollView, StyleSheet, View } from "react-native";
import { displayGrade, grades, type Grade, type Language } from "./content";
import { Choice, IconButton, shared } from "./design";

export const welcomeArtwork = require("../../UI/02 - Original Home.png");

const languageOptions = {
  pashto: { label: "پښتو", english: "Pashto" },
  dari: { label: "دری", english: "Dari" },
} as const;
const languageOrder = ["pashto", "dari"] as const;

export function LanguagePicker({ value, onChange }: {
  value: Language; onChange: (language: Language) => void;
}) {
  return (
    <View style={shared.pair}>
      {languageOrder.map((language) => {
        const option = languageOptions[language];
        return (
          <Choice key={language} label={option.label} english={option.english} selected={value === language}
            onPress={() => onChange(language)} style={styles.languageCard} />
        );
      })}
    </View>
  );
}

const cardWidth = 100;
const gap = 8;
const stride = cardWidth + gap;
const contentWidth = grades.length * stride - gap;

export function GradePicker({ value, language, onChange }: {
  value: Grade; language: Language; onChange: (grade: Grade) => void;
}) {
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const [width, setWidth] = useState(0);
  const [offset, setOffset] = useState(0);
  const limit = Math.max(0, contentWidth - width);
  const web = Platform.OS === "web";

  useEffect(() => {
    if (width <= 0) return;
    const x = grades.indexOf(value) * stride - (width - cardWidth) / 2;
    list.current?.scrollTo({ x: Math.max(0, Math.min(x, limit)), animated: false });
  }, [value, width, limit]);

  function browse(direction: -1 | 1) {
    const x = Math.max(0, Math.min(offset + direction * stride * 2, limit));
    list.current?.scrollTo({ x, animated: true });
  }

  return (
    <View style={styles.gradePicker}>
      {web && <IconButton icon="left" label="Scroll to lower grades" disabled={offset < 1} onPress={() => browse(-1)} />}
      <ScrollView ref={list} horizontal nestedScrollEnabled directionalLockEnabled
        showsHorizontalScrollIndicator scrollEventThrottle={32} style={styles.gradeViewport}
        keyboardShouldPersistTaps="handled"
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        onScroll={web ? (event) => setOffset(event.nativeEvent.contentOffset.x) : undefined}
        contentContainerStyle={styles.gradeRow}>
        {grades.map((grade) => (
          <Choice key={grade} label={displayGrade(grade, language)} english={`Grade ${grade}`}
            selected={value === grade} onPress={() => onChange(grade)} style={styles.gradeCard} />
        ))}
      </ScrollView>
      {web && <IconButton icon="right" label="Scroll to higher grades" disabled={offset >= limit - 1} onPress={() => browse(1)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  languageCard: { minHeight: 106, paddingVertical: 9 },
  gradePicker: {
    flexDirection: "row", alignItems: "center", gap: 5,
    ...Platform.select({ web: { writingDirection: "ltr" }, default: { direction: "ltr" } }),
  },
  gradeViewport: { flex: 1, minWidth: 0 },
  gradeRow: { gap, paddingBottom: 3 },
  gradeCard: { flex: 0, width: cardWidth, minWidth: cardWidth },
});
