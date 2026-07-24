import { existsSync, readdirSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";

/**
 * Expand simple globs: `dir/*.ext` or exact paths.
 * Supports one `*` segment in the basename only.
 */
export function expandAssetGlobs(root: string, patterns: string[]): string[] {
  const out: string[] = [];
  for (const pattern of patterns) {
    const absPattern = resolve(root, pattern);
    if (!pattern.includes("*")) {
      if (!existsSync(absPattern)) {
        throw new Error(`资产不存在: ${pattern}`);
      }
      out.push(absPattern);
      continue;
    }

    const dir = dirname(absPattern);
    const namePat = basename(absPattern);
    if (!existsSync(dir) || !statSync(dir).isDirectory()) {
      throw new Error(`资产目录不存在: ${dirname(pattern)}`);
    }
    if (namePat.split("*").length !== 2) {
      throw new Error(`暂仅支持简单 glob（文件名含一个 *）: ${pattern}`);
    }
    const [prefix, suffix] = namePat.split("*") as [string, string];
    const matched = readdirSync(dir)
      .filter((name) => name.startsWith(prefix) && name.endsWith(suffix))
      .map((name) => join(dir, name))
      .filter((p) => statSync(p).isFile());

    if (matched.length === 0) {
      throw new Error(`没有匹配的资产: ${pattern}`);
    }
    out.push(...matched);
  }
  return out;
}
