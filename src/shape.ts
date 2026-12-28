// Checks what a BookOrbit server sends before anything uses it. The server may be a stranger's, so nothing in an answer
// can be trusted: a "number" might be text that ends up in a file name.

export type Shape<T> = (value: unknown, where: string) => T;
export type Of<S> = S extends Shape<infer T> ? T : never;
export class ShapeError extends Error {}

const MAX_TEXT = 5000;
const wrong = (where: string, wanted: string): never => {
  throw new ShapeError(`${where} should be ${wanted}`);
};

export const integer: Shape<number> = (value, where) => (Number.isSafeInteger(value) ? (value as number) : wrong(where, "a whole number"));
export const number: Shape<number> = (value, where) => (Number.isFinite(value) ? (value as number) : wrong(where, "a number"));
export const boolean: Shape<boolean> = (value, where) => (typeof value === "boolean" ? value : wrong(where, "true or false"));
/** Overlong text is cut rather than refused. */
export const text: Shape<string> = (value, where) => (typeof value === "string" ? value.slice(0, MAX_TEXT) : wrong(where, "text"));
export const date: Shape<string> = (value, where) => (typeof value === "string" && value.length < 40 && !Number.isNaN(Date.parse(value)) ? value : wrong(where, "a date"));
export const anything: Shape<unknown> = (value) => value;

export const nullable = <T>(shape: Shape<T>): Shape<T | null> => (value, where) => (value === null ? null : shape(value, where));
export const optional = <T>(shape: Shape<T>): Shape<T | undefined> => (value, where) => (value === undefined ? undefined : shape(value, where));
export const listOf = <T>(shape: Shape<T>, max: number): Shape<T[]> => (value, where) => {
  if (!Array.isArray(value)) return wrong(where, "a list");
  if (value.length > max) return wrong(where, `a list of at most ${max}`);
  return value.map((item, i) => shape(item, `${where}[${i}]`));
};
/** Keeps only the fields asked for. */
export const object = <F extends Record<string, Shape<unknown>>>(fields: F): Shape<{ [K in keyof F]: Of<F[K]> }> => (value, where) => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return wrong(where, "an object");
  return Object.fromEntries(Object.entries(fields).map(([key, shape]) => [key, shape((value as Record<string, unknown>)[key], `${where}.${key}`)])) as { [K in keyof F]: Of<F[K]> };
};
