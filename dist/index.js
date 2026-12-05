//#region src/model.ts
var e = {
	modules: {},
	parts: {},
	order: [],
	unlinked: {}
};
function t(e) {
	return !e || e.mode === "off" ? null : {
		mode: e.mode,
		extensions: e.extensions,
		...e.recorded ? { recorded: e.recorded } : {}
	};
}
function n(e) {
	if (!i(e) || e.mode !== "record" && e.mode !== "lock" || !i(e.extensions)) return null;
	let t = {};
	for (let [n, r] of Object.entries(e.extensions)) i(r) && typeof r.version == "string" && (t[n] = {
		version: r.version,
		repo: typeof r.repo == "string" ? r.repo : null,
		sha256: typeof r.sha256 == "string" ? r.sha256 : null,
		from: r.from === "source" || r.from === "branch" || r.from === "dev" ? r.from : "release",
		name: typeof r.name == "string" ? r.name : n,
		...typeof r.minAppVersion == "string" ? { minAppVersion: r.minAppVersion } : {},
		kind: r.kind === "pixels" || r.kind === "interface" ? r.kind : "unknown"
	});
	return {
		mode: e.mode,
		extensions: t,
		...i(e.recorded) && typeof e.recorded.app == "string" ? { recorded: { app: e.recorded.app } } : {}
	};
}
function r(e, n) {
	let r = (e) => {
		let n = t(e);
		if (!n) return "";
		let r = Object.keys(n.extensions).sort();
		return JSON.stringify([n.mode, r.map((e) => [
			e,
			n.extensions[e].version,
			n.extensions[e].sha256?.toLowerCase() ?? null
		])]);
	};
	return r(e) === r(n);
}
var i = (e) => typeof e == "object" && !!e && !Array.isArray(e), a = (e) => typeof e == "number" && Number.isFinite(e) ? Math.round(e) : null;
function o(e) {
	let t = Object.entries(e.floating ?? {}).map(([e, t]) => [
		e,
		a(t.x),
		a(t.y),
		a(t.width)
	]).sort((e, t) => e[0] < t[0] ? -1 : 1);
	return {
		rails: e.rails.map((e) => ({
			side: e.side,
			width: e.side === "bottom" ? null : a(e.width),
			height: e.side === "bottom" ? a(e.height) : null,
			panels: e.panels
		})),
		floating: t,
		collapsed: [...e.collapsed ?? []].sort()
	};
}
function s(e, t) {
	return JSON.stringify(o(e)) === JSON.stringify(o(t));
}
var c = /^(.*\S) (\d{1,3})$/;
function l(e) {
	let t = c.exec(e);
	return t ? {
		base: t[1],
		first: Number(t[2]) + 1
	} : {
		base: e,
		first: 2
	};
}
function u(e, t) {
	let n = new Set(t);
	if (!n.has(e)) return e;
	let { base: r, first: i } = l(e);
	for (let e = i;; e++) if (!n.has(`${r} ${e}`)) return `${r} ${e}`;
}
function d(e, t) {
	if (e === t) return !0;
	let { base: n, first: r } = l(t), i = e.startsWith(`${n} `) ? e.slice(n.length + 1) : "";
	return /^[1-9]\d*$/.test(i) && Number(i) >= r;
}
function f(e, t, n, r, i) {
	let a = e.modules[t] ?? [], o = {
		id: i,
		name: u(n, a.map((e) => e.name)),
		def: r
	};
	return {
		state: {
			...e,
			modules: {
				...e.modules,
				[t]: [...a, o]
			}
		},
		id: i
	};
}
function p(e, t, n = (e, t) => `${e}:${t}`) {
	let r = new Map(t.map((e) => [e.id, e])), i = [...e.order.filter((e) => r.has(e)), ...t.map((e) => e.id).filter((t) => !e.order.includes(t))], a = { ...e.modules }, o = {}, c = {};
	for (let t of i) {
		let i = r.get(t), l = {}, d = [];
		for (let [r, o] of Object.entries(i.modules)) {
			if (!o) continue;
			let c = a[r] ?? [], f = c.find((n) => n.id === e.parts[t]?.[r]);
			if (!f && e.unlinked?.[t]?.includes(r)) {
				d.push(r);
				continue;
			}
			let p = f ?? c.find((e) => s(e.def, o));
			if (p) {
				l[r] = p.id;
				continue;
			}
			let m = {
				id: n(t, r),
				name: u(i.name, c.map((e) => e.name)),
				def: o
			};
			a[r] = [...c, m], l[r] = m.id;
		}
		o[t] = l, d.length && (c[t] = d);
	}
	return { state: {
		modules: a,
		parts: o,
		order: i,
		unlinked: c
	} };
}
function m(e, t, n) {
	let r = t.modules[n], i = e.modules[n]?.find((r) => r.id === e.parts[t.id]?.[n]);
	return !!r && !!i && !s(r, i.def);
}
function h(e, t) {
	let n = {};
	for (let [r, i] of Object.entries(t)) {
		let t = e.modules[r]?.find((e) => e.id === i)?.def;
		t && (n[r] = t);
	}
	return n;
}
var g = "safelight-layouts";
function _(e) {
	if (!i(e) || !i(e.extensionFiles) || e.extensionFiles.format !== 1) return [];
	let t = e.extensionFiles.files;
	return (Array.isArray(t) ? t : []).flatMap((e) => i(e) && typeof e.sha256 == "string" && typeof e.zip == "string" ? [{
		sha256: e.sha256,
		zip: e.zip
	}] : []);
}
function v(e, n) {
	let r = new Map(n.map((e) => [e.id, e]));
	return {
		format: g,
		version: 1,
		moduleLayouts: Object.fromEntries(Object.entries(e.modules).map(([e, t]) => [e, t.map(({ name: e, def: t }) => ({
			name: e,
			def: t
		}))])),
		workspaces: e.order.flatMap((n) => {
			let i = r.get(n);
			if (!i) return [];
			let a = t(i.lock);
			return [{
				name: i.name,
				parts: Object.fromEntries(Object.entries(e.parts[n] ?? {}).flatMap(([t, n]) => {
					let r = e.modules[t]?.find((e) => e.id === n)?.name;
					return r ? [[t, r]] : [];
				})),
				modules: Object.fromEntries(Object.entries(i.modules).flatMap(([e, t]) => t ? [[e, t]] : [])),
				...a ? { lock: a } : {}
			}];
		})
	};
}
var y = (e) => e === "left" || e === "right" || e === "bottom";
function b(e) {
	if (!i(e) || !Array.isArray(e.rails)) return null;
	let t = [];
	for (let n of e.rails) {
		if (!i(n) || !y(n.side) || !Array.isArray(n.panels)) return null;
		t.push({
			side: n.side,
			...typeof n.width == "number" ? { width: n.width } : {},
			...typeof n.height == "number" ? { height: n.height } : {},
			panels: n.panels.filter((e) => typeof e == "string")
		});
	}
	let n = { rails: t };
	if (i(e.floating)) {
		let t = {};
		for (let [n, r] of Object.entries(e.floating)) i(r) && [
			r.x,
			r.y,
			r.width
		].every((e) => typeof e == "number") && (t[n] = {
			x: r.x,
			y: r.y,
			width: r.width
		});
		Object.keys(t).length && (n.floating = t);
	}
	if (Array.isArray(e.collapsed)) {
		let t = e.collapsed.filter((e) => typeof e == "string");
		t.length && (n.collapsed = t);
	}
	return n;
}
function x(e, t) {
	let n = (e) => Object.keys(e).filter((t) => e[t]).sort(), r = n(e);
	return JSON.stringify(r) === JSON.stringify(n(t)) && r.every((n) => s(e[n], t[n]));
}
function ee(e, t, a, o) {
	if (!i(e) || e.format !== g || e.version !== 1) throw Error("This isn't a Safelight layouts file.");
	let c = t, l = /* @__PURE__ */ new Map(), p = (e, t) => `${e}\n${t}`;
	for (let [n, r] of Object.entries(i(e.moduleLayouts) ? e.moduleLayouts : {})) if (Array.isArray(r)) for (let e of r) {
		let r = i(e) ? b(e.def) : null;
		if (!r || typeof e.name != "string" || !e.name.trim()) continue;
		let a = e.name.trim(), u = (c.modules[n]?.find((e) => e.name === a && s(e.def, r)) ?? t.modules[n]?.find((e) => d(e.name, a) && s(e.def, r)))?.id;
		if (!u) {
			let e = f(c, n, a, r, o());
			c = e.state, u = e.id;
		}
		l.has(p(n, a)) || l.set(p(n, a), u);
	}
	let m = [], _ = [...a];
	for (let t of Array.isArray(e.workspaces) ? e.workspaces : []) {
		if (!i(t) || typeof t.name != "string" || !t.name.trim()) continue;
		let e = {};
		for (let [n, r] of Object.entries(i(t.parts) ? t.parts : {})) {
			let t = typeof r == "string" ? l.get(p(n, r)) : void 0;
			t && (e[n] = t);
		}
		let o = h(c, e);
		for (let [e, n] of Object.entries(i(t.modules) ? t.modules : {})) {
			let t = b(n);
			t && (o[e] = t);
		}
		let s = t.name.trim(), f = n(t.lock) ?? void 0, g = (e) => x(e.modules, o) && r(e.lock, f);
		if (_.some((e) => e.name === s && g(e)) || a.some((e) => d(e.name, s) && g(e))) continue;
		let v = u(s, _.map((e) => e.name));
		_.push({
			name: v,
			modules: o,
			lock: f
		}), m.push({
			name: v,
			modules: o,
			parts: e,
			unlinked: Object.keys(o).filter((t) => !e[t]),
			...f ? { lock: f } : {}
		});
	}
	return {
		state: c,
		creates: m
	};
}
//#endregion
//#region src/controller.ts
var S = "layouts", C = "custom";
function w(t) {
	let n = t.stores.create()(() => ({ n: 0 })), r = () => n.setState((e) => ({ n: e.n + 1 })), i = /* @__PURE__ */ new Map(), a = /* @__PURE__ */ new Set(), o = 0, c = () => `${Date.now().toString(36)}-${(++o).toString(36)}`, l = () => t.layouts.saved.list(), d = () => t.settings.get(S, e), h = () => p(d(), l()).state, g = (e) => {
		t.settings.set(S, e), r();
	}, y = () => t.stores.useLayoutStore.getState(), b = () => t.stores.useUIStore.getState().activeModule, x = (e) => l().find((t) => t.id === e), w = (e, t, n) => e.modules[t]?.find((e) => e.id === n);
	function E(e, t) {
		let { activeId: n, editedFrom: r } = y();
		i.set(e, {
			id: t,
			activeId: n,
			editedFrom: r
		});
	}
	function D() {
		let { activeId: e, editedFrom: t } = y();
		return x(e) ? e : e === C && t && x(t) ? t : null;
	}
	function O(e) {
		let t = h(), n = i.get(e), { activeId: r, editedFrom: a } = y();
		if (n && n.activeId === r && n.editedFrom === a) {
			let r = w(t, e, n.id);
			if (r) return r;
		}
		let o = D(), s = o ? t.parts[o]?.[e] : void 0;
		return s && w(t, e, s) || null;
	}
	function k(e) {
		let n = O(e);
		if (!n) return !1;
		if (e === b()) return !t.layouts.shows(n.def);
		let r = t.layouts.capture(e);
		return !!r && !s(r, n.def);
	}
	function A(e) {
		if (D() !== e) return !1;
		if (y().editedFrom === e) return !0;
		let t = x(e), n = h();
		return !!t && Object.keys(t.modules).some((e) => m(n, t, e));
	}
	function j() {
		let e = new Map(l().map((e) => [e.id, e]));
		return h().order.flatMap((t) => e.get(t) ?? []);
	}
	function M(e, n, r) {
		let i = e, a = {}, o = {};
		for (let e of n) {
			let n = t.layouts.capture(e);
			if (!n) continue;
			a[e] = n;
			let l = O(e), u = (l && s(l.def, n) ? l : null) ?? i.modules[e]?.find((e) => s(e.def, n));
			if (u) o[e] = u.id;
			else {
				let t = f(i, e, r, n, c());
				i = t.state, o[e] = t.id;
			}
		}
		return {
			state: i,
			defs: a,
			parts: o
		};
	}
	function N() {
		let { activeId: e, editedFrom: n } = y();
		if (e !== C || !n) return;
		let r = x(n);
		r && Object.entries(r.modules).every(([e, n]) => {
			let r = t.layouts.capture(e);
			return !n || !r || s(r, n);
		}) && t.layouts.apply(n);
	}
	function P(e) {
		i.clear(), t.layouts.apply(e), r();
	}
	function F(e, n) {
		let r = u(e.trim() || "Workspace", l().map((e) => e.name)), i = M(h(), n, r), a = t.layouts.saved.save({
			name: r,
			modules: i.defs
		});
		return g({
			...i.state,
			parts: {
				...i.state.parts,
				[a]: i.parts
			},
			order: [...i.state.order.filter((e) => e !== a), a]
		}), P(a), Q(), a;
	}
	function I(e, n) {
		let r = x(e);
		if (!r) return;
		let i = M(h(), n, r.name);
		t.layouts.saved.save({
			id: e,
			name: r.name,
			modules: {
				...r.modules,
				...i.defs
			}
		}), t.layouts.saved.recordVersions(e), g({
			...i.state,
			parts: {
				...i.state.parts,
				[e]: {
					...i.state.parts[e],
					...i.parts
				}
			}
		}), y().editedFrom === e && P(e);
	}
	function L(e, n, r) {
		let i = x(e), a = h();
		if (!i) return;
		let o = { ...i.modules }, s = { ...a.parts[e] }, c = r === null ? void 0 : w(a, n, r);
		c ? (o[n] = c.def, s[n] = c.id) : (delete o[n], delete s[n]), t.layouts.saved.save({
			id: e,
			name: i.name,
			modules: o
		}), g({
			...a,
			parts: {
				...a.parts,
				[e]: s
			}
		});
	}
	function R(e, n) {
		let i = x(e);
		if (!i || !n.trim()) return;
		let a = l().filter((t) => t.id !== e).map((e) => e.name);
		t.layouts.saved.save({
			id: e,
			name: u(n.trim(), a),
			modules: i.modules
		}), Q(), r();
	}
	function z(e) {
		let n = x(e);
		if (!n) return e;
		let r = h(), i = t.layouts.saved.duplicate(e, u(n.name, l().map((e) => e.name))), a = r.order.filter((e) => e !== i);
		a.splice(a.indexOf(e) + 1, 0, i);
		let o = r.unlinked?.[e];
		return g({
			...r,
			parts: {
				...r.parts,
				[i]: { ...r.parts[e] }
			},
			unlinked: {
				...r.unlinked,
				...o ? { [i]: [...o] } : {}
			},
			order: a
		}), Q(), i;
	}
	function B(e) {
		let n = h();
		t.layouts.saved.remove(e);
		let r = { ...n.parts };
		delete r[e], g({
			...n,
			parts: r,
			order: n.order.filter((t) => t !== e)
		}), Q();
	}
	function V(e, t) {
		let n = h();
		g({
			...n,
			order: T(n.order, e, t)
		});
	}
	function H(e, n) {
		let i = t.layouts.capture(e);
		if (!i) throw Error(`There is no "${e}" module.`);
		let a = f(h(), e, n.trim() || "Layout", i, c());
		return g(a.state), E(e, a.id), r(), a.id;
	}
	function U(e, n) {
		let i = h(), a = w(i, e, n);
		if (!a || e !== b()) return;
		t.layouts.show(a.def);
		let { activeId: o } = y();
		x(o) && g({
			...i,
			parts: {
				...i.parts,
				[o]: {
					...i.parts[o],
					[e]: n
				}
			}
		}), E(e, n), r();
	}
	function W(e, n) {
		let a = t.layouts.capture(e), o = h();
		if (!a || !w(o, e, n)) return;
		let s = {
			...o,
			modules: {
				...o.modules,
				[e]: o.modules[e].map((e) => e.id === n ? {
					...e,
					def: a
				} : e)
			}
		};
		for (let r of j()) s.parts[r.id]?.[e] === n && t.layouts.saved.save({
			id: r.id,
			name: r.name,
			modules: {
				...r.modules,
				[e]: a
			}
		});
		g(s);
		let c = i.get(e);
		N(), c?.id === n && E(e, n), r();
	}
	function G(e) {
		let n = O(e);
		if (!n || e !== b()) return;
		let a = i.get(e), o = D(), { activeId: s, editedFrom: c } = y();
		o && s === C && c === o && t.layouts.apply(o), t.layouts.shows(n.def) || t.layouts.show(n.def), a?.id === n.id && E(e, n.id), r();
	}
	function K(e, t, n) {
		let r = h();
		if (!n.trim() || !w(r, e, t)) return;
		let i = r.modules[e].filter((e) => e.id !== t).map((e) => e.name), a = u(n.trim(), i);
		g({
			...r,
			modules: {
				...r.modules,
				[e]: r.modules[e].map((e) => e.id === t ? {
					...e,
					name: a
				} : e)
			}
		});
	}
	function q(e, t) {
		let n = h(), r = w(n, e, t);
		if (!r) return t;
		let i = f(n, e, r.name, r.def, c()), a = i.state.modules[e].filter((e) => e.id !== i.id);
		return a.splice(a.findIndex((e) => e.id === t) + 1, 0, i.state.modules[e].at(-1)), g({
			...i.state,
			modules: {
				...i.state.modules,
				[e]: a
			}
		}), i.id;
	}
	function J(e, t) {
		let n = h(), r = { ...n.parts }, a = { ...n.unlinked };
		for (let [i, o] of Object.entries(n.parts)) {
			if (o[e] !== t) continue;
			let n = { ...o };
			delete n[e], r[i] = n, a[i] = [...(a[i] ?? []).filter((t) => t !== e), e];
		}
		g({
			...n,
			modules: {
				...n.modules,
				[e]: (n.modules[e] ?? []).filter((e) => e.id !== t)
			},
			parts: r,
			unlinked: a
		}), i.get(e)?.id === t && i.delete(e);
	}
	function Y(e, t, n) {
		let r = h(), i = r.modules[e] ?? [], a = T(i.map((e) => e.id), t, n);
		g({
			...r,
			modules: {
				...r.modules,
				[e]: a.map((e) => i.find((t) => t.id === e))
			}
		});
	}
	function X(e, t) {
		let n = h();
		return j().filter((r) => n.parts[r.id]?.[e] === t);
	}
	let Z = (e) => `${t.extensionId}.workspace.${e}`;
	function Q() {
		let e = /* @__PURE__ */ new Set();
		for (let n of j()) {
			let r = Z(n.id);
			e.add(r), t.registerKeybinding({
				id: r,
				label: `Switch to workspace: ${n.name}`,
				category: "General",
				defaultCombo: "",
				handler: () => P(n.id)
			}), a.add(r);
		}
		for (let n of a) e.has(n) || (t.unregisterKeybinding(n), a.delete(n));
	}
	function te() {
		return JSON.stringify(v(h(), j()), null, 2);
	}
	async function ne() {
		let e = v(h(), j()), n = [], r = {
			noFile: [],
			failed: []
		}, i = /* @__PURE__ */ new Set();
		for (let e of j()) if (e.lock?.mode === "lock") for (let [a, o] of Object.entries(e.lock.extensions)) {
			let s = o.sha256 ?? `${a}@${o.version}`;
			if (i.has(s)) continue;
			i.add(s);
			let c = `${o.name} ${o.version}`;
			if (o.from !== "release" || !o.repo || !o.sha256) r.noFile.push(c);
			else try {
				n.push(await t.layouts.saved.extensionFile(e.id, a));
			} catch {
				r.failed.push(c);
			}
		}
		return {
			text: JSON.stringify(n.length ? {
				...e,
				extensionFiles: {
					format: 1,
					files: n
				}
			} : e, null, 2),
			skipped: r,
			bytes: n.reduce((e, t) => e + Math.floor(t.zip.length * 3 / 4), 0)
		};
	}
	async function re(e) {
		let n;
		try {
			n = JSON.parse(e);
		} catch {
			return {
				stored: 0,
				refused: 0
			};
		}
		let r = 0, i = 0;
		for (let e of _(n)) try {
			(await t.layouts.saved.storeExtensionFile(e)).added && r++;
		} catch {
			i++;
		}
		return {
			stored: r,
			refused: i
		};
	}
	function ie(e) {
		let n;
		try {
			n = JSON.parse(e);
		} catch {
			throw Error("This isn't a Safelight layouts file.");
		}
		let r = h(), i = ee(n, r, l(), c), a = i.state;
		for (let e of i.creates) {
			let n = t.layouts.saved.save({
				name: e.name,
				modules: e.modules,
				...e.lock ? { lock: e.lock } : {}
			});
			a = {
				...a,
				parts: {
					...a.parts,
					[n]: e.parts
				},
				unlinked: {
					...a.unlinked,
					...e.unlinked.length ? { [n]: e.unlinked } : {}
				},
				order: [...a.order, n]
			};
		}
		g(a), Q();
		let o = (e) => Object.values(e.modules).reduce((e, t) => e + t.length, 0);
		return {
			workspaces: i.creates.length,
			moduleLayouts: o(a) - o(r)
		};
	}
	let $ = h();
	return JSON.stringify($) !== JSON.stringify(d()) && t.settings.set(S, $), t.settings.onChange((e) => {
		e === S && r();
	}), t.layouts.saved.onChange(() => {
		Q(), r();
	}), {
		useRevision: () => n((e) => e.n),
		state: h,
		workspaces: j,
		activeWorkspace: D,
		workspaceEdited: A,
		showing: O,
		modified: k,
		currentModule: b,
		usedBy: X,
		applyWorkspace: P,
		saveWorkspaceAs: F,
		updateWorkspace: I,
		setPart: L,
		renameWorkspace: R,
		duplicateWorkspace: z,
		deleteWorkspace: B,
		moveWorkspace: V,
		saveModuleLayoutAs: H,
		applyModuleLayout: U,
		updateModuleLayout: W,
		revertModule: G,
		renameModuleLayout: K,
		duplicateModuleLayout: q,
		deleteModuleLayout: J,
		moveModuleLayout: Y,
		shortcutId: Z,
		syncShortcuts: Q,
		exportText: te,
		exportTextWithFiles: ne,
		importText: ie,
		storeFiles: re
	};
}
function T(e, t, n) {
	let r = e.indexOf(t);
	if (r < 0) return [...e];
	let i = Math.max(0, Math.min(e.length - 1, r + n)), a = e.filter((e) => e !== t);
	return a.splice(i, 0, t), a;
}
//#endregion
//#region src/ids.ts
var E = "advanced-layouts", D = `${E}.menu`, O = `${E}.manager`, k, A;
function j(e) {
	A = e, k = e.react;
}
//#endregion
//#region src/modules.ts
function M() {
	let e = A.registry.use((e) => e.modules);
	return k.useMemo(() => Object.fromEntries(Object.values(e).sort((e, t) => P(e) - P(t)).map((e) => [e.id, e.label])), [e]);
}
var N = ["library", "develop"];
function P(e) {
	let t = N.indexOf(e.id);
	return t >= 0 ? t - N.length : e.order ?? 100;
}
//#endregion
//#region src/LayoutMenu.tsx
function F({ controller: e, close: t }) {
	e.useRevision(), A.layouts.saved.use(), A.stores.useLayoutStore((e) => `${e.activeId}\n${e.editedFrom ?? ""}`);
	let n = A.stores.useUIStore((e) => e.activeModule), r = M(), [i, a] = k.useState(null), { MenuItem: o, MenuLabel: s, MenuNameField: c, MenuSeparator: l } = A.components, u = Object.keys(r), d = r[n] ?? n, f = A.stores.useLayoutStore((e) => e.activeId), p = e.showing(n), m = e.modified(n), h = e.state().modules[n] ?? [], g = (e) => () => {
		e(), t();
	};
	return /* @__PURE__ */ k.createElement("div", null, /* @__PURE__ */ k.createElement(s, { id: `${D}.workspaces` }, "Workspaces"), /* @__PURE__ */ k.createElement("div", {
		role: "group",
		"aria-labelledby": `${D}.workspaces`
	}, e.workspaces().map((t) => /* @__PURE__ */ k.createElement(o, {
		key: t.id,
		checked: f === t.id,
		hint: A.keybindings.getBinding(e.shortcutId(t.id)) || void 0,
		title: e.workspaceEdited(t.id) ? f === t.id ? "Changed since it was picked" : "Changed since it was picked, so Custom is picked until you update or revert the change" : void 0,
		onClick: g(() => e.applyWorkspace(t.id))
	}, t.name, e.workspaceEdited(t.id) ? " *" : ""))), i === "workspace" ? /* @__PURE__ */ k.createElement(c, {
		placeholder: "Workspace name",
		onSubmit: (n) => {
			e.saveWorkspaceAs(n, u), t();
		},
		onCancel: () => a(null)
	}) : /* @__PURE__ */ k.createElement(o, {
		title: "Save every module's arrangement as a new workspace. A module that isn't showing one of its layouts gets a new one named after the workspace.",
		onClick: () => a("workspace")
	}, "Save workspace as…"), /* @__PURE__ */ k.createElement(l, null), /* @__PURE__ */ k.createElement(s, { id: `${D}.module` }, d, " layouts"), /* @__PURE__ */ k.createElement("div", {
		role: "group",
		"aria-labelledby": `${D}.module`
	}, h.map((t) => /* @__PURE__ */ k.createElement(o, {
		key: t.id,
		checked: p?.id === t.id,
		onClick: g(() => e.applyModuleLayout(n, t.id))
	}, t.name, p?.id === t.id && m ? " *" : ""))), p && m && /* @__PURE__ */ k.createElement(k.Fragment, null, /* @__PURE__ */ k.createElement(o, {
		title: `Save the ${d} panels as they are now into “${p.name}”, and every workspace using it`,
		onClick: g(() => e.updateModuleLayout(n, p.id))
	}, "Update “", p.name, "”"), /* @__PURE__ */ k.createElement(o, {
		title: `Put the ${d} panels back as “${p.name}” has them`,
		onClick: g(() => e.revertModule(n))
	}, "Revert to “", p.name, "”")), i === "module" ? /* @__PURE__ */ k.createElement(c, {
		placeholder: `${d} layout name`,
		onSubmit: (r) => {
			e.saveModuleLayoutAs(n, r), t();
		},
		onCancel: () => a(null)
	}) : /* @__PURE__ */ k.createElement(o, {
		title: `Save the ${d} panels as they are now as a new ${d} layout`,
		onClick: () => a("module")
	}, "Save layout as…"), /* @__PURE__ */ k.createElement(l, null), /* @__PURE__ */ k.createElement(o, {
		title: "Rename, reorder, export and import layouts and workspaces",
		onClick: g(() => A.windows.open(O))
	}, "Manage layouts…"));
}
//#endregion
//#region src/Manager.tsx
function I(e) {
	let { Button: t, Text: n, TextInput: r } = A.ui, [i, a] = k.useState(null), o = k.useRef(!1), s = k.useRef(!1), c = k.useRef(null), l = i !== null;
	k.useLayoutEffect(() => l ? A.ui.onEscape(() => u(!1, !0)) : void 0, [l]), k.useLayoutEffect(() => {
		!l && s.current && (s.current = !1, c.current?.querySelector("button")?.focus());
	}, [l]);
	function u(t, n) {
		if (o.current) return;
		o.current = !0;
		let r = i?.trim();
		t && r && r !== e.name && e.onRename(r), s.current = n, a(null);
	}
	return l ? /* @__PURE__ */ k.createElement("div", { style: {
		flex: 1,
		minWidth: 0
	} }, /* @__PURE__ */ k.createElement(r, {
		autoFocus: !0,
		value: i,
		"aria-label": `New name for ${e.label}`,
		onChange: a,
		onBlur: () => u(!0, !1),
		onKeyDown: (e) => {
			e.key === "Enter" && (e.preventDefault(), u(!0, !0));
		}
	})) : /* @__PURE__ */ k.createElement(k.Fragment, null, /* @__PURE__ */ k.createElement("div", { style: {
		flex: 1,
		minWidth: 0
	} }, /* @__PURE__ */ k.createElement(n, { truncate: !0 }, e.name, e.suffix)), /* @__PURE__ */ k.createElement("span", {
		ref: c,
		style: { display: "contents" }
	}, /* @__PURE__ */ k.createElement(t, {
		size: "sm",
		variant: "ghost",
		title: "Rename",
		"aria-label": `Rename ${e.label}`,
		onClick: () => {
			o.current = !1, a(e.name);
		}
	}, "✎")));
}
function L({ children: e }) {
	let { Text: t } = A.ui;
	return /* @__PURE__ */ k.createElement("div", { style: {
		width: 72,
		flexShrink: 0
	} }, /* @__PURE__ */ k.createElement(t, { tone: "muted" }, e));
}
function R(e) {
	let { Button: t } = A.ui;
	return /* @__PURE__ */ k.createElement(k.Fragment, null, /* @__PURE__ */ k.createElement(t, {
		size: "sm",
		variant: "ghost",
		title: "Move up",
		"aria-label": `Move ${e.label} up`,
		disabled: e.first,
		onClick: () => e.onMove(-1)
	}, "↑"), /* @__PURE__ */ k.createElement(t, {
		size: "sm",
		variant: "ghost",
		title: "Move down",
		"aria-label": `Move ${e.label} down`,
		disabled: e.last,
		onClick: () => e.onMove(1)
	}, "↓"));
}
async function z(e, t = "") {
	return A.ui.confirmDialog({
		title: `Delete ${e}?`,
		message: `${e} will be deleted.${t}`,
		confirmLabel: "Delete",
		variant: "danger"
	});
}
var B = ":own";
function V(e) {
	let { c: t, w: n, labels: r } = e, { Button: i, Select: a, Row: o, Stack: s, Card: c, Text: l, tokens: u } = A.ui, { ShortcutField: d, LayoutExtensionsEditor: f, WorkspaceLockEditor: p } = A.components, h = t.state(), g = e.picked === n.id, [_, v] = k.useState(null), y = (e) => v((t) => t === e ? null : e);
	return /* @__PURE__ */ k.createElement(c, null, /* @__PURE__ */ k.createElement(s, { gap: 6 }, /* @__PURE__ */ k.createElement("div", {
		"aria-current": g ? "true" : void 0,
		style: {
			borderRadius: 4,
			padding: "2px 4px",
			background: g ? u.rowSelected : void 0,
			boxShadow: g ? `inset 2px 0 0 ${u.accent}` : void 0
		}
	}, /* @__PURE__ */ k.createElement(o, {
		gap: 4,
		align: "center"
	}, /* @__PURE__ */ k.createElement(I, {
		name: n.name,
		suffix: t.workspaceEdited(n.id) ? " *" : "",
		label: `workspace ${n.name}`,
		onRename: (e) => t.renameWorkspace(n.id, e)
	}), /* @__PURE__ */ k.createElement(R, {
		label: `workspace ${n.name}`,
		first: e.index === 0,
		last: e.index === e.count - 1,
		onMove: (e) => t.moveWorkspace(n.id, e)
	}), /* @__PURE__ */ k.createElement(i, {
		size: "sm",
		variant: "ghost",
		"aria-label": `Apply workspace ${n.name}`,
		title: "Switch to this workspace",
		onClick: () => t.applyWorkspace(n.id)
	}, "Apply"), /* @__PURE__ */ k.createElement(i, {
		size: "sm",
		variant: "ghost",
		"aria-label": `Update workspace ${n.name}`,
		title: "Save every module's arrangement as it is now into this workspace",
		onClick: () => t.updateWorkspace(n.id, Object.keys(r))
	}, "Update"), /* @__PURE__ */ k.createElement(i, {
		size: "sm",
		variant: "ghost",
		"aria-label": `Duplicate workspace ${n.name}`,
		title: "Make a copy of this workspace",
		onClick: () => t.duplicateWorkspace(n.id)
	}, "Duplicate"), /* @__PURE__ */ k.createElement(i, {
		size: "sm",
		variant: "ghost",
		title: "Delete this workspace",
		"aria-label": `Delete workspace ${n.name}`,
		onClick: async () => {
			await z(`“${n.name}”`, " Its module layouts are kept.") && t.deleteWorkspace(n.id);
		}
	}, "×"))), Object.entries(r).map(([e, r]) => {
		let i = !!n.modules[e] && !h.parts[n.id]?.[e], s = [
			{
				value: "",
				label: "Default"
			},
			...i ? [{
				value: B,
				label: "Own arrangement"
			}] : [],
			...(h.modules[e] ?? []).map((e) => ({
				value: e.id,
				label: e.name
			}))
		];
		return /* @__PURE__ */ k.createElement(o, {
			key: e,
			gap: 8,
			align: "center",
			style: { paddingLeft: 16 }
		}, /* @__PURE__ */ k.createElement(L, null, r), /* @__PURE__ */ k.createElement("div", { style: {
			flex: 1,
			minWidth: 0
		} }, /* @__PURE__ */ k.createElement(a, {
			ariaLabel: `${r} layout of ${n.name}`,
			value: i ? B : h.parts[n.id]?.[e] ?? "",
			options: s,
			onChange: (r) => {
				r !== B && t.setPart(n.id, e, r || null);
			}
		})), m(h, n, e) && /* @__PURE__ */ k.createElement(l, {
			tone: "muted",
			title: "Changed since it was taken from its module layout"
		}, "changed"));
	}), /* @__PURE__ */ k.createElement(o, {
		gap: 8,
		align: "center",
		style: { paddingLeft: 16 }
	}, /* @__PURE__ */ k.createElement(L, null, "Shortcut"), /* @__PURE__ */ k.createElement("div", { style: { flex: 1 } }, /* @__PURE__ */ k.createElement(d, { actionId: t.shortcutId(n.id) })), /* @__PURE__ */ k.createElement(i, {
		size: "sm",
		variant: "ghost",
		"aria-expanded": _ === "extensions",
		"aria-label": `Extensions for ${n.name}`,
		title: "Choose which extensions picking this workspace turns on and off",
		onClick: () => y("extensions")
	}, "Extensions ", _ === "extensions" ? "▴" : "▾"), /* @__PURE__ */ k.createElement(i, {
		size: "sm",
		variant: "ghost",
		"aria-expanded": _ === "versions",
		"aria-label": `Versions for ${n.name}`,
		title: "Choose whether this workspace keeps the versions of its extensions, and see the ones it keeps",
		onClick: () => y("versions")
	}, "Versions ", _ === "versions" ? "▴" : "▾")), _ === "extensions" && /* @__PURE__ */ k.createElement("div", { style: { paddingLeft: 16 } }, /* @__PURE__ */ k.createElement(f, { layoutId: n.id })), _ === "versions" && /* @__PURE__ */ k.createElement("div", { style: { paddingLeft: 16 } }, /* @__PURE__ */ k.createElement(p, { layoutId: n.id }))));
}
function H(e) {
	let { c: t, module: n, label: r, l: i } = e, { ListRow: a } = A.ui, [o, s] = k.useState(!1), c = t.currentModule() === n, l = t.showing(n)?.id === i.id, u = t.usedBy(n, i.id).map((e) => e.name), d = `${r} layout ${i.name}`, f = `Switch to ${r} to use it`, p = [
		{
			label: `Rename ${d}`,
			icon: "✎",
			title: "Rename",
			onClick: () => s(!0)
		},
		{
			label: `Move ${d} up`,
			icon: "↑",
			title: "Move up",
			disabled: e.index === 0,
			onClick: () => t.moveModuleLayout(n, i.id, -1)
		},
		{
			label: `Move ${d} down`,
			icon: "↓",
			title: "Move down",
			disabled: e.index === e.count - 1,
			onClick: () => t.moveModuleLayout(n, i.id, 1)
		},
		{
			label: `Update ${d}`,
			icon: "Update",
			title: c ? `Save the ${r} panels as they are now into it, and every workspace using it` : f,
			disabled: !c,
			onClick: () => t.updateModuleLayout(n, i.id)
		},
		{
			label: `Duplicate ${d}`,
			icon: "Duplicate",
			title: "Make a copy",
			onClick: () => t.duplicateModuleLayout(n, i.id)
		}
	];
	return /* @__PURE__ */ k.createElement(a, {
		label: !o && l && t.modified(n) ? `${i.name} *` : i.name,
		detail: u.length > 0 ? `in ${u.join(", ")}` : void 0,
		current: l,
		"aria-disabled": !c || void 0,
		title: c ? `Show it in ${r}` : f,
		onClick: () => t.applyModuleLayout(n, i.id),
		onRename: (e) => t.renameModuleLayout(n, i.id, e),
		renaming: o,
		onRenamingChange: s,
		actions: p,
		removeLabel: `Delete ${d}`,
		onRemove: async () => {
			let e = u.length ? ` ${u.join(", ")} keep${u.length === 1 ? "s" : ""} its arrangement.` : "";
			await z(`“${i.name}”`, e) && t.deleteModuleLayout(n, i.id);
		}
	});
}
var U = (e) => e.length < 2 ? e[0] ?? "" : `${e.slice(0, -1).join(", ")} and ${e.at(-1)}`, W = 3, G = (e, t) => e.length === 0 ? "" : `${e.length} ${t}${e.length <= W ? `: ${e.join(", ")}` : ""}`;
function K(e) {
	let t = [G(e.noFile, "can't be included, as they were installed before Safelight 3.2.10 or not from a release"), G(e.failed, "couldn't be downloaded")].filter(Boolean);
	return t.length ? `Saved without some extension files. ${t.join("; ")}.` : "";
}
var q = 104857600;
async function J(e) {
	try {
		let { text: t, skipped: n, bytes: r } = await e.exportTextWithFiles();
		if (r > q && !await A.ui.confirmDialog({
			title: "Save a large file?",
			message: `The extension files come to ${Math.round(r / 1048576)} MB.`,
			confirmLabel: "Save"
		})) return;
		await A.files.saveText("safelight-layouts.json", t, "application/json");
		let i = K(n);
		i && A.ui.notify({
			tone: "warning",
			message: i,
			action: {
				label: "Details",
				run: () => void A.ui.alertDialog({
					title: "Extension files left out",
					message: [n.noFile.length ? `No fixed file to carry:\n${n.noFile.join("\n")}` : "", n.failed.length ? `Couldn't be downloaded:\n${n.failed.join("\n")}` : ""].filter(Boolean).join("\n\n")
				})
			}
		});
	} catch (e) {
		A.ui.notify({
			tone: "error",
			message: e instanceof Error ? e.message : String(e)
		});
	}
}
function Y({ controller: e }) {
	e.useRevision(), A.layouts.saved.use(), A.stores.useLayoutStore((e) => `${e.activeId}\n${e.editedFrom ?? ""}`);
	let t = A.stores.useLayoutStore((e) => e.activeId);
	A.stores.useUIStore((e) => e.activeModule);
	let n = M(), { Button: r, List: i, Row: a, Section: o, Stack: s, Text: c, TextInput: l } = A.ui, [u, d] = k.useState(""), f = u !== "";
	k.useLayoutEffect(() => f ? A.ui.onEscape(() => d("")) : void 0, [f]);
	let p = k.useRef(null), m = e.workspaces(), h = e.state(), g = () => {
		u.trim() && (e.saveWorkspaceAs(u, Object.keys(n)), d(""));
	};
	return /* @__PURE__ */ k.createElement("div", { style: {
		height: "100%",
		overflowY: "auto",
		padding: 12
	} }, /* @__PURE__ */ k.createElement(s, { gap: 16 }, /* @__PURE__ */ k.createElement(o, { title: /* @__PURE__ */ k.createElement("span", { title: "A workspace picks one layout for each module, and can turn extensions on and off when you pick it." }, "Workspaces") }, /* @__PURE__ */ k.createElement(s, { gap: 8 }, m.map((r, i) => /* @__PURE__ */ k.createElement(V, {
		key: r.id,
		c: e,
		w: r,
		index: i,
		count: m.length,
		labels: n,
		picked: t
	})), m.length === 0 && /* @__PURE__ */ k.createElement(c, { tone: "muted" }, "No workspaces yet."), /* @__PURE__ */ k.createElement(a, {
		gap: 6,
		align: "center"
	}, /* @__PURE__ */ k.createElement("div", { style: { flex: 1 } }, /* @__PURE__ */ k.createElement(l, {
		value: u,
		placeholder: "Workspace name",
		"aria-label": "New workspace name",
		onChange: d,
		onKeyDown: (e) => {
			e.key === "Enter" && g();
		}
	})), /* @__PURE__ */ k.createElement(r, {
		size: "sm",
		disabled: !u.trim(),
		onClick: g
	}, "Save current view as workspace")))), /* @__PURE__ */ k.createElement(o, { title: "Module layouts" }, /* @__PURE__ */ k.createElement(s, { gap: 12 }, Object.entries(n).map(([t, n]) => {
		let r = h.modules[t] ?? [];
		return /* @__PURE__ */ k.createElement(s, {
			key: t,
			gap: 4
		}, /* @__PURE__ */ k.createElement(c, { tone: "secondary" }, n), r.length > 0 ? /* @__PURE__ */ k.createElement(i, { ariaLabel: `${n} layouts` }, r.map((i, a) => /* @__PURE__ */ k.createElement(H, {
			key: i.id,
			c: e,
			module: t,
			label: n,
			l: i,
			index: a,
			count: r.length
		}))) : /* @__PURE__ */ k.createElement(c, { tone: "muted" }, "None saved."));
	}))), /* @__PURE__ */ k.createElement(o, { title: "Share" }, /* @__PURE__ */ k.createElement(a, { gap: 6 }, /* @__PURE__ */ k.createElement(r, {
		size: "sm",
		title: "Save every workspace and module layout to a file, to move them to another computer or share them. Workspace shortcuts and the extensions they switch stay on this computer; the extension versions a workspace keeps go with it.",
		onClick: () => {
			A.files.saveText("safelight-layouts.json", e.exportText(), "application/json").catch((e) => {
				A.ui.notify({
					tone: "error",
					message: e instanceof Error ? e.message : String(e)
				});
			});
		}
	}, "Export…"), /* @__PURE__ */ k.createElement(r, {
		size: "sm",
		title: "Save every workspace and module layout with the files of the extension versions locked workspaces keep, so they open on a computer that can't get those versions",
		onClick: () => void J(e)
	}, "Export with extensions…"), /* @__PURE__ */ k.createElement(r, {
		size: "sm",
		title: "Add the workspaces and module layouts from a file",
		onClick: () => p.current?.click()
	}, "Import…"), /* @__PURE__ */ k.createElement("input", {
		ref: p,
		type: "file",
		accept: ".json,application/json",
		"aria-label": "Layouts file to import",
		style: { display: "none" },
		onChange: async (t) => {
			let n = t.target.files?.[0];
			if (t.target.value = "", n) try {
				let t = await n.text(), r = e.importText(t), i = await e.storeFiles(t);
				if (i.refused > 0 && A.ui.notify({
					tone: "warning",
					message: `Safelight didn't keep ${i.refused} of the extension files in this file.`
				}), r.workspaces === 0 && r.moduleLayouts === 0 && i.stored === 0) {
					A.ui.notify({
						tone: "info",
						message: "Everything in this file is already here."
					});
					return;
				}
				let a = [
					[r.workspaces, "workspace"],
					[r.moduleLayouts, "module layout"],
					[i.stored, "extension file"]
				].flatMap(([e, t]) => e > 0 ? [`${e} ${t}${e === 1 ? "" : "s"}`] : []);
				A.ui.notify({
					tone: "success",
					message: `Added ${U(a)}.`
				});
			} catch (e) {
				A.ui.notify({
					tone: "error",
					message: e instanceof Error ? e.message : String(e)
				});
			}
		}
	})))));
}
//#endregion
//#region src/index.tsx
function X(e) {
	j(e);
	let t = w(e);
	e.registerLayoutMenu({
		id: D,
		replacesSavedLayouts: !0,
		component: ({ close: e }) => /* @__PURE__ */ k.createElement(F, {
			controller: t,
			close: e
		})
	}), e.registerWindow({
		id: O,
		title: "Layouts",
		maximizable: !0,
		component: () => /* @__PURE__ */ k.createElement(Y, { controller: t })
	}), t.syncShortcuts();
}
//#endregion
export { X as activate };

//# sourceMappingURL=index.js.map