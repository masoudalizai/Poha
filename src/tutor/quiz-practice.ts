import { option, questionBank, type Grade, type Question, type Subject } from "./content";

// Starter practice is shared across grades until textbook-specific quizzes are added.
const practice: Record<Subject, readonly Question[]> = {
  physics: [
    {
      prompt: ["واحد طول در سیستم بین‌المللی چیست؟", "په نړیوال سیستم کې د اوږدوالي واحد څه دی؟"],
      english: "What is the SI unit of length?",
      options: [option("kg"), option("m"), option("s"), option("N")], correct: 1,
    },
    {
      prompt: ["اگر جسمی ۱۲ متر را در ۳ ثانیه طی کند، سرعت متوسط آن چند است؟", "که یو جسم ۱۲ متره په ۳ ثانیو کې ووهي، منځنی سرعت یې څو دی؟"],
      english: "What is the average speed over 12 metres in 3 seconds?",
      options: [option("3 m/s"), option("9 m/s"), option("36 m/s"), option("4 m/s")], correct: 3,
    },
  ],
  math: [
    {
      prompt: ["نصف ۱۸ چند است؟", "د ۱۸ نیمایي څو ده؟"],
      english: "What is half of 18?",
      options: [option("6"), option("8"), option("9"), option("12")], correct: 2,
    },
    {
      prompt: ["در معادلۀ x + ۵ = ۱۲، مقدار x چند است؟", "په x + ۵ = ۱۲ معادله کې د x ارزښت څو دی؟"],
      english: "Solve x + 5 = 12.",
      options: [option("7"), option("5"), option("12"), option("17")], correct: 0,
    },
  ],
  chemistry: [
    {
      prompt: ["فرمول کیمیایی آب چیست؟", "د اوبو کیمیاوي فورمول څه دی؟"],
      english: "What is the chemical formula for water?",
      options: [option("O₂"), option("NaCl"), option("CO₂"), option("H₂O")], correct: 3,
    },
    {
      prompt: ["کدام یک عنصر است؟", "کوم یو عنصر دی؟"],
      english: "Which is an element?",
      options: [["آب", "اوبه"], ["اکسیجن", "اکسیجن"], ["نمک طعام", "مالګه"], ["کاربن دای‌اکساید", "کاربن ډای اکساید"]], correct: 1,
    },
  ],
  biology: [
    {
      prompt: ["واحد بنیادی ساختمان موجودات زنده چیست؟", "د ژوندیو موجوداتو د جوړښت بنسټیز واحد څه دی؟"],
      english: "What is the basic structural unit of living things?",
      options: [["عضو", "غړی"], ["نسج", "نسج"], ["حجره", "حجره"], ["دستگاه", "سیسټم"]], correct: 2,
    },
    {
      prompt: ["گیاه برای فتوسنتز از کدام منبع انرژی استفاده می‌کند؟", "بوټی د فوتوسنتز لپاره له کومې انرژۍ کار اخلي؟"],
      english: "What energy source does a plant use for photosynthesis?",
      options: [["نور", "رڼا"], ["صدا", "غږ"], ["باد", "باد"], ["حرکت خاک", "د خاورې خوځښت"]], correct: 0,
    },
  ],
  computer: [
    {
      prompt: ["کدام وسیله برای وارد کردن متن به کمپیوتر استفاده می‌شود؟", "کمپیوټر ته د متن د داخلولو لپاره کومه وسیله کارېږي؟"],
      english: "Which device is used to type text into a computer?",
      options: [["چاپگر", "چاپګر"], ["صفحه کلید", "کیبورډ"], ["نمایشگر", "سکرین"], ["بلندگو", "لوډسپیکر"]], correct: 1,
    },
    {
      prompt: ["وظیفۀ اصلی چاپگر چیست؟", "د چاپګر اصلي دنده څه ده؟"],
      english: "What is the main purpose of a printer?",
      options: [["پخش صدا", "د غږ خپرول"], ["حساب کردن", "حساب کول"], ["نمایش تصویر", "د انځور ښودل"], ["چاپ روی کاغذ", "پر کاغذ چاپول"]], correct: 3,
    },
  ],
  dari: [
    {
      prompt: ["جمع «کتاب» در دری کدام است؟", "په دري کې د «کتاب» جمع کومه ده؟"],
      english: "Which is the Dari plural of «کتاب»?",
      options: [option("کتاب‌ها"), option("کتابچه"), option("کتابم"), option("کتابی")], correct: 0,
    },
    {
      prompt: ["در جملۀ «احمد کتاب می‌خواند» کدام واژه فعل است؟", "په دري جمله «احمد کتاب می‌خواند» کې کومه کلمه فعل ده؟"],
      english: "Which part of «احمد کتاب می‌خواند» is the verb?",
      options: [option("احمد"), option("کتاب"), option("می‌خواند"), option("احمد کتاب")], correct: 2,
    },
  ],
  pashto: [
    {
      prompt: ["جمع «کتاب» در پشتو کدام است؟", "په پښتو کې د «کتاب» جمع کومه ده؟"],
      english: "Which is the Pashto plural of «کتاب»?",
      options: [option("کتابچه"), option("کتاب"), option("کتابونه"), option("کتابچه‌ګۍ")], correct: 2,
    },
    {
      prompt: ["در جملۀ «احمد کتاب لولي» کدام واژه فعل است؟", "په «احمد کتاب لولي» جمله کې کومه کلمه فعل ده؟"],
      english: "Which word in «احمد کتاب لولي» is the verb?",
      options: [option("احمد"), option("لولي"), option("کتاب"), option("احمد کتاب")], correct: 1,
    },
  ],
  english: [
    {
      prompt: ["جملۀ انگلیسی را کامل کنید.", "انګلیسي جمله بشپړه کړئ."],
      english: "She ___ a student.",
      options: [option("am"), option("are"), option("be"), option("is")], correct: 3,
    },
    {
      prompt: ["جمع درست کلمۀ book را پیدا کنید.", "د book کلمې سمه جمع وټاکئ."],
      english: "What is the plural of “book”?",
      options: [option("books"), option("bookes"), option("book"), option("bookies")], correct: 0,
    },
  ],
  geography: [
    {
      prompt: ["کدام جزء نقشه جهت شمال را نشان می‌دهد؟", "د نقشې کومه برخه د شمال لوری ښيي؟"],
      english: "Which map feature shows the direction of north?",
      options: [["عنوان", "سرلیک"], ["مقیاس", "مقیاس"], ["فلش شمال", "د شمال غشی"], ["حاشیه", "څنډه"]], correct: 2,
    },
    {
      prompt: ["خط استوا زمین را به کدام دو نیم‌کره تقسیم می‌کند؟", "استوا کرښه ځمکه پر کومو دوو نیمو کرو وېشي؟"],
      english: "Which hemispheres does the Equator divide Earth into?",
      options: [["شرقی و غربی", "ختیځ او لوېدیځ"], ["شمالی و جنوبی", "شمالي او جنوبي"], ["خشکی و آب", "وچه او اوبه"], ["گرم و سرد", "تود او سوړ"]], correct: 1,
    },
  ],
  geology: [
    {
      prompt: ["از سرد شدن مواد مذاب چه نوع سنگ به وجود می‌آید؟", "د ویلې شویو موادو له سړېدو کوم ډول ډبره جوړېږي؟"],
      english: "What rock type forms when molten rock cools?",
      options: [["رسوبی", "رسوبي"], ["دگرگونی", "بدلې شوې"], ["هیچ نوع", "هېڅ ډول"], ["آذرین", "اورینې"]], correct: 3,
    },
    {
      prompt: ["بقایای محفوظ‌شدۀ موجودات زنده قدیمی چه نام دارد؟", "د پخوانیو ژوندیو موجوداتو ساتل شوو پاتې شونو ته څه وايي؟"],
      english: "What are preserved remains of ancient organisms called?",
      options: [["فوسیل", "فوسیل"], ["لاوا", "لاوا"], ["ماگما", "مګما"], ["نمک", "مالګه"]], correct: 0,
    },
  ],
  history: [
    {
      prompt: ["تنظیم رویدادها بر اساس چه چیزی ترتیب زمانی را می‌سازد؟", "پېښې د څه شي له مخې په زماني ترتیب برابرېږي؟"],
      english: "What determines the chronological order of events?",
      options: [["محل رویداد", "د پېښې ځای"], ["زمان وقوع", "د پېښې وخت"], ["نام اشخاص", "د کسانو نومونه"], ["تعداد اشخاص", "د کسانو شمېر"]], correct: 1,
    },
    {
      prompt: ["کدام یک برای مطالعۀ تاریخ منبع به شمار می‌رود؟", "له لاندې څخه کوم یو د تاریخ د مطالعې سرچینه ده؟"],
      english: "Which is a source for studying history?",
      options: [["پیش‌بینی هوا", "د هوا وړاندوینه"], ["جدول ضرب", "د ضرب جدول"], ["نامۀ تاریخی", "تاریخي لیک"], ["فرمول هندسی", "هندسي فورمول"]], correct: 2,
    },
  ],
  islamicStudies: [
    {
      prompt: ["در یک شبانه‌روز چند وقت نماز فرض است؟", "په یوه شپه او ورځ کې څو وخته لمونځ فرض دی؟"],
      english: "How many obligatory daily prayers are there in Islam?",
      options: [option("5"), option("3"), option("4"), option("6")], correct: 0,
    },
    {
      prompt: ["ماه روزۀ مسلمانان کدام است؟", "مسلمانان په کومه میاشت کې روژه نیسي؟"],
      english: "In which month do Muslims observe the annual fast?",
      options: [["شوال", "شوال"], ["محرم", "محرم"], ["رجب", "رجب"], ["رمضان", "رمضان"]], correct: 3,
    },
  ],
  tafsir: [
    {
      prompt: ["هدف اصلی تفسیر قرآن چیست؟", "د قرآن د تفسیر اصلي موخه څه ده؟"],
      english: "What is the main purpose of Quranic tafsir?",
      options: [["شمارش صفحات", "د پاڼو شمېرل"], ["توضیح معنای آیات", "د آیتونو د مانا تشریح"], ["تمرین خوش‌نویسی", "د ښکلي لیک تمرین"], ["مرتب کردن واژه‌ها به ترتیب الفبا", "د الفبا له مخې د کلمو برابرول"]], correct: 1,
    },
    {
      prompt: ["هر بخش نام‌دار قرآن که از چند آیه تشکیل شده باشد چه نام دارد؟", "د قرآن هرې نوم لرونکې برخې ته چې له څو آیتونو جوړه وي، څه وايي؟"],
      english: "What is a named chapter of the Quran called?",
      options: [["حرف", "توری"], ["واژه", "کلمه"], ["سوره", "سورت"], ["صفحه", "پاڼه"]], correct: 2,
    },
  ],
};

export function quizFor(grade: Grade, subject: Subject) {
  const gradeQuestions = questionBank[grade]?.[subject];
  return gradeQuestions
    ? { questions: gradeQuestions, general: false }
    : { questions: practice[subject], general: true };
}
