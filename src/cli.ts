import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Command } from "commander";
import { registerInitCommand } from "./commands/init.js";
import { registerPubCommand } from "./commands/pub.js";
import { registerReleaseCommand } from "./commands/release.js";

function packageVersion(): string {
  try {
    const pkgPath = join(dirname(fileURLToPath(import.meta.url)), "../package.json");
    const pkg = JSON.parse(readFileSync(pkgPath, "utf-8")) as { version?: string };
    return pkg.version ?? "0.0.0";
  } catch {
    return "0.0.0";
  }
}

export async function runCli(argv: string[]): Promise<void> {
  const program = new Command();
  program
    .name("vet")
    .description("Visual E2E CLI — scaffold, release, and publish")
    .version(packageVersion());

  registerInitCommand(program);
  registerReleaseCommand(program);
  registerPubCommand(program);

  await program.parseAsync(argv);
}
