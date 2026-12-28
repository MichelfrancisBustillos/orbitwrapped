import { randomUUID } from "node:crypto";
import { lstatSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";

/** A file in a folder that people can also change by hand, such as /themes. The stamp changes whenever the file does. */
export type AddedFile = { file: string; path: string; stamp: string };
export type Problem = { file: string; problem: string };

/** The plain files of a folder. Links and hidden files are passed over. */
export function addedFiles(dir: string): AddedFile[] {
  return readdirSync(dir).filter((file) => !file.startsWith(".")).sort().flatMap((file) => {
    const path = `${dir}/${file}`, info = lstatSync(path, { throwIfNoEntry: false });
    return info?.isFile() ? [{ file, path, stamp: `${info.ino} ${info.size} ${info.mtimeMs}` }] : [];
  });
}

/** Replaces a file in one step, so nobody ever sees half of it. */
export function writeWhole(dir: string, file: string, data: Buffer | string) {
  const temporary = `${dir}/.${randomUUID()}.tmp`;
  try {
    writeFileSync(temporary, data);
    renameSync(temporary, `${dir}/${file}`);
  } finally {
    rmSync(temporary, { force: true });
  }
}

/** Whether a folder can't be written to, which the owner has to fix. */
export const isReadOnly = (error: unknown) => ["EACCES", "EPERM", "EROFS"].includes((error as NodeJS.ErrnoException)?.code ?? "");

/** Does one thing at a time, in order, so two requests never change the same folder at once. */
export function oneAtATime() {
  let last: Promise<unknown> = Promise.resolve();
  return <T>(work: () => Promise<T>): Promise<T> => {
    const next = last.then(work, work);
    last = next.catch(() => {});
    return next;
  };
}
