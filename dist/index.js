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
var g = "safelight-layouts", _ = "This isn't a Safelight layouts file.", v = class extends Error {
	constructor() {
		super(_);
	}
};
function y(e) {
	if (!i(e) || !i(e.extensionFiles) || e.extensionFiles.format !== 1) return [];
	let t = e.extensionFiles.files;
	return (Array.isArray(t) ? t : []).flatMap((e) => i(e) && typeof e.sha256 == "string" && typeof e.zip == "string" ? [{
		sha256: e.sha256,
		zip: e.zip
	}] : []);
}
function b(e, n) {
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
var x = (e) => e === "left" || e === "right" || e === "bottom";
function S(e) {
	if (!i(e) || !Array.isArray(e.rails)) return null;
	let t = [];
	for (let n of e.rails) {
		if (!i(n) || !x(n.side) || !Array.isArray(n.panels)) return null;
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
function C(e, t) {
	let n = (e) => Object.keys(e).filter((t) => e[t]).sort(), r = n(e);
	return JSON.stringify(r) === JSON.stringify(n(t)) && r.every((n) => s(e[n], t[n]));
}
function ee(e, t, a, o) {
	if (!i(e) || e.format !== g || e.version !== 1) throw new v();
	let c = t, l = /* @__PURE__ */ new Map(), p = (e, t) => `${e}\n${t}`;
	for (let [n, r] of Object.entries(i(e.moduleLayouts) ? e.moduleLayouts : {})) if (Array.isArray(r)) for (let e of r) {
		let r = i(e) ? S(e.def) : null;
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
			let t = S(n);
			t && (o[e] = t);
		}
		let s = t.name.trim(), f = n(t.lock) ?? void 0, g = (e) => C(e.modules, o) && r(e.lock, f);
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
var w = "layouts", T = "custom";
function E(t) {
	let n = t.stores.create()(() => ({ n: 0 })), r = () => n.setState((e) => ({ n: e.n + 1 })), i = /* @__PURE__ */ new Map(), a = /* @__PURE__ */ new Set(), o = 0, c = () => `${Date.now().toString(36)}-${(++o).toString(36)}`, l = () => t.layouts.saved.list(), d = () => t.settings.get(w, e), h = () => p(d(), l()).state, g = (e) => {
		t.settings.set(w, e), r();
	}, _ = () => t.stores.useLayoutStore.getState(), x = () => t.stores.useUIStore.getState().activeModule, S = (e) => l().find((t) => t.id === e), C = (e, t, n) => e.modules[t]?.find((e) => e.id === n);
	function E(e, t) {
		let { activeId: n, editedFrom: r } = _();
		i.set(e, {
			id: t,
			activeId: n,
			editedFrom: r
		});
	}
	function O() {
		let { activeId: e, editedFrom: t } = _();
		return S(e) ? e : e === T && t && S(t) ? t : null;
	}
	function k(e) {
		let t = h(), n = i.get(e), { activeId: r, editedFrom: a } = _();
		if (n && n.activeId === r && n.editedFrom === a) {
			let r = C(t, e, n.id);
			if (r) return r;
		}
		let o = O(), s = o ? t.parts[o]?.[e] : void 0;
		return s && C(t, e, s) || null;
	}
	function A(e) {
		let n = k(e);
		if (!n) return !1;
		if (e === x()) return !t.layouts.shows(n.def);
		let r = t.layouts.capture(e);
		return !!r && !s(r, n.def);
	}
	function j(e) {
		if (O() !== e) return !1;
		if (_().editedFrom === e) return !0;
		let t = S(e), n = h();
		return !!t && Object.keys(t.modules).some((e) => m(n, t, e));
	}
	function M() {
		let e = new Map(l().map((e) => [e.id, e]));
		return h().order.flatMap((t) => e.get(t) ?? []);
	}
	function N(e, n, r) {
		let i = e, a = {}, o = {};
		for (let e of n) {
			let n = t.layouts.capture(e);
			if (!n) continue;
			a[e] = n;
			let l = k(e), u = (l && s(l.def, n) ? l : null) ?? i.modules[e]?.find((e) => s(e.def, n));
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
	function P() {
		let { activeId: e, editedFrom: n } = _();
		if (e !== T || !n) return;
		let r = S(n);
		r && Object.entries(r.modules).every(([e, n]) => {
			let r = t.layouts.capture(e);
			return !n || !r || s(r, n);
		}) && t.layouts.apply(n);
	}
	function F(e) {
		i.clear(), t.layouts.apply(e), r();
	}
	function I(e, n) {
		let r = u(e.trim() || t.i18n.t("Workspace"), l().map((e) => e.name)), i = N(h(), n, r), a = t.layouts.saved.save({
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
		}), F(a), $(), a;
	}
	function L(e, n) {
		let r = S(e);
		if (!r) return;
		let i = N(h(), n, r.name);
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
		}), _().editedFrom === e && F(e);
	}
	function R(e, n, r) {
		let i = S(e), a = h();
		if (!i) return;
		let o = { ...i.modules }, s = { ...a.parts[e] }, c = r === null ? void 0 : C(a, n, r);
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
	function z(e, n) {
		let i = S(e);
		if (!i || !n.trim()) return;
		let a = l().filter((t) => t.id !== e).map((e) => e.name);
		t.layouts.saved.save({
			id: e,
			name: u(n.trim(), a),
			modules: i.modules
		}), $(), r();
	}
	function B(e) {
		let n = S(e);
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
		}), $(), i;
	}
	function V(e) {
		let n = h();
		t.layouts.saved.remove(e);
		let r = { ...n.parts };
		delete r[e], g({
			...n,
			parts: r,
			order: n.order.filter((t) => t !== e)
		}), $();
	}
	function H(e, t) {
		let n = h();
		g({
			...n,
			order: D(n.order, e, t)
		});
	}
	function U(e, n) {
		let i = t.layouts.capture(e);
		if (!i) throw Error(`There is no "${e}" module.`);
		let a = f(h(), e, n.trim() || t.i18n.t("Layout"), i, c());
		return g(a.state), E(e, a.id), r(), a.id;
	}
	function W(e, n) {
		let i = h(), a = C(i, e, n);
		if (!a || e !== x()) return;
		t.layouts.show(a.def);
		let { activeId: o } = _();
		S(o) && g({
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
	function G(e, n) {
		let a = t.layouts.capture(e), o = h();
		if (!a || !C(o, e, n)) return;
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
		for (let r of M()) s.parts[r.id]?.[e] === n && t.layouts.saved.save({
			id: r.id,
			name: r.name,
			modules: {
				...r.modules,
				[e]: a
			}
		});
		g(s);
		let c = i.get(e);
		P(), c?.id === n && E(e, n), r();
	}
	function K(e) {
		let n = k(e);
		if (!n || e !== x()) return;
		let a = i.get(e), o = O(), { activeId: s, editedFrom: c } = _();
		o && s === T && c === o && t.layouts.apply(o), t.layouts.shows(n.def) || t.layouts.show(n.def), a?.id === n.id && E(e, n.id), r();
	}
	function q(e, t, n) {
		let r = h();
		if (!n.trim() || !C(r, e, t)) return;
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
	function J(e, t) {
		let n = h(), r = C(n, e, t);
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
	function Y(e, t) {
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
	function X(e, t, n) {
		let r = h(), i = r.modules[e] ?? [], a = D(i.map((e) => e.id), t, n);
		g({
			...r,
			modules: {
				...r.modules,
				[e]: a.map((e) => i.find((t) => t.id === e))
			}
		});
	}
	function Z(e, t) {
		let n = h();
		return M().filter((r) => n.parts[r.id]?.[e] === t);
	}
	let Q = (e) => `${t.extensionId}.workspace.${e}`;
	function $() {
		let e = /* @__PURE__ */ new Set();
		for (let n of M()) {
			let r = Q(n.id);
			e.add(r), t.registerKeybinding({
				id: r,
				label: t.i18n.t("Switch to workspace: {name}", { name: n.name }),
				category: "General",
				defaultCombo: "",
				handler: () => F(n.id)
			}), a.add(r);
		}
		for (let n of a) e.has(n) || (t.unregisterKeybinding(n), a.delete(n));
	}
	function te() {
		return JSON.stringify(b(h(), M()), null, 2);
	}
	async function ne() {
		let e = b(h(), M()), n = [], r = {
			noFile: [],
			failed: []
		}, i = /* @__PURE__ */ new Set();
		for (let e of M()) if (e.lock?.mode === "lock") for (let [a, o] of Object.entries(e.lock.extensions)) {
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
		for (let e of y(n)) try {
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
			throw new v();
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
		g(a), $();
		let o = (e) => Object.values(e.modules).reduce((e, t) => e + t.length, 0);
		return {
			workspaces: i.creates.length,
			moduleLayouts: o(a) - o(r)
		};
	}
	let ae = h();
	return JSON.stringify(ae) !== JSON.stringify(d()) && t.settings.set(w, ae), t.settings.onChange((e) => {
		e === w && r();
	}), t.layouts.saved.onChange(() => {
		$(), r();
	}), {
		useRevision: () => n((e) => e.n),
		state: h,
		workspaces: M,
		activeWorkspace: O,
		workspaceEdited: j,
		showing: k,
		modified: A,
		currentModule: x,
		usedBy: Z,
		applyWorkspace: F,
		saveWorkspaceAs: I,
		updateWorkspace: L,
		setPart: R,
		renameWorkspace: z,
		duplicateWorkspace: B,
		deleteWorkspace: V,
		moveWorkspace: H,
		saveModuleLayoutAs: U,
		applyModuleLayout: W,
		updateModuleLayout: G,
		revertModule: K,
		renameModuleLayout: q,
		duplicateModuleLayout: J,
		deleteModuleLayout: Y,
		moveModuleLayout: X,
		shortcutId: Q,
		syncShortcuts: $,
		exportText: te,
		exportTextWithFiles: ne,
		importText: ie,
		storeFiles: re
	};
}
function D(e, t, n) {
	let r = e.indexOf(t);
	if (r < 0) return [...e];
	let i = Math.max(0, Math.min(e.length - 1, r + n)), a = e.filter((e) => e !== t);
	return a.splice(i, 0, t), a;
}
//#endregion
//#region src/ids.ts
var O = "advanced-layouts", k = `${O}.menu`, A = `${O}.manager`, j, M;
function N(e) {
	M = e, j = e.react;
}
//#endregion
//#region src/modules.ts
function P() {
	let e = M.registry.use((e) => e.modules);
	return j.useMemo(() => Object.fromEntries(Object.values(e).sort((e, t) => I(e) - I(t)).map((e) => [e.id, e.label])), [e]);
}
var F = ["library", "develop"];
function I(e) {
	let t = F.indexOf(e.id);
	return t >= 0 ? t - F.length : e.order ?? 100;
}
//#endregion
//#region src/LayoutMenu.tsx
function L({ controller: e, close: t }) {
	e.useRevision(), M.layouts.saved.use(), M.stores.useLayoutStore((e) => `${e.activeId}\n${e.editedFrom ?? ""}`);
	let n = M.stores.useUIStore((e) => e.activeModule), r = P(), [i, a] = j.useState(null), { MenuItem: o, MenuLabel: s, MenuNameField: c, MenuSeparator: l } = M.components, u = M.i18n.useT(), d = Object.keys(r), f = r[n] ?? n, p = M.stores.useLayoutStore((e) => e.activeId), m = e.showing(n), h = e.modified(n), g = e.state().modules[n] ?? [], _ = (e) => () => {
		e(), t();
	};
	return /* @__PURE__ */ j.createElement("div", null, /* @__PURE__ */ j.createElement(s, { id: `${k}.workspaces` }, u("Workspaces")), /* @__PURE__ */ j.createElement("div", {
		role: "group",
		"aria-labelledby": `${k}.workspaces`
	}, e.workspaces().map((t) => /* @__PURE__ */ j.createElement(o, {
		key: t.id,
		checked: p === t.id,
		hint: M.keybindings.getBinding(e.shortcutId(t.id)) || void 0,
		title: e.workspaceEdited(t.id) ? p === t.id ? u("Changed since it was picked") : u("Changed since it was picked, so Custom is picked until you update or revert the change") : void 0,
		onClick: _(() => e.applyWorkspace(t.id))
	}, t.name, e.workspaceEdited(t.id) ? " *" : ""))), i === "workspace" ? /* @__PURE__ */ j.createElement(c, {
		placeholder: u("Workspace name"),
		onSubmit: (n) => {
			e.saveWorkspaceAs(n, d), t();
		},
		onCancel: () => a(null)
	}) : /* @__PURE__ */ j.createElement(o, {
		title: u("Save every module's arrangement as a new workspace. A module that isn't showing one of its layouts gets a new one named after the workspace."),
		onClick: () => a("workspace")
	}, u("Save workspace as…")), /* @__PURE__ */ j.createElement(l, null), /* @__PURE__ */ j.createElement(s, { id: `${k}.module` }, u("{module} layouts", { module: f })), /* @__PURE__ */ j.createElement("div", {
		role: "group",
		"aria-labelledby": `${k}.module`
	}, g.map((t) => /* @__PURE__ */ j.createElement(o, {
		key: t.id,
		checked: m?.id === t.id,
		onClick: _(() => e.applyModuleLayout(n, t.id))
	}, t.name, m?.id === t.id && h ? " *" : ""))), m && h && /* @__PURE__ */ j.createElement(j.Fragment, null, /* @__PURE__ */ j.createElement(o, {
		title: u("Save the {module} panels as they are now into “{name}”, and every workspace using it", {
			module: f,
			name: m.name
		}),
		onClick: _(() => e.updateModuleLayout(n, m.id))
	}, u("Update “{name}”", { name: m.name })), /* @__PURE__ */ j.createElement(o, {
		title: u("Put the {module} panels back as “{name}” has them", {
			module: f,
			name: m.name
		}),
		onClick: _(() => e.revertModule(n))
	}, u("Revert to “{name}”", { name: m.name }))), i === "module" ? /* @__PURE__ */ j.createElement(c, {
		placeholder: u("{module} layout name", { module: f }),
		onSubmit: (r) => {
			e.saveModuleLayoutAs(n, r), t();
		},
		onCancel: () => a(null)
	}) : /* @__PURE__ */ j.createElement(o, {
		title: u("Save the {module} panels as they are now as a new {module} layout", { module: f }),
		onClick: () => a("module")
	}, u("Save layout as…")), /* @__PURE__ */ j.createElement(l, null), /* @__PURE__ */ j.createElement(o, {
		title: u("Rename, reorder, export and import layouts and workspaces"),
		onClick: _(() => M.windows.open(A))
	}, u("Manage layouts…")));
}
//#endregion
//#region src/Manager.tsx
var R = (e, t) => e.replace(/\{(\w+)\}/g, (e, n) => t?.[n] === void 0 ? e : String(t[n])), z = (e) => e instanceof v ? M.i18n.t(_) : e instanceof Error ? e.message : String(e);
function B(e) {
	let { Button: t, Text: n, TextInput: r } = M.ui, i = M.i18n.useT(), [a, o] = j.useState(null), s = j.useRef(!1), c = j.useRef(!1), l = j.useRef(null), u = a !== null;
	j.useLayoutEffect(() => u ? M.ui.onEscape(() => d(!1, !0)) : void 0, [u]), j.useLayoutEffect(() => {
		!u && c.current && (c.current = !1, l.current?.querySelector("button")?.focus());
	}, [u]);
	function d(t, n) {
		if (s.current) return;
		s.current = !0;
		let r = a?.trim();
		t && r && r !== e.name && e.onRename(r), c.current = n, o(null);
	}
	return u ? /* @__PURE__ */ j.createElement("div", { style: {
		flex: 1,
		minWidth: 0
	} }, /* @__PURE__ */ j.createElement(r, {
		autoFocus: !0,
		value: a,
		"aria-label": e.fieldLabel,
		onChange: o,
		onBlur: () => d(!0, !1),
		onKeyDown: (e) => {
			e.key === "Enter" && (e.preventDefault(), d(!0, !0));
		}
	})) : /* @__PURE__ */ j.createElement(j.Fragment, null, /* @__PURE__ */ j.createElement("div", { style: {
		flex: 1,
		minWidth: 0
	} }, /* @__PURE__ */ j.createElement(n, { truncate: !0 }, e.name, e.suffix)), /* @__PURE__ */ j.createElement("span", {
		ref: l,
		style: { display: "contents" }
	}, /* @__PURE__ */ j.createElement(t, {
		size: "sm",
		variant: "ghost",
		title: i("Rename"),
		"aria-label": e.renameLabel,
		onClick: () => {
			s.current = !1, o(e.name);
		}
	}, "✎")));
}
function V({ children: e }) {
	let { Text: t } = M.ui;
	return /* @__PURE__ */ j.createElement("div", { style: {
		width: 72,
		flexShrink: 0
	} }, /* @__PURE__ */ j.createElement(t, { tone: "muted" }, e));
}
function H(e) {
	let { Button: t } = M.ui, n = M.i18n.useT();
	return /* @__PURE__ */ j.createElement(j.Fragment, null, /* @__PURE__ */ j.createElement(t, {
		size: "sm",
		variant: "ghost",
		title: n("Move up"),
		"aria-label": e.upLabel,
		disabled: e.first,
		onClick: () => e.onMove(-1)
	}, "↑"), /* @__PURE__ */ j.createElement(t, {
		size: "sm",
		variant: "ghost",
		title: n("Move down"),
		"aria-label": e.downLabel,
		disabled: e.last,
		onClick: () => e.onMove(1)
	}, "↓"));
}
async function U(e, t) {
	return M.ui.confirmDialog({
		title: M.i18n.t("Delete “{name}”?", { name: e }),
		message: t,
		confirmLabel: M.i18n.t("Delete"),
		variant: "danger"
	});
}
var W = ":own";
function G(e) {
	let { c: t, w: n, labels: r } = e, { Button: i, Select: a, Row: o, Stack: s, Card: c, Text: l, tokens: u } = M.ui, { ShortcutField: d, LayoutExtensionsEditor: f, WorkspaceLockEditor: p } = M.components, h = M.i18n.useT(), g = t.state(), _ = e.picked === n.id, [v, y] = j.useState(null), b = (e) => y((t) => t === e ? null : e);
	return /* @__PURE__ */ j.createElement(c, null, /* @__PURE__ */ j.createElement(s, { gap: 6 }, /* @__PURE__ */ j.createElement("div", {
		"aria-current": _ ? "true" : void 0,
		style: {
			borderRadius: 4,
			padding: "2px 4px",
			background: _ ? u.rowSelected : void 0,
			boxShadow: _ ? `inset 2px 0 0 ${u.accent}` : void 0
		}
	}, /* @__PURE__ */ j.createElement(o, {
		gap: 4,
		align: "center"
	}, /* @__PURE__ */ j.createElement(B, {
		name: n.name,
		suffix: t.workspaceEdited(n.id) ? " *" : "",
		renameLabel: h("Rename workspace {name}", { name: n.name }),
		fieldLabel: h("New name for workspace {name}", { name: n.name }),
		onRename: (e) => t.renameWorkspace(n.id, e)
	}), /* @__PURE__ */ j.createElement(H, {
		upLabel: h("Move workspace {name} up", { name: n.name }),
		downLabel: h("Move workspace {name} down", { name: n.name }),
		first: e.index === 0,
		last: e.index === e.count - 1,
		onMove: (e) => t.moveWorkspace(n.id, e)
	}), /* @__PURE__ */ j.createElement(i, {
		size: "sm",
		variant: "ghost",
		"aria-label": h("Apply workspace {name}", { name: n.name }),
		title: h("Switch to this workspace"),
		onClick: () => t.applyWorkspace(n.id)
	}, h("Apply")), /* @__PURE__ */ j.createElement(i, {
		size: "sm",
		variant: "ghost",
		"aria-label": h("Update workspace {name}", { name: n.name }),
		title: h("Save every module's arrangement as it is now into this workspace"),
		onClick: () => t.updateWorkspace(n.id, Object.keys(r))
	}, h("Update")), /* @__PURE__ */ j.createElement(i, {
		size: "sm",
		variant: "ghost",
		"aria-label": h("Duplicate workspace {name}", { name: n.name }),
		title: h("Make a copy of this workspace"),
		onClick: () => t.duplicateWorkspace(n.id)
	}, h("Duplicate")), /* @__PURE__ */ j.createElement(i, {
		size: "sm",
		variant: "ghost",
		title: h("Delete this workspace"),
		"aria-label": h("Delete workspace {name}", { name: n.name }),
		onClick: async () => {
			let e = h("“{name}” will be deleted. Its module layouts are kept.", { name: n.name });
			await U(n.name, e) && t.deleteWorkspace(n.id);
		}
	}, "×"))), Object.entries(r).map(([e, r]) => {
		let i = !!n.modules[e] && !g.parts[n.id]?.[e], s = [
			{
				value: "",
				label: h("Default")
			},
			...i ? [{
				value: W,
				label: h("Own arrangement")
			}] : [],
			...(g.modules[e] ?? []).map((e) => ({
				value: e.id,
				label: e.name
			}))
		];
		return /* @__PURE__ */ j.createElement(o, {
			key: e,
			gap: 8,
			align: "center",
			style: { paddingLeft: 16 }
		}, /* @__PURE__ */ j.createElement(V, null, r), /* @__PURE__ */ j.createElement("div", { style: {
			flex: 1,
			minWidth: 0
		} }, /* @__PURE__ */ j.createElement(a, {
			ariaLabel: h("{module} layout of {name}", {
				module: r,
				name: n.name
			}),
			value: i ? W : g.parts[n.id]?.[e] ?? "",
			options: s,
			onChange: (r) => {
				r !== W && t.setPart(n.id, e, r || null);
			}
		})), m(g, n, e) && /* @__PURE__ */ j.createElement(l, {
			tone: "muted",
			title: h("Changed since it was taken from its module layout")
		}, h("changed")));
	}), /* @__PURE__ */ j.createElement(o, {
		gap: 8,
		align: "center",
		style: { paddingLeft: 16 }
	}, /* @__PURE__ */ j.createElement(V, null, h("Shortcut")), /* @__PURE__ */ j.createElement("div", { style: { flex: 1 } }, /* @__PURE__ */ j.createElement(d, { actionId: t.shortcutId(n.id) })), /* @__PURE__ */ j.createElement(i, {
		size: "sm",
		variant: "ghost",
		"aria-expanded": v === "extensions",
		"aria-label": h("Extensions for {name}", { name: n.name }),
		title: h("Choose which extensions picking this workspace turns on and off"),
		onClick: () => b("extensions")
	}, h("Extensions"), " ", v === "extensions" ? "▴" : "▾"), /* @__PURE__ */ j.createElement(i, {
		size: "sm",
		variant: "ghost",
		"aria-expanded": v === "versions",
		"aria-label": h("Versions for {name}", { name: n.name }),
		title: h("Choose whether this workspace keeps the versions of its extensions, and see the ones it keeps"),
		onClick: () => b("versions")
	}, h("Versions"), " ", v === "versions" ? "▴" : "▾")), v === "extensions" && /* @__PURE__ */ j.createElement("div", { style: { paddingLeft: 16 } }, /* @__PURE__ */ j.createElement(f, { layoutId: n.id })), v === "versions" && /* @__PURE__ */ j.createElement("div", { style: { paddingLeft: 16 } }, /* @__PURE__ */ j.createElement(p, { layoutId: n.id }))));
}
function K(e) {
	let { c: t, module: n, label: r, l: i } = e, { ListRow: a } = M.ui, o = M.i18n.useT(), [s, c] = j.useState(!1), l = t.currentModule() === n, u = t.showing(n)?.id === i.id, d = t.usedBy(n, i.id).map((e) => e.name), f = {
		module: r,
		name: i.name
	}, p = o("Switch to {module} to use it", { module: r }), m = [
		{
			label: o("Rename {module} layout {name}", f),
			icon: "✎",
			title: o("Rename"),
			onClick: () => c(!0)
		},
		{
			label: o("Move {module} layout {name} up", f),
			icon: "↑",
			title: o("Move up"),
			disabled: e.index === 0,
			onClick: () => t.moveModuleLayout(n, i.id, -1)
		},
		{
			label: o("Move {module} layout {name} down", f),
			icon: "↓",
			title: o("Move down"),
			disabled: e.index === e.count - 1,
			onClick: () => t.moveModuleLayout(n, i.id, 1)
		},
		{
			label: o("Update {module} layout {name}", f),
			icon: o("Update"),
			title: l ? o("Save the {module} panels as they are now into it, and every workspace using it", { module: r }) : p,
			disabled: !l,
			onClick: () => t.updateModuleLayout(n, i.id)
		},
		{
			label: o("Duplicate {module} layout {name}", f),
			icon: o("Duplicate"),
			title: o("Make a copy"),
			onClick: () => t.duplicateModuleLayout(n, i.id)
		}
	];
	return /* @__PURE__ */ j.createElement(a, {
		label: !s && u && t.modified(n) ? `${i.name} *` : i.name,
		detail: d.length > 0 ? o("in {workspaces}", { workspaces: d.join(", ") }) : void 0,
		current: u,
		"aria-disabled": !l || void 0,
		title: l ? o("Show it in {module}", { module: r }) : p,
		onClick: () => t.applyModuleLayout(n, i.id),
		onRename: (e) => t.renameModuleLayout(n, i.id, e),
		renaming: s,
		onRenamingChange: c,
		actions: m,
		removeLabel: o("Delete {module} layout {name}", f),
		onRemove: async () => {
			let e = d.length ? o("“{name}” will be deleted. {workspaces} keeps its arrangement.", {
				name: i.name,
				workspaces: d.join(", "),
				count: d.length
			}) : o("“{name}” will be deleted.", { name: i.name });
			await U(i.name, e) && t.deleteModuleLayout(n, i.id);
		}
	});
}
var q = (e, t) => e.length === 3 ? t("{a}, {b} and {c}", {
	a: e[0],
	b: e[1],
	c: e[2]
}) : e.length === 2 ? t("{a} and {b}", {
	a: e[0],
	b: e[1]
}) : e[0] ?? "", J = 3, Y = (e, t, n) => e.length === 0 ? "" : e.length <= J ? n(t.named, {
	count: e.length,
	names: e.join(", ")
}) : n(t.count, { count: e.length }), X = {
	named: "{count} can't be included, as they were installed before Safelight 3.2.10 or not from a release: {names}",
	count: "{count} can't be included, as they were installed before Safelight 3.2.10 or not from a release"
}, Z = {
	named: "{count} couldn't be downloaded: {names}",
	count: "{count} couldn't be downloaded"
};
function Q(e, t = R) {
	let n = [Y(e.noFile, X, t), Y(e.failed, Z, t)].filter(Boolean);
	return n.length ? t("Saved without some extension files. {reasons}.", { reasons: n.join("; ") }) : "";
}
var $ = 104857600;
async function te(e) {
	let t = M.i18n.t;
	try {
		let { text: n, skipped: r, bytes: i } = await e.exportTextWithFiles();
		if (i > $ && !await M.ui.confirmDialog({
			title: t("Save a large file?"),
			message: t("The extension files come to {size} MB.", { size: Math.round(i / 1048576) }),
			confirmLabel: t("Save")
		})) return;
		await M.files.saveText("safelight-layouts.json", n, "application/json");
		let a = Q(r, t);
		a && M.ui.notify({
			tone: "warning",
			message: a,
			action: {
				label: t("Details"),
				run: () => void M.ui.alertDialog({
					title: t("Extension files left out"),
					message: [r.noFile.length ? t("No fixed file to carry:\n{files}", { files: r.noFile.join("\n") }) : "", r.failed.length ? t("Couldn't be downloaded:\n{files}", { files: r.failed.join("\n") }) : ""].filter(Boolean).join("\n\n")
				})
			}
		});
	} catch (e) {
		M.ui.notify({
			tone: "error",
			message: z(e)
		});
	}
}
function ne({ controller: e }) {
	e.useRevision(), M.layouts.saved.use(), M.stores.useLayoutStore((e) => `${e.activeId}\n${e.editedFrom ?? ""}`);
	let t = M.stores.useLayoutStore((e) => e.activeId);
	M.stores.useUIStore((e) => e.activeModule);
	let n = P(), { Button: r, List: i, Row: a, Section: o, Stack: s, Text: c, TextInput: l } = M.ui, u = M.i18n.useT(), [d, f] = j.useState(""), p = d !== "";
	j.useLayoutEffect(() => p ? M.ui.onEscape(() => f("")) : void 0, [p]);
	let m = j.useRef(null), h = e.workspaces(), g = e.state(), _ = () => {
		d.trim() && (e.saveWorkspaceAs(d, Object.keys(n)), f(""));
	};
	return /* @__PURE__ */ j.createElement("div", { style: {
		height: "100%",
		overflowY: "auto",
		padding: 12
	} }, /* @__PURE__ */ j.createElement(s, { gap: 16 }, /* @__PURE__ */ j.createElement(o, { title: /* @__PURE__ */ j.createElement("span", { title: u("A workspace picks one layout for each module, and can turn extensions on and off when you pick it.") }, u("Workspaces")) }, /* @__PURE__ */ j.createElement(s, { gap: 8 }, h.map((r, i) => /* @__PURE__ */ j.createElement(G, {
		key: r.id,
		c: e,
		w: r,
		index: i,
		count: h.length,
		labels: n,
		picked: t
	})), h.length === 0 && /* @__PURE__ */ j.createElement(c, { tone: "muted" }, u("No workspaces yet.")), /* @__PURE__ */ j.createElement(a, {
		gap: 6,
		align: "center"
	}, /* @__PURE__ */ j.createElement("div", { style: { flex: 1 } }, /* @__PURE__ */ j.createElement(l, {
		value: d,
		placeholder: u("Workspace name"),
		"aria-label": u("New workspace name"),
		onChange: f,
		onKeyDown: (e) => {
			e.key === "Enter" && _();
		}
	})), /* @__PURE__ */ j.createElement(r, {
		size: "sm",
		disabled: !d.trim(),
		onClick: _
	}, u("Save current view as workspace"))))), /* @__PURE__ */ j.createElement(o, { title: u("Module layouts") }, /* @__PURE__ */ j.createElement(s, { gap: 12 }, Object.entries(n).map(([t, n]) => {
		let r = g.modules[t] ?? [];
		return /* @__PURE__ */ j.createElement(s, {
			key: t,
			gap: 4
		}, /* @__PURE__ */ j.createElement(c, { tone: "secondary" }, n), r.length > 0 ? /* @__PURE__ */ j.createElement(i, { ariaLabel: u("{module} layouts", { module: n }) }, r.map((i, a) => /* @__PURE__ */ j.createElement(K, {
			key: i.id,
			c: e,
			module: t,
			label: n,
			l: i,
			index: a,
			count: r.length
		}))) : /* @__PURE__ */ j.createElement(c, { tone: "muted" }, u("None saved.")));
	}))), /* @__PURE__ */ j.createElement(o, { title: u("Share") }, /* @__PURE__ */ j.createElement(a, { gap: 6 }, /* @__PURE__ */ j.createElement(r, {
		size: "sm",
		title: u("Save every workspace and module layout to a file, to move them to another computer or share them. Workspace shortcuts and the extensions they switch stay on this computer; the extension versions a workspace keeps go with it."),
		onClick: () => {
			M.files.saveText("safelight-layouts.json", e.exportText(), "application/json").catch((e) => {
				M.ui.notify({
					tone: "error",
					message: z(e)
				});
			});
		}
	}, u("Export…")), /* @__PURE__ */ j.createElement(r, {
		size: "sm",
		title: u("Save every workspace and module layout with the files of the extension versions locked workspaces keep, so they open on a computer that can't get those versions"),
		onClick: () => void te(e)
	}, u("Export with extensions…")), /* @__PURE__ */ j.createElement(r, {
		size: "sm",
		title: u("Add the workspaces and module layouts from a file"),
		onClick: () => m.current?.click()
	}, u("Import…")), /* @__PURE__ */ j.createElement("input", {
		ref: m,
		type: "file",
		accept: ".json,application/json",
		"aria-label": u("Layouts file to import"),
		style: { display: "none" },
		onChange: async (t) => {
			let n = t.target.files?.[0];
			if (t.target.value = "", n) try {
				let t = await n.text(), r = e.importText(t), i = await e.storeFiles(t);
				if (i.refused > 0 && M.ui.notify({
					tone: "warning",
					message: u("Safelight didn't keep {count} of the extension files in this file.", { count: i.refused })
				}), r.workspaces === 0 && r.moduleLayouts === 0 && i.stored === 0) {
					M.ui.notify({
						tone: "info",
						message: u("Everything in this file is already here.")
					});
					return;
				}
				let a = [
					[r.workspaces, "{count} workspaces"],
					[r.moduleLayouts, "{count} module layouts"],
					[i.stored, "{count} extension files"]
				].flatMap(([e, t]) => e > 0 ? [u(t, { count: e })] : []);
				M.ui.notify({
					tone: "success",
					message: u("Added {items}.", { items: q(a, u) })
				});
			} catch (e) {
				M.ui.notify({
					tone: "error",
					message: z(e)
				});
			}
		}
	})))));
}
//#endregion
//#region src/index.tsx
function re(e) {
	N(e);
	let t = E(e);
	e.registerLayoutMenu({
		id: k,
		replacesSavedLayouts: !0,
		component: ({ close: e }) => /* @__PURE__ */ j.createElement(L, {
			controller: t,
			close: e
		})
	}), e.registerWindow({
		id: A,
		title: "Layouts",
		maximizable: !0,
		component: () => /* @__PURE__ */ j.createElement(ne, { controller: t })
	}), t.syncShortcuts(), e.i18n.onChange(() => t.syncShortcuts());
}
//#endregion
export { re as activate };

//# sourceMappingURL=index.js.map