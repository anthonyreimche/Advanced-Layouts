//#region src/model.ts
var e = {
	modules: {},
	parts: {},
	order: [],
	unlinked: {}
}, t = (e) => typeof e == "object" && !!e && !Array.isArray(e), n = (e) => typeof e == "number" && Number.isFinite(e) ? Math.round(e) : null;
function r(e) {
	let t = Object.entries(e.floating ?? {}).map(([e, t]) => [
		e,
		n(t.x),
		n(t.y),
		n(t.width)
	]).sort((e, t) => e[0] < t[0] ? -1 : 1);
	return {
		rails: e.rails.map((e) => ({
			side: e.side,
			width: e.side === "bottom" ? null : n(e.width),
			height: e.side === "bottom" ? n(e.height) : null,
			panels: e.panels
		})),
		floating: t,
		collapsed: [...e.collapsed ?? []].sort()
	};
}
function i(e, t) {
	return JSON.stringify(r(e)) === JSON.stringify(r(t));
}
var a = /^(.*\S) (\d{1,3})$/;
function o(e) {
	let t = a.exec(e);
	return t ? {
		base: t[1],
		first: Number(t[2]) + 1
	} : {
		base: e,
		first: 2
	};
}
function s(e, t) {
	let n = new Set(t);
	if (!n.has(e)) return e;
	let { base: r, first: i } = o(e);
	for (let e = i;; e++) if (!n.has(`${r} ${e}`)) return `${r} ${e}`;
}
function c(e, t) {
	if (e === t) return !0;
	let { base: n, first: r } = o(t), i = e.startsWith(`${n} `) ? e.slice(n.length + 1) : "";
	return /^[1-9]\d*$/.test(i) && Number(i) >= r;
}
function l(e, t, n, r, i) {
	let a = e.modules[t] ?? [], o = {
		id: i,
		name: s(n, a.map((e) => e.name)),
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
function u(e, t, n = (e, t) => `${e}:${t}`) {
	let r = new Map(t.map((e) => [e.id, e])), a = [...e.order.filter((e) => r.has(e)), ...t.map((e) => e.id).filter((t) => !e.order.includes(t))], o = { ...e.modules }, c = {}, l = {};
	for (let t of a) {
		let a = r.get(t), u = {}, d = [];
		for (let [r, c] of Object.entries(a.modules)) {
			if (!c) continue;
			let l = o[r] ?? [], f = l.find((n) => n.id === e.parts[t]?.[r]);
			if (!f && e.unlinked?.[t]?.includes(r)) {
				d.push(r);
				continue;
			}
			let p = f ?? l.find((e) => i(e.def, c));
			if (p) {
				u[r] = p.id;
				continue;
			}
			let m = {
				id: n(t, r),
				name: s(a.name, l.map((e) => e.name)),
				def: c
			};
			o[r] = [...l, m], u[r] = m.id;
		}
		c[t] = u, d.length && (l[t] = d);
	}
	return { state: {
		modules: o,
		parts: c,
		order: a,
		unlinked: l
	} };
}
function d(e, t, n) {
	let r = t.modules[n], a = e.modules[n]?.find((r) => r.id === e.parts[t.id]?.[n]);
	return !!r && !!a && !i(r, a.def);
}
function f(e, t) {
	let n = {};
	for (let [r, i] of Object.entries(t)) {
		let t = e.modules[r]?.find((e) => e.id === i)?.def;
		t && (n[r] = t);
	}
	return n;
}
var p = "safelight-layouts";
function m(e, t) {
	let n = new Map(t.map((e) => [e.id, e]));
	return {
		format: p,
		version: 1,
		moduleLayouts: Object.fromEntries(Object.entries(e.modules).map(([e, t]) => [e, t.map(({ name: e, def: t }) => ({
			name: e,
			def: t
		}))])),
		workspaces: e.order.flatMap((t) => {
			let r = n.get(t);
			return r ? [{
				name: r.name,
				parts: Object.fromEntries(Object.entries(e.parts[t] ?? {}).flatMap(([t, n]) => {
					let r = e.modules[t]?.find((e) => e.id === n)?.name;
					return r ? [[t, r]] : [];
				})),
				modules: Object.fromEntries(Object.entries(r.modules).flatMap(([e, t]) => t ? [[e, t]] : []))
			}] : [];
		})
	};
}
var h = (e) => e === "left" || e === "right" || e === "bottom";
function g(e) {
	if (!t(e) || !Array.isArray(e.rails)) return null;
	let n = [];
	for (let r of e.rails) {
		if (!t(r) || !h(r.side) || !Array.isArray(r.panels)) return null;
		n.push({
			side: r.side,
			...typeof r.width == "number" ? { width: r.width } : {},
			...typeof r.height == "number" ? { height: r.height } : {},
			panels: r.panels.filter((e) => typeof e == "string")
		});
	}
	let r = { rails: n };
	if (t(e.floating)) {
		let n = {};
		for (let [r, i] of Object.entries(e.floating)) t(i) && [
			i.x,
			i.y,
			i.width
		].every((e) => typeof e == "number") && (n[r] = {
			x: i.x,
			y: i.y,
			width: i.width
		});
		Object.keys(n).length && (r.floating = n);
	}
	if (Array.isArray(e.collapsed)) {
		let t = e.collapsed.filter((e) => typeof e == "string");
		t.length && (r.collapsed = t);
	}
	return r;
}
function _(e, t) {
	let n = (e) => Object.keys(e).filter((t) => e[t]).sort(), r = n(e);
	return JSON.stringify(r) === JSON.stringify(n(t)) && r.every((n) => i(e[n], t[n]));
}
function v(e, n, r, a) {
	if (!t(e) || e.format !== p || e.version !== 1) throw Error("This isn't a Safelight layouts file.");
	let o = n, u = /* @__PURE__ */ new Map(), d = (e, t) => `${e}\n${t}`;
	for (let [r, s] of Object.entries(t(e.moduleLayouts) ? e.moduleLayouts : {})) if (Array.isArray(s)) for (let e of s) {
		let s = t(e) ? g(e.def) : null;
		if (!s || typeof e.name != "string" || !e.name.trim()) continue;
		let f = e.name.trim(), p = (o.modules[r]?.find((e) => e.name === f && i(e.def, s)) ?? n.modules[r]?.find((e) => c(e.name, f) && i(e.def, s)))?.id;
		if (!p) {
			let e = l(o, r, f, s, a());
			o = e.state, p = e.id;
		}
		u.has(d(r, f)) || u.set(d(r, f), p);
	}
	let m = [], h = [...r];
	for (let n of Array.isArray(e.workspaces) ? e.workspaces : []) {
		if (!t(n) || typeof n.name != "string" || !n.name.trim()) continue;
		let e = {};
		for (let [r, i] of Object.entries(t(n.parts) ? n.parts : {})) {
			let t = typeof i == "string" ? u.get(d(r, i)) : void 0;
			t && (e[r] = t);
		}
		let i = f(o, e);
		for (let [e, r] of Object.entries(t(n.modules) ? n.modules : {})) {
			let t = g(r);
			t && (i[e] = t);
		}
		let a = n.name.trim(), l = (e) => _(e.modules, i);
		if (h.some((e) => e.name === a && l(e)) || r.some((e) => c(e.name, a) && l(e))) continue;
		let p = s(a, h.map((e) => e.name));
		h.push({
			name: p,
			modules: i
		}), m.push({
			name: p,
			modules: i,
			parts: e,
			unlinked: Object.keys(i).filter((t) => !e[t])
		});
	}
	return {
		state: o,
		creates: m
	};
}
//#endregion
//#region src/controller.ts
var y = "layouts", b = "custom";
function x(t) {
	let n = t.stores.create()(() => ({ n: 0 })), r = () => n.setState((e) => ({ n: e.n + 1 })), a = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Set(), c = 0, f = () => `${Date.now().toString(36)}-${(++c).toString(36)}`, p = () => t.layouts.saved.list(), h = () => t.settings.get(y, e), g = () => u(h(), p()).state, _ = (e) => {
		t.settings.set(y, e), r();
	}, x = () => t.stores.useLayoutStore.getState(), C = () => t.stores.useUIStore.getState().activeModule, w = (e) => p().find((t) => t.id === e), T = (e, t, n) => e.modules[t]?.find((e) => e.id === n);
	function E(e, t) {
		let { activeId: n, editedFrom: r } = x();
		a.set(e, {
			id: t,
			activeId: n,
			editedFrom: r
		});
	}
	function D() {
		let { activeId: e, editedFrom: t } = x();
		return w(e) ? e : e === b && t && w(t) ? t : null;
	}
	function O(e) {
		let t = g(), n = a.get(e), { activeId: r, editedFrom: i } = x();
		if (n && n.activeId === r && n.editedFrom === i) {
			let r = T(t, e, n.id);
			if (r) return r;
		}
		let o = D(), s = o ? t.parts[o]?.[e] : void 0;
		return s && T(t, e, s) || null;
	}
	function k(e) {
		let n = O(e);
		if (!n) return !1;
		if (e === C()) return !t.layouts.shows(n.def);
		let r = t.layouts.capture(e);
		return !!r && !i(r, n.def);
	}
	function A(e) {
		if (D() !== e) return !1;
		if (x().editedFrom === e) return !0;
		let t = w(e), n = g();
		return !!t && Object.keys(t.modules).some((e) => d(n, t, e));
	}
	function j() {
		let e = new Map(p().map((e) => [e.id, e]));
		return g().order.flatMap((t) => e.get(t) ?? []);
	}
	function M(e, n, r) {
		let a = e, o = {}, s = {};
		for (let e of n) {
			let n = t.layouts.capture(e);
			if (!n) continue;
			o[e] = n;
			let c = O(e), u = (c && i(c.def, n) ? c : null) ?? a.modules[e]?.find((e) => i(e.def, n));
			if (u) s[e] = u.id;
			else {
				let t = l(a, e, r, n, f());
				a = t.state, s[e] = t.id;
			}
		}
		return {
			state: a,
			defs: o,
			parts: s
		};
	}
	function N() {
		let { activeId: e, editedFrom: n } = x();
		if (e !== b || !n) return;
		let r = w(n);
		r && Object.entries(r.modules).every(([e, n]) => {
			let r = t.layouts.capture(e);
			return !n || !r || i(r, n);
		}) && t.layouts.apply(n);
	}
	function P(e) {
		a.clear(), t.layouts.apply(e), r();
	}
	function F(e, n) {
		let r = s(e.trim() || "Workspace", p().map((e) => e.name)), i = M(g(), n, r), a = t.layouts.saved.save({
			name: r,
			modules: i.defs
		});
		return _({
			...i.state,
			parts: {
				...i.state.parts,
				[a]: i.parts
			},
			order: [...i.state.order.filter((e) => e !== a), a]
		}), P(a), Q(), a;
	}
	function I(e, n) {
		let r = w(e);
		if (!r) return;
		let i = M(g(), n, r.name);
		t.layouts.saved.save({
			id: e,
			name: r.name,
			modules: {
				...r.modules,
				...i.defs
			}
		}), _({
			...i.state,
			parts: {
				...i.state.parts,
				[e]: {
					...i.state.parts[e],
					...i.parts
				}
			}
		}), x().editedFrom === e && P(e);
	}
	function L(e, n, r) {
		let i = w(e), a = g();
		if (!i) return;
		let o = { ...i.modules }, s = { ...a.parts[e] }, c = r === null ? void 0 : T(a, n, r);
		c ? (o[n] = c.def, s[n] = c.id) : (delete o[n], delete s[n]), t.layouts.saved.save({
			id: e,
			name: i.name,
			modules: o
		}), _({
			...a,
			parts: {
				...a.parts,
				[e]: s
			}
		});
	}
	function R(e, n) {
		let i = w(e);
		if (!i || !n.trim()) return;
		let a = p().filter((t) => t.id !== e).map((e) => e.name);
		t.layouts.saved.save({
			id: e,
			name: s(n.trim(), a),
			modules: i.modules
		}), Q(), r();
	}
	function z(e) {
		let n = w(e);
		if (!n) return e;
		let r = g(), i = t.layouts.saved.save({
			name: s(n.name, p().map((e) => e.name)),
			modules: n.modules
		}), a = r.order.filter((e) => e !== i);
		a.splice(a.indexOf(e) + 1, 0, i);
		let o = r.unlinked?.[e];
		return _({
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
		let n = g();
		t.layouts.saved.remove(e);
		let r = { ...n.parts };
		delete r[e], _({
			...n,
			parts: r,
			order: n.order.filter((t) => t !== e)
		}), Q();
	}
	function V(e, t) {
		let n = g();
		_({
			...n,
			order: S(n.order, e, t)
		});
	}
	function H(e, n) {
		let i = t.layouts.capture(e);
		if (!i) throw Error(`There is no "${e}" module.`);
		let a = l(g(), e, n.trim() || "Layout", i, f());
		return _(a.state), E(e, a.id), r(), a.id;
	}
	function U(e, n) {
		let i = g(), a = T(i, e, n);
		if (!a || e !== C()) return;
		t.layouts.show(a.def);
		let { activeId: o } = x();
		w(o) && _({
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
		let i = t.layouts.capture(e), o = g();
		if (!i || !T(o, e, n)) return;
		let s = {
			...o,
			modules: {
				...o.modules,
				[e]: o.modules[e].map((e) => e.id === n ? {
					...e,
					def: i
				} : e)
			}
		};
		for (let r of j()) s.parts[r.id]?.[e] === n && t.layouts.saved.save({
			id: r.id,
			name: r.name,
			modules: {
				...r.modules,
				[e]: i
			}
		});
		_(s);
		let c = a.get(e);
		N(), c?.id === n && E(e, n), r();
	}
	function G(e) {
		let n = O(e);
		if (!n || e !== C()) return;
		let i = a.get(e), o = D(), { activeId: s, editedFrom: c } = x();
		o && s === b && c === o && t.layouts.apply(o), t.layouts.shows(n.def) || t.layouts.show(n.def), i?.id === n.id && E(e, n.id), r();
	}
	function K(e, t, n) {
		let r = g();
		if (!n.trim() || !T(r, e, t)) return;
		let i = r.modules[e].filter((e) => e.id !== t).map((e) => e.name), a = s(n.trim(), i);
		_({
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
		let n = g(), r = T(n, e, t);
		if (!r) return t;
		let i = l(n, e, r.name, r.def, f()), a = i.state.modules[e].filter((e) => e.id !== i.id);
		return a.splice(a.findIndex((e) => e.id === t) + 1, 0, i.state.modules[e].at(-1)), _({
			...i.state,
			modules: {
				...i.state.modules,
				[e]: a
			}
		}), i.id;
	}
	function J(e, t) {
		let n = g(), r = { ...n.parts }, i = { ...n.unlinked };
		for (let [a, o] of Object.entries(n.parts)) {
			if (o[e] !== t) continue;
			let n = { ...o };
			delete n[e], r[a] = n, i[a] = [...(i[a] ?? []).filter((t) => t !== e), e];
		}
		_({
			...n,
			modules: {
				...n.modules,
				[e]: (n.modules[e] ?? []).filter((e) => e.id !== t)
			},
			parts: r,
			unlinked: i
		}), a.get(e)?.id === t && a.delete(e);
	}
	function Y(e, t, n) {
		let r = g(), i = r.modules[e] ?? [], a = S(i.map((e) => e.id), t, n);
		_({
			...r,
			modules: {
				...r.modules,
				[e]: a.map((e) => i.find((t) => t.id === e))
			}
		});
	}
	function X(e, t) {
		let n = g();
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
			}), o.add(r);
		}
		for (let n of o) e.has(n) || (t.unregisterKeybinding(n), o.delete(n));
	}
	function ee() {
		return JSON.stringify(m(g(), j()), null, 2);
	}
	function te(e) {
		let n;
		try {
			n = JSON.parse(e);
		} catch {
			throw Error("This isn't a Safelight layouts file.");
		}
		let r = g(), i = v(n, r, p(), f), a = i.state;
		for (let e of i.creates) {
			let n = t.layouts.saved.save({
				name: e.name,
				modules: e.modules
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
		_(a), Q();
		let o = (e) => Object.values(e.modules).reduce((e, t) => e + t.length, 0);
		return {
			workspaces: i.creates.length,
			moduleLayouts: o(a) - o(r)
		};
	}
	let $ = g();
	return JSON.stringify($) !== JSON.stringify(h()) && t.settings.set(y, $), t.settings.onChange((e) => {
		e === y && r();
	}), t.layouts.saved.onChange(() => {
		Q(), r();
	}), {
		useRevision: () => n((e) => e.n),
		state: g,
		workspaces: j,
		activeWorkspace: D,
		workspaceEdited: A,
		showing: O,
		modified: k,
		currentModule: C,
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
		exportText: ee,
		importText: te
	};
}
function S(e, t, n) {
	let r = e.indexOf(t);
	if (r < 0) return [...e];
	let i = Math.max(0, Math.min(e.length - 1, r + n)), a = e.filter((e) => e !== t);
	return a.splice(i, 0, t), a;
}
//#endregion
//#region src/ids.ts
var C = "advanced-layouts", w = `${C}.menu`, T = `${C}.manager`, E, D;
function O(e) {
	D = e, E = e.react;
}
//#endregion
//#region src/modules.ts
function k() {
	let e = D.registry.use((e) => e.modules);
	return E.useMemo(() => Object.fromEntries(Object.values(e).sort((e, t) => j(e) - j(t)).map((e) => [e.id, e.label])), [e]);
}
var A = ["library", "develop"];
function j(e) {
	let t = A.indexOf(e.id);
	return t >= 0 ? t - A.length : e.order ?? 100;
}
//#endregion
//#region src/LayoutMenu.tsx
function M({ controller: e, close: t }) {
	e.useRevision(), D.layouts.saved.use(), D.stores.useLayoutStore((e) => `${e.activeId}\n${e.editedFrom ?? ""}`);
	let n = D.stores.useUIStore((e) => e.activeModule), r = k(), [i, a] = E.useState(null), { MenuItem: o, MenuLabel: s, MenuNameField: c, MenuSeparator: l } = D.components, u = Object.keys(r), d = r[n] ?? n, f = D.stores.useLayoutStore((e) => e.activeId), p = e.showing(n), m = e.modified(n), h = e.state().modules[n] ?? [], g = (e) => () => {
		e(), t();
	};
	return /* @__PURE__ */ E.createElement("div", null, /* @__PURE__ */ E.createElement(s, { id: `${w}.workspaces` }, "Workspaces"), /* @__PURE__ */ E.createElement("div", {
		role: "group",
		"aria-labelledby": `${w}.workspaces`
	}, e.workspaces().map((t) => /* @__PURE__ */ E.createElement(o, {
		key: t.id,
		checked: f === t.id,
		hint: D.keybindings.getBinding(e.shortcutId(t.id)) || void 0,
		title: e.workspaceEdited(t.id) ? f === t.id ? "Changed since it was picked" : "Changed since it was picked, so Custom is picked until you update or revert the change" : void 0,
		onClick: g(() => e.applyWorkspace(t.id))
	}, t.name, e.workspaceEdited(t.id) ? " *" : ""))), i === "workspace" ? /* @__PURE__ */ E.createElement(c, {
		placeholder: "Workspace name",
		onSubmit: (n) => {
			e.saveWorkspaceAs(n, u), t();
		},
		onCancel: () => a(null)
	}) : /* @__PURE__ */ E.createElement(o, {
		title: "Save every module's arrangement as a new workspace. A module that isn't showing one of its layouts gets a new one named after the workspace.",
		onClick: () => a("workspace")
	}, "Save workspace as…"), /* @__PURE__ */ E.createElement(l, null), /* @__PURE__ */ E.createElement(s, { id: `${w}.module` }, d, " layouts"), /* @__PURE__ */ E.createElement("div", {
		role: "group",
		"aria-labelledby": `${w}.module`
	}, h.map((t) => /* @__PURE__ */ E.createElement(o, {
		key: t.id,
		checked: p?.id === t.id,
		onClick: g(() => e.applyModuleLayout(n, t.id))
	}, t.name, p?.id === t.id && m ? " *" : ""))), p && m && /* @__PURE__ */ E.createElement(E.Fragment, null, /* @__PURE__ */ E.createElement(o, {
		title: `Save the ${d} panels as they are now into “${p.name}”, and every workspace using it`,
		onClick: g(() => e.updateModuleLayout(n, p.id))
	}, "Update “", p.name, "”"), /* @__PURE__ */ E.createElement(o, {
		title: `Put the ${d} panels back as “${p.name}” has them`,
		onClick: g(() => e.revertModule(n))
	}, "Revert to “", p.name, "”")), i === "module" ? /* @__PURE__ */ E.createElement(c, {
		placeholder: `${d} layout name`,
		onSubmit: (r) => {
			e.saveModuleLayoutAs(n, r), t();
		},
		onCancel: () => a(null)
	}) : /* @__PURE__ */ E.createElement(o, {
		title: `Save the ${d} panels as they are now as a new ${d} layout`,
		onClick: () => a("module")
	}, "Save layout as…"), /* @__PURE__ */ E.createElement(l, null), /* @__PURE__ */ E.createElement(o, {
		title: "Rename, reorder, export and import layouts and workspaces",
		onClick: g(() => D.windows.open(T))
	}, "Manage layouts…"));
}
//#endregion
//#region src/Manager.tsx
function N(e) {
	let { Button: t, Text: n, TextInput: r } = D.ui, [i, a] = E.useState(null), o = E.useRef(!1), s = E.useRef(!1), c = E.useRef(null), l = i !== null;
	E.useLayoutEffect(() => l ? D.ui.onEscape(() => u(!1, !0)) : void 0, [l]), E.useLayoutEffect(() => {
		!l && s.current && (s.current = !1, c.current?.querySelector("button")?.focus());
	}, [l]);
	function u(t, n) {
		if (o.current) return;
		o.current = !0;
		let r = i?.trim();
		t && r && r !== e.name && e.onRename(r), s.current = n, a(null);
	}
	return l ? /* @__PURE__ */ E.createElement("div", { style: {
		flex: 1,
		minWidth: 0
	} }, /* @__PURE__ */ E.createElement(r, {
		autoFocus: !0,
		value: i,
		"aria-label": `New name for ${e.label}`,
		onChange: a,
		onBlur: () => u(!0, !1),
		onKeyDown: (e) => {
			e.key === "Enter" && (e.preventDefault(), u(!0, !0));
		}
	})) : /* @__PURE__ */ E.createElement(E.Fragment, null, /* @__PURE__ */ E.createElement("div", { style: {
		flex: 1,
		minWidth: 0
	} }, /* @__PURE__ */ E.createElement(n, { truncate: !0 }, e.name, e.suffix)), /* @__PURE__ */ E.createElement("span", {
		ref: c,
		style: { display: "contents" }
	}, /* @__PURE__ */ E.createElement(t, {
		size: "sm",
		variant: "ghost",
		title: "Rename",
		"aria-label": `Rename ${e.label}`,
		onClick: () => {
			o.current = !1, a(e.name);
		}
	}, "✎")));
}
function P({ children: e }) {
	let { Text: t } = D.ui;
	return /* @__PURE__ */ E.createElement("div", { style: {
		width: 72,
		flexShrink: 0
	} }, /* @__PURE__ */ E.createElement(t, { tone: "muted" }, e));
}
function F(e) {
	let { Button: t } = D.ui;
	return /* @__PURE__ */ E.createElement(E.Fragment, null, /* @__PURE__ */ E.createElement(t, {
		size: "sm",
		variant: "ghost",
		title: "Move up",
		"aria-label": `Move ${e.label} up`,
		disabled: e.first,
		onClick: () => e.onMove(-1)
	}, "↑"), /* @__PURE__ */ E.createElement(t, {
		size: "sm",
		variant: "ghost",
		title: "Move down",
		"aria-label": `Move ${e.label} down`,
		disabled: e.last,
		onClick: () => e.onMove(1)
	}, "↓"));
}
async function I(e, t = "") {
	return D.ui.confirmDialog({
		title: `Delete ${e}?`,
		message: `${e} will be deleted.${t}`,
		confirmLabel: "Delete",
		variant: "danger"
	});
}
var L = ":own";
function R(e) {
	let { c: t, w: n, labels: r } = e, { Button: i, Select: a, Row: o, Stack: s, Card: c, Text: l, tokens: u } = D.ui, { ShortcutField: f, LayoutExtensionsEditor: p } = D.components, m = t.state(), h = e.picked === n.id, [g, _] = E.useState(!1);
	return /* @__PURE__ */ E.createElement(c, null, /* @__PURE__ */ E.createElement(s, { gap: 6 }, /* @__PURE__ */ E.createElement("div", {
		"aria-current": h ? "true" : void 0,
		style: {
			borderRadius: 4,
			padding: "2px 4px",
			background: h ? u.rowSelected : void 0,
			boxShadow: h ? `inset 2px 0 0 ${u.accent}` : void 0
		}
	}, /* @__PURE__ */ E.createElement(o, {
		gap: 4,
		align: "center"
	}, /* @__PURE__ */ E.createElement(N, {
		name: n.name,
		suffix: t.workspaceEdited(n.id) ? " *" : "",
		label: `workspace ${n.name}`,
		onRename: (e) => t.renameWorkspace(n.id, e)
	}), /* @__PURE__ */ E.createElement(F, {
		label: `workspace ${n.name}`,
		first: e.index === 0,
		last: e.index === e.count - 1,
		onMove: (e) => t.moveWorkspace(n.id, e)
	}), /* @__PURE__ */ E.createElement(i, {
		size: "sm",
		variant: "ghost",
		"aria-label": `Apply workspace ${n.name}`,
		title: "Switch to this workspace",
		onClick: () => t.applyWorkspace(n.id)
	}, "Apply"), /* @__PURE__ */ E.createElement(i, {
		size: "sm",
		variant: "ghost",
		"aria-label": `Update workspace ${n.name}`,
		title: "Save every module's arrangement as it is now into this workspace",
		onClick: () => t.updateWorkspace(n.id, Object.keys(r))
	}, "Update"), /* @__PURE__ */ E.createElement(i, {
		size: "sm",
		variant: "ghost",
		"aria-label": `Duplicate workspace ${n.name}`,
		title: "Make a copy of this workspace",
		onClick: () => t.duplicateWorkspace(n.id)
	}, "Duplicate"), /* @__PURE__ */ E.createElement(i, {
		size: "sm",
		variant: "ghost",
		title: "Delete this workspace",
		"aria-label": `Delete workspace ${n.name}`,
		onClick: async () => {
			await I(`“${n.name}”`, " Its module layouts are kept.") && t.deleteWorkspace(n.id);
		}
	}, "×"))), Object.entries(r).map(([e, r]) => {
		let i = !!n.modules[e] && !m.parts[n.id]?.[e], s = [
			{
				value: "",
				label: "Default"
			},
			...i ? [{
				value: L,
				label: "Own arrangement"
			}] : [],
			...(m.modules[e] ?? []).map((e) => ({
				value: e.id,
				label: e.name
			}))
		];
		return /* @__PURE__ */ E.createElement(o, {
			key: e,
			gap: 8,
			align: "center",
			style: { paddingLeft: 16 }
		}, /* @__PURE__ */ E.createElement(P, null, r), /* @__PURE__ */ E.createElement("div", { style: {
			flex: 1,
			minWidth: 0
		} }, /* @__PURE__ */ E.createElement(a, {
			ariaLabel: `${r} layout of ${n.name}`,
			value: i ? L : m.parts[n.id]?.[e] ?? "",
			options: s,
			onChange: (r) => {
				r !== L && t.setPart(n.id, e, r || null);
			}
		})), d(m, n, e) && /* @__PURE__ */ E.createElement(l, {
			tone: "muted",
			title: "Changed since it was taken from its module layout"
		}, "changed"));
	}), /* @__PURE__ */ E.createElement(o, {
		gap: 8,
		align: "center",
		style: { paddingLeft: 16 }
	}, /* @__PURE__ */ E.createElement(P, null, "Shortcut"), /* @__PURE__ */ E.createElement("div", { style: { flex: 1 } }, /* @__PURE__ */ E.createElement(f, { actionId: t.shortcutId(n.id) })), /* @__PURE__ */ E.createElement(i, {
		size: "sm",
		variant: "ghost",
		"aria-expanded": g,
		"aria-label": `Extensions for ${n.name}`,
		title: "Choose which extensions picking this workspace turns on and off",
		onClick: () => _((e) => !e)
	}, "Extensions ", g ? "▴" : "▾")), g && /* @__PURE__ */ E.createElement("div", { style: { paddingLeft: 16 } }, /* @__PURE__ */ E.createElement(p, { layoutId: n.id }))));
}
function z(e) {
	let { c: t, module: n, label: r, l: i } = e, { ListRow: a } = D.ui, [o, s] = E.useState(!1), c = t.currentModule() === n, l = t.showing(n)?.id === i.id, u = t.usedBy(n, i.id).map((e) => e.name), d = `${r} layout ${i.name}`, f = `Switch to ${r} to use it`, p = [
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
	return /* @__PURE__ */ E.createElement(a, {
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
			await I(`“${i.name}”`, e) && t.deleteModuleLayout(n, i.id);
		}
	});
}
function B({ controller: e }) {
	e.useRevision(), D.layouts.saved.use(), D.stores.useLayoutStore((e) => `${e.activeId}\n${e.editedFrom ?? ""}`);
	let t = D.stores.useLayoutStore((e) => e.activeId);
	D.stores.useUIStore((e) => e.activeModule);
	let n = k(), { Button: r, List: i, Row: a, Section: o, Stack: s, Text: c, TextInput: l } = D.ui, [u, d] = E.useState(""), f = u !== "";
	E.useLayoutEffect(() => f ? D.ui.onEscape(() => d("")) : void 0, [f]);
	let p = E.useRef(null), m = e.workspaces(), h = e.state(), g = () => {
		u.trim() && (e.saveWorkspaceAs(u, Object.keys(n)), d(""));
	};
	return /* @__PURE__ */ E.createElement("div", { style: {
		height: "100%",
		overflowY: "auto",
		padding: 12
	} }, /* @__PURE__ */ E.createElement(s, { gap: 16 }, /* @__PURE__ */ E.createElement(o, { title: /* @__PURE__ */ E.createElement("span", { title: "A workspace picks one layout for each module, and can turn extensions on and off when you pick it." }, "Workspaces") }, /* @__PURE__ */ E.createElement(s, { gap: 8 }, m.map((r, i) => /* @__PURE__ */ E.createElement(R, {
		key: r.id,
		c: e,
		w: r,
		index: i,
		count: m.length,
		labels: n,
		picked: t
	})), m.length === 0 && /* @__PURE__ */ E.createElement(c, { tone: "muted" }, "No workspaces yet."), /* @__PURE__ */ E.createElement(a, {
		gap: 6,
		align: "center"
	}, /* @__PURE__ */ E.createElement("div", { style: { flex: 1 } }, /* @__PURE__ */ E.createElement(l, {
		value: u,
		placeholder: "Workspace name",
		"aria-label": "New workspace name",
		onChange: d,
		onKeyDown: (e) => {
			e.key === "Enter" && g();
		}
	})), /* @__PURE__ */ E.createElement(r, {
		size: "sm",
		disabled: !u.trim(),
		onClick: g
	}, "Save current view as workspace")))), /* @__PURE__ */ E.createElement(o, { title: "Module layouts" }, /* @__PURE__ */ E.createElement(s, { gap: 12 }, Object.entries(n).map(([t, n]) => {
		let r = h.modules[t] ?? [];
		return /* @__PURE__ */ E.createElement(s, {
			key: t,
			gap: 4
		}, /* @__PURE__ */ E.createElement(c, { tone: "secondary" }, n), r.length > 0 ? /* @__PURE__ */ E.createElement(i, { ariaLabel: `${n} layouts` }, r.map((i, a) => /* @__PURE__ */ E.createElement(z, {
			key: i.id,
			c: e,
			module: t,
			label: n,
			l: i,
			index: a,
			count: r.length
		}))) : /* @__PURE__ */ E.createElement(c, { tone: "muted" }, "None saved."));
	}))), /* @__PURE__ */ E.createElement(o, { title: "Share" }, /* @__PURE__ */ E.createElement(a, { gap: 6 }, /* @__PURE__ */ E.createElement(r, {
		size: "sm",
		title: "Save every workspace and module layout to a file, to move them to another computer or share them. Workspace shortcuts and the extensions they switch stay on this computer.",
		onClick: () => {
			D.files.saveText("safelight-layouts.json", e.exportText(), "application/json").catch((e) => {
				D.ui.notify({
					tone: "error",
					message: e instanceof Error ? e.message : String(e)
				});
			});
		}
	}, "Export…"), /* @__PURE__ */ E.createElement(r, {
		size: "sm",
		title: "Add the workspaces and module layouts from a file",
		onClick: () => p.current?.click()
	}, "Import…"), /* @__PURE__ */ E.createElement("input", {
		ref: p,
		type: "file",
		accept: ".json,application/json",
		"aria-label": "Layouts file to import",
		style: { display: "none" },
		onChange: async (t) => {
			let n = t.target.files?.[0];
			if (t.target.value = "", n) try {
				let t = e.importText(await n.text());
				if (t.workspaces === 0 && t.moduleLayouts === 0) {
					D.ui.notify({
						tone: "info",
						message: "Everything in this file is already here."
					});
					return;
				}
				let r = [[t.workspaces, "workspace"], [t.moduleLayouts, "module layout"]].flatMap(([e, t]) => e > 0 ? [`${e} ${t}${e === 1 ? "" : "s"}`] : []);
				D.ui.notify({
					tone: "success",
					message: `Added ${r.join(" and ")}.`
				});
			} catch (e) {
				D.ui.notify({
					tone: "error",
					message: e instanceof Error ? e.message : String(e)
				});
			}
		}
	})))));
}
//#endregion
//#region src/index.tsx
function V(e) {
	O(e);
	let t = x(e);
	e.registerLayoutMenu({
		id: w,
		replacesSavedLayouts: !0,
		component: ({ close: e }) => /* @__PURE__ */ E.createElement(M, {
			controller: t,
			close: e
		})
	}), e.registerWindow({
		id: T,
		title: "Layouts",
		maximizable: !0,
		component: () => /* @__PURE__ */ E.createElement(B, { controller: t })
	}), t.syncShortcuts();
}
//#endregion
export { V as activate };

//# sourceMappingURL=index.js.map