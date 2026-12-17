---
status: proposed
---

# Agent coordination in the nathanvale.com suite folder

## Context and problem

ADR 0005 renamed the reserved suite folder in each XDG base directory from `my-agent-dojo` to `nathanvale.com`, with one exception: agent coordination. ADR 0002 is accepted and binds every coordination path under `my-agent-dojo`:

- the runtime acquisition lock `<runtime>/my-agent-dojo/agent-coordination/coordinator-lease.lock`;
- durable leases at `$XDG_STATE_HOME/my-agent-dojo/agent-coordination/{personal,open-source}/coordinators/<slug>/lease.json`;
- run evidence at `$XDG_STATE_HOME/my-agent-dojo/agent-coordination/{personal,open-source}/runs/<date-slug>/`;
- archives at `$XDG_DATA_HOME/my-agent-dojo/agent-coordination/{personal,open-source}/archives/coordinators/`;
- first-party command store roots under `$XDG_STATE_HOME/my-agent-dojo/<command>/`, which run evidence records as `store_root`.

This repository's ADR lifecycle replaces an accepted ADR only through reciprocal `supersedes` and `superseded_by` links, so those paths change only through a replacement for ADR 0002. The review of ADR 0005 also found a safety rule any replacement must keep: two coordinators must never take different acquisition locks or scan different lease roots, or both can claim the same worktree.

Facts on the maintainer's machine on 12 December 2026: `$XDG_STATE_HOME/my-agent-dojo/agent-coordination/` holds 152 entries, including standing orders, coordinator folders and shared tools that coordinators call by path. In this repository, `src/copy-home/leases.ts`, `tests/copy-home.test.ts`, `tests/support/copy-home-loss-fixture.ts` and ADR 0004 (kind 8) name the old path. Four files in `nathanvale/skills` name it too.

Decision question: how does agent coordination move to `nathanvale.com` while keeping one lock and one lease root at every moment?

## Decision drivers

1. **One lock, one lease root.** At no moment can two coordinators acquire leases under different locks or scan different roots.
2. **No live work disturbed.** An active or paused coordinator, or an open recovery case, is never moved under it.
3. **Lifecycle compliance.** ADR 0002 is replaced through reciprocal links, not read through another ADR.
4. **Run evidence stays findable.** Recorded `store_root` values that point at old roots still resolve for recovery checks.
5. **Bounded change.** Code, tests, documents and folders change in one reviewable step with a clear rollback.

## Considered options

- **Option A.** Paused cutover: stop coordination, move the folders and switch the code in one maintenance window, with no period where both roots are live.
- **Option B.** Dual-root period: code takes both locks in a fixed order and scans both lease roots until migration ends.
- **Option C.** Keep agent coordination under `my-agent-dojo` permanently, as a named exception to ADR 0005.

## Decision

**Decision authority:** Nathan (project maintainer). Proposed on 12 December 2026; not yet accepted.

We propose **Option A** because it is the only option that meets driver 1 without new locking code, and it meets driver 2 by refusing to start while any coordinator is active or paused.

On acceptance, this ADR supersedes ADR 0002 and replaces it in full, with these changes:

1. **Paths.** Every `my-agent-dojo/agent-coordination/` path in ADR 0002 reads `nathanvale.com/agent-coordination/`, in the state home, the data home and the runtime directory. Every first-party command store root `$XDG_STATE_HOME/my-agent-dojo/<command>/` reads `$XDG_STATE_HOME/nathanvale.com/<command>/`. Every other rule of ADR 0002 stays as it is.
2. **Old roots stay readable for recovery.** ADR 0002 already uses a run's recorded `store_root` exactly as recorded, so journals under an old `my-agent-dojo/<command>/` root are still checked before pruning. A store that has not moved yet is found the same way.
3. **Cutover.** One maintenance window, run with the maintainer's explicit approval:
   1. Take the old exclusive acquisition lock and hold it to the end of step 5.
   2. Stop and release the lock if any lease is `active` or `paused`, or any run has `RECOVERY-OPEN.json`.
   3. Move `<base>/my-agent-dojo/agent-coordination/` to `<base>/nathanvale.com/agent-coordination/` in the state and data homes with a same-volume `mv`, refusing if the target exists.
   4. Install the code that reads and locks only the new root.
   5. Release the old lock. From now on only the new lock exists.
   6. Run `copy-home check --remote` and the census, and compare them with a run taken before step 1.
4. **Rollback.** If step 4 or 6 fails, move the folders back and reinstall the previous code before any coordinator starts.

## Consequences

- **Positive.** Coordination lives in the same suite folder as every other first-party tool. There is never more than one live lock or lease root. ADR 0005's exception ends.
- **Negative.** Coordination stops for one maintenance window. Shared tools and standing orders that call files by their old path must be updated in the same window, in this repository and in `nathanvale/skills`.
- **Neutral.** Run evidence that records an old `store_root` keeps working, because the root is used as recorded.

## Options and tradeoffs

| Driver | Option A (paused cutover) | Option B (dual root) | Option C (stay) |
| --- | --- | --- | --- |
| One lock, one lease root | Strong. Only one root is live at a time. | Partial. Safe only if every tool takes both locks in the same order. | Strong. Nothing changes. |
| No live work disturbed | Strong. Refuses while any coordinator is active or paused. | Strong. Nothing moves under a live coordinator. | Strong. |
| Lifecycle compliance | Strong. Reciprocal supersession. | Strong. Same. | Partial. A lasting exception to ADR 0005. |
| Run evidence findable | Strong. Recorded roots are used as recorded. | Strong. | Strong. |
| Bounded change | Good. One window, one code change. | Weak. New two-lock code that must later be removed. | Strong. |

### Option A

- **Good.** Simple and safe; no new locking code.
- **Bad.** Needs a quiet window with no active or paused coordinators.

### Option B

- **Good.** No downtime.
- **Bad.** Two-lock code is easy to get wrong, and every tool that locks must change in step.

### Option C

- **Good.** Nothing moves.
- **Bad.** The suite folder keeps two names, which is what ADR 0005 set out to end.

## Confirmation

- **Acceptance gate.** The maintainer approves moving this ADR to `accepted`. In the same change, this ADR gains `supersedes: 0002-coordinator-leases-and-retention.md` and ADR 0002 gains `status: superseded` and `superseded_by: 0006-agent-coordination-in-the-nathanvale-com-suite-folder.md`, with its body preserved.
- **Code.** `loadLeases()` and the lock read only `nathanvale.com/agent-coordination`; `rg 'my-agent-dojo/agent-coordination' src tests` returns nothing; `bun run check` passes.
- **Recovery.** A test records a run whose `store_root` is under `my-agent-dojo` and shows an open journal there still blocks pruning.
- **Disk.** After the window, no `agent-coordination/` folder is left under any `<base>/my-agent-dojo/`, and `copy-home check --remote` reports no new finding.

## References

- [ADR 0002: Coordinator leases and retention](0002-coordinator-leases-and-retention.md)
- [ADR 0004: Where agent copies live](0004-where-agent-copies-live.md)
- [ADR 0005: Suite folder named after the maintainer's domain](0005-suite-folder-named-after-the-maintainer-domain.md)
- Review threads on pull request #29 (agent-engineering)
