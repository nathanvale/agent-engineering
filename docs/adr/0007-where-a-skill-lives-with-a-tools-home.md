---
status: proposed
---

# Where a skill lives, with a home for tool plugins

## Context and problem

[ADR 0003](0003-where-a-skill-lives.md) places every skill by five first-match rules across Claude Code, Codex, and Antigravity, with one named exception: the connectors plugin, which ships its own command-line tool and release pin, and whose skills call that tool.

A second plugin home of that kind is planned and not yet on GitHub. `nathanvale/agent-tools` is to be a public plugin marketplace laid out like `anthropics/claude-plugins-official`. Each of its plugins (reminders first) ships its own command-line tool, and that plugin's skills call the tool. ADR 0003 has no rule that admits it: under rules 1 to 5 its skills would sit in the public skills plugin, apart from the tools they call. The maintainer also intends agent-tools to absorb the connectors plugin later, leaving one home for plugins that ship tools.

Decision question: where do skills of a plugin that ships its own command-line tool live, and how do the rules admit a second such home without weakening the others?

## Decision drivers

1. **Single source across harnesses.** One skill folder serves Claude Code, Codex, and Antigravity without a build step or per-harness copies.
2. **Version alignment with code.** A skill that describes one repository, package, or tool upgrades and branches with it.
3. **Trust-boundary and project isolation.** Public skills stay free of private context, project-group skills stay out of unrelated sessions, and no skill floats in a harness user skills folder.
4. **Predictable invocation and listing budget.** Typed-only skills stay hidden from automatic model selection, remain invocable by name, and do not crowd out automatic skills.
5. **Clear ownership for third-party skills.** Third-party skills stay separate from maintainer-authored skills so updates and licences remain easy to track.
6. **Checkable homes.** The guard decides whether a skill is in a home by plugin name or marketplace source, without judging what a plugin does.
7. **One home for tool plugins.** Plugins that ship their own command-line tool converge on one home over time.

## Considered options

- **Option A.** A second named exception for agent-tools, keeping the connectors exception until agent-tools absorbs the connectors plugin.
- **Option B.** A general rule: any plugin that ships its own command-line tool is its own skill home, in place of named exceptions.
- **Option C.** No change: agent-tools skills are placed by rules 1 to 5.

## Decision

**Decision authority:** The maintainer.

We recommend **Option A** because it is the only option that meets all seven drivers once agent-tools absorbs the connectors plugin, and the maintainer asked for a named home for tools.

On acceptance this ADR supersedes `0003-where-a-skill-lives.md`. In that change, ADR 0003 keeps its body and gets `status: superseded` and `superseded_by: 0007-where-a-skill-lives-with-a-tools-home.md`, and this ADR gets `status: accepted` and `supersedes: 0003-where-a-skill-lives.md`.

### Rules (unchanged from ADR 0003)

Every skill is placed by the first rule that matches:

1. A skill that describes only its repository's own code or workflow, kept there by the repository's skill process, lives in that repository's `.agents/skills/` or `skills/` (with any `.claude/skills/` link). This covers the maintainer's repositories and team repositories whose owners keep the skill.
2. A skill shipped by a package (for example `agent-cli-kernel`) comes from the installed package version. Never copy it.
3. The maintainer's own skills for a project group whose repositories the maintainer does not own live in a private plugin for that group, unless rule 1 applies.
4. A third-party skill lives, unchanged, in the private plugin of vendored third-party skills, with its licence and source commit beside it.
5. Every other skill lives in the maintainer's public skills plugin (`nathanvale-skills`) or private skills plugin, chosen by privacy.

The maintainer keeps the map from private plugin roles to plugin names privately.

### Named exceptions

Each is its own skill home, for the same reason as rule 2: its plugins ship their own command-line tool and its skills call that tool.

- **The connectors plugin.** The maintainer, 25 November 2026 at 14:32 AEDT: "Yes, the exception".
- **agent-tools**: every plugin from the `nathanvale/agent-tools` marketplace (for example `reminders`), whatever its plugin name. The maintainer, 12 December 2026 at 09:46 AEDT: "happy to have a new one for just tools, which will ... eventually ... retire connectors." Each such plugin is bound by the cross-harness plugin contract, including its install and manifest bullets. When agent-tools absorbs the connectors plugin, a new ADR retires the connectors exception.

### Cross-harness plugin contract (ADR 0003's, extended to named-exception plugins)

- **Zero floating skills.** No `SKILL.md` sits in any harness user skills folder.
- **Installed in all three harnesses.** Each plugin home from rules 3 to 5, and each plugin of a named exception, is installed in Claude Code, Codex, and Antigravity.
- **Dual static manifests.** Each plugin home from rules 3 to 5, and each plugin of a named exception, carries `.claude-plugin/plugin.json` (Claude Code and Codex) and `plugin.json` (Antigravity).
- **Dual typed-only markers.** Each typed-only skill sets `disable-model-invocation: true` in `SKILL.md` frontmatter (Claude Code and Antigravity) and `policy.allow_implicit_invocation: false` in `agents/openai.yaml` (Codex).
- **Enabled plugins for typed-only skills.** A turned-off Antigravity or Codex plugin's skills cannot be invoked by typing, so typed-only skills never sit in one.
- **Project-only wiring.** Claude Code enables a project-group plugin in `.claude/settings.local.json`. Codex sets `enabled = false` in user settings and `enabled = true` in the trusted project's `.codex/config.toml`. Antigravity loads a plugin folder placed in the project's `.agents/plugins/`.
- **True archival.** Archiving a skill removes it at its source, not by a settings toggle, so all three harnesses lose it together. The maintainer, 25 November 11:23: "it has to be a true archival".

## Changes from ADR 0003

- A second named exception, agent-tools: every plugin from the `nathanvale/agent-tools` marketplace, bound to the cross-harness plugin contract.
- The contract's install and manifest bullets cover each plugin of a named exception, not only plugin homes from rules 3 to 5.
- The intent that agent-tools absorbs the connectors plugin, retired by a new ADR.
- Drivers 6 and 7, and driver 2 also covers tools.
- The guard's `outside-home` rule admits both named exceptions, matching agent-tools by marketplace source, and `missing-manifest` also covers each plugin of a named exception.
- One new revisit trigger and one new open question (Gemini).

## Consequences

- **Positive.** Tool plugins keep each skill in the same release as the tool it calls. The guard checks one plugin name (connectors) and one marketplace source (agent-tools) instead of judging plugins. The path to one tool home is recorded.
- **Negative.** Two tool homes exist until absorption. Each named-exception plugin, the connectors plugin included, must carry two manifests and be installed in all three harnesses.
- **Neutral.** Rules 1 to 5 and the private mapping stay as ADR 0003 set them. The contract keeps ADR 0003's bullets; only the install and manifest bullets widen to named-exception plugins.

## Options and tradeoffs

| Driver | Option A (second named exception) | Option B (general tool-plugin rule) | Option C (no change) |
| --- | --- | --- | --- |
| Single source across harnesses | Strong. The contract binds agent-tools. | Strong if each new home adopts the contract. | Strong. |
| Version alignment with code | Strong. Skills ship with their tool. | Strong. | Fails. Skills sit apart from the tools they call. |
| Trust-boundary and project isolation | Strong. Public agent-tools; connectors stays private. | Weak. Any tool plugin becomes a home without review. | Strong. |
| Predictable invocation and listing budget | Strong. Same markers. | Moderate. Unreviewed homes may skip markers. | Strong. |
| Clear ownership for third-party skills | Strong. Rule 4 unchanged. | Weak. A third-party tool plugin could claim home status. | Strong. |
| Checkable homes | Strong. One plugin name (connectors) and one marketplace source (agent-tools). | Weak. The guard must judge "ships a tool". | Strong. |
| One home for tool plugins | Partial until absorption, then strong. | Fails. Homes multiply. | Weak. Retains only the connectors home; agent-tools stays outside. |

### Option A

- **Good.** Keeps skills with their tools, stays checkable by plugin name and marketplace source, and records the absorb-and-retire path.
- **Bad.** Each later tool home needs its own ADR.

### Option B

- **Good.** No ADR for each new tool plugin.
- **Bad.** Homes multiply unreviewed, and the guard must judge plugin contents.

### Option C

- **Good.** No rule change.
- **Bad.** Splits each skill from the tool it calls, against driver 2 and the maintainer's request.

## Confirmation

### Design acceptance gate

- Independent cross-model review passes with zero P0 and zero P1 findings.
- Automated privacy scan confirms zero private plugin names, employer names, private repositories, or local home paths in this ADR and `GLOSSARY.md`.
- The maintainer approves the move from `proposed` to `accepted`.

### Implementation confirmation

ADR 0003's guard, with its seven rules, exits non-zero on any failure; its placement stays open. Only `outside-home` and `missing-manifest` change:

- `floating-skill`: a `SKILL.md` in any harness's user skills folder (Claude Code, the shared agents folder, Codex, or Antigravity).
- `outside-home`: a plugin skill outside the plugin homes and the two named exceptions, matched as the plugin named `connectors` and any plugin whose marketplace source is `nathanvale/agent-tools`.
- `missing-manifest`: a plugin home from rules 3 to 5, or a plugin of a named exception, that lacks `.claude-plugin/plugin.json` or `plugin.json`.
- `name-clash`: a repository skill that shares a name with a plugin skill.
- `typed-drift`: a declared typed-only skill missing either typed-only marker.
- `auto-drift`: an automatic skill that carries either typed-only marker.
- `undeclared`: a plugin skill with no row in its repository's declaration file.

### Revisit triggers

- Codex honours `disable-model-invocation: true`, removing the need for `agents/openai.yaml`.
- Antigravity adds per-skill disabling, or testing confirms whether `.agents/plugins/` accepts symlinks.
- A harness drops support for `.claude-plugin/plugin.json` or changes its plugin manifest path.
- agent-tools absorbs the connectors plugin: retire the connectors exception by a new ADR.

## Open questions

- **Third-party typed-only skills in Codex.** Codex ignores `disable-model-invocation: true`, so third-party skills without `agents/openai.yaml` still appear in its automatic listing. Options are turning them off by name with `[[skills.config]]` or asking upstream authors to add `agents/openai.yaml`.
- **Guard placement.** The proposed split runs drift and manifest rules in each plugin repository's check (later the starter kit's skills layer) and the home-folder rule as a read-only doctor command.
- **Private mapping.** Concrete plugin names and skill-to-group membership remain for the maintainer to assign privately.
- **Gemini.** Whether agent-tools also targets the Gemini command-line tool as a fourth harness, and which plugin manifest it reads. Until decided, the harness set stays Claude Code, Codex, and Antigravity.

## References

- [ADR 0003: Where a skill lives](0003-where-a-skill-lives.md)
- [ADR 0001: Local state and domain storage boundaries](0001-local-state-and-domain-storage-boundaries.md)
- [Agent Engineering glossary](../../GLOSSARY.md)
