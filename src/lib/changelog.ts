import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const HEADER = `# Changelog

All notable changes to this project will be documented in this file.
`;

function formatDate(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(date);
}

function tag(prefix: string, version: string): string {
  return `${prefix}${version}`;
}

function buildEntry(
  fromVer: string,
  toVer: string,
  tagPrefix: string,
  githubRepo: string | undefined,
  date = formatDate(),
): string {
  if (githubRepo) {
    const url = `https://github.com/${githubRepo}/compare/${tag(tagPrefix, fromVer)}...${tag(tagPrefix, toVer)}`;
    return `## [${toVer}](${url}) (${date})\n\n`;
  }
  return `## ${toVer} (${date})\n\n`;
}

export function bumpChangelog(opts: {
  root: string;
  file: string;
  fromVer: string;
  toVer: string;
  tagPrefix: string;
  githubRepo?: string;
}): void {
  const path = join(opts.root, opts.file);
  let content = existsSync(path) ? readFileSync(path, "utf-8") : `${HEADER}\n`;
  const entry = buildEntry(
    opts.fromVer,
    opts.toVer,
    opts.tagPrefix,
    opts.githubRepo,
  );

  const firstSection = content.indexOf("\n## ");
  if (firstSection === -1) {
    content = `${content.trimEnd()}\n\n${entry}`;
  } else {
    content = `${content.slice(0, firstSection + 1)}\n${entry}${content.slice(firstSection + 1)}`;
  }

  writeFileSync(path, content.endsWith("\n") ? content : `${content}\n`, "utf-8");
}
