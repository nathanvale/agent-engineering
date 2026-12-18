import { readdirSync, readFileSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import { decodeStrict } from "../../scripts/strict-text.ts";

type LeaseClaim = {
  readonly coordinator: string;
  readonly status: "active" | "paused";
  readonly path: string;
};

export type LeaseLoadResult =
  | { readonly ok: true; readonly claims: readonly LeaseClaim[] }
  | { readonly ok: false; readonly reason: string };

const leaseDomains = ["personal", "open-source"] as const;

function errorCode(error: unknown): string | undefined {
  const code: unknown = Reflect.get(Object(error), "code");
  return typeof code === "string" ? code : undefined;
}

function stateHomeDir(): string {
  const value = process.env.XDG_STATE_HOME;
  if (value !== undefined && value.length > 0 && isAbsolute(value)) {
    return value;
  }
  return join(homedir(), ".local", "state");
}

function resolveLeasePath(
  path: string,
  filePath: string,
):
  | { readonly ok: true; readonly path: string }
  | { readonly ok: false; readonly reason: string } {
  try {
    return { ok: true, path: realpathSync.native(path) };
  } catch (error) {
    const code = errorCode(error);
    if (code === "ENOENT" || code === "ENOTDIR") {
      return { ok: true, path };
    }
    return {
      ok: false,
      reason: `Cannot resolve lease path ${path} in ${filePath} (${code ?? "error"}).`,
    };
  }
}

function parseWorktreeClaims(
  worktrees: readonly unknown[],
  filePath: string,
  coordinatorSlug: string,
  status: "active" | "paused",
): LeaseLoadResult {
  const claims: LeaseClaim[] = [];
  for (const item of worktrees) {
    if (typeof item !== "object" || item === null || Array.isArray(item)) {
      return {
        ok: false,
        reason: `Lease ${filePath} has invalid worktree claim.`,
      };
    }
    const rawPath: unknown = Reflect.get(item, "path");
    if (typeof rawPath !== "string" || rawPath.length === 0) {
      return {
        ok: false,
        reason: `Lease ${filePath} has invalid worktree path.`,
      };
    }
    const resolved = resolveLeasePath(rawPath, filePath);
    if (!resolved.ok) return resolved;
    claims.push({
      coordinator: coordinatorSlug,
      status,
      path: resolved.path,
    });
  }
  return { ok: true, claims };
}

function readLeaseJson(
  filePath: string,
):
  | { readonly ok: true; readonly value: object | undefined }
  | { readonly ok: false; readonly reason: string } {
  let rawBytes: Uint8Array;
  try {
    rawBytes = readFileSync(filePath);
  } catch (error) {
    const code = errorCode(error);
    if (code === "ENOENT") return { ok: true, value: undefined };
    return {
      ok: false,
      reason: `Cannot read lease ${filePath} (${code ?? "error"}).`,
    };
  }
  const decoded = decodeStrict(rawBytes);
  if (decoded.kind === "not-utf8") {
    return { ok: false, reason: `Lease ${filePath} is not valid UTF-8.` };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(decoded.text);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return {
      ok: false,
      reason: `Malformed JSON in lease ${filePath}: ${detail}`,
    };
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return { ok: false, reason: `Lease ${filePath} must be a JSON object.` };
  }
  return { ok: true, value: parsed };
}

function parseLeaseFile(
  filePath: string,
  coordinatorSlug: string,
): LeaseLoadResult {
  const loaded = readLeaseJson(filePath);
  if (!loaded.ok) return loaded;
  if (loaded.value === undefined) return { ok: true, claims: [] };

  const status: unknown = Reflect.get(loaded.value, "status");
  if (status !== "active" && status !== "paused" && status !== "stopped") {
    return { ok: false, reason: `Lease ${filePath} has invalid status.` };
  }
  const worktrees: unknown = Reflect.get(loaded.value, "worktrees");
  if (!Array.isArray(worktrees)) {
    return { ok: false, reason: `Lease ${filePath} has invalid worktrees.` };
  }
  if (status === "stopped") return { ok: true, claims: [] };
  return parseWorktreeClaims(worktrees, filePath, coordinatorSlug, status);
}

export function loadLeases(): LeaseLoadResult {
  const base = join(stateHomeDir(), "my-agent-dojo", "agent-coordination");
  const claims: LeaseClaim[] = [];
  for (const domain of leaseDomains) {
    const coordinatorsDir = join(base, domain, "coordinators");
    let entries;
    try {
      entries = readdirSync(coordinatorsDir, { withFileTypes: true });
    } catch (error) {
      const code = errorCode(error);
      if (code === "ENOENT") continue;
      return {
        ok: false,
        reason: `Cannot read coordinators directory ${coordinatorsDir} (${code ?? "error"}).`,
      };
    }
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const leasePath = join(coordinatorsDir, entry.name, "lease.json");
      const loaded = parseLeaseFile(leasePath, `${domain}/${entry.name}`);
      if (!loaded.ok) return loaded;
      claims.push(...loaded.claims);
    }
  }
  return { ok: true, claims };
}
