import { readFileSync } from "node:fs";

export const DEFAULT_TRACK = "space-synth-wave.m4a";
export const TRACKS = JSON.parse(readFileSync("music/tracks.json", "utf8")) as { file: string; title: string; artist: string; license: string; source: string }[];
