import { File, Paths } from "expo-file-system";

const key = "afghan-tutor-state-v1";

export function readSavedState(storageKey = key) {
  const file = new File(Paths.document, storageKey + ".json");
  return file.exists ? file.textSync() : null;
}

export function writeSavedState(value: string, storageKey = key) {
  const file = new File(Paths.document, storageKey + ".json");
  const pending = new File(Paths.document, storageKey + ".pending");
  pending.create({ overwrite: true });
  pending.write(value);
  pending.move(file, { overwrite: true });
}
