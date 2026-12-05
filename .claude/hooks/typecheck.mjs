// PostToolUse hook: after Claude edits a .ts/.tsx file, run `pnpm typecheck`.
// Silent when types are clean. On errors it exits 2 so Claude Code feeds the
// first lines of tsc output back to Claude (LEAF build guide).
import { execSync } from "node:child_process";

let input = "";
for await (const chunk of process.stdin) input += chunk;

let file = "";
try {
  const data = JSON.parse(input);
  file = data.tool_input?.file_path ?? data.tool_response?.filePath ?? "";
} catch {
  process.exit(0);
}
if (!/\.tsx?$/.test(file)) process.exit(0);

try {
  execSync("pnpm --silent typecheck", { stdio: "pipe", encoding: "utf8" });
} catch (err) {
  const out = `${err.stdout ?? ""}${err.stderr ?? ""}`;
  const errors = out.split(/\r?\n/).filter((l) => /error TS\d+/.test(l));
  const shown = errors.slice(0, 20);
  const more = errors.length > shown.length ? `\n...and ${errors.length - shown.length} more` : "";
  process.stderr.write(
    `pnpm typecheck failed (${errors.length || "?"} errors):\n${(shown.length ? shown.join("\n") : out.slice(0, 2000))}${more}\n`,
  );
  process.exit(2);
}
