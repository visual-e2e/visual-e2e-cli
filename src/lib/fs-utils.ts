import { existsSync, mkdirSync, readdirSync } from "node:fs";

export function ensureDir(dir: string): void {
  mkdirSync(dir, { recursive: true });
}

export function assertEmptyOrForce(dir: string, force: boolean): void {
  if (!existsSync(dir)) return;
  const entries = readdirSync(dir).filter(
    (n) => n !== ".git" && n !== ".gitignore" && n !== ".DS_Store",
  );
  if (entries.length === 0) return;
  if (force) {
    console.warn(`Warning: target is not empty (${entries.length} entries); continuing with --force`);
    return;
  }
  throw new Error(
    `Target directory is not empty: ${dir}\nUse an empty folder, or pass --force`,
  );
}
