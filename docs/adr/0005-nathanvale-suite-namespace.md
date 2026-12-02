---
status: proposed
---

# The `nathanvale` suite namespace

## Context and problem

ADR 0001 reserves one suite namespace, `<base>/my-agent-dojo/`, in every XDG base directory and in the runtime directory. First-party commands keep their folders at `<base>/my-agent-dojo/<command>/`, and agent coordination lives at `<base>/my-agent-dojo/agent-coordination/`. ADR 0002 places the coordinator lease lock, the lease records, the run folders, and the coordinator archives under the same name.

ADR 0001 uses the word `my-agent-dojo` for two different things:

1. **The folder namespace.** The literal folder name that first-party tools and agent coordination write under in each base directory.
2. **The ecosystem name.** "The open-source `my-agent-dojo` ecosystem" names the trust boundary for public repositories. It appears in decision driver 1, in the domain home layer, and in the glossary header.

The maintainer now wants one name for every first-party tool and for agent coordination: `nathanvale`. That name is already the GitHub owner of every public repository in this ecosystem. HyperFlow plans its folders at `<base>/nathanvale/hyperflow/` ([hyperflow issue 14](https://github.com/nathanvale/hyperflow/issues/14)). The public skills package already defaults to the look-alike suite root `<base>/nathanvale-skills/` (ADR 0001, decision point 3).

Folders under `<base>/my-agent-dojo/` exist and are in use by running tools and coordinators. ADR 0001 decision point 7 says nothing moves without a separate, approved migration.

Decision question: what folder name should the reserved suite namespace use, and how should a public package suite root sit beside it?

## Decision drivers

The drivers of ADR 0001 carry over unchanged:

1. **Trust-boundary isolation.**
2. **Single source of truth.**
3. **Namespace safety.**
4. **Cross-harness portability.**
5. **Incremental migration path.**

## Considered options

- **Option A.** `nathanvale/` is the suite namespace for every first-party command and for agent coordination, in every base directory and in the runtime directory. Existing folders move in one approved migration.
- **Option B.** Keep `my-agent-dojo/`.
- **Option C.** New first-party commands start under `nathanvale/`. Existing folders stay under `my-agent-dojo/`.

## Decision

**Decision authority:** Nathan (project maintainer).

We recommend **Option A** because it gives one suite name that matches the public owner name, and it keeps a single reserved namespace per base directory.

### 1. The suite namespace becomes `nathanvale/`

Every path that ADR 0001 or ADR 0002 writes as `<base>/my-agent-dojo/...` becomes `<base>/nathanvale/...`, with the same children:

```diff
-$XDG_CONFIG_HOME/my-agent-dojo/<command>/
+$XDG_CONFIG_HOME/nathanvale/<command>/
-$XDG_STATE_HOME/my-agent-dojo/agent-coordination/{personal,open-source}/
+$XDG_STATE_HOME/nathanvale/agent-coordination/{personal,open-source}/
-<runtime>/my-agent-dojo/agent-coordination/coordinator-lease.lock
+<runtime>/nathanvale/agent-coordination/coordinator-lease.lock
```

Everything else in ADR 0001 and ADR 0002 carries over: the four storage layers, the command-name rule, the slug grammar, folder modes, the data and state split, the `personal/` and `open-source/` split, the employer boundary, glossary ownership, the lease schema, the runtime directory rule, and retention. Only the folder name changes.

### 2. The ecosystem name is out of scope

This ADR changes the folder namespace only. It does not rename "the open-source `my-agent-dojo` ecosystem" as a trust-boundary name, the glossary header, or any repository, organization, or plugin name. Renaming the ecosystem is an open question for the maintainer (see Open questions).

### 3. What the name `nathanvale` does and does not expose

`nathanvale` is a personal name. It is also the public GitHub owner in every repository URL of this ecosystem, so a public document that writes `<base>/nathanvale/` reveals nothing that `github.com/nathanvale` does not already reveal.

The folder name does not reveal a home path, a private repository name, a private domain, an employer, or a client. Public documents keep writing `<base>` and `$XDG_*_HOME`, never a home path.

The suite name is not the trust boundary. The fixed `personal/` and `open-source/` folders under `agent-coordination/` keep personal evidence out of public work, and that rule carries over unchanged. A suite named `my-agent-dojo` never gave more isolation than a suite named `nathanvale`.

### 4. Public package suite roots mount inside `nathanvale/`

Public package code still never names the suite namespace (ADR 0001 decision point 3 carries over). The `nathanvale/skills` package still defaults to `<base>/nathanvale-skills/<component>/`.

On a maintainer machine, the operator mounts every first-party public package suite inside the suite namespace, under its package suite name, through the package's suite-root setting:

```text
NATHANVALE_SKILLS_STATE_HOME=$XDG_STATE_HOME/nathanvale/nathanvale-skills
```

The child keeps the package suite name, so the path reads `<base>/nathanvale/nathanvale-skills/`. We accept the repeated word for three reasons:

- One name per concept. The package suite name and its mounted folder stay identical, so a search for `nathanvale-skills` finds both the setting and the folder.
- One top-level first-party folder per base directory. Without the mount, `<base>/nathanvale/` and `<base>/nathanvale-skills/` sit side by side, and a reader cannot tell from the names which one is the reserved namespace.
- No rename of public package code. Shortening the child to `skills` would make the folder name differ from the package suite name, or force a public package rename.

The mounted child follows the slug namespace rule of ADR 0001: it must not collide with a command folder or with `agent-coordination`.

### 5. Nothing moves yet

ADR 0001 decision point 7 carries over. No path changes when this ADR is accepted. A separate migration unit runs only after the maintainer approves its plan. The migration order is shared code first, then compatibility links, then the coordination folder and hooks, with running coordinators stopped or regrounded at a named point. During the compatibility window, each old `<base>/my-agent-dojo/` folder is a symlink to `<base>/nathanvale/`, or each tool reads the new path first and the old path second.

### 6. Supersession on acceptance

This proposal leaves ADR 0001 and ADR 0002 unchanged. On acceptance, in the same change:

- This ADR gets `supersedes: 0001-local-state-and-domain-storage-boundaries.md`.
- ADR 0001 gets `status: superseded` and `superseded_by: 0005-nathanvale-suite-namespace.md`, body preserved.
- The namespace text of ADR 0002 (every `my-agent-dojo` path) is superseded by decision point 1 above. ADR 0002 keeps its lease and retention decisions.

## Consequences

- **Positive.** One suite name matches the public owner name, the planned HyperFlow paths, and the public skills package prefix. Each base directory holds one top-level first-party folder. The trust model is unchanged, because the `personal/` and `open-source/` split carries over.
- **Negative.** Every first-party command that computes a `my-agent-dojo` path needs a code or setting change, and every running coordinator needs a reground. A first-party tool that is also public, such as HyperFlow, writes a folder named after the maintainer on any machine that runs it. The ecosystem name and the folder name differ until the open question is settled. The mounted package path repeats a word (`nathanvale/nathanvale-skills/`).
- **Neutral.** Third-party tools keep their vendor defaults. Public package code is unchanged. Historical records (changesets, decision logs, run logs, accepted ADR bodies) keep the old name and are never rewritten.

## Options and tradeoffs

### Driver comparison matrix

| Driver | Option A (`nathanvale/` for everything) | Option B (keep `my-agent-dojo/`) | Option C (`nathanvale/` for new tools only) |
| --- | --- | --- | --- |
| Trust-boundary isolation | Unchanged. The `personal/` and `open-source/` split does the isolation. The name exposes only the public owner handle. | Unchanged. | Unchanged. |
| Single source of truth | Strong. One suite name in code, docs, and settings, matching the owner name. | Moderate. One suite name, but it differs from the owner name and the planned HyperFlow path. | Weak. Two suite names stay valid with no rule for which one a reader should look in. |
| Namespace safety | Strong, with the mount rule in decision point 4. One reserved folder per base directory. | Strong for the namespace, but `<base>/nathanvale-skills/` already sits beside it. | Weak. Two reserved folders per base directory, and the hygiene check must accept both. |
| Cross-harness portability | Strong. Plain XDG paths, no harness-specific part. | Strong. | Strong. |
| Incremental migration path | Moderate. One approved migration with a compatibility window and stop points. | Strong. Nothing moves. | Strong at first. Weak later, because the second namespace never retires. |

### Option A

- **Good.** One name everywhere. Matches the maintainer's direction and the planned HyperFlow paths. Keeps every ADR 0001 rule.
- **Bad.** Requires a migration across shared code, settings, links, hooks, and the coordination folder, with running coordinators regrounded.

### Option B

- **Good.** No migration and no risk to running coordinators.
- **Bad.** Conflicts with the maintainer's stated direction. HyperFlow would need to follow `my-agent-dojo` or diverge from the namespace.

### Option C

- **Good.** No running tool breaks. New tools get the new name at once.
- **Bad.** Leaves two reserved namespaces in every base directory indefinitely. Readers and checks must know which tool lives where.

## Confirmation

### Design acceptance gate

- Every option is tested against every driver (this document).
- The privacy scan over this file reports no match.
- Nathan approves the status change from `proposed` to `accepted`.

### Implementation confirmation (after the migration unit)

- **No computed old path.** In each public repository, `git grep -n 'my-agent-dojo'` over code, tests, and settings at the merge commit returns only historical records (changesets, accepted ADR bodies) and compatibility fallbacks marked for removal.
- **Tool tests.** Each first-party tool's tests, run with temporary XDG base directories, show it resolving `<base>/nathanvale/<command>/`.
- **Folder listing.** In each base directory, `<base>/nathanvale/` is a real directory with mode `0700`. During the compatibility window, `<base>/my-agent-dojo` is a symlink to it. After the window, `<base>/my-agent-dojo` is absent.
- **Lease round trip.** A coordinator acquires, heartbeats, and stops a lease, and the lock file sits at `<runtime>/nathanvale/agent-coordination/coordinator-lease.lock`.
- **Hygiene check.** `copy-home check` reports no finding for the new paths and treats `<base>/nathanvale/` as the suite namespace.
- **Package mount.** With the suite-root setting pointed inside `<base>/nathanvale/`, the skills package writes only under `<base>/nathanvale/nathanvale-skills/`.

### Revisit triggers

- Public repositories move to another GitHub owner or organization.
- The maintainer renames the ecosystem.
- Per-domain Linux VMs land and each VM holds only one side.
- A second maintainer starts running first-party tools on their own machine.

### Open questions

- Should "the open-source `my-agent-dojo` ecosystem" also be renamed, in ADR text, the glossary header, and any organization or plugin names?
- Should first-party public tools such as HyperFlow take a suite-root setting, so other users can choose their own folder name?
- How long should the compatibility window last before the old links are removed?

## References

- [ADR 0001: Local state and domain storage boundaries](0001-local-state-and-domain-storage-boundaries.md)
- [ADR 0002: Coordinator leases and retention](0002-coordinator-leases-and-retention.md)
- [ADR 0004: Where agent copies live](0004-where-agent-copies-live.md)
- [Agent Engineering glossary](../../GLOSSARY.md)
- [hyperflow issue 14](https://github.com/nathanvale/hyperflow/issues/14)
