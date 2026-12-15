import { createTranslator } from "next-intl";
import en from "../../messages/en.json";
import type { Namespace, T, Tr } from "./translate";

/** English words for tests: tFor("tickets")("status.TODO") is "To do". */
export function tFor<N extends Namespace>(namespace: N): Tr<N> {
  return createTranslator({ locale: "en", messages: en, namespace }) as unknown as Tr<N>;
}

/** English words for the whole message file, for helpers that take a T. */
export const tEn = createTranslator({ locale: "en", messages: en }) as unknown as T;
