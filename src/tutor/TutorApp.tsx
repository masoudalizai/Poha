import { restoreConversations, withQuestion } from "./saved-data";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, StyleSheet, View, useColorScheme } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Chat, { type Conversation, type Message } from "./Chat";
import { isGrade, tr, ui, type Appearance, type Grade, type Language, type Subject } from "./content";
import { dark, Icon, Ink, light, Palette, shared } from "./design";
import type { PhysicsQuizHistory } from "./physics-quiz";
import Quiz from "./Quiz";
import Settings from "./Settings";
import { readSavedState, writeSavedState } from "./storage";
import { askTutor, recentTutorTurns, TutorError, type PendingAnswer } from "./tutor-service";
import Welcome from "./Welcome";

type SavedState = {
  started: boolean;
  language: Language;
  grade: Grade;
  appearance: Appearance;
  conversations: Conversation[];
  physicsQuizHistory: PhysicsQuizHistory;
};

const initial: SavedState = {
  started: false, language: "dari", grade: 11, appearance: "light", conversations: [], physicsQuizHistory: {},
};
const tabs = [
  { id: "settings", english: "Settings" },
  { id: "quiz", english: "Quiz" },
  { id: "chat", english: "Chat" },
] as const;

type Tab = typeof tabs[number]["id"];

function restore(): SavedState {
  const raw = readSavedState();
  if (!raw) return initial;
  const saved = JSON.parse(raw) as Partial<SavedState> | null;
  if (!saved || typeof saved !== "object") return initial;
  return {
    started: saved.started === true,
    language: saved.language === "pashto" ? "pashto" : "dari",
    grade: isGrade(saved.grade) ? saved.grade : initial.grade,
    appearance: saved.appearance === "dark" || saved.appearance === "system" ? saved.appearance : "light",
    conversations: restoreConversations(saved.conversations),
    physicsQuizHistory: saved.physicsQuizHistory && typeof saved.physicsQuizHistory === "object" ? saved.physicsQuizHistory : {},
  };
}

export default function TutorApp() {
  const [saved, setSaved] = useState(initial);
  const restoreFailed = useRef(false);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [tab, setTab] = useState<Tab>("chat");
  const [active, setActive] = useState<string>();
  const [subject, setSubject] = useState<Subject>();
  const [pending, setPending] = useState<(PendingAnswer & { id: string })>();
  const inFlight = useRef<AbortController | null>(null);
  const system = useColorScheme();
  const { language, grade, appearance, conversations } = saved;
  const isDark = appearance === "dark" || (appearance === "system" && system === "dark");
  const palette = isDark ? dark : light;

  useEffect(() => {
    try {
      const state = restore();
      setSaved(state);
      setActive(state.conversations[0]?.id);
    } catch {
      restoreFailed.current = true;
      setStorageError(true);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready || restoreFailed.current || !saved.started) return;
    let current = true;
    async function save() {
      try {
        await writeSavedState(JSON.stringify(saved));
        if (current) setStorageError(false);
      } catch {
        if (current) setStorageError(true);
      }
    }
    void save();
    return () => { current = false; };
  }, [ready, saved]);

  useEffect(() => () => {
    inFlight.current?.abort();
    inFlight.current = null;
  }, []);

  async function send(text: string) {
    if (inFlight.current) return;
    const controller = new AbortController();
    inFlight.current = controller;
    const now = Date.now();
    const id = active ?? `${now}-${Math.random().toString(36).slice(2, 9)}`;
    const previous = conversations.find((item) => item.id === id);
    const messages = withQuestion(previous?.messages ?? [], text);
    const turns = recentTutorTurns(messages.slice(0, -1), { grade, subject });
    setActive(id);
    setPending({ id, stage: "load", text: "" });
    setSaved((current) => ({
      ...current,
      conversations: [{
        id,
        updatedAt: now,
        messages,
      }, ...current.conversations.filter((item) => item.id !== id)],
    }));

    let reply: Message;
    let partial = "";
    try {
      const result = await askTutor(text, language, grade, turns, (progress) => {
        if (controller.signal.aborted) return;
        partial = progress.text;
        setPending({ ...progress, id });
      }, controller.signal, subject);
      reply = result ? {
        role: "tutor",
        text: result.answer,
        sources: result.sources,
        kind: result.needs_clarification ? "clarification" : result.language_warning ? "source-only" : "answer",
        grade,
        subject,
        topicQuery: result.needs_clarification ? undefined : result.topic_query || text,
      } : { role: "tutor", kind: "stopped", text: partial || tr(language, ui.stopped) };
    } catch (error) {
      reply = { role: "tutor", kind: "error", text: tr(language, ui.tutorErrors[error instanceof TutorError ? error.code : "failed"]) };
    }

    if (inFlight.current !== controller) return;
    setSaved((current) => ({
      ...current,
      conversations: current.conversations.map((item) =>
        item.id === id ? { ...item, updatedAt: Date.now(), messages: [...item.messages, reply] } : item),
    }));
    setPending(undefined);
    inFlight.current = null;
  }

  function stopAnswer() {
    const controller = inFlight.current;
    if (!controller || controller.signal.aborted) return;
    controller.abort();
    setPending((current) => current && { ...current, stage: "stopping" });
  }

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
                  setSaved({ ...initial, started: true, language: selectedLanguage, grade: selectedGrade });
                }} />
              ) : (
                <>
                  <View style={tab === "chat" ? shared.flex : styles.hidden}>
                    <Chat language={language} grade={grade} subject={subject} setSubject={setSubject}
                      conversation={conversations.find((item) => item.id === active)} saved={conversations}
                      busy={pending !== undefined} pending={pending?.id === active ? pending : undefined}
                      stopping={pending?.stage === "stopping"} stop={stopAnswer}
                      send={send} open={setActive} newChat={() => setActive(undefined)} />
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
