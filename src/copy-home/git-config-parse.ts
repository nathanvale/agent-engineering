export type ConfigEntry = {
  readonly section: string;
  readonly subsection: string | undefined;
  readonly key: string;
  readonly value: string;
};

type ValueParseState = {
  out: string;
  pendingSpace: string;
  inQuotes: boolean;
  done: boolean;
};

function joinContinuationLines(content: string): readonly string[] {
  const rawLines = content.replaceAll("\r\n", "\n").split("\n");
  const joined: string[] = [];
  let buffer = "";
  for (const rawLine of rawLines) {
    if (rawLine.endsWith("\\") && !rawLine.endsWith("\\\\")) {
      buffer += rawLine.slice(0, -1);
      continue;
    }
    joined.push(buffer + rawLine);
    buffer = "";
  }
  if (buffer.length > 0) joined.push(buffer);
  return joined;
}

function decodeEscape(next: string | undefined): string {
  if (next === "n") return "\n";
  if (next === "t") return "\t";
  if (next === "b") return "\b";
  return next ?? "";
}

function unescapeQuoted(raw: string): string {
  let out = "";
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === "\\" && i + 1 < raw.length) {
      i++;
      out += decodeEscape(raw[i]);
      continue;
    }
    if (ch !== undefined) out += ch;
  }
  return out;
}

function parseSectionHeader(
  line: string,
):
  | { readonly section: string; readonly subsection: string | undefined }
  | undefined {
  const quoted = /^\[([A-Za-z0-9-]+)\s+"((?:[^"\\]|\\.)*)"\]/.exec(line);
  if (quoted?.[1] !== undefined && quoted[2] !== undefined) {
    return {
      section: quoted[1].toLowerCase(),
      subsection: unescapeQuoted(quoted[2]),
    };
  }
  const dotted = /^\[([A-Za-z0-9-]+)\.([^\]]+)\]/.exec(line);
  if (dotted?.[1] !== undefined && dotted[2] !== undefined) {
    return {
      section: dotted[1].toLowerCase(),
      subsection: dotted[2].trim().toLowerCase(),
    };
  }
  const plain = /^\[([A-Za-z0-9-]+)\]/.exec(line);
  if (plain?.[1] !== undefined) {
    return { section: plain[1].toLowerCase(), subsection: undefined };
  }
  return undefined;
}

function stepUnquotedValueChar(ch: string, state: ValueParseState): void {
  if (ch === "#" || ch === ";") {
    state.done = true;
    return;
  }
  if (ch === '"') {
    if (state.out.length > 0) state.out += state.pendingSpace;
    state.pendingSpace = "";
    state.inQuotes = true;
    return;
  }
  if (ch === " " || ch === "\t") {
    state.pendingSpace += ch;
    return;
  }
  if (state.out.length > 0) state.out += state.pendingSpace;
  state.pendingSpace = "";
  state.out += ch;
}

function parseConfigValue(rawValue: string): string {
  const state: ValueParseState = {
    out: "",
    pendingSpace: "",
    inQuotes: false,
    done: false,
  };
  for (let i = 0; i < rawValue.length && !state.done; i++) {
    const ch = rawValue[i];
    if (ch === undefined) continue;
    if (!state.inQuotes) {
      stepUnquotedValueChar(ch, state);
      continue;
    }
    if (ch === "\\") {
      i++;
      state.out += decodeEscape(rawValue[i]);
    } else if (ch === '"') {
      state.inQuotes = false;
    } else {
      state.out += ch;
    }
  }
  return state.out;
}

function parseKeyValueLine(
  trimmed: string,
  section: string,
  subsection: string | undefined,
): ConfigEntry | undefined {
  const eqIndex = trimmed.indexOf("=");
  if (eqIndex === -1) {
    const key = parseConfigValue(trimmed).trim().toLowerCase();
    return key.length > 0
      ? { section, subsection, key, value: "true" }
      : undefined;
  }
  const key = trimmed.slice(0, eqIndex).trim().toLowerCase();
  if (key.length === 0) return undefined;
  return {
    section,
    subsection,
    key,
    value: parseConfigValue(trimmed.slice(eqIndex + 1)),
  };
}

export function parseGitConfigText(content: string): readonly ConfigEntry[] {
  const entries: ConfigEntry[] = [];
  let section: string | undefined;
  let subsection: string | undefined;
  for (const line of joinContinuationLines(content)) {
    const trimmed = line.trimStart();
    if (
      trimmed.length === 0 ||
      trimmed.startsWith("#") ||
      trimmed.startsWith(";")
    ) {
      continue;
    }
    if (trimmed.startsWith("[")) {
      const header = parseSectionHeader(trimmed);
      if (header !== undefined) {
        section = header.section;
        subsection = header.subsection;
      }
      continue;
    }
    if (section === undefined) continue;
    const entry = parseKeyValueLine(trimmed, section, subsection);
    if (entry !== undefined) entries.push(entry);
  }
  return entries;
}
