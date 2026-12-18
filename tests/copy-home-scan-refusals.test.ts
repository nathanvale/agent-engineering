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
import { copyHomeCauses, createCopyHomeCheck } from "../src/copy-home/check.ts";
import { createGitRunner } from "../src/copy-home/git.ts";
import { resolveGitDirs } from "../src/copy-home/git-config.ts";
import type { Finding } from "../src/copy-home/rules.ts";
import { runCopyHomeCheck } from "../src/copy-home/scan.ts";
import { walkAllTargets } from "../src/copy-home/walk.ts";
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

function makeThrowingProgramsCapability(message: string): ProgramsCapability {
  const inspect = (): Promise<ProgramResult> =>
    Promise.reject(new Error(message));
  return Object.freeze({
    inspect,
    supplied: inspect,
    domain() {
      throw new Error("domain capability not used in copy-home check");
    },
  });
}

describe("copy-home error propagation without swallowed catches", () => {
  test("walkAllTargets reports scan-incomplete (EACCES) when lstat fails during copy-kind detection", () => {
    const sandbox = realpathSync.native(testFolder("copy-home-walk-lstat-"));
    const targetDir = join(sandbox, "target");
    const unreadableExecDir = join(targetDir, "no-search");
    const dotGitDir = join(unreadableExecDir, ".git");
    try {
      mkdirSync(dotGitDir, { recursive: true });
      chmodSync(unreadableExecDir, 0o444);

      const findings: Finding[] = [];
      walkAllTargets([targetDir], findings);

      expect(findings).toContainEqual({
        kind: "scan-incomplete",
        path: dotGitDir,
        reason: "Cannot stat path (EACCES).",
      });
    } finally {
      if (existsSync(unreadableExecDir)) chmodSync(unreadableExecDir, 0o755);
      rmSync(sandbox, { recursive: true, force: true });
    }
  });

  test.skipIf(process.platform === "darwin")(
    "runCopyHomeCheck reports scan-incomplete (EACCES) when a repository parent directory cannot be read [skip: macOS realpath refuses an unreadable folder first, as root resolution]",
    async () => {
      const sandbox = realpathSync.native(testFolder("copy-home-scan-parent-"));
      const reposDir = join(sandbox, "repos");
      try {
        mkdirSync(reposDir, { recursive: true });
        chmodSync(reposDir, 0o300);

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

        expect(outcome.report.complete).toBe(false);
        expect(outcome.report.findings).toContainEqual({
          kind: "scan-incomplete",
          path: reposDir,
          reason: "Cannot read repository parent (EACCES).",
        });
      } finally {
        if (existsSync(reposDir)) chmodSync(reposDir, 0o755);
        rmSync(sandbox, { recursive: true, force: true });
      }
    },
  );

  test("runCopyHomeCheck reports scan-incomplete (ELOOP) for a symlink loop in a repository parent while skipping ENOENT broken symlinks", async () => {
    const sandbox = realpathSync.native(testFolder("copy-home-scan-eloop-"));
    try {
      const reposDir = join(sandbox, "repos");
      mkdirSync(reposDir, { recursive: true });
      initFixtureRepo(join(reposDir, "valid-repo"));

      const brokenLink = join(reposDir, "broken-link");
      symlinkSync(join(sandbox, "missing-target"), brokenLink);

      const loopA = join(reposDir, "loop-a");
      const loopB = join(reposDir, "loop-b");
      symlinkSync(loopB, loopA);
      symlinkSync(loopA, loopB);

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

      expect(outcome.report.findings).toContainEqual({
        kind: "scan-incomplete",
        path: loopA,
        reason: "Cannot resolve path (ELOOP).",
      });
      expect(
        outcome.report.findings.some((finding) => finding.path === brokenLink),
      ).toBe(false);
    } finally {
      rmSync(sandbox, { recursive: true, force: true });
    }
  });

  test("runCopyHomeCheck reports scan-incomplete (ELOOP) when an exempt submodule path cannot be resolved while falling back on ENOENT", async () => {
    const sandbox = realpathSync.native(testFolder("copy-home-sub-eloop-"));
    try {
      const reposDir = join(sandbox, "repos");
      mkdirSync(reposDir, { recursive: true });
      const mainRepo = join(reposDir, "main-repo");
      const childRepo = join(sandbox, "child-repo");
      initFixtureRepo(mainRepo);
      initFixtureRepo(childRepo);
      const childHead = runFixtureGit(childRepo, ["rev-parse", "HEAD"]);

      writeFileSync(
        join(mainRepo, ".gitmodules"),
        [
          '[submodule "sub-missing"]',
          "\tpath = sub-missing",
          "\turl = https://example.invalid/missing.git",
          '[submodule "sub-loop"]',
          "\tpath = sub-loop",
          "\turl = https://example.invalid/loop.git",
          "",
        ].join("\n"),
      );
      runFixtureGit(mainRepo, [
        "update-index",
        "--add",
        "--cacheinfo",
        `160000,${childHead},sub-missing`,
      ]);
      runFixtureGit(mainRepo, [
        "update-index",
        "--add",
        "--cacheinfo",
        `160000,${childHead},sub-loop`,
      ]);

      const subLoop = join(mainRepo, "sub-loop");
      const subLoopOther = join(mainRepo, "sub-loop-other");
      symlinkSync(subLoopOther, subLoop);
      symlinkSync(subLoop, subLoopOther);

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

      expect(outcome.report.findings).toContainEqual({
        kind: "scan-incomplete",
        path: subLoop,
        reason: "Cannot resolve submodule path (ELOOP).",
      });
      expect(
        outcome.report.findings.some(
          (finding) => finding.path === join(mainRepo, "sub-missing"),
        ),
      ).toBe(false);
    } finally {
      rmSync(sandbox, { recursive: true, force: true });
    }
  });

  test("createGitRunner propagates execEnvGit spawn failures to every git method", async () => {
    const git = createGitRunner(
      makeThrowingProgramsCapability("spawn ENOENT"),
      envExecutable,
    );
    const sha = "a".repeat(40);

    const worktrees = await git.worktreeList("/nonexistent");
    expect(worktrees.ok).toBe(false);
    if (!worktrees.ok) expect(worktrees.reason).toContain("spawn ENOENT");

    const links = await git.stageGitlinks("/nonexistent");
    expect(links.ok).toBe(false);
    if (!links.ok) expect(links.reason).toContain("spawn ENOENT");

    const modules = await git.gitmodulesPaths(
      "/nonexistent",
      "/nonexistent/.gitmodules",
    );
    expect(modules.ok).toBe(false);
    if (!modules.ok) expect(modules.reason).toContain("spawn ENOENT");

    const remote = await git.lsRemoteShas("https://example.invalid/repo.git");
    expect(remote.ok).toBe(false);
    if (!remote.ok) expect(remote.reason).toContain("spawn ENOENT");

    const existing = await git.existingObjects("/nonexistent", [sha]);
    expect(existing.ok).toBe(false);
    if (!existing.ok) expect(existing.reason).toContain("spawn ENOENT");

    const peeled = await git.peelCommits("/nonexistent", [sha]);
    expect(peeled.ok).toBe(false);
    if (!peeled.ok) expect(peeled.reason).toContain("spawn ENOENT");

    const uncontained = await git.uncontainedShas("/nonexistent", [sha], []);
    expect(uncontained.ok).toBe(false);
    if (!uncontained.ok) expect(uncontained.reason).toContain("spawn ENOENT");
  });

  test("resolveGitDirs propagates commondir, worktree .git, and directory-check errors to callers", () => {
    const sandbox = realpathSync.native(testFolder("copy-home-gitdirs-err-"));
    const cloneDir = join(sandbox, "clone");
    const commondirFile = join(cloneDir, ".git", "commondir");
    const wtDir = join(sandbox, "worktree");
    const wtDotGit = join(wtDir, ".git");
    const noSearchClone = join(sandbox, "no-search-clone");
    try {
      initFixtureRepo(cloneDir);
      writeFileSync(commondirFile, "..\n");
      chmodSync(commondirFile, 0o000);
      const unreadCommondir = resolveGitDirs(cloneDir, "clone");
      expect(unreadCommondir.ok).toBe(false);
      if (!unreadCommondir.ok) {
        expect(unreadCommondir.reason).toContain("commondir");
        expect(unreadCommondir.reason).toContain("(EACCES)");
      }
      chmodSync(commondirFile, 0o644);

      writeFileSync(commondirFile, new Uint8Array([0xff, 0xfe]));
      const badUtf8Commondir = resolveGitDirs(cloneDir, "clone");
      expect(badUtf8Commondir.ok).toBe(false);
      if (!badUtf8Commondir.ok) {
        expect(badUtf8Commondir.reason).toContain(
          "commondir is not valid UTF-8",
        );
      }

      mkdirSync(wtDir, { recursive: true });
      writeFileSync(wtDotGit, "gitdir: /tmp/somewhere\n");
      chmodSync(wtDotGit, 0o000);
      const unreadWorktree = resolveGitDirs(wtDir, "worktree");
      expect(unreadWorktree.ok).toBe(false);
      if (!unreadWorktree.ok) {
        expect(unreadWorktree.reason).toContain(".git file");
        expect(unreadWorktree.reason).toContain("(EACCES)");
      }
      chmodSync(wtDotGit, 0o644);

      writeFileSync(wtDotGit, new Uint8Array([0xff, 0xfe]));
      const badUtf8Worktree = resolveGitDirs(wtDir, "worktree");
      expect(badUtf8Worktree.ok).toBe(false);
      if (!badUtf8Worktree.ok) {
        expect(badUtf8Worktree.reason).toContain(
          ".git file is not valid UTF-8",
        );
      }

      const missingClone = join(sandbox, "missing-clone");
      mkdirSync(missingClone, { recursive: true });
      const absentResult = resolveGitDirs(missingClone, "clone");
      expect(absentResult.ok).toBe(false);
      if (!absentResult.ok) {
        expect(absentResult.reason).toContain("is missing");
      }

      const symlinkClone = join(sandbox, "symlink-clone");
      mkdirSync(symlinkClone, { recursive: true });
      symlinkSync(join(cloneDir, ".git"), join(symlinkClone, ".git"));
      const symlinkResult = resolveGitDirs(symlinkClone, "clone");
      expect(symlinkResult.ok).toBe(false);
      if (!symlinkResult.ok) {
        expect(symlinkResult.reason).toContain("not a regular directory");
      }

      mkdirSync(join(noSearchClone, ".git"), { recursive: true });
      chmodSync(noSearchClone, 0o444);
      const eaccesDirResult = resolveGitDirs(noSearchClone, "clone");
      expect(eaccesDirResult.ok).toBe(false);
      if (!eaccesDirResult.ok) {
        expect(eaccesDirResult.reason).toContain("(EACCES)");
      }
    } finally {
      if (existsSync(commondirFile)) chmodSync(commondirFile, 0o644);
      if (existsSync(wtDotGit)) chmodSync(wtDotGit, 0o644);
      if (existsSync(noSearchClone)) chmodSync(noSearchClone, 0o755);
      rmSync(sandbox, { recursive: true, force: true });
    }
  });
});
