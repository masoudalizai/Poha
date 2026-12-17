import { useEffect, useRef, useState, type ComponentRef } from "react";
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from "react-native";
import type { Conversation } from "../tutor/tutor-common";
import { grades, isGrade, subjectsForGrade, type Grade, type Subject } from "../tutor/content";
import type { PendingAnswer, TutorSearch, TutorSource } from "../tutor/tutor-service";
import { formatTutorText } from "../tutor/tutor-text";
import LessonContent from "./LessonContent";
import { lessonChatLanguage } from "../tutor/lesson-questions";
import { SearchBox } from "./Study";
import { Action, Brand, Copy, gradeLabel, Mark, Page, Panel, say, styles, SubjectMark, subjectLabel, useTheme, Words, type Locale } from "./ui";

function chatSubject(thread: Conversation) {
  const reply = thread.messages.findLast((message) => message.role === "tutor" && message.grade !== undefined);
  return reply?.role === "tutor" ? reply.subject : undefined;
}

export function History({ saved, start, open, remove, busy }: {
  saved: Conversation[]; start: () => void; open: (id: string) => void; remove: (id: string) => void; busy: boolean;
}) {
  const { color, locale } = useTheme();
  const [search, setSearch] = useState("");
  const [menu, setMenu] = useState<string>();
  const query = search.trim().toLowerCase();
  const tomorrow = new Date(); tomorrow.setHours(0, 0, 0, 0); tomorrow.setDate(tomorrow.getDate() + 1);
  const today = new Date(tomorrow); today.setDate(today.getDate() - 1);
  const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
  const filtered = [...saved].filter((item) => !query || item.messages.some((message) => message.text.toLowerCase().includes(query)))
    .sort((a, b) => b.updatedAt - a.updatedAt);
  const dateLabels = (date: Date) => date >= today && date < tomorrow
    ? [say(locale, "Today", "امروز", "نن"), "Today"]
    : date >= yesterday && date < today
      ? [say(locale, "Yesterday", "دیروز", "پرون"), "Yesterday"]
      : [date.toLocaleDateString(locale === "english" ? "en" : locale === "dari" ? "fa-AF" : "ps-AF", { dateStyle: "medium" })];
  const sections = new Map<string, { date: Date; threads: Conversation[] }>();
  for (const item of filtered) {
    const date = new Date(item.updatedAt);
    const key = date.toDateString();
    const section = sections.get(key) ?? { date, threads: [] };
    section.threads.push(item);
    sections.set(key, section);
  }
  return <Page>
    <Brand />
    <View style={[styles.row, { gap: 8, justifyContent: "space-between" }]}>
      <Mark icon="chat" size={32} tint={color.gold} />
      <Words title={say(locale, "Learning history", "گفتگوهای من", "زما خبرې اترې")} english="Learning history" size={22} align="left" style={styles.flex} lines={2} />
      <Action title={say(locale, "New chat", "گفتگوی جدید", "نوې خبرې")} english="New chat" icon="plus" onPress={start} disabled={busy} />
    </View>
    <SearchBox label={say(locale, "Search chats", "جستجوی گفتگو", "خبرې ولټوئ")} value={search} change={setSearch} />
    {sections.size === 0 && <Panel>
      <Copy tint={color.muted} align="center">{query ? say(locale, "No matching conversations", "گفتگویی پیدا نشد", "خبرې ونه موندل شوې") : say(locale, "Your conversations will appear here.", "گفتگوهای شما اینجا نمایش داده می‌شوند.", "ستاسو خبرې به دلته ښکاره شي.")}</Copy>
    </Panel>}
    {[...sections].map(([key, section]) => {
      const [title, english] = dateLabels(section.date);
      return <View key={key} style={{ gap: 7 }}>
        <View style={[styles.row, { gap: 9, marginVertical: 5 }]}>
          <View style={{ flex: 1, height: 1, backgroundColor: color.rule }} />
          <Words title={title} english={english} size={17} />
          <Mark icon="calendar" tint={color.gold} />
        </View>
        {section.threads.map((item) => {
          const student = item.messages.filter((message) => message.role === "student");
          const subject = chatSubject(item);
          const time = new Date(item.updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
          return <Panel key={item.id}>
            <View style={[styles.row, { gap: 8 }]}>
              <Pressable accessibilityRole="button" accessibilityLabel="Conversation options" onPress={() => setMenu(menu === item.id ? undefined : item.id)} style={chat.tap}>
                <Mark icon="more" size={20} tint={color.muted} />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={student[0]?.text || "Conversation"} onPress={() => open(item.id)}
                style={[styles.row, styles.flex, { gap: 8 }]}>
                <View style={styles.flex}>
                  <Copy size={17} weight="800" lines={1}>{student[0]?.text}</Copy>
                  <Copy size={12} tint={color.muted} lines={1}>{subject ? subjectLabel(locale, subject) + " · " : ""}{time}</Copy>
                  <Copy size={12} tint={color.muted} lines={1}>{student.at(-1)?.text}</Copy>
                </View>
                <SubjectMark subject={subject} size={46} />
              </Pressable>
            </View>
            {menu === item.id && <Action title={say(locale, "Delete conversation", "حذف گفتگو", "خبرې ړنګې کړئ")} icon="trash" outline
              disabled={busy} onPress={() => { remove(item.id); setMenu(undefined); }} />}
          </Panel>;
        })}
      </View>;
    })}
    <View style={[styles.row, { backgroundColor: color.sand, borderRadius: 13, gap: 8, padding: 10 }]}>
      <Mark icon="download" tint={color.gold} />
      <Words title={say(locale, "Saved on this device", "در همین دستگاه ذخیره شده است.", "په دې وسیله خوندي شوې دي.")} english="Saved on this device" size={13} style={styles.flex} />
    </View>
  </Page>;
}

export function conversationSubject(thread?: Conversation) {
  return thread && chatSubject(thread);
}

const prompts = [
  ["What is a wavelength?", "طول موج چیست؟", "د څپې اوږدوالی څه دی؟"],
  ["How do plants make food?", "نباتات چگونه غذا می‌سازند؟", "نباتات خواړه څنګه جوړوي؟"],
  ["What is a quadratic equation?", "معادلۀ درجه دوم چیست؟", "دویمه درجه معادله څه ده؟"],
] as const;

const allGradeSubjects = [...new Set(grades.flatMap(subjectsForGrade))];

export function Thread({ grade, search, changeSearch, thread, pending, activeJob, back, send, stop, seed, lessonTitle, lessonLanguage, fromLesson, onDraft }: {
  grade: Grade; search: TutorSearch; changeSearch: (value: TutorSearch) => void; thread?: Conversation;
  pending?: PendingAnswer; activeJob: boolean; back: () => void; send: (question: string) => void; stop: () => void; seed?: string;
  lessonTitle?: string; lessonLanguage?: string; fromLesson?: boolean; onDraft?: (value: string) => void;
}) {
  const { color, locale: appLocale } = useTheme();
  const locale = lessonChatLanguage(lessonLanguage, search.subject === "english" ? "english" : appLocale);
  const direction = locale === "english" ? "ltr" : "rtl";
  const alignment = direction === "ltr" ? "left" : "right";
  const [draft, setDraft] = useState(seed || "");
  const [filters, setFilters] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const followLatest = useRef(true);
  const messages = thread?.messages ?? [];
  const latestMessage = messages.at(-1);
  const retryMessage = latestMessage?.role === "tutor" && latestMessage.kind === "error"
    ? messages.at(-2) : latestMessage;
  const count = messages.length + (pending ? 1 : 0);
  const { subject } = search;
  const availableSubjects = search.grade === null ? allGradeSubjects : subjectsForGrade(search.grade);
  const all = say(locale, "All subjects", "همۀ مضامین", "ټول مضمونونه");
  const allGrades = say(locale, "All grades", "همۀ صنف‌ها", "ټول ټولګي");
  const subjectName = subject ? subjectLabel(locale, subject) : all;
  const placeholder = say(locale, "Write your question…", "سؤال خود را بنویسید…", "خپله پوښتنه ولیکئ…");
  const stage = pending && {
    search: say(locale, "Finding textbook passages…", "در جستجوی بخش‌های کتاب…", "د کتاب برخې لټول کېږي…"),
    load: say(locale, "Preparing the tutor…", "در حال آماده‌سازی معلم…", "ښوونکی چمتو کېږي…"),
    write: say(locale, "Writing your answer…", "در حال نوشتن پاسخ…", "ځواب لیکل کېږي…"),
    stopping: say(locale, "Stopping…", "در حال توقف…", "درېدلو په حال کې…"),
  }[pending.stage];
  function submit(text: string) {
    if (!text.trim() || activeJob) return;
    setDraft("");
    onDraft?.("");
    followLatest.current = true;
    setFilters(false);
    send(text.trim());
  }
  return <View style={styles.flex}>
    <View style={[styles.row, chat.header, { backgroundColor: color.card, borderColor: color.line }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={fromLesson ? "Back to lesson" : "Back to history"} onPress={back} style={chat.tap}><Mark icon="back" /></Pressable>
      <View style={[styles.center, { width: 42, height: 42, borderRadius: 13, backgroundColor: color.solid }]}>
        <Mark icon="cap" tint="#fff8e2" size={24} />
      </View>
      <Words title={say(locale, "Smart tutor", "معلم هوشمند", "ځیرک ښوونکی")}
        english={lessonTitle ?? subjectName} align="left" size={18} style={styles.flex} />
      {!lessonTitle && <Pressable accessibilityRole="button" accessibilityLabel="Select subject" accessibilityState={{ expanded: filters }} onPress={() => setFilters(!filters)}
        disabled={activeJob} style={chat.tap}><Mark icon="more" /></Pressable>}
    </View>
    {!lessonTitle && <View style={[styles.row, chat.scope]}>
      {[null, grade].map((value) => {
        const selected = search.grade === value;
        const label = value === null ? allGrades : gradeLabel(locale, value);
        const nextSubject = subject && (value === null || subjectsForGrade(value).includes(subject)) ? subject : undefined;
        return <Pressable key={value ?? "all"} accessibilityRole="button" accessibilityLabel={label}
          accessibilityState={{ selected, disabled: activeJob }} disabled={activeJob}
          onPress={() => changeSearch({ grade: value, subject: nextSubject })}
          style={[chat.scopeButton, { backgroundColor: selected ? color.mint : color.card, borderColor: selected ? color.green : color.line }]}>
          <Copy size={13} weight={selected ? "800" : "600"} tint={selected ? color.green : color.ink} align="center">{label}</Copy>
        </Pressable>;
      })}
    </View>}
    {filters && !activeJob && <ScrollView horizontal keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 5, padding: 7 }}>
      {[undefined, ...availableSubjects].map((value) => <Action key={value ?? "all"} title={value ? subjectLabel(locale, value) : all}
        outline={value !== subject} onPress={() => { changeSearch({ ...search, subject: value }); setFilters(false); }} />)}
    </ScrollView>}
    <ScrollView ref={scroll} style={styles.flex} contentContainerStyle={chat.messages} keyboardShouldPersistTaps="handled"
      scrollEventThrottle={32} onScroll={({ nativeEvent }) => {
        const { contentOffset, contentSize, layoutMeasurement } = nativeEvent;
        followLatest.current = contentSize.height - layoutMeasurement.height - contentOffset.y < 88;
      }} onContentSizeChange={() => {
        if (followLatest.current && count > 0) scroll.current?.scrollToEnd({ animated: false });
      }}>
      {count === 0 && <View style={{ gap: 12, marginVertical: 25 }}>
        <Mark icon="cap" size={44} />
        <Words title={say(locale, "Ask your tutor", "از معلم بپرسید", "له ښوونکي وپوښتئ")} english="Ask your tutor" size={25} align="center" />
        {!lessonTitle && prompts.map(([en, fa, ps]) => <Action key={en} title={say(locale, en, fa, ps)} onPress={() => submit(say(locale, en, fa, ps))} outline icon="arrow" disabled={activeJob} />)}
      </View>}
      {messages.map((message, index) => message.role === "student"
        ? <View key={index} style={[chat.bubble, { backgroundColor: color.mint }]}>
          <Copy size={17} weight="700" dir={direction} align={alignment}>{message.text}</Copy>
        </View>
        : <Panel key={index} style={chat.reply}>
          <Mark icon="cap" size={24} />
          <View style={styles.flex}>
            {message.kind === "error"
              ? <Copy size={16} dir={direction} align={alignment} tint={color.danger}>{message.text}</Copy>
              : <RichReply body={message.text} language={message.language ?? locale} subject={message.subject ?? subject} />}
            {!!message.sources?.length && <Sources sources={message.sources} locale={message.language ?? locale} />}
          </View>
        </Panel>)}
      {pending && <Panel style={chat.reply}>
        <Mark icon="cap" size={24} />
        <View style={styles.flex} accessibilityLiveRegion="polite">
          <ProgressLabel text={stage} />
          {!!pending.text && <Copy size={16} dir={direction} align={alignment}>{pending.text}</Copy>}
        </View>
      </Panel>}
    </ScrollView>
    {retryMessage?.role === "student" && !activeJob && <Action
      title={say(locale, "Retry", "تلاش دوباره", "بیا هڅه وکړئ")} icon="arrow" outline
      onPress={() => send(retryMessage.text)} />}
    {latestMessage?.role === "tutor" && latestMessage.kind === "answer" && !activeJob && <View style={[styles.row, { justifyContent: "center", gap: 5, paddingHorizontal: 7 }]}>
      <Action title={say(locale, "Explain more", "بیشتر توضیح بده", "نور یې تشریح کړه")} icon="layers" outline
        onPress={() => submit(say(locale, "Explain more", "بیشتر توضیح بده", "نور یې تشریح کړه"))} />
      <Action title={say(locale, "Give an example", "مثال بده", "بېلګه راکړه")} icon="chemistry" outline
        onPress={() => submit(say(locale, "Give an example", "مثال بده", "بېلګه راکړه"))} />
    </View>}
    <View style={[styles.row, chat.composer, { borderColor: color.line, backgroundColor: color.card }]}>
      <TextInput value={draft} onChangeText={(value) => { setDraft(value); onDraft?.(value); }} multiline maxLength={2000} accessibilityLabel={placeholder}
        placeholder={placeholder} placeholderTextColor={color.muted}
        style={[styles.flex, { maxHeight: 110, minHeight: 44, paddingVertical: 9, paddingHorizontal: 7, color: color.ink, fontSize: 16,
          textAlign: alignment, writingDirection: direction }]} />
      {activeJob
        ? <Action title={say(locale, "Stop", "توقف", "درول")} icon="stop" outline onPress={stop} disabled={pending?.stage === "stopping"} />
        : <Pressable accessibilityRole="button" accessibilityLabel="Send" disabled={!draft.trim()} onPress={() => submit(draft)}
          style={[styles.center, chat.send, { backgroundColor: color.solid, opacity: draft.trim() ? 1 : 0.46 }]}><Mark icon="send" tint="#fffdf6" /></Pressable>}
    </View>
  </View>;
}

function ProgressLabel({ text }: { text: string | undefined }) {
  const { color } = useTheme();
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => clearInterval(timer);
  }, []);
  return <View style={[styles.row, { gap: 6 }]}>
    <ActivityIndicator size="small" color={color.green} />
    <Copy weight="700" tint={color.green} style={styles.flex}>{text}</Copy>
    <Copy size={13} tint={color.muted} dir="ltr">{seconds}s</Copy>
  </View>;
}

function RichReply({ body, language, subject }: { body: string; language: Locale; subject?: Subject }) {
  const { color } = useTheme();
  const { fontScale } = useWindowDimensions();
  // Starting WebKit alongside the on-device model can exhaust iOS memory.
  if (Platform.OS === "ios") {
    return <Copy size={16} dir={language === "english" ? "ltr" : "rtl"}
      align={language === "english" ? "left" : "right"}>{formatTutorText(body)}</Copy>;
  }
  if (!/\$|\\[([]|^\s*\|/m.test(body)) {
    return <Copy size={16} dir={language === "english" ? "ltr" : "rtl"}
      align={language === "english" ? "left" : "right"}>{body.replace(/\*\*|^#{1,6}\s+/gm, "")}</Copy>;
  }
  const bookSubject = subject === "tafsir" ? "Tafseer" : subject === "islamicStudies" ? "Islamic Study" :
    subject ? subjectLabel("english", subject) : "";
  return <LessonContent body={body} subject={bookSubject} language={language === "english" ? "en" : language === "pashto" ? "ps" : "fa-AF"}
    fontScale={fontScale} palette={color} variant="chat"
    dom={{ matchContents: true, scrollEnabled: false, containerStyle: { width: "100%" }, style: { backgroundColor: "transparent" } }} />;
}

function Sources({ sources, locale }: { sources: TutorSource[]; locale: Locale }) {
  const { color } = useTheme();
  const [shown, show] = useState(false);
  return <View style={{ gap: 6, marginTop: 8 }}>
    <Pressable accessibilityRole="button" accessibilityLabel="Textbook sources" accessibilityState={{ expanded: shown }}
      onPress={() => show(!shown)} style={[styles.row, { borderRadius: 10, padding: 7, gap: 6, backgroundColor: color.mint }]}>
      <Mark icon="book" size={18} />
      <Copy size={13} tint={color.green} style={styles.flex}>{say(locale, "Textbook sources", "منابع کتاب درسی", "د درسي کتاب سرچینې")} ({sources.length})</Copy>
    </Pressable>
    {shown && sources.map((source) => <Panel key={source.chunk_id}>
      <Copy weight="800" size={12}>[{source.label}] {source.book_title}</Copy>
      {isGrade(source.grade) && <Copy size={11} tint={color.muted}>{gradeLabel(locale, source.grade)}</Copy>}
      {!!source.heading && <Copy size={12}>{source.heading}</Copy>}
      {!!source.start_line && <Copy size={11} tint={color.muted}>{say(locale, "Lines", "خط‌ها", "کرښې")} {source.start_line}-{source.end_line}</Copy>}
      <RichReply body={source.text} language={source.language === "en" ? "english" : source.language === "ps" ? "pashto" :
        source.language === "fa-AF" ? "dari" : locale} />
    </Panel>)}
  </View>;
}

const chat = StyleSheet.create({
  tap: { width: 38, minHeight: 43, alignItems: "center", justifyContent: "center" },
  header: { paddingHorizontal: 7, gap: 7, minHeight: 65, borderBottomLeftRadius: 18, borderBottomRightRadius: 18, borderBottomWidth: 1 },
  scope: { paddingHorizontal: 9, paddingTop: 7, gap: 6 },
  scopeButton: { flex: 1, minHeight: 44, justifyContent: "center", borderWidth: 1, borderRadius: 12, paddingHorizontal: 5 },
  messages: { padding: 12, gap: 9 },
  bubble: { alignSelf: "flex-end", maxWidth: "87%", padding: 12, borderRadius: 17 },
  reply: { flexDirection: "row", alignItems: "flex-start", gap: 9 },
  composer: { margin: 9, borderRadius: 18, borderWidth: 1, padding: 4, gap: 5 },
  send: { width: 43, height: 43, borderRadius: 13 },
});
