import type { Command } from "commander";
import { loadVetCliConfig } from "../config/load-vetcli.js";
import { expandAssetGlobs } from "../lib/assets.js";
import { fail, git, hasGh, logInfo, runArgs, runShell } from "../lib/shell.js";
import { readProjectVersion } from "../lib/version.js";

export async function runPub(): Promise<void> {
  const config = loadVetCliConfig();
  const { root } = config;

  const current = git(root, "rev-parse", "--abbrev-ref", "HEAD");
  if (!config.allowBranch.includes(current)) {
    fail(`请在 ${config.allowBranch.join("|")} 分支执行 pub（当前: ${current}）`);
  }

  if (git(root, "status", "--porcelain")) {
    fail("工作区有未提交改动，请先提交或 stash");
  }

  const version = readProjectVersion(config);
  const tag = `${config.tagPrefix}${version}`;

  if (git(root, "tag", "--list", tag)) {
    fail(`tag ${tag} 已存在`);
  }

  if (!hasGh()) {
    fail("需要 GitHub CLI (gh)，用于创建 Release");
  }

  console.log(`版本: ${version}`);

  if (config.hooks.prepublish) {
    runShell(root, config.hooks.prepublish);
  }

  let assets: string[] = [];
  if (config.assets.length > 0) {
    assets = expandAssetGlobs(root, config.assets);
    console.log("Release 资产:");
    for (const a of assets) console.log(`  ${a}`);
  }

  let notes: string | undefined;
  if (config.releaseNotes) {
    notes = runShell(root, config.releaseNotes, { inherit: false });
  }

  logInfo(`推送 ${current}…`);
  git(root, "push", "origin", current);

  logInfo(`创建 tag ${tag}…`);
  git(root, "tag", "-a", tag, "-m", `chore(release): publish ${tag}`);

  logInfo(`推送 tag…`);
  git(root, "push", "origin", tag);

  logInfo(`创建 GitHub Release ${tag}…`);
  const ghArgs = ["release", "create", tag, ...assets, "--title", tag];
  if (notes) {
    ghArgs.push("--notes", notes);
  } else {
    ghArgs.push("--generate-notes");
  }

  try {
    runArgs(root, "gh", ghArgs);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(msg);
    if (assets.length > 0) {
      console.error(
        `可稍后执行: gh release create ${tag} ${assets.join(" ")} --title ${tag}`,
      );
    }
    process.exit(1);
  }

  if (config.hooks.postpublish) {
    runShell(root, config.hooks.postpublish);
  }

  console.log(`\n已发布 ${tag}`);
}

export function registerPubCommand(program: Command): void {
  program
    .command("pub")
    .description("Publish: push, tag, GitHub Release, hooks (.vetcli.cjs)")
    .action(async () => {
      try {
        await runPub();
      } catch (err) {
        fail(err instanceof Error ? err.message : String(err));
      }
    });
}
