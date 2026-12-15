import { useRef, useState, type ComponentRef } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { digits, displayGrade, subjects, subjectsForGrade, tr, ui, type Grade, type Language, type Subject } from "./content";
import { Button, Card, Choice, Icon, Ink, ScreenHeading, shared, usePalette } from "./design";
import { GradePicker } from "./Pickers";
import { isPhysicsGrade, physicsBookLabels } from "./physics";
import { drawPhysicsQuiz, physicsQuizChapters, physicsQuizKey, type PhysicsQuizHistory, type PhysicsQuizKey } from "./physics-quiz";
import type { PhysicsQuestion } from "./physics-quiz-bank";
import { quizFor } from "./quiz-practice";

function Filter({ label, english, expanded, onPress }: { label: string; english: string; expanded: boolean; onPress: () => void }) {
  const palette = usePalette();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${english}: ${label}`} accessibilityState={{ expanded }} onPress={onPress}
      style={({ pressed }) => [styles.filter, { backgroundColor: expanded || pressed ? palette.mint : palette.surface, borderColor: palette.line }]}>
      <Icon name="chevron" size={18} />
      <View style={shared.equal}>
        <Ink size={17} weight="800">{label}</Ink>
        <Ink english size={12} tone="muted">{english}</Ink>
      </View>
    </Pressable>
  );
}

export default function Quiz({ language, defaultGrade, physicsHistory, savePhysicsHistory }: {
  language: Language;
  defaultGrade: Grade;
  physicsHistory: PhysicsQuizHistory;
  savePhysicsHistory: (key: PhysicsQuizKey, rotation: ReturnType<typeof drawPhysicsQuiz>["rotation"]) => void;
}) {
  const palette = usePalette();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [grade, setGrade] = useState(defaultGrade);
  const [subject, setSubject] = useState<Subject>("physics");
  const [picker, setPicker] = useState<"grade" | "subject" | "chapter" | null>(null);
  const [chapter, setChapter] = useState<number>();
  const [attempt, setAttempt] = useState<readonly PhysicsQuestion[]>();
  const [index, setIndex] = useState(0);
  const [selection, setSelection] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [score, setScore] = useState(0);
  const availableSubjects = subjectsForGrade(grade);
  const physicsGrade = subject === "physics" && isPhysicsGrade(grade) ? grade : undefined;
  const chapters = physicsGrade ? physicsQuizChapters[physicsGrade] : undefined;
  const chapterMode = chapters !== undefined;
  const selectedChapter = chapter === undefined ? undefined : chapters?.[chapter];
  const practice = quizFor(grade, subject);
  const questions = chapterMode ? attempt ?? [] : practice.questions;
  const question = questions[index];
  const chapterQuestion = chapterMode ? attempt?.[index] : undefined;
  const complete = !question;
  const progress = Math.min(index + 1, questions.length);

  function resetProgress() {
    setIndex(0);
    setSelection(null);
    setChecked(false);
    setScore(0);
  }

  function chooseGrade(next: Grade) {
    setPicker(null);
    if (grade === next) return;
    setGrade(next);
    if (!subjectsForGrade(next).includes(subject)) setSubject("physics");
    setChapter(undefined);
    setAttempt(undefined);
    resetProgress();
  }

  function chooseSubject(next: Subject) {
    setPicker(null);
    scroll.current?.scrollTo({ y: 0, animated: false });
    if (subject === next) return;
    setSubject(next);
    setAttempt(undefined);
    resetProgress();
  }

  function chooseChapter(next: number) {
    setPicker(null);
    if (chapter === next) return;
    setChapter(next);
    setAttempt(undefined);
    resetProgress();
  }

  function startAttempt() {
    if (!physicsGrade || chapter === undefined || !selectedChapter) return;
    const key = physicsQuizKey(physicsGrade, chapter);
    const { questions, rotation } = drawPhysicsQuiz(selectedChapter, physicsHistory[key]);
    setAttempt(questions);
    savePhysicsHistory(key, rotation);
    setPicker(null);
    resetProgress();
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  function advance() {
    setIndex(index + 1);
    setSelection(null);
    setChecked(false);
    if (chapterMode) scroll.current?.scrollTo({ y: 0, animated: false });
  }

  function checkAnswer() {
    if (!question || selection === null || checked) return;
    setChecked(true);
    if (selection === question.correct) setScore(score + 1);
  }

  return (
    <ScrollView ref={scroll} style={shared.flex} contentContainerStyle={shared.scroll} showsVerticalScrollIndicator={false}>
      <ScreenHeading label={tr(language, ui.quiz)} english="Practice what you learn" icon="quiz" />
      <View style={shared.pair}>
        <Filter label={displayGrade(grade, language)} english="Grade" expanded={picker === "grade"} onPress={() => setPicker(picker === "grade" ? null : "grade")} />
        <Filter label={tr(language, subjects[subject].label)} english={subjects[subject].english} expanded={picker === "subject"} onPress={() => setPicker(picker === "subject" ? null : "subject")} />
      </View>
      {picker === "grade" && (
        <GradePicker value={grade} language={language} onChange={chooseGrade} />
      )}
      {picker === "subject" && (
        <View style={styles.subjects}>
          {availableSubjects.map((id) => <Choice key={id} label={tr(language, subjects[id].label)} english={subjects[id].english}
            selected={subject === id} onPress={() => chooseSubject(id)} style={styles.subject} />)}
        </View>
      )}
      {chapters && (
        <>
          <Filter label={chapter && selectedChapter ? `${digits(chapter)}. ${tr(language, selectedChapter.label)}` : tr(language, ui.chooseQuizChapter)}
            english={selectedChapter?.english ?? "Choose chapter"} expanded={picker === "chapter"}
            onPress={() => setPicker(picker === "chapter" ? null : "chapter")} />
          {picker === "chapter" && (
            <View style={styles.subjects}>
              {Object.entries(chapters).map(([number, item]) => (
                <Choice key={number} label={`${digits(Number(number))}. ${tr(language, item.label)}`} english={item.english}
                  selected={chapter === Number(number)} onPress={() => chooseChapter(Number(number))} style={styles.subject} />
              ))}
            </View>
          )}
          {selectedChapter && !attempt && (
            <Button label={tr(language, ui.startChapterQuiz)} english="Start quiz" onPress={startAttempt} />
          )}
        </>
      )}
      {questions.length > 0 && (
        <>
          <View style={{ gap: 6 }}>
            <View style={[shared.row, { justifyContent: "space-between", gap: 8 }]}>
              {!chapterMode && <Ink size={12} tone="goldText" weight="700">{tr(language, practice.general ? ui.generalPractice : ui.sampleQuiz)}</Ink>}
              <Ink size={15} weight="700">
                {language === "dari" ? `سؤال ${digits(progress)} از ${digits(questions.length)}` : `پوښتنه ${digits(progress)} له ${digits(questions.length)} څخه`}
              </Ink>
            </View>
            <View accessibilityRole="progressbar" accessibilityValue={{ now: progress, min: 0, max: questions.length }}
              style={[styles.track, { backgroundColor: palette.line }]}>
              <View style={[styles.fill, { backgroundColor: palette.primary, width: `${(progress / questions.length) * 100}%` }]} />
            </View>
          </View>
          {complete ? (
            <>
              <Card style={styles.result}>
                <Icon name="quiz" size={34} />
                <Ink align="center" size={24} weight="800">{tr(language, ui.done)}</Ink>
                <Ink english align="center" size={35} tone="primary" weight="800">{score} / {questions.length}</Ink>
                <Ink english align="center" size={13} tone="muted">Correct answers</Ink>
              </Card>
              <Button label={tr(language, chapterMode ? ui.newChapterQuiz : ui.retry)} english={chapterMode ? "New quiz" : "Try again"}
                onPress={chapterMode ? startAttempt : resetProgress} />
            </>
          ) : (
            <>
              <Card style={styles.question}>
                <View style={[styles.badge, { backgroundColor: palette.sand }]}>
                  <Ink size={12} tone="goldText" weight="700">{tr(language, ui.multiple)}</Ink>
                </View>
                <Ink size={22} weight="800">{tr(language, question.prompt)}</Ink>
                <Ink english size={13} tone="muted">{question.english}</Ink>
                <View style={{ marginTop: 8, gap: 8 }}>
                  {question.options.map((option, optionIndex) => {
                    const selected = selection === optionIndex;
                    const right = checked && optionIndex === question.correct;
                    const wrong = checked && selected && !right;
                    return (
                      <Pressable key={optionIndex} accessibilityRole="radio" accessibilityState={{ checked: selected, disabled: checked }}
                        accessibilityLabel={tr(language, option)} disabled={checked} onPress={() => setSelection(optionIndex)}
                        style={({ pressed }) => [styles.option, {
                          backgroundColor: wrong ? palette.errorBg : selected || right || pressed ? palette.mint : palette.field,
                          borderColor: wrong ? palette.danger : selected || right ? palette.primary : palette.line,
                        }]}>
                        <Ink style={shared.equal} size={16} weight={selected || right ? "800" : "600"}>{tr(language, option)}</Ink>
                        <View style={[shared.center, styles.letter, { backgroundColor: selected || right ? palette.primary : palette.bg }]}>
                          {right ? <Icon name="check" size={17} color={palette.primaryText} /> :
                            <Ink english align="center" size={14} weight="700" tone={selected ? "primaryText" : "muted"}>{"ABCD"[optionIndex]}</Ink>}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </Card>
              {checked && (
                <Ink tone={selection === question.correct ? "primary" : "danger"} weight="700">
                  {selection === question.correct ? tr(language, ui.correct) : `${tr(language, ui.incorrect)} ${tr(language, question.options[question.correct])}`}
                </Ink>
              )}
              {checked && chapterQuestion && (
                <Card style={styles.explanation}>
                  <Ink>{tr(language, chapterQuestion.explanation)}</Ink>
                  {chapterQuestion.equation && <Ink english align="left" size={15} weight="700">{chapterQuestion.equation}</Ink>}
                  {physicsGrade && selectedChapter && <>
                    <Ink size={12} tone="primary" weight="700">{tr(language, ui.textbookSource)} · {tr(language, physicsBookLabels[physicsGrade])}</Ink>
                    <Ink size={12} tone="muted">{tr(language, selectedChapter.label)}</Ink>
                  </>}
                </Card>
              )}
              <Button label={tr(language, checked ? (index + 1 === questions.length ? ui.results : ui.next) : ui.check)}
                english={checked ? (index + 1 === questions.length ? "See results" : "Next question") : "Check answer"}
                disabled={selection === null} onPress={checked ? advance : checkAnswer} />
              {!checked && (
                <Pressable accessibilityRole="button" accessibilityLabel="Skip question" style={[shared.center, { minHeight: 44 }]} onPress={advance}>
                  <Ink align="center" tone="goldText" weight="700">{tr(language, ui.skip)}</Ink>
                </Pressable>
              )}
            </>
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  filter: { flex: 1, minWidth: 0, borderRadius: 14, paddingHorizontal: 11, paddingVertical: 9, borderWidth: 1, flexDirection: "row", alignItems: "center", gap: 6 },
  subjects: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  subject: { flexBasis: "46%", maxWidth: "49%" },
  track: { height: 7, borderRadius: 5, overflow: "hidden", alignItems: "flex-end" },
  fill: { height: "100%", borderRadius: 5 },
  question: { gap: 4 },
  explanation: { gap: 6 },
  badge: { alignSelf: "flex-start", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4, marginBottom: 5 },
  option: { flexDirection: "row", alignItems: "center", minHeight: 48, gap: 9, borderWidth: 1, borderRadius: 12, paddingVertical: 6, paddingHorizontal: 9 },
  letter: { width: 29, height: 29, borderRadius: 15 },
  result: { alignItems: "center", gap: 6, paddingVertical: 30 },
});
