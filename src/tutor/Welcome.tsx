import { useState } from "react";
import { Image, ScrollView, StyleSheet, View } from "react-native";
import { tr, ui, type Grade, type Language } from "./content";
import { Button, Icon, Ink, shared, usePalette, type IconName } from "./design";
import { GradePicker, LanguagePicker, welcomeArtwork } from "./Pickers";

function WelcomeArt() {
  const [width, setWidth] = useState(380);
  const scale = width / 394;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Poha textbook illustration"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={styles.artFrame}>
      <Image source={welcomeArtwork} resizeMode="stretch" fadeDuration={0} style={{
        position: "absolute", width: 1024 * scale, height: 1536 * scale, left: -126 * scale, top: -376 * scale,
      }} />
    </View>
  );
}

function ChoiceHeading({ label, english, icon }: { label: string; english: string; icon: IconName }) {
  const palette = usePalette();
  return (
    <View style={[shared.row, styles.choiceHeading]}>
      <View style={shared.shrink}>
        <Ink size={16} weight="700">{label}</Ink>
        <Ink english size={12} tone="muted">{english}</Ink>
      </View>
      <Icon name={icon} color={palette.goldText} />
    </View>
  );
}

export default function Welcome({ start }: { start: (language: Language, grade: Grade) => void }) {
  const [language, setLanguage] = useState<Language>("dari");
  const [grade, setGrade] = useState<Grade>(11);
  const palette = usePalette();
  return (
    <ScrollView style={shared.flex} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.brand}>
        <Icon name="book" size={39} />
            <Ink english align="center" size={25} weight="800">Poha</Ink>
        <Ink align="center" size={15} weight="700">{tr(language, ui.brand)}</Ink>
      </View>
      <WelcomeArt />
      <View style={styles.headline}>
        <View style={[shared.row, styles.welcomeRow]}>
          <View style={[styles.rule, { backgroundColor: palette.gold }]} />
          <Ink align="center" size={38} weight="800">{tr(language, ui.welcome)}</Ink>
          <View style={[styles.rule, { backgroundColor: palette.gold }]} />
        </View>
        <Ink english align="center" size={17} tone="muted">Your classroom, anywhere.</Ink>
      </View>
      <View style={styles.controls}>
        <ChoiceHeading label={tr(language, ui.chooseLanguage)} english="Choose your language" icon="globe" />
        <LanguagePicker value={language} onChange={setLanguage} />
        <ChoiceHeading label={tr(language, ui.chooseGrade)} english="Choose your grade" icon="cap" />
        <GradePicker value={grade} language={language} onChange={setGrade} />
        <Button label={tr(language, ui.start)} english="Get started" icon="arrow" onPress={() => start(language, grade)} />
        <View style={[shared.row, { justifyContent: "center", gap: 7 }]}>
          <Icon name="offline" size={16} color={palette.goldText} />
          <Ink english size={12} tone="muted">Learn offline, at your own pace.</Ink>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 16, paddingBottom: 18, flexGrow: 1, justifyContent: "center" },
  brand: { alignItems: "center", marginBottom: 4 },
  artFrame: { width: "64%", alignSelf: "center", aspectRatio: 394 / 254, overflow: "hidden" },
  headline: { alignItems: "center", paddingHorizontal: 18, marginTop: 2, marginBottom: 15 },
  welcomeRow: { justifyContent: "center", gap: 11 },
  rule: { width: 24, height: 2, borderRadius: 2 },
  controls: { paddingHorizontal: 18, gap: 9 },
  choiceHeading: { justifyContent: "flex-end", gap: 9 },
});
