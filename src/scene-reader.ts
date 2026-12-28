// Runs a theme's scene files to find out what scenes it has. Theme code is untrusted, so scenes.ts starts this as a program of
// its own that may not open files, start programs or make code from text. It gets the files on standard input and prints JSON.
import { readFileSync, writeSync } from "node:fs";
import { constants, createContext, runInContext } from "node:vm";

const TIMEOUT_MS = 2000;
const { files, year } = JSON.parse(readFileSync(0, "utf8")) as { files: { file: string; code: string }[]; year: unknown };

const read = ({ file, code }: { file: string; code: string }) => {
  const context = createContext(constants.DONT_CONTEXTIFY, { codeGeneration: { strings: false, wasm: false } });
  const inside = (script: string, filename = "theme") => runInContext(script, context, { filename, timeout: TIMEOUT_MS }) as unknown;
  // Only text goes in and out, never an object, because an object leads back to what this program can do.
  inside("var found; function scene(s) { found = s; }");
  try {
    inside(code, file);
  } catch (error) {
    const message = (error as Error | null)?.message;
    return { file, problem: typeof message === "string" ? message.slice(0, 200) : "it stops with an error" };
  }
  const answer = inside(`(() => {
    const year = JSON.parse(${JSON.stringify(JSON.stringify(year))});
    return found ? JSON.stringify({ id: found.id, title: found.title, seconds: found.seconds, shown: year === null || !found.show || Boolean(found.show(year)) }) : "null";
  })()`);
  return { file, answer: typeof answer === "string" ? answer : "null" };
};
writeSync(1, JSON.stringify(files.map(read)));
// Whatever a scene left for later never runs.
process.exit(0);
