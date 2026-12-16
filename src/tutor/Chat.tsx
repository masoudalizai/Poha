import { useEffect, useRef, useState, type ComponentRef } from "react";
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { digits, displayGrade, examples, tr, ui, type Grade, type Language, type Subject } from "./content";
import { Button, Card, Icon, IconButton, IconTile, Ink, shared, usePalette } from "./design";
import SubjectBar from "./SubjectBar";
import { formatTutorText } from "./tutor-text";
import type { PendingAnswer, TutorSearch, TutorSource } from "./tutor-service";

type TutorMessage = {
  role: "tutor"; text: string; sources?: TutorSource[];
  kind?: "answer" | "clarification" | "source-only" | "error" | "stopped";
  grade?: TutorSearch["grade"]; subject?: Subject; topicQuery?: string;
  summary?: string;
  language?: Language | "english";
};
export type Message = { role: "student"; text: string } | TutorMessage;
export type Conversation = { id: string; updatedAt: number; messages: Message[]; search?: TutorSearch; lessonId?: string };

function TextbookSources({ sources, language }: { sources: TutorSource[]; language: Language }) {
  const [expanded, setExpanded] = useState(false);
  const palette = usePalette();
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)}
        style={styles.sourceToggle}>
        <Ink size={13} weight="700" tone="primary">{tr(language, expanded ? ui.hideTextbookExcerpt : ui.showTextbookExcerpt)} ({sources.length})</Ink>
      </Pressable>
      {expanded && sources.map((source) => (
        <View key={source.chunk_id} style={[styles.citation, { backgroundColor: palette.mint }]}>
          <View style={shared.equal}>
            <Ink size={13} weight="700">{source.book_title} [{source.label}]</Ink>
            {source.heading && <Ink size={12} tone="muted">{source.heading}</Ink>}
            <Ink size={11} tone="muted">{tr(language, ui.sourceLines)} {digits(source.start_line)}–{digits(source.end_line)}</Ink>
            <Ink size={14}>{formatTutorText(source.text)}</Ink>
          </View>
          <Icon name="book" size={18} />
        </View>
      ))}
    </>
  );
}

export default function Chat({ language, grade, subject, setSubject, conversation, saved, pending, busy, stopping, stop, send, open, newChat }: {
  language: Language; grade: Grade;
  subject?: Subject; setSubject: (value?: Subject) => void;
  conversation?: Conversation; saved: Conversation[]; pending?: PendingAnswer; busy: boolean;
  stopping: boolean; stop: () => void;
  send: (text: string) => void; open: (id: string) => void; newChat: () => void;
}) {
  const palette = usePalette();
  const [drawer, setDrawer] = useState(false);
  const [draft, setDraft] = useState("");
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const followLatest = useRef(true);
  const messages = conversation?.messages ?? [];

  useEffect(() => {
    if (!drawer) return;
    if (Platform.OS === "web") {
      const escape = (event: KeyboardEvent) => {
        if (event.key === "Escape") setDrawer(false);
      };
      window.addEventListener("keydown", escape);
      return () => window.removeEventListener("keydown", escape);
    }
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      setDrawer(false);
      return true;
    });
    return () => back.remove();
  }, [drawer]);

  function reset(id?: string) {
    followLatest.current = true;
    setDrawer(false);
    setDraft("");
    if (id) open(id);
    else newChat();
  }

  function submit(text: string) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    followLatest.current = true;
    send(trimmed);
    setDraft("");
  }

  return (
    <View style={shared.flex}>
      <View style={[styles.header, { borderColor: palette.line, backgroundColor: palette.surface }]}>
        <IconButton icon="menu" label={`${tr(language, ui.saved)} / Saved chats`} onPress={() => { input.current?.blur(); setDrawer(true); }} />
        <IconButton icon="plus" label={`${tr(language, ui.newChat)} / New chat`} onPress={() => reset()} />
        <View style={shared.equal}>
          <Ink size={22} weight="800">{tr(language, ui.chat)}</Ink>
          <Ink size={12} tone="muted">{displayGrade(grade, language)}</Ink>
        </View>
        <IconTile icon="cap" />
      </View>
      <SubjectBar key={grade} language={language} grade={grade} value={subject} onChange={setSubject} busy={busy} />
      <View style={shared.flex}>
        <View style={shared.flex} importantForAccessibility={drawer ? "no-hide-descendants" : "auto"} aria-hidden={drawer}>
          <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" style={shared.flex}
            contentContainerStyle={[styles.thread, messages.length === 0 && styles.emptyThread]}
            scrollEventThrottle={32}
            onScroll={({ nativeEvent: { contentSize, contentOffset, layoutMeasurement } }) => {
              followLatest.current = contentSize.height - layoutMeasurement.height - contentOffset.y < 88;
            }}
            onContentSizeChange={() => {
              if (followLatest.current) scroll.current?.scrollToEnd({ animated: false });
            }}>
            {messages.length === 0 ? (
              <View style={styles.empty}>
                <View style={[styles.welcomeMark, shared.center, { backgroundColor: palette.mint }]}>
                  <Icon name="cap" size={31} />
                </View>
                <Ink align="center" size={25} weight="800">{tr(language, ui.chatIntro)}</Ink>
                <Ink align="center" size={14} tone="muted">{tr(language, ui.chatHint)}</Ink>
                <View style={styles.prompts}>
                  {examples.map((prompt) => (
                    <Pressable key={prompt[0]} accessibilityRole="button" disabled={busy} onPress={() => submit(tr(language, prompt))}
                      style={({ pressed }) => [styles.prompt, { backgroundColor: pressed ? palette.mint : palette.surface, borderColor: palette.line }]}>
                      <Icon name="arrow" size={17} />
                      <Ink size={14} style={shared.equal}>{tr(language, prompt)}</Ink>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : messages.map((message, index) => {
              if (message.role === "student") {
                return <View key={index} style={[styles.student, { backgroundColor: palette.mint }]}>
                  <Ink size={16} weight="700">{message.text}</Ink>
                </View>;
              }
              const heading = message.kind === "source-only" ? ui.sourceOnly : message.kind === "answer" ? ui.tutorAnswer : undefined;
              return (
                <View key={index} style={styles.response}>
                  <IconTile icon="cap" size={33} />
                  <Card style={shared.equal}>
                    {heading && <Ink size={12} weight="700" tone="goldText">{tr(language, heading)}</Ink>}
                    <Ink size={16} tone={message.kind === "error" ? "danger" : message.kind === "stopped" ? "muted" : "text"} style={styles.answerBody}>
                      {formatTutorText(typeof message.summary === "string" ? message.summary : message.text)}
                    </Ink>
                    {Array.isArray(message.sources) && message.sources.length > 0 &&
                      <TextbookSources sources={message.sources} language={language} />}
                  </Card>
                </View>
              );
            })}
            {pending && (
              <View style={styles.response}>
                <IconTile icon="cap" size={33} />
                <Card style={shared.equal}>
                  <View accessibilityLiveRegion="polite">
                    <Ink size={13} weight="700" tone="primary">{tr(language, ui[pending.stage])}</Ink>
                  </View>
                  {pending.text !== "" && <Ink size={16} style={styles.answerBody}>{formatTutorText(pending.text)}</Ink>}
                </Card>
              </View>
            )}
          </ScrollView>
          <View style={[styles.composer, { backgroundColor: palette.surface, borderColor: palette.line }]}>
            <TextInput ref={input} value={draft} onChangeText={setDraft} maxLength={2000}
              placeholder={tr(language, ui.ask)} placeholderTextColor={palette.muted}
              accessibilityLabel={tr(language, ui.ask)} multiline
              style={[styles.input, { backgroundColor: palette.field, borderColor: palette.line, color: palette.text }]} />
            {busy
              ? <Button icon="stop" label={tr(language, ui.stop)} english="Stop" onPress={stop} outline disabled={stopping} />
              : <IconButton icon="send" label={`${tr(language, ui.send)} / Send`} onPress={() => submit(draft)} solid disabled={!draft.trim()} />}
          </View>
        </View>
        {drawer && (
          <View style={styles.overlay}>
            <Pressable accessibilityRole="button" accessibilityLabel={tr(language, ui.close)} style={styles.scrim} onPress={() => setDrawer(false)} />
            <View accessibilityViewIsModal style={[styles.drawer, { backgroundColor: palette.surface, borderColor: palette.line }]}>
              <View style={[shared.row, { gap: 9 }]}>
                <IconButton icon="close" label={`${tr(language, ui.close)} / Close`} onPress={() => setDrawer(false)} />
                <View style={shared.equal}>
                  <Ink size={18} weight="800">{tr(language, ui.saved)}</Ink>
                  <Ink english size={12} tone="muted">Saved chats</Ink>
                </View>
              </View>
              <Button label={tr(language, ui.newChat)} icon="plus" onPress={() => reset()} />
              <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.history}>
                {saved.length === 0 && <Ink size={14} tone="muted">{tr(language, ui.emptySaved)}</Ink>}
                {saved.map((item) => (
                  <Pressable key={item.id} accessibilityRole="button" onPress={() => reset(item.id)}
                    style={({ pressed }) => [styles.savedRow, {
                      backgroundColor: item.id === conversation?.id || pressed ? palette.mint : palette.field,
                      borderColor: palette.line,
                    }]}>
                    <View style={shared.equal}>
                      <Ink size={15} weight="700" style={{ maxHeight: 45 }}>
                        {item.messages[0]?.text.slice(0, 70)}
                      </Ink>
                      <Ink english size={12} tone="muted">{new Date(item.updatedAt).toLocaleDateString()}</Ink>
                    </View>
                    <Icon name="chat" size={19} />
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1 },
  thread: { padding: 16, paddingBottom: 20, gap: 15 },
  emptyThread: { flexGrow: 1, justifyContent: "center" },
  empty: { alignItems: "center", gap: 5 },
  welcomeMark: { borderRadius: 21, width: 66, height: 66, marginBottom: 9 },
  prompts: { gap: 8, width: "100%", maxWidth: 320, marginTop: 15 },
  prompt: { borderWidth: 1, borderRadius: 13, minHeight: 45, paddingHorizontal: 11, flexDirection: "row", alignItems: "center", gap: 8 },
  student: { alignSelf: "flex-end", borderRadius: 17, borderBottomRightRadius: 5, maxWidth: "86%", paddingVertical: 10, paddingHorizontal: 14 },
  response: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  answerBody: { marginTop: 5 },
  sourceToggle: { minHeight: 44, justifyContent: "center" },
  citation: { flexDirection: "row", alignItems: "flex-start", gap: 8, borderRadius: 12, padding: 9, marginTop: 11 },
  composer: { flexDirection: "row", alignItems: "flex-end", borderTopWidth: 1, padding: 11, gap: 8 },
  input: { flex: 1, fontSize: 16, textAlign: "right", writingDirection: "rtl", lineHeight: 23, minHeight: 44, maxHeight: 114, paddingVertical: 9, paddingHorizontal: 12, borderRadius: 13, borderWidth: 1 },
  overlay: { position: "absolute", inset: 0, flexDirection: "row", justifyContent: "flex-end" },
  scrim: { position: "absolute", inset: 0, backgroundColor: "rgba(17,36,29,0.35)" },
  drawer: { width: "80%", maxWidth: 330, borderTopLeftRadius: 20, borderBottomLeftRadius: 20, borderLeftWidth: 1, padding: 13, gap: 13 },
  history: { gap: 8, paddingBottom: 10 },
  savedRow: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: 12, padding: 10, gap: 9 },
});
