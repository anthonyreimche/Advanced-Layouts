// The pure model: comparing arrangements, keeping the workspaces' parts in
// step with Safelight's saved layouts, and the layouts file.

import { describe, expect, it } from "vitest";
import type { ModuleLayoutDef } from "../src/safelight";
import {
  EMPTY_STATE,
  addModuleLayout,
  drifted,
  exportFile,
  importFile,
  reconcile,
  sameDef,
  uniqueName,
  type LayoutsState,
  type SavedLayout,
} from "../src/model";

const grid: ModuleLayoutDef = { rails: [{ side: "left", width: 260, panels: ["core.folders"] }] };
const minimal: ModuleLayoutDef = { rails: [{ side: "right", width: 300, panels: ["core.basic"] }] };
const raw: ModuleLayoutDef = { rails: [{ side: "right", width: 320, panels: ["core.basic", "core.detail"] }] };

const ids = () => {
  let n = 0;
  return () => `id${++n}`;
};

describe("sameDef", () => {
  it("ignores a width moved by less than a pixel", () => {
    expect(sameDef(grid, { rails: [{ side: "left", width: 260.4, panels: ["core.folders"] }] })).toBe(true);
  });

  it("sees a panel moved to another rail", () => {
    expect(sameDef(minimal, { rails: [{ side: "left", width: 300, panels: ["core.basic"] }] })).toBe(false);
  });

  it("sees a panel reordered in its rail", () => {
    const swapped = { rails: [{ side: "right" as const, width: 320, panels: ["core.detail", "core.basic"] }] };
    expect(sameDef(raw, swapped)).toBe(false);
  });

  it("ignores the order of the collapsed list", () => {
    expect(sameDef({ ...raw, collapsed: ["core.basic", "core.detail"] }, { ...raw, collapsed: ["core.detail", "core.basic"] })).toBe(true);
  });

  it("treats no floating panels and an empty floating record alike", () => {
    expect(sameDef(raw, { ...raw, floating: {} })).toBe(true);
  });

  it("sees a floating window moved", () => {
    const a = { ...raw, floating: { "x.p": { x: 10, y: 10, width: 200 } } };
    const b = { ...raw, floating: { "x.p": { x: 40, y: 10, width: 200 } } };
    expect(sameDef(a, b)).toBe(false);
  });
});

describe("reconcile", () => {
  it("splits a saved layout without parts into module layouts named after it", () => {
    const saved: SavedLayout[] = [{ id: "user.a", name: "Culling", modules: { library: grid, develop: minimal } }];
    const { state } = reconcile(EMPTY_STATE, saved, ids());
    expect(state.modules.library).toEqual([{ id: "id1", name: "Culling", def: grid }]);
    expect(state.modules.develop).toEqual([{ id: "id2", name: "Culling", def: minimal }]);
    expect(state.parts["user.a"]).toEqual({ library: "id1", develop: "id2" });
    expect(state.order).toEqual(["user.a"]);
  });

  it("links a part to a module layout with the same arrangement instead of copying it", () => {
    const saved: SavedLayout[] = [
      { id: "user.a", name: "Culling", modules: { develop: minimal } },
      { id: "user.b", name: "Quick", modules: { develop: minimal } },
    ];
    const { state } = reconcile(EMPTY_STATE, saved, ids());
    expect(state.modules.develop).toHaveLength(1);
    expect(state.parts["user.b"]).toEqual({ develop: "id1" });
  });

  it("leaves a module layout alone when Safelight changed a workspace built from it", () => {
    const start: LayoutsState = {
      modules: { develop: [{ id: "m1", name: "RAW", def: raw }] },
      parts: { "user.a": { develop: "m1" } },
      order: ["user.a"],
    };
    const saved: SavedLayout[] = [{ id: "user.a", name: "A", modules: { develop: minimal } }];
    const { state } = reconcile(start, saved, ids());
    expect(state.modules.develop).toEqual([{ id: "m1", name: "RAW", def: raw }]);
    expect(state.parts["user.a"]).toEqual({ develop: "m1" });
    expect(drifted(state, saved[0], "develop")).toBe(true);
  });

  it("settles: a second pass changes nothing", () => {
    const saved: SavedLayout[] = [
      { id: "user.a", name: "A", modules: { develop: minimal, library: grid } },
      { id: "user.b", name: "B", modules: { develop: raw } },
    ];
    const first = reconcile(EMPTY_STATE, saved, ids());
    expect(reconcile(first.state, saved, ids()).state).toEqual(first.state);
  });

  it("gives the module layouts it makes the same ids in every window", () => {
    const saved: SavedLayout[] = [{ id: "user.a", name: "A", modules: { develop: raw } }];
    expect(reconcile(EMPTY_STATE, saved).state).toEqual(reconcile(EMPTY_STATE, saved).state);
    expect(reconcile(EMPTY_STATE, saved).state.parts["user.a"]).toEqual({ develop: "user.a:develop" });
  });

  it("forgets a workspace deleted in Preferences, and keeps its module layouts", () => {
    const start: LayoutsState = {
      modules: { develop: [{ id: "m1", name: "RAW", def: raw }] },
      parts: { "user.a": { develop: "m1" } },
      order: ["user.a"],
    };
    const { state } = reconcile(start, [], ids());
    expect(state.parts).toEqual({});
    expect(state.order).toEqual([]);
    expect(state.modules.develop).toHaveLength(1);
  });

  it("drops a part whose module layout was deleted, so the next pass links it again", () => {
    const start: LayoutsState = { modules: {}, parts: { "user.a": { develop: "gone" } }, order: ["user.a"] };
    const { state } = reconcile(start, [{ id: "user.a", name: "A", modules: { develop: raw } }], ids());
    expect(state.modules.develop).toEqual([{ id: "id1", name: "A", def: raw }]);
    expect(state.parts["user.a"]).toEqual({ develop: "id1" });
  });

  it("leaves an arrangement whose module layout the person deleted unlinked, instead of making it again", () => {
    const start: LayoutsState = { modules: { develop: [] }, parts: { "user.a": {} }, order: ["user.a"], unlinked: { "user.a": ["develop"] } };
    const saved: SavedLayout[] = [{ id: "user.a", name: "A", modules: { develop: raw } }];
    const { state } = reconcile(start, saved, ids());
    expect(state.modules.develop).toEqual([]);
    expect(state.parts["user.a"]).toEqual({});
    expect(state.unlinked).toEqual({ "user.a": ["develop"] });
    expect(reconcile(state, saved, ids()).state).toEqual(state);
  });

  it("forgets that an arrangement is unlinked once it is linked again or gone", () => {
    const start: LayoutsState = {
      modules: { develop: [{ id: "m1", name: "RAW", def: raw }] },
      parts: { "user.a": { develop: "m1" }, "user.b": {} },
      order: ["user.a", "user.b"],
      unlinked: { "user.a": ["develop"], "user.b": ["develop"], "user.gone": ["develop"] },
    };
    const saved: SavedLayout[] = [
      { id: "user.a", name: "A", modules: { develop: raw } },
      { id: "user.b", name: "B", modules: {} },
    ];
    expect(reconcile(start, saved, ids()).state.unlinked).toEqual({});
  });

  it("keeps the order and puts new workspaces at the end", () => {
    const start: LayoutsState = { modules: {}, parts: { "user.b": {} }, order: ["user.b"] };
    const saved: SavedLayout[] = [
      { id: "user.a", name: "A", modules: {} },
      { id: "user.b", name: "B", modules: {} },
    ];
    expect(reconcile(start, saved, ids()).state.order).toEqual(["user.b", "user.a"]);
  });
});

describe("addModuleLayout", () => {
  it("numbers a name already taken in that module", () => {
    let s = addModuleLayout(EMPTY_STATE, "develop", "RAW", raw, "a").state;
    const { state, id } = addModuleLayout(s, "develop", "RAW", minimal, "b");
    s = state;
    expect(id).toBe("b");
    expect(s.modules.develop.map((l) => l.name)).toEqual(["RAW", "RAW 2"]);
  });
});

describe("uniqueName", () => {
  it("numbers a taken name from 2", () => {
    expect(uniqueName("RAW", ["RAW"])).toBe("RAW 2");
    expect(uniqueName("RAW", ["RAW", "RAW 2"])).toBe("RAW 3");
  });

  it("counts on from a name that already ends in a copy number, instead of adding another", () => {
    expect(uniqueName("RAW 2", ["RAW 2"])).toBe("RAW 3");
    expect(uniqueName("RAW editing 2", ["RAW editing", "RAW editing 2", "RAW editing 3"])).toBe("RAW editing 4");
  });

  it("keeps a year at the end of a name as part of it", () => {
    expect(uniqueName("Shoot 2024", ["Shoot 2024"])).toBe("Shoot 2024 2");
  });
});

describe("the layouts file", () => {
  const state: LayoutsState = {
    modules: {
      library: [{ id: "m1", name: "Grid only", def: grid }],
      develop: [
        { id: "m2", name: "Minimal", def: minimal },
        { id: "m3", name: "RAW", def: raw },
      ],
    },
    parts: { "user.a": { library: "m1", develop: "m2" }, "user.b": { develop: "m3" } },
    order: ["user.b", "user.a"],
  };
  const saved: SavedLayout[] = [
    { id: "user.a", name: "Culling", modules: { library: grid, develop: minimal } },
    { id: "user.b", name: "RAW editing", modules: { develop: raw } },
  ];

  it("round-trips into an empty install", () => {
    const file = exportFile(state, saved);
    const result = importFile(JSON.parse(JSON.stringify(file)), EMPTY_STATE, [], ids());
    expect(result.state.modules.develop.map((l) => l.name)).toEqual(["Minimal", "RAW"]);
    expect(result.creates.map((c) => c.name)).toEqual(["RAW editing", "Culling"]);
    expect(result.creates[1].modules).toEqual({ library: grid, develop: minimal });
  });

  it("adds beside what is there, renaming a different arrangement whose name is taken", () => {
    const wide: ModuleLayoutDef = { rails: [{ side: "right", width: 400, panels: ["core.basic", "core.detail"] }] };
    const other: LayoutsState = { ...state, modules: { ...state.modules, develop: [{ id: "m3", name: "RAW", def: wide }] } };
    const otherSaved: SavedLayout[] = [{ id: "user.b", name: "RAW editing", modules: { develop: wide } }];
    const result = importFile(exportFile(state, saved), other, otherSaved, ids());
    expect(result.state.modules.develop.map((l) => l.name)).toEqual(["RAW", "Minimal", "RAW 2"]);
    expect(result.creates.map((c) => c.name)).toEqual(["RAW editing 2", "Culling"]);
  });

  it("adds nothing when the same file is imported again", () => {
    const file = exportFile(state, saved);
    const result = importFile(JSON.parse(JSON.stringify(file)), state, saved, ids());
    expect(result.state).toEqual(state);
    expect(result.creates).toEqual([]);
  });

  it("links an imported workspace to a module layout already here with the same name and arrangement", () => {
    const result = importFile(exportFile(state, saved), state, [], ids());
    expect(result.state).toEqual(state);
    expect(result.creates.map((c) => c.parts)).toEqual([{ develop: "m3" }, { library: "m1", develop: "m2" }]);
  });

  it("keeps a workspace's own arrangement, changed since it was taken from its module layout", () => {
    const wide: ModuleLayoutDef = { rails: [{ side: "right", width: 360, panels: ["core.basic", "core.detail"] }] };
    const changed: SavedLayout[] = [saved[0], { id: "user.b", name: "RAW editing", modules: { develop: wide } }];
    expect(drifted(state, changed[1], "develop")).toBe(true);
    const file = JSON.parse(JSON.stringify(exportFile(state, changed)));
    const result = importFile(file, EMPTY_STATE, [], ids());
    const rawEditing = result.creates.find((c) => c.name === "RAW editing")!;
    expect(rawEditing.modules).toEqual({ develop: wide });
    const rawId = result.state.modules.develop.find((l) => l.name === "RAW")!.id;
    expect(rawEditing.parts).toEqual({ develop: rawId });
    const imported = { ...result.state, parts: { "user.new": rawEditing.parts } };
    expect(drifted(imported, { id: "user.new", name: rawEditing.name, modules: rawEditing.modules }, "develop")).toBe(true);
  });

  it("imports a second time without stacking numbers onto the names", () => {
    const file = exportFile(state, saved);
    const once = importFile(file, state, saved, ids());
    const savedOnce = [...saved, ...once.creates.map((c, i) => ({ id: `user.n${i}`, name: c.name, modules: c.modules }))];
    const twice = importFile(exportFile(once.state, savedOnce), once.state, savedOnce, ids());
    const names = twice.state.modules.develop.map((l) => l.name);
    expect(names.some((n) => / \d+ \d+$/.test(n))).toBe(false);
    expect(twice.creates.map((c) => c.name).some((n) => / \d+ \d+$/.test(n))).toBe(false);
  });

  it("adds nothing on later imports of a file whose names were taken, once the first import numbered them", () => {
    const wide: ModuleLayoutDef = { rails: [{ side: "right", width: 400, panels: ["core.basic", "core.detail"] }] };
    let current: LayoutsState = { ...state, modules: { ...state.modules, develop: [{ id: "m3", name: "RAW", def: wide }] } };
    let here: SavedLayout[] = [{ id: "user.b", name: "RAW editing", modules: { develop: wide } }];
    const file = JSON.parse(JSON.stringify(exportFile(state, saved)));
    const once = importFile(file, current, here, ids());
    expect(once.state.modules.develop.map((l) => l.name)).toEqual(["RAW", "Minimal", "RAW 2"]);
    expect(once.creates.map((c) => c.name)).toEqual(["RAW editing 2", "Culling"]);
    current = once.state;
    here = [...here, ...once.creates.map((c, i) => ({ id: `user.n${i}`, name: c.name, modules: c.modules }))];
    for (let i = 0; i < 2; i++) {
      const again = importFile(file, current, here, ids());
      expect(again.state).toEqual(current);
      expect(again.creates).toEqual([]);
    }
  });

  it("adds nothing the second time from a file without workspace arrangements, whose names already carry copy numbers", () => {
    const wide: ModuleLayoutDef = { rails: [{ side: "right", width: 400, panels: ["core.basic", "core.detail"] }] };
    const legacy = {
      format: "safelight-layouts",
      version: 1,
      moduleLayouts: { develop: [{ name: "RAW 2", def: raw }] },
      workspaces: [{ name: "RAW editing 2", parts: { develop: "RAW 2" } }],
    };
    const start: LayoutsState = { modules: { develop: [{ id: "m9", name: "RAW 2", def: wide }] }, parts: { "user.c": { develop: "m9" } }, order: ["user.c"] };
    const startSaved: SavedLayout[] = [{ id: "user.c", name: "RAW editing 2", modules: { develop: wide } }];
    const once = importFile(legacy, start, startSaved, ids());
    expect(once.state.modules.develop.map((l) => l.name)).toEqual(["RAW 2", "RAW 3"]);
    expect(once.creates.map((c) => c.name)).toEqual(["RAW editing 3"]);
    const savedOnce = [...startSaved, { id: "user.n", name: "RAW editing 3", modules: once.creates[0].modules }];
    const twice = importFile(legacy, once.state, savedOnce, ids());
    expect(twice.state).toEqual(once.state);
    expect(twice.creates).toEqual([]);
  });

  it("still adds the same arrangement under a name that isn't the file's name or a copy of it", () => {
    const file = {
      format: "safelight-layouts",
      version: 1,
      moduleLayouts: { develop: [{ name: "Clean", def: minimal }, { name: "Minimal 2024", def: minimal }] },
      workspaces: [],
    };
    const result = importFile(file, state, saved, ids());
    expect(result.state.modules.develop.map((l) => l.name)).toEqual(["Minimal", "RAW", "Clean", "Minimal 2024"]);
  });

  it("keeps both of a file's same-arrangement copies, whatever order the file lists them in", () => {
    const file = {
      format: "safelight-layouts",
      version: 1,
      moduleLayouts: { develop: [{ name: "Minimal 2", def: minimal }, { name: "Minimal", def: minimal }] },
      workspaces: [
        { name: "Culling 2", parts: { develop: "Minimal 2" } },
        { name: "Culling", parts: { develop: "Minimal" } },
      ],
    };
    const result = importFile(file, EMPTY_STATE, [], ids());
    expect(result.state.modules.develop.map((l) => l.name)).toEqual(["Minimal 2", "Minimal"]);
    expect(result.creates.map((c) => c.name)).toEqual(["Culling 2", "Culling"]);
  });

  describe("extension versions", () => {
    const entry = {
      version: "1.4.0",
      repo: "acme/film",
      sha256: "a".repeat(64),
      from: "release" as const,
      name: "Film Look",
      kind: "pixels" as const,
    };
    const lock = { mode: "lock" as const, extensions: { "acme.film": entry }, recorded: { app: "3.2.10" } };
    const locked: SavedLayout[] = [
      { ...saved[0], lock: { ...lock, accepted: true } },
      { ...saved[1], lock: { mode: "off", extensions: {} } },
    ];

    it("carries a workspace's versions, never whether they were accepted, and nothing for Off", () => {
      const file = exportFile(state, locked);
      expect(file.workspaces.find((w) => w.name === "Culling")?.lock).toEqual(lock);
      expect(file.workspaces.find((w) => w.name === "RAW editing")).not.toHaveProperty("lock");
    });

    it("hands the versions to the workspace an import creates", () => {
      const result = importFile(JSON.parse(JSON.stringify(exportFile(state, locked))), EMPTY_STATE, [], ids());
      expect(result.creates.find((c) => c.name === "Culling")?.lock).toEqual(lock);
      expect(result.creates.find((c) => c.name === "RAW editing")?.lock).toBeUndefined();
    });

    it("adds nothing again when Safelight tidied the stored lock (case, names, accepted)", () => {
      const tidied: SavedLayout[] = [
        { ...saved[0], lock: { ...lock, extensions: { "acme.film": { ...entry, name: "Film", sha256: "A".repeat(64) } }, accepted: true } },
        saved[1],
      ];
      const file = JSON.parse(JSON.stringify(exportFile(state, locked)));
      expect(importFile(file, state, tidied, ids()).creates).toEqual([]);
    });

    it("keeps only well-formed entries of a file's lock", () => {
      const file = JSON.parse(JSON.stringify(exportFile(state, locked)));
      file.workspaces.find((w: { name: string }) => w.name === "Culling").lock.extensions["acme.bad"] = "nope";
      const result = importFile(file, EMPTY_STATE, [], ids());
      expect(Object.keys(result.creates.find((c) => c.name === "Culling")!.lock!.extensions)).toEqual(["acme.film"]);
    });

    it("drops a lock that isn't one", () => {
      const file = JSON.parse(JSON.stringify(exportFile(state, locked)));
      file.workspaces[1].lock = { mode: "frozen", extensions: [] };
      const result = importFile(file, EMPTY_STATE, [], ids());
      expect(result.creates.every((c) => c.lock === undefined)).toBe(true);
    });

    it("adds nothing again for the same file, and a copy for the same workspace with other versions", () => {
      const file = JSON.parse(JSON.stringify(exportFile(state, locked)));
      expect(importFile(file, state, locked, ids()).creates).toEqual([]);
      file.workspaces.find((w: { name: string }) => w.name === "Culling").lock.extensions["acme.film"].version = "2.0.0";
      expect(importFile(file, state, locked, ids()).creates.map((c) => c.name)).toEqual(["Culling 2"]);
    });
  });

  it("refuses a file that isn't a layouts file", () => {
    expect(() => importFile({ hello: 1 }, EMPTY_STATE, [], ids())).toThrow(/layouts file/);
  });

  it("skips malformed entries instead of failing the whole file", () => {
    const file = {
      format: "safelight-layouts",
      version: 1,
      moduleLayouts: { develop: [{ name: "Ok", def: raw }, { name: 3, def: raw }, { name: "No rails", def: {} }] },
      workspaces: [{ name: "W", parts: { develop: "Ok", library: "Missing" } }, { parts: {} }],
    };
    const result = importFile(file, EMPTY_STATE, [], ids());
    expect(result.state.modules.develop.map((l) => l.name)).toEqual(["Ok"]);
    expect(result.creates).toEqual([{ name: "W", modules: { develop: raw }, parts: { develop: "id1" }, unlinked: [] }]);
  });
});
