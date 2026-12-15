import { subjects, type Language, type Subject } from "./content";
import { TutorError, subjectApiNames, type Answer, type PendingAnswer, type TutorSearch, type TutorTurn, type TutorLesson } from "./tutor-common";
export * from "./tutor-common";

type Job = {
  status: "queued" | "running" | "done" | "error" | "cancelled" | "cancelling";
  stage: string;
  partial: string;
  result?: Answer;
};

const url = (process.env.EXPO_PUBLIC_TUTOR_URL || "http://127.0.0.1:8879").replace(/\/+$/, "");
const key = process.env.EXPO_PUBLIC_TUTOR_KEY;

async function request<T>(route: string, payload?: object, signal?: AbortSignal, timeoutMs = 12_000): Promise<T> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) abort();
  else signal?.addEventListener("abort", abort);
  const timeout = setTimeout(abort, timeoutMs);
  try {
    const response = await fetch(`${url}/api/app/${route}`, {
      signal: controller.signal,
      method: payload ? "POST" : "GET",
      headers: {
        ...(key && { "X-Tutor-App-Key": key }),
        ...(payload && { "Content-Type": "application/json" }),
      },
      body: payload ? JSON.stringify(payload) : undefined,
    });
    if (response.status === 403) throw new TutorError("denied");
    if (response.status === 409) throw new TutorError("busy");
    if (!response.ok) throw new TutorError("failed");
    return await response.json();
  } catch (error) {
    throw error instanceof TutorError ? error : new TutorError("offline");
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abort);
  }
}

export async function checkTutorStatus() {
  const status = await request<{ app: string; books: number; models?: { embedding_loaded: boolean; tutor_loaded: boolean } }>("status");
  if (status.app !== "offline-tutor-rag" || !Number.isInteger(status.books)) throw new TutorError("failed");
  return status;
}

export async function checkTutor() {
  return (await checkTutorStatus()).books;
}
function completedAnswer(job: Job) {
  if (job.status !== "done" || !job.result?.answer?.trim()) throw new TutorError("failed");
  return job.result;
}

export async function askTutor(
  query: string, language: Language | "english", grade: TutorSearch["grade"], context: string | TutorTurn[],
  onProgress: (progress: PendingAnswer) => void, signal?: AbortSignal, subject?: Subject, lesson?: TutorLesson,
) {
  if (signal?.aborted) return undefined;
  // Wait for the ID even if Stop is pressed during submission, so the server job can be cancelled.
  const { id } = await request<{ id: string }>("ask", {
    query, language, grade, max_tokens: 400,
    ...(typeof context === "string" ? { previous_query: context.slice(0, 500) } :
      context.length ? { turns: context } : {}),
    ...(subject && { subject: subjectApiNames[subject] ?? subjects[subject].english }),
    ...(lesson && { book: lesson.id.split(":")[0], lesson_id: lesson.id,
      ...(lesson.questions && { lesson_questions: lesson.questions }),
      ...(lesson.availableQuestions?.length && { available_questions: lesson.availableQuestions }) }),
  });
  if (typeof id !== "string" || !/^[0-9a-f]{32}$/.test(id)) throw new TutorError("failed");
  const route = `jobs/${id}`;
  const minutes = Math.max(10, (lesson?.questions?.length ?? 0) * 2);
  const deadline = Date.now() + minutes * 60_000;
  try {
    while (!signal?.aborted && Date.now() < deadline) {
      const job = await request<Job>(route, undefined, signal);
      if (signal?.aborted) break;
      if (job.status === "done") return completedAnswer(job);
      if (job.status === "cancelled") return undefined;
      if (job.status !== "queued" && job.status !== "running") throw new TutorError("failed");
      const stage = /^(Writing|Retrying)/.test(job.stage) ? "write" : job.stage.startsWith("Preparing the tutor") ? "load" : "search";
      onProgress({ stage, text: job.partial });
      await new Promise((resolve) => setTimeout(resolve, 850));
    }
  } catch (error) {
    if (!signal?.aborted) throw error;
  }
  if (signal?.aborted) {
    try {
      const { status } = await request<{ status: Job["status"] }>(`cancel/${id}`, {}, undefined, 35_000);
      if (status === "cancelled" || status === "done") return undefined;
    } catch {
      throw new TutorError("stopFailed");
    }
    throw new TutorError("stopFailed");
  }
  throw new TutorError("failed");
}

