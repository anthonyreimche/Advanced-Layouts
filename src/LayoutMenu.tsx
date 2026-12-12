// The Layout menu section: workspaces in the person's order, then the current
// module's layouts with Update and Revert while the dock differs from the one
// it shows. Its rows are Safelight's own menu rows, so the menu's keys reach
// them and the section reads as part of the menu.

import { React, api } from "./rt";
import type { Controller } from "./controller";
import { MANAGER_ID, MENU_ID } from "./ids";
import { useModuleLabels } from "./modules";

export function LayoutMenuSection({ controller: c, close }: { controller: Controller; close: () => void }) {
  c.useRevision();
  api.layouts.saved.use();
  api.stores.useLayoutStore((s) => `${s.activeId}\n${s.editedFrom ?? ""}`);
  const module = api.stores.useUIStore((s) => s.activeModule);
  const labels = useModuleLabels();
  const [naming, setNaming] = React.useState<"workspace" | "module" | null>(null);
  const { MenuItem, MenuLabel, MenuNameField, MenuSeparator } = api.components;
  const t = api.i18n.useT();

  const moduleIds = Object.keys(labels);
  const label = labels[module] ?? module;
  // Safelight's own Custom row is ticked while an edit has Custom picked, so
  // only a workspace that is itself the pick takes the tick.
  const picked = api.stores.useLayoutStore((s) => s.activeId);
  const showing = c.showing(module);
  const modified = c.modified(module);
  const layouts = c.state().modules[module] ?? [];
  const run = (fn: () => void) => () => {
    fn();
    close();
  };

  return (
    <div>
      <MenuLabel id={`${MENU_ID}.workspaces`}>{t("Workspaces")}</MenuLabel>
      <div role="group" aria-labelledby={`${MENU_ID}.workspaces`}>
        {c.workspaces().map((w) => (
          <MenuItem
            key={w.id}
            checked={picked === w.id}
            hint={api.keybindings.getBinding(c.shortcutId(w.id)) || undefined}
            title={
              c.workspaceEdited(w.id)
                ? picked === w.id
                  ? t("Changed since it was picked")
                  : t("Changed since it was picked, so Custom is picked until you update or revert the change")
                : undefined
            }
            onClick={run(() => c.applyWorkspace(w.id))}
          >
            {w.name}
            {c.workspaceEdited(w.id) ? " *" : ""}
          </MenuItem>
        ))}
      </div>
      {naming === "workspace" ? (
        <MenuNameField
          placeholder={t("Workspace name")}
          onSubmit={(name) => {
            c.saveWorkspaceAs(name, moduleIds);
            close();
          }}
          onCancel={() => setNaming(null)}
        />
      ) : (
        <MenuItem
          title={t(
            "Save every module's arrangement as a new workspace. A module that isn't showing one of its layouts gets a new one named after the workspace.",
          )}
          onClick={() => setNaming("workspace")}
        >
          {t("Save workspace as…")}
        </MenuItem>
      )}

      <MenuSeparator />
      <MenuLabel id={`${MENU_ID}.module`}>{t("{module} layouts", { module: label })}</MenuLabel>
      <div role="group" aria-labelledby={`${MENU_ID}.module`}>
        {layouts.map((l) => (
          <MenuItem key={l.id} checked={showing?.id === l.id} onClick={run(() => c.applyModuleLayout(module, l.id))}>
            {l.name}
            {showing?.id === l.id && modified ? " *" : ""}
          </MenuItem>
        ))}
      </div>
      {showing && modified && (
        <>
          <MenuItem
            title={t("Save the {module} panels as they are now into “{name}”, and every workspace using it", {
              module: label,
              name: showing.name,
            })}
            onClick={run(() => c.updateModuleLayout(module, showing.id))}
          >
            {t("Update “{name}”", { name: showing.name })}
          </MenuItem>
          <MenuItem
            title={t("Put the {module} panels back as “{name}” has them", { module: label, name: showing.name })}
            onClick={run(() => c.revertModule(module))}
          >
            {t("Revert to “{name}”", { name: showing.name })}
          </MenuItem>
        </>
      )}
      {naming === "module" ? (
        <MenuNameField
          placeholder={t("{module} layout name", { module: label })}
          onSubmit={(name) => {
            c.saveModuleLayoutAs(module, name);
            close();
          }}
          onCancel={() => setNaming(null)}
        />
      ) : (
        <MenuItem
          title={t("Save the {module} panels as they are now as a new {module} layout", { module: label })}
          onClick={() => setNaming("module")}
        >
          {t("Save layout as…")}
        </MenuItem>
      )}

      <MenuSeparator />
      <MenuItem
        title={t("Rename, reorder, export and import layouts and workspaces")}
        onClick={run(() => api.windows.open(MANAGER_ID))}
      >
        {t("Manage layouts…")}
      </MenuItem>
    </div>
  );
}
