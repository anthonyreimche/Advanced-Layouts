# Advanced Layouts for Safelight

Save a panel layout for one module at a time, combine them into workspaces, and manage both in one place.

- **Module layouts.** In Develop, choose **Layout ▸ Save layout as…** to keep the Develop panels as they are under a name. Each module keeps its own list: Library, Develop, and modules from extensions such as Map or Print.
- **Workspaces.** A workspace picks one layout for each module, for example:
  - **Culling**: Library "Grid only" with Develop "Minimal"
  - **RAW editing**: Library "Filmstrip" with Develop "RAW"

  Choose **Layout ▸ Save workspace as…** to save every module as it is now. A module that isn't showing one of its layouts gets a new one named after the workspace, so saving "Culling" while Map shows no saved layout adds a Map layout "Culling". Pick a workspace from the Layout menu, or bind it a shortcut.
- **Changed layouts.** Move or resize a panel and the layout shows as changed, such as "RAW *", with **Update "RAW"** to keep the change and **Revert to "RAW"** to put the panels back. Safelight's Layout menu ticks Custom once a panel moves, and the workspace you changed it from shows as "Culling *"; Update or Revert picks the workspace again. Updating a module layout updates every workspace that uses it.
- **One place to manage them.** **Layout ▸ Manage layouts…** opens the Layouts window. There you can rename, duplicate, update, delete and reorder workspaces and module layouts. You can also pick each workspace's layout for each module, its shortcut and the extensions it switches, and export or import the workspaces and module layouts as a file to share or move to another computer. The file holds each workspace as it is, including a change not yet updated into its module layouts, so it comes back still showing as changed. Importing adds beside what you have. A workspace or module layout with the same arrangement as one already here, under the same name or under the numbered name an earlier import gave it, is skipped; one whose name is taken by a different arrangement is numbered. So importing a file twice adds nothing the second time. Workspace shortcuts and the extensions they switch stay on this computer: an imported workspace starts with no shortcut and no extension ticks. The extension versions a workspace keeps go with it. **Export with extensions…** also puts in the files of the versions locked workspaces keep, so the workspaces open on a computer that can't download those versions. Safelight checks each file against the version its workspace recorded, and asks before it uses one that came from a file.

Your saved layouts become workspaces when you install this extension, and each of their modules becomes a module layout. A workspace is still a saved layout as far as Safelight is concerned, so it keeps switching the extensions you ticked for it. Choose which ones under its **Extensions** button in the Layouts window, and click its **Shortcut** there to bind a key. Both are the same settings Preferences shows: the extensions under the saved layout in Preferences ▸ Interface, the shortcut as "Switch to workspace: …" in Preferences ▸ Shortcuts.

A workspace can also keep the versions of the extensions it was made with. Under its **Versions** button, **Record** notes the versions running each time you update the workspace, and **Lock** notes them and brings them back while the workspace is open, then puts your installed versions back when you leave it. Safelight asks before it uses them (Preferences ▸ Extensions ▸ Workspace extension versions), and a version it hasn't reviewed always asks.

Needs Safelight 3.2.11.

## Languages

From 1.2.0, on Safelight 3.2.11 or newer, the Layout menu section, the Layouts window and the workspace shortcuts follow Safelight's language: English, French, German, Simplified Chinese and Traditional Chinese. The translations are in `locales/`, keyed by the English text. Workspace and layout names stay as you typed them.

## Notes

- Clicking a module layout while a workspace is showing makes it that workspace's layout for the module.
- Deleting a module layout deletes it for good. The workspaces that used it keep their arrangement as it is, and their pick for that module reads **Own arrangement** until you pick another.
- Duplicating a workspace copies the extensions it switches and the versions it keeps.
- A popped-out module window keeps its own arrangement. The Layout menu acts on the main window.

## Develop

```bash
npm install
npm run check    # typecheck, build, then test
```

`src/model.ts` is the pure model: comparing arrangements, linking workspaces to module layouts, and the layouts file. `src/controller.ts` drives Safelight's `api.layouts`. `src/LayoutMenu.tsx` is the Layout menu section, and `src/Manager.tsx` is the Layouts window. Tests run against the fake API in `test/support/fake-api.ts`.

## Licence

GPL-3.0-only. See `LICENSE`.
