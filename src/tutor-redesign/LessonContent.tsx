"use dom";

import { useMemo, type CSSProperties } from "react";
import type { DOMProps } from "expo/dom";
import { renderLessonMarkup } from "./lesson-markup";
import "./reader-vendor/katex.min.css";
import "./lesson-reader.css";

type Props = {
  body: string;
  lessonId?: string;
  subject: string;
  language: string;
  fontScale: number;
  variant?: "chat";
  palette: { ink: string; green: string; mint: string; sand: string; field: string; card: string; line: string; gold: string; muted: string };
  dom?: DOMProps;
};

export default function LessonContent({ body, lessonId, subject, language, fontScale, palette, variant }: Props) {
  const html = useMemo(() => renderLessonMarkup(body, subject, lessonId, variant), [body, subject, lessonId, variant]);
  const colors = Object.fromEntries(Object.entries(palette).map(([name, value]) => ["--reader-" + name, value]));
  const style = { ...colors, fontSize: (variant === "chat" ? 16 : 17) * fontScale } as CSSProperties;
  return <article className={variant === "chat" ? "textbook-content tutor-answer" : "textbook-content"} lang={language} dir={language === "en" ? "ltr" : "rtl"}
    style={style} dangerouslySetInnerHTML={{ __html: html }} />;
}
