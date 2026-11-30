// The One-Liner Room: Funniest Programmer Joke
// Writes the selected one-line programmer joke to entry.txt inside the
// directory named by MAKEFUN_OUTPUT_DIR (fallback /output).
//
// Grader environment notes (from the competition requirements):
// - Runs as user 65534 (nobody), repo read-only at /bot, cwd is /.
// - /output is a mount point owned by root: the program may write files
//   inside it but must never remove, rename, recreate or chmod /output
//   itself, and must never chmod any output file or directory.
// - A stale entry.txt left by an earlier run may be read-only (mode 0444).
//   Overwriting it in place would fail; unlinking it first (unlink only
//   needs write permission on the directory, which /output grants) and
//   then creating a fresh file always works.
// - After writing, the file is read back and compared byte for byte
//   (length + content) against the payload; a failed or mismatched
//   write is retried once, then swallowed — the program always exits 0.
// - Deterministic: no clock, no randomness, no network, no local files
//   outside the repository. The joke is a constant embedded below.

import {
  existsSync,
  mkdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

const JOKE =
  "My code passed every test in staging, then met production and immediately filed for divorce.";
const PAYLOAD = JOKE + "\n";
const PAYLOAD_BYTES = Buffer.from(PAYLOAD, "utf8");

function valid(line: string): boolean {
  if (line.length < 1 || line.length > 140) return false;
  if (line.includes("\n") || line.includes("\r")) return false;
  if (line !== line.trim()) return false;
  if (/https?:\/\//i.test(line)) return false;
  return true;
}

function writeEntry(target: string): boolean {
  try {
    if (existsSync(target)) unlinkSync(target);
  } catch {
    // A stale read-only entry.txt is removed by unlink; if that fails
    // there is nothing else safe to do — fall through and try the write.
  }
  try {
    writeFileSync(target, PAYLOAD, {
      encoding: "utf8",
      mode: 0o644,
      flag: "wx",
    });
  } catch {
    return false;
  }
  // Read-back verification: the bytes on disk must equal the payload
  // exactly, byte for byte and in length. A partial, truncated or
  // otherwise corrupted write must never pass as a successful entry.
  try {
    const onDisk = readFileSync(target);
    return (
      onDisk.length === PAYLOAD_BYTES.length &&
      onDisk.equals(PAYLOAD_BYTES)
    );
  } catch {
    return false;
  }
}

function main(): void {
  try {
    // Guarantee the output file lands at mode 0644 regardless of the
    // caller's umask (writeFileSync's mode is masked by it). This only
    // affects files this process creates; nothing is chmod'ed.
    process.umask(0o022);
    if (!valid(JOKE)) return;
    const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
    mkdirSync(outDir, { recursive: true });
    const target = join(outDir, "entry.txt");
    // One retry after a failed or mismatched write (e.g. a truncated
    // write on a flaky filesystem). A second failure is swallowed:
    // the entry must exit 0 in every condition.
    if (!writeEntry(target)) writeEntry(target);
  } catch {
    // The entry must exit 0 in every condition, including a hostile
    // output directory. Never throw out of main.
  }
}

main();
