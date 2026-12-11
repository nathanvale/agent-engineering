---
status: proposed
---

# The `nathanvale` suite namespace

## Context and problem

ADR 0001 reserves one suite namespace, `<base>/my-agent-dojo/`, in every XDG base directory and in the runtime directory. First-party commands keep their folders at `<base>/my-agent-dojo/<command>/`. Agent coordination lives at `<base>/my-agent-dojo/agent-coordination/`. ADR 0002 places the lease lock, the lease records, the run folders, and the coordinator archives under the same suite namespace.

ADR 0001 uses the word `my-agent-dojo` for two different things:

1. **The suite namespace.** The literal folder name that first-party tools and agent coordination write under in each base directory.
2. **The ecosystem name.** "The open-source `my-agent-dojo` ecosystem" names the trust boundary for public repositories. It appears in decision driver 1, in the domain home layer, and in the glossary header.

Other names already sit near the suite namespace:

- Every public repository in this ecosystem belongs to the GitHub owner `nathanvale`.
- HyperFlow plans its folders at `<base>/nathanvale/hyperflow/` ([hyperflow issue 14](https://github.com/nathanvale/hyperflow/issues/14)).
- The public skills package defaults to its own suite root, `<base>/nathanvale-skills/` (ADR 0001, decision point 3).

The maintainer has asked to revisit the suite namespace name for every first-party tool and for agent coordination.

Folders under `<base>/my-agent-dojo/` exist and are in use by running tools and coordinators. ADR 0001 decision point 7 says nothing moves without a separate, approved migration. ADR 0002 depends on one host-wide lock path, so a move must never leave two valid lock paths.

Decision question: what name should the suite namespace use, and how should a public package suite root relate to it?

## Decision drivers

The five drivers of ADR 0001 carry over unchanged. Each one is defined there.

1. **Trust-boundary isolation.**
2. **Single source of truth.**
3. **Namespace safety.**
4. **Cross-harness portability.**
5. **Incremental migration path.**

## Considered options

- **Option A.** `nathanvale/` is the suite namespace for every first-party command and for agent coordination. It applies in every base directory and in the runtime directory. Existing folders move in one approved migration.
- **Option B.** Keep `my-agent-dojo/` as the suite namespace.
- **Option C.** New first-party commands start under `nathanvale/`. Existing folders stay under `my-agent-dojo/`.

## Decision

**Decision authority:** Nathan (project maintainer).

We recommend **Option A**. It gives one suite namespace that matches the public owner name, with one reserved folder per base directory.

### 1. The suite namespace becomes `nathanvale/`

Every path that ADR 0001 or ADR 0002 writes as `<base>/my-agent-dojo/...` becomes `<base>/nathanvale/...`. The children stay the same:

```diff
-$XDG_CONFIG_HOME/my-agent-dojo/<command>/
+$XDG_CONFIG_HOME/nathanvale/<command>/
-$XDG_STATE_HOME/my-agent-dojo/agent-coordination/{personal,open-source}/
+$XDG_STATE_HOME/nathanvale/agent-coordination/{personal,open-source}/
-<runtime>/my-agent-dojo/agent-coordination/coordinator-lease.lock
+<runtime>/nathanvale/agent-coordination/coordinator-lease.lock
```

Everything else in ADR 0001 and ADR 0002 carries over. That includes the four storage layers, the command-name rule, the slug grammar, and folder modes. It also includes the data and state split, the `personal/` and `open-source/` split, the employer boundary, and glossary ownership. From ADR 0002, the lease schema, the runtime directory rule, and retention carry over.

### 2. The ecosystem name is out of scope

This ADR changes the suite namespace only. It does not rename "the open-source `my-agent-dojo` ecosystem" as a trust-boundary name. It also leaves the glossary header and every repository, organization, and plugin name unchanged. Renaming the ecosystem is an open question for the maintainer.

### 3. What the name `nathanvale` does and does not expose

`nathanvale` is a personal name. It is also the public GitHub owner in every repository URL of this ecosystem. A public document that writes `<base>/nathanvale/` reveals nothing that `github.com/nathanvale` does not already reveal.

The suite namespace does not reveal a home path, a private repository name, a private domain, an employer, or a client. Public documents keep writing `<base>` and `$XDG_*_HOME`, never a home path.

The suite namespace is not the trust boundary. The fixed `personal/` and `open-source/` folders under `agent-coordination/` keep personal evidence out of public work. That rule carries over unchanged. A suite namespace named `my-agent-dojo` never gave more isolation than one named `nathanvale`.

### 4. A mounted package suite keeps its package suite name

Public package code still never names the suite namespace, as ADR 0001 decision point 3 decides. The `nathanvale/skills` package still defaults to `<base>/nathanvale-skills/<component>/`.

An operator may still mount a public package suite inside the suite namespace, through the package's suite-root setting. The rule for a mount is one sentence. The mounted folder is `<base>/nathanvale/<package-suite>/`, named exactly as the package suite:

```text
NATHANVALE_SKILLS_STATE_HOME=$XDG_STATE_HOME/nathanvale/nathanvale-skills
```

We accept the repeated word in `nathanvale/nathanvale-skills/` for three reasons:

- One name per concept. A search for `nathanvale-skills` finds the setting, the package, and the folder.
- No rename of public package code. A shorter child such as `skills` would differ from the package suite name.
- Clear ownership. With the mount, a base directory holds one first-party folder. Without it, `<base>/nathanvale/` and `<base>/nathanvale-skills/` sit side by side.

We recommend the mount on a maintainer machine, but it stays optional. A package that runs unmounted still follows ADR 0001. The ADR 0001 limits on a mount carry over. A suite-root setting never points at `<base>/nathanvale/` itself, or at or under `agent-coordination/`. The mounted folder must not share a name with a command folder.

### 5. New commands and the migration

**Where new commands start.** Once this ADR is accepted, a new first-party command starts under `<base>/nathanvale/<command>/`, as HyperFlow plans. Existing folders stay where they are until the migration moves them.

**Compatibility window.** The compatibility window is the period between the first folder move and the removal of the last old-path symlink and fallback. Folders do not move when this ADR is accepted. A separate migration unit runs only after the maintainer approves its plan. The migration order is shared code first, then command folders, then agent coordination.

**Command folders.** During the compatibility window, a first-party command may read its new path first and its old path second. Alternatively, its old folder becomes a symlink to the new one.

**Agent coordination has one lock location.** The lease lock and the `lease.json` scan never use a new-first, old-second fallback. Two code versions with a fallback would lock two different files, and ADR 0002's host-wide exclusion would fail. The move therefore follows these steps:

1. Every coordinator stops. No lease write is in flight.
2. Each `agent-coordination` folder moves to `<base>/nathanvale/agent-coordination/`.
3. Each old `<base>/my-agent-dojo/agent-coordination` path becomes a symlink to the new folder. Old absolute paths in briefs and records keep resolving.
4. Every lease-using tool switches to the new path before any coordinator starts again. No coordinator runs old lease code after the stop.

The symlink alone is not enough. The runtime lock path `<runtime>/my-agent-dojo/...` is not covered by it, so the stop is required.

### 6. Supersession on acceptance

This proposal leaves ADR 0001 and ADR 0002 unchanged. On acceptance, the same change does three things:

- This ADR gets `supersedes: 0001-local-state-and-domain-storage-boundaries.md`.
- ADR 0001 gets `status: superseded` and `superseded_by: 0005-nathanvale-suite-namespace.md`. Its body is preserved.
- ADR 0002 stays `accepted`. Its `my-agent-dojo` paths are edited to `nathanvale/`, and a line links to this ADR as the reason.

We edit ADR 0002 rather than supersede it whole. The lifecycle has no partial supersession. A whole supersession would leave the live lease and retention rules only in a superseded body. The path edit changes no decision in ADR 0002.

## Consequences

- **Positive.** One suite namespace matches the public owner name, the planned HyperFlow paths, and the public skills package prefix. The trust model is unchanged, because the `personal/` and `open-source/` split carries over. The lease lock keeps one location through the move.
- **Negative.** Every first-party command that computes a `my-agent-dojo` path needs a code or setting change. Every coordinator stops once for the move and then starts again with fresh context. A first-party tool that is also public, such as HyperFlow, writes a folder named after the maintainer on any machine that runs it. The ecosystem name and the suite namespace differ until the open question is settled.
- **Neutral.** Third-party tools keep their vendor defaults. Public package code is unchanged. Historical records keep the old name and are never rewritten. Historical records are changesets, decision logs, run logs, and the body of ADR 0001.

## Options and tradeoffs

### Driver comparison matrix

| Driver | Option A (`nathanvale/` for everything) | Option B (keep `my-agent-dojo/`) | Option C (`nathanvale/` for new tools only) |
| --- | --- | --- | --- |
| Trust-boundary isolation | Unchanged. The `personal/` and `open-source/` split does the isolation. The name exposes only the public owner handle. | Unchanged. | Unchanged. |
| Single source of truth | Strong. One suite namespace in code, docs, and settings, matching the owner name. | Moderate. One suite namespace, but it differs from the owner name and the planned HyperFlow path. | Weak. Two suite namespaces stay valid. Nothing tells a reader which one to search. |
| Namespace safety | Strong. One reserved folder per base directory, and one lease lock location. | Strong for the suite namespace. `<base>/nathanvale-skills/` already sits beside it. | Weak. Two reserved folders per base directory, and the hygiene check must accept both. |
| Cross-harness portability | Strong. Plain XDG paths, no harness-specific part. | Strong. | Strong. |
| Incremental migration path | Moderate. One approved migration with a compatibility window, stop points, and one coordinator stop. | Strong. Nothing moves. | Strong at first. Weak later, because the second suite namespace never retires. |

### Option A

- **Good.** One name everywhere. Matches the maintainer's request and the planned HyperFlow paths. Keeps every ADR 0001 rule.
- **Bad.** Requires a migration across shared code, settings, links, hooks, and agent coordination. Every coordinator stops once.

### Option B

- **Good.** No migration and no risk to running coordinators.
- **Bad.** Conflicts with the maintainer's request. HyperFlow would need to follow `my-agent-dojo` or diverge from the suite namespace.

### Option C

- **Good.** No running tool breaks. New tools get the new name at once.
- **Bad.** Leaves two reserved suite namespaces in every base directory indefinitely. Readers and checks must know which tool lives where.

## Confirmation

### Design acceptance gate

- Every option is tested against every driver (this document).
- The repository's private-name scan reports no match in this file. The scan covers local paths, private repository names, and client names.
- Nathan approves the status change from `proposed` to `accepted`.

### Implementation confirmation (after the migration unit)

- **No computed old path.** In each public repository, `git grep -n 'my-agent-dojo'` at the merge commit returns only historical records and marked compatibility fallbacks.
- **Tool tests.** Each first-party tool's tests use temporary XDG base directories. They show the tool resolving `<base>/nathanvale/<command>/`.
- **No lease fallback.** Tests of the lease code show it reads and locks only the new paths. No test finds a fallback to `my-agent-dojo` for the lock or the `lease.json` scan.
- **Folder listing.** In each base directory, `<base>/nathanvale/` is a real directory with mode `0700`. During the compatibility window, each old `agent-coordination` path is a symlink to its new folder. Each other old child is a symlink or absent. After the window, `<base>/my-agent-dojo` is absent.
- **Lease round trip.** A coordinator acquires, heartbeats, and stops a lease. The lock file sits at `<runtime>/nathanvale/agent-coordination/coordinator-lease.lock`.
- **Namespace and permission check.** ADR 0001's read-only hygiene check treats `<base>/nathanvale/` as the suite namespace. It reports correct modes, slugs, and children there.
- **Package mount.** With the suite-root setting pointed at `<base>/nathanvale/nathanvale-skills/`, the skills package writes only there.

### Revisit triggers

- Public repositories move to another GitHub owner or organization.
- The maintainer renames the ecosystem.
- Per-domain Linux VMs land and each VM holds only one side.
- A second maintainer starts running first-party tools on their own machine.

### Open questions

- Should "the open-source `my-agent-dojo` ecosystem" also be renamed? That covers ADR text, the glossary header, and any organization or plugin names.
- Should first-party public tools such as HyperFlow take a suite-root setting, so other users can choose their own folder name?
- How long should the compatibility window last?

## References

- [ADR 0001: Local state and domain storage boundaries](0001-local-state-and-domain-storage-boundaries.md)
- [ADR 0002: Coordinator leases and retention](0002-coordinator-leases-and-retention.md)
- [ADR 0004: Where agent copies live](0004-where-agent-copies-live.md)
- [Agent Engineering glossary](../../GLOSSARY.md)
- [hyperflow issue 14](https://github.com/nathanvale/hyperflow/issues/14)
