const key = "afghan-tutor-state-v1";

export function readSavedState(storageKey = key) {
  return localStorage.getItem(storageKey);
}

export function writeSavedState(value: string, storageKey = key) {
  localStorage.setItem(storageKey, value);
}
