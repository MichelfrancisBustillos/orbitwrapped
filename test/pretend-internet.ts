// Loaded into the app before it starts, for tests. Gives it an invented internet: names resolve as listed here, and connections
// to the one public address end up at the test's own server. Every address the app connects to is written down.
import { appendFileSync } from "node:fs";
import { Resolver } from "node:dns/promises";
import { Socket } from "node:net";

const PUBLIC = "93.184.215.14";
const NAMES: Record<string, string[][]> = {
  "books.example.com": [[PUBLIC]],
  "other.example.com": [[PUBLIC]],
  "hostile.example.com": [[PUBLIC]],
  "wrongname.example.org": [[PUBLIC]],
  "inside.example.com": [["192.168.1.10"]],
  "metadata.example.com": [["169.254.169.254"]],
  "mixed.example.com": [[PUBLIC, "10.0.0.5"]],
  // Public when checked, private a moment later.
  "rebind.example.com": [[PUBLIC], ["127.0.0.1"]],
};
Resolver.prototype.resolve4 = async function (name: string) {
  const answers = NAMES[name];
  if (!answers) throw new Error("ENOTFOUND");
  return answers.length > 1 ? answers.shift()! : answers[0]!;
} as typeof Resolver.prototype.resolve4;

const connect = Socket.prototype.connect as (...args: any[]) => Socket;
Socket.prototype.connect = function (this: Socket, ...args: any[]) {
  const options = Array.isArray(args[0]) ? args[0][0] : args[0];
  appendFileSync(process.env.CONNECTIONS!, `${options.host}:${options.port}\n`);
  if (options.host === PUBLIC) Object.assign(options, { host: "127.0.0.1", port: Number(process.env.INTERNET_PORT) });
  return connect.apply(this, args);
} as typeof Socket.prototype.connect;
