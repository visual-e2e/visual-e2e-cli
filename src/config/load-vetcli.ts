import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";
import type { BumpFile, ResolvedVetCliConfig, VetCliConfig } from "./types.js";

const CONFIG_NAMES = [".vetcli.cjs", ".vetcli.js"];

function findConfigPath(cwd: string): string | null {
  let dir = resolve(cwd);
  for (;;) {
    for (const name of CONFIG_NAMES) {
      const candidate = join(dir, name);
      if (existsSync(candidate)) return candidate;
    }
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

function normalizeBumpFiles(files: BumpFile[] | undefined): ResolvedVetCliConfig["bumpFiles"] {
  const raw =
    files ??
    (["package.json", "package-lock.json"] satisfies BumpFile[]);
  return raw.map((entry) => {
    if (typeof entry === "string") {
      const type = entry.endsWith(".js") || entry.endsWith(".ts") ? "code" : "json";
      return { filename: entry, type };
    }
    return {
      filename: entry.filename,
      type: entry.type ?? (entry.filename.endsWith(".js") ? "code" : "json"),
    };
  });
}

function normalizeAllowBranch(value: string | string[] | undefined): string[] {
  if (value == null) return ["master"];
  return Array.isArray(value) ? value : [value];
}

function normalizeChangelog(
  value: VetCliConfig["changelog"],
): ResolvedVetCliConfig["changelog"] {
  if (value === false || value == null) return false;
  if (value === true) return { file: "CHANGELOG.md" };
  return {
    file: value.file ?? "CHANGELOG.md",
    githubRepo: value.githubRepo,
  };
}

export function loadVetCliConfig(cwd = process.cwd()): ResolvedVetCliConfig {
  const configPath = findConfigPath(cwd);
  if (!configPath) {
    throw new Error(
      `未找到 .vetcli.cjs（从 ${resolve(cwd)} 向上查找）。请在仓库根目录添加配置。`,
    );
  }

  const require = createRequire(import.meta.url);
  // Clear cache so edits during a long session are picked up
  delete require.cache[require.resolve(configPath)];
  const raw = require(configPath) as VetCliConfig | { default?: VetCliConfig };
  const config = ("default" in raw && raw.default ? raw.default : raw) as VetCliConfig;

  const root = dirname(configPath);
  return {
    root,
    allowBranch: normalizeAllowBranch(config.allowBranch),
    bumpFiles: normalizeBumpFiles(config.bumpFiles),
    tagPrefix: config.tagPrefix ?? "v",
    releasePrefix: config.releasePrefix ?? "release-v",
    changelog: normalizeChangelog(config.changelog),
    hooks: config.hooks ?? {},
    assets: config.assets ?? [],
    releaseNotes: config.releaseNotes,
    commitMessage:
      config.commitMessage ?? "chore(release): bump version to {{version}}",
  };
}

export function resolveRepoPath(root: string, relative: string): string {
  return isAbsolute(relative) ? relative : join(root, relative);
}
