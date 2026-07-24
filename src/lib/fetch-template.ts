import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const DEFAULT_REPO = "visual-e2e/visual-e2e-tool-template";

export interface FetchTemplateOptions {
  targetDir: string;
  templateRef: string;
  templatePath?: string;
  templateUrl?: string;
}

export async function fetchTemplate(options: FetchTemplateOptions): Promise<void> {
  if (options.templatePath?.trim()) {
    copyLocalTemplate(resolvePath(options.templatePath.trim()), options.targetDir);
    return;
  }

  const staging = mkdtempSync(join(tmpdir(), "vet-template-"));
  try {
    const archiveUrl =
      options.templateUrl?.trim() ||
      `https://github.com/${DEFAULT_REPO}/archive/refs/heads/${encodeURIComponent(options.templateRef)}.tar.gz`;

    const archivePath = join(staging, "template.tar.gz");
    await downloadFile(archiveUrl, archivePath);
    extractTarGz(archivePath, staging);

    const root = unwrapSingleRoot(staging, ["template.tar.gz"]);
    copyTemplateFiles(root, options.targetDir);
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
}

function resolvePath(p: string): string {
  return existsSync(p) ? p : p;
}

function copyLocalTemplate(src: string, dest: string): void {
  if (!existsSync(src) || !statSync(src).isDirectory()) {
    throw new Error(`Local template not found: ${src}`);
  }
  copyTemplateFiles(src, dest);
}

function copyTemplateFiles(src: string, dest: string): void {
  for (const name of readdirSync(src)) {
    if (name === ".git" || name === "node_modules" || name === "dist") continue;
    cpSync(join(src, name), join(dest, name), { recursive: true });
  }
}

function unwrapSingleRoot(extractRoot: string, ignoreNames: string[]): string {
  const entries = readdirSync(extractRoot).filter((n) => !ignoreNames.includes(n) && n !== "__MACOSX");
  if (entries.length === 1) {
    const only = join(extractRoot, entries[0]!);
    if (statSync(only).isDirectory()) return only;
  }
  // Prefer directory that looks like a github archive extract
  for (const name of entries) {
    const path = join(extractRoot, name);
    if (statSync(path).isDirectory() && existsSync(join(path, "tool.json"))) {
      return path;
    }
  }
  throw new Error("Template archive layout is invalid (tool.json not found)");
}

async function downloadFile(url: string, dest: string): Promise<void> {
  const res = await fetch(url, {
    headers: { "User-Agent": "visual-e2e-cli" },
    redirect: "follow",
  });
  if (!res.ok) {
    throw new Error(
      `Failed to download template (${res.status}): ${url}\n` +
        `Ensure visual-e2e-tool-template is pushed, or use --template-path`,
    );
  }
  const buf = Buffer.from(await res.arrayBuffer());
  const { writeFileSync } = await import("node:fs");
  writeFileSync(dest, buf);
}

function extractTarGz(archivePath: string, destDir: string): void {
  execFileSync("tar", ["-xzf", archivePath, "-C", destDir], { stdio: "pipe" });
}
