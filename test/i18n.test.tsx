// Advanced Layouts in the interface's language (Safelight 3.2.11, #326). Its
// text is keyed by the English: the menu section and the Layouts window read it
// through api.i18n, and what it registers (the window's title) Safelight
// translates under the same key. A workspace's shortcut is named after the
// workspace, so the extension translates that name itself. Every locale file
// translates every key the extension shows; en.json holds only the English
// plural forms.

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ModuleLayoutDef, SavedLayout } from "../src/safelight";
import { createController } from "../src/controller";
import { activate } from "../src/index";
import { LayoutMenuSection } from "../src/LayoutMenu";
import { Manager, skippedText } from "../src/Manager";
import { initRuntime } from "../src/rt";
import manifest from "../safelight.json";
import { fakeApi, type Message, type Rig } from "./support/fake-api";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LOCALES = join(ROOT, "locales");
const locale = (code: string): Record<string, Message> =>
  JSON.parse(readFileSync(join(LOCALES, `${code}.json`), "utf8"));
const forms = (message: Message): string[] =>
  typeof message === "string" ? [message] : Object.values(message).filter((form) => form !== undefined);
const placeholders = (text: string) => [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort();

/** Every key the source hands api.i18n as a literal, wherever it is reached. */
function literalKeys(): string[] {
  const dir = join(ROOT, "src");
  const keys: string[] = [];
  for (const file of readdirSync(dir).filter((f) => /\.tsx?$/.test(f) && !f.endsWith(".d.ts"))) {
    const source = readFileSync(join(dir, file), "utf8");
    for (const m of source.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)) keys.push(JSON.parse(`"${m[1]}"`));
  }
  return keys;
}

const grid: ModuleLayoutDef = { rails: [{ side: "left", width: 260, panels: ["core.folders"] }] };
const minimal: ModuleLayoutDef = { rails: [{ side: "right", width: 300, panels: ["core.basic"] }] };
const raw: ModuleLayoutDef = { rails: [{ side: "right", width: 320, panels: ["core.basic", "core.detail"] }] };
const SAVED: SavedLayout[] = [
  { id: "user.b", name: "RAW editing", modules: { library: grid, develop: raw } },
  { id: "user.a", name: "Culling", modules: { library: grid, develop: minimal } },
];

afterEach(cleanup);

function setup(options: Parameters<typeof fakeApi>[0] = {}) {
  const rig = fakeApi({ docks: { library: grid, develop: minimal }, saved: SAVED, ...options });
  initRuntime(rig.api);
  const c = createController(rig.api);
  return { rig, c };
}

const importing = async (rig: Rig, text: string, notices: number) => {
  fireEvent.change(screen.getByLabelText("Layouts file to import"), { target: { files: [new File([text], "l.json")] } });
  await vi.waitFor(() => expect(rig.notices).toHaveLength(notices));
};

/** Every key Advanced Layouts shows: what it registers, what the menu section
 *  and the window ask for in their states, and what their notices and
 *  questions say. */
async function shownKeys(): Promise<Set<string>> {
  const keys = new Set<string>([manifest.name, ...literalKeys()]);
  const registered = fakeApi({ saved: SAVED });
  activate(registered.api);
  for (const w of registered.windows) keys.add(w.title);
  for (const k of registered.asked) keys.add(k);

  const file = JSON.parse(setup({ saved: [{ id: "user.z", name: "Print", modules: { library: grid, develop: raw } }] }).c.exportText());
  file.extensionFiles = {
    format: 1,
    files: [
      { id: "acme.film", version: "1.4.0", sha256: "a".repeat(64), zip: "UEsDBA==" },
      { id: "acme.bad", version: "1.0.0", sha256: "c".repeat(64), zip: "bad" },
    ],
  };
  const { rig, c } = setup();
  c.applyWorkspace("user.a");
  rig.edit(raw);
  render(<LayoutMenuSection controller={c} close={vi.fn()} />);
  fireEvent.click(screen.getByRole("menuitem", { name: "Save workspace as…" }));
  cleanup();
  render(<LayoutMenuSection controller={c} close={vi.fn()} />);
  fireEvent.click(screen.getByRole("menuitem", { name: "Save layout as…" }));
  cleanup();
  c.saveWorkspaceAs("", ["library", "develop"]);
  c.saveModuleLayoutAs("develop", "");
  render(<Manager controller={c} />);
  fireEvent.click(screen.getByRole("button", { name: "Delete workspace Culling" }));
  for (const remove of screen.getAllByRole("button", { name: /^Delete Develop layout/ })) fireEvent.click(remove);
  await vi.waitFor(() => expect(rig.confirms.length).toBeGreaterThan(2));
  skippedText({ noFile: ["A 1.0.0"], failed: ["B 1.0.0"] }, rig.api.i18n.t);
  skippedText({ noFile: ["A", "B", "C", "D"], failed: ["A", "B", "C", "D"] }, rig.api.i18n.t);
  await importing(rig, JSON.stringify(file), 2);
  await importing(rig, JSON.stringify(file), 4);
  await importing(rig, "{", 5);
  for (const k of rig.asked) keys.add(k);
  cleanup();

  const empty = setup({ saved: [] });
  render(<Manager controller={empty.c} />);
  for (const k of empty.rig.asked) keys.add(k);
  return keys;
}

describe("Advanced Layouts in other languages", () => {
  it("declares the languages it ships, and needs the Safelight that reads them", () => {
    const files = readdirSync(LOCALES).map((f) => f.replace(/\.json$/, "")).sort();
    expect([...manifest.languages.available].sort()).toEqual(files);
    expect(manifest.minAppVersion).toBe("3.2.11");
  });

  it("translates every key it shows, in every language, with the same placeholders", async () => {
    const keys = [...(await shownKeys())].sort();
    for (const code of manifest.languages.available.filter((c) => c !== "en")) {
      const table = locale(code);
      expect(keys.filter((k) => !(k in table)), `${code} is missing`).toEqual([]);
      expect(Object.keys(table).filter((k) => !keys.includes(k)), `${code} has unused`).toEqual([]);
      for (const k of keys) for (const form of forms(table[k])) expect(placeholders(form), `${code} ${k}`).toEqual(placeholders(k));
    }
  });

  it("gives English only the plural forms of keys it shows", async () => {
    const keys = await shownKeys();
    for (const [k, message] of Object.entries(locale("en"))) {
      expect(keys.has(k), k).toBe(true);
      expect(typeof message, k).toBe("object");
      for (const form of forms(message)) expect(placeholders(form), k).toEqual(placeholders(k));
    }
  });

  it("words the menu section in the language in use, keeping layout names as they are", () => {
    const fr = locale("fr");
    const { rig, c } = setup({ language: "fr", messages: fr });
    c.applyWorkspace("user.a");
    rig.edit(raw);
    render(<LayoutMenuSection controller={c} close={vi.fn()} />);
    expect(screen.getByText(String(fr.Workspaces))).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "Mettre à jour « Culling »" })).toBeTruthy();
    expect(screen.getByText("Dispositions Develop")).toBeTruthy();
  });

  it("counts what an import added in the language in use", async () => {
    const de = locale("de");
    const from = setup({ saved: [{ id: "user.a", name: "Culling", modules: { library: grid, develop: minimal } }] }).c.exportText();
    cleanup();
    const { rig, c } = setup({ saved: [{ id: "user.z", name: "Mine", modules: { develop: raw } }], language: "de", messages: de });
    render(<Manager controller={c} />);
    fireEvent.change(screen.getByLabelText(String(de["Layouts file to import"])), {
      target: { files: [new File([from], "l.json")] },
    });
    await vi.waitFor(() => expect(rig.notices).toHaveLength(1));
    expect(rig.notices[0]).toEqual({ tone: "success", message: "1 Arbeitsbereich und 2 Modul-Layouts hinzugefügt." });
  });

  it("names a workspace's shortcut in the language in use", () => {
    const zh = locale("zh-Hans");
    const rig = fakeApi({ saved: [{ id: "user.a", name: "Culling", modules: {} }], language: "zh-Hans", messages: zh });
    activate(rig.api);
    expect([...rig.keybindings.values()].map((k) => k.label)).toEqual(["切换到工作区：Culling"]);
  });
});
