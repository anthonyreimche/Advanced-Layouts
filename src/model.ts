// The pure model. A module layout is a named arrangement of one module's dock.
// A workspace is one of Safelight's saved layouts: Safelight applies it,
// lists it in the Layout menu and switches its extensions, and this extension
// remembers which module layout each of its modules came from ("parts"), so
// updating a module layout updates every workspace built from it.

import type { ExtensionFile, ModuleLayoutDef, WorkspaceLock } from "./safelight";

export interface ModuleLayout {
  id: string;
  name: string;
  def: ModuleLayoutDef;
}

export interface LayoutsState {
  /** Module layouts by module id, in the order the person keeps them. */
  modules: Record<string, ModuleLayout[]>;
  /** By workspace id: the module layout each module's arrangement came from. */
  parts: Record<string, Record<string, string>>;
  /** Workspace ids, in the order the person keeps them. */
  order: string[];
  /** By workspace id: the modules whose arrangement belongs to no module
   *  layout because the person deleted the one it came from, so it isn't made
   *  into one again. Missing from state stored before 1.0.2. */
  unlinked?: Record<string, string[]>;
}

export const EMPTY_STATE: LayoutsState = { modules: {}, parts: {}, order: [], unlinked: {} };

/** One of Safelight's saved layouts, as far as this extension reads it. */
export interface SavedLayout {
  id: string;
  name: string;
  modules: Partial<Record<string, ModuleLayoutDef>>;
  lock?: WorkspaceLock;
}

/** A lock as a file carries it: never whether it was accepted here. */
export type FileLock = Omit<WorkspaceLock, "accepted">;

/** The lock a file or Safelight holds, for a file: null while Off. */
function fileLock(lock: WorkspaceLock | undefined): FileLock | null {
  if (!lock || lock.mode === "off") return null;
  return { mode: lock.mode, extensions: lock.extensions, ...(lock.recorded ? { recorded: lock.recorded } : {}) };
}

/** A lock from a file, or null when it isn't one. Safelight checks every entry
 *  again when it stores it. */
function readLock(v: unknown): FileLock | null {
  if (!isRecord(v) || (v.mode !== "record" && v.mode !== "lock") || !isRecord(v.extensions)) return null;
  const extensions: FileLock["extensions"] = {};
  for (const [id, e] of Object.entries(v.extensions)) {
    if (!isRecord(e) || typeof e.version !== "string") continue;
    extensions[id] = {
      version: e.version,
      repo: typeof e.repo === "string" ? e.repo : null,
      sha256: typeof e.sha256 === "string" ? e.sha256 : null,
      from: e.from === "source" || e.from === "branch" || e.from === "dev" ? e.from : "release",
      name: typeof e.name === "string" ? e.name : id,
      ...(typeof e.minAppVersion === "string" ? { minAppVersion: e.minAppVersion } : {}),
      kind: e.kind === "pixels" || e.kind === "interface" ? e.kind : "unknown",
    };
  }
  return {
    mode: v.mode,
    extensions,
    ...(isRecord(v.recorded) && typeof v.recorded.app === "string" ? { recorded: { app: v.recorded.app } } : {}),
  };
}

/** Whether two locks keep the same versions: the same mode and, for each
 *  extension, the same version and file. Whatever Safelight tidied when it
 *  stored one (letter case, names) and whatever was accepted where don't count. */
function sameLock(a: WorkspaceLock | undefined, b: WorkspaceLock | undefined): boolean {
  const key = (l: WorkspaceLock | undefined) => {
    const f = fileLock(l);
    if (!f) return "";
    const ids = Object.keys(f.extensions).sort();
    return JSON.stringify([
      f.mode,
      ids.map((id) => [id, f.extensions[id].version, f.extensions[id].sha256?.toLowerCase() ?? null]),
    ]);
  };
  return key(a) === key(b);
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const round = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null);

/** What decides whether two arrangements look the same: sub-pixel sizes,
 *  the order of the collapsed list and empty records don't. */
function normalise(def: ModuleLayoutDef) {
  const floating = Object.entries(def.floating ?? {})
    .map(([id, f]) => [id, round(f.x), round(f.y), round(f.width)] as const)
    .sort((a, b) => (a[0] < b[0] ? -1 : 1));
  return {
    rails: def.rails.map((r) => ({
      side: r.side,
      width: r.side === "bottom" ? null : round(r.width),
      height: r.side === "bottom" ? round(r.height) : null,
      panels: r.panels,
    })),
    floating,
    collapsed: [...(def.collapsed ?? [])].sort(),
  };
}

export function sameDef(a: ModuleLayoutDef, b: ModuleLayoutDef): boolean {
  return JSON.stringify(normalise(a)) === JSON.stringify(normalise(b));
}

/** A copy number at the end of a name. Four digits are a year that belongs to
 *  the name ("Shoot 2024"), not a copy number. */
const COPY_NUMBER = /^(.*\S) (\d{1,3})$/;

/** The name a copy of `name` is numbered from, and its first number. */
function copies(name: string): { base: string; first: number } {
  const numbered = COPY_NUMBER.exec(name);
  return numbered ? { base: numbered[1], first: Number(numbered[2]) + 1 } : { base: name, first: 2 };
}

/** `name`, or "name 2", "name 3"… when it is taken. A taken "name 2" counts on
 *  to "name 3", so a copy of a copy never reads "name 2 2". */
export function uniqueName(name: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  if (!used.has(name)) return name;
  const { base, first } = copies(name);
  for (let i = first; ; i++) if (!used.has(`${base} ${i}`)) return `${base} ${i}`;
}

/** Whether `candidate` is `name` or a name `uniqueName` gives it when it's taken. */
function nameOrCopy(candidate: string, name: string): boolean {
  if (candidate === name) return true;
  const { base, first } = copies(name);
  const number = candidate.startsWith(`${base} `) ? candidate.slice(base.length + 1) : "";
  return /^[1-9]\d*$/.test(number) && Number(number) >= first;
}

export function addModuleLayout(
  state: LayoutsState,
  module: string,
  name: string,
  def: ModuleLayoutDef,
  id: string,
): { state: LayoutsState; id: string } {
  const list = state.modules[module] ?? [];
  const layout = { id, name: uniqueName(name, list.map((l) => l.name)), def };
  return { state: { ...state, modules: { ...state.modules, [module]: [...list, layout] } }, id };
}

/** Bring the parts in step with Safelight's saved layouts, which also change
 *  outside this extension (Preferences, another window). An arrangement with
 *  no part (a layout saved before this extension, or added in Preferences) is
 *  linked to a module layout that looks the same, or becomes one named after
 *  its workspace, unless the person deleted the module layout it came from. Nothing is written to the saved layouts: one Safelight
 *  changed reads as drifted from its module layout until the person updates
 *  or reverts it. The module layouts it makes take ids from their workspace
 *  and module, so every window derives the same state and a second pass
 *  changes nothing. */
export function reconcile(
  state: LayoutsState,
  saved: readonly SavedLayout[],
  newId: (workspace: string, module: string) => string = (w, m) => `${w}:${m}`,
): { state: LayoutsState } {
  const byId = new Map(saved.map((s) => [s.id, s]));
  const order = [
    ...state.order.filter((id) => byId.has(id)),
    ...saved.map((s) => s.id).filter((id) => !state.order.includes(id)),
  ];
  const modules: Record<string, ModuleLayout[]> = { ...state.modules };
  const parts: Record<string, Record<string, string>> = {};
  const unlinked: Record<string, string[]> = {};

  for (const id of order) {
    const layout = byId.get(id)!;
    const own: Record<string, string> = {};
    const loose: string[] = [];
    for (const [m, def] of Object.entries(layout.modules)) {
      if (!def) continue;
      const list = modules[m] ?? [];
      const kept = list.find((l) => l.id === state.parts[id]?.[m]);
      if (!kept && state.unlinked?.[id]?.includes(m)) {
        loose.push(m);
        continue;
      }
      const linked = kept ?? list.find((l) => sameDef(l.def, def));
      if (linked) {
        own[m] = linked.id;
        continue;
      }
      const created = { id: newId(id, m), name: uniqueName(layout.name, list.map((l) => l.name)), def };
      modules[m] = [...list, created];
      own[m] = created.id;
    }
    parts[id] = own;
    if (loose.length) unlinked[id] = loose;
  }
  return { state: { modules, parts, order, unlinked } };
}

/** Whether a workspace's arrangement for `module` no longer matches the module
 *  layout it came from (Safelight wrote it: Preferences ↻, a collapsed panel). */
export function drifted(state: LayoutsState, layout: SavedLayout, module: string): boolean {
  const def = layout.modules[module];
  const part = state.modules[module]?.find((l) => l.id === state.parts[layout.id]?.[module]);
  return !!def && !!part && !sameDef(def, part.def);
}

/** The arrangements a workspace with these parts holds. */
export function partsToModules(
  state: LayoutsState,
  parts: Record<string, string>,
): Partial<Record<string, ModuleLayoutDef>> {
  const out: Partial<Record<string, ModuleLayoutDef>> = {};
  for (const [m, id] of Object.entries(parts)) {
    const def = state.modules[m]?.find((l) => l.id === id)?.def;
    if (def) out[m] = def;
  }
  return out;
}

// ── The layouts file ─────────────────────────────────────────────────────────

const FORMAT = "safelight-layouts";

export const NOT_A_LAYOUTS_FILE = "This isn't a Safelight layouts file.";

/** Text that isn't a layouts file; the window says so in the interface's language. */
export class LayoutsFileError extends Error {
  constructor() {
    super(NOT_A_LAYOUTS_FILE);
  }
}

export interface LayoutsFile {
  format: typeof FORMAT;
  version: 1;
  moduleLayouts: Record<string, { name: string; def: ModuleLayoutDef }[]>;
  /** `modules` is the workspace's own arrangement, which differs from its
   *  parts' while it shows as changed. Files from 1.0.1 and before lack it.
   *  `lock` holds the extension versions a workspace keeps (1.1.0). */
  workspaces: {
    name: string;
    parts: Record<string, string>;
    modules?: Record<string, ModuleLayoutDef>;
    lock?: FileLock;
  }[];
  /** The release zips of the versions locked workspaces keep, when the file
   *  was saved with them (1.1.0). Its own format number, so a later container
   *  can sit beside it. */
  extensionFiles?: { format: 1; files: ExtensionFile[] };
}

/** The zips a layouts file carries, as far as they look like zips; Safelight
 *  checks each against its hash before keeping it. */
export function readExtensionFiles(file: unknown): { sha256: string; zip: string }[] {
  if (!isRecord(file) || !isRecord(file.extensionFiles) || file.extensionFiles.format !== 1) return [];
  const files = file.extensionFiles.files;
  return (Array.isArray(files) ? files : []).flatMap((f) =>
    isRecord(f) && typeof f.sha256 === "string" && typeof f.zip === "string" ? [{ sha256: f.sha256, zip: f.zip }] : [],
  );
}

/** Every module layout, and each workspace with its own arrangement and the
 *  module layouts it names. */
export function exportFile(state: LayoutsState, saved: readonly SavedLayout[]): LayoutsFile {
  const byId = new Map(saved.map((s) => [s.id, s]));
  return {
    format: FORMAT,
    version: 1,
    moduleLayouts: Object.fromEntries(
      Object.entries(state.modules).map(([m, list]) => [m, list.map(({ name, def }) => ({ name, def }))]),
    ),
    workspaces: state.order.flatMap((id) => {
      const layout = byId.get(id);
      if (!layout) return [];
      const lock = fileLock(layout.lock);
      return [
        {
          name: layout.name,
          parts: Object.fromEntries(
            Object.entries(state.parts[id] ?? {}).flatMap(([m, partId]) => {
              const name = state.modules[m]?.find((l) => l.id === partId)?.name;
              return name ? [[m, name]] : [];
            }),
          ),
          modules: Object.fromEntries(
            Object.entries(layout.modules).flatMap(([m, def]) => (def ? [[m, def]] : [])),
          ),
          ...(lock ? { lock } : {}),
        },
      ];
    }),
  };
}

const isSide = (v: unknown) => v === "left" || v === "right" || v === "bottom";

/** A def from a file, or null when it isn't one. Only the known fields are kept. */
function readDef(v: unknown): ModuleLayoutDef | null {
  if (!isRecord(v) || !Array.isArray(v.rails)) return null;
  const rails: ModuleLayoutDef["rails"] = [];
  for (const r of v.rails) {
    if (!isRecord(r) || !isSide(r.side) || !Array.isArray(r.panels)) return null;
    rails.push({
      side: r.side as "left" | "right" | "bottom",
      ...(typeof r.width === "number" ? { width: r.width } : {}),
      ...(typeof r.height === "number" ? { height: r.height } : {}),
      panels: r.panels.filter((p): p is string => typeof p === "string"),
    });
  }
  const def: ModuleLayoutDef = { rails };
  if (isRecord(v.floating)) {
    const floating: NonNullable<ModuleLayoutDef["floating"]> = {};
    for (const [id, f] of Object.entries(v.floating)) {
      if (isRecord(f) && [f.x, f.y, f.width].every((n) => typeof n === "number"))
        floating[id] = { x: f.x as number, y: f.y as number, width: f.width as number };
    }
    if (Object.keys(floating).length) def.floating = floating;
  }
  if (Array.isArray(v.collapsed)) {
    const collapsed = v.collapsed.filter((p): p is string => typeof p === "string");
    if (collapsed.length) def.collapsed = collapsed;
  }
  return def;
}

/** A workspace an import asks to be saved in Safelight. */
export interface WorkspaceCreate {
  name: string;
  modules: Partial<Record<string, ModuleLayoutDef>>;
  parts: Record<string, string>;
  /** Modules whose arrangement the file holds without a module layout. */
  unlinked: string[];
  /** The extension versions it keeps, when the file says. */
  lock?: FileLock;
}

/** Whether two workspaces' arrangements look the same, module for module. */
function sameModules(a: Partial<Record<string, ModuleLayoutDef>>, b: Partial<Record<string, ModuleLayoutDef>>): boolean {
  const keys = (x: typeof a) => Object.keys(x).filter((m) => x[m]).sort();
  const ka = keys(a);
  return (
    JSON.stringify(ka) === JSON.stringify(keys(b)) && ka.every((m) => sameDef(a[m]!, b[m]!))
  );
}

/** Add a file's module layouts and workspaces beside the ones there are,
 *  renaming any whose name is taken by a different arrangement. One with the
 *  same arrangement is used as it is when it's here under the same name, or
 *  was here before this import under a numbered copy of it (an earlier
 *  import's renaming), so importing a file again adds nothing. Only what was
 *  here before counts as a numbered copy, so a file's own same-arrangement
 *  copies all come in. Malformed entries are skipped. */
export function importFile(
  file: unknown,
  state: LayoutsState,
  saved: readonly SavedLayout[],
  newId: () => string,
): { state: LayoutsState; creates: WorkspaceCreate[] } {
  if (!isRecord(file) || file.format !== FORMAT || file.version !== 1)
    throw new LayoutsFileError();
  let next = state;
  const byName = new Map<string, string>();
  const key = (m: string, name: string) => `${m}\n${name}`;
  for (const [m, list] of Object.entries(isRecord(file.moduleLayouts) ? file.moduleLayouts : {})) {
    if (!Array.isArray(list)) continue;
    for (const entry of list) {
      const def = isRecord(entry) ? readDef(entry.def) : null;
      if (!def || typeof entry.name !== "string" || !entry.name.trim()) continue;
      const name = entry.name.trim();
      const here =
        next.modules[m]?.find((l) => l.name === name && sameDef(l.def, def)) ??
        state.modules[m]?.find((l) => nameOrCopy(l.name, name) && sameDef(l.def, def));
      let id = here?.id;
      if (!id) {
        const added = addModuleLayout(next, m, name, def, newId());
        next = added.state;
        id = added.id;
      }
      if (!byName.has(key(m, name))) byName.set(key(m, name), id);
    }
  }
  const creates: WorkspaceCreate[] = [];
  const here: { name: string; modules: Partial<Record<string, ModuleLayoutDef>>; lock?: WorkspaceLock }[] = [...saved];
  for (const w of Array.isArray(file.workspaces) ? file.workspaces : []) {
    if (!isRecord(w) || typeof w.name !== "string" || !w.name.trim()) continue;
    const parts: Record<string, string> = {};
    for (const [m, name] of Object.entries(isRecord(w.parts) ? w.parts : {})) {
      const id = typeof name === "string" ? byName.get(key(m, name)) : undefined;
      if (id) parts[m] = id;
    }
    const modules = partsToModules(next, parts);
    for (const [m, raw] of Object.entries(isRecord(w.modules) ? w.modules : {})) {
      const def = readDef(raw);
      if (def) modules[m] = def;
    }
    const wanted = w.name.trim();
    const lock = readLock(w.lock) ?? undefined;
    const same = (h: { modules: Partial<Record<string, ModuleLayoutDef>>; lock?: WorkspaceLock }) =>
      sameModules(h.modules, modules) && sameLock(h.lock, lock);
    if (here.some((h) => h.name === wanted && same(h)) || saved.some((h) => nameOrCopy(h.name, wanted) && same(h))) continue;
    const name = uniqueName(wanted, here.map((h) => h.name));
    here.push({ name, modules, lock });
    creates.push({ name, modules, parts, unlinked: Object.keys(modules).filter((m) => !parts[m]), ...(lock ? { lock } : {}) });
  }
  return { state: next, creates };
}
