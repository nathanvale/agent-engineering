import { describe, expect, test } from "bun:test";
import { mkdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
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
import {
  readCopyGitConfig,
  resolveGitDirs,
} from "../src/copy-home/git-config.ts";
import { readCopyRefsAndStash } from "../src/copy-home/git-refs.ts";
import { loadHomes } from "../src/copy-home/homes.ts";
import { loadLeases } from "../src/copy-home/leases.ts";
import {
  initFixtureRepo,
  runFixtureGit,
} from "./support/copy-home-loss-fixture.ts";
import { testFolder } from "./support/test-folder.ts";

const invalidUtf8Cases: readonly {
  readonly label: string;
  readonly bytes: Uint8Array;
}[] = [
  { label: "lone continuation byte", bytes: new Uint8Array([0x80]) },
  { label: "invalid lead byte 0xff", bytes: new Uint8Array([0xff, 0xfe]) },
  { label: "truncated two-byte sequence", bytes: new Uint8Array([0xc3]) },
  { label: "overlong slash encoding", bytes: new Uint8Array([0xc0, 0xaf]) },
  {
    label: "encoded surrogate half",
    bytes: new Uint8Array([0xed, 0xa0, 0x80]),
  },
];

function joinBytes(parts: readonly Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

const encoder = new TextEncoder();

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

function runRealProgram(request: ProgramRequest): ProgramResult {
  const proc = Bun.spawnSync([request.executable, ...request.args], {
    stdin: request.input ?? "ignore",
    stdout: "pipe",
    stderr: "pipe",
    timeout: request.timeoutMilliseconds,
    killSignal: "SIGKILL",
  });
  return {
    stdout: proc.stdout.toString(),
    stderr: proc.stderr.toString(),
    exitCode: proc.exitCode,
    terminationConfirmed: true,
    outputTruncated: false,
  };
}

function makeProgramsCapability(): ProgramsCapability {
  const inspect = (request: ProgramRequest) =>
    Promise.resolve(runRealProgram(request));
  return Object.freeze({
    inspect,
    supplied: inspect,
    domain() {
      throw new Error("domain capability not used in copy-home check");
    },
  });
}

describe("copy-home strict UTF-8 reads and NUL-delimited gitlink listing", () => {
  test("loadHomes refuses every invalid UTF-8 byte sequence in homes.json", () => {
    const sandbox = realpathSync.native(testFolder("copy-home-utf8-homes-"));
    try {
      const reposDir = join(sandbox, "repos");
      mkdirSync(reposDir, { recursive: true });
      for (const [index, sample] of invalidUtf8Cases.entries()) {
        const homesFile = join(sandbox, `homes-${String(index)}.json`);
        const prefix = encoder.encode(
          `{"version":1,"repositories":[${JSON.stringify(reposDir)}],"noCopy":[],"throwaway":[],"mirror":[],"toolOwned":[],"exceptions":[{"path":${JSON.stringify(reposDir)},"reason":"bad-`,
        );
        const suffix = encoder.encode('"}]}\n');
        writeFileSync(homesFile, joinBytes([prefix, sample.bytes, suffix]));
        const loaded = loadHomes(homesFile);
        expect(loaded.ok, sample.label).toBe(false);
        if (!loaded.ok) {
          expect(loaded.message, sample.label).toContain("UTF-8");
        }
      }
    } finally {
      rmSync(sandbox, { recursive: true, force: true });
    }
  });

  test("loadLeases refuses every invalid UTF-8 byte sequence in lease.json", () => {
    const sandbox = realpathSync.native(testFolder("copy-home-utf8-leases-"));
    const prevState = process.env.XDG_STATE_HOME;
    try {
      const stateDir = join(sandbox, "state");
      const coordDir = join(
        stateDir,
        "my-agent-dojo",
        "agent-coordination",
        "personal",
        "coordinators",
        "bad-utf8",
      );
      mkdirSync(coordDir, { recursive: true });
      process.env.XDG_STATE_HOME = stateDir;
      for (const sample of invalidUtf8Cases) {
        const leaseFile = join(coordDir, "lease.json");
        const prefix = encoder.encode(
          '{"status":"active","worktrees":[{"path":"/tmp/wt-',
        );
        const suffix = encoder.encode('"}]}\n');
        writeFileSync(leaseFile, joinBytes([prefix, sample.bytes, suffix]));
        const loaded = loadLeases();
        expect(loaded.ok, sample.label).toBe(false);
        if (!loaded.ok) {
          expect(loaded.reason, sample.label).toContain("UTF-8");
        }
      }
    } finally {
      if (prevState === undefined) delete process.env.XDG_STATE_HOME;
      else process.env.XDG_STATE_HOME = prevState;
      rmSync(sandbox, { recursive: true, force: true });
    }
  });

  test("readCopyGitConfig refuses invalid UTF-8 in repository and global git config", () => {
    const sandbox = realpathSync.native(testFolder("copy-home-utf8-config-"));
    const prevGlobal = process.env.GIT_CONFIG_GLOBAL;
    try {
      const repoDir = join(sandbox, "repo");
      initFixtureRepo(repoDir);
      const resolved = resolveGitDirs(repoDir, "clone");
      expect(resolved.ok).toBe(true);
      if (!resolved.ok) throw new Error("Expected resolved git dirs");
      const { dirs } = resolved;

      const globalBad = join(sandbox, "global-bad");
      process.env.GIT_CONFIG_GLOBAL = globalBad;
      for (const sample of invalidUtf8Cases) {
        writeFileSync(
          globalBad,
          joinBytes([
            encoder.encode(
              '[url "https://example.invalid/"]\n\tinsteadOf = x-',
            ),
            sample.bytes,
            encoder.encode("\n"),
          ]),
        );
        const globalResult = readCopyGitConfig(dirs);
        expect(globalResult.ok, `global: ${sample.label}`).toBe(false);
      }

      process.env.GIT_CONFIG_GLOBAL = "/dev/null";
      const configPath = join(dirs.commonDir, "config");
      for (const sample of invalidUtf8Cases) {
        writeFileSync(
          configPath,
          joinBytes([
            encoder.encode(
              '[remote "origin"]\n\turl = https://example.invalid/',
            ),
            sample.bytes,
            encoder.encode("\n"),
          ]),
        );
        const repoResult = readCopyGitConfig(dirs);
        expect(repoResult.ok, `repo: ${sample.label}`).toBe(false);
      }
    } finally {
      if (prevGlobal === undefined) delete process.env.GIT_CONFIG_GLOBAL;
      else process.env.GIT_CONFIG_GLOBAL = prevGlobal;
      rmSync(sandbox, { recursive: true, force: true });
    }
  });

  test("readCopyRefsAndStash refuses invalid UTF-8 in packed-refs and loose refs", () => {
    const sandbox = realpathSync.native(testFolder("copy-home-utf8-refs-"));
    try {
      const repoDir = join(sandbox, "repo");
      initFixtureRepo(repoDir);
      const resolved = resolveGitDirs(repoDir, "clone");
      expect(resolved.ok).toBe(true);
      if (!resolved.ok) throw new Error("Expected resolved git dirs");
      const { dirs } = resolved;

      const packedPath = join(dirs.commonDir, "packed-refs");
      for (const sample of invalidUtf8Cases) {
        writeFileSync(
          packedPath,
          joinBytes([
            encoder.encode("# pack-refs with: peeled\n"),
            sample.bytes,
            encoder.encode("\n"),
          ]),
        );
        const packedResult = readCopyRefsAndStash(dirs);
        expect(packedResult.ok, `packed-refs: ${sample.label}`).toBe(false);
      }
      rmSync(packedPath, { force: true });

      const badRef = join(dirs.commonDir, "refs", "heads", "bad-utf8");
      for (const sample of invalidUtf8Cases) {
        writeFileSync(badRef, joinBytes([sample.bytes, encoder.encode("\n")]));
        const looseResult = readCopyRefsAndStash(dirs);
        expect(looseResult.ok, `loose-ref: ${sample.label}`).toBe(false);
      }
    } finally {
      rmSync(sandbox, { recursive: true, force: true });
    }
  });

  test("stageGitlinks returns unquoted non-ASCII submodule paths via NUL-delimited ls-files", async () => {
    const sandbox = realpathSync.native(testFolder("copy-home-gitlink-nul-"));
    try {
      const parentRepo = join(sandbox, "parent");
      const childRepo = join(sandbox, "child");
      initFixtureRepo(parentRepo);
      initFixtureRepo(childRepo);
      const childHead = runFixtureGit(childRepo, ["rev-parse", "HEAD"]);
      const subName = "sub-café";
      runFixtureGit(parentRepo, [
        "update-index",
        "--add",
        "--cacheinfo",
        `160000,${childHead},${subName}`,
      ]);

      const git = createGitRunner(makeProgramsCapability(), envExecutable);
      const links = await git.stageGitlinks(parentRepo);
      expect(links.ok).toBe(true);
      if (links.ok) {
        expect([...links.paths]).toContain(subName);
      }
    } finally {
      rmSync(sandbox, { recursive: true, force: true });
    }
  });
});
