import { run } from "./run.ts";

const TIMEOUT_MS = 30_000;

/** Why the graphics card can't be used, or null when it can. */
export async function gpuProblem(): Promise<string | null> {
  try {
    // Without this library the browser quietly draws in software, which is slower than not using the card at all.
    await run("sh", ["-c", "ldconfig -p | grep -q libEGL_nvidia.so || { echo 'the NVIDIA driver has no graphics library in this container. Check NVIDIA_DRIVER_CAPABILITIES' >&2; exit 1; }"], undefined, TIMEOUT_MS);
    await run("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "color=black:s=1080x1920", "-frames:v", "1", "-c:v", "h264_nvenc", "-f", "null", "-"], undefined, TIMEOUT_MS);
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}
