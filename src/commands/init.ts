import type { Command } from "commander";
import { initToolCommand } from "./init-tool.js";

export function registerInitCommand(program: Command): void {
  const init = program
    .command("init")
    .description("Initialize a project from a Visual E2E template");

  init
    .command("tool")
    .description("Initialize a tool project in the current (or target) directory")
    .argument("[dir]", "Target directory (default: current directory)")
    .option("--id <id>", "Tool id (kebab-case)")
    .option("--name <name>", "Display name")
    .option("--description <text>", "Tool description")
    .option("--author <name>", "Author / member display name")
    .option("--tool-version <semver>", "Initial tool version", "1.0.0")
    .option("--port <n>", "Preferred production port")
    .option("--template-ref <ref>", "Git ref of visual-e2e-tool-template", "master")
    .option("--template-path <path>", "Use a local template directory instead of GitHub")
    .option("--template-url <url>", "Override template git/archive URL")
    .option("--force", "Allow non-empty target directory", false)
    .option("--yes", "Skip interactive prompts when required flags are set", false)
    .option("--skip-install", "Skip npm install after scaffolding", false)
    .action(async (dir: string | undefined, options) => {
      await initToolCommand({
        dir,
        id: options.id,
        name: options.name,
        description: options.description,
        author: options.author,
        version: options.toolVersion,
        port: options.port ? Number(options.port) : undefined,
        templateRef: options.templateRef,
        templatePath: options.templatePath,
        templateUrl: options.templateUrl,
        force: Boolean(options.force),
        yes: Boolean(options.yes),
        skipInstall: Boolean(options.skipInstall),
      });
    });
}
