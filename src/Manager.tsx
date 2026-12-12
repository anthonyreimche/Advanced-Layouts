// The Layouts window: workspaces and module layouts in one place, with
// rename, duplicate, update, delete, reorder, each workspace's pick per
// module and its shortcut, and export and import as a file.

import { React, api } from "./rt";
import type { Controller } from "./controller";
import { LayoutsFileError, NOT_A_LAYOUTS_FILE, drifted, type ModuleLayout } from "./model";
import { useModuleLabels } from "./modules";
import type { ListRowAction, SafelightAPI, SavedLayout } from "./safelight";

/** api.i18n.t: a message in the interface's language, keyed by its English. */
type Translate = SafelightAPI["i18n"]["t"];

/** The English text, its placeholders filled, for callers with no api.i18n. */
const english: Translate = (key, values) =>
  key.replace(/\{(\w+)\}/g, (token, name: string) => (values?.[name] === undefined ? token : String(values[name])));

/** What a failed save or import says, in the interface's language when it is
 *  this extension's own. */
const failure = (err: unknown): string =>
  err instanceof LayoutsFileError ? api.i18n.t(NOT_A_LAYOUTS_FILE) : err instanceof Error ? err.message : String(err);

/** A name that turns into a field to rename it. While the field is open it
 *  takes Escape, which would otherwise close the window. Enter and Escape put
 *  focus back on the Rename button, as a list row's rename does. */
function Name(props: {
  name: string;
  suffix?: string;
  renameLabel: string;
  fieldLabel: string;
  onRename: (name: string) => void;
}) {
  const { Button, Text, TextInput } = api.ui;
  const t = api.i18n.useT();
  const [draft, setDraft] = React.useState<string | null>(null);
  const finished = React.useRef(false);
  const refocus = React.useRef(false);
  const renameButton = React.useRef<HTMLSpanElement>(null);
  const editing = draft !== null;
  React.useLayoutEffect(() => (editing ? api.ui.onEscape(() => finish(false, true)) : undefined), [editing]);
  React.useLayoutEffect(() => {
    if (editing || !refocus.current) return;
    refocus.current = false;
    renameButton.current?.querySelector("button")?.focus();
  }, [editing]);

  function finish(keep: boolean, returnFocus: boolean) {
    if (finished.current) return;
    finished.current = true;
    const name = draft?.trim();
    if (keep && name && name !== props.name) props.onRename(name);
    refocus.current = returnFocus;
    setDraft(null);
  }

  if (!editing)
    return (
      <>
        <div style={{ flex: 1, minWidth: 0 }}>
          <Text truncate>
            {props.name}
            {props.suffix}
          </Text>
        </div>
        {/* The kit's Button takes no ref, so focus reaches it through this. */}
        <span ref={renameButton} style={{ display: "contents" }}>
          <Button
            size="sm"
            variant="ghost"
            title={t("Rename")}
            aria-label={props.renameLabel}
            onClick={() => {
              finished.current = false;
              setDraft(props.name);
            }}
          >
            ✎
          </Button>
        </span>
      </>
    );
  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      <TextInput
        autoFocus
        value={draft}
        aria-label={props.fieldLabel}
        onChange={setDraft}
        onBlur={() => finish(true, false)}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          // Focus moves to Rename before this key's keypress, which would click it.
          e.preventDefault();
          finish(true, true);
        }}
      />
    </div>
  );
}

/** A label in the column before a workspace's per-module controls. */
function RowLabel({ children }: { children: string }) {
  const { Text } = api.ui;
  return (
    <div style={{ width: 72, flexShrink: 0 }}>
      <Text tone="muted">{children}</Text>
    </div>
  );
}

function Move(props: { upLabel: string; downLabel: string; onMove: (delta: number) => void; first: boolean; last: boolean }) {
  const { Button } = api.ui;
  const t = api.i18n.useT();
  return (
    <>
      <Button size="sm" variant="ghost" title={t("Move up")} aria-label={props.upLabel} disabled={props.first} onClick={() => props.onMove(-1)}>
        ↑
      </Button>
      <Button size="sm" variant="ghost" title={t("Move down")} aria-label={props.downLabel} disabled={props.last} onClick={() => props.onMove(1)}>
        ↓
      </Button>
    </>
  );
}

/** Asks before deleting `name`; `message` says what goes and what stays. */
async function confirmDelete(name: string, message: string): Promise<boolean> {
  return api.ui.confirmDialog({
    title: api.i18n.t("Delete “{name}”?", { name }),
    message,
    confirmLabel: api.i18n.t("Delete"),
    variant: "danger",
  });
}

/** The pick for a module whose arrangement is the workspace's own, its module
 *  layout deleted. Module layout ids never start with ":". */
const OWN = ":own";

function WorkspaceRow(props: {
  c: Controller;
  w: SavedLayout;
  index: number;
  count: number;
  labels: Record<string, string>;
  /** The layout Safelight has picked: a workspace's id, or Custom's. */
  picked: string;
}) {
  const { c, w, labels } = props;
  const { Button, Select, Row, Stack, Card, Text, tokens } = api.ui;
  const { ShortcutField, LayoutExtensionsEditor, WorkspaceLockEditor } = api.components;
  const t = api.i18n.useT();
  const state = c.state();
  // As in the Layout menu: while a dock edit has Custom picked, the workspace
  // it came from only reads as changed.
  const picked = props.picked === w.id;
  const [open, setOpen] = React.useState<"extensions" | "versions" | null>(null);
  const toggle = (list: "extensions" | "versions") => setOpen((v) => (v === list ? null : list));
  return (
    <Card>
      <Stack gap={6}>
        {/* A list row's current look: the selected tint with the accent bar. */}
        <div
          aria-current={picked ? "true" : undefined}
          style={{
            borderRadius: 4,
            padding: "2px 4px",
            background: picked ? tokens.rowSelected : undefined,
            boxShadow: picked ? `inset 2px 0 0 ${tokens.accent}` : undefined,
          }}
        >
          <Row gap={4} align="center">
            <Name
              name={w.name}
              suffix={c.workspaceEdited(w.id) ? " *" : ""}
              renameLabel={t("Rename workspace {name}", { name: w.name })}
              fieldLabel={t("New name for workspace {name}", { name: w.name })}
              onRename={(name) => c.renameWorkspace(w.id, name)}
            />
            <Move
              upLabel={t("Move workspace {name} up", { name: w.name })}
              downLabel={t("Move workspace {name} down", { name: w.name })}
              first={props.index === 0}
              last={props.index === props.count - 1}
              onMove={(d) => c.moveWorkspace(w.id, d)}
            />
            <Button
              size="sm"
              variant="ghost"
              aria-label={t("Apply workspace {name}", { name: w.name })}
              title={t("Switch to this workspace")}
              onClick={() => c.applyWorkspace(w.id)}
            >
              {t("Apply")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-label={t("Update workspace {name}", { name: w.name })}
              title={t("Save every module's arrangement as it is now into this workspace")}
              onClick={() => c.updateWorkspace(w.id, Object.keys(labels))}
            >
              {t("Update")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-label={t("Duplicate workspace {name}", { name: w.name })}
              title={t("Make a copy of this workspace")}
              onClick={() => c.duplicateWorkspace(w.id)}
            >
              {t("Duplicate")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              title={t("Delete this workspace")}
              aria-label={t("Delete workspace {name}", { name: w.name })}
              onClick={async () => {
                const message = t("“{name}” will be deleted. Its module layouts are kept.", { name: w.name });
                if (await confirmDelete(w.name, message)) c.deleteWorkspace(w.id);
              }}
            >
              ×
            </Button>
          </Row>
        </div>
        {Object.entries(labels).map(([m, label]) => {
          const own = !!w.modules[m] && !state.parts[w.id]?.[m];
          const options = [
            { value: "", label: t("Default") },
            ...(own ? [{ value: OWN, label: t("Own arrangement") }] : []),
            ...(state.modules[m] ?? []).map((l) => ({ value: l.id, label: l.name })),
          ];
          return (
            <Row key={m} gap={8} align="center" style={{ paddingLeft: 16 }}>
              <RowLabel>{label}</RowLabel>
              <div style={{ flex: 1, minWidth: 0 }}>
                <Select
                  ariaLabel={t("{module} layout of {name}", { module: label, name: w.name })}
                  value={own ? OWN : (state.parts[w.id]?.[m] ?? "")}
                  options={options}
                  onChange={(value) => {
                    if (value !== OWN) c.setPart(w.id, m, value || null);
                  }}
                />
              </div>
              {drifted(state, w, m) && (
                <Text tone="muted" title={t("Changed since it was taken from its module layout")}>
                  {t("changed")}
                </Text>
              )}
            </Row>
          );
        })}
        <Row gap={8} align="center" style={{ paddingLeft: 16 }}>
          <RowLabel>{t("Shortcut")}</RowLabel>
          <div style={{ flex: 1 }}>
            <ShortcutField actionId={c.shortcutId(w.id)} />
          </div>
          <Button
            size="sm"
            variant="ghost"
            aria-expanded={open === "extensions"}
            aria-label={t("Extensions for {name}", { name: w.name })}
            title={t("Choose which extensions picking this workspace turns on and off")}
            onClick={() => toggle("extensions")}
          >
            {t("Extensions")} {open === "extensions" ? "▴" : "▾"}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-expanded={open === "versions"}
            aria-label={t("Versions for {name}", { name: w.name })}
            title={t("Choose whether this workspace keeps the versions of its extensions, and see the ones it keeps")}
            onClick={() => toggle("versions")}
          >
            {t("Versions")} {open === "versions" ? "▴" : "▾"}
          </Button>
        </Row>
        {open === "extensions" && (
          <div style={{ paddingLeft: 16 }}>
            <LayoutExtensionsEditor layoutId={w.id} />
          </div>
        )}
        {open === "versions" && (
          <div style={{ paddingLeft: 16 }}>
            <WorkspaceLockEditor layoutId={w.id} />
          </div>
        )}
      </Stack>
    </Card>
  );
}

/** One module layout, as a row of Safelight's lists: its actions are the same
 *  in every row, in every module, so they line up. Clicking it shows it, in
 *  the module showing now. */
function ModuleLayoutRow(props: { c: Controller; module: string; label: string; l: ModuleLayout; index: number; count: number }) {
  const { c, module, label, l } = props;
  const { ListRow } = api.ui;
  const t = api.i18n.useT();
  const [renaming, setRenaming] = React.useState(false);
  const current = c.currentModule() === module;
  const showing = c.showing(module)?.id === l.id;
  const users = c.usedBy(module, l.id).map((w) => w.name);
  const named = { module: label, name: l.name };
  const elsewhere = t("Switch to {module} to use it", { module: label });
  const actions: ListRowAction[] = [
    { label: t("Rename {module} layout {name}", named), icon: "✎", title: t("Rename"), onClick: () => setRenaming(true) },
    {
      label: t("Move {module} layout {name} up", named),
      icon: "↑",
      title: t("Move up"),
      disabled: props.index === 0,
      onClick: () => c.moveModuleLayout(module, l.id, -1),
    },
    {
      label: t("Move {module} layout {name} down", named),
      icon: "↓",
      title: t("Move down"),
      disabled: props.index === props.count - 1,
      onClick: () => c.moveModuleLayout(module, l.id, 1),
    },
    {
      label: t("Update {module} layout {name}", named),
      icon: t("Update"),
      title: current ? t("Save the {module} panels as they are now into it, and every workspace using it", { module: label }) : elsewhere,
      disabled: !current,
      onClick: () => c.updateModuleLayout(module, l.id),
    },
    {
      label: t("Duplicate {module} layout {name}", named),
      icon: t("Duplicate"),
      title: t("Make a copy"),
      onClick: () => c.duplicateModuleLayout(module, l.id),
    },
  ];
  return (
    <ListRow
      label={!renaming && showing && c.modified(module) ? `${l.name} *` : l.name}
      detail={users.length > 0 ? t("in {workspaces}", { workspaces: users.join(", ") }) : undefined}
      current={showing}
      // Not `disabled`: a rename from the row's ✎ puts focus back on this
      // button, which a disabled button can't take.
      aria-disabled={current ? undefined : true}
      title={current ? t("Show it in {module}", { module: label }) : elsewhere}
      onClick={() => c.applyModuleLayout(module, l.id)}
      onRename={(next) => c.renameModuleLayout(module, l.id, next)}
      renaming={renaming}
      onRenamingChange={setRenaming}
      actions={actions}
      removeLabel={t("Delete {module} layout {name}", named)}
      onRemove={async () => {
        const message = users.length
          ? t("“{name}” will be deleted. {workspaces} keeps its arrangement.", {
              name: l.name,
              workspaces: users.join(", "),
              count: users.length,
            })
          : t("“{name}” will be deleted.", { name: l.name });
        if (await confirmDelete(l.name, message)) c.deleteModuleLayout(module, l.id);
      }}
    />
  );
}

/** "a", "a and b", "a, b and c": an import adds at most three kinds of thing. */
const listed = (parts: readonly string[], t: Translate): string =>
  parts.length === 3
    ? t("{a}, {b} and {c}", { a: parts[0], b: parts[1], c: parts[2] })
    : parts.length === 2
      ? t("{a} and {b}", { a: parts[0], b: parts[1] })
      : (parts[0] ?? "");

/** Names shown in a notice before it gives only the count. */
const NAMED_UP_TO = 3;

/** How many were left out for one reason: the message naming them while there
 *  are few, the one giving only their count past that. */
const counted = (names: readonly string[], why: { named: string; count: string }, t: Translate): string =>
  names.length === 0
    ? ""
    : names.length <= NAMED_UP_TO
      ? t(why.named, { count: names.length, names: names.join(", ") })
      : t(why.count, { count: names.length });

const NO_FILE = {
  named: "{count} can't be included, as they were installed before Safelight 3.2.10 or not from a release: {names}",
  count: "{count} can't be included, as they were installed before Safelight 3.2.10 or not from a release",
};
const NOT_DOWNLOADED = { named: "{count} couldn't be downloaded: {names}", count: "{count} couldn't be downloaded" };

/** What an export left out, a group per reason, or "" when it left nothing. */
export function skippedText(skipped: { noFile: readonly string[]; failed: readonly string[] }, t: Translate = english): string {
  const parts = [counted(skipped.noFile, NO_FILE, t), counted(skipped.failed, NOT_DOWNLOADED, t)].filter(Boolean);
  return parts.length ? t("Saved without some extension files. {reasons}.", { reasons: parts.join("; ") }) : "";
}

/** Over this, the export asks first: the file is held whole in memory. */
const LARGE_EXPORT_BYTES = 100 * 1024 * 1024;

async function exportWithFiles(c: Controller): Promise<void> {
  const t = api.i18n.t;
  try {
    const { text, skipped, bytes } = await c.exportTextWithFiles();
    if (
      bytes > LARGE_EXPORT_BYTES &&
      !(await api.ui.confirmDialog({
        title: t("Save a large file?"),
        message: t("The extension files come to {size} MB.", { size: Math.round(bytes / (1024 * 1024)) }),
        confirmLabel: t("Save"),
      }))
    )
      return;
    await api.files.saveText("safelight-layouts.json", text, "application/json");
    const left = skippedText(skipped, t);
    if (left)
      api.ui.notify({
        tone: "warning",
        message: left,
        action: {
          label: t("Details"),
          run: () =>
            void api.ui.alertDialog({
              title: t("Extension files left out"),
              message: [
                skipped.noFile.length ? t("No fixed file to carry:\n{files}", { files: skipped.noFile.join("\n") }) : "",
                skipped.failed.length ? t("Couldn't be downloaded:\n{files}", { files: skipped.failed.join("\n") }) : "",
              ]
                .filter(Boolean)
                .join("\n\n"),
            }),
        },
      });
  } catch (err) {
    api.ui.notify({ tone: "error", message: failure(err) });
  }
}

export function Manager({ controller: c }: { controller: Controller }) {
  c.useRevision();
  api.layouts.saved.use();
  api.stores.useLayoutStore((s) => `${s.activeId}\n${s.editedFrom ?? ""}`);
  const picked = api.stores.useLayoutStore((s) => s.activeId);
  api.stores.useUIStore((s) => s.activeModule);
  const labels = useModuleLabels();
  const { Button, List, Row, Section, Stack, Text, TextInput } = api.ui;
  const t = api.i18n.useT();
  const [name, setName] = React.useState("");
  // As Preferences' search: the first Escape clears a half-typed name, the
  // next closes the window.
  const holdsName = name !== "";
  React.useLayoutEffect(() => (holdsName ? api.ui.onEscape(() => setName("")) : undefined), [holdsName]);
  const fileInput = React.useRef<HTMLInputElement>(null);
  const workspaces = c.workspaces();
  const state = c.state();

  const saveWorkspace = () => {
    if (!name.trim()) return;
    c.saveWorkspaceAs(name, Object.keys(labels));
    setName("");
  };

  return (
    <div style={{ height: "100%", overflowY: "auto", padding: 12 }}>
      <Stack gap={16}>
        <Section
          title={
            <span title={t("A workspace picks one layout for each module, and can turn extensions on and off when you pick it.")}>
              {t("Workspaces")}
            </span>
          }
        >
          <Stack gap={8}>
            {workspaces.map((w, i) => (
              <WorkspaceRow key={w.id} c={c} w={w} index={i} count={workspaces.length} labels={labels} picked={picked} />
            ))}
            {workspaces.length === 0 && <Text tone="muted">{t("No workspaces yet.")}</Text>}
            <Row gap={6} align="center">
              <div style={{ flex: 1 }}>
                <TextInput
                  value={name}
                  placeholder={t("Workspace name")}
                  aria-label={t("New workspace name")}
                  onChange={setName}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") saveWorkspace();
                  }}
                />
              </div>
              <Button size="sm" disabled={!name.trim()} onClick={saveWorkspace}>
                {t("Save current view as workspace")}
              </Button>
            </Row>
          </Stack>
        </Section>

        <Section title={t("Module layouts")}>
          <Stack gap={12}>
            {Object.entries(labels).map(([m, label]) => {
              const list = state.modules[m] ?? [];
              return (
                <Stack key={m} gap={4}>
                  <Text tone="secondary">{label}</Text>
                  {list.length > 0 ? (
                    <List ariaLabel={t("{module} layouts", { module: label })}>
                      {list.map((l, i) => (
                        <ModuleLayoutRow key={l.id} c={c} module={m} label={label} l={l} index={i} count={list.length} />
                      ))}
                    </List>
                  ) : (
                    <Text tone="muted">{t("None saved.")}</Text>
                  )}
                </Stack>
              );
            })}
          </Stack>
        </Section>

        <Section title={t("Share")}>
          <Row gap={6}>
            <Button
              size="sm"
              title={t(
                "Save every workspace and module layout to a file, to move them to another computer or share them. Workspace shortcuts and the extensions they switch stay on this computer; the extension versions a workspace keeps go with it.",
              )}
              onClick={() => {
                api.files.saveText("safelight-layouts.json", c.exportText(), "application/json").catch((err: unknown) => {
                  api.ui.notify({ tone: "error", message: failure(err) });
                });
              }}
            >
              {t("Export…")}
            </Button>
            <Button
              size="sm"
              title={t(
                "Save every workspace and module layout with the files of the extension versions locked workspaces keep, so they open on a computer that can't get those versions",
              )}
              onClick={() => void exportWithFiles(c)}
            >
              {t("Export with extensions…")}
            </Button>
            <Button size="sm" title={t("Add the workspaces and module layouts from a file")} onClick={() => fileInput.current?.click()}>
              {t("Import…")}
            </Button>
            <input
              ref={fileInput}
              type="file"
              accept=".json,application/json"
              aria-label={t("Layouts file to import")}
              style={{ display: "none" }}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                try {
                  const text = await file.text();
                  const added = c.importText(text);
                  const files = await c.storeFiles(text);
                  if (files.refused > 0)
                    api.ui.notify({
                      tone: "warning",
                      message: t("Safelight didn't keep {count} of the extension files in this file.", { count: files.refused }),
                    });
                  if (added.workspaces === 0 && added.moduleLayouts === 0 && files.stored === 0) {
                    api.ui.notify({ tone: "info", message: t("Everything in this file is already here.") });
                    return;
                  }
                  const counts = [
                    [added.workspaces, "{count} workspaces"],
                    [added.moduleLayouts, "{count} module layouts"],
                    [files.stored, "{count} extension files"],
                  ] as const;
                  const parts = counts.flatMap(([count, message]) => (count > 0 ? [t(message, { count })] : []));
                  api.ui.notify({ tone: "success", message: t("Added {items}.", { items: listed(parts, t) }) });
                } catch (err) {
                  api.ui.notify({ tone: "error", message: failure(err) });
                }
              }}
            />
          </Row>
        </Section>
      </Stack>
    </div>
  );
}
