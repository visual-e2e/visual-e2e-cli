import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import type { ResolvedVetCliConfig } from "../config/types.js";
import { resolveRepoPath } from "../config/load-vetcli.js";

const CODE_VERSION_RE = /VERSION\s*=\s*["']([^"']+)["']/;

function readJsonVersion(path: string): string | null {
  if (!existsSync(path)) return null;
  const data = JSON.parse(readFileSync(path, "utf-8")) as {
    version?: string;
    packages?: Record<string, { version?: string }>;
  };
  if (typeof data.version === "string") return data.version;
  const root = data.packages?.[""]?.version;
  return typeof root === "string" ? root : null;
}

function writeJsonVersion(path: string, version: string): void {
  const data = JSON.parse(readFileSync(path, "utf-8")) as {
    version?: string;
    packages?: Record<string, { version?: string }>;
  };
  data.version = version;
  if (data.packages?.[""]) data.packages[""].version = version;
  writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`, "utf-8");
}

function readCodeVersion(path: string): string {
  const content = readFileSync(path, "utf-8");
  const match = content.match(CODE_VERSION_RE);
  if (!match) throw new Error(`${basename(path)} 中未找到 VERSION = "..."`);
  return match[1]!;
}

function writeCodeVersion(path: string, version: string): void {
  const content = readFileSync(path, "utf-8");
  if (!CODE_VERSION_RE.test(content)) {
    throw new Error(`${basename(path)} 中未找到 VERSION = "..."`);
  }
  const next = content.replace(CODE_VERSION_RE, `VERSION = "${version}"`);
  writeFileSync(path, next.endsWith("\n") ? next : `${next}\n`, "utf-8");
}

/** 从 bumpFiles 读取当前版本（优先 code，再 package.json） */
export function readProjectVersion(config: ResolvedVetCliConfig): string {
  for (const file of config.bumpFiles) {
    if (file.type !== "code") continue;
    const path = resolveRepoPath(config.root, file.filename);
    if (existsSync(path)) return readCodeVersion(path);
  }

  const pkg = config.bumpFiles.find(
    (f) => f.type === "json" && basename(f.filename) === "package.json",
  );
  if (pkg) {
    const path = resolveRepoPath(config.root, pkg.filename);
    const v = readJsonVersion(path);
    if (v) return v;
  }

  const fallback = join(config.root, "package.json");
  const v = readJsonVersion(fallback);
  if (v) return v;
  throw new Error("无法读取项目版本（检查 bumpFiles / package.json）");
}

export function writeProjectVersion(
  config: ResolvedVetCliConfig,
  version: string,
): string[] {
  const touched: string[] = [];
  for (const file of config.bumpFiles) {
    const path = resolveRepoPath(config.root, file.filename);
    if (!existsSync(path)) {
      if (basename(file.filename) === "package-lock.json") continue;
      throw new Error(`bump 文件不存在: ${file.filename}`);
    }
    if (file.type === "code") writeCodeVersion(path, version);
    else writeJsonVersion(path, version);
    touched.push(file.filename);
  }
  return touched;
}
