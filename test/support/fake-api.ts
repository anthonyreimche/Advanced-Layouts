// A stand-in Safelight API for unit tests, over real React and zustand. It has
// only what this extension uses: reading any other member throws, naming it.
//
// The dock is a def per module; `edit` changes the current module's the way a
// drag in the dock does (a saved or registered layout turns into Custom,
// edited from it). Saved layouts, the active layout and settings behave as
// Safelight's do, as far as this extension relies on them.

import * as React from "react";
import { create } from "zustand";
import type {
  KeyActionContribution,
  NoticeOptions,
  LayoutMenuContribution,
  ModuleLayoutDef,
  SafelightAPI,
  SavedLayout,
  WindowContribution,
} from "../../src/safelight";
import { sameDef } from "../../src/model";
import en from "../../locales/en.json";

import { EXTENSION_ID } from "../../src/ids";

type FakeMembers = Pick<
  SafelightAPI,
  | "version"
  | "extensionId"
  | "react"
  | "registerKeybinding"
  | "unregisterKeybinding"
  | "registerLayoutMenu"
  | "registerWindow"
  | "i18n"
> & {
  layouts: SafelightAPI["layouts"];
  settings: SafelightAPI["settings"];
  stores: Pick<SafelightAPI["stores"], "useLayoutStore" | "useUIStore" | "create">;
  registry: SafelightAPI["registry"];
  keybindings: Pick<SafelightAPI["keybindings"], "getBinding">;
  preferences: Pick<SafelightAPI["preferences"], "open">;
  windows: Pick<SafelightAPI["windows"], "open" | "close">;
  components: Pick<
    SafelightAPI["components"],
    "ShortcutField" | "LayoutExtensionsEditor" | "WorkspaceLockEditor" | "MenuItem" | "MenuLabel" | "MenuSeparator" | "MenuNameField"
  >;
  files: Pick<SafelightAPI["files"], "saveText">;
  ui: Pick<
    SafelightAPI["ui"],
    | "confirmDialog"
    | "alertDialog"
    | "notify"
    | "onEscape"
    | "Button"
    | "Select"
    | "TextInput"
    | "Section"
    | "Stack"
    | "Row"
    | "Card"
    | "Text"
    | "List"
    | "ListRow"
    | "tokens"
  >;
};

export interface Rig {
  api: SafelightAPI;
  /** The current module's dock, and the others as they'd load. */
  docks: Record<string, ModuleLayoutDef>;
  saved(): Record<string, SavedLayout>;
  /** An edit in the dock of the current module. */
  edit(def: ModuleLayoutDef): void;
  setModule(module: string): void;
  keybindings: Map<string, KeyActionContribution>;
  menus: LayoutMenuContribution[];
  windows: WindowContribution[];
  opened: string[];
  confirms: string[];
  /** What the next confirmDialog answers. */
  answer: { confirm: boolean };
  notices: NoticeOptions[];
  /** Every api.files.saveText call. */
  savedFiles: { name: string; text: string; mime?: string }[];
  /** What the next api.files.saveText rejects with, if anything. */
  saveFailure: { error: Error | null };
  /** Every api.layouts.saved.recordVersions call, by layout id. */
  recorded: string[];
  /** The zips api.layouts.saved.extensionFile hands out, by sha256; a missing
   *  one rejects. */
  zips: Record<string, string>;
  /** Every api.layouts.saved.storeExtensionFile call. */
  storedFiles: { sha256: string; zip: string }[];
  /** Escape as core's keyboard hook hears it: the newest api.ui.onEscape
   *  taker gets the key. False when nothing took it. */
  pressEscape(): boolean;
  /** Every key the extension asked api.i18n for, in any language. */
  asked: Set<string>;
}

/** A locale file's message: text, or plural forms picked by `count`. */
export type Message = string | Readonly<{ other: string } & Partial<Record<string, string>>>;

const english: Readonly<Record<string, Message>> = en;

/** Fills `{name}` placeholders and picks a plural form the way core does. */
function format(message: Message, values: Readonly<Record<string, string | number>> | undefined, language: string): string {
  const count = values?.count;
  const text =
    typeof message === "string"
      ? message
      : typeof count === "number"
        ? (message[`=${count}`] ?? message[new Intl.PluralRules(language).select(count)] ?? message.other)
        : message.other;
  return text.replace(/\{(\w+)\}/g, (token, name: string) => (values?.[name] === undefined ? token : String(values[name])));
}

const CUSTOM = "custom";

export function fakeApi(
  opts: {
    modules?: string[];
    docks?: Record<string, ModuleLayoutDef>;
    saved?: SavedLayout[];
    language?: string;
    /** The language's locale file; a key it lacks falls back to en.json, then to the key. */
    messages?: Readonly<Record<string, Message>>;
  } = {},
): Rig {
  const language = opts.language ?? "en";
  const messages = opts.messages ?? {};
  const asked = new Set<string>();
  const t = (key: string, values?: Readonly<Record<string, string | number>>): string => {
    asked.add(key);
    return format(messages[key] ?? english[key] ?? key, values, language);
  };
  const moduleIds = opts.modules ?? ["library", "develop"];
  const docks: Record<string, ModuleLayoutDef> = { ...opts.docks };
  const savedStore = create<{ layouts: Record<string, SavedLayout> }>()(() => ({
    layouts: Object.fromEntries((opts.saved ?? []).map((s) => [s.id, s])),
  }));
  const layoutStore = create<{ activeId: string; editedFrom?: string }>()(() => ({ activeId: CUSTOM }));
  const uiStore = create<{ activeModule: string }>()(() => ({ activeModule: moduleIds[1] ?? moduleIds[0] }));
  const registryStore = create<{ modules: Record<string, { id: string; label: string; order?: number }> }>()(() => ({
    modules: Object.fromEntries(
      moduleIds.map((id, i) => [id, { id, label: id[0].toUpperCase() + id.slice(1), order: i }]),
    ),
  }));
  const settingsData = new Map<string, unknown>();
  const settingsListeners = new Set<(key: string, value: unknown) => void>();
  const keybindings = new Map<string, KeyActionContribution>();
  const menus: LayoutMenuContribution[] = [];
  const windows: WindowContribution[] = [];
  const opened: string[] = [];
  const confirms: string[] = [];
  const notices: NoticeOptions[] = [];
  const savedFiles: { name: string; text: string; mime?: string }[] = [];
  const saveFailure: { error: Error | null } = { error: null };
  const recorded: string[] = [];
  const zips: Record<string, string> = {};
  const storedFiles: { sha256: string; zip: string }[] = [];
  let nextId = 0;
  const answer = { confirm: true };

  const current = () => uiStore.getState().activeModule;
  const putSaved = (layout: SavedLayout) =>
    savedStore.setState((s) => ({ layouts: { ...s.layouts, [layout.id]: layout } }));

  const toCustom = () => {
    const { activeId } = layoutStore.getState();
    if (activeId !== CUSTOM) layoutStore.setState({ activeId: CUSTOM, editedFrom: activeId });
  };

  const members: FakeMembers = {
    version: 1,
    extensionId: EXTENSION_ID,
    react: React,
    registerKeybinding: (c) => void keybindings.set(c.id, c),
    unregisterKeybinding: (id) => void keybindings.delete(id),
    i18n: {
      t,
      useT: () => t,
      language: () => language,
      useLanguage: () => language,
      onChange: () => () => {},
    },
    registerLayoutMenu: (c) => void menus.push(c),
    registerWindow: (c) => void windows.push(c),
    layouts: {
      apply: (id) => {
        layoutStore.setState({ activeId: id, editedFrom: undefined });
        const layout = savedStore.getState().layouts[id];
        if (layout) for (const [m, def] of Object.entries(layout.modules)) if (def) docks[m] = def;
      },
      capture: (module) => {
        const m = module ?? current();
        return moduleIds.includes(m) ? (docks[m] ?? { rails: [] }) : null;
      },
      shows: (def) => sameDef(docks[current()] ?? { rails: [] }, def),
      show: (def) => {
        docks[current()] = def;
        const active = savedStore.getState().layouts[layoutStore.getState().activeId];
        if (active) putSaved({ ...active, modules: { ...active.modules, [current()]: def } });
        else toCustom();
      },
      saved: {
        list: () => Object.values(savedStore.getState().layouts),
        use: () => Object.values(savedStore((s) => s.layouts)),
        save: (input) => {
          const existing = input.id === undefined ? undefined : savedStore.getState().layouts[input.id];
          if (input.id !== undefined && !existing) throw new Error(`There is no saved layout "${input.id}"`);
          const id = existing?.id ?? `user.${++nextId}`;
          putSaved({
            ...existing,
            id,
            name: input.name.trim() || existing?.name || "Layout",
            modules: { ...input.modules },
            ...(!existing && input.lock ? { lock: input.lock } : {}),
          });
          if (existing && layoutStore.getState().activeId === id) {
            const def = input.modules[current()];
            if (def) docks[current()] = def;
          }
          return id;
        },
        remove: (id) => {
          savedStore.setState((s) => {
            const next = { ...s.layouts };
            delete next[id];
            return { layouts: next };
          });
          if (layoutStore.getState().activeId === id) layoutStore.setState({ activeId: CUSTOM, editedFrom: undefined });
        },
        onChange: (listener) => savedStore.subscribe(listener),
        duplicate: (id, name) => {
          const existing = savedStore.getState().layouts[id];
          if (!existing) throw new Error(`There is no saved layout "${id}"`);
          const copy = `user.${++nextId}`;
          putSaved({ ...existing, id: copy, name: name?.trim() || existing.name });
          return copy;
        },
        recordVersions: async (id) => {
          recorded.push(id);
        },
        extensionFile: async (id, extensionId) => {
          const entry = savedStore.getState().layouts[id]?.lock?.extensions[extensionId];
          const zip = entry?.sha256 ? zips[entry.sha256] : undefined;
          if (!entry || !zip) throw new Error("Couldn't get it");
          return { id: extensionId, version: entry.version, sha256: entry.sha256!, zip };
        },
        storeExtensionFile: async (file) => {
          if (file.zip === "bad") throw new Error("The file isn't the one the workspace was made with.");
          const added = !storedFiles.some((f) => f.sha256 === file.sha256);
          storedFiles.push({ sha256: file.sha256, zip: file.zip });
          return { added };
        },
      },
    },
    settings: {
      get: <T,>(key: string, fallback: T) => (settingsData.has(key) ? (settingsData.get(key) as T) : fallback),
      set: (key, value) => {
        settingsData.set(key, JSON.parse(JSON.stringify(value)));
        for (const l of settingsListeners) l(key, value);
      },
      onChange: (cb) => {
        settingsListeners.add(cb);
        return () => void settingsListeners.delete(cb);
      },
    },
    stores: {
      useLayoutStore: layoutStore as unknown as SafelightAPI["stores"]["useLayoutStore"],
      useUIStore: uiStore as unknown as SafelightAPI["stores"]["useUIStore"],
      create,
    },
    registry: {
      use: (selector) => registryStore(selector as never),
    },
    components: {
      ShortcutField: ({ actionId }) => React.createElement("span", { "data-testid": "shortcut-field", "data-action": actionId }),
      LayoutExtensionsEditor: ({ layoutId }) =>
        React.createElement("div", { "data-testid": "layout-extensions", "data-layout": layoutId }),
      WorkspaceLockEditor: ({ layoutId }) =>
        React.createElement("div", { "data-testid": "workspace-lock", "data-layout": layoutId }),
      ...menuKit,
    },
    files: {
      saveText: async (name, text, mime) => {
        if (saveFailure.error) throw saveFailure.error;
        savedFiles.push({ name, text, mime });
        return true;
      },
    },
    keybindings: { getBinding: (id) => (id.endsWith("bound") ? "Ctrl+1" : "") },
    preferences: { open: (id) => void opened.push(`prefs:${id ?? ""}`) },
    windows: {
      open: (id) => void opened.push(`window:${id}`),
      close: (id) => void opened.push(`close:${id}`),
    },
    ui: {
      onEscape: pushEscape,
      confirmDialog: async (o) => {
        confirms.push(o.message);
        return answer.confirm;
      },
      alertDialog: async (o) => void confirms.push(o.message),
      notify: (notice) => {
        notices.push(typeof notice === "string" ? { message: notice } : notice);
        return { update: () => {}, close: () => {} };
      },
      ...uiKit,
    },
  };

  return {
    api: strict(members, "api") as unknown as SafelightAPI,
    docks,
    saved: () => savedStore.getState().layouts,
    edit: (def) => {
      docks[current()] = def;
      toCustom();
    },
    setModule: (module) => uiStore.setState({ activeModule: module }),
    keybindings,
    menus,
    windows,
    opened,
    confirms,
    answer,
    notices,
    savedFiles,
    saveFailure,
    recorded,
    zips,
    storedFiles,
    pressEscape: () => {
      const top = escapes.at(-1);
      if (!top) return false;
      top();
      return true;
    },
    asked,
  };
}

// Core's Escape stack (escape-stack.ts): one for every rig, as core's is one
// for the page, so the kit's own fields take the key as core's do.
const escapes: (() => void)[] = [];
function pushEscape(handler: () => void): () => void {
  escapes.push(handler);
  return () => {
    const i = escapes.lastIndexOf(handler);
    if (i >= 0) escapes.splice(i, 1);
  };
}

// Core's Layout menu rows as plain elements with core's roles, each marked
// with the primitive it stands for.
type MenuKit = Pick<SafelightAPI["components"], "MenuItem" | "MenuLabel" | "MenuSeparator" | "MenuNameField">;
const menuKit: MenuKit = {
  MenuItem: ({ checked, title, hint, onClick, children }) =>
    React.createElement(
      "button",
      {
        type: "button",
        role: checked === undefined ? "menuitem" : "menuitemcheckbox",
        "aria-checked": checked,
        "data-core": "MenuItem",
        title,
        onClick,
      },
      children,
      hint != null && React.createElement("span", { "data-hint": "" }, hint),
    ),
  MenuLabel: ({ id, children }) => React.createElement("div", { id, role: "presentation", "data-core": "MenuLabel" }, children),
  MenuSeparator: () => React.createElement("div", { role: "separator", "data-core": "MenuSeparator" }),
  MenuNameField: function MenuNameField({ placeholder, defaultValue = "", onSubmit, onCancel }) {
    const [draft, setDraft] = React.useState(defaultValue);
    return React.createElement("input", {
      "aria-label": placeholder,
      "data-core": "MenuNameField",
      value: draft,
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => setDraft(e.target.value),
      onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "Enter" && draft.trim()) onSubmit(draft.trim());
        if (e.key === "Escape") onCancel();
      },
      onBlur: onCancel,
    });
  },
};

// Core's UI kit as plain elements, enough to find and drive in a test.
type Kit = Pick<
  SafelightAPI["ui"],
  "Button" | "Select" | "TextInput" | "Section" | "Stack" | "Row" | "Card" | "Text" | "List" | "ListRow" | "tokens"
>;
const uiKit: Kit = {
  Button: ({ variant: _v, size: _s, active: _a, full: _f, ...rest }) => React.createElement("button", { type: "button", ...rest }),
  Select: (p) =>
    React.createElement(
      "select",
      { "aria-label": p.ariaLabel, value: p.value, onChange: (e: React.ChangeEvent<HTMLSelectElement>) => p.onChange(e.target.value) },
      (p.options ?? []).map((o) => React.createElement("option", { key: o.value, value: o.value }, o.label)),
    ),
  TextInput: ({ value, onChange, ...rest }) =>
    React.createElement("input", { ...rest, value, onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value) }),
  Section: (p) => React.createElement("section", null, React.createElement("h3", null, p.title), p.children),
  Stack: (p) => React.createElement("div", null, p.children),
  Row: (p) => React.createElement("div", null, p.children),
  Card: (p) => React.createElement("div", null, p.children),
  Text: ({ tone, size, truncate, title, children }) =>
    React.createElement("span", { "data-kit": "Text", "data-tone": tone, "data-size": size, "data-truncate": truncate ? "" : undefined, title }, children),
  List: ({ ariaLabel, children }) => React.createElement("ol", { "aria-label": ariaLabel, "data-kit": "List" }, children),
  ListRow: FakeListRow,
  tokens: { textPrimary: "var(--color-text-primary)", textSecondary: "var(--color-text-secondary)", textMuted: "var(--color-text-muted)", accent: "var(--color-accent)", sliderFill: "var(--color-slider-fill)", rowSelected: "var(--sl-row-selected)" } as Kit["tokens"],
};

/** Core's ListRow (ui-kit.tsx): the main button, then the actions and the ✕,
 *  and its own name field, which takes Escape from core's stack. Enter and
 *  Escape put focus back on the main button, as core's do. */
function FakeListRow({
  label,
  detail,
  current,
  selected,
  onRename,
  renaming: renamingProp,
  onRenamingChange,
  actions,
  onRemove,
  removeLabel,
  leading: _leading,
  dimmed: _dimmed,
  visible: _visible,
  onToggleVisible: _onToggleVisible,
  ...button
}: Parameters<SafelightAPI["ui"]["ListRow"]>[0]) {
  const [own, setOwn] = React.useState(false);
  const renaming = onRename !== undefined && (renamingProp ?? own);
  const text = typeof label === "string" ? label : "";
  const main = React.useRef<HTMLButtonElement>(null);
  const refocus = React.useRef(false);
  React.useLayoutEffect(() => {
    if (renaming || !refocus.current) return;
    refocus.current = false;
    main.current?.focus();
  }, [renaming]);
  const setRenaming = (next: boolean) => {
    if (renamingProp === undefined) setOwn(next);
    onRenamingChange?.(next);
  };
  const finish = (name: string | null, returnFocus: boolean) => {
    const trimmed = name?.trim();
    if (trimmed && trimmed !== text) onRename?.(trimmed);
    refocus.current = returnFocus;
    setRenaming(false);
  };
  return React.createElement(
    "li",
    { "data-kit": "ListRow", "data-current": current ? "" : undefined, "data-selected": selected ? "" : undefined },
    renaming
      ? React.createElement(FakeRenameField, { initial: text, onDone: finish })
      : React.createElement(
          "button",
          { type: "button", "data-part": "main", ref: main, ...button },
          React.createElement("span", { "data-part": "label" }, label),
          detail != null && React.createElement("span", { "data-part": "detail" }, detail),
        ),
    ...(actions ?? []).map((a) =>
      React.createElement(
        "button",
        {
          key: a.label,
          type: "button",
          "data-part": "action",
          "aria-label": a.icon != null ? a.label : undefined,
          title: a.title ?? a.label,
          disabled: a.disabled,
          onClick: a.onClick,
        },
        a.icon ?? a.label,
      ),
    ),
    onRemove &&
      React.createElement(
        "button",
        { type: "button", "data-part": "remove", "aria-label": removeLabel ?? `Remove ${text}`, title: removeLabel, onClick: onRemove },
        "×",
      ),
  );
}

function FakeRenameField({ initial, onDone }: { initial: string; onDone: (name: string | null, returnFocus: boolean) => void }) {
  const [name, setName] = React.useState(initial);
  const done = React.useRef(false);
  const finish = (keep: boolean, returnFocus: boolean) => {
    if (done.current) return;
    done.current = true;
    onDone(keep ? name : null, returnFocus);
  };
  const finishRef = React.useRef(finish);
  finishRef.current = finish;
  React.useLayoutEffect(() => pushEscape(() => finishRef.current(false, true)), []);
  return React.createElement("input", {
    autoFocus: true,
    value: name,
    "aria-label": "Name",
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setName(e.target.value),
    onBlur: () => finish(true, false),
    onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") {
        e.preventDefault();
        finish(true, true);
      }
    },
  });
}

/** Wraps a plain object so reading a member it lacks throws, naming the member. */
function strict<T extends object>(target: T, path: string): T {
  return new Proxy(target, {
    get(obj, key, receiver) {
      if (typeof key === "symbol" || key === "then" || key === "toJSON") return Reflect.get(obj, key, receiver);
      if (!(key in obj)) throw new Error(`The fake API has no ${path}.${key}. Add it to test/support/fake-api.ts.`);
      const value: unknown = Reflect.get(obj, key, receiver);
      const isPlainObject = typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype;
      return isPlainObject && key !== "react" ? strict(value, `${path}.${key}`) : value;
    },
  });
}
