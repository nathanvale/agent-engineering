# Standards Lessons

The witnessed evidence that admitted each rule in
[CODING_STANDARDS.md](CODING_STANDARDS.md). Add a lesson here when a rule
enters or a violation recurs after admission.

## Independent oracle: no tautological tests

Lesson: four packages carried this defect on one audit day. Review of one package caught
a hoist that replaced a test's literal list with the predicate under test;
two other packages each compared a catalog to itself through copied
expected fields; a fourth package recomputed expectations by calling the
production function.

## Observed evidence crosses a real boundary

Lesson: one package shipped an eighteen-station manifest reporting full
observed coverage with zero processes run, on its public API. A second package
solved the identical problem honestly with real spawns, pinned counts, and
per-skip rationales.

## One owner per sealed vocabulary and per test fake

Lesson: one package declared its baseline exit codes in two files and restated a
sealed mutation list in three fixtures; a second package's two copies of one
fake runtime drifted on probe stderr; a third package duplicated a
manifest byte-for-byte across two test files.

## Creation is not readiness

Lesson: an agent-runner package called `herdr agent start` 8ms after `pane split`
returned ok; the split proved the pane existed, not that its shell was at a
prompt. The same pane was ready in 5ms in one run and 220ms in another, so the
race passed every local check and failed a native receipt-backed run with a
misclassified unknown startup effect. (Admitted with single-package evidence
by explicit instruction on 2026-08-24; two call sites witnessed.)

## Tests wait on events

bun-typescript-template PR #6 repaired sleep and load races in b077b0b,
4386b03 and 2b2907a (a race test caught its planted fault in 48 of 50 runs).
Flaky-test repairs were needed in four other sessions across other projects
and Herdr work. A laptop at load 38 to 120 failed timing bounds that a quiet
Mac mini passed.

## Independent oracle: regression RED

The rule was restated as "prove regression tests fail before and pass after"
for a bug fix that the new-or-disputed wording did not cover.

## One owner per sealed vocabulary and per test fake: every owner

Lesson: the same drift reached rules, helpers and documents, not only
vocabularies and fakes: a template fix had to be repeated by hand in each
generated repository, and a wiki fix in each wiki built on the core. Broadened
by explicit instruction on 2026-11-28 and 2026-11-29 (one source of truth;
uplift shared fixes to the shared owner).

## Paths resolve before they compare

Lesson: seven sightings in five packages. The template's upgrade format step
followed a symbolic link, then a hard link (two review rounds of one pull
request); a wiki notes check and a wiki filing helper followed symlinked
folders; the kernel's state journal reader and lock probes compared string
paths against real paths (macOS `/tmp` links into `/private`); setup collapsed
`T/hop/..` before the link was followed; agent-gates and agent-doorway each
accepted a `..` path through a linked folder; a dotfiles disk-hygiene job
followed a symlinked folder out of the temp area and deleted there.

## Refuse before the first write

Lesson: the kernel's pin move made a branch and then refused, three times
across two review rounds (once leaving the refused kernel installed); the
template's upgrade left a half-recorded state on an interrupted path.

## A failed final write reports unknown

Lesson: the kernel reported a clean result after a failed final write on two
separate paths (completion and intent settlement). (Admitted with
single-package evidence by explicit instruction on 2026-12-02; two call sites
witnessed.)

## Parse structured text with its parser

Lesson: three packages matched structured text by hand and missed a new form
in every review round: agent-gates (six rounds, then a real parser), a wiki's
Markdown and YAML scanner (then render-and-compare and a YAML parser), and the
template's upgrade code finding declarations by text.

## Tests own their processes

Lesson: nine orphaned kernel lifecycle test processes ran up to three days; a
wiki test suite left 317 temp folders per run; agent-gates acceptance scripts
and worker stubs left scratch behind. A machine reached 6 GB free.

## Test the class

Lesson: agent-gates needed 15 review rounds on one pull request, and the
template and skills packages each took three rounds of one spot at a time. A
generated test of the class from the first round took two wiki-core pull
requests from 316 failures to 0 and from 71 to 0.

## Hosted timeouts have measured bounds

Lesson: hosted runners timed out the template's fault replay, an agent-gates
race test, and four unrelated dotfiles tests just over Bun's 5,000 ms default.
Bare retries hid the class.

## Rename outright

Admitted by explicit instruction on 2026-11-26 (no legacy support; keep every
caller current).

## Use the tool's real command

Admitted by explicit instruction on 2026-11-23, during the agent-gates
changesets work: call the real command and add only the missing checks.

## One token counter

Lesson: agent-credentials, agent-gates, agent-doorway and setup each lacked
`check:file-size`, and counts made by other methods disagreed with it.
Admitted together with an explicit instruction on 2026-11-30 (one standard
tokenizer for every agent).

## Names

Lesson: the template and kernel names checks refuse homographs and unrecorded
words. Admitted by explicit instruction on 2026-11-24 and 2026-11-30 (names
come from the taxonomy skill, not from asking). Front matter keys come from
the repository glossary by explicit instruction on 2026-12-08 at 14:06 (approval
of skills PR 57, which made `frontmatter-design` typed-only).

## Glossary words

Lesson: the template's and kernel's names checks enforce the kernel and
template glossary split. Splitting at the cap, never cutting, was admitted by
explicit instruction on 2026-11-28.

## Command design

Admitted by explicit instruction on 2026-11-28: the `cli-design` skill is
deprecated and the kernel guide skill is the only owner. The deprecated skill
still appears in installed skill lists, so the guard stays.

## 1Password references

Admitted by explicit instruction on 2026-12-02. A rename keeps an ID while a
move or re-creation changes it (tested that day); a repository made public
later keeps every ID in its history, so private repositories follow the same
rule.

## Pull request body

Admitted by explicit instruction: every repository's pull requests use the
`pr` skill's layout, and tickets are linked with "Part of" (2026-11-29) so a
merge never closes one by itself.

## Prose by reader

Admitted by explicit instruction on 2026-11-23: person-facing prose follows
`technical-writing`, agent-facing prose follows `writing-for-agents`.

## Rules admitted by instruction

A failed final write reports unknown, Rename outright, Use the tool's real
command, Command design, 1Password references, Pull request body, and Prose by
reader were each admitted by the dated maintainer instruction recorded in its
own lesson. Record a witness here the next time one of these rules catches or
misses a defect.

## Required copies are Marked blocks

Lesson: agent-repo-template writes its coding standards into each generated
`CODING_STANDARDS.md` and its check and naming routes into `AGENTS.md` as
Marked blocks with a drift check (PR 269 at e9185166, PR 270 at d3df2fc4). The
skills repository keeps each package `AGENTS.md` facts block in step the same
way (`skills agents sync` and `skills agents check`). In the same repository,
three skills (test-design, typescript-design, node-design) carried hand-copied
shared text; within one session an editor trimmed the Review mode wording in
two of them and not the third, and only an evaluation run noticed (3 December
2026).

## Rules with no recorded evidence

Test execution, Import aliases are resolver contracts, and the Fallow
judgement bullets predate this file and have no witnessed evidence recorded
here. The Fallow rules restate what `.fallowrc.json` and `fallow-gate.sh`
enforce. Record a witness here the next time one of these rules catches or
misses a defect; until then, treat them as unproven.
