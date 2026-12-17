import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, StyleSheet, View, useColorScheme } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Chat from "./Chat";
import { tr, ui, type Subject } from "./content";
import { dark, Icon, Ink, light, Palette, shared } from "./design";
import Quiz from "./Quiz";
import Settings from "./Settings";
import { classicProfile } from "./saved-data";
import { useStudentSnapshot } from "./use-student-snapshot";
import { useTutorSession } from "./use-tutor-session";
import Welcome from "./Welcome";

const tabs = [
  { id: "settings", english: "Settings" },
  { id: "quiz", english: "Quiz" },
  { id: "chat", english: "Chat" },
] as const;

type Tab = typeof tabs[number]["id"];

export default function TutorApp() {
  const [tab, setTab] = useState<Tab>("chat");
  const [active, setActive] = useState<string>();
  const [subject, setSubject] = useState<Subject>();
  const { student: saved, setStudent: setSaved, ready, storageError } = useStudentSnapshot(
    classicProfile, state => setActive(state.conversations[0]?.id),
  );
  const { pending, send, stop } = useTutorSession(saved.conversations, setSaved);
  const system = useColorScheme();
  const { language, grade, appearance, conversations } = saved;
  const isDark = appearance === "dark" || (appearance === "system" && system === "dark");
  const palette = isDark ? dark : light;

  function selectTab(next: Tab) {
    if (next !== tab) Keyboard.dismiss();
    setTab(next);
  }

  return (
    <Palette.Provider value={palette}>
      {Platform.OS === "ios" ? <Stack.Screen options={{ statusBarStyle: isDark ? "light" : "dark" }} />
        : <StatusBar style={isDark ? "light" : "dark"} />}
      <View style={[styles.stage, { backgroundColor: palette.outer }]}>
        <SafeAreaView style={[styles.frame, { backgroundColor: palette.bg, borderColor: palette.line }]}>
          {!ready ? <View style={shared.flex} /> : (
            <KeyboardAvoidingView style={shared.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
              {storageError && <View style={{ paddingHorizontal: 16, paddingVertical: 5, backgroundColor: palette.errorBg }}>
                <Ink size={13} tone="danger">{tr(language, ui.storageError)}</Ink>
              </View>}
              {!saved.started ? (
                <Welcome start={(selectedLanguage, selectedGrade) => {
                  setSaved(old => ({ ...old, started: true, language: selectedLanguage, grade: selectedGrade }));
                }} />
              ) : (
                <>
                  <View style={tab === "chat" ? shared.flex : styles.hidden}>
                    <Chat language={language} grade={grade} subject={subject} setSubject={setSubject}
                      conversation={conversations.find((item) => item.id === active)} saved={conversations}
                      busy={pending !== undefined} pending={pending?.id === active ? pending : undefined}
                      stopping={pending?.stage === "stopping"} stop={stop}
                      send={text => send({ layout: "classic", id: active, text, language, search: { grade, subject } }, setActive)}
                      open={setActive} newChat={() => setActive(undefined)} />
                  </View>
                  <View style={tab === "quiz" ? shared.flex : styles.hidden}>
                    <Quiz key={grade} language={language} defaultGrade={grade} physicsHistory={saved.physicsQuizHistory}
                      savePhysicsHistory={(key, rotation) => setSaved((old) => ({
                        ...old, physicsQuizHistory: { ...old.physicsQuizHistory, [key]: rotation },
                      }))} />
                  </View>
                  <View style={tab === "settings" ? shared.flex : styles.hidden}>
                    <Settings language={language} grade={grade} appearance={appearance} count={conversations.length}
                      setLanguage={(value) => setSaved((old) => ({ ...old, language: value }))}
                      setGrade={(value) => {
                        if (value !== grade) setSubject(undefined);
                        setSaved((old) => ({ ...old, grade: value }));
                      }}
                      setAppearance={(value) => setSaved((old) => ({ ...old, appearance: value }))}
                      clear={() => { setActive(undefined); setSaved((old) => ({ ...old, conversations: [] })); }} />
                  </View>
                  <View accessibilityRole="tablist" style={[styles.tabs, { backgroundColor: palette.surface, borderColor: palette.line }]}>
                    {tabs.map((item) => {
                      const selected = tab === item.id;
                      const label = tr(language, ui[item.id]);
                      return (
                        <Pressable key={item.id} accessibilityRole="tab" accessibilityState={{ selected }}
                          accessibilityLabel={`${label} / ${item.english}`} onPress={() => selectTab(item.id)}
                          style={({ pressed }) => [styles.tab, {
                            backgroundColor: selected || pressed ? palette.mint : palette.surface,
                          }]}>
                          <Icon name={item.id} size={22} color={selected ? palette.primary : palette.muted} />
                          <Ink size={13} align="center" weight="800" tone={selected ? "primary" : "text"}>{label}</Ink>
                          <Ink english size={11} align="center" tone="muted">{item.english}</Ink>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              )}
            </KeyboardAvoidingView>
          )}
        </SafeAreaView>
      </View>
    </Palette.Provider>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, alignItems: "center" },
  frame: { flex: 1, width: "100%", maxWidth: 505, borderLeftWidth: Platform.OS === "web" ? 1 : 0, borderRightWidth: Platform.OS === "web" ? 1 : 0 },
  hidden: { display: "none" },
  tabs: { flexDirection: "row", paddingHorizontal: 9, paddingTop: 7, paddingBottom: 6, gap: 6, borderTopWidth: 1 },
  tab: { flex: 1, minWidth: 0, alignItems: "center", justifyContent: "center", borderRadius: 14, paddingVertical: 6, paddingHorizontal: 2 },
});
