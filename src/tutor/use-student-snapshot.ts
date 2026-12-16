import { useEffect, useEffectEvent, useState } from "react";
import { openStudentSnapshot, type StudentProfile } from "./saved-data";

export function useStudentSnapshot<T extends { started: boolean }>(
  profile: StudentProfile<T>, onRestore: (student: T) => void,
) {
  const [student, setStudent] = useState(profile.initial);
  const [storageError, setStorageError] = useState(false);
  const [snapshot, setSnapshot] = useState<ReturnType<typeof openStudentSnapshot<T>>>();
  const restored = useEffectEvent(onRestore);

  // Browser storage is only available after mount.
  useEffect(() => {
    setStorageError(false);
    const current = openStudentSnapshot(profile, setStorageError);
    setStudent(current.student);
    restored(current.student);
    setSnapshot(current);
    return current.dispose;
  }, [profile]);

  useEffect(() => {
    void snapshot?.save(student);
  }, [snapshot, student]);

  return { student, setStudent, ready: snapshot !== undefined, storageError };
}
