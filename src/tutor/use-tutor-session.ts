import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import type { Conversation } from "./tutor-common";
import { createTutorSession, type PendingTurn, type TurnRequest } from "./tutor-session";

export function useTutorSession<T extends { conversations: Conversation[] }>(
  conversations: Conversation[], setSaved: Dispatch<SetStateAction<T>>,
) {
  const [pending, setPending] = useState<PendingTurn>();
  const [session] = useState(() => createTutorSession(
    change => setSaved(current => ({ ...current, conversations: change(current.conversations) })),
    setPending,
  ));
  useEffect(() => session.dispose, [session]);

  function send(request: TurnRequest, open: (id: string) => void) {
    return session.send(request, conversations, open);
  }

  return { send, stop: session.stop, pending, get activeId() { return session.activeId; } };
}
