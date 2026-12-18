# Coding Standards

Cross-package rules. A rule enters with witnessed evidence in two or more
packages, or by a dated maintainer instruction recorded in `lessons.md`; a
single-package rule lives in that package's `CODING_STANDARDS.md`, which
points here instead of restating. Delete a rule the moment tooling and its
configuration fully confess it.

[Lessons](lessons.md) records each rule's admitting evidence or instruction,
and names the rules admitted by instruction and those with no recorded
evidence yet. A candidate enters this file or a package standards file through
a reviewed pull request that records its witnesses or dated instruction in
`lessons.md`.

| Rule | Enforced by |
| --- | --- |
| Test execution | `test-runner` skill |
| Independent oracle | Review; planted-fault RED/GREEN |
| Observed evidence crosses a real boundary | Pinned covered/skipped counts |
| Tests wait on events | Review |
| One owner per sealed vocabulary and fake | Review |
| Required copies are Marked blocks | Each repository's drift check |
| Import aliases are resolver contracts | Typecheck plus architecture tooling |
| Creation is not readiness | Review |
| Paths resolve before they compare | Review |
| Refuse before the first write | Review |
| A failed final write reports unknown | Review |
| Parse structured text with its parser | Review; one must-refuse input per syntax form |
| Tests own their processes | Review |
| Test the class | Review |
| Hosted timeouts have measured bounds | Review |
| Rename outright | Review |
| Use the tool's real command | Review |
| One token counter | `check:file-size` |
| Names | `taxonomy-design` skill; names check |
| Glossary words | Names check |
| Command design | Kernel guide skill |
| 1Password references | Review |
| Pull request body | `pr` skill |
| Prose by reader | Review |
| Exports, type leaks, complexity, suppressions | Fallow config and `fallow-gate.sh` |

## Rules

### Test execution

- Before changing tests, complete the owning test-design brief. Prove the
  public, process, or durable-state seam named by the requirement; helper-only
  proof does not substitute for it.
- After a broad suite failure, inventory every failing row, partition failures
  by cause, and reproduce one representative per group before editing. Never
  mass-update expectations.
- Before rerunning an expensive suite, name the new evidence sought, retain its
  complete output, and pass focused proof for the changed cause.
- Bun test, coverage, repair, or triage: use `test-runner`.

### Fallow

Fallow's configuration and gate output are the rule. Judgement it cannot make:

- Declare every script invoked by a hook, `SKILL.md`, `package.json` script, launchd job, or shell as a runtime root in `.fallowrc.json` `entry`; a dead-code report on it means a missing root, not dead code.
- Extract by responsibility when a health threshold fails; a complexity suppression hides the problem from the gate.
- Use an inline `fallow-ignore` only for a genuine false positive. The gate checks that it has a reason, not that the finding was false.

### Independent oracle: no tautological tests

A test's expected value comes from a source independent of the code that
produced the actual value: a literal, a test-owned table, or a separately
admitted constant. A catalog or sealed vocabulary supplies the domain to
enumerate, never the expected value. Mark a deliberately restated constant as
an independent oracle so a dedupe pass does not hoist it into the code under
test.

Assert test-owned expected identities before checking each returned row, or
assert an independently expected count when identities do not matter. An empty
collection must not pass a row-by-row check vacuously.

Name the observable behavior each test proves and one plausible wrong behavior
that makes it fail. A matching helper result or mock call count alone does not
prove a public outcome. For a regression test, or a new or disputed proof
claim, demonstrate RED with a disposable perturbation (or on the unfixed code),
then restore GREEN in the same harness.

### Tests wait on events

Drive time with a fake clock, or wait on a ready file, log line, or barrier.
A sleep or a wall-clock tolerance passes on an idle machine and races under
load. Treat a flaky test as a race to fix, never as a retry to add.

### Observed evidence crosses a real boundary

An evidence row claims coverage only when a real process produced its observed
values. Scaffolds default to a non-covered status; each skip carries a
rationale the test asserts non-empty; covered and skipped counts are pinned
exactly, so downgrading a proven row is a reviewable edit.

### One owner per sealed vocabulary and per test fake

A sealed list, fixture, or fake exists once; every consumer imports it. Treat
a second copy as a defect: copies drift, and each consumer then proves a
different contract while claiming the same one.

The same holds for every rule, value, type, helper and document: import it or
point to its owner, and propose folding any second copy you find. A copy kept
on purpose names its reason and has a test proving it matches. A fix every
consumer of a shared owner (a template, a core library, a kernel) would need
goes into that owner, and consumers adopt it by upgrade.

### Required copies are Marked blocks

When a consumer must carry its own copy to stay self-contained, such as an
installed skill or a generated repository's file, keep one source and write
each copy as a Marked block: the lines between two Block markers that name the
tool owning them. Edit the source, then run that tool's sync command. A check
fails on any drift and names the sync command as its repair. Every other second
copy falls under the one-owner rule above. The terms and the reference reader
and writer are agent-repo-template's (`GLOSSARY.md`, "Marked blocks";
`scripts/marked-block.ts`).

### Import aliases are resolver contracts

- Admit an alias through repository architecture before use.
- Map a cross-Module alias only to the Module Interface.
- Prefer runtime-owned package imports or self-references.
- Use `compilerOptions.paths` only when the runtime or bundler owns the same
  mapping.
- Keep one canonical import spelling per seam.
- Prove typecheck, tests, production build or execution, and architecture
  tooling.
- Preserve an accepted relative-import rule until its owning decision changes.

### Creation is not readiness

A reply that proves a resource exists never proves it can accept the next
dependent call. Before dispatching to a just-created resource, prove readiness
through an owned observable, or treat the dependency's structured "not ready"
rejection as a bounded same-identity retry, admitted only with evidence the
rejection is pre-launch and side-effect-free. A rejection that outlives the
bound is a classified failure, never an unknown outcome.

### Paths resolve before they compare

Resolve a root once to its real path before joining or comparing anything
under it. Refuse a path that leaves the root through a link or a `..` segment,
and act only on regular, unlinked files. String path work (join, resolve,
relative) treats links as plain folders, and macOS temp folders are links, so
test under a linked temp folder.

### Refuse before the first write

Check every condition that can refuse before the first change. A refusal
after a write leaves a half-done state; a late refusal parks the attempt on its
own branch and steps back.

### A failed final write reports unknown

Any path that returns a result after its final write failed reports the
outcome as unknown, never as a clean result.

### Parse structured text with its parser

Read a structured language (TypeScript, Markdown, YAML, TOML, JSON) with its
parser or syntax tree, never regular expressions over its text. Give reviewers
one must-refuse input per syntax form.

### Tests own their processes

A test harness owns its children by process group and reaps them, and removes
its temp folders, on every exit path.

### Test the class

A change that closes a class of input gets a generated or property-style test
of the whole class in its first round, not after a review finds the next spot.

### Hosted timeouts have measured bounds

A test that times out on the hosted check gets an explicit, measured bound with
its reason, never a bare retry. A timing failure on a busy local machine is not
evidence; the hosted check decides.

### Rename outright

A renamed or removed command, option, file or name is dropped outright, and
every caller is updated in the same change: no alias, shim or "renamed to"
notice.

### Use the tool's real command

Call the tool's own command (for example `changeset version`); add only the
checks it lacks.

### One token counter

Count tokens with `tiktoken` at the template's pinned version, encoding
`o200k_base`, `encode_ordinary`, over UTF-8 text: `bun run check:file-size` in
a repository made from the template. A repository without it adopts it by
template upgrade. Never write another counter, use another encoding, or
estimate by words.

### Names

Choose every name (file, folder, symbol, test, setting, command, glossary word)
with the `taxonomy-design` skill after reading the glossary, and a front
matter key from the repository glossary: one preferred term per concept, no
homographs. Run `/frontmatter-design` when a person asks; an agent cannot load
it on its own.

### Glossary words

A new domain word goes into its repository's `GLOSSARY.md` in the same pull
request. A kernel word lives only in the kernel's glossary; a word for a tool
both kernel and template carry is owned by the template and copied to the
kernel. A glossary at its 5,000-token cap is split into context glossaries that
`GLOSSARY-MAP.md` points to, entries moved word for word; never shorten, merge
or drop a definition to make room.

### Command design

The kernel guide skill (`skills/agent-cli-kernel/` in agent-cli-kernel) owns
command design and naming. The `cli-design` skill is deprecated: never read,
follow or cite it.

### 1Password references

- The machine-local map refers to each item by ID,
  `op://<vault id>/<item id>/<field>` (IDs survive a rename, names do not).
  Code, config, skills, docs and tests refer to the item by its plain label,
  never by ID or by name.
- No 1Password vault, item or account ID in any repository, public or
  private: code, config, skills, docs, tests or commit messages. A repository
  names a plain label; the label-to-reference map lives on each machine in
  `$XDG_CONFIG_HOME/<suite>/<tool>/` (folder `0700`, file `0600`) and shows the
  readable name beside each ID.
- Exempt: fixture vaults that never reach 1Password, and fixed 1Password
  vault names that are not IDs.
- An ID found in a repository moves to a label in the next change to that
  repository; history is not rewritten.

### Pull request body

Write it with the `pr` skill; its layout overrides any other. Without the
skill, use its three sections in order with nothing above them: `## Summary`
(open with the smallest diagram, diff sketch, tree or pseudocode that makes the
point), `## Evidence` (paired `**Before:**` and `**After:**`, each real output,
a test run or a screenshot), `## Merge Danger` (a `**Door:**` line, one-way or
two-way, and a `**Blast Radius:**` line). Names tables, parked findings and
review history follow. Link tickets with "Part of", so GitHub never closes a
ticket on merge.

### Prose by reader

Commit messages, pull request descriptions, docs, READMEs, issues and comments
for a person follow `technical-writing`. Briefs, skills, instruction files,
reports to another agent and names follow `writing-for-agents`.
