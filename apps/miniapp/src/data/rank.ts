/** Oʻrinlar: teng natija — teng oʻrin, keyingisi sakraydi (1, 2, 2, 4). Roʻyxat kamayish tartibida. */
export const ranksOf = (values: readonly number[]): number[] =>
  values.map((v) => values.indexOf(v) + 1);
