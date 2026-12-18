import { describe, expect, test } from "bun:test";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import type {
  ParsedPath,
  ProgramRequest,
  ProgramResult,
  ProgramsCapability,
} from "agent-cli-kernel";
import { contractFor } from "agent-cli-kernel";
import {
  createLossRunCache,
  defaultLossDeadlines,
} from "../src/copy-home/ancestry.ts";
import { copyHomeCauses, createCopyHomeCheck } from "../src/copy-home/check.ts";
import { createGitRunner } from "../src/copy-home/git.ts";
import { readCopyGitConfig } from "../src/copy-home/git-config.ts";
import { readCopyRefsAndStash } from "../src/copy-home/git-refs.ts";
import { loadHomes } from "../src/copy-home/homes.ts";
import { loadLeases } from "../src/copy-home/leases.ts";
import { assessLoss } from "../src/copy-home/loss.ts";
import { runCopyHomeCheck } from "../src/copy-home/scan.ts";
import {
  initFixtureRepo,
  runFixtureGit,
} from "./support/copy-home-loss-fixture.ts";
import { testFolder } from "./support/test-folder.ts";

const testContract = contractFor({
  cli: "agent-engineering",
  commands: [createCopyHomeCheck(() => envExecutable)],
  causes: copyHomeCauses,
  installedAddons: ["programs"],
});

const resolvedEnv = Bun.which("env");
if (resolvedEnv === null) {
  throw new Error("env executable not found on PATH");
}
const envExecutable: ParsedPath = testContract.boundary.path(resolvedEnv);

function makeRealProgramsCapability(): ProgramsCapability {
  const inspect = (request: ProgramRequest): Promise<ProgramResult> => {
    const proc = Bun.spawnSync([request.executable, ...request.args], {
      stdin: request.input ?? "ignore",
      stdout: "pipe",
      stderr: "pipe",
      timeout: request.timeoutMilliseconds,
      killSignal: "SIGKILL",
    });
    return Promise.resolve({
      stdout: proc.stdout.toString(),
      stderr: proc.stderr.toString(),
      exitCode: proc.exitCode,
      terminationConfirmed: true,
      outputTruncated: false,
    });
  };
  return Object.freeze({
    inspect,
    supplied: inspect,
    domain() {
      throw new Error("domain capability not used in copy-home check");
    },
  });
}

describe("copy-home error messages and non-absent refusals", () => {
  test("readCopyRefsAndStash includes POSIX error codes for unreadable loose refs and refs directories", () => {
    const sandbox = realpathSync.native(testFolder("copy-home-refs-code-"));
    const repoDir = join(sandbox, "repo");
    const gitDir = join(repoDir, ".git");
    const refsDir = join(gitDir, "refs");
    const headsDir = join(refsDir, "heads");
    const mainRef = join(headsDir, "main");
    try {
      initFixtureRepo(repoDir);
      const dirs = { gitDir, commonDir: gitDir };

      chmodSync(mainRef, 0o000);
      const unreadFile = readCopyRefsAndStash(dirs);
      expect(unreadFile).toEqual({
        ok: false,
        reason: "cannot read loose ref (EACCES)",
      });
      chmodSync(mainRef, 0o644);

      chmodSync(headsDir, 0o444);
      const unstatEntry = readCopyRefsAndStash(dirs);
      expect(unstatEntry).toEqual({
        ok: false,
        reason: "cannot read loose ref (EACCES)",
      });
      chmodSync(headsDir, 0o755);

      chmodSync(headsDir, 0o000);
      const unreadDir = readCopyRefsAndStash(dirs);
      expect(unreadDir).toEqual({
        ok: false,
        reason: "cannot read loose refs directory (EACCES)",
      });
    } finally {
      if (existsSync(refsDir)) chmodSync(refsDir, 0o755);
      if (existsSync(headsDir)) chmodSync(headsDir, 0o755);
      if (existsSync(mainRef)) chmodSync(mainRef, 0o644);
      rmSync(sandbox, { recursive: true, force: true });
    }
  });

  test("runCopyHomeCheck includes (ENOENT) when a registered worktree is missing on disk", async () => {
    const sandbox = realpathSync.native(testFolder("copy-home-dangling-code-"));
    try {
      const reposDir = join(sandbox, "repos");
      mkdirSync(reposDir, { recursive: true });
      const mainRepo = join(reposDir, "main-repo");
      initFixtureRepo(mainRepo);
      const wtDir = join(mainRepo, ".worktrees", "gone-wt");
      runFixtureGit(mainRepo, [
        "worktree",
        "add",
        "--quiet",
        "-b",
        "gone-branch",
        wtDir,
      ]);
      rmSync(wtDir, { recursive: true, force: true });

      const homesFile = join(sandbox, "homes.json");
      writeFileSync(
        homesFile,
        `${JSON.stringify({
          version: 1,
          repositories: [reposDir],
          noCopy: [],
          throwaway: [],
          mirror: [],
          toolOwned: [],
          exceptions: [],
        })}\n`,
      );

      const outcome = await runCopyHomeCheck({
        homesPath: homesFile,
        checkRemote: false,
        programs: makeRealProgramsCapability(),
        envExecutable,
      });
      expect(outcome.ok).toBe(true);
      if (!outcome.ok) return;

      const dangling = outcome.report.findings.find(
        (finding) => finding.kind === "dangling-registration",
      );
      expect(dangling).toBeDefined();
      expect(dangling?.reason).toContain("missing on disk (ENOENT)");
    } finally {
      rmSync(sandbox, { recursive: true, force: true });
    }
  });

  test("assessLoss includes (EACCES) for unreadable sibling directories and entries in a throwaway unit", async () => {
    const sandbox = realpathSync.native(testFolder("copy-home-loss-code-"));
    const throwawayRoot = join(sandbox, "throwaway");
    const unitDir = join(throwawayRoot, "unit-1");
    const copyDir = join(unitDir, "node_modules");
    const siblingDir = join(unitDir, "blocked");
    const siblingFile = join(siblingDir, "note.txt");
    try {
      mkdirSync(copyDir, { recursive: true });
      mkdirSync(siblingDir, { recursive: true });
      writeFileSync(siblingFile, "draft\n");

      const git = createGitRunner(makeRealProgramsCapability(), envExecutable);

      chmodSync(siblingDir, 0o000);
      const unreadDirLoss = await assessLoss({
        copyPath: copyDir,
        kind: "node-modules",
        throwawayRoot,
        allCopyPaths: [copyDir],
        leases: { ok: true, claims: [] },
        checkRemote: false,
        git,
        cache: createLossRunCache(),
        deadlines: defaultLossDeadlines,
      });
      expect(unreadDirLoss.verdict).toBe("unknown");
      expect(unreadDirLoss.reasons).toContain(
        `other file in unit outside copy: ${siblingDir} (EACCES)`,
      );

      chmodSync(siblingDir, 0o444);
      const unstatChildLoss = await assessLoss({
        copyPath: copyDir,
        kind: "node-modules",
        throwawayRoot,
        allCopyPaths: [copyDir],
        leases: { ok: true, claims: [] },
        checkRemote: false,
        git,
        cache: createLossRunCache(),
        deadlines: defaultLossDeadlines,
      });
      expect(unstatChildLoss.verdict).toBe("unknown");
      expect(unstatChildLoss.reasons).toContain(
        `other file in unit outside copy: ${siblingFile} (EACCES)`,
      );
    } finally {
      if (existsSync(siblingDir)) chmodSync(siblingDir, 0o755);
      rmSync(sandbox, { recursive: true, force: true });
    }
  });

  test("loadHomes includes JSON parse detail when homes.json is malformed", () => {
    const sandbox = realpathSync.native(testFolder("copy-home-homes-json-"));
    try {
      const homesFile = join(sandbox, "homes.json");
      writeFileSync(homesFile, "{invalid\n");
      const loaded = loadHomes(homesFile);
      expect(loaded.ok).toBe(false);
      if (loaded.ok) return;
      const prefix = `Invalid JSON in homes file ${homesFile}: `;
      expect(loaded.message.startsWith(prefix)).toBe(true);
      expect(loaded.message.slice(prefix.length).trim().length).toBeGreaterThan(
        0,
      );
    } finally {
      rmSync(sandbox, { recursive: true, force: true });
    }
  });

  test("loadLeases includes JSON parse detail when lease.json is malformed", () => {
    const sandbox = realpathSync.native(testFolder("copy-home-leases-json-"));
    const prevState = process.env.XDG_STATE_HOME;
    try {
      const stateDir = join(sandbox, "state");
      const coordDir = join(
        stateDir,
        "my-agent-dojo",
        "agent-coordination",
        "personal",
        "coordinators",
        "bad-json",
      );
      mkdirSync(coordDir, { recursive: true });
      const leaseFile = join(coordDir, "lease.json");
      writeFileSync(leaseFile, "{invalid\n");
      process.env.XDG_STATE_HOME = stateDir;

      const loaded = loadLeases();
      expect(loaded.ok).toBe(false);
      if (loaded.ok) return;
      const prefix = `Malformed JSON in lease ${leaseFile}: `;
      expect(loaded.reason.startsWith(prefix)).toBe(true);
      expect(loaded.reason.slice(prefix.length).trim().length).toBeGreaterThan(
        0,
      );
    } finally {
      if (prevState === undefined) delete process.env.XDG_STATE_HOME;
      else process.env.XDG_STATE_HOME = prevState;
      rmSync(sandbox, { recursive: true, force: true });
    }
  });

  test("readCopyGitConfig refuses non-ENOENT global git config read errors while skipping missing config", () => {
    const sandbox = realpathSync.native(testFolder("copy-home-global-cfg-"));
    const prevGlobal = process.env.GIT_CONFIG_GLOBAL;
    const unreadableFile = join(sandbox, "unreadable-gitconfig");
    try {
      const repoDir = join(sandbox, "repo");
      initFixtureRepo(repoDir);
      const dirs = {
        gitDir: join(repoDir, ".git"),
        commonDir: join(repoDir, ".git"),
      };

      process.env.GIT_CONFIG_GLOBAL = join(sandbox, "missing-gitconfig");
      const missingResult = readCopyGitConfig(dirs);
      expect(missingResult.ok).toBe(true);

      const dirAsConfig = join(sandbox, "dir-as-gitconfig");
      mkdirSync(dirAsConfig, { recursive: true });
      process.env.GIT_CONFIG_GLOBAL = dirAsConfig;
      const isDirResult = readCopyGitConfig(dirs);
      expect(isDirResult).toEqual({
        ok: false,
        reason: "cannot read global git config",
      });

      writeFileSync(unreadableFile, "[user]\n\tname = test\n");
      chmodSync(unreadableFile, 0o000);
      process.env.GIT_CONFIG_GLOBAL = unreadableFile;
      const eaccesResult = readCopyGitConfig(dirs);
      expect(eaccesResult).toEqual({
        ok: false,
        reason: "cannot read global git config",
      });
    } finally {
      if (existsSync(unreadableFile)) chmodSync(unreadableFile, 0o644);
      if (prevGlobal === undefined) delete process.env.GIT_CONFIG_GLOBAL;
      else process.env.GIT_CONFIG_GLOBAL = prevGlobal;
      rmSync(sandbox, { recursive: true, force: true });
    }
  });

  test("loadLeases refuses non-ENOENT/ENOTDIR lease path resolution errors (ELOOP) while accepting missing paths", () => {
    const sandbox = realpathSync.native(testFolder("copy-home-leases-eloop-"));
    const prevState = process.env.XDG_STATE_HOME;
    try {
      const stateDir = join(sandbox, "state");
      const coordDir = join(
        stateDir,
        "my-agent-dojo",
        "agent-coordination",
        "personal",
        "coordinators",
        "loop-test",
      );
      mkdirSync(coordDir, { recursive: true });
      const leaseFile = join(coordDir, "lease.json");
      process.env.XDG_STATE_HOME = stateDir;

      const missingPath = join(sandbox, "does-not-exist");
      writeFileSync(
        leaseFile,
        `${JSON.stringify({ status: "active", worktrees: [{ path: missingPath }] })}\n`,
      );
      const missingResult = loadLeases();
      expect(missingResult.ok).toBe(true);
      if (missingResult.ok) {
        expect(missingResult.claims).toEqual([
          {
            coordinator: "personal/loop-test",
            status: "active",
            path: missingPath,
          },
        ]);
      }

      const loopA = join(sandbox, "loop-a");
      const loopB = join(sandbox, "loop-b");
      symlinkSync(loopB, loopA);
      symlinkSync(loopA, loopB);
      writeFileSync(
        leaseFile,
        `${JSON.stringify({ status: "active", worktrees: [{ path: loopA }] })}\n`,
      );
      const loopResult = loadLeases();
      expect(loopResult.ok).toBe(false);
      if (!loopResult.ok) {
        expect(loopResult.reason).toContain("(ELOOP)");
      }
    } finally {
      if (prevState === undefined) delete process.env.XDG_STATE_HOME;
      else process.env.XDG_STATE_HOME = prevState;
      rmSync(sandbox, { recursive: true, force: true });
    }
  });
});
