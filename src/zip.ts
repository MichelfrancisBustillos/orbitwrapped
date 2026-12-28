import { crc32, deflateRawSync, inflateRawSync } from "node:zlib";

/** Something is wrong with the file, said in words for the person who added it. */
export class ZipError extends Error {}
/** A file in a zip. Its size is known before anything is unpacked, and `read` never gives more than that. */
export type Entry = { path: string; size: number; read: () => Buffer };

const END = 0x06054b50, CENTRAL = 0x02014b50, LOCAL = 0x04034b50;
const END_SIZE = 22, CENTRAL_SIZE = 46, LOCAL_SIZE = 30;
const STORED = 0, DEFLATED = 8;
const ENCRYPTED = 1, UTF8 = 0x800;
const TYPE_MASK = 0xf000, REGULAR = 0x8000, FOLDER = 0x4000;
const MAX_PATH = 200;

function checkPath(path: string) {
  if (path.length > MAX_PATH || /[\x00-\x1f\\:]/.test(path) || path.split("/").some((part) => part === "" || part === "." || part === "..")) {
    throw new ZipError(`The zip has a file with a path that isn't allowed: ${JSON.stringify(path.slice(0, 80))}`);
  }
}

/** Lists the files of an untrusted zip. Only plain files and folders are accepted, and no more than the limits allow. */
export function openZip(zip: Buffer, limits: { files: number; bytes: number }): Entry[] {
  try {
    return entries(zip, limits);
  } catch (error) {
    // Reading past the end of the file.
    if (error instanceof RangeError) throw new ZipError("The zip is damaged");
    throw error;
  }
}

function entries(zip: Buffer, limits: { files: number; bytes: number }): Entry[] {
  let end = zip.length - END_SIZE;
  // A comment of up to 65535 bytes may follow the end record.
  const first = Math.max(0, end - 0xffff);
  while (end >= first && !(zip.readUInt32LE(end) === END && end + END_SIZE + zip.readUInt16LE(end + 20) === zip.length)) end--;
  if (end < first) throw new ZipError("That isn't a zip file");
  const count = zip.readUInt16LE(end + 10);
  if (count > limits.files) throw new ZipError(`The zip has more than ${limits.files} files`);

  const found: Entry[] = [];
  const names = new Set<string>();
  let total = 0;
  let at = zip.readUInt32LE(end + 16);
  for (let i = 0; i < count; i++) {
    if (zip.readUInt32LE(at) !== CENTRAL) throw new ZipError("The zip is damaged");
    const flags = zip.readUInt16LE(at + 8), method = zip.readUInt16LE(at + 10), crc = zip.readUInt32LE(at + 16);
    const packed = zip.readUInt32LE(at + 20), size = zip.readUInt32LE(at + 24), nameLength = zip.readUInt16LE(at + 28);
    const type = (zip.readUInt32LE(at + 38) >>> 16) & TYPE_MASK, local = zip.readUInt32LE(at + 42);
    const name = zip.toString("utf8", at + CENTRAL_SIZE, at + CENTRAL_SIZE + nameLength);
    at += CENTRAL_SIZE + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);

    const folder = name.endsWith("/");
    checkPath(folder ? name.slice(0, -1) : name);
    if (type !== 0 && type !== (folder ? FOLDER : REGULAR)) throw new ZipError(`The zip has a link or special file: ${name}`);
    if (folder) continue;
    if (flags & ENCRYPTED) throw new ZipError("The zip is protected with a password");
    if (method !== STORED && method !== DEFLATED) throw new ZipError(`The zip uses a compression that isn't supported: ${name}`);
    // Some computers treat names that differ only in capitals as the same file.
    if (names.has(name.toLowerCase())) throw new ZipError(`The zip has the same file twice: ${name}`);
    names.add(name.toLowerCase());
    total += size;
    if (total > limits.bytes) throw new ZipError(`The zip unpacks to more than ${Math.round(limits.bytes / 1024 ** 2)} MB`);

    found.push({
      path: name, size,
      read() {
        if (local + LOCAL_SIZE > zip.length || zip.readUInt32LE(local) !== LOCAL) throw new ZipError("The zip is damaged");
        const start = local + LOCAL_SIZE + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
        const data = zip.subarray(start, start + packed);
        let plain: Buffer;
        try {
          // The stated size is the limit, so a file that unpacks to more than it claims is stopped there.
          plain = method === STORED ? data : inflateRawSync(data, { maxOutputLength: Math.max(1, size) });
        } catch {
          throw new ZipError(`The zip is damaged: ${name}`);
        }
        if (plain.length !== size || crc32(plain) !== crc) throw new ZipError(`The zip is damaged: ${name}`);
        return plain;
      },
    });
  }
  return found;
}

/** Makes a zip. The same files always give the same bytes. */
export function makeZip(files: { path: string; data: Buffer }[]): Buffer {
  const parts: Buffer[] = [], directory: Buffer[] = [];
  let offset = 0;
  for (const { path, data } of files) {
    const name = Buffer.from(path), packed = deflateRawSync(data);
    // The fields that both records share, from "version needed" to "extra field length".
    const shared = Buffer.alloc(26);
    shared.writeUInt16LE(20, 0);
    shared.writeUInt16LE(UTF8, 2);
    shared.writeUInt16LE(DEFLATED, 4);
    shared.writeUInt16LE(0x21, 8); // 1 January 1980, the earliest date a zip can hold
    shared.writeUInt32LE(crc32(data), 10);
    shared.writeUInt32LE(packed.length, 14);
    shared.writeUInt32LE(data.length, 18);
    shared.writeUInt16LE(name.length, 22);
    const local = Buffer.alloc(4), central = Buffer.alloc(6), tail = Buffer.alloc(14);
    local.writeUInt32LE(LOCAL);
    central.writeUInt32LE(CENTRAL);
    central.writeUInt16LE(20, 4);
    tail.writeUInt32LE(offset, 10);
    parts.push(local, shared, name, packed);
    directory.push(central, shared, tail, name);
    offset += LOCAL_SIZE + name.length + packed.length;
  }
  const list = Buffer.concat(directory), end = Buffer.alloc(END_SIZE);
  end.writeUInt32LE(END);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(list.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, list, end]);
}
