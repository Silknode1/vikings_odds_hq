/**
 * Reporter handles the Wire is allowed to ingest.
 * Goessling, Krammer, and Graff are the best-known handles as of this writing.
 * A wrong handle simply returns no posts. It is not filled in.
 */
export const X_HANDLES = [
  "AdamSchefter",
  "RapSheet",
  "TomPelissero",
  "SeifertESPN",
  "AlecLewis",
  "Vikings",
  "GoesslingStrib",
  "Andrew_Krammer",
  "ChadGraff",
] as const;

export function vikingsQuery() {
  const from = X_HANDLES.map((h) => `from:${h}`).join(" OR ");
  return `(${from}) (Vikings OR Minnesota) -is:retweet`;
}
