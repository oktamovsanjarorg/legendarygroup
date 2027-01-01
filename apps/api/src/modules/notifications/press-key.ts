/** Ikki marta bosish — bitta fayl; tuzatib, ataylab qayta soʻralgani esa yana keladi. */
const WINDOW_MS = 10_000;

/** «Botga yuborish» tugmasining takror kaliti: nima, kim va 10 soniyalik oraliq. */
export const pressKey = (what: string, userId: string, now: Date): string =>
  `${what}-${userId}-${Math.floor(now.getTime() / WINDOW_MS)}`;
