// The README and the manifest say what the extension does, and no more.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const README = readFileSync(join(ROOT, "README.md"), "utf8");
const MANIFEST = JSON.parse(readFileSync(join(ROOT, "safelight.json"), "utf8")) as { description: string };

describe("the README and the manifest", () => {
  it("say the layouts file leaves out the shortcuts and the extensions a workspace switches", () => {
    expect(README).not.toMatch(/export or import everything/);
    expect(README).toMatch(/shortcuts and the extensions they switch stay on this computer/i);
  });

  it("say the layouts file keeps a changed workspace's change, and an import adds only what isn't here", () => {
    expect(README).toMatch(/each workspace as it is, including a change not yet updated into its module layouts/);
    expect(README).toMatch(/or under the numbered name an earlier import gave it, is skipped/);
  });

  it("say saving a workspace makes a module layout for a module not showing one", () => {
    expect(README).toMatch(/isn't showing one of its layouts gets a new one named after the workspace/);
  });

  it("say a deleted module layout is gone, and the workspaces that used it keep their arrangement as their own", () => {
    expect(README).toMatch(/Deleting a module layout deletes it for good/);
    expect(README).toMatch(/Own arrangement/);
  });

  it("name the Save layout as… item as the menu shows it", () => {
    expect(README).not.toMatch(/Save current \w+ layout as/);
    expect(README).toMatch(/Save layout as…/);
  });

  it("don't promise that a changed layout stays picked instead of Custom", () => {
    expect(README).not.toMatch(/Changed, not Custom/);
    expect(MANIFEST.description).not.toMatch(/instead of turning into Custom/);
  });
});
