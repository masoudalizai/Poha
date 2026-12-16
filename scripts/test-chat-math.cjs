const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");

require.extensions[".ts"] = (module, filename) => {
  const source = fs.readFileSync(filename, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  module._compile(outputText, filename);
};
const { renderLessonMarkup } = require("../src/tutor-redesign/lesson-markup.ts");

const { formatTutorText } = require("../src/tutor/tutor-text.ts");
const derivative = formatTutorText("مشتق $f(x)=x^2 \\Rightarrow f'(x)=\\dfrac{2x}{1}$ [S1]");
assert.equal(derivative, "مشتق \u2066f(x)=x² ⇒ f'(x)=(2x)/(1)\u2069 [S1]");

assert.equal(formatTutorText("$y'=3(1 - 2x) + 2(2 + 3x)=3-6x+4+6x=7+0x=7$"),
  "\u2066y'=3(1 - 2x) + 2(2 + 3x)\u2069\n\u2066= 3-6x+4+6x\u2069\n\u2066= 7+0x\u2069\n\u2066= 7\u2069");

const steps = String.raw`$3x-5+8=-7 \Rightarrow 3x+3=-7 \Rightarrow 3x=-10 \Rightarrow x=-\frac{10}{3}$`;
const chat = renderLessonMarkup(steps, "", "", "chat");
assert.match(chat, /<div class="chat-equation" dir="ltr">/);
assert.equal((chat.match(/class="chat-equation-step"/g) ?? []).length, 4);
assert.ok(chat.includes('<annotation encoding="application/x-tex">3x-5+8=-7</annotation>'));
assert.ok(chat.includes(String.raw`<annotation encoding="application/x-tex">\Rightarrow x=-\frac{10}{3}</annotation>`));

const mixed = renderLessonMarkup("برای حل معادله $3x+3=-7$، سه را کم کنید.", "", "", "chat");
assert.match(mixed, /^<p>برای حل معادله <bdi class="formula" dir="ltr">/);
assert.doesNotMatch(mixed, /chat-equation/);
assert.doesNotMatch(renderLessonMarkup(steps, "Math"), /chat-equation/);
const nested = renderLessonMarkup(String.raw`$\text{A } {a \Rightarrow b}$`, "", "", "chat");
assert.equal((nested.match(/class="chat-equation-step"/g) ?? []).length, 1);
assert.doesNotMatch(nested, /katex-error/);
assert.match(renderLessonMarkup("$$3x+3=-7$$", "", "", "chat"), /class="equation" dir="ltr"/);
// Preserve the excerpt's words and simple formatting without creating navigation or active HTML.
const excerpt = renderLessonMarkup(
  'متن <strong>کتاب</strong> [فصل](https://example.test) ![شکل](https://example.test/figure.png) <span class="note">یادداشت</span>',
  "", "", "chat",
);
assert.match(excerpt, /متن <strong>کتاب<\/strong> فصل شکل یادداشت/);
assert.doesNotMatch(excerpt, /href=|src=|<img\b|<span\b/);

const { decodeReaderEntities } = require("../src/tutor-redesign/reader-entities.ts");
assert.equal(decodeReaderEntities("درس&zwnj;ها &#x1F4D6; &#8722;"), "درس‌ها 📖 −");
assert.equal(decodeReaderEntities("&#0; &#xD800; &#x110000; &unknown; &amp;lt;"),
  "&#0; &#xD800; &#x110000; &unknown; &lt;");

const plain = (value) => formatTutorText(value).replace(/[\u2066\u2069]/g, "");
assert.equal(plain(String.raw`$\frac{\sqrt{x}}{2}$`), "(√(x))/(2)");
assert.equal(plain("$\\frac{2}{3}^{2}$"), "((2)/(3))²");
assert.equal(plain("$\\frac{\\frac{x}{y}}{\\sqrt{z}}$"), "((x)/(y))/(√(z))");
assert.equal(plain("$x^{\\frac{1}{2}}$"), "x^(½)");
assert.equal(plain("$\\alpha \\neq \\beta$"), "α≠β");
assert.equal(plain("$x\\geq y\\leq z$"), "x≥y≤z");
assert.equal(formatTutorText("The prices are $5 and $10."), "The prices are $5 and $10.");
assert.equal(plain("Price \\$5 and $x^2$"), "Price $5 and x²");
console.log("Verified clear chat equations, intact inline prose and matching lesson math.");
