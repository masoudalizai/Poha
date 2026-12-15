export type Language = "dari" | "pashto";
export const grades = [7, 8, 9, 10, 11, 12] as const;
export type Grade = typeof grades[number];
export type Appearance = "light" | "dark" | "system";
export type Local = readonly [dari: string, pashto: string];

export const tr = (language: Language, text: Local) => text[language === "dari" ? 0 : 1];
export const digits = (value: number) => String(value).replace(/[0-9]/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)]);
export function isGrade(value: unknown): value is Grade {
  return grades.some((grade) => grade === value);
}

export function displayGrade(grade: Grade, language: Language) {
  return language === "dari" ? `صنف ${digits(grade)}` : `${digits(grade)}م ټولګی`;
}

export const ui = {
  brand: ["پوهه", "پوهه"],
  welcome: ["خوش آمدید", "ښه راغلاست"],
  language: ["زبان", "ژبه"],
  chooseLanguage: ["زبان برنامه را انتخاب کنید", "د اپ ژبه وټاکئ"],
  grade: ["صنف", "ټولګی"],
  chooseGrade: ["صنف خود را انتخاب کنید", "خپل ټولګی وټاکئ"],
  start: ["شروع یادگیری", "زده کړه پیل کړئ"],
  offline: ["یادگیری آفلاین", "له انټرنېټ پرته زده کړه"],
  chat: ["معلم هوشمند", "ځیرک ښوونکی"],
  quiz: ["آزمون", "ازموینه"],
  settings: ["تنظیمات", "امستنې"],
  saved: ["گفتگوهای ذخیره‌شده", "خوندي شوې خبرې"],
  newChat: ["گفتگوی جدید", "نوې خبرې"],
  emptySaved: ["گفتگوهای شما اینجا ذخیره می‌شوند.", "ستاسې خبرې دلته خوندي کېږي."],
  ask: ["سؤال خود را بنویسید…", "خپله پوښتنه ولیکئ…"],
  send: ["ارسال", "لېږل"],
  close: ["بستن", "تړل"],
  chatIntro: ["سؤال درسی دارید؟", "درسي پوښتنه لرئ؟"],
  chatHint: ["از کتاب‌های درسی صنف انتخاب‌شده بپرسید.", "د ټاکلي ټولګي د درسي کتابونو پوښتنه وکړئ."],
  stop: ["توقف", "ودرول"],
  stopping: ["در حال توقف…", "ځواب درول کېږي…"],
  stopped: ["پاسخ‌دهی متوقف شد.", "ځواب ورکول ودرول شول."],
  search: ["در جستجوی بخش‌های کتاب…", "د کتاب اړوندې برخې لټول کېږي…"],
  load: ["در حال آماده‌سازی مدل پاسخ‌دهی…", "د ځواب ماډل چمتو کېږي…"],
  write: ["در حال نوشتن پاسخ…", "ځواب لیکل کېږي…"],
  tutorAnswer: ["پاسخ معلم هوشمند", "د ځیرک ښوونکي ځواب"],
  sourceOnly: ["متن کتاب درسی", "د درسي کتاب متن"],
  showTextbookExcerpt: ["نمایش منابع کتاب درسی", "د درسي کتاب سرچینې وښایئ"],
  hideTextbookExcerpt: ["بستن منابع کتاب درسی", "د درسي کتاب سرچینې پټې کړئ"],
  textbookSource: ["منبع", "سرچینه"],
  sourceLines: ["خط‌های متن منبع", "د سرچینې کرښې"],
  tutorErrors: {
    offline: ["معلم در دسترس نیست. تنظیمات را بررسی کنید.", "ښوونکی شته نه دی. امستنې وګورئ."],
    denied: ["دسترسی به معلم هوشمند رد شد. نشانی و کلید اتصال را بررسی کنید.", "ځیرک ښوونکي ته لاسرسی رد شو. پته او د اړیکې کیلي وګورئ."],
    busy: ["معلم هوشمند مشغول پاسخ دادن است. کمی صبر کنید و دوباره بپرسید.", "ځیرک ښوونکی په ځواب ویلو بوخت دی. لږ انتظار وکړئ او بیا پوښتنه وکړئ."],
    stopFailed: ["توقف پاسخ تأیید نشد. اتصال به سرویس معلم را بررسی کنید.", "د ځواب درول تایید نشول. د ښوونکي له خدمت سره اړیکه وګورئ."],
    failed: ["معلم هوشمند نتوانست پاسخ را آماده کند. پرسش را کوتاه‌تر کنید یا دوباره تلاش کنید.", "ځیرک ښوونکي ځواب چمتو نه کړ. پوښتنه لنډه کړئ یا بیا هڅه وکړئ."],
  },
  localTutor: ["معلم هوشمند", "ځیرک ښوونکی"],
  localTutorHelp: ["جستجوی کتاب و پاسخ به پرسش‌ها", "د کتاب لټون او پوښتنو ته ځوابونه"],
  checkConnection: ["بررسی معلم", "ښوونکی وازمویئ"],
  checkingConnection: ["در حال بررسی…", "کتل کېږي…"],
  connected: ["آماده", "چمتو"],
  disconnected: ["در دسترس نیست", "شته نه دی"],
  quizHelp: ["آنچه آموخته‌اید تمرین کنید", "څه مو چې زده کړي، تمرین کړئ"],
  multiple: ["چند گزینه‌ای", "څو ځوابه"],
  check: ["بررسی پاسخ", "ځواب وګورئ"],
  next: ["سؤال بعدی", "بله پوښتنه"],
  results: ["دیدن نتیجه", "پایله وګورئ"],
  skip: ["رد کردن سؤال", "پوښتنه پرېږدئ"],
  correct: ["پاسخ درست است.", "ځواب سم دی."],
  incorrect: ["پاسخ درست:", "سم ځواب:"],
  done: ["آزمون تمام شد", "ازموینه پای ته ورسېده"],
  retry: ["دوباره تمرین کنید", "بیا تمرین وکړئ"],
  chooseQuizChapter: ["فصل را انتخاب کنید", "څپرکی وټاکئ"],
  startChapterQuiz: ["شروع آزمون", "ازموینه پیل کړئ"],
  newChapterQuiz: ["آزمون جدید", "نوې ازموینه"],
  sampleQuiz: ["آزمون نمونه", "بېلګه ازموینه"],
  generalPractice: ["تمرین عمومی", "عمومي تمرین"],
  learning: ["تنظیمات آموزشی", "د زده کړې امستنې"],
  appearance: ["ظاهر برنامه", "د اپ بڼه"],
  light: ["روشن", "روښانه"],
  dark: ["تاریک", "تیاره"],
  system: ["سیستم", "سیسټم"],
  onDevice: ["ذخیره در همین دستگاه", "په همدې وسیله کې خوندي کېږي"],
  books: ["کتاب‌های درسی", "درسي کتابونه"],
  clear: ["پاک کردن گفتگوها", "خبرې ړنګې کړئ"],
  clearConfirm: ["همه گفتگوهای ذخیره‌شده پاک شوند؟", "ټولې خوندي شوې خبرې ړنګې شي؟"],
  cancel: ["لغو", "لغوه"],
  version: ["نسخه ۱.۰.۰", "نسخه ۱.۰.۰"],
  storageError: ["ذخیره در این دستگاه ممکن نشد.", "په دې وسیله کې خوندي نه شول."],
} as const;

export const subjects = {
  physics: { label: ["فزیک", "فزیک"], english: "Physics" },
  math: { label: ["ریاضی", "ریاضي"], english: "Math" },
  chemistry: { label: ["کیمیا", "کیمیا"], english: "Chemistry" },
  biology: { label: ["بیولوژی", "بیولوژي"], english: "Biology" },
  computer: { label: ["کمپیوتر", "کمپیوټر"], english: "Computer Studies" },
  dari: { label: ["دری", "دري"], english: "Dari" },
  pashto: { label: ["پشتو", "پښتو"], english: "Pashto" },
  english: { label: ["انگلیسی", "انګلیسي"], english: "English" },
  geography: { label: ["جغرافیه", "جغرافیه"], english: "Geography" },
  geology: { label: ["جیولوژی", "جیولوژي"], english: "Geology" },
  history: { label: ["تاریخ", "تاریخ"], english: "History" },
  islamicStudies: { label: ["تعلیمات اسلامی", "اسلامي زده کړې"], english: "Islamic Studies" },
  tafsir: { label: ["تفسیر", "تفسیر"], english: "Tafsir" },
} as const;
export type Subject = keyof typeof subjects;

const subjectIds = Object.keys(subjects) as Subject[];
const upperGrades: readonly Grade[] = [10, 11, 12];
const limitedSubjects: Partial<Record<Subject, readonly Grade[]>> = {
  computer: upperGrades,
  geology: [10],
  tafsir: upperGrades,
};

export function subjectsForGrade(grade: Grade) {
  return subjectIds.filter((id) => (limitedSubjects[id] ?? grades).includes(grade));
}

export const examples: readonly Local[] = [
  ["قانون دوم نیوتن چیست؟", "د نیوټن دویم قانون څه دی؟"],
  ["معادلۀ درجه دوم چیست؟", "د دویمې درجې معادله څه ده؟"],
  ["اتم از چه ساخته شده است؟", "اتوم له څه جوړ شوی دی؟"],
];

export type Question = {
  prompt: Local;
  english: string;
  options: readonly [Local, Local, Local, Local];
  correct: number;
};

export const option = (same: string): Local => [same, same];

export const questionBank: Partial<Record<Grade, Partial<Record<Subject, readonly Question[]>>>> = {
  11: {
    physics: [
      { prompt: ["واحد نیرو چیست؟", "د ځواک واحد څه دی؟"], english: "What is the SI unit of force?", options: [["نیوتن (N)", "نیوټن (N)"], option("ژول (J)"), option("وات (W)"), option("پاسکال (Pa)")], correct: 0 },
      { prompt: ["اگر کتله ۲ کیلوگرام و شتاب ۳ متر بر مجذور ثانیه باشد، قوۀ خالص چقدر است؟", "که کتله ۲ کیلوګرامه او تعجیل ۳ متره پر ثانیه مربع وي، خالص ځواک څو نیوټنه دی؟"], english: "Find the net force when m = 2 kg and a = 3 m/s².", options: [option("2 N"), option("3 N"), option("5 N"), option("6 N")], correct: 3 },
      { prompt: ["واحد انرژی چیست؟", "د انرژۍ واحد څه دی؟"], english: "What is the SI unit of energy?", options: [option("N"), option("J"), option("W"), option("Pa")], correct: 1 },
    ],
    math: [
      { prompt: ["در معادلۀ ۲x + ۳ = ۹، مقدار x چیست؟", "په ۲x + ۳ = ۹ معادله کې د x ارزښت څو دی؟"], english: "Solve 2x + 3 = 9.", options: [option("2"), option("3"), option("4"), option("6")], correct: 1 },
      { prompt: ["ریشه‌های معادلۀ x² = ۱۶ کدام‌اند؟", "د x² = ۱۶ معادلې ریښې کومې دي؟"], english: "What are the roots of x² = 16?", options: [option("±2"), option("±8"), option("±4"), option("±16")], correct: 2 },
    ],
    chemistry: [
      { prompt: ["پروتون چه بار برقی دارد؟", "پروټون څه ډول برېښنايي چارج لري؟"], english: "What charge does a proton have?", options: [["مثبت", "مثبت"], ["منفی", "منفي"], ["خنثی", "خنثی"], ["متغیر", "بدلېدونکی"]], correct: 0 },
      { prompt: ["فرمول کیمیایی آب چیست؟", "د اوبو کیمیاوي فورمول څه دی؟"], english: "What is the chemical formula for water?", options: [option("CO₂"), option("O₂"), option("NaCl"), option("H₂O")], correct: 3 },
    ],
  },
  12: {
    physics: [
      { prompt: ["واحد جریان برقی چیست؟", "د برېښنايي جریان واحد څه دی؟"], english: "What is the SI unit of electric current?", options: [option("V"), option("Ω"), option("A"), option("W")], correct: 2 },
      { prompt: ["جریان در مقاومت ۳ اهم با ولتاژ ۱۲ ولت چقدر است؟", "په ۳ اهمه مقاومت کې د ۱۲ ولټه ولتاژ جریان څو دی؟"], english: "Find the current when V = 12 V and R = 3 Ω.", options: [option("3 A"), option("4 A"), option("9 A"), option("36 A")], correct: 1 },
    ],
    math: [
      { prompt: ["مشتق x² چیست؟", "د x² مشتق څه دی؟"], english: "What is the derivative of x²?", options: [option("x"), option("x³"), option("2"), option("2x")], correct: 3 },
      { prompt: ["مشتق یک مقدار ثابت چیست؟", "د ثابت عدد مشتق څه دی؟"], english: "What is the derivative of a constant?", options: [option("0"), option("1"), option("x"), option("−1")], correct: 0 },
    ],
    chemistry: [
      { prompt: ["در واکنش اکسیدیشن، یک ذره چه چیزی از دست می‌دهد؟", "په اکسیدېشن کې یوه ذره څه له لاسه ورکوي؟"], english: "What does a particle lose during oxidation?", options: [["الکترون", "الکترون"], ["نوترون", "نیوټرون"], ["پروتون", "پروټون"], ["هسته", "هسته"]], correct: 0 },
      { prompt: ["pH کمتر از ۷ نشانۀ چیست؟", "له ۷ څخه کم pH څه ښيي؟"], english: "What does a pH below 7 indicate?", options: [["خنثی", "خنثی"], ["تیزابی", "تیزابي"], ["قلوی", "القلي"], ["هیچ‌کدام", "هېڅ یو"]], correct: 1 },
    ],
  },
};
