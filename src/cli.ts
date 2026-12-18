import { contractFor, runProcess } from "agent-cli-kernel";
import { programsAddon } from "agent-cli-kernel/addons/programs";
import { commands, resolveEnvExecutable } from "./commands.ts";
import { copyHomeCauses } from "./copy-home/check.ts";

const contract = contractFor({
  cli: "agent-engineering",
  commands,
  causes: copyHomeCauses,
  installedAddons: ["programs"],
});

resolveEnvExecutable(contract.boundary);

if (import.meta.main) {
  await runProcess(contract, {
    addons: { programs: programsAddon() },
  })(process.argv.slice(2));
}
