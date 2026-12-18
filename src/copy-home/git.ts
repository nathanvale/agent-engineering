import type {
  ParsedPath,
  ProgramResult,
  ProgramsCapability,
} from "agent-cli-kernel";
import { gitPathList } from "../../scripts/branch-changes.ts";
import {
  parseCatFileBatchCheck,
  parseGitmodulesPaths,
  parseLsRemoteShas,
  parsePeelCommits,
  parseRevListShas,
  parseStageGitlinks,
  parseWorktreePorcelain,
  type WorktreeEntry,
} from "./rules.ts";

const localGitTimeoutMs = 10_000;
const remoteGitTimeoutMs = 20_000;
const outputLimitBytes = 2_097_152;
const shutdownMs = 1_000;
const filesystemRoot = "/";

const isolatedGitEnvArgs = [
  "-u",
  "GIT_DIR",
  "-u",
  "GIT_WORK_TREE",
  "-u",
  "GIT_COMMON_DIR",
  "-u",
  "GIT_INDEX_FILE",
  "-u",
  "GIT_CONFIG_PARAMETERS",
  "-u",
  "GIT_CONFIG_COUNT",
  "GIT_OPTIONAL_LOCKS=0",
  "GIT_TERMINAL_PROMPT=0",
  "GIT_CONFIG_NOSYSTEM=1",
  "GIT_CONFIG_GLOBAL=/dev/null",
  "GIT_SSH_COMMAND=ssh -o BatchMode=yes",
  "GIT_ASKPASS=",
  "SSH_ASKPASS=",
  "GIT_EXTERNAL_DIFF=",
  "GIT_NO_LAZY_FETCH=1",
] as const;

const noRepoGitEnvArgs = [
  ...isolatedGitEnvArgs,
  `GIT_CEILING_DIRECTORIES=${filesystemRoot}`,
] as const;

const safeGitConfigArgs = [
  "-c",
  "core.fsmonitor=false",
  "-c",
  "core.untrackedCache=false",
  "-c",
  "core.hooksPath=/dev/null",
  "-c",
  "credential.helper=",
  "-c",
  "core.sshCommand=ssh -o BatchMode=yes",
  "-c",
  "core.askPass=",
  "-c",
  "core.gitproxy=",
  "-c",
  "diff.external=",
  "-c",
  "core.pager=cat",
  "-c",
  "maintenance.auto=false",
  "-c",
  "gc.auto=0",
  "-c",
  "protocol.ext.allow=never",
] as const;

export type LsRemoteResult =
  | { readonly ok: true; readonly shas: readonly string[] }
  | { readonly ok: false; readonly reason: string };

type ExistingObjectsResult =
  | {
      readonly ok: true;
      readonly present: readonly string[];
      readonly anyMissing: boolean;
    }
  | { readonly ok: false; readonly reason: string };

export type PeelCommitsResult =
  | { readonly ok: true; readonly peeled: ReadonlyMap<string, string> }
  | { readonly ok: false; readonly reason: string };

export type UncontainedShasResult =
  | { readonly ok: true; readonly uncontained: ReadonlySet<string> }
  | { readonly ok: false; readonly reason: string };

type WorktreeListResult =
  | { readonly ok: true; readonly entries: readonly WorktreeEntry[] }
  | { readonly ok: false; readonly reason: string };

type StageGitlinksResult =
  | { readonly ok: true; readonly paths: ReadonlySet<string> }
  | { readonly ok: false; readonly reason: string };

type GitmodulesPathsResult =
  | { readonly ok: true; readonly paths: readonly string[] }
  | { readonly ok: false; readonly reason: string };

export type GitRunner = {
  readonly worktreeList: (repoPath: string) => Promise<WorktreeListResult>;
  readonly stageGitlinks: (repoPath: string) => Promise<StageGitlinksResult>;
  readonly gitmodulesPaths: (
    repoPath: string,
    filePath: string,
  ) => Promise<GitmodulesPathsResult>;
  readonly lsRemoteShas: (effectiveUrl: string) => Promise<LsRemoteResult>;
  readonly existingObjects: (
    gitDir: string,
    shas: readonly string[],
  ) => Promise<ExistingObjectsResult>;
  readonly peelCommits: (
    gitDir: string,
    shas: readonly string[],
  ) => Promise<PeelCommitsResult>;
  readonly uncontainedShas: (
    gitDir: string,
    localShas: readonly string[],
    excludeTips: readonly string[],
  ) => Promise<UncontainedShasResult>;
};

const utf8Encoder = new TextEncoder();

type ExecGitResult =
  | { readonly ok: true; readonly result: ProgramResult }
  | { readonly ok: false; readonly reason: string };

export function createGitRunner(
  programs: ProgramsCapability,
  envExecutable: ParsedPath | undefined,
): GitRunner {
  const gitExecutable = Bun.which("git");

  async function execEnvGit(
    envArgs: readonly string[],
    gitArgs: readonly string[],
    timeoutMilliseconds = localGitTimeoutMs,
    input?: Uint8Array,
  ): Promise<ExecGitResult> {
    if (envExecutable === undefined || gitExecutable === null) {
      return { ok: false, reason: "git executable unavailable" };
    }
    try {
      const result = await programs.inspect({
        executable: envExecutable,
        args: [...envArgs, gitExecutable, "--no-optional-locks", ...gitArgs],
        ...(input !== undefined ? { input } : {}),
        timeoutMilliseconds,
        outputLimitBytes,
        shutdownMilliseconds: shutdownMs,
      });
      return { ok: true, result };
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      return { ok: false, reason: detail };
    }
  }

  async function execMainCheckoutGit(
    repoPath: string,
    args: readonly string[],
  ): Promise<ExecGitResult> {
    return execEnvGit(
      isolatedGitEnvArgs,
      ["-C", repoPath, ...safeGitConfigArgs, ...args],
      localGitTimeoutMs,
    );
  }

  async function execCatFileBatch(
    gitDir: string,
    batchArg: string,
    input: Uint8Array,
  ): Promise<
    | { readonly ok: true; readonly stdout: string }
    | { readonly ok: false; readonly reason: string }
  > {
    const res = await execEnvGit(
      [...noRepoGitEnvArgs, `GIT_DIR=${gitDir}`],
      ["-C", filesystemRoot, ...safeGitConfigArgs, "cat-file", batchArg],
      localGitTimeoutMs,
      input,
    );
    if (!res.ok) {
      return { ok: false, reason: `git cat-file failed: ${res.reason}` };
    }
    if (res.result.exitCode !== 0 || res.result.outputTruncated) {
      return { ok: false, reason: "git cat-file failed" };
    }
    return { ok: true, stdout: res.result.stdout };
  }

  return {
    async worktreeList(repoPath) {
      const res = await execMainCheckoutGit(repoPath, [
        "worktree",
        "list",
        "--porcelain",
      ]);
      if (!res.ok) {
        return {
          ok: false,
          reason: `git worktree list failed: ${res.reason}.`,
        };
      }
      if (res.result.exitCode !== 0) {
        return { ok: false, reason: "git worktree list failed." };
      }
      return { ok: true, entries: parseWorktreePorcelain(res.result.stdout) };
    },

    async stageGitlinks(repoPath) {
      let stagedArgs: readonly string[] | undefined;
      gitPathList(
        (...args) => {
          stagedArgs = args;
          return "";
        },
        ["ls-files", "--stage"],
      );
      if (stagedArgs === undefined) {
        return { ok: false, reason: "git ls-files arguments unavailable." };
      }
      const res = await execMainCheckoutGit(repoPath, stagedArgs);
      if (!res.ok) {
        return { ok: false, reason: `git ls-files failed: ${res.reason}.` };
      }
      if (res.result.exitCode !== 0) {
        return { ok: false, reason: "git ls-files failed." };
      }
      const entries = gitPathList(
        () => res.result.stdout,
        ["ls-files", "--stage"],
      );
      return { ok: true, paths: parseStageGitlinks(entries.join("\n")) };
    },

    async gitmodulesPaths(repoPath, filePath) {
      const res = await execMainCheckoutGit(repoPath, [
        "config",
        "--file",
        filePath,
        "--get-regexp",
        "^submodule\\..*\\.path$",
      ]);
      if (!res.ok) {
        return { ok: false, reason: `git config failed: ${res.reason}.` };
      }
      if (res.result.exitCode === 1) {
        return { ok: true, paths: [] };
      }
      if (res.result.exitCode !== 0) {
        return { ok: false, reason: "git config failed." };
      }
      return { ok: true, paths: parseGitmodulesPaths(res.result.stdout) };
    },

    async lsRemoteShas(effectiveUrl) {
      const res = await execEnvGit(
        noRepoGitEnvArgs,
        [
          "-C",
          filesystemRoot,
          ...safeGitConfigArgs,
          "ls-remote",
          "--",
          effectiveUrl,
        ],
        remoteGitTimeoutMs,
      );
      if (!res.ok) {
        return { ok: false, reason: `git ls-remote failed: ${res.reason}` };
      }
      if (res.result.exitCode !== 0) {
        return { ok: false, reason: "git ls-remote failed" };
      }
      return { ok: true, shas: parseLsRemoteShas(res.result.stdout) };
    },

    async existingObjects(gitDir, shas) {
      if (shas.length === 0) {
        return { ok: true, present: [], anyMissing: false };
      }
      const input = utf8Encoder.encode(`${shas.join("\n")}\n`);
      const batch = await execCatFileBatch(gitDir, "--batch-check", input);
      if (!batch.ok) return batch;
      const parsed = parseCatFileBatchCheck(batch.stdout, shas.length);
      if (!parsed.ok) {
        return { ok: false, reason: "git cat-file output invalid" };
      }
      return {
        ok: true,
        present: parsed.present,
        anyMissing: parsed.anyMissing,
      };
    },

    async peelCommits(gitDir, shas) {
      if (shas.length === 0) {
        return { ok: true, peeled: new Map() };
      }
      const input = utf8Encoder.encode(
        `${shas.map((sha) => `${sha}^{commit}`).join("\n")}\n`,
      );
      const batch = await execCatFileBatch(
        gitDir,
        "--batch-check=%(objectname)",
        input,
      );
      if (!batch.ok) return batch;
      const parsed = parsePeelCommits(batch.stdout, shas);
      if (!parsed.ok) {
        return { ok: false, reason: "git cat-file output invalid" };
      }
      return { ok: true, peeled: parsed.peeled };
    },

    async uncontainedShas(gitDir, localShas, excludeTips) {
      if (localShas.length === 0) {
        return { ok: true, uncontained: new Set() };
      }
      const lines = [...localShas, ...excludeTips.map((tip) => `^${tip}`)];
      const input = utf8Encoder.encode(`${lines.join("\n")}\n`);
      const res = await execEnvGit(
        [...noRepoGitEnvArgs, `GIT_DIR=${gitDir}`],
        ["-C", filesystemRoot, ...safeGitConfigArgs, "rev-list", "--stdin"],
        localGitTimeoutMs,
        input,
      );
      if (!res.ok) {
        return { ok: false, reason: `git rev-list failed: ${res.reason}` };
      }
      if (res.result.exitCode !== 0 || res.result.outputTruncated) {
        return { ok: false, reason: "git rev-list failed" };
      }
      return { ok: true, uncontained: parseRevListShas(res.result.stdout) };
    },
  };
}
