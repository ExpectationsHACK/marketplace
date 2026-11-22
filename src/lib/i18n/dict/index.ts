import { common } from "./common";
import { item } from "./item";

// Every area's strings, merged. Add an area here after writing its file.
const parts = [common, item] as const;

type Merge<P extends readonly { en: object }[]> = P extends readonly [infer H extends { en: object }, ...infer R extends readonly { en: object }[]] ? H["en"] & Merge<R> : unknown;
type AllEn = Merge<typeof parts>;

export const AREAS = {
  en: Object.assign({}, ...parts.map((p) => p.en)) as AllEn,
  fr: Object.assign({}, ...parts.map((p) => p.fr)) as Partial<Record<keyof AllEn, string>>,
  sw: Object.assign({}, ...parts.map((p) => p.sw)) as Partial<Record<keyof AllEn, string>>,
};
