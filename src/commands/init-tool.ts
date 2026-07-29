import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { input, number } from "@inquirer/prompts";
import { applyToolConfig, type ToolScaffoldConfig } from "../lib/apply-config.js";
import { fetchTemplate } from "../lib/fetch-template.js";
import { assertEmptyOrForce, ensureDir } from "../lib/fs-utils.js";
import { runArgs } from "../lib/shell.js";

const ID_RE = /^[a-z][a-z0-9-]*$/;
const DEFAULT_AUTHOR = "visual-e2e";

export interface InitToolOptions {
  dir?: string;
  id?: string;
  name?: string;
  description?: string;
  version?: string;
  author?: string;
  port?: number;
  templateRef: string;
  templatePath?: string;
  templateUrl?: string;
  force: boolean;
  yes: boolean;
  skipInstall?: boolean;
}

export async function initToolCommand(options: InitToolOptions): Promise<void> {
  const targetDir = resolve(process.cwd(), options.dir?.trim() || ".");
  ensureDir(targetDir);
  assertEmptyOrForce(targetDir, options.force);

  const config = await collectConfig(options);
  console.log(`\n→ Fetching template…`);
  await fetchTemplate({
    targetDir,
    templateRef: options.templateRef,
    templatePath: options.templatePath,
    templateUrl: options.templateUrl,
  });

  console.log(`→ Applying config…`);
  applyToolConfig(targetDir, config);

  if (!options.skipInstall) {
    console.log(`→ npm install…`);
    try {
      runArgs(targetDir, "npm", ["install"]);
    } catch (err) {
      console.error(
        `[WARN] npm install failed: ${err instanceof Error ? err.message : String(err)}`,
      );
      console.error("请稍后在项目目录手动执行: npm install");
    }
  }

  console.log(`
✔ Tool scaffold ready: ${targetDir}

  cd ${options.dir?.trim() || "."}
  npm run dev
  npm run pack

Install the packed .vettool.zip from Visual E2E Test → Tools.
`);
}

function defaultAuthorName(): string {
  const r = spawnSync("git", ["config", "--get", "user.name"], { encoding: "utf-8" });
  const name = (r.stdout || "").trim();
  return name || DEFAULT_AUTHOR;
}

async function collectConfig(options: InitToolOptions): Promise<ToolScaffoldConfig> {
  let id = options.id?.trim();
  let name = options.name?.trim();
  let description = options.description?.trim() ?? "";
  let version = options.version?.trim() || "1.0.0";
  let authorName = options.author?.trim() || "";
  let preferredProd = options.port;

  const canSkipPrompt = Boolean(options.yes && id && name && preferredProd);

  if (!canSkipPrompt) {
    id =
      id ||
      (await input({
        message: "Tool id (kebab-case)",
        validate: (v) => (ID_RE.test(v.trim()) ? true : "Use kebab-case, e.g. health-scan"),
      })).trim();

    name =
      name ||
      (await input({
        message: "Display name",
        default: id
          .split("-")
          .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
          .join(" "),
        validate: (v) => (v.trim() ? true : "Name is required"),
      })).trim();

    if (!options.description) {
      description = (
        await input({
          message: "Description (optional)",
          default: "",
        })
      ).trim();
    }

    if (!options.author) {
      authorName = (
        await input({
          message: "Author name",
          default: defaultAuthorName(),
          validate: (v) => (v.trim() ? true : "Author name is required"),
        })
      ).trim();
    }

    if (!options.version) {
      version = (
        await input({
          message: "Version",
          default: "1.0.0",
          validate: (v) => (v.trim() ? true : "Version is required"),
        })
      ).trim();
    }

    if (preferredProd == null || Number.isNaN(preferredProd)) {
      preferredProd = await number({
        message: "Preferred production port",
        default: 7203,
        min: 1024,
        max: 65535,
      });
    }
  }

  if (!authorName) {
    authorName = defaultAuthorName();
  }

  if (!id || !ID_RE.test(id)) {
    throw new Error("Invalid tool id (kebab-case required)");
  }
  if (!name) throw new Error("Display name is required");
  if (preferredProd == null || Number.isNaN(preferredProd)) {
    throw new Error("Preferred production port is required");
  }

  const dev = preferredProd - 4000;
  const webDev = preferredProd - 2000;

  return {
    id,
    name,
    description: description || "",
    version,
    packageName: `@visual-e2e/tool-${id}`,
    authorName,
    preferredProd,
    devPort: dev > 1024 ? dev : preferredProd - 100,
    webDevPort: webDev > 1024 ? webDev : preferredProd - 50,
  };
}

/** Exported for tests / emptiness check reuse */
export function listNonGitEntries(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((n) => n !== ".git" && n !== ".gitignore" && n !== ".DS_Store");
}
