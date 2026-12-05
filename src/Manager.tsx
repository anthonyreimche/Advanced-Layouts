// The Layouts window: workspaces and module layouts in one place, with
// rename, duplicate, update, delete, reorder, each workspace's pick per
// module and its shortcut, and export and import as a file.

import { React, api } from "./rt";
import type { Controller } from "./controller";
import { drifted, type ModuleLayout } from "./model";
import { useModuleLabels } from "./modules";
import type { ListRowAction, SavedLayout } from "./safelight";

/** A name that turns into a field to rename it. While the field is open it
 *  takes Escape, which would otherwise close the window. Enter and Escape put
 *  focus back on the Rename button, as a list row's rename does. */
function Name(props: { name: string; suffix?: string; label: string; onRename: (name: string) => void }) {
  const { Button, Text, TextInput } = api.ui;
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
            title="Rename"
            aria-label={`Rename ${props.label}`}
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
        aria-label={`New name for ${props.label}`}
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

function Move(props: { label: string; onMove: (delta: number) => void; first: boolean; last: boolean }) {
  const { Button } = api.ui;
  return (
    <>
      <Button size="sm" variant="ghost" title="Move up" aria-label={`Move ${props.label} up`} disabled={props.first} onClick={() => props.onMove(-1)}>
        ↑
      </Button>
      <Button size="sm" variant="ghost" title="Move down" aria-label={`Move ${props.label} down`} disabled={props.last} onClick={() => props.onMove(1)}>
        ↓
      </Button>
    </>
  );
}

async function confirmDelete(what: string, extra = ""): Promise<boolean> {
  return api.ui.confirmDialog({
    title: `Delete ${what}?`,
    message: `${what} will be deleted.${extra}`,
    confirmLabel: "Delete",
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
              label={`workspace ${w.name}`}
              onRename={(name) => c.renameWorkspace(w.id, name)}
            />
            <Move label={`workspace ${w.name}`} first={props.index === 0} last={props.index === props.count - 1} onMove={(d) => c.moveWorkspace(w.id, d)} />
            <Button
              size="sm"
              variant="ghost"
              aria-label={`Apply workspace ${w.name}`}
              title="Switch to this workspace"
              onClick={() => c.applyWorkspace(w.id)}
            >
              Apply
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-label={`Update workspace ${w.name}`}
              title="Save every module's arrangement as it is now into this workspace"
              onClick={() => c.updateWorkspace(w.id, Object.keys(labels))}
            >
              Update
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-label={`Duplicate workspace ${w.name}`}
              title="Make a copy of this workspace"
              onClick={() => c.duplicateWorkspace(w.id)}
            >
              Duplicate
            </Button>
            <Button
              size="sm"
              variant="ghost"
              title="Delete this workspace"
              aria-label={`Delete workspace ${w.name}`}
              onClick={async () => {
                if (await confirmDelete(`“${w.name}”`, " Its module layouts are kept.")) c.deleteWorkspace(w.id);
              }}
            >
              ×
            </Button>
          </Row>
        </div>
        {Object.entries(labels).map(([m, label]) => {
          const own = !!w.modules[m] && !state.parts[w.id]?.[m];
          const options = [
            { value: "", label: "Default" },
            ...(own ? [{ value: OWN, label: "Own arrangement" }] : []),
            ...(state.modules[m] ?? []).map((l) => ({ value: l.id, label: l.name })),
          ];
          return (
            <Row key={m} gap={8} align="center" style={{ paddingLeft: 16 }}>
              <RowLabel>{label}</RowLabel>
              <div style={{ flex: 1, minWidth: 0 }}>
                <Select
                  ariaLabel={`${label} layout of ${w.name}`}
                  value={own ? OWN : (state.parts[w.id]?.[m] ?? "")}
                  options={options}
                  onChange={(value) => {
                    if (value !== OWN) c.setPart(w.id, m, value || null);
                  }}
                />
              </div>
              {drifted(state, w, m) && (
                <Text tone="muted" title="Changed since it was taken from its module layout">
                  changed
                </Text>
              )}
            </Row>
          );
        })}
        <Row gap={8} align="center" style={{ paddingLeft: 16 }}>
          <RowLabel>Shortcut</RowLabel>
          <div style={{ flex: 1 }}>
            <ShortcutField actionId={c.shortcutId(w.id)} />
          </div>
          <Button
            size="sm"
            variant="ghost"
            aria-expanded={open === "extensions"}
            aria-label={`Extensions for ${w.name}`}
            title="Choose which extensions picking this workspace turns on and off"
            onClick={() => toggle("extensions")}
          >
            Extensions {open === "extensions" ? "▴" : "▾"}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-expanded={open === "versions"}
            aria-label={`Versions for ${w.name}`}
            title="Choose whether this workspace keeps the versions of its extensions, and see the ones it keeps"
            onClick={() => toggle("versions")}
          >
            Versions {open === "versions" ? "▴" : "▾"}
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
  const [renaming, setRenaming] = React.useState(false);
  const current = c.currentModule() === module;
  const showing = c.showing(module)?.id === l.id;
  const users = c.usedBy(module, l.id).map((w) => w.name);
  const name = `${label} layout ${l.name}`;
  const elsewhere = `Switch to ${label} to use it`;
  const actions: ListRowAction[] = [
    { label: `Rename ${name}`, icon: "✎", title: "Rename", onClick: () => setRenaming(true) },
    { label: `Move ${name} up`, icon: "↑", title: "Move up", disabled: props.index === 0, onClick: () => c.moveModuleLayout(module, l.id, -1) },
    {
      label: `Move ${name} down`,
      icon: "↓",
      title: "Move down",
      disabled: props.index === props.count - 1,
      onClick: () => c.moveModuleLayout(module, l.id, 1),
    },
    {
      label: `Update ${name}`,
      icon: "Update",
      title: current ? `Save the ${label} panels as they are now into it, and every workspace using it` : elsewhere,
      disabled: !current,
      onClick: () => c.updateModuleLayout(module, l.id),
    },
    { label: `Duplicate ${name}`, icon: "Duplicate", title: "Make a copy", onClick: () => c.duplicateModuleLayout(module, l.id) },
  ];
  return (
    <ListRow
      label={!renaming && showing && c.modified(module) ? `${l.name} *` : l.name}
      detail={users.length > 0 ? `in ${users.join(", ")}` : undefined}
      current={showing}
      // Not `disabled`: a rename from the row's ✎ puts focus back on this
      // button, which a disabled button can't take.
      aria-disabled={current ? undefined : true}
      title={current ? `Show it in ${label}` : elsewhere}
      onClick={() => c.applyModuleLayout(module, l.id)}
      onRename={(next) => c.renameModuleLayout(module, l.id, next)}
      renaming={renaming}
      onRenamingChange={setRenaming}
      actions={actions}
      removeLabel={`Delete ${name}`}
      onRemove={async () => {
        const kept = users.length ? ` ${users.join(", ")} keep${users.length === 1 ? "s" : ""} its arrangement.` : "";
        if (await confirmDelete(`“${l.name}”`, kept)) c.deleteModuleLayout(module, l.id);
      }}
    />
  );
}

/** "a", "a and b", "a, b and c". */
const listed = (parts: readonly string[]): string =>
  parts.length < 2 ? (parts[0] ?? "") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;

/** Names shown in a notice before it gives only the count. */
const NAMED_UP_TO = 3;

const counted = (names: readonly string[], why: string): string =>
  names.length === 0 ? "" : `${names.length} ${why}${names.length <= NAMED_UP_TO ? `: ${names.join(", ")}` : ""}`;

/** What an export left out, a group per reason, or "" when it left nothing. */
export function skippedText(skipped: { noFile: readonly string[]; failed: readonly string[] }): string {
  const parts = [
    counted(skipped.noFile, "can't be included, as they were installed before Safelight 3.2.10 or not from a release"),
    counted(skipped.failed, "couldn't be downloaded"),
  ].filter(Boolean);
  return parts.length ? `Saved without some extension files. ${parts.join("; ")}.` : "";
}

/** Over this, the export asks first: the file is held whole in memory. */
const LARGE_EXPORT_BYTES = 100 * 1024 * 1024;

async function exportWithFiles(c: Controller): Promise<void> {
  try {
    const { text, skipped, bytes } = await c.exportTextWithFiles();
    if (
      bytes > LARGE_EXPORT_BYTES &&
      !(await api.ui.confirmDialog({
        title: "Save a large file?",
        message: `The extension files come to ${Math.round(bytes / (1024 * 1024))} MB.`,
        confirmLabel: "Save",
      }))
    )
      return;
    await api.files.saveText("safelight-layouts.json", text, "application/json");
    const left = skippedText(skipped);
    if (left)
      api.ui.notify({
        tone: "warning",
        message: left,
        action: {
          label: "Details",
          run: () =>
            void api.ui.alertDialog({
              title: "Extension files left out",
              message: [
                skipped.noFile.length ? `No fixed file to carry:\n${skipped.noFile.join("\n")}` : "",
                skipped.failed.length ? `Couldn't be downloaded:\n${skipped.failed.join("\n")}` : "",
              ]
                .filter(Boolean)
                .join("\n\n"),
            }),
        },
      });
  } catch (err) {
    api.ui.notify({ tone: "error", message: err instanceof Error ? err.message : String(err) });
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
        <Section title={<span title="A workspace picks one layout for each module, and can turn extensions on and off when you pick it.">Workspaces</span>}>
          <Stack gap={8}>
            {workspaces.map((w, i) => (
              <WorkspaceRow key={w.id} c={c} w={w} index={i} count={workspaces.length} labels={labels} picked={picked} />
            ))}
            {workspaces.length === 0 && <Text tone="muted">No workspaces yet.</Text>}
            <Row gap={6} align="center">
              <div style={{ flex: 1 }}>
                <TextInput
                  value={name}
                  placeholder="Workspace name"
                  aria-label="New workspace name"
                  onChange={setName}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") saveWorkspace();
                  }}
                />
              </div>
              <Button size="sm" disabled={!name.trim()} onClick={saveWorkspace}>
                Save current view as workspace
              </Button>
            </Row>
          </Stack>
        </Section>

        <Section title="Module layouts">
          <Stack gap={12}>
            {Object.entries(labels).map(([m, label]) => {
              const list = state.modules[m] ?? [];
              return (
                <Stack key={m} gap={4}>
                  <Text tone="secondary">{label}</Text>
                  {list.length > 0 ? (
                    <List ariaLabel={`${label} layouts`}>
                      {list.map((l, i) => (
                        <ModuleLayoutRow key={l.id} c={c} module={m} label={label} l={l} index={i} count={list.length} />
                      ))}
                    </List>
                  ) : (
                    <Text tone="muted">None saved.</Text>
                  )}
                </Stack>
              );
            })}
          </Stack>
        </Section>

        <Section title="Share">
          <Row gap={6}>
            <Button
              size="sm"
              title="Save every workspace and module layout to a file, to move them to another computer or share them. Workspace shortcuts and the extensions they switch stay on this computer; the extension versions a workspace keeps go with it."
              onClick={() => {
                api.files.saveText("safelight-layouts.json", c.exportText(), "application/json").catch((err: unknown) => {
                  api.ui.notify({ tone: "error", message: err instanceof Error ? err.message : String(err) });
                });
              }}
            >
              Export…
            </Button>
            <Button
              size="sm"
              title="Save every workspace and module layout with the files of the extension versions locked workspaces keep, so they open on a computer that can't get those versions"
              onClick={() => void exportWithFiles(c)}
            >
              Export with extensions…
            </Button>
            <Button size="sm" title="Add the workspaces and module layouts from a file" onClick={() => fileInput.current?.click()}>
              Import…
            </Button>
            <input
              ref={fileInput}
              type="file"
              accept=".json,application/json"
              aria-label="Layouts file to import"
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
                      message: `Safelight didn't keep ${files.refused} of the extension files in this file.`,
                    });
                  if (added.workspaces === 0 && added.moduleLayouts === 0 && files.stored === 0) {
                    api.ui.notify({ tone: "info", message: "Everything in this file is already here." });
                    return;
                  }
                  const counts = [
                    [added.workspaces, "workspace"],
                    [added.moduleLayouts, "module layout"],
                    [files.stored, "extension file"],
                  ] as const;
                  const parts = counts.flatMap(([n, noun]) => (n > 0 ? [`${n} ${noun}${n === 1 ? "" : "s"}`] : []));
                  api.ui.notify({ tone: "success", message: `Added ${listed(parts)}.` });
                } catch (err) {
                  api.ui.notify({ tone: "error", message: err instanceof Error ? err.message : String(err) });
                }
              }}
            />
          </Row>
        </Section>
      </Stack>
    </div>
  );
}
