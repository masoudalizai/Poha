export function readSavedState(storageKey: string) {
  return localStorage.getItem(storageKey);
}

export function writeSavedState(value: string, storageKey: string) {
  localStorage.setItem(storageKey, value);
}
