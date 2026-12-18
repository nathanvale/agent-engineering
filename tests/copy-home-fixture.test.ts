import { describe, expect, setDefaultTimeout, test } from "bun:test";
import { existsSync, rmSync, watch } from "node:fs";
import { join } from "node:path";
import { runChildAndWait, startChild } from "../scripts/process-runner.ts";
import { boundedWait } from "./support/bounded-wait.ts";
import { fixtureScriptPath } from "./support/copy-home-fixture.ts";
import { shouldSkipLoopback } from "./support/loopback-connect-probe.ts";
import { testFolder } from "./support/test-folder.ts";

setDefaultTimeout(30_000);

const skipLoopback = await shouldSkipLoopback();

type WaitEntryOutcome = "seen" | "exited";

function findFixtureDaemonPids(folder: string): readonly number[] {
  const remotesMarker = `--base-path=${join(folder, "remotes")}`;
  const psRun = runChildAndWait(["ps", "-eo", "pid=,args="], {
    limitMilliseconds: 5_000,
    outputLimitBytes: 1_000_000,
  });
  if (psRun.kind !== "exited" || psRun.exitCode !== 0) {
    throw new Error(
      `ps failed while checking for leaked git-daemon processes: ${psRun.stderr}`,
    );
  }
  const pids: number[] = [];
  for (const line of psRun.stdout.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed.includes("git-daemon") || !trimmed.includes(remotesMarker)) {
      continue;
    }
    const spaceIndex = trimmed.indexOf(" ");
    const pidText = spaceIndex === -1 ? trimmed : trimmed.slice(0, spaceIndex);
    const pid = Number(pidText);
    if (Number.isSafeInteger(pid) && pid > 0) {
      pids.push(pid);
    }
  }
  return pids;
}

function stopLeakedPid(pid: number): void {
  try {
    process.kill(pid, "SIGKILL");
  } catch (error) {
    if (Reflect.get(Object(error), "code") !== "ESRCH") {
      throw error;
    }
  }
}

async function waitForFixtureEntry(
  folder: string,
  entryName: string,
  childFinished: Promise<unknown>,
): Promise<WaitEntryOutcome> {
  const targetPath = join(folder, entryName);
  const seen = Promise.withResolvers<WaitEntryOutcome>();
  const watcher = watch(folder, (_event, filename) => {
    if (filename === entryName || existsSync(targetPath)) {
      seen.resolve("seen");
    }
  });
  try {
    if (existsSync(targetPath)) {
      return "seen";
    }
    return await boundedWait(
      [seen.promise, childFinished.then((): WaitEntryOutcome => "exited")],
      {
        limitMilliseconds: 10_000,
        what: `fixture entry ${entryName} in ${folder}`,
      },
    );
  } finally {
    watcher.close();
  }
}

const interruptCases: readonly {
  readonly signal: "SIGINT" | "SIGTERM";
  readonly expectedExitCode: number;
  readonly watchEntry: "case06-prep" | "daemon.pid";
  readonly phaseLabel: string;
}[] = [
  {
    signal: "SIGINT",
    expectedExitCode: 130,
    watchEntry: "case06-prep",
    phaseLabel: "before daemon.pid is written",
  },
  {
    signal: "SIGTERM",
    expectedExitCode: 143,
    watchEntry: "case06-prep",
    phaseLabel: "before daemon.pid is written",
  },
  {
    signal: "SIGINT",
    expectedExitCode: 130,
    watchEntry: "daemon.pid",
    phaseLabel: "after daemon.pid is written",
  },
];

describe("copy-home fixture interrupt handling", () => {
  for (const {
    signal,
    expectedExitCode,
    watchEntry,
    phaseLabel,
  } of interruptCases) {
    test.skipIf(skipLoopback)(
      `stops the --loss build on ${signal} ${phaseLabel}, exits ${String(expectedExitCode)}, skips the command, and leaves no git-daemon [skip: needs loopback]`,
      async () => {
        const folder = testFolder("copy-home-interrupt-");
        const markerDir = testFolder("copy-home-marker-");
        const markerFile = join(markerDir, "command-ran");
        const child = startChild(
          [
            process.execPath,
            fixtureScriptPath,
            folder,
            "--loss",
            "--",
            "touch",
            markerFile,
          ],
          { limitMilliseconds: 20_000 },
        );

        try {
          const observed = await waitForFixtureEntry(
            folder,
            watchEntry,
            child.finished,
          );
          expect(observed).toBe("seen");

          child.signal(signal);

          const finished = await boundedWait([child.finished], {
            limitMilliseconds: 15_000,
            what: `copy-home-fixture exit after ${signal}`,
          });

          expect(finished.kind).toBe("exited");
          if (finished.kind !== "exited") {
            return;
          }

          const output = `${finished.stderr}${finished.stdout}`;
          expect(finished.exitCode, output).toBe(expectedExitCode);
          expect(existsSync(markerFile)).toBe(false);
          expect(existsSync(folder)).toBe(false);
          expect(findFixtureDaemonPids(folder)).toEqual([]);
        } finally {
          child.stop();
          await child.finished;
          for (const pid of findFixtureDaemonPids(folder)) {
            stopLeakedPid(pid);
          }
          rmSync(folder, { recursive: true, force: true });
          rmSync(markerDir, { recursive: true, force: true });
        }
      },
    );
  }
});
