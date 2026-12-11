---
status: accepted
supersedes: 0001-local-state-and-domain-storage-boundaries.md
---

# Suite folder named after the maintainer's domain

## Context and problem

ADR 0001 reserves one suite folder in each XDG base directory for first-party commands and agent coordination: `<base>/my-agent-dojo/`. Every first-party command keeps its files at `<base>/my-agent-dojo/<command>/`, and agent coordination lives at `<base>/my-agent-dojo/agent-coordination/`.

The maintainer now wants that folder named after the maintainer's own domain, `nathanvale.com`, so that first-party tool state sits at, for example, `$XDG_STATE_HOME/nathanvale.com/<command>/`. The maintainer stated this on 11 December 2026: "local state should be ~/.local/state/nathanvale.com" and "change the ADR to use nathanvale.com". A first-party web app already writes its chat state at `$XDG_STATE_HOME/nathanvale.com/books-web/` on the maintainer's say-so.

Four facts bear on the decision:

- `my-agent-dojo` is two things today: the name of the open-source ecosystem of public repositories, and the name of the folder on disk. Most first-party commands on this machine are the maintainer's own tools, not ecosystem packages, so the folder name says "ecosystem" where the owner is a person.
- ADR 0001 decision point 2 applies one slug grammar, `^[a-z0-9][a-z0-9-]*$`, to commands, package suites, and coordinator slugs, and decision point 1 calls the suite root "lowercase, non-dotted". The `xdg` skill in `nathanvale/skills` (`skills/engineering/xdg/SKILL.md`) says: "Namespace each tool under a lowercase, non-dotted subdirectory". A dotted name breaks both as written.
- This repository is public. ADR 0001 driver 1 keeps personal identifying data out of open-source repositories.
- Code in this repository, three accepted or proposed ADRs, and other public repositories name `my-agent-dojo` today, and the maintainer's machine has `my-agent-dojo` folders in all four XDG base directories that hold files.

Decision question: what single name should the reserved suite folder carry in each XDG base directory, and which rules change to admit it?

## Decision drivers

1. **Owner clarity.** The folder name says who owns the files inside it, so a person or agent reading a path knows whose tool wrote it.
2. **Namespace safety.** The name cannot collide with a third-party tool's folder at the root of an XDG base directory (ADR 0001 driver 3).
3. **Trust-boundary isolation.** Public repositories that name the folder carry no personal identifying data beyond what they already publish (ADR 0001 driver 1).
4. **Tool and convention compatibility.** The name works in shells, globs, path code, and file managers on macOS and Linux, and fits the `xdg` skill and the XDG Base Directory Specification v0.8.
5. **Rule economy.** The change touches as few rules as possible: the slug grammar for commands, package suites, and coordinators stays intact.
6. **Low migration cost.** Code, tests, documentation, and existing folders move in a bounded, reviewable set of changes, with no running coordinator broken.

## Considered options

- **Option A.** Keep `<base>/my-agent-dojo/`.
- **Option B.** Rename the suite folder to `<base>/nathanvale.com/`, and admit one domain-style name for the suite root only.
- **Option C.** Rename it to the non-dotted `<base>/nathanvale-com/`.
- **Option D.** Rename it to the reverse-domain `<base>/com.nathanvale/`, after the macOS bundle-identifier convention.

## Decision

**Decision authority:** Nathan (project maintainer). Accepted by Nathan on 11 December 2026.

We choose **Option B** because it best satisfies owner clarity and namespace safety, carries no new identifying data into public files, and changes only one rule (the suite-root name) while the slug grammar stays as it is.

This ADR supersedes ADR 0001 and replaces it in full, with these changes:

1. **Suite folder.** Wherever ADR 0001 says `<base>/my-agent-dojo/`, read `<base>/nathanvale.com/`, in all four XDG base directories, except for agent coordination, which point 5 keeps where it is. The target layout, four storage layers, data versus state, two sides of agent work, glossary ownership, and every other rule of ADR 0001 stay as they are.
2. **Suite-root name rule.** The suite root is the one folder that may contain a dot. Its name is exactly `nathanvale.com`: lowercase, one registered domain the maintainer controls, no leading dot, no path separator. Every `<command>`, `<package-suite>`, and `<coordinator-slug>` under it still matches `^[a-z0-9][a-z0-9-]*$`. ADR 0001's phrase "lowercase, non-dotted suite root" becomes "lowercase suite root named after the maintainer's domain".
3. **Ecosystem name stays.** `my-agent-dojo` remains the name of the open-source ecosystem of public repositories. Only the folder on disk changes. Public reusable packages still name neither folder in their code (ADR 0001 decision point 3); an operator may mount a package suite at `<base>/nathanvale.com/<package-suite>/`.
4. **Employer boundary.** Employer work stays outside `<base>/nathanvale.com/`, as it stayed outside `my-agent-dojo/`.
5. **Agent coordination stays until ADR 0002 is replaced.** ADR 0002 is accepted and binds the coordinator lease, lock and run-evidence paths under `my-agent-dojo/agent-coordination/`, including the runtime lock `<runtime>/my-agent-dojo/agent-coordination/coordinator-lease.lock`. This repository's ADR lifecycle replaces an accepted ADR only through reciprocal `supersedes` and `superseded_by` links, so this ADR does not change those paths. `agent-coordination/` stays under `my-agent-dojo` in every base directory and in the runtime directory, and no lease, lock or run evidence is written under `nathanvale.com`, until a separate accepted ADR supersedes ADR 0002 with the new paths. Until then there is one acquisition lock and one lease root, so two coordinators cannot claim the same worktree from different roots.
6. **Nothing else moves without approval.** ADR 0001 decision point 7 still holds: existing `my-agent-dojo` folders stay where they are until a separate migration runs with the maintainer's explicit approval (see Migration below). New first-party commands start under `<base>/nathanvale.com/<command>/`.

### Change needed outside this repository

The `xdg` skill is owned by `nathanvale/skills` (routed by the maintainer's skills owner map). Its line "Namespace each tool under a lowercase, non-dotted subdirectory" forbids this name. This ADR proposes, and does not make, one exception in that skill: a suite root may be a lowercase registered domain the operator controls (for example `nathanvale.com`), while app, component, and command folders stay lowercase and non-dotted. That skill change is a separate pull request in `nathanvale/skills` after acceptance.

### Fallout in this repository (follow-up changes)

| File | What changes |
| --- | --- |
| `src/copy-home/homes.ts` | `defaultHomesPath()` looks for `copy-homes.json` under `$XDG_CONFIG_HOME/nathanvale.com/agent-engineering/` first and, until migration completes, falls back to the old `my-agent-dojo` path, so a homes file not yet moved is still found. `appendFallbackSuiteRoots()` adds `nathanvale.com` config, data, state and cache fallback roots and keeps the old `my-agent-dojo` roots during migration, so copies still there are not missed. |
| `src/copy-home/leases.ts` | No change under this ADR. `loadLeases()` keeps reading `$XDG_STATE_HOME/my-agent-dojo/agent-coordination` until the ADR that replaces ADR 0002 moves it (point 5). |
| `tests/copy-home.test.ts` | The malformed-lease test keeps its `my-agent-dojo/agent-coordination` path (point 5). A new test puts `copy-homes.json` only under the old config root and proves the default check still finds it during migration. |
| `tests/support/copy-home-loss-fixture.ts` | The paused-lease fixture path (`state/my-agent-dojo/agent-coordination/open-source/coordinators/coord-09`) stays (point 5). |
| `GLOSSARY.md` | The opening line keeps `my-agent-dojo` as the ecosystem name. The suite-root entry gains the domain-style suite root and the rule that only the suite root may contain a dot. |
| `docs/adr/0001-local-state-and-domain-storage-boundaries.md` | Done in the acceptance change: `status: superseded` and `superseded_by: 0005-suite-folder-named-after-the-maintainer-domain.md`; body preserved. |
| `docs/adr/0002-coordinator-leases-and-retention.md` | No edit (accepted). Its `my-agent-dojo` paths stay binding (point 5). Moving them needs a separate ADR that supersedes it. |
| `docs/adr/0004-where-agent-copies-live.md` | Proposed, so it may be edited: kind 5 in its home table changes to `nathanvale.com`. Kind 8 (run evidence under `agent-coordination/`) stays under `my-agent-dojo` (point 5). |
| This ADR | Done in the acceptance change: `status: accepted` and `supersedes: 0001-local-state-and-domain-storage-boundaries.md`. |

Outside this repository, files naming `my-agent-dojo` today: `bun-typescript-template` (12 files, including its folder check), `agent-doorway` (10), `skills` (8), `agent-gates` (2), and the machine-setup repository (3). Each gets its own follow-up after acceptance. `.changeset/2026-11-24-kernel-pin-1f871cf.md` records that `agent-cli-kernel` keeps its diagnostics log under the suite folder; a search of that repository's source found no `my-agent-dojo` text, so where its path comes from is checked in the kernel follow-up.

### Migration of existing folders (separate approval)

On the maintainer's machine today, `my-agent-dojo` holds 4 children in the config home, 1 in the data home, 12 in the state home, and 1 in the cache home; `nathanvale.com` exists only in the state home, with 1 child. Moving them is a separate unit that needs its own explicit approval. It runs only after the follow-up code that reads both roots (the `homes.ts` row above) has landed, so no reader looks only at a folder that is about to move. `agent-coordination/` is not moved (point 5). The plan:

1. Take the exclusive acquisition lock that ADR 0002 defines (`<runtime>/my-agent-dojo/agent-coordination/coordinator-lease.lock`) and hold it until step 4 ends, so no coordinator acquires a lease between the check and the move.
2. Read every live lease under `agent-coordination/`. Stop and release the lock if any lease is `active` or `paused`, or if any run has `RECOVERY-OPEN.json`; those coordinators finish in place first.
3. Run `copy-home check --remote` and record each copy's loss verdict from its report.
4. For each base directory, move each child folder other than `agent-coordination/` from `<base>/my-agent-dojo/<child>/` to `<base>/nathanvale.com/<child>/` with a same-volume `mv`, refusing if the target already exists. Keep modes as they are. Then release the lock.
5. Keep `my-agent-dojo/` in place, because it still holds `agent-coordination/`. Remove the old-root fallbacks from code only after the census shows no other child left under it.
6. Rerun `copy-home check --remote` and the census, and compare.

A child named after a repository rather than a command stays a finding for ADR 0001's command-name migration; this move renames only the parent.

### Public repository check

Naming the suite `nathanvale.com` in this public repository adds no new identifying data. The maintainer's name already appears in every public repository's GitHub owner (`nathanvale/...`), in the public package suite `nathanvale-skills`, and in its setting `NATHANVALE_SKILLS_DATA_HOME` named in ADR 0001. The domain is the maintainer's public website. The folder name names no private repository, client, employer, or local home path, and public files keep writing `$XDG_STATE_HOME/nathanvale.com/`, never an expanded home path. ADR 0001 driver 1 is therefore met.

## Consequences

- **Positive.** Paths say whose tools wrote them. The ecosystem name and the folder name stop meaning two things. The slug grammar for everything below the suite root is unchanged. Public files gain no new identifying data.
- **Negative.** One rule now has an exception: a dot is allowed in the suite root only. The `xdg` skill needs a matching exception in another repository. Code, tests, one proposed ADR, the glossary, and five other repositories change, and existing folders need a migration. Until migration ends, the homes-file lookup and the guard read both roots, and agent coordination keeps the old name until ADR 0002 is replaced.
- **Neutral.** `nathanvale.com` looks like a file with a `.com` extension to tools that guess type from the name (for example `path.extname` returns `.com`, and Windows treats `.com` as an executable type). It is a folder on macOS and Linux and no first-party code reads its extension; any code that does must treat it as a folder name.

## Options and tradeoffs

### Driver comparison matrix

| Driver | Option A (`my-agent-dojo`) | Option B (`nathanvale.com`) | Option C (`nathanvale-com`) | Option D (`com.nathanvale`) |
| --- | --- | --- | --- | --- |
| Owner clarity | Weak. Names the ecosystem, while most commands are the maintainer's own tools. | Strong. The maintainer's domain is the owner's public name. | Good. Reads as the domain, but is not the domain. | Good. Readable to macOS users, less so on Linux. |
| Namespace safety | Strong. Unlikely to collide. | Strong. A registered domain the maintainer controls cannot be another vendor's name. | Strong. Unlikely to collide. | Strong. Same as B, in reverse order. |
| Trust-boundary isolation | Strong. No personal name. | Strong. The name is already public in every repository owner and in `nathanvale-skills`. | Strong. Same as B. | Strong. Same as B. |
| Tool and convention compatibility | Strong. Fits the slug grammar and the `xdg` skill. | Partial. Works in shells, globs, and path code; breaks the "non-dotted" rule in ADR 0001 and the `xdg` skill; `.com` looks like an extension. | Strong. Fits every rule as written. | Partial. Same dot problem as B; reverse-domain names are a macOS convention, not an XDG one. |
| Rule economy | Strong. No rule changes. | Good. One named exception for the suite root; slug grammar unchanged. | Strong. No grammar change. | Good. Same single exception as B. |
| Low migration cost | Strong. Nothing moves. | Partial. Same code, test, and folder moves as C, plus the `xdg` skill exception; one folder already uses this name. | Partial. Same moves as B, and the folder already created at `nathanvale.com` must move again. | Partial. Same moves as B, and the existing `nathanvale.com` folder must move. |

### Option A

- **Good.** Nothing changes, and every rule holds.
- **Bad.** Keeps one name for two things, and does not do what the maintainer decided on 11 December 2026.

### Option B

- **Good.** Matches the maintainer's decision and the folder the books web app already uses. Names the owner exactly.
- **Bad.** Needs one rule exception here and one in the `xdg` skill. The `.com` suffix looks like a file extension to some tools.

### Option C

- **Good.** Fits every rule as written, with no exception.
- **Bad.** Is not the name the maintainer chose, and the books web app's folder would move a second time.

### Option D

- **Good.** Follows a known reverse-domain convention on macOS.
- **Bad.** Needs the same exception as B, is not the name the maintainer chose, and reverse-domain naming is not an XDG convention on Linux.

## Confirmation

### Design acceptance gate

- The maintainer explicitly approves moving this ADR from `proposed` to `accepted`.
- In the same change: this ADR gains `supersedes: 0001-local-state-and-domain-storage-boundaries.md`; ADR 0001 keeps its body and gains `status: superseded` and `superseded_by: 0005-suite-folder-named-after-the-maintainer-domain.md`; both links are checked to be reciprocal.
- A privacy scan of this ADR finds no expanded local home path, private repository name, client, or employer name.

### Implementation confirmation (verified by the follow-up changes listed above)

- **Code.** After the listed follow-up changes land, `rg my-agent-dojo src tests` should return only `agent-coordination` paths (point 5), the migration-period old-root fallbacks in `homes.ts`, and their tests; `bun run check` should pass.
- **Homes file during migration.** A follow-up test must put `copy-homes.json` only under the old config root and show that the default `copy-home check` still loads it.
- **Guard on the new root.** The AC-04 and AC-05 fixtures must pass with fallback roots under `nathanvale.com`.
- **Skill.** The `xdg` skill in `nathanvale/skills` states the suite-root exception.
- **Disk.** After the approved migration, the census shows no child other than `agent-coordination/` left under any `<base>/my-agent-dojo/`, and `copy-home check --remote` reports no new finding.

### Revisit triggers

- The maintainer changes domain, or a second person's first-party tools share the machine.
- A tool used here is found to misread a dotted folder name.
- Per-domain Linux VMs land (ADR 0001's own trigger).

## References

- [ADR 0001: Local state and domain storage boundaries](0001-local-state-and-domain-storage-boundaries.md)
- [ADR 0002: Coordinator leases and retention](0002-coordinator-leases-and-retention.md)
- [ADR 0004: Where agent copies live](0004-where-agent-copies-live.md)
- [Agent Engineering glossary](../../GLOSSARY.md)
- `xdg` skill in `nathanvale/skills` (`skills/engineering/xdg/SKILL.md`)
- XDG Base Directory Specification v0.8 (`https://specifications.freedesktop.org/basedir/latest/`)
