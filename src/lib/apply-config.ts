import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export interface ToolScaffoldConfig {
  id: string;
  name: string;
  description: string;
  version: string;
  packageName: string;
  authorName: string;
  preferredProd: number;
  devPort: number;
  webDevPort: number;
}

const TEXT_EXT = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".mjs",
  ".cjs",
  ".json",
  ".md",
  ".html",
  ".css",
  ".txt",
  ".yml",
  ".yaml",
]);

export function applyToolConfig(root: string, config: ToolScaffoldConfig): void {
  const replacements: Record<string, string> = {
    __TOOL_ID__: config.id,
    __TOOL_NAME__: config.name,
    __TOOL_DESCRIPTION__: config.description,
    __TOOL_VERSION__: config.version,
    __PACKAGE_NAME__: config.packageName,
    __AUTHOR_NAME__: config.authorName,
    __PREFERRED_PROD_PORT__: String(config.preferredProd),
    __DEV_PORT__: String(config.devPort),
    __WEB_DEV_PORT__: String(config.webDevPort),
  };

  walkAndReplace(root, replacements);

  // Ensure tool.json / package.json even if template used different structure
  ensureToolJson(root, config);
  ensurePackageName(root, config);
}

function walkAndReplace(dir: string, replacements: Record<string, string>): void {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".git" || name === "dist") continue;
    const path = join(dir, name);
    const st = statSync(path);
    if (st.isDirectory()) {
      walkAndReplace(path, replacements);
      continue;
    }
    const ext = name.includes(".") ? `.${name.split(".").pop()}` : "";
    if (!TEXT_EXT.has(ext) && name !== "Dockerfile") continue;
    let content = readFileSync(path, "utf-8");
    let changed = false;
    for (const [key, value] of Object.entries(replacements)) {
      if (content.includes(key)) {
        content = content.split(key).join(value);
        changed = true;
      }
    }
    if (changed) writeFileSync(path, content, "utf-8");
  }
}

function ensureToolJson(root: string, config: ToolScaffoldConfig): void {
  const path = join(root, "tool.json");
  if (!existsSync(path)) {
    writeFileSync(
      path,
      `${JSON.stringify(
        {
          id: config.id,
          version: config.version,
          name: config.name,
          description: config.description,
          icon: "tool",
          category: "test",
          author: { name: config.authorName },
          rpc: { protocolVersion: 2 },
          capabilities: ["project.context"],
          ports: {
            preferredProd: config.preferredProd,
            prod: config.preferredProd,
            dev: config.devPort,
            webDev: config.webDevPort,
          },
          main: "server/dist/index.js",
          webRoot: "web/dist",
          engines: { host: ">=1.4.0" },
        },
        null,
        2,
      )}\n`,
      "utf-8",
    );
    return;
  }
  try {
    const raw = JSON.parse(readFileSync(path, "utf-8")) as Record<string, unknown>;
    raw.id = config.id;
    raw.version = config.version;
    raw.name = config.name;
    raw.description = config.description;
    raw.author = { name: config.authorName };
    const ports = (raw.ports as Record<string, unknown> | undefined) ?? {};
    ports.preferredProd = config.preferredProd;
    ports.prod = config.preferredProd;
    ports.dev = config.devPort;
    ports.webDev = config.webDevPort;
    raw.ports = ports;
    writeFileSync(path, `${JSON.stringify(raw, null, 2)}\n`, "utf-8");
  } catch {
    // leave as replaced text
  }
}

function ensurePackageName(root: string, config: ToolScaffoldConfig): void {
  const path = join(root, "package.json");
  if (!existsSync(path)) return;
  try {
    const raw = JSON.parse(readFileSync(path, "utf-8")) as Record<string, unknown>;
    raw.name = config.packageName;
    raw.version = config.version;
    writeFileSync(path, `${JSON.stringify(raw, null, 2)}\n`, "utf-8");
  } catch {
    // ignore
  }
}
