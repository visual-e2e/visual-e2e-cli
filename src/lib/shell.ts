import { spawnSync } from "node:child_process";

function cleanEnv(): NodeJS.ProcessEnv {
  const env = { ...process.env };
  delete env.npm_config_prefix;
  return env;
}

export function git(cwd: string, ...args: string[]): string {
  const r = spawnSync("git", args, {
    encoding: "utf-8",
    cwd,
    env: cleanEnv(),
  });
  if (r.status !== 0) {
    throw new Error((r.stderr || r.stdout || `git ${args.join(" ")} failed`).trim());
  }
  return (r.stdout || "").trim();
}

export function gitOk(cwd: string, ...args: string[]): boolean {
  const r = spawnSync("git", args, {
    encoding: "utf-8",
    cwd,
    env: cleanEnv(),
  });
  return r.status === 0;
}

export function runShell(
  cwd: string,
  command: string,
  opts?: { inherit?: boolean },
): string {
  const inherit = opts?.inherit !== false;
  console.log(`[INFO] ${command}`);
  const r = spawnSync(command, {
    encoding: "utf-8",
    cwd,
    env: cleanEnv(),
    shell: true,
    stdio: inherit ? "inherit" : "pipe",
  });
  if (r.status !== 0) {
    const detail = inherit
      ? `command failed: ${command}`
      : (r.stderr || r.stdout || `command failed: ${command}`).toString().trim();
    throw new Error(detail);
  }
  return inherit ? "" : (r.stdout || "").trim();
}

export function runArgs(
  cwd: string,
  cmd: string,
  args: string[],
  opts?: { inherit?: boolean },
): string {
  const inherit = opts?.inherit !== false;
  console.log(`[INFO] ${cmd} ${args.join(" ")}`);
  const r = spawnSync(cmd, args, {
    encoding: "utf-8",
    cwd,
    env: cleanEnv(),
    stdio: inherit ? "inherit" : "pipe",
  });
  if (r.status !== 0) {
    const detail = inherit
      ? `${cmd} failed`
      : (r.stderr || r.stdout || `${cmd} failed`).toString().trim();
    throw new Error(detail);
  }
  return inherit ? "" : (r.stdout || "").trim();
}

export function hasGh(): boolean {
  const r = spawnSync("gh", ["--version"], { encoding: "utf-8" });
  return r.status === 0;
}

export function logInfo(msg: string): void {
  console.log(`[INFO] ${msg}`);
}

export function fail(msg: string): never {
  console.error(`[ERROR] ${msg}`);
  process.exit(1);
}
