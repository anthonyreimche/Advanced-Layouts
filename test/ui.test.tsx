// The Layout menu section and the Layouts window, driven as the person would.

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ModuleLayoutDef, SavedLayout } from "../src/safelight";
import { createController } from "../src/controller";
import { LayoutMenuSection } from "../src/LayoutMenu";
import { Manager } from "../src/Manager";
import { initRuntime } from "../src/rt";
import { fakeApi } from "./support/fake-api";

const grid: ModuleLayoutDef = { rails: [{ side: "left", width: 260, panels: ["core.folders"] }] };
const minimal: ModuleLayoutDef = { rails: [{ side: "right", width: 300, panels: ["core.basic"] }] };
const raw: ModuleLayoutDef = { rails: [{ side: "right", width: 320, panels: ["core.basic", "core.detail"] }] };

const SAVED: SavedLayout[] = [
  { id: "user.b", name: "RAW editing", modules: { library: grid, develop: raw } },
  { id: "user.a", name: "Culling", modules: { library: grid, develop: minimal } },
];

function setup(saved = SAVED) {
  const rig = fakeApi({ docks: { library: grid, develop: minimal }, saved });
  initRuntime(rig.api);
  const c = createController(rig.api);
  return { rig, c };
}

afterEach(cleanup);

function menu(c: ReturnType<typeof setup>["c"]) {
  const close = vi.fn();
  render(<LayoutMenuSection controller={c} close={close} />);
  return close;
}

const item = (name: RegExp | string) => screen.getByRole("button", { name });
const menuAction = (name: RegExp | string) => screen.getByRole("menuitem", { name });
const group = (name: string) => within(screen.getByRole("group", { name }));

/** Enter as a browser delivers it: keydown, then, unless the keydown was
 *  cancelled, keypress on whatever has focus by then, which clicks a button. */
function pressEnter(target: Element) {
  if (!fireEvent.keyDown(target, { key: "Enter" })) return;
  const focused = document.activeElement;
  if (!focused || !fireEvent.keyPress(focused, { key: "Enter", charCode: 13 })) return;
  if (focused instanceof HTMLButtonElement && !focused.disabled) fireEvent.click(focused);
}

describe("the Layout menu section", () => {
  it("lists the workspaces in the person's order and picks one", () => {
    const { rig, c } = setup();
    c.moveWorkspace("user.a", -1);
    const close = menu(c);
    const names = group("Workspaces").getAllByRole("menuitemcheckbox").map((b) => b.textContent);
    expect(names).toEqual(["Culling", "RAW editing"]);
    fireEvent.click(group("Workspaces").getByRole("menuitemcheckbox", { name: "RAW editing" }));
    expect(rig.api.stores.useLayoutStore.getState().activeId).toBe("user.b");
    expect(rig.docks.develop).toEqual(raw);
    expect(close).toHaveBeenCalled();
  });

  it("marks the workspace and its module layout changed after a dock edit, with Update and Revert", () => {
    const { rig, c } = setup();
    c.applyWorkspace("user.a");
    rig.edit(raw);
    menu(c);
    expect(group("Workspaces").getByRole("menuitemcheckbox", { name: "Culling *" })).toBeTruthy();
    expect(group("Develop layouts").getByRole("menuitemcheckbox", { name: "Culling *" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(menuAction("Update “Culling”"));
    expect(rig.saved()["user.a"].modules.develop).toEqual(raw);
  });

  it("leaves the tick to Safelight's Custom row while a dock edit has Custom picked, and ticks the workspace again on Revert", () => {
    const { rig, c } = setup();
    c.applyWorkspace("user.a");
    rig.edit(raw);
    expect(rig.api.stores.useLayoutStore.getState().activeId).toBe("custom");
    menu(c);
    const ticked = () =>
      group("Workspaces")
        .getAllByRole("menuitemcheckbox")
        .filter((b) => b.getAttribute("aria-checked") === "true")
        .map((b) => b.textContent);
    expect(ticked()).toEqual([]);
    fireEvent.click(menuAction("Revert to “Culling”"));
    cleanup();
    menu(c);
    expect(ticked()).toEqual(["Culling"]);
  });

  it("labels Save layout as… without the module's name, which the heading above already gives, so Larger text doesn't cut it", () => {
    const rig = fakeApi({ modules: ["library", "develop", "map"], docks: { library: grid, develop: minimal, map: grid }, saved: SAVED });
    initRuntime(rig.api);
    const c = createController(rig.api);
    for (const module of ["library", "develop", "map"]) {
      rig.setModule(module);
      menu(c);
      const save = menuAction("Save layout as…");
      expect(save.textContent?.length).toBeLessThanOrEqual(menuAction("Save workspace as…").textContent?.length ?? 0);
      cleanup();
    }
  });

  it("names the module in the Save layout as… tooltip", () => {
    const { c } = setup();
    menu(c);
    expect(menuAction("Save layout as…").getAttribute("title")).toMatch(/Develop panels as they are now as a new Develop layout/);
  });

  it("says in the Save workspace tooltip that a module not showing one of its layouts gets one named after the workspace", () => {
    const { c } = setup();
    menu(c);
    expect(menuAction("Save workspace as…").getAttribute("title")).toMatch(/named after the workspace/);
  });

  it("offers no Update or Revert while the dock shows the layout", () => {
    const { c } = setup();
    c.applyWorkspace("user.a");
    menu(c);
    expect(screen.queryByText(/Update “/)).toBeNull();
    expect(screen.queryByText(/Revert to “/)).toBeNull();
  });

  it("lists the current module's layouts under its name and applies one", () => {
    const { rig, c } = setup();
    c.applyWorkspace("user.a");
    menu(c);
    fireEvent.click(group("Develop layouts").getByRole("menuitemcheckbox", { name: "RAW editing" }));
    expect(rig.docks.develop).toEqual(raw);
    expect(rig.saved()["user.a"].modules.develop).toEqual(raw);
  });

  it("saves the current module's layout under a typed name", () => {
    const { rig, c } = setup();
    rig.edit(raw);
    const close = menu(c);
    fireEvent.click(menuAction("Save layout as…"));
    const field = screen.getByLabelText("Develop layout name");
    fireEvent.change(field, { target: { value: "Detail work" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(c.state().modules.develop.map((l) => l.name)).toContain("Detail work");
    expect(c.showing("develop")?.name).toBe("Detail work");
    expect(close).toHaveBeenCalled();
  });

  it("saves every module as a new workspace", () => {
    const { rig, c } = setup();
    menu(c);
    fireEvent.click(menuAction("Save workspace as…"));
    const field = screen.getByLabelText("Workspace name");
    fireEvent.change(field, { target: { value: "Print" } });
    fireEvent.keyDown(field, { key: "Enter" });
    const print = Object.values(rig.saved()).find((s) => s.name === "Print");
    expect(print?.modules).toEqual({ library: grid, develop: minimal });
  });

  it("builds every row from Safelight's menu rows, so the menu's keys reach them", () => {
    const { c } = setup();
    const { container } = render(<LayoutMenuSection controller={c} close={vi.fn()} />);
    const rows = Array.from(container.querySelectorAll("button"));
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((b) => b.dataset.core === "MenuItem")).toBe(true);
    expect(container.querySelectorAll('[data-core="MenuLabel"]')).toHaveLength(2);
    expect(screen.getAllByRole("separator").map((el) => el.dataset.core)).toEqual(["MenuSeparator", "MenuSeparator"]);
    fireEvent.click(menuAction("Save workspace as…"));
    expect(screen.getByLabelText("Workspace name").dataset.core).toBe("MenuNameField");
  });

  it("shows a workspace's shortcut at the end of its row", () => {
    const { c } = setup([{ id: "user.bound", name: "Bound", modules: { develop: raw } }]);
    menu(c);
    const row = group("Workspaces").getByRole("menuitemcheckbox", { name: /Bound/ });
    expect(row.querySelector("[data-hint]")?.textContent).toBe("Ctrl+1");
  });

  it("opens the Layouts window", () => {
    const { rig, c } = setup();
    menu(c);
    fireEvent.click(menuAction("Manage layouts…"));
    expect(rig.opened).toEqual(["window:advanced-layouts.manager"]);
  });
});

describe("the Layouts window", () => {
  it("renames a workspace", () => {
    const { rig, c } = setup();
    render(<Manager controller={c} />);
    fireEvent.click(item("Rename workspace Culling"));
    const field = screen.getByLabelText("New name for workspace Culling");
    fireEvent.change(field, { target: { value: "Cull" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(rig.saved()["user.a"].name).toBe("Cull");
  });

  it("picks a workspace's layout for a module", () => {
    const { rig, c } = setup();
    render(<Manager controller={c} />);
    const rawId = c.state().parts["user.b"].develop;
    fireEvent.change(screen.getByLabelText("Develop layout of Culling"), { target: { value: rawId } });
    expect(rig.saved()["user.a"].modules.develop).toEqual(raw);
  });

  it("deletes a workspace once confirmed, and keeps it when not", async () => {
    const { rig, c } = setup();
    render(<Manager controller={c} />);
    rig.answer.confirm = false;
    fireEvent.click(item("Delete workspace Culling"));
    await Promise.resolve();
    expect(rig.saved()["user.a"]).toBeTruthy();
    rig.answer.confirm = true;
    fireEvent.click(item("Delete workspace Culling"));
    await vi.waitFor(() => expect(rig.saved()["user.a"]).toBeUndefined());
  });

  it("deletes a module layout a workspace uses for good, and the workspace's pick reads as its own arrangement", async () => {
    const { rig, c } = setup();
    c.renameModuleLayout("develop", c.state().parts["user.a"].develop, "Minimal");
    render(<Manager controller={c} />);
    rig.answer.confirm = true;
    fireEvent.click(item("Delete Develop layout Minimal"));
    await vi.waitFor(() => expect(c.state().modules.develop.map((l) => l.name)).toEqual(["RAW editing"]));
    expect(screen.queryByRole("button", { name: "Delete Develop layout Culling" })).toBeNull();
    const pick = screen.getByLabelText("Develop layout of Culling") as HTMLSelectElement;
    expect(pick.selectedOptions[0]?.textContent).toBe("Own arrangement");
    expect(rig.saved()["user.a"].modules.develop).toEqual(minimal);
  });

  it("sets each workspace's shortcut in the window, with Safelight's shortcut field", () => {
    const { rig, c } = setup();
    render(<Manager controller={c} />);
    const fields = screen.getAllByTestId("shortcut-field").map((el) => el.getAttribute("data-action"));
    expect(fields).toEqual([c.shortcutId("user.b"), c.shortcutId("user.a")]);
    expect(rig.opened).toEqual([]);
  });

  it("shows which extensions a workspace switches in the window, without opening Preferences", () => {
    const { rig, c } = setup();
    render(<Manager controller={c} />);
    expect(screen.queryByTestId("layout-extensions")).toBeNull();
    const toggle = item("Extensions for Culling");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(toggle);
    expect(screen.getByTestId("layout-extensions").getAttribute("data-layout")).toBe("user.a");
    expect(item("Extensions for Culling").getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(item("Extensions for Culling"));
    expect(screen.queryByTestId("layout-extensions")).toBeNull();
    expect(rig.opened).toEqual([]);
  });

  it("shows the extension versions a workspace keeps, one list open at a time", () => {
    const { c } = setup();
    render(<Manager controller={c} />);
    expect(screen.queryByTestId("workspace-lock")).toBeNull();
    const toggle = item("Versions for Culling");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(toggle.getAttribute("title")).toMatch(/keeps the versions of its extensions/);
    fireEvent.click(toggle);
    expect(screen.getByTestId("workspace-lock").getAttribute("data-layout")).toBe("user.a");
    fireEvent.click(item("Extensions for Culling"));
    expect(screen.queryByTestId("workspace-lock")).toBeNull();
    expect(screen.getByTestId("layout-extensions")).toBeTruthy();
  });

  it("explains workspaces and sharing in tooltips, not standing text", () => {
    const { c } = setup();
    render(<Manager controller={c} />);
    expect(screen.queryByText(/A workspace picks one layout/)).toBeNull();
    expect(screen.queryByText(/A file of every workspace/)).toBeNull();
    expect(screen.getByText("Workspaces", { selector: "h3 span" }).getAttribute("title")).toMatch(/A workspace picks one layout for each module/);
    expect(item("Export…").getAttribute("title")).toMatch(/Save every workspace and module layout to a file/);
    expect(item("Import…").getAttribute("title")).toMatch(/Add the workspaces and module layouts from a file/);
  });

  it("shows a name as text, with its own Rename button", () => {
    const { c } = setup();
    render(<Manager controller={c} />);
    expect(item("Rename workspace Culling").textContent).toBe("✎");
    expect(screen.getAllByText("Culling", { selector: "span" }).length).toBeGreaterThan(0);
  });

  it("exports every workspace and module layout through Safelight's file save", async () => {
    const { rig, c } = setup();
    render(<Manager controller={c} />);
    fireEvent.click(item("Export…"));
    await vi.waitFor(() => expect(rig.savedFiles).toHaveLength(1));
    expect(rig.savedFiles[0]).toEqual({ name: "safelight-layouts.json", text: c.exportText(), mime: "application/json" });
  });

  it("exports with the locked versions' files, and says which it couldn't get", async () => {
    const entry = { version: "1.4.0", repo: "acme/film", sha256: "a".repeat(64), from: "release" as const, name: "Film Look", kind: "pixels" as const };
    const { rig, c } = setup([
      {
        id: "user.a",
        name: "Culling",
        modules: { develop: minimal },
        lock: { mode: "lock", extensions: { "acme.film": entry, "acme.grain": { ...entry, name: "Grain", sha256: "b".repeat(64) } } },
      },
    ]);
    rig.zips["a".repeat(64)] = "UEsDBA==";
    render(<Manager controller={c} />);
    expect(item("Export with extensions…").getAttribute("title")).toMatch(/files of the extension versions/);
    fireEvent.click(item("Export with extensions…"));
    await vi.waitFor(() => expect(rig.savedFiles).toHaveLength(1));
    expect(JSON.parse(rig.savedFiles[0].text).extensionFiles.files).toHaveLength(1);
    await vi.waitFor(() => expect(rig.notices).toHaveLength(1));
    expect(rig.notices[0]).toMatchObject({
      tone: "warning",
      message: "Saved without some extension files. 1 couldn't be downloaded: Grain 1.4.0.",
      action: { label: "Details" },
    });
  });

  it("keeps an imported file's extension files and counts them", async () => {
    const { rig, c } = setup();
    render(<Manager controller={c} />);
    const text = JSON.stringify({
      format: "safelight-layouts",
      version: 1,
      moduleLayouts: {},
      workspaces: [],
      extensionFiles: { format: 1, files: [{ id: "acme.film", version: "1.4.0", sha256: "a".repeat(64), zip: "UEsDBA==" }] },
    });
    fireEvent.change(screen.getByLabelText("Layouts file to import"), { target: { files: [new File([text], "l.json")] } });
    await vi.waitFor(() => expect(rig.notices).toHaveLength(1));
    expect(rig.notices[0]).toEqual({ tone: "success", message: "Added 1 extension file." });
  });

  it("lists three counts with commas, and words a refused file without overclaiming", async () => {
    const from = setup([{ id: "user.a", name: "Culling", modules: { library: grid, develop: minimal } }]).c.exportText();
    cleanup();
    const { rig, c } = setup([{ id: "user.z", name: "Mine", modules: { develop: raw } }]);
    render(<Manager controller={c} />);
    const file = JSON.parse(from);
    file.extensionFiles = {
      format: 1,
      files: [
        { id: "acme.film", version: "1.4.0", sha256: "a".repeat(64), zip: "UEsDBA==" },
        { id: "acme.bad", version: "1.0.0", sha256: "c".repeat(64), zip: "bad" },
      ],
    };
    fireEvent.change(screen.getByLabelText("Layouts file to import"), {
      target: { files: [new File([JSON.stringify(file)], "l.json")] },
    });
    await vi.waitFor(() => expect(rig.notices).toHaveLength(2));
    expect(rig.notices).toEqual([
      { tone: "warning", message: "Safelight didn't keep 1 of the extension files in this file." },
      { tone: "success", message: "Added 1 workspace, 2 module layouts and 1 extension file." },
    ]);
  });

  it("tells the person when the export can't be written, in a notice", async () => {
    const { rig, c } = setup();
    rig.saveFailure.error = new Error("The disk is full.");
    render(<Manager controller={c} />);
    fireEvent.click(item("Export…"));
    await vi.waitFor(() => expect(rig.notices).toHaveLength(1));
    expect(rig.notices[0]).toEqual({ tone: "error", message: "The disk is full." });
  });

  it("tells the person what an import added, in a notice", async () => {
    const from = setup([{ id: "user.a", name: "Culling", modules: { library: grid, develop: minimal } }]).c.exportText();
    cleanup();
    const { rig, c } = setup([{ id: "user.z", name: "Mine", modules: { develop: raw } }]);
    render(<Manager controller={c} />);
    const file = new File([from], "layouts.json", { type: "application/json" });
    fireEvent.change(screen.getByLabelText("Layouts file to import"), { target: { files: [file] } });
    await vi.waitFor(() => expect(rig.notices).toHaveLength(1));
    expect(rig.notices[0]).toEqual({ tone: "success", message: "Added 1 workspace and 2 module layouts." });
    expect(screen.queryByText(/^Added /)).toBeNull();
  });

  it("leaves a count of none out of the import notice", async () => {
    const importing = async (c: ReturnType<typeof setup>["c"], text: string) => {
      render(<Manager controller={c} />);
      const file = new File([text], "layouts.json", { type: "application/json" });
      fireEvent.change(screen.getByLabelText("Layouts file to import"), { target: { files: [file] } });
    };

    const layoutsOnly = setup();
    const file = JSON.parse(layoutsOnly.c.exportText()) as { moduleLayouts: Record<string, unknown[]>; workspaces: unknown[] };
    file.moduleLayouts = { develop: [{ name: "Detail work", def: { rails: [{ side: "left", width: 280, panels: ["core.detail"] }] } }] };
    file.workspaces = [];
    await importing(layoutsOnly.c, JSON.stringify(file));
    await vi.waitFor(() => expect(layoutsOnly.rig.notices).toHaveLength(1));
    expect(layoutsOnly.rig.notices[0]).toEqual({ tone: "success", message: "Added 1 module layout." });
    cleanup();

    const workspaceOnly = setup();
    const text = workspaceOnly.c.exportText();
    workspaceOnly.c.deleteWorkspace("user.a");
    await importing(workspaceOnly.c, text);
    await vi.waitFor(() => expect(workspaceOnly.rig.notices).toHaveLength(1));
    expect(workspaceOnly.rig.notices[0]).toEqual({ tone: "success", message: "Added 1 workspace." });
  });

  it("tells the person when a file can't be imported, in a notice", async () => {
    const { rig, c } = setup();
    render(<Manager controller={c} />);
    const file = new File(["{"], "layouts.json", { type: "application/json" });
    fireEvent.change(screen.getByLabelText("Layouts file to import"), { target: { files: [file] } });
    await vi.waitFor(() => expect(rig.notices).toHaveLength(1));
    expect(rig.notices[0]).toEqual({ tone: "error", message: "This isn't a Safelight layouts file." });
    expect(screen.queryByText(/layouts file\./)).toBeNull();
  });

  it("cancels a workspace rename on Escape and leaves the window open", () => {
    const { rig, c } = setup();
    const closeWindow = vi.fn();
    const giveBack = rig.api.ui.onEscape(closeWindow);
    render(<Manager controller={c} />);
    fireEvent.click(item("Rename workspace Culling"));
    fireEvent.change(screen.getByLabelText("New name for workspace Culling"), { target: { value: "XYZ" } });
    act(() => void rig.pressEscape());
    expect(closeWindow).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("New name for workspace Culling")).toBeNull();
    expect(rig.saved()["user.a"].name).toBe("Culling");
    act(() => void rig.pressEscape());
    expect(closeWindow).toHaveBeenCalledTimes(1);
    giveBack();
  });

  it("cancels a module layout rename on Escape and leaves the window open", () => {
    const { rig, c } = setup();
    const closeWindow = vi.fn();
    const giveBack = rig.api.ui.onEscape(closeWindow);
    render(<Manager controller={c} />);
    fireEvent.click(item("Rename Develop layout Culling"));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "XYZ" } });
    act(() => void rig.pressEscape());
    expect(closeWindow).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("Name")).toBeNull();
    expect(c.state().modules.develop.map((l) => l.name)).toContain("Culling");
    giveBack();
  });

  it("clears the new workspace name on the first Escape, and leaves the window open", () => {
    const { rig, c } = setup();
    const closeWindow = vi.fn();
    const giveBack = rig.api.ui.onEscape(closeWindow);
    render(<Manager controller={c} />);
    const field = screen.getByLabelText("New workspace name") as HTMLInputElement;
    fireEvent.change(field, { target: { value: "Half typed" } });
    act(() => void rig.pressEscape());
    expect(closeWindow).not.toHaveBeenCalled();
    expect(field.value).toBe("");
    act(() => void rig.pressEscape());
    expect(closeWindow).toHaveBeenCalledTimes(1);
    giveBack();
  });

  it("puts focus back on the Rename button when Escape cancels a workspace rename", () => {
    const { rig, c } = setup();
    render(<Manager controller={c} />);
    fireEvent.click(item("Rename workspace Culling"));
    expect(document.activeElement).toBe(screen.getByLabelText("New name for workspace Culling"));
    act(() => void rig.pressEscape());
    expect(document.activeElement).toBe(item("Rename workspace Culling"));
  });

  it("puts focus back on the Rename button when Enter renames a workspace", () => {
    const { c } = setup();
    render(<Manager controller={c} />);
    fireEvent.click(item("Rename workspace Culling"));
    const field = screen.getByLabelText("New name for workspace Culling");
    fireEvent.change(field, { target: { value: "Cull" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(document.activeElement).toBe(item("Rename workspace Cull"));
  });

  it("leaves a workspace's name field shut after Enter renames it, instead of the same key opening it again", () => {
    const { rig, c } = setup();
    render(<Manager controller={c} />);
    fireEvent.click(item("Rename workspace Culling"));
    const field = screen.getByLabelText("New name for workspace Culling");
    fireEvent.change(field, { target: { value: "Cull" } });
    pressEnter(field);
    expect(rig.saved()["user.a"].name).toBe("Cull");
    expect(screen.queryByLabelText("New name for workspace Cull")).toBeNull();
    expect(document.activeElement).toBe(item("Rename workspace Cull"));
  });

  it("keeps focus on another module's layout row when its rename ends, by Escape or Enter", () => {
    const { rig, c } = setup();
    render(<Manager controller={c} />);
    const libraryRow = () => within(screen.getByRole("list", { name: "Library layouts" })).getAllByRole("button")[0];
    fireEvent.click(item("Rename Library layout RAW editing"));
    act(() => void rig.pressEscape());
    expect(document.activeElement).toBe(libraryRow());
    fireEvent.click(item("Rename Library layout RAW editing"));
    const field = screen.getByLabelText("Name");
    fireEvent.change(field, { target: { value: "Grid" } });
    pressEnter(field);
    expect(c.state().modules.library.map((l) => l.name)).toEqual(["Grid"]);
    expect(screen.queryByLabelText("Name")).toBeNull();
    expect(document.activeElement).toBe(libraryRow());
  });

  it("names every row action after its row, keeping the short text", () => {
    const { c } = setup();
    render(<Manager controller={c} />);
    for (const [name, text] of [
      ["Apply workspace Culling", "Apply"],
      ["Update workspace Culling", "Update"],
      ["Duplicate workspace Culling", "Duplicate"],
      ["Update Develop layout Culling", "Update"],
      ["Duplicate Develop layout Culling", "Duplicate"],
    ]) expect(item(name).textContent).toBe(text);
  });

  it("marks the workspace picked as the module layout rows mark theirs, and none while Custom is picked", () => {
    const { rig, c } = setup();
    c.applyWorkspace("user.a");
    render(<Manager controller={c} />);
    const marked = () => Array.from(document.querySelectorAll('[aria-current="true"]')).map((el) => el.textContent);
    expect(marked()).toEqual([expect.stringContaining("Culling")]);
    const header = document.querySelector('[aria-current="true"]') as HTMLElement;
    expect(header.style.background).toBe("var(--sl-row-selected)");
    expect(header.style.boxShadow).toBe("inset 2px 0 0 var(--color-accent)");
    expect(screen.queryByText("✓")).toBeNull();
    act(() => rig.edit(raw));
    expect(screen.getByText("Culling *", { selector: "[data-kit=Text]" })).toBeTruthy();
    expect(marked()).toEqual([]);
  });

  it("says so when an import finds everything already here", async () => {
    const { rig, c } = setup();
    render(<Manager controller={c} />);
    const file = new File([c.exportText()], "layouts.json", { type: "application/json" });
    fireEvent.change(screen.getByLabelText("Layouts file to import"), { target: { files: [file] } });
    await vi.waitFor(() => expect(rig.notices).toHaveLength(1));
    expect(rig.notices[0]).toEqual({ tone: "info", message: "Everything in this file is already here." });
  });

  it("renames a module layout in its row", () => {
    const { c } = setup();
    render(<Manager controller={c} />);
    fireEvent.click(item("Rename Develop layout Culling"));
    const field = screen.getByLabelText("Name");
    expect((field as HTMLInputElement).value).toBe("Culling");
    fireEvent.change(field, { target: { value: "Cull" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(c.state().modules.develop.map((l) => l.name)).toEqual(["RAW editing", "Cull"]);
  });

  it("lists module layouts as Safelight's list rows, with the same actions in the same places in every row", () => {
    const { c } = setup();
    c.saveModuleLayoutAs("develop", "Spare");
    const { container } = render(<Manager controller={c} />);
    const rows = Array.from(container.querySelectorAll('[data-kit="ListRow"]'));
    expect(rows).toHaveLength(4);
    expect(rows.filter((r) => r.querySelector("[data-part=detail]") === null)).toHaveLength(1);
    expect(rows.every((r) => r.parentElement?.getAttribute("data-kit") === "List")).toBe(true);
    const controls = (row: Element) => Array.from(row.querySelectorAll("button:not([data-part=main])")).map((b) => b.textContent);
    const first = controls(rows[0]);
    expect(first.length).toBeGreaterThan(0);
    for (const row of rows) expect(controls(row)).toEqual(first);
    expect(screen.getAllByText(/^in /).every((el) => el.getAttribute("data-part") === "detail")).toBe(true);
  });

  it("applies a module layout from its row in the current module, and not from another module's", () => {
    const { rig, c } = setup();
    c.applyWorkspace("user.a");
    render(<Manager controller={c} />);
    const rawRow = within(screen.getByRole("list", { name: "Develop layouts" })).getByText("RAW editing").closest("button")!;
    fireEvent.click(rawRow);
    expect(rig.docks.develop).toEqual(raw);
    const libraryRow = within(screen.getByRole("list", { name: "Library layouts" })).getAllByRole("button")[0];
    expect(libraryRow.getAttribute("aria-disabled")).toBe("true");
    const docks = JSON.stringify(rig.docks);
    fireEvent.click(libraryRow);
    expect(JSON.stringify(rig.docks)).toBe(docks);
  });

  it("sets its text with the kit, never Tailwind classes of its own", () => {
    const { container } = render(<Manager controller={setup([]).c} />);
    expect(container.querySelectorAll("[class]")).toHaveLength(0);
    expect(screen.getByText("No workspaces yet.").getAttribute("data-kit")).toBe("Text");
  });

  it("says in the Export tooltip that shortcuts and extension ticks stay on this computer", () => {
    render(<Manager controller={setup().c} />);
    expect(item("Export…").getAttribute("title")).toMatch(/shortcuts and the extensions they switch stay on this computer/i);
  });

  it("reorders workspaces and module layouts", () => {
    const { c } = setup();
    render(<Manager controller={c} />);
    fireEvent.click(item("Move workspace RAW editing down"));
    expect(c.workspaces().map((w) => w.name)).toEqual(["Culling", "RAW editing"]);
    fireEvent.click(item("Move Develop layout RAW editing down"));
    expect(c.state().modules.develop.map((l) => l.name)).toEqual(["Culling", "RAW editing"]);
  });
});

void React;
