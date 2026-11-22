// One area's interface text in all three languages, side by side, so a
// translator (or reviewer) sees each English string next to its French and
// Swahili. English must have every key; a missing translation falls back to it.

export type Strings = Record<string, string>;

export interface Messages<T extends Strings> {
  en: T;
  fr: Partial<Record<keyof T, string>>;
  sw: Partial<Record<keyof T, string>>;
}

export function defineMessages<T extends Strings>(messages: Messages<T>): Messages<T> {
  return messages;
}
