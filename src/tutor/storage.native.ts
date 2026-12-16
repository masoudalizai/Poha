import { File, Paths } from "expo-file-system";

const key = "afghan-tutor-state-v1";
const writes = new Map<string, Promise<void>>();

function snapshot(file: File) {
  if (!file.exists) return null;
  const text = file.textSync();
  try {
    const data = JSON.parse(text);
    if (data && typeof data === "object" && !Array.isArray(data)) return text;
  } catch {
    // An interrupted write can leave a partial file.
  }
  return null;
}

export function readSavedState(storageKey = key) {
  const primary = new File(Paths.document, storageKey + ".json");
  const backup = new File(Paths.document, storageKey + ".backup");
  const pending = new File(Paths.document, storageKey + ".pending");
  const value = snapshot(primary) ?? snapshot(backup) ?? snapshot(pending);
  if (value === null && (primary.exists || backup.exists || pending.exists)) {
    throw new Error("No readable tutor snapshot");
  }
  return value;
}

async function commit(value: string, storageKey: string) {
  const primary = new File(Paths.document, storageKey + ".json");
  const backup = new File(Paths.document, storageKey + ".backup");
  const pending = new File(Paths.document, storageKey + ".pending");
  // Protect a recovered first save before reusing its staging path.
  const validPrimary = snapshot(primary) !== null;
  if (!validPrimary && !snapshot(backup) && snapshot(pending)) {
    await pending.move(backup, { overwrite: true });
  }
  const next = new File(Paths.document, storageKey + ".pending");
  next.create({ overwrite: true });
  await next.write(value);
  // iOS removes an existing move destination before replacing it. Rotate
  // only a valid primary and use a fresh File because move changes its URI.
  if (validPrimary) await primary.move(backup, { overwrite: true });
  await next.move(new File(Paths.document, storageKey + ".json"), { overwrite: true });
  if (backup.exists) backup.delete();
}

export function writeSavedState(value: string, storageKey = key) {
  const previous = writes.get(storageKey) ?? Promise.resolve();
  const save = previous.catch(() => {}).then(() => commit(value, storageKey));
  writes.set(storageKey, save);
  return save.finally(() => {
    if (writes.get(storageKey) === save) writes.delete(storageKey);
  });
}
