// Builds zips for tests, including ones no honest program would make.
import { crc32, deflateRawSync } from "node:zlib";

/** `mode` is the Unix file type and rights. `size` and `packedAs` let an entry lie about itself. */
export type Item = { path: string; data?: string | Buffer; mode?: number; size?: number; flags?: number; method?: number };
export function zip(items: Item[], comment = ""): Buffer {
  const parts: Buffer[] = [], directory: Buffer[] = [];
  let offset = 0;
  for (const { path, data = "", mode = 0o100644, size, flags = 0, method = 8 } of items) {
    const name = Buffer.from(path), plain = typeof data === "string" ? Buffer.from(data) : data, packed = method === 0 ? plain : deflateRawSync(plain);
    const local = Buffer.alloc(30), central = Buffer.alloc(46);
    local.writeUInt32LE(0x04034b50);
    central.writeUInt32LE(0x02014b50);
    central.writeUInt16LE((3 << 8) | 20, 4);
    for (const [record, at] of [[local, 4], [central, 6]] as const) {
      record.writeUInt16LE(20, at);
      record.writeUInt16LE(flags, at + 2);
      record.writeUInt16LE(method, at + 4);
      record.writeUInt32LE(crc32(plain), at + 10);
      record.writeUInt32LE(packed.length, at + 14);
      record.writeUInt32LE(size ?? plain.length, at + 18);
      record.writeUInt16LE(name.length, at + 22);
    }
    central.writeUInt32LE((mode << 16) >>> 0, 38);
    central.writeUInt32LE(offset, 42);
    parts.push(local, name, packed);
    directory.push(central, name);
    offset += local.length + name.length + packed.length;
  }
  const list = Buffer.concat(directory), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(items.length, 8);
  end.writeUInt16LE(items.length, 10);
  end.writeUInt32LE(list.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(comment.length, 20);
  return Buffer.concat([...parts, list, end, Buffer.from(comment)]);
}

export const info = { format: 1, id: "neon", name: "Neon", author: "Someone", description: "Bright lines.", license: "MIT", music: null as string | null };
/** A small theme that works. `scene` replaces its only scene, and `more` adds files or replaces them. */
export function theme(changes: Record<string, unknown> = {}, more: Item[] = [], scene = 'scene({ id: "intro", title: "Opening", seconds: 1, build({ stage, Y }) { add(stage, "p", "", String(Y.year)); } });'): Item[] {
  const items: Item[] = [
    { path: "theme.json", data: JSON.stringify({ ...info, ...changes }) },
    { path: "theme.css", data: "#root { position: relative; width: 1080px; height: 1920px; overflow: hidden; background: #102030; color: #fff; font-size: 200px; } .fill { position: absolute; inset: 0; }" },
    { path: "lib.js", data: "const THEME = { fonts: [], background() {}, leave() {} };" },
    { path: "scenes/01-intro.js", data: scene },
  ];
  return [...items.filter(({ path }) => !more.some((m) => m.path === path)), ...more];
}
