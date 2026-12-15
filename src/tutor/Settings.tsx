import { useState, type ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { digits, tr, ui, type Appearance, type Grade, type Language } from "./content";
import { Button, Card, Choice, Icon, Ink, ScreenHeading, shared, usePalette, type IconName } from "./design";
import { GradePicker, LanguagePicker } from "./Pickers";
import { checkTutor } from "./tutor-service";

const modes = [
  { id: "system", icon: "system", english: "System" },
  { id: "dark", icon: "moon", english: "Dark" },
  { id: "light", icon: "sun", english: "Light" },
] as const;

function Section({ title, english, icon, children }: { title: string; english: string; icon: IconName; children: ReactNode }) {
  const palette = usePalette();
  return (
    <Card style={{ gap: 12 }}>
      <View style={[shared.row, styles.heading]}>
        <View style={shared.equal}>
          <Ink size={18} weight="800">{title}</Ink>
          <Ink english size={12} tone="muted">{english}</Ink>
        </View>
        <View style={[shared.center, styles.badge, { backgroundColor: palette.sand }]}>
          <Icon name={icon} size={20} color={palette.goldText} />
        </View>
      </View>
      {children}
    </Card>
  );
}

function Detail({ label, children }: { label: string; children: string }) {
  const palette = usePalette();
  return (
    <View style={[shared.row, styles.detail, { borderColor: palette.line }]}>
      <Ink size={13} tone="muted" align="left" style={shared.shrink}>{children}</Ink>
      <Ink size={15} weight="700" style={shared.shrink}>{label}</Ink>
    </View>
  );
}

export default function Settings({ language, grade, appearance, count, setLanguage, setGrade, setAppearance, clear }: {
  language: Language; grade: Grade; appearance: Appearance; count: number;
  setLanguage: (value: Language) => void; setGrade: (value: Grade) => void; setAppearance: (value: Appearance) => void; clear: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const [connection, setConnection] = useState<"checking" | "failed" | number>();

  async function testConnection() {
    setConnection("checking");
    try {
      setConnection(await checkTutor());
    } catch {
      setConnection("failed");
    }
  }

  return (
    <ScrollView style={shared.flex} contentContainerStyle={shared.scroll} showsVerticalScrollIndicator={false}>
      <ScreenHeading label={tr(language, ui.settings)} english="Settings" icon="settings" />
      <Section title={tr(language, ui.learning)} english="Learning preferences" icon="book">
        <View style={styles.group}>
          <Ink size={15} weight="700">{tr(language, ui.language)}</Ink>
          <LanguagePicker value={language} onChange={setLanguage} />
        </View>
        <View style={styles.group}>
          <Ink size={15} weight="700">{tr(language, ui.grade)}</Ink>
          <GradePicker value={grade} language={language} onChange={setGrade} />
        </View>
      </Section>
      <Section title={tr(language, ui.appearance)} english="Appearance" icon="moon">
        <View style={shared.pair}>
          {modes.map((mode) => <Choice key={mode.id} label={tr(language, ui[mode.id])} english={mode.english}
            icon={mode.icon} selected={appearance === mode.id} onPress={() => setAppearance(mode.id)} />)}
        </View>
      </Section>
      <Section title={tr(language, ui.localTutor)} english="AI tutor" icon="offline">
        <Ink size={14} tone="muted">{tr(language, ui.localTutorHelp)}</Ink>
        <Button label={tr(language, ui.checkConnection)} english="Check tutor" outline
          disabled={connection === "checking"} onPress={testConnection} />
        {connection === "checking" && <Ink size={13}>{tr(language, ui.checkingConnection)}</Ink>}
        {connection === "failed" && <Ink size={13} tone="danger">{tr(language, ui.disconnected)}</Ink>}
        {typeof connection === "number" && (
          <Detail label={tr(language, ui.connected)}>{digits(connection) + " " + tr(language, ui.books)}</Detail>
        )}
      </Section>
      <Section title={tr(language, ui.saved)} english="Chat storage" icon="chat">
        <Detail label={tr(language, ui.onDevice)}>
          {language === "dari" ? `${digits(count)} گفتگو` : `${digits(count)} خبرې`}
        </Detail>
        {confirm && count > 0 ? (
          <>
            <Ink size={14} weight="700" tone="danger">{tr(language, ui.clearConfirm)}</Ink>
            <View style={shared.pair}>
              <View style={shared.equal}>
                <Button label={tr(language, ui.cancel)} english="Cancel" outline onPress={() => setConfirm(false)} />
              </View>
              <View style={shared.equal}>
                <Button label={tr(language, ui.clear)} english="Delete" outline danger onPress={() => { clear(); setConfirm(false); }} />
              </View>
            </View>
          </>
        ) : (
          <Button label={tr(language, ui.clear)} english="Clear chats" icon="trash" disabled={count === 0}
            outline onPress={() => setConfirm(true)} />
        )}
      </Section>
      <Card>
        <View style={[shared.row, styles.heading]}>
          <View style={shared.equal}>
            <Ink size={15} weight="700">{tr(language, ui.version)}</Ink>
            <Ink english size={12} tone="muted">Version 1.0.0</Ink>
          </View>
          <Icon name="info" />
        </View>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 10 },
  group: { gap: 6 },
  badge: { width: 38, height: 38, borderRadius: 11 },
  detail: { gap: 12, justifyContent: "space-between", paddingTop: 9, borderTopWidth: 1 },
});
