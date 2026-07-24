import { confirm, input, select } from "@inquirer/prompts";
import type { Command } from "commander";
import semver from "semver";
import { loadVetCliConfig } from "../config/load-vetcli.js";
import { bumpChangelog } from "../lib/changelog.js";
import { fail, git, logInfo, runShell } from "../lib/shell.js";
import { readProjectVersion, writeProjectVersion } from "../lib/version.js";

function resolveVersionFromArg(current: string, arg: string): string {
  if (semver.valid(arg)) {
    if (!semver.gt(arg, current)) throw new Error(`版本 ${arg} 须大于 ${current}`);
    return arg;
  }
  if (arg === "patch" || arg === "minor" || arg === "major") {
    const next = semver.inc(current, arg);
    if (!next) throw new Error(`无法计算 ${arg} 版本`);
    return next;
  }
  throw new Error(`无效参数: ${arg}`);
}

async function pickVersion(current: string, arg: string | undefined): Promise<string> {
  if (arg) return resolveVersionFromArg(current, arg);
  if (!process.stdin.isTTY) {
    const next = semver.inc(current, "patch");
    if (!next) throw new Error("无法计算 patch 版本");
    return next;
  }

  const bumpType = await select({
    message: "选择新版本",
    choices: [
      {
        name: `大版本 +1   ${current} => ${semver.inc(current, "major")}`,
        value: "major" as const,
      },
      {
        name: `中间版本 +1 ${current} => ${semver.inc(current, "minor")}`,
        value: "minor" as const,
      },
      {
        name: `小版本 +1   ${current} => ${semver.inc(current, "patch")}`,
        value: "patch" as const,
      },
      { name: "手动输入", value: "manual" as const },
    ],
    default: "patch",
  });

  if (bumpType === "manual") {
    const v = await input({ message: "新版本号" });
    if (!semver.valid(v) || !semver.gt(v, current)) {
      fail(`无效版本，须大于 ${current}`);
    }
    return v;
  }

  const next = semver.inc(current, bumpType);
  if (!next) fail(`无法计算 ${bumpType} 版本`);
  return next;
}

export async function runRelease(bumpArg?: string): Promise<void> {
  const config = loadVetCliConfig();
  const { root } = config;

  if (git(root, "status", "--porcelain")) {
    fail("工作区不干净，请先提交或暂存改动");
  }

  const currentBranch = git(root, "rev-parse", "--abbrev-ref", "HEAD");
  if (!config.allowBranch.includes(currentBranch)) {
    fail(
      `请在 ${config.allowBranch.join("|")} 分支执行 release（当前: ${currentBranch}）`,
    );
  }

  const curVer = readProjectVersion(config);
  console.log(`当前分支: ${currentBranch}`);
  console.log(`当前版本: ${curVer}\n`);

  const newVer = await pickVersion(curVer, bumpArg);
  const releaseBranch = `${config.releasePrefix}${newVer}`;

  if (git(root, "branch", "--list", releaseBranch)) {
    fail(`分支 ${releaseBranch} 已存在`);
  }

  if (process.stdin.isTTY && !bumpArg) {
    const ok = await confirm({
      message: `将创建分支 ${releaseBranch}，版本 ${curVer} => ${newVer}${config.changelog ? "，并更新 CHANGELOG" : ""}，是否同意？`,
      default: true,
    });
    if (!ok) {
      logInfo("已取消");
      return;
    }
  }

  if (config.hooks.prerelease) {
    runShell(root, config.hooks.prerelease);
  }

  const primary = config.allowBranch[0]!;
  runShell(root, `git fetch origin ${primary}`);
  runShell(root, `git checkout -b ${releaseBranch} origin/${primary}`);

  const touched = writeProjectVersion(config, newVer);
  const addFiles = [...touched];

  if (config.changelog) {
    bumpChangelog({
      root,
      file: config.changelog.file,
      fromVer: curVer,
      toVer: newVer,
      tagPrefix: config.tagPrefix,
      githubRepo: config.changelog.githubRepo,
    });
    addFiles.push(config.changelog.file);
    logInfo(`已更新 ${touched.join("、")}、${config.changelog.file}`);
  } else {
    logInfo(`已更新 ${touched.join("、")}`);
  }

  const msg = config.commitMessage.replaceAll("{{version}}", newVer);
  runShell(root, `git add ${addFiles.map((f) => JSON.stringify(f)).join(" ")}`);
  runShell(root, `git commit -m ${JSON.stringify(msg)}`);
  runShell(root, `git push -u origin ${releaseBranch}`);

  if (config.hooks.postrelease) {
    runShell(root, config.hooks.postrelease);
  }

  logInfo(`完成：分支 ${releaseBranch}，版本 ${newVer}`);
  console.log(`\n合并到 ${primary} 后，在本机执行: vet pub`);
}

export function registerReleaseCommand(program: Command): void {
  program
    .command("release")
    .description("Create a release branch and bump version (.vetcli.cjs)")
    .argument("[bump]", "patch | minor | major | x.y.z")
    .action(async (bump?: string) => {
      try {
        await runRelease(bump);
      } catch (err) {
        fail(err instanceof Error ? err.message : String(err));
      }
    });
}
