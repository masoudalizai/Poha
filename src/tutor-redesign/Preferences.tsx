import { useState, type ReactNode } from "react";
import { Platform, Pressable, StyleSheet, TextInput, View } from "react-native";
import { Link } from "expo-router";
import type { Appearance, Grade } from "../tutor/content";
import { checkTutorStatus } from "../tutor/tutor-service";
import { catalog } from "./books";
import lessonSize from "../../assets/lessons/size.json";
import { Grades, LanguageChoices } from "./Study";
import { Action, Brand, Copy, gradeLabel, Heading, locales, Mark, Page, Panel, say, styles, useTheme, Words, type Glyph, type Locale } from "./ui";

type Edit = "profile" | "language" | "grade" | "about" | "clear";
type Status = Awaited<ReturnType<typeof checkTutorStatus>> | "loading" | "error";

export default function Preferences({ grade, language, appearance, name, conversations, busy, setName, changeGrade, changeLanguage, changeAppearance, openQuiz, clear }: {
  grade: Grade; language: Locale; appearance: Appearance; name: string; conversations: number; busy: boolean;
  setName: (value: string) => void; changeGrade: (value: Grade) => void; changeLanguage: (value: Locale) => void;
  changeAppearance: (value: Appearance) => void; openQuiz: () => void; clear: () => void;
}) {
  const { color, locale } = useTheme();
  const [edit, setEdit] = useState<Edit>();
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState<Status>();
  const student = say(locale, "Student", "دانش‌آموز", "زده‌کوونکی");
  const checking = status === "loading";
  const local = Platform.OS === "ios";
  const connection = status === "error" ? say(locale, "Unavailable", "در دسترس نیست", "شته نه دی")
    : status === "loading" ? say(locale, "Checking…", "در حال بررسی…", "کتل کېږي…")
      : status ? say(locale, "Ready", "آماده", "چمتو") : local ? say(locale, "On this iPhone", "در این آیفون", "په دې آیفون کې") : say(locale, "On host computer", "روی کمپیوتر میزبان", "په کوربه کمپیوټر");
  const themes = [
    ["light", "Light", "روشن", "رڼا", "sun"], ["dark", "Dark", "تاریک", "تیاره", "moon"], ["system", "System", "سیستمی", "سیسټم", "system"],
  ] as const;

  function toggle(value: Edit) {
    setEdit(edit === value ? undefined : value);
  }

  return <Page>
    <Brand kind="settings" />
    <Heading title={say(locale, "Settings", "تنظیمات", "امستنې")} english="Settings" />
    <Panel>
      <View style={[styles.row, { gap: 9 }]}>
        <View style={[styles.center, { width: 48, height: 48, borderRadius: 24, backgroundColor: color.mint }]}>
          <Copy size={23} weight="800" tint={color.green}>{(name || student).slice(0, 1)}</Copy>
        </View>
        <View style={styles.flex}>
          <Words title={name || student} english={name ? undefined : "Student"} size={19} align="left" lines={1} />
          <Copy size={12} align="left" tint={color.green}>{gradeLabel(locale, grade)}</Copy>
        </View>
        <Action title={say(locale, "Edit", "ویرایش", "سمون")} english="Edit" icon="edit" outline onPress={() => { setDraft(name); toggle("profile"); }} />
      </View>
      {edit === "profile" && <View style={{ gap: 6 }}>
        <TextInput value={draft} onChangeText={setDraft} maxLength={45} accessibilityLabel="Student name" placeholder={student}
          placeholderTextColor={color.muted} style={[prefs.name, { color: color.ink, borderColor: color.line }]} />
        <Action title={say(locale, "Save name", "ذخیرۀ نام", "نوم خوندي کړئ")} onPress={() => { setName(draft.trim()); setEdit(undefined); }} />
      </View>}
    </Panel>
    <Panel>
      <Section icon="cap" en="Learning Preferences" fa="تنظیمات آموزشی" ps="د زده‌کړې امستنې" />
      <Row icon="globe" title={say(locale, "Language", "زبان آموزش", "ژبه")} english="Language"
        value={locale === "english" ? locales.find((entry) => entry.id === language)?.english : locales.find((entry) => entry.id === language)?.title} onPress={() => toggle("language")} />
      {edit === "language" && <LanguageChoices value={language} change={(next) => { changeLanguage(next); setEdit(undefined); }} />}
      <Row icon="layers" title={say(locale, "Grade", "صنف", "ټولګی")} english="Grade" value={gradeLabel(locale, grade)} onPress={() => toggle("grade")} />
      {edit === "grade" && <Grades value={grade} change={(next) => { changeGrade(next); setEdit(undefined); }} />}
    </Panel>
    <Panel>
      <Section icon="sun" en="Appearance" fa="ظاهر برنامه" ps="د اپ بڼه" />
      <View style={[styles.row, { gap: 5 }]}>
        {themes.map(([id, en, fa, ps, icon]) => {
          const selected = id === appearance;
          const tint = selected ? "#fffef7" : color.ink;
          return <Pressable key={id} accessibilityRole="button" accessibilityLabel={en} accessibilityState={{ selected }} onPress={() => changeAppearance(id)}
            style={[prefs.theme, { backgroundColor: selected ? color.solid : color.field }]}>
            <Mark icon={icon} size={20} tint={tint} />
            <Words title={say(locale, en, fa, ps)} english={en} size={12} align="center" tint={tint} secondary={tint} />
          </Pressable>;
        })}
      </View>
    </Panel>
    <Panel>
      <Section icon="download" en="Offline Learning" fa="یادگیری آفلاین" ps="آفلاین زده‌کړه" />
      <Row icon="box" title={say(locale, "AI tutor", "مدل هوش مصنوعی", "ځیرک ښوونکی")} english="AI tutor" value={connection} />
      <Row icon="book" title={say(locale, "Textbooks", "کتاب‌های درسی", "درسي کتابونه")} english="Textbooks" value={say(locale, "Available offline", "قابل استفاده آفلاین", "آفلاین شته")} />
      <Row icon="layers" title={say(locale, "Textbook library", "کتاب‌خانۀ درسی", "درسي کتابتون")} english="Textbook library" value={String(catalog.length) + " " + say(locale, "books", "کتاب", "کتابونه")} />
      <Row icon="download" title={say(locale, "Textbook storage", "فضای کتاب‌های درسی", "د کتابونو ځای")} english="Textbook storage"
        value={(lessonSize.bytes / 1_000_000).toFixed(1) + " MB"} />
      <Action title={say(locale, "Check tutor", "بررسی معلم", "ښوونکی وازمویئ")} english="Check tutor" outline disabled={checking}
        onPress={() => { setStatus("loading"); checkTutorStatus().then(setStatus, () => setStatus("error")); }} />
      {status && typeof status === "object" && <Copy size={12} tint={color.muted} align="center">{status.books} {say(locale, "indexed books", "کتاب نمایه‌شده", "لړلیک شوي کتابونه")}</Copy>}
    </Panel>
    <Panel>
      <Row icon="info" title={say(locale, "About App", "دربارۀ برنامه", "د اپ په اړه")} english="About App" value="1.0.0" onPress={() => toggle("about")} />
      {edit === "about" && <Copy size={13} tint={color.muted}>{local ? say(locale,
        "Chat and textbook search run offline on this iPhone.",
        "گفتگو و جستجوی کتاب‌ها در این آیفون آفلاین کار می‌کنند.",
        "خبرې او د کتابونو لټون په دې آیفون کې آفلاین کار کوي.") : say(locale,
        "Poha includes local textbooks for Grades 7–12. Chat uses the tutor service on your host computer.",
        "پوهه کتاب‌های صنف‌های ۷ تا ۱۲ را در دستگاه دارد. گفتگو از سرویس معلم در کمپیوتر میزبان استفاده می‌کند.",
        "پوهه د ۷ تر ۱۲ ټولګیو کتابونه لري. خبرې د کوربه کمپیوټر له ښوونکي خدمت سره کار کوي.")}</Copy>}
      <Row icon="check" title={say(locale, "Practice quizzes", "آزمون تمرینی", "تمریني ازموینې")} english="Practice quizzes" onPress={openQuiz} />
      <Row icon="trash" title={say(locale, "Clear saved chats", "پاک کردن گفتگوها", "خبرې پاکې کړئ")} english="Clear saved chats" value={String(conversations)}
        onPress={conversations && !busy ? () => toggle("clear") : undefined} />
      {edit === "clear" && <View style={[styles.row, { gap: 6, justifyContent: "flex-end" }]}>
        <Action title={say(locale, "Cancel", "لغو", "لغوه")} onPress={() => setEdit(undefined)} outline />
        <Action title={say(locale, "Delete", "حذف", "ړنګول")} onPress={() => { clear(); setEdit(undefined); }} />
      </View>}
      <Link href="/classic" style={[prefs.link, { color: color.green }]}>{say(locale, "Open classic layout", "باز کردن طرح ساده", "ساده بڼه پرانیستل")}</Link>
    </Panel>
  </Page>;
}

function Section({ icon, en, fa, ps }: { icon: Glyph; en: string; fa: string; ps: string }) {
  const { locale } = useTheme();
  return <View style={[styles.row, { gap: 8 }]}>
    <Mark icon={icon} size={27} />
    <Words title={say(locale, en, fa, ps)} english={en} align="left" size={17} />
  </View>;
}

function Row({ icon, title, english, value, onPress }: { icon: Glyph; title: string; english: string; value?: ReactNode; onPress?: () => void }) {
  const { color } = useTheme();
  const content = <>
    <Mark icon={icon} size={19} />
    <Words title={title} english={english} align="left" style={styles.flex} size={14} />
    {!!value && <Copy size={12} tint={color.muted}>{value}</Copy>}
    {onPress && <Mark icon="next" size={14} />}
  </>;
  const row = [styles.row, prefs.row, { borderColor: color.line }];
  return onPress ? <Pressable accessibilityRole="button" accessibilityLabel={english} onPress={onPress} style={row}>{content}</Pressable>
    : <View style={row}>{content}</View>;
}

const prefs = StyleSheet.create({
  row: { borderTopWidth: StyleSheet.hairlineWidth, minHeight: 38, gap: 8, paddingTop: 4 },
  theme: { flex: 1, padding: 6, minHeight: 43, borderRadius: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 3 },
  name: { minHeight: 42, borderWidth: 1, borderRadius: 9, paddingHorizontal: 8 },
  link: { fontSize: 13, textDecorationLine: "underline", paddingVertical: 5 },
});
