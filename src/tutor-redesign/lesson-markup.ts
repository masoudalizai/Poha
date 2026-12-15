import { decodeReaderEntities, escapeReaderHtml as escape } from "./reader-entities";
import { restoreTafseerGlossary, tafseerVerses } from "./tafseer-text";

const { Marked } = require("./reader-vendor/marked.umd.js");
const katex = require("./reader-vendor/katex.min.js");

type Token = { type: string; raw: string; text?: string; tokens?: Token[]; depth?: number; loose?: boolean };
type Parser = { parseInline(tokens: Token[]): string; parse(tokens: Token[], top?: boolean): string };
type Renderer = { parser: Parser };
type SaveInsert = (html: string, block?: boolean, inlineTex?: string) => string;

const arabic = /[\u0600-\u06ff]/;
const citation = /\[[\p{Script=Arabic}\s]+[:：]\s*[\d۰-۹٠-٩]+(?:\s*[-–—،,]\s*[\d۰-۹٠-٩]+)*\s*\]/u;
const translation = /^(?:ترجم[ۀه](?:[ٔ‌ ]*(?:آیات|آیت|حدیث|درس))?|معناى آيات|ژباړه|Translation)$/iu;
const translationText = /^(?:\*\*)?(ترجم[ۀه]|ژباړه)(?:\*\*)?\s*[:：](?:\*\*)?\s*(.+)$/i;
const exercises = /^(?:(?:س[ؤو]ال|پرسش)(?:[‌ ]?ها(?:[یى] (?:درس|فصل|بخش|یونت))?)?|تمرین(?:‌?ها)?|فعال[یي]ت(?:‌?ها|ونه)?|تمرینات(?: فصل)?|ارزیابی|خودآزمایی|کار[‌ ]?خان[ۀه](?:[‌ ]?گی)?|کورن[ۍی] دنده|پوښتنې|املا و نگارش|Discussion|Exercises?|Review(?: Questions)?|Questions?|Activity|Activities|Homework)$/iu;
const statement = /^(?:تعریف|تعر[یي]ف|مثال(?:\s*(?:[\d۰-۹٠-٩]+|اول|دوم|سوم))?|نمون[ۀه](?:[‌ ]* کتاب)?|یادداشت|نکته(?:[ٔ‌ ]*مهم)?|نتیجه|Example(?:\s+\d+)?|Definition|Note|بېلګه|پایله)(?=\s*[:：؛.]|$)/iu;
const quoteLabel = /^(?:آیات درس|آی[ۀهةت] (?:قرآن کریم|مبارکه|شریفه|درس)|حدیث(?: شریف| نبوی)?|قال الله تعال[ىی]|بِسْمِ ٱللَّهِ)/u;
const eraDate = /[\d۰-۹٠-٩]{3,4}\s*(?:هـ\s*\.?\s*[قش]?\.?|هجری(?:\s+(?:شمسی|قمری))?|میلادی|م\.(?!\p{L}))/gu;
const verseDivider = /(?:[ \t]+[—–][ \t]+|　+| {3,})/;
const marker = /\uE000(\d+)\uE001/;

const formulas = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([^\n]+?)\\\)|(?<!\\)\$([^$\n]+?)\$/g;
const texCommand = /\\(?:begin|frac|overline|rightleftharpoons|rightarrow|sqrt|text|vec|longrightarrow|cdot|times|Delta|mathrm|prime)\b/;
const arabicText = /^\\text\{([\p{Script=Arabic}\p{M}\s\p{P}\p{N}﴿﴾]+)\}$/u;
const hasArabicVowels = (text: string) => (text.match(/[\u064b-\u065f\u0670]/g) ?? []).length >= 7;

function formatFormula(source: string, display: boolean) {
  const tex = source.replace(/\n[ \t]*>[ \t]?/g, "\n").trim();
  const words = arabicText.exec(tex);
  if (words) return `<span class="arabic" lang="ar" dir="rtl">${escape(words[1])}</span>`;
  const commandSpacing = tex.replace(/\\(qquad|quad|cdot|times|rightarrow|longrightarrow|rightleftharpoons)(?=[a-zA-Z])/g, "\\$1 ");
  const normalized = decodeReaderEntities(commandSpacing)
    .replace(/\\CH\{([^{}]+)\}/g, "$1")
    .replace(/(\\overline\{[A-Za-z]+)\}(\\prime|')/g, "$1$2}");
  try {
    return katex.renderToString(normalized, {
      displayMode: display, throwOnError: true, trust: false, strict: "ignore", maxExpand: 200,
    });
  } catch {
    return katex.renderToString(normalized, {
      displayMode: display, throwOnError: false, trust: false, strict: "ignore", maxExpand: 200,
    });
  }
}

function renderChatEquation(tex: string) {
  const steps: string[] = [];
  let depth = 0;
  let start = 0;
  for (const token of tex.matchAll(/\\(?:[a-zA-Z]+|.)|[{}]/g)) {
    if (token[0] === "{") depth++;
    else if (token[0] === "}") depth--;
    else if (depth === 0 && /^\\(?:Rightarrow|Longrightarrow|implies)$/.test(token[0])) {
      steps.push(tex.slice(start, token.index).trim());
      start = token.index;
    }
  }
  if (steps.length) steps.push(tex.slice(start).trim());
  const rendered = steps.every(Boolean) ? steps.map((step) => formatFormula(step, false)) : [];
  const parts = rendered.length && !rendered.some((step) => step.includes('class="katex-error"'))
    ? rendered : [formatFormula(tex, false)];
  return '<div class="chat-equation" dir="ltr">' +
    parts.map((html) => '<span class="chat-equation-step">' + html + '</span>').join("") + "</div>";
}

function prepareTables(body: string) {
  return body.replace(/(?:^\|[^\n]+\|[ \t]*(?:\n|$))+/gm, (source) => {
    const rows = source.trimEnd().split("\n").map((line) => line.trim().slice(1, -1).split(/(?<!\\)\|/).map((cell) => cell.trim()));
    const bulletRows = rows.every((row) => row.length === 2 && row[0] === "-");
    if (bulletRows) return "\n" + rows.map((row) => "- " + row[1]).join("\n") + "\n";
    const largest = Math.max(...rows.map((row) => row.length));
    if (largest < 2) return source;
    const isDivider = (row: string[] | undefined) => row?.every((cell) => /^:?-+:?$/.test(cell));
    if (isDivider(rows[1]) && rows.every((row) => row.length === largest)) return source;

    const divider = isDivider(rows[1]) ? rows.splice(1, 1)[0] : [];
    if (!divider.length && rows.length > 1) rows.unshift([]);
    const padded = rows.map((row) => Array.from({ length: largest }, (_, i) => row[i] ?? ""));
    padded.splice(1, 0, Array.from({ length: largest }, (_, i) => divider[i] ?? "---"));
    const markdown = padded.map((row) => "| " + row.join(" | ") + " |").join("\n");
    return "\n" + markdown + "\n\n";
  });
}

function prepare(source: string, subject: string, lessonId: string, save: SaveInsert) {
  const religious = subject === "Tafseer" || subject.startsWith("Islamic Study");
  let body = source.replace(/\r\n?/g, "\n")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<span\b[^>]*\blang\s*=\s*["']?ar["']?[^>]*>([^<>]*)<\/span>/gi,
      (_, arabic: string) => save(`<span class="arabic" lang="ar" dir="rtl">${escape(decodeReaderEntities(arabic))}</span>`))
    .replace(/<\/?(?:span|div|p|small|center)\b[^>]*>/gi, "")
    .replace(/<br\s*\/?>/gi, "  \n");
  // The preceding derivation gives the common denominator a²b² and simplifies x²b² to x²/a².
  if (lessonId === "g11-math:7287") {
    body = body.replace(String.raw`\frac{x^{2}b^{2}}{^{2}b^{2}}`, String.raw`\frac{x^{2}b^{2}}{a^{2}b^{2}}`)
      .replace(String.raw`\frac{a_{x^{2}}}{a^{2}}`, String.raw`\frac{x^{2}}{a^{2}}`);
  }
  if (subject === "Tafseer") {
    body = restoreTafseerGlossary(body, lessonId).replace(
      /(^[ \t]*>[ \t]*\*\*آیات درس\*\*[ \t]*\n)([ \t]*>[ \t]*\*\*(\[[^\]\n]+\])\*\*[ \t]*$)/gm,
      (original, heading: string, refLine: string, ref: string) => {
        const verses = tafseerVerses[ref];
        if (!verses) return original;
        const ayah = save(`<span class="ayah" dir="rtl" lang="ar">${verses.map(escape).join(" ۞ ")}</span>`);
        return heading + ">\n> " + ayah + "\n>\n" + refLine;
      },
    );
  }
  body = body.replace(formulas, (_, block: string, bracket: string, inline: string, dollar: string) => {
    const tex = block ?? bracket ?? inline ?? dollar;
    const display = (block !== undefined || bracket !== undefined) && !arabicText.test(tex.trim());
    const wide = tex.length > 76 || /\\begin\{(?:matrix|cases|array|aligned)\}/.test(tex);
    return save(display
      ? `<div class="equation" dir="ltr">${formatFormula(tex, true)}</div>`
      : `<bdi class="formula${wide ? " wide-formula" : ""}" dir="ltr">${formatFormula(tex, false)}</bdi>`,
      display, !display && !arabicText.test(tex.trim()) ? tex : undefined);
  });
  body = body.replace(/^[ \t]*>[ \t]*\*\*فورمول\*\*[ \t]*\n(?=(?:[ \t]*>[ \t]*\n)*[ \t]*>[ \t]*\uE000)/gm, "");
  body = prepareTables(body);
  let inExercise = false;
  body = body.split("\n").map((line) => {
    const quote = line.match(/^\s*>\s?(.*)$/);
    const quoteTranslation = religious && quote?.[1].match(translationText);
    if (quoteTranslation) return ">\n> #### " + quoteTranslation[1] + "\n>\n> " + quoteTranslation[2];
    if (quote && texCommand.test(quote[1]) && !arabic.test(quote[1]) && !quote[1].startsWith("**")) {
      return "> " + save(`<div class="equation" dir="ltr">${formatFormula(quote[1], true)}</div>`, true);
    }
    if (quote) return line;
    const label = line.trim().replace(/^#{1,6}\s+|^\*\*|\*\*$/g, "").replace(/[:：]\s*$/, "");
    if (exercises.test(label)) {
      inExercise = true;
      return "#### " + label;
    }
    if (/^\s*#{1,6}\s/.test(line)) inExercise = false;
    if (translation.test(label)) return "#### " + label;
    if (inExercise && /^[ \t]*[۰-۹٠-٩\d]{1,2}[ \t]+[\p{Script=Arabic}]/u.test(line)) {
      return line.replace(/^[ \t]*([۰-۹٠-٩\d]{1,2})[ \t]+/, "- **$1.** ");
    }
    if (religious) {
      const ref = citation.exec(label)?.[0];
      const translationLine = line.trimStart().match(translationText);
      if (translationLine) return "\n#### " + translationLine[1] + "\n\n" + translationLine[2];
      if (ref && label.startsWith(ref)) {
        const rest = label.slice(ref.length).trim();
        const verses = subject === "Tafseer" ? tafseerVerses[ref] : undefined;
        if (verses) {
          const detail = `<details class="verse-reference"><summary>${escape(ref)}</summary><p class="ayah" dir="rtl" lang="ar">${verses.map(escape).join(" ۞ ")}</p></details>`;
          return "\n" + save(detail, true) + "\n\n" + rest;
        }
        if (!rest) return "\n> " + ref + "\n";
      }
    }
    if (/^\s*#{1,6}\s*$/.test(line)) return "";
    if (/^\s*_{8,}\s*$/.test(line)) return "\n" + save('<div class="answer-line"></div>', true) + "\n";
    if (/^\s*\*{2,3}\s+[^*]/.test(line) && !line.trimEnd().endsWith("*")) return line.replace(/^\s*\*{2,3}\s+/, "- ");
    return line;
  }).join("\n");

  // OCR often puts all four answer choices on one line.
  body = body.replace(/([؛;])[^\S\n]+(?=(?:الف|ب|ج|د)\s*[.):：-])/gu, "$1  \n");
  // Leave section numbers visible, including the Persian and Arabic numerals in the source.
  body = body.replace(/^([ \t]*)([۰-۹٠-٩]+)([.)–-])[ \t]*(?=\S)/gm, "$1- **$2$3** ");
  body = body.replace(/(^[ \t]*- \*\*[۰-۹٠-٩\d]{1,2}[.)–-]\*\* [^\n]*[^\n.!؟?؛:])\n[ \t]*\n(?=[\p{Script=Arabic}]+(?:[ \t]+[\p{Script=Arabic}]+){0,4}\.(?:\n|$))/gmu, "$1 ");
  if (subject !== "Dari" && subject !== "Pashto") {
    return body.replace(/([\p{Script=Arabic}][ \t]+(?:را|از|در|به|برای|میان|روی|تا))\n[ \t]*\n(?=[\p{Script=Arabic}])/gu, "$1 ");
  }

  const groups = body.replace(/[\u202a-\u202c]/g, "").split(/\n[ \t]*\n/);
  const asPoetry = (stanzas: string[][]) => save(`<div class="poetry">${stanzas.map((lines) =>
    `<div class="couplet">${lines.map((line) => `<div>${escape(decodeReaderEntities(line.trim()))}</div>`).join("")}</div>`).join("")}</div>`, true);
  const looksLikeVerse = (line: string) => arabic.test(line) && !/^\s*(?:[#*–-]|[۰-۹٠-٩\d])/.test(line) &&
    !/[:|<>]/.test(line) && line.trim().split(/\s+/).length <= 15;
  const couplet = (part: string) => {
    const lines = part.trim().split(verseDivider.test(part) ? verseDivider : "\n");
    if (lines.length !== 2 || (!verseDivider.test(part) && subject === "Dari")) return;
    if (lines.every((line) => looksLikeVerse(line) && !/[.!؟؛]$/.test(line.trim()))) return lines;
  };
  const formatted: string[] = [];
  for (let i = 0; i < groups.length; i++) {
    const start = i;
    const verses: string[][] = [];
    while (i < groups.length) {
      const lines = couplet(groups[i]);
      if (!lines) break;
      verses.push(lines);
      i++;
    }
    if (verses.length > 1) {
      formatted.push(asPoetry(verses));
      i--;
    } else {
      const lines = groups[start].split("\n");
      const divided = lines.map((line) => line.trim().split(verseDivider));
      const firstVerse = lines.findIndex((line) => /^\s*>\s+/.test(line));
      const quoted = lines.slice(firstVerse).map((line) => line.replace(/^\s*>\s+/, ""));
      const hardBreaks = lines.length >= 4 && lines.every((line, index) =>
        looksLikeVerse(line) && (index === lines.length - 1 || / {2}$/.test(line)));
      if (divided.length > 1 && divided.every((pair) => pair.length === 2 && pair.every(looksLikeVerse))) {
        formatted.push(asPoetry(divided));
      } else if (firstVerse >= 0 && quoted.length >= 4 && quoted.every(looksLikeVerse)) {
        formatted.push([...lines.slice(0, firstVerse), "", asPoetry([quoted])].join("\n"));
      } else if (hardBreaks && (subject === "Pashto" || lines.some((line) => line.trim().split(/\s+/).length < 5))) {
        formatted.push(asPoetry([lines]));
      } else {
        formatted.push(groups[start]);
      }
      i = start;
    }
  }
  return formatted.join("\n\n");
}

export function renderLessonMarkup(source: string, subject: string, lessonId = "", variant?: "chat") {
  const inserts: { html: string; block: boolean; inlineTex?: string }[] = [];
  const body = prepare(source, subject, lessonId, (html, block = false, inlineTex) => {
    const index = inserts.push({ html, block, inlineTex }) - 1;
    return `\uE000${index}\uE001`;
  });
  const parser = new Marked({
    gfm: true,
    async: false,
    extensions: [{
      name: "lessonInsert", level: "inline",
      start: (text: string) => text.search(marker),
      tokenizer(text: string) {
        const match = text.match(marker);
        if (match?.index === 0 && inserts[Number(match[1])]) return { type: "lessonInsert", raw: match[0], index: Number(match[1]) };
      },
      renderer(token: { index: number }) { return inserts[token.index].html; },
    }],
    renderer: {
      // Source HTML, images, and links must never run or navigate inside the reader.
      html({ text = "" }: Token) {
        return /^<\/?(?:b|strong|em|i|u|sub|sup|s|del)>$/i.test(text) ? text : escape(text);
      },
      image({ text }: Token) { return text ? escape(text) : ""; },
      link(this: Renderer, { tokens }: Token) { return this.parser.parseInline(tokens ?? []); },
      heading(this: Renderer, { text = "", tokens, depth = 3 }: Token) {
        const tag = depth < 4 ? "h3" : "h4";
        const label = text.replace(/[:：]\s*$/, "");
        const kind = exercises.test(label) ? "exercise-heading" : translation.test(label) ? "translation-heading" :
          /^[\d۰-۹٠-٩]+[.)]\s/.test(label) ? "question-heading" : "";
        return `<${tag} class="${kind}">${this.parser.parseInline(tokens ?? [])}</${tag}>`;
      },
      paragraph(this: Renderer, { text = "", tokens }: Token) {
        const standalone = text.trim();
        const match = variant === "chat" ? marker.exec(standalone) : null;
        const formula = match?.[0] === standalone ? inserts[Number(match[1])] : undefined;
        if (formula?.inlineTex) return renderChatEquation(formula.inlineTex);
        const html = this.parser.parseInline(tokens ?? []);
        if (text.split(/\s+/).some((part) => {
          const match = part.match(marker);
          return match?.[0] === part && inserts[Number(match[1])]?.block;
        })) return `<div class="display-group">${html}</div>`;
        const label = statement.exec(text.replace(/^\*\*/, "").replace(/\*\*(?=\s*[:：；.]|$)/, ""))?.[0];
        return label ? `<p class="callout">${html}</p>` : `<p>${html}</p>`;
      },
      blockquote(this: Renderer, { text = "", tokens }: Token) {
        const heading = text.replace(/^\*\*|^#{1,6}\s+/g, "").trim();
        const html = this.parser.parse(tokens ?? []);
        const verseText = hasArabicVowels(heading);
        const kind = quoteLabel.test(heading) || citation.test(text) || html.includes('lang="ar"') || verseText ? " scriptural" : "";
        return `<blockquote class="excerpt${kind}">${html}</blockquote>`;
      },
      listitem(this: Renderer, { raw, tokens, loose }: Token) {
        const printedNumber = /^[ \t]*- \*\*[۰-۹٠-٩\d]{1,2}[.)–-]\*\*/.test(raw);
        if (printedNumber) return `<li class="numbered">${this.parser.parse(tokens ?? [], loose)}</li>\n`;
        return false;
      },
      strong(this: Renderer, { tokens }: Token) { return `<strong>${this.parser.parseInline(tokens ?? [])}</strong>`; },
      text(this: Renderer, { text = "", tokens }: Token) {
        if (tokens) return this.parser.parseInline(tokens);
        const value = escape(decodeReaderEntities(text));
        if (citation.exec(text)?.[0] === text) return `<bdi class="citation" dir="rtl">${value}</bdi>`;
        if (/^(?:Tafseer|Islamic Study)/.test(subject) && hasArabicVowels(text) && !/[پچژگ]/.test(text)) {
          return `<span class="arabic" dir="rtl" lang="ar">${value}</span>`;
        }
        const markedDates = /^(History|Geography|Dari|Pashto)$/.test(subject) ? value.replace(eraDate, "<strong>$&</strong>") : value;
        return markedDates.replace(/^(نام نویسنده|نویسنده|شاعر|سراینده|لیکوال|Author|Poet)([:：])/iu, "<strong>$1$2</strong>");
      },
    },
    hooks: {
      postprocess(html: string) {
        return html.replace(/<thead>\s*<tr>\s*(?:<th(?: align="\w+")?><\/th>\s*)+<\/tr>\s*<\/thead>/g, "")
          .replace(/<table>/g, '<div class="table-scroll" tabindex="0"><table>')
          .replace(/<\/table>/g, "</table></div>");
      },
    },
  });
  return parser.parse(body) as string;
}
