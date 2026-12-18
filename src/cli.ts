import { runProcess } from "agent-cli-kernel";
import { programsAddon } from "agent-cli-kernel/addons/programs";
import { contract } from "./commands.ts";

if (import.meta.main) {
  await runProcess(contract, {
    addons: { programs: programsAddon() },
  })(process.argv.slice(2));
}
