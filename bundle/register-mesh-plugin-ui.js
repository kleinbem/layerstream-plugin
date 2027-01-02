// node_modules/svelte/src/internal/shared/utils.js
var re = Array.isArray, _e = Array.prototype.indexOf, hd = Array.prototype.includes, ay = Array.from, i = Object.defineProperty, a = Object.getOwnPropertyDescriptor, o = Object.getOwnPropertyDescriptors, s = Object.prototype, c = Array.prototype, l = Object.getPrototypeOf, u = Object.isExtensible, d = Object.prototype.hasOwnProperty, f = () => {}, p = 2048, m = 4096, h = 8192, g = 16384, _ = 32768, v = 1 << 25, y = 65536, b = 1 << 19, x = 1 << 28, S = 1 << 21, C = 1 << 22, w = 1 << 23, T = 1 << 26, E = Symbol("$state"), D = Symbol("component"), O = Symbol("attributes"), ee = Symbol("class"), k = Symbol("style"), te = Symbol("text"), ne = Symbol("form reset"), e = !!globalThis.document?.contentType && /* @__PURE__ */ globalThis.document.contentType.includes("xml"), 
// node_modules/svelte/src/constants.js
ie = {}, A = Symbol("uninitialized");
function ae(e) {
	console.warn("https://svelte.dev/e/hydration_mismatch");
}
// node_modules/svelte/src/internal/client/dom/hydration.js
var j = !1;
function oe(e) {
	j = e;
}
var se = !1;
function ce(e) {
	se = e;
}
var M;
function le(e) {
	if (e === null) throw ae(), ie;
	return M = e;
}
function ue() {
	return le(/* @__PURE__ */ ra(M));
}
function N(e) {
	if (j) {
		if (/* @__PURE__ */ ra(M) !== null) throw ae(), ie;
		M = e;
	}
}
function de(e = 1) {
	if (j) {
		for (var t = e, n = M; t--;) n = /* @__PURE__ */ ra(n);
		M = n;
	}
}
function fe(e = !0) {
	for (var t = 0, n = M;;) {
		if (da(n) === 8) {
			var r = eo(n) ?? "";
			if (r === "]") {
				if (t === 0) return n;
				--t;
			} else (r === "[" || r === "[!" || r.startsWith("[?") || r[0] === "[" && !isNaN(Number(r.slice(1)))) && (t += 1);
		}
		var i = /* @__PURE__ */ ra(n);
		e && _a(n), n = i;
	}
}
function pe(e) {
	if (!e || da(e) !== 8) throw ae(), ie;
	return eo(e) ?? "";
}
// node_modules/svelte/src/internal/client/reactivity/equality.js
function me(e) {
	return e === this.v;
}
function he(e) {
	return !function(e, t) {
		return e == e ? e !== t || typeof e == "object" && !!e || typeof e == "function" : t == t;
	}(e, this.v);
}
function ge(e) {
	throw Error("https://svelte.dev/e/effect_update_depth_exceeded");
}
function t(e) {
	throw Error("https://svelte.dev/e/invalid_bundler_config");
}
// node_modules/svelte/src/internal/client/dom/task.js
var et = [];
function tt() {
	var e = et;
	et = [], function(e) {
		for (var t = 0; t < e.length; t++) e[t]();
	}(e);
}
function nt(e) {
	if (et.length === 0 && !hn) {
		var t = et;
		queueMicrotask(() => {
			t === et && tt();
		});
	}
	et.push(e);
}
function rt() {
	for (; et.length > 0;) tt();
}
// node_modules/svelte/src/internal/client/reactivity/status.js
var it = ~(p | m);
function P(e, t) {
	e.f = e.f & it | t;
}
function at(e) {
	e.f & 512 || e.edges === null ? P(e, 0) : P(e, m);
}
// node_modules/svelte/src/internal/client/context.js
var ot = null;
function st(e) {
	ot = e;
}
function ct(e, t = !1, n) {
	ot = {
		p: ot,
		i: !1,
		c: null,
		e: null,
		s: e,
		x: null,
		r: K,
		l: null
	};
}
function lt(e) {
	var t = ot, n = t.e;
	if (n !== null) {
		t.e = null;
		for (var r of n) fo(r);
	}
	return e !== void 0 && (t.x = e), t.i = !0, ot = t.p, ut(e);
}
function ut(e = {}) {
	return i(e, D, { value: !0 }), e;
}
function dt() {
	return !0;
}
// node_modules/svelte/src/internal/client/custom-renderer/state.js
var ft = null;
function pt(e) {
	for (; e.merged !== null;) e = e.merged;
	return e;
}
/*#__NO_SIDE_EFFECTS__*/
function mt(e) {
	var t = 2 | p;
	return K !== null && (K.f |= b), {
		ctx: ot,
		deps: null,
		dv: null,
		edges: null,
		effects: null,
		equals: me,
		f: t,
		fn: e,
		reactions: null,
		mv: 0,
		rv: 0,
		v: A,
		wv: 0,
		parent: K,
		ac: null
	};
}
/*#__NO_SIDE_EFFECTS__*/
function ht(e) {
	let t = /* @__PURE__ */ mt(e);
	return pc(t), t;
}
/*#__NO_SIDE_EFFECTS__*/
function gt(e) {
	let t = /* @__PURE__ */ mt(e);
	return t.equals = he, t;
}
function _t(e) {
	var t = e.effects;
	if (t !== null) {
		e.effects = null;
		for (var n = 0; n < t.length; n += 1) is(t[n]);
	}
}
function en(e) {
	var t = K, n = e.parent;
	if (!ic && n !== null && e.v !== A && n.f & 24576) return console.warn("https://svelte.dev/e/derived_inert"), at(e), e.v;
	dc(n);
	try {
		return _t(e), iu(e);
	} finally {
		dc(t);
	}
}
function tn(e) {
	if (tu(e)) {
		var t = pn?.records, n = t?.get(e), r = n === void 0 ? null : _l(e);
		if (n !== void 0 && ml(n.deps, n.dv, r)) {
			if (eu(r)) return;
			t.delete(e), lu(e, n);
		} else en(e);
	}
}
function nn(e) {
	return e;
}
function rn(e) {
	if (e.effects !== null) for (let t of e.effects) t.teardown && t.fn !== null && hu(t);
}
// node_modules/svelte/src/internal/client/reactivity/batch.js
var an = null, on = null, F = null, sn = null, I = null;
function cn(e) {
	I = e;
}
function ln(e) {
	var t = I = {
		reverted_values: new Map(I?.reverted_values),
		derived_cache: null,
		parent: I
	};
	for (let [n, r] of e ?? []) t.reverted_values.set(n, r);
	return t;
}
function un(e, t) {
	for (var n = I; n !== null; n = n.parent) {
		var r = n.reverted_values;
		if (t !== void 0) {
			var i = r.get(e);
			if (i === void 0 || i.v === dn(e)) continue;
			r.set(t, {
				v: t.v,
				wv: fl(),
				e: !1,
				assigned: !1
			});
		}
		r.delete(e), n.derived_cache?.clear();
	}
}
var L = null;
function dn(e) {
	return (L?.get(e) ?? e).v;
}
var fn = null, pn = null, mn = null, hn = !1, gn = null, _n = null, er = 0, tr = 0;
function nr() {
	return ++tr;
}
var rr = 1, ir = null, ar = 0, or = [], sr = [], cr = class e {
	id = rr++;
	started = !1;
	linked = !0;
	prev = null;
	next = null;
	async_deriveds = null;
	current = /* @__PURE__ */ new Map();
	previous = /* @__PURE__ */ new Map();
	records = null;
	folded = [];
	#e = null;
	#t = null;
	#n = null;
	#r = [];
	#i = null;
	#a = null;
	#o = [];
	#s = null;
	#c = null;
	is_fork = !1;
	merged = null;
	merge_requests = null;
	constructor() {
		on === null ? an = on = this : (on.next = this, this.prev = on), on = this;
	}
	#l() {
		return !1;
	}
	#u(e) {
		if (this.#s?.has(e)) return !0;
		if (this.#c?.has(e)) return !1;
		if (e.f & 268435456) return !0;
		for (var t = this.folded.length - 1; t >= 0; t--) {
			var n = this.folded[t];
			if (n.#s?.has(e)) return !0;
			if (n.#c?.has(e)) return !1;
		}
		return !1;
	}
	is_skipped(e) {
		for (var t = e; t !== null; t = t.parent) if (this.#u(t)) return !0;
		return !1;
	}
	is_blocked_by(e, t = null) {
		return !1;
	}
	is_boundary_ready(e) {
		return !0;
	}
	skip_effect(e) {
		(this.#s ??= /* @__PURE__ */ new Set()).add(e), this.#c?.delete(e);
	}
	unskip_effect(e) {
		(this.#s?.delete(e) || !this.#c?.has(e) && e.f & 268435456) && this.revalidate_branch(e), (this.#c ??= /* @__PURE__ */ new Set()).add(e);
	}
	get has_skipped_branches() {
		return this.#s !== null && this.#s.size > 0;
	}
	unskip_new_effect(e) {
		(this.#c ??= /* @__PURE__ */ new Set()).add(e);
	}
	revalidate_branch(e) {
		for (var t = e.first; t !== null; t = t.next) {
			var n = t.f;
			!(n & 24576) && !this.#u(t) && (!(n & 131168) && t.fn !== null && this.schedule(t, m), this.revalidate_branch(t));
		}
	}
	#d(e) {
		var t = [];
		for (let i of this.#o) if (!(i.f & 24576 || !(i.f & 6144))) {
			for (var n = i, r = !1; n.parent !== null;) if ((n = n.parent).f & 96) {
				if (n.wv === e) {
					r = !0;
					break;
				}
				n.wv = e;
			}
			r || t.push(n);
		}
		return this.#o = [], t;
	}
	#f() {
		for (var e = this; e !== null;) e = e.#p();
	}
	#p() {
		if (F = sn = this, this.#n !== null && this.#r.length > 0) {
			for (let e of this.#r) {
				var t = this.#n.get(e) ?? 0;
				t <= 1 ? this.#n.delete(e) : this.#n.set(e, t - 1);
			}
			this.#r.length = 0;
		}
		if (I?.derived_cache?.clear(), this.started = !0, ir = this.id, this.#a !== null) {
			for (let [e, t] of this.#a) this.#x(e, t);
			this.#a.clear();
		}
		this.activate();
		var n = gn = [], r = [], i = _n = [];
		for (ar + 1; this.#o.length > 0;) {
			er++ > 1e3 && (this.#C(), dr());
			var a = ++ar, o = this.#d(a);
			or.push(o), sr.push(a);
			try {
				for (let e = 0; e < o.length; e++) {
					var s = o[e];
					s.f & 16384 || this.#m(s, n, r, a);
				}
			} catch (e) {
				let t = this.#l();
				if (t) this.#y(r), this.#y(n), this.#y(this.#o), this.#y(i);
				else {
					for (let e of this.#o) P(e, 0);
					for (let e of i) P(e, 0);
				}
				this.#o = [];
				for (let e of o) ri(e, 0);
				throw t || this.discard(), e;
			} finally {
				or.pop(), sr.pop();
			}
			if (this.#o.length > 0) {
				for (let e of r) this.#o.push(e);
				for (let e of n) this.#o.push(e);
				r.length = 0, n.length = 0;
			}
		}
		if (F = null, i.length > 0) {
			var c = e.ensure();
			for (let e of i) e.f & 6144 && c.schedule(e, m);
		}
		if (_n = gn = null, this.merge_requests !== null && this.merge_requests.size > 0) {
			let e = Array.from(this.merge_requests, pt).filter((e) => e !== this && e.linked && !e.is_fork).sort((e, t) => e.id - t.id);
			if (this.merge_requests.clear(), e.length > 0) {
				this.#y(r), this.#y(n);
				for (var l = this, u = e.length; u--;) {
					var d = e[u];
					d !== l && (d.#_(l), l = d);
				}
				return l;
			}
		}
		let f = this.#h();
		if (f) return this.#y(r), this.#y(n), f.#_(this), f;
		this.#S(!0), this.#b(this.#e);
		var p = fr, h = pr;
		try {
			fr = !0, _r(n, _r(r));
		} finally {
			fr = p, pr = h;
		}
		this.#i?.resolve();
		var g = F;
		if (this.#n?.size || this.#o.length !== 0 && g === null || this.#C(), g !== null && I !== null) for (let [e, t] of I.reverted_values) g.previous.get(e)?.wv !== t.wv && I.reverted_values.delete(e);
		return g;
	}
	#m(e, t, n, r) {
		e.wv = r - 1;
		for (var i = e.first; i !== null;) {
			var a = i.f, o = !!(a & 96);
			if (!(o && i.wv < r || a & 139264 || this.#u(i)) && i.fn !== null) {
				o ? a & 64 && (i.wv = r - 1) : a & 4 ? t.push(i) : a & 1048576 ? n.push(i) : tu(i) && hu(i);
				var s = i.first;
				if (s !== null) {
					i = s;
					continue;
				}
			}
			for (; i !== null;) {
				var c = i.next;
				if (c !== null) {
					i = c;
					break;
				}
				i = i.parent;
			}
		}
	}
	#h() {
		for (var e = this.prev; e !== null; e = e.prev) if (!e.is_fork && this.#g(e)) return e;
		return null;
	}
	#g(e) {
		for (let t of this.current.keys()) if (e.current.has(t)) return !0;
		return !1;
	}
	#_(e) {
		if (e.merge_requests !== null) {
			for (let t of e.merge_requests) (this.merge_requests ??= /* @__PURE__ */ new Set()).add(t);
			e.merge_requests.clear();
		}
		for (let [t, n] of e.current) {
			if (!this.previous.has(t)) {
				let n = e.previous.get(t);
				n && this.previous.set(t, n);
			}
			this.current.set(t, n);
		}
		for (let [t, n] of e.records ?? []) t.f & 16 || (this.records?.get(t), (this.records ??= /* @__PURE__ */ new Map()).set(t, n), e.records?.delete(t));
		if (e.#r.length > 0) {
			for (let t of e.#r) this.#r.push(t);
			e.#r.length = 0;
		}
		if (e.#a !== null) {
			for (let [t, n] of e.#a) this.#v(t, n);
			e.#a.clear();
		}
		let t = () => e.discard();
		this.oncommit(t), this.ondiscard(t), e.merged = this, e.#C();
	}
	#v(e, t) {
		(t === 2048 || this.#a?.get(e) !== 2048) && (this.#a ??= /* @__PURE__ */ new Map()).set(e, t);
	}
	#y(e) {
		for (var t = 0; t < e.length; t += 1) {
			var n = e[t], r = n.f & (p | m);
			r !== 0 && (this.#v(n, n.dv === null ? m : r), P(n, 0));
		}
	}
	capture(e, t, n, r = !1, i = null) {
		var a = this.previous.get(e), o = function(e, t) {
			for (var n = e.next; n !== null && (n.is_fork || !n.current.has(t));) n = n.next;
			return n;
		}(this, e);
		a === void 0 && ((a = o?.previous.get(e)) !== void 0 || e.v === A && e.f & 4194306 || (a = {
			v: e.v,
			wv: e.wv,
			e: (e.f & w) !== 0,
			assigned: (e.f & T) !== 0
		}), a !== void 0 && this.previous.set(e, a)), ic ? un(e) : a !== void 0 && (I?.reverted_values.set(e, a), I?.derived_cache?.clear());
		var s = {
			v: t,
			wv: n ? e.wv : fl(),
			e: r,
			assigned: !!(e.f & 2),
			async: (e.f & C) !== 0
		};
		this.current.set(e, s), fr && (pr ??= /* @__PURE__ */ new Set()).add(e), L?.set(e, s), n && ul(), fn?.delete(e), !this.is_fork && o !== null && o.previous.set(e, s), !this.is_fork && !n && o === null && function(e, t) {
			ul(), e.v = t.v, e.wv = t.wv, e.f = t.e ? e.f | w : e.f & ~w, e.f & 2 && (e.f |= T, at(e));
		}(e, s), n || (tr++, this.mark(e, p, i));
	}
	deactivate() {
		F = sn = pn = null;
	}
	flush() {
		var e = ln(this.previous);
		try {
			this.#f();
		} finally {
			er = 0, _n = gn = mn = null, I = e.parent, this.deactivate();
		}
	}
	discard() {
		this.#b(this.#t), this.#C(), this.#i?.resolve();
	}
	commit_writes() {}
	increment(e) {}
	decrement(e) {}
	oncommit(e) {
		(this.#e ??= /* @__PURE__ */ new Map()).set(e, hr?.size ? hr : null);
	}
	ondiscard(e) {
		(this.#t ??= /* @__PURE__ */ new Map()).set(e, hr?.size ? hr : null);
	}
	#b(e) {
		e !== null && e.size !== 0 && (nd(() => {
			for (let [n, r] of e) if (r === null) n(this);
			else {
				var t = ln();
				for (let [e, n] of r) t.reverted_values.has(e) && t.reverted_values.set(e, n);
				try {
					n(this);
				} finally {
					I = t.parent;
				}
			}
		}), e.clear());
	}
	settled() {
		return (this.#i ??= function() {
			var e, t;
			return {
				promise: new Promise((n, r) => {
					e = n, t = r;
				}),
				resolve: e,
				reject: t
			};
		}()).promise;
	}
	static ensure() {
		if (F === null) {
			let t = F = new e();
			sn === null && !hn && nt(() => {
				t.started || t.flush();
			});
		}
		return F;
	}
	activate() {
		F = this, pn = this, ir !== this.id && (ir = null);
	}
	with_view(e) {
		return pn === this ? e() : function(e) {
			var t = pn;
			pn = null;
			try {
				return e();
			} finally {
				pn = t;
			}
		}(() => (this.activate(), e()));
	}
	get_record(e) {
		return this.records?.get(e);
	}
	mark(e, t, n = null) {
		var r = e.reactions;
		if (r !== null) for (var i = dt(), a = r.length, o = 0; o < a; o++) {
			var s = r[o], c = s.f;
			if (i || s !== K) {
				var l = (c & p) === 0;
				if (po && c & 131072) {
					if (!this.is_fork) {
						l && P(s, t);
						var u = s;
						ei.size === 0 && nt(ti), ei.set(u, this);
					}
				} else if (c & 2) {
					l && P(s, t);
					var d = s;
					fn?.delete(d), d.mv !== tr && (d.mv = tr, this.mark(d, m, n));
				} else if (l) {
					var f = s;
					c & 16 && mr !== null && (P(f, t), mr.add(f)), n === null ? this.schedule(f, t) : (P(f, t), n.push(f));
				}
			}
		}
	}
	schedule(e, t) {
		mn = e, sn === this || !this.started && !this.is_fork && e === G || !this.started && !this.is_fork && this.prev === null && this.next === null && pn === null ? this.#x(e, t) : (e.f & 2097152 || (t = m), this.#v(e, t));
	}
	#x(e, t) {
		e.f & 2048 || P(e, t), this.#o.push(e);
	}
	#S(e = !1) {
		var t = this.records;
		if (t !== null) {
			this.records = null;
			for (let [n, r] of t) n.f & 16386 || (e && lu(n, r), du(n));
		}
	}
	#C() {
		if (this.linked) {
			var e = this.prev, t = this.next;
			e === null ? an = t : e.next = t, t === null ? on = e : t.prev = e, this.linked = !1, this.#S();
		}
	}
};
function lr(e) {
	return ur(e);
}
function ur(e) {
	var t = hn, n = pn === F ? null : pn;
	hn = !0;
	try {
		var r;
		for (e && (ur(), r = e());;) {
			if (rt(), F === null) return r;
			F.flush();
		}
	} finally {
		hn = t, pn = n;
	}
}
function dr() {
	try {
		ge();
	} catch (e) {
		co(e, mn);
	}
}
var fr = !1, pr = null, mr = null, hr = null;
function gr(e) {
	if ((e.f & 32772) != 4) return !1;
	for (var t = e.b; t !== null; t = t.parent) if (t.is_pending) return t.defer_effect(e), !0;
	return !1;
}
function _r(e, t = null) {
	var n = e.length;
	if (n === 0) return t;
	for (var r = 0; r < n;) {
		var i = e[r++];
		if (!(i.f & 24576) && !F?.is_skipped(i) && !gr(i) && tu(i)) {
			mr = /* @__PURE__ */ new Set();
			var a = gc;
			if (hu(i), i.edges === null && i.first === null && i.nodes === null && i.teardown === null && i.ac === null && as(i), mr?.size > 0) {
				var o = I;
				t !== null && ln(t);
				var s = hr;
				hr = new Map(t);
				try {
					for (let e of mr) {
						if (e.f & 24576 || F?.is_skipped(e)) continue;
						let t = [e], n = e.parent;
						for (; n !== null;) mr.has(n) && (mr.delete(n), t.push(n)), n = n.parent;
						for (let e = t.length - 1; e >= 0; e--) {
							let n = t[e];
							n.f & 24576 || F?.is_skipped(n) || hu(n);
						}
					}
				} finally {
					hr = s, mr?.clear(), I = o;
				}
			}
			if (gc !== a && F !== null && pr !== null) for (let e of pr) {
				var c = F.current.get(e);
				c !== void 0 && c.wv > a && (t ??= /* @__PURE__ */ new Map()).set(e, c);
			}
		}
		pr?.clear();
	}
	return mr = null, t;
}
var ei = /* @__PURE__ */ new Map();
function ti() {
	lr(() => {
		let e = ei;
		ei = /* @__PURE__ */ new Map();
		for (let [t, n] of e) {
			let e = ni.get(t);
			t.f & 16384 || !(t.f & 10240) && (t.f & 4096 || P(t, m), tu(t) === !1) || li(e);
		}
	});
}
var ni = /* @__PURE__ */ new WeakMap();
function ri(e, t) {
	if (!(t !== 0 && e.f & 32 && e.wv < t)) {
		P(e, 0);
		for (var n = e.first; n !== null;) ri(n, t), n = n.next;
	}
}
function ii(e, t) {
	return {
		f: 0,
		v: e,
		reactions: null,
		equals: me,
		rv: 0,
		wv: 0
	};
}
/*#__NO_SIDE_EFFECTS__*/
function R(e, t) {
	let n = ii(e, t);
	return pc(n), n;
}
/*#__NO_SIDE_EFFECTS__*/
function ai(e, t = !1, n = !0) {
	let r = ii(e);
	return t || (r.equals = he), r;
}
function oi(e) {
	if (G !== null) {
		var t = G.f;
		(t & 131072 || !lc && t & 4194322) && dt() && (fc === null || !fc.has(e)) && function(e) {
			throw Error("https://svelte.dev/e/state_unsafe_mutation");
		}();
	}
}
function z(e, t) {
	return oi(e), si(e, t);
}
function si(e, t) {
	return ci(e, t, _n);
}
function ci(e, t, n = null) {
	var r = e.equals(t) && !(e.f & 8388608), i = L?.get(e);
	if (!r || i !== void 0 && (i.e || !e.equals.call(i, t))) {
		var a = cr.ensure();
		(e.f & 67110914) == 2050 && en(e), a.capture(e, t, r, !1, n), dt() && K !== null && !(K.f & 6240) && function(e) {
			cc !== null && (hc ??= []).push(e);
		}(e);
	} else ic && un(e);
	return t;
}
function li(e) {
	oi(e), ui(e);
}
function ui(e) {
	si(e, e.v + 1);
}
function di(e) {
	return ((ic && e.wv <= ac ? I?.reverted_values.get(e) : void 0) ?? L?.get(e) ?? e).v;
}
function B(e) {
	if (typeof e != "object" || !e || E in e || D in e) return e;
	let t = l(e);
	if (t !== s && t !== c) return e;
	var n = /* @__PURE__ */ new Map(), r = re(e), i = /* @__PURE__ */ R(0), o = null, f = il, p = (e) => {
		if (il === f) return e();
		var t = G, n = il;
		uc(null), al(f);
		var r = e();
		return uc(t), al(n), r;
	};
	r && n.set("length", /* @__PURE__ */ R(e.length, o));
	var m = (e, t) => p(() => {
		var e = t?.writable ? t.value : A, n = /* @__PURE__ */ R(e, o);
		try {
			n.v = B(e);
		} catch {}
		return n;
	});
	return new Proxy(e, {
		defineProperty(e, t, r) {
			"value" in r && r.configurable !== !1 && r.enumerable !== !1 && r.writable !== !1 || function(e) {
				throw Error("https://svelte.dev/e/state_descriptors_fixed");
			}(), oi(i);
			var a = n.get(t);
			return a === void 0 ? p(() => {
				var e = /* @__PURE__ */ R(r.value, o);
				return n.set(t, e), e;
			}) : si(a, B(r.value)), !0;
		},
		deleteProperty(e, t) {
			oi(i);
			var r = n.get(t);
			if (r === void 0) {
				var o = a(e, t);
				if (o === void 0) return !0;
				r = m(t, o), n.set(t, r);
			} else if (dn(r) === A) return ic && un(r, i), !0;
			return si(r, A), ui(i), !0;
		},
		get(r, i, s) {
			if (i === E) return e;
			var c = n.get(i);
			if (c === void 0) {
				var l = i in r, u = l ? a(r, i) : void 0;
				(!l || u?.writable || !u && G !== null) && (c = p(() => /* @__PURE__ */ R(u ? B(r[i]) : A, o)), n.set(i, c));
			}
			if (c !== void 0) {
				var d = J(c);
				return d === A ? Reflect.get(t, i, s) : d;
			}
			return Reflect.get(r, i, s);
		},
		getOwnPropertyDescriptor(e, t) {
			this.has?.(e, t);
			var r = Reflect.getOwnPropertyDescriptor(e, t), i = n.get(t);
			if (i === void 0 && r === void 0 && G !== null && (i = m(t, r), n.set(t, i)), i !== void 0) {
				var a = J(i);
				if (a === A) return;
				if (r && "value" in r) r.value = a;
				else return {
					enumerable: !0,
					configurable: !0,
					value: a,
					writable: !0
				};
			}
			return r;
		},
		has(e, r) {
			if (r === E) return !0;
			var i = n.get(r), s = i === void 0 && Reflect.has(e, r);
			return i !== void 0 || (K !== null || G !== null) && (!s || a(e, r)?.writable) ? (i === void 0 && (i = p(() => /* @__PURE__ */ R(s ? B(e[r]) : A, o)), n.set(r, i)), J(i) !== A || r in t) : s;
		},
		set(e, o, c, l) {
			oi(i);
			var d = n.get(o), f = a(e, o), h = d === void 0 ? f !== void 0 : dn(d) !== A;
			if (!h && f === void 0 && o in e && (!(a(t, o) ?? a(s, o))?.writable || !u(e))) return !0;
			if (r && o === "length") for (var g = c; g < dn(d); g += 1) {
				var _ = n.get(g + "");
				_ === void 0 && g in e && (_ = m(g + "", a(e, g)), n.set(g + "", _)), _ !== void 0 && si(_, A);
			}
			if (d === void 0) (!h || f?.writable) && (d = m(o, f), si(d, B(c)), n.set(o, d));
			else {
				var v = p(() => B(c));
				si(d, v);
			}
			if (f?.set && f.set.call(l, c), !h) {
				if (r && typeof o == "string" && function(e) {
					var t = e >>> 0;
					return t !== 0xffffffff && String(t) === e;
				}(o)) {
					var y = n.get("length"), b = Number(o);
					b >= dn(y) && si(y, b + 1);
				}
				ui(i);
			}
			return !0;
		},
		ownKeys(e) {
			J(i);
			var t = Reflect.ownKeys(e).filter((e) => {
				var t = n.get(e);
				return t === void 0 || di(t) !== A;
			});
			for (var [r, a] of n) di(a) !== A && !d.call(e, r) && t.push(r);
			return t;
		},
		setPrototypeOf() {
			(function(e) {
				throw Error("https://svelte.dev/e/state_prototype_fixed");
			})();
		}
	});
}
function fi(e) {
	try {
		if (typeof e == "object" && e && E in e) return e[E];
	} catch {}
	return e;
}
function pi(e, t) {
	return Object.is(fi(e), fi(t));
}
// node_modules/svelte/src/internal/client/dom/operations.js
var mi, hi, gi = t, _i = t;
function ea() {
	return document.createTextNode("");
}
function ta() {
	return document.createTextNode("");
}
/*@__NO_SIDE_EFFECTS__*/
function na(e) {
	return gi.call(e);
}
/*@__NO_SIDE_EFFECTS__*/
function ra(e) {
	return _i.call(e);
}
function V(e, t) {
	if (!j) return /* @__PURE__ */ na(e);
	var n = /* @__PURE__ */ na(M);
	if (n === null) n = ha(M, ea());
	else if (t && da(n) !== 3) {
		var r = ea();
		return ga(n, r), le(r), r;
	}
	return t && ua(n), le(n), n;
}
function ia(e, t = !1) {
	if (!j) {
		var n = /* @__PURE__ */ na(e);
		return n instanceof Comment && eo(n) === "" ? /* @__PURE__ */ ra(n) : n;
	}
	if (t) {
		if (da(M) !== 3) {
			var r = ea();
			return M && ga(M, r), le(r), r;
		}
		ua(M);
	}
	return M;
}
function H(e, t = !1) {
	if (!j) return /* @__PURE__ */ na(e);
	var n = V(e, t);
	return N(e), n;
}
function U(e, t = 1, n = !1) {
	let r = j ? M : e;
	for (var i; t--;) i = r, r = /* @__PURE__ */ ra(r);
	if (!j) return r;
	if (n) {
		if (da(r) !== 3) {
			var a = ea();
			return r === null ? i && function(e, t) {
				e.after(t);
			}(i, a) : ga(r, a), le(a), a;
		}
		ua(r);
	}
	return le(r), r;
}
function aa() {
	return hr !== null && (K.f & _) !== 0;
}
function oa(e, t, n) {
	return t == null || t === "http://www.w3.org/1999/xhtml" ? n ? document.createElement(e, { is: n }) : document.createElement(e) : n ? document.createElementNS(t, e, { is: n }) : document.createElementNS(t, e);
}
function sa() {
	return document.createDocumentFragment();
}
function ca(e = "") {
	return document.createComment(e);
}
function la(e, t, n = "") {
	if (t.startsWith("xlink:")) e.setAttributeNS("http://www.w3.org/1999/xlink", t, n);
	else return e.setAttribute(t, n);
}
function ua(e) {
	if (e.nodeValue.length < 65536) return;
	let t = e.nextSibling;
	for (; t !== null && da(t) === 3;) t.remove(), e.nodeValue += t.nodeValue, t = e.nextSibling;
}
function da(e) {
	if (e != null) return e.nodeType;
}
function fa(e) {
	return e.nodeName;
}
function pa(e) {
	return e.lastChild;
}
function ma(e) {
	return e.parentNode;
}
function ha(e, t) {
	return e.appendChild(t);
}
function ga(e, t) {
	e.before(t);
}
function _a(e) {
	e.remove();
}
function eo(e) {
	return e.nodeValue;
}
function to(e, t) {
	return e.getAttribute(t);
}
function no(e, t) {
	e.removeAttribute(t);
}
function ro(e, t) {
	return e.hasAttribute(t);
}
function io(e, t, n, r) {
	e.style.setProperty(t, n, r);
}
function ao(e, t) {
	e.style.removeProperty(t);
}
function oo(e, t, n) {
	e.classList.toggle(t, n);
}
// node_modules/svelte/src/internal/client/error-handling.js
function so(e) {
	var t = K;
	if (t === null) return e;
	if (!(t.f & 32768) && !(t.f & 4)) throw e;
	co(e, t);
}
function co(e, t) {
	if (e === ie) throw e;
	if (!(t !== null && t.f & 16384)) {
		for (; t !== null;) {
			if (t.f & 128 && !(t.f & 33570816)) {
				if (!(t.f & 32768)) throw e;
				try {
					t.b.error(e);
					return;
				} catch (t) {
					e = t;
				}
			}
			t = t.parent;
		}
		throw e;
	}
}
function lo(e, t) {
	var n = K;
	n !== null && n.f & 8192 && (e |= h);
	var r = {
		ctx: ot,
		deps: null,
		dv: null,
		edges: null,
		nodes: null,
		f: e | p | 512,
		first: null,
		fn: t,
		last: null,
		next: null,
		parent: n,
		b: n && n.b,
		prev: null,
		teardown: null,
		wv: 0,
		ac: null,
		r: ft
	}, i = r;
	if (e & 4) gn === null ? cr.ensure().schedule(r, p) : gn.push(r);
	else if (t !== null) {
		try {
			hu(r);
		} catch (e) {
			throw is(r), e;
		}
		i.edges === null && i.teardown === null && i.nodes === null && i.first === i.last && !(i.f & 524288) && (i = i.first, e & 16 && e & 65536 && i !== null && (i.f |= y));
	}
	if (i !== null && (i.parent = n, n !== null && function(e, t) {
		var n = t.last;
		n === null ? t.last = t.first = e : (n.next = e, e.prev = n, t.last = e);
	}(i, n), G !== null && G.f & 2 && !(e & 64))) {
		var a = G;
		(a.effects ??= []).push(i);
	}
	return r;
}
function uo(e) {
	let t = lo(0, null);
	return P(t, 0), t.teardown = e, t;
}
function fo(e) {
	return lo(4, e);
}
var po = !1;
function mo(e) {
	return lo(4, e);
}
function ho(e, t = 0) {
	return lo(t, e);
}
function W(e, t = [], n = [], r = []) {
	(
	// node_modules/svelte/src/internal/client/reactivity/async.js
	function(e, t, n, r) {
		r(t.map(dt() ? mt : gt));
	})(r, t, n, (t) => {
		lo(0, () => {
			e(...t.map(J));
		});
	});
}
function go(e, t = 0) {
	return lo(16 | t, e);
}
function _o(e) {
	return lo(32 | b, e);
}
function es(e) {
	var t = e.teardown;
	if (t !== null) {
		e.teardown = null;
		let n = ic, r = ac, i = I, a = G;
		oc(!0), uc(null);
		try {
			t.call(null);
		} catch (t) {
			co(t, e.parent);
		} finally {
			oc(n, r), cn(i), uc(a);
		}
	}
}
function ts(e, t = !1, n = null) {
	var r = n === null ? e.first : n.next;
	for (n === null && (e.first = e.last = null); r !== null;) {
		var i = r.next;
		r.f & 64 ? (n !== null && as(r), rs(r)) : is(r, t), r = i;
	}
}
function ns(e) {
	for (var t = e.first; t !== null;) {
		var n = t.next;
		t.f & 64 ? (as(t), rs(t)) : t.f & 32 || is(t), t = n;
	}
}
function rs(e) {
	e.parent = e.prev = e.next = null, function(e) {
		for (let t = sr.length - 1; t >= 0; t--) e.wv >= sr[t] && or[t].push(e);
	}(e);
}
function is(e, t = !0) {
	var n = !1;
	t && e.nodes !== null && e.nodes.end !== null && (function(e, t) {
		for (; e !== null;) {
			var n = e === t ? null : /* @__PURE__ */ ra(e);
			_a(e), e = n;
		}
	}(e.nodes.start, e.nodes.end), n = !0), e.f |= v, ts(e, t && !n), mu(e);
	var r = e.nodes && e.nodes.t;
	if (r !== null) for (let e of r) e.stop();
	es(e), e.f ^= v, e.f |= g;
	var i = e.parent;
	i !== null && i.first !== null && as(e), e.next = e.prev = e.teardown = e.ctx = e.deps = e.dv = e.edges = e.fn = e.nodes = e.ac = e.b = e.r = null;
}
function as(e) {
	var t = e.parent, n = e.prev, r = e.next;
	n !== null && (n.next = r), r !== null && (r.prev = n), t !== null && (t.first === e && (t.first = r), t.last === e && (t.last = n)), e.prev = e.next = null;
}
function os(e, t, n = !0) {
	var r = [];
	e.f |= 256, ss(e, r, !0);
	var i = () => {
		n && is(e), t && t();
	}, a = r.length;
	if (a > 0) {
		var o = I, s = () => {
			if (!--a) {
				var e = I;
				try {
					o && (o.derived_cache?.clear(), cn(o)), i();
				} finally {
					o && cn(e);
				}
			}
		};
		for (var c of r) c.out(s);
	} else i();
}
function ss(e, t, n) {
	if (!(e.f & 8192)) {
		e.f ^= h;
		var r = e.nodes && e.nodes.t;
		if (r !== null) for (let e of r) (e.is_global || n) && t.push(e);
		for (var i = e.first; i !== null;) {
			var a = i.next;
			if (!(i.f & 268435520)) {
				var o = !!(i.f & 65536) || !!(i.f & 32) && !!(e.f & 16);
				ss(i, t, o ? n : !1);
			}
			i = a;
		}
	}
}
function cs(e) {
	if (e.f & 8448) {
		var t = (e.f & x) === 0;
		t && (e.f &= -257), ls(e, !0, t);
	}
}
function ls(e, t, n) {
	e.f &= ~h, e.f & 6144 && cr.ensure().schedule(e, m);
	for (var r = e.first; r !== null;) {
		var i = r.next, a = !!(r.f & 65536) || !!(r.f & 32);
		r.f & 268435776 || ls(r, a ? t : !1, n), r = i;
	}
	var o = e.nodes && e.nodes.t;
	if (n && o !== null) for (let e of o) (e.is_global || t) && e.in();
}
function us(e, t) {
	if (e.nodes) for (var n = e.nodes.start, r = e.nodes.end; n !== null;) {
		var i = n === r ? null : /* @__PURE__ */ ra(n);
		ha(t, n), n = i;
	}
}
// node_modules/svelte/src/internal/client/legacy.js
var ds = null, 
// node_modules/svelte/src/internal/client/dom/elements/event-roots.js
fs = /* @__PURE__ */ new Set(), ps = /* @__PURE__ */ new Set(), ms = null;
function hs(e) {
	for (var t = 0; t < e.length; t++) fs.add(e[t]);
	for (var n of ps) n(e);
}
// node_modules/svelte/src/internal/client/dom/elements/misc.js
var gs = /* @__PURE__ */ new WeakSet();
function _s() {
	{
		let e = ec;
		ms === null && (ms = e, Node.prototype.addEventListener.call(document, "reset", e, !0), hs(["reset"]));
	}
}
function ec(e) {
	if (!(e.target instanceof HTMLFormElement) || gs.has(e)) return;
	let t = e.target;
	gs.add(e), Promise.resolve().then(function n() {
		if (e.eventPhase !== Event.NONE) setTimeout(n);
		else if (gs.delete(e), !e.defaultPrevented) {
			var r = Reflect.get(HTMLFormElement.prototype, "elements", t);
			for (let e of r) e[ne]?.();
		}
	});
}
// node_modules/svelte/src/internal/client/dom/elements/bindings/shared.js
function tc(e) {
	var t = G, n = K;
	uc(null), dc(null);
	try {
		return e();
	} finally {
		uc(t), dc(n);
	}
}
function nc(e, t, n, r = n) {
	e.addEventListener(t, () => {
		(function(e) {
			var t = Node.prototype.getRootNode.call(e);
			t !== document && Node.prototype.addEventListener.call(t, "reset", ec, !0);
		})(e), tc(n);
	});
	let i = e[ne];
	e[ne] = i ? () => {
		i(), r(!0);
	} : () => r(!0), _s();
}
function rc(e, t) {
	return typeof t == "object" && t ? e.some((e) => e === t || fi(e) === t) : e.includes(t);
}
// node_modules/svelte/src/internal/client/runtime.js
var ic = !1, ac = 0;
function oc(e, t = gc) {
	ic = e, ac = t;
}
var sc = {
	v: void 0,
	wv: 0,
	e: !1,
	assigned: !1
}, G = null, cc = null, lc = !1;
function uc(e) {
	G = e;
}
var K = null;
function dc(e) {
	K = e;
}
var fc = null;
function pc(e) {
	G !== null && (G.f & 2097152 || G.f & 2) && (fc ??= /* @__PURE__ */ new Set()).add(e);
}
var q = null, mc = null, hc = null, gc = 1, _c = [], el = 1, tl = 1;
function nl() {
	return tl - el - (q === null ? 0 : q.length);
}
var rl = 0, il = 0;
function al(e) {
	il = e;
}
var ol = 0, sl = null, cl = 0, ll = 0;
function ul() {
	(ol !== 0 || L !== null) && (sl?.clear(), ll++, cl = nr());
}
function dl() {
	ol = 0, sl = null;
}
function fl(e = !1) {
	return e || ul(), ++gc;
}
function pl(e) {
	return L === null ? (e.f & 2 && tn(e), e.wv) : e.f & 2 ? nn(e).wv : (L.get(e) ?? e).wv;
}
function ml(e, t, n = null) {
	if (e !== null) {
		ol !== 0 && L !== null && (ol += t.length) > 1e5 && (sl ??= /* @__PURE__ */ new Map());
		for (var r = 0; r < t.length; r++) {
			var i = pl(e[r]);
			if (eu(n)) return !0;
			if (i !== t[r]) return !1;
		}
	}
	return !0;
}
function hl(e, t, n = null, r = null) {
	if (e !== null) for (var i = 0; i < e.length; i++) {
		if (eu(n)) return !1;
		var a = e[i];
		if (a.f & 2) {
			var o = a;
			if (L === null ? tn(a) : o = nn(a), eu(n)) return !1;
			if (o.wv > t) {
				if (o === a ? a.f & 67108864 : !("dv" in o)) return !0;
				if (r === null) r = /* @__PURE__ */ new Set();
				else if (r.has(o)) continue;
				if (hl(o.deps, t, n, r)) return !0;
				r.add(o);
			}
		} else if (pl(a) > t) return !0;
	}
	return !1;
}
function gl(e) {
	return !!(e.f & 4194320) && pn?.get_record(e) || e;
}
function _l(e) {
	var t = e.f & 2 ? e.parent : e;
	return eu(t) ? null : t;
}
function eu(e) {
	return e !== null && !!(e.f & 16384);
}
function tu(e) {
	var t = e.f;
	if (!(t & 6144)) return !1;
	if ((t & 67110912) == 2048) return !0;
	var n = _l(e);
	if (t & 67108864) {
		if (hl(e.deps, e.wv, n)) return !0;
	} else {
		var r = gl(e), i = r.deps, a = r.dv;
		if (a === null) return !0;
		if (ol !== 0 && (t & 514) == 2 && L === null) {
			var o = e, s = cl;
			if (o.mv === s) return !1;
			if (!ml(i, a, n)) return !0;
			s === cl && !eu(n) && (o.mv = s);
		} else if (!ml(i, a, n)) return !0;
	}
	return eu(n) || t & 512 && P(e, 0), !1;
}
function nu(e, t, n, r = p) {
	var i = e.reactions;
	if (i !== null && !(fc !== null && fc.has(e))) for (var a = 0; a < i.length; a++) {
		var o = i[a];
		if (o.f & 2) {
			var s = o;
			if (s.mv === n) continue;
			s.mv = n, nu(s, t, n, m);
		} else t === o && cr.ensure().schedule(t, r);
	}
}
var ru = null;
function iu(e) {
	var t = q, n = el, r = mc, i = hc, a = G, o = cc, s = fc, c = ot, l = lc, u = il, d = e.f, f = e.deps;
	el = tl, hc = mc = q = null, G = d & 96 ? null : e, fc = null, cc = e, st(e.ctx), lc = !1, il = ++rl;
	var p = ru;
	ru = null;
	try {
		e.f |= S;
		var m = (0, e.fn)();
		if (e.f |= _, ou(e, d, m, !1), hc !== null && dt() && !lc && tl > el && !(e.f & 6146)) for (var h = nr(), g = 0; g < hc.length; g++) nu(hc[g], e, h);
		return hc !== null && a !== null && a === o && a !== e && (i === null ? i = hc : i.push(...hc)), m;
	} catch (t) {
		var v = t;
		try {
			v = so(t);
		} finally {
			ou(e, d, v, v === t);
		}
		return v;
	} finally {
		ru?.signal, q !== null && au(q, q.length), f !== null && au(f, nl()), e.f ^= S, tl = el, el = n, q = t, mc = r, hc = i, G = a, cc = o, fc = s, st(c), lc = l, il = u, ru = p;
	}
}
function au(e, t) {
	if (el === 1) for (let n = 0; n < t; n++) e[n].rv = 0;
	else for (let n = t - 1; n >= 0; n--) e[n].rv = _c.pop();
}
function ou(e, t, n, r) {
	var i = e.deps, a = tl - el, o = e.dv;
	if (!(e.f & 16384)) {
		if (t & 2 && ic) (function(e, t, n, r, i) {
			for (var a = 0, o = nl(), s = 0; s < t; s++) {
				var c = s < o ? e[s] : q[s - o];
				a = Math.max(a, td(c));
			}
			sc = {
				v: r,
				wv: a,
				e: i,
				assigned: (n & T) !== 0
			};
		})(i, a, t, n, r);
		else if (t & 2 && L === null && an !== null && an.next !== null && cu(e, t), q === null && L === null && o !== null && a === i?.length && e.edges === i && !(t & 4194320)) {
			for (var s = 0; s < a; s++) o[s] = i[s].wv;
			o.length !== a && (o.length = a), t & 2 && su(e, n, r);
		} else (function(e, t, n, r, i) {
			var a = !(t & 4194304) && (t & 32784) != 32784 ? !1 : pn !== null && pn === F, o = e.deps, s = o, c = nl();
			(q !== null || c !== o?.length) && (s = c === 0 ? q : o.slice(0, c).concat(q ?? []));
			var l = (!a && L === null ? e.dv : mc) ?? [];
			if (L === null) for (var u = 0; u < n; u++) l[u] = s[u].wv;
			else for (u = 0; u < n; u++) {
				var d = s[u];
				d.f & 2 ? l[u] ??= -1 : l[u] = (L.get(d) ?? d).wv;
			}
			if (L !== null && t & 2) {
				var f = e, p = L.get(f);
				for (a = p !== void 0 && p.wv !== f.wv, u = 0; !a && u < n; u++) d = s[u], a = l[u] !== d.wv || !!(d.f & 6144);
				a || cu(f, t);
			}
			l.length !== n && (l.length = n);
			var m = a || uu(e), h = G !== null && !lc && !!(e.f & 512), g = e.edges;
			if (a && g !== null) {
				if (q !== null) {
					e.edges = g = g.slice();
					for (d of q) hd.call(g, d) || (g.push(d), h && (d.reactions ??= []).push(e));
				}
			} else if (!m && g === o) {
				if (g !== null) for (u = c; u < g.length; u++) pu(e, g[u]);
				if (h && q !== null) for (d of q) (d.reactions ??= []).push(e);
				e.edges = s;
			} else {
				var _ = new Set(s);
				if (m) for (var v = an; v !== null; v = v.next) for (d of v.records?.get(e)?.deps ?? []) _.add(d);
				var y = m ? Array.from(_) : s;
				for (d of g ?? []) _.delete(d) || pu(e, d);
				if (h) for (d of _) (d.reactions ??= []).push(e);
				e.edges = y;
			}
			if (a) {
				var b = pn;
				(b.records ??= /* @__PURE__ */ new Map()).set(e, t & 2 ? {
					deps: s,
					dv: l,
					v: r,
					e: i,
					wv: function(e, t, n, r) {
						return e.wv;
					}(e, b, r, i),
					ac: ru
				} : {
					deps: s,
					dv: l,
					ac: ru
				});
			} else e.deps = s, e.dv = l, t & 2 && (su(e, r, i), pn?.records?.delete(e));
		})(e, t, a, n, r);
	}
}
function su(e, t, n) {
	var r = e.f & ~T;
	(n || r & 8388608 || !e.equals(t)) && (e.v = t, e.wv = fl(!0), r = n ? r | w : r & ~w), e.f = r, at(e);
}
function cu(e, t) {
	var n = e.dv;
	if (!(n === null || n.length === 0 || t & 67108864)) for (var r, i = an; i !== null; i = i.next) i !== pn && !i.records?.has(e) && (r ??= {
		deps: e.deps,
		dv: n.slice(),
		v: e.v,
		wv: e.wv,
		e: (t & w) !== 0
	}, (i.records ??= /* @__PURE__ */ new Map()).set(e, r));
}
function lu(e, t) {
	if (e.deps = t.deps, e.dv = e.f & 2 ? t.dv.slice() : t.dv, e.f & 2) {
		var n = e;
		n.v = t.v, n.wv = t.wv, n.f = (t.e ? n.f | w : n.f & ~w) & ~T, at(n);
	}
	e.ac = t.ac ?? null, t.ac = null;
}
function uu(e) {
	for (var t = an; t !== null; t = t.next) if (t.records?.has(e)) return !0;
	return !1;
}
function du(e) {
	var t = e.edges, n = e.deps;
	if (!(t === n || uu(e))) {
		for (var r of t) n !== null && hd.call(n, r) || pu(e, r);
		e.edges = n;
	}
}
function fu(e, t) {
	var n = e.reactions ??= [];
	hd.call(n, t) || n.push(t);
}
function pu(e, t) {
	let n = t.reactions;
	if (n !== null) {
		var r = _e.call(n, e);
		if (r !== -1) {
			var i = n.length - 1;
			i === 0 ? n = t.reactions = null : (n[r] = n[i], n.pop());
		}
	}
	if (n === null && t.f & 2 && (q === null || !hd.call(q, t))) {
		var a = t;
		a.f & 512 && (a.f ^= 512, fn?.delete(a)), a.v !== A && at(a), function(e) {
			if (e.effects !== null) for (let t of e.effects) (t.teardown || t.f & 0x8000000) && (t.teardown?.(), t.fn !== null && (t.teardown = f), mu(t), ts(t));
		}(a), mu(a);
	}
}
function mu(e) {
	var t = e.edges;
	if (t !== null) for (var n = 0; n < t.length; n++) pu(e, t[n]);
}
function hu(e) {
	var t = e.f;
	if (!(t & 16384)) {
		P(e, 0);
		var n = K;
		K = e;
		try {
			if (t & 16777232 ? ns(e) : ts(e), es(e), e.f & 16384) return;
			var r = iu(e);
			e.teardown = typeof r == "function" ? r : null, t & 96 || (e.wv = gc);
		} finally {
			K = n;
		}
	}
}
async function gu() {
	await Promise.resolve(), lr();
}
function J(e) {
	var t = e.f, n = !!(t & 2), r = !1;
	ds?.add(e);
	var i = null, a = !1;
	if (G !== null && !lc && !(K !== null && K.f & 16384) && (fc === null || !fc.has(e))) {
		r = n && !(e.f & 512) && !!(G.f & 512);
		var o = G.deps;
		if (G.f & 2097152) e.rv < el && (el !== 1 && _c.push(e.rv), e.rv = tl++, q === null ? (o === null || o[e.rv - el] !== e) && (q = [e]) : q.push(e)), a = !0;
		else {
			i = G;
			var s = G.edges;
			s !== null && hd.call(s, e) || (G.edges = s === null ? [e] : [...s, e]), fu(e, G);
		}
	}
	if (ic) {
		var c = ed(e);
		if (c !== void 0) {
			if (c.e) throw c.v;
			return c.v;
		}
	}
	var l;
	if (n) {
		var u = e, d = !(t & 32768) && u.edges === null;
		if (r && (u.f |= 512), !(t & 512) && !d) {
			var f = ol === 0;
			f && (ol = 1, cl = nr());
			try {
				L === null ? tn(u) : l = nn(u);
			} finally {
				f && dl(), r && (rn(u), _u(u));
			}
		} else L === null ? tn(u) : l = nn(u);
		if (l !== void 0 && a) {
			var p = e.rv - el, m = mc ??= Array(p + 1), h = m[p];
			h === void 0 ? m[p] = l.wv : h !== l.wv && (m[p] = -1);
		}
	} else L !== null && (l = L.get(e));
	if (i !== null && function(e, t, n) {
		var r = gl(e), i = r.deps;
		r.dv === null || i !== null && hd.call(i, t) || (r.deps = i === null ? [t] : [...i, t], r.dv.push(n));
	}(i, e, l === void 0 ? e.wv : l.wv), l !== void 0 && l !== e) {
		if (l.e) throw l.v;
		return l.v;
	}
	if (e.f & 8388608) throw e.v;
	return e.v;
}
function _u(e) {
	if (e.f |= 512, e.edges !== null) for (let t of e.edges) fu(t, e), t.f & 2 && !(t.f & 512) && (rn(t), _u(t));
}
function ed(e) {
	var t = e.wv > ac ? void 0 : I?.reverted_values.get(e);
	if (!(e.f & 2)) return t;
	var n = (I ?? ln()).derived_cache ??= /* @__PURE__ */ new Map(), r = n.get(e);
	if (r !== void 0) return r;
	var i = t ?? L?.get(e), a = i === void 0 ? (e.f & T) !== 0 : i.assigned, o = i === void 0 && !a ? e.dv : null, s = e.deps ?? [], c = a || o !== null, l = o?.length ?? s.length;
	i ??= {
		v: e.v,
		wv: e.wv,
		e: (e.f & w) !== 0,
		assigned: (e.f & T) !== 0
	};
	for (var u = 0; c && u < l; u++) {
		var d = td(s[u]);
		c = o === null ? d <= i.wv : d === o[u];
	}
	return c ? r = i : (en(e), r = sc, i.wv < r.wv && !i.e && !r.e && e.equals.call(i, r.v) && (r.wv = i.wv)), n.set(e, r), r;
}
function td(e) {
	return (ed(e) ?? L?.get(e) ?? e).wv;
}
function nd(e) {
	var t = lc;
	try {
		return lc = !0, e();
	} finally {
		lc = t;
	}
}
[.../* @__PURE__ */ "allowfullscreen.async.autofocus.autoplay.checked.controls.default.disabled.formnovalidate.indeterminate.inert.ismap.loop.multiple.muted.nomodule.novalidate.open.playsinline.readonly.required.reversed.seamless.selected.webkitdirectory.defer.disablepictureinpicture.disableremoteplayback".split(".")];
var rd = ["touchstart", "touchmove"];
function id(e) {
	return rd.includes(e);
}
// node_modules/svelte/src/internal/client/dom/elements/events.js
var ad = Symbol("events"), od = Symbol("propagation stopped at");
function sd(e, t, n, r = {}) {
	var i = ft != null;
	function a(...e) {
		if (i) return tc(() => n?.apply(this, e));
		var a = e[0];
		if (r.capture || fd.call(t, a), r.capture || a[od] !== t) return tc(() => n?.call(this, a));
	}
	return function(e, t, n, r) {
		e.addEventListener(t, n, r);
	}(t, e, a, r), a;
}
function cd(e, t, n, r, i) {
	var a = {
		capture: r,
		passive: i
	}, o = sd(e, t, n, a);
	ft == null && (t === document.body || t === window || t === document || typeof HTMLMediaElement < "u" && t instanceof HTMLMediaElement) && uo(() => {
		{
			let n = t, r = e, i = o, s = a;
			n.removeEventListener(r, i, s);
		}
	});
}
function Y(e, t, n) {
	(t[ad] ??= {})[e] = n;
}
var ld = /* @__PURE__ */ new Map(), ud = null, dd = !1;
function fd(e) {
	var t = this, n = e.cancelBubble;
	if (!(n && e[od] === t)) {
		n || delete e[od];
		var r = t.ownerDocument, a = e.type, o = e.composedPath?.() || [], s = o[0] || e.target;
		ud = e, dd || (dd = !0, setTimeout(() => {
			dd = !1, ud = null;
		}));
		var c = 0, l = ud === e && e[ad];
		if (l) {
			var u = o.indexOf(l);
			if (u !== -1 && (t === document || t === window)) {
				e[ad] = t;
				return;
			}
			var d = o.indexOf(t);
			if (d === -1) return;
			u <= d && (c = u);
		}
		if ((s = o[c] || e.target) !== t) {
			i(e, "currentTarget", {
				configurable: !0,
				get() {
					return s || r;
				}
			});
			var f = G, p = K;
			uc(null), dc(null);
			try {
				for (var m, h = []; s !== null && s !== t;) {
					try {
						var g = s[ad]?.[a];
						g == null || s.disabled && e.target !== s || g.call(s, e);
					} catch (e) {
						m ? h.push(e) : m = e;
					}
					if (e.cancelBubble) {
						n || (e[od] = t);
						break;
					}
					c++, s = c < o.length ? o[c] : null;
				}
				if (m) {
					for (let e of h) queueMicrotask(() => {
						throw e;
					});
					throw m;
				}
			} finally {
				s = null, e[ad] = t, delete e.currentTarget, uc(f), dc(p);
			}
		}
	}
}
// node_modules/svelte/src/internal/client/dom/reconciler.js
var pd = globalThis?.window?.trustedTypes && /* @__PURE__ */ globalThis.window.trustedTypes.createPolicy("svelte-trusted-html", { createHTML: (e) => e });
// node_modules/svelte/src/internal/client/dom/template.js
function md(e, t) {
	var n = K;
	n.nodes === null && (n.nodes = {
		start: e,
		end: t,
		a: null,
		t: null
	});
}
/*#__NO_SIDE_EFFECTS__*/
function n(e, t) {
	var n = !!(t & 1), r, i = !e.startsWith("<!>");
	return () => {
		if (j) return md(M, null), M;
		r === void 0 && (r = function(e) {
			var t, n = oa("template");
			return n.innerHTML = (t = e.replaceAll("<!>", "<!---->"), pd?.createHTML(t) ?? t), n.content;
		}(i ? e : "<!>" + e), n || (r = /* @__PURE__ */ na(r)));
		var t = function(e, t) {
			return document.importNode(e, t);
		}(r, !0);
		return n ? md(/* @__PURE__ */ na(t), pa(t)) : md(t, t), t;
	};
}
function gd(e = "") {
	if (!j) {
		var t = function(e) {
			return document.createTextNode(e);
		}(e + "");
		return md(t, t), t;
	}
	var n = M;
	return da(n) === 3 ? ua(n) : (ga(n, n = ea()), le(n)), md(n, n), n;
}
function X(e, t) {
	if (j) {
		var n = K;
		n.f & 32768 && n.nodes.end !== null || (n.nodes.end = M), ue();
	} else e !== null && ga(e, t);
}
// node_modules/svelte/src/internal/client/dom/blocks/boundary.js
var _d = y | b, ef = class {
	parent;
	is_pending = !1;
	transform_error;
	#e;
	#t = j ? M : null;
	#n;
	#r;
	#i;
	#a = null;
	#o = null;
	#s = null;
	#c = null;
	local_pending_count = 0;
	#l = [];
	effect_pending = null;
	effect_pending_subscriber = null;
	constructor(e, t, n, r) {
		this.#e = e, this.#n = t, this.#r = (e) => {
			var t = K;
			t.b = this, t.f |= 128, n(e);
		}, this.parent = K.b, this.transform_error = r ?? this.parent?.transform_error ?? ((e) => e), this.#i = go(() => {
			if (j) {
				let e = pe(this.#t);
				if (ue(), e.startsWith("[?")) {
					let t = JSON.parse(e.slice(2));
					this.#d(t);
				} else this.#u();
			} else this.#m();
		}, _d), j && (this.#e = M);
	}
	#u() {
		var e = j;
		try {
			this.#a = _o(() => this.#r(this.#e));
		} catch (t) {
			e && oe(!0), this.error(t);
		}
	}
	#d(e) {
		let t = nd(() => this.#n.failed), { reset: n, invoke_onerror: r } = this.#f(e);
		nt(r), t && (this.#s = _o(() => {
			t(this.#e, () => e, () => n);
		}));
	}
	#f(e) {
		var t = !1, n = !1;
		let r = () => {
			this.#p() || (t ? console.warn("https://svelte.dev/e/svelte_boundary_reset_noop") : (t = !0, n && function(e) {
				throw Error("https://svelte.dev/e/svelte_boundary_reset_onerror");
			}(), this.#s !== null && os(this.#s, () => {
				this.#s = null;
			}), this.#h(() => {
				this.#m();
			})));
		};
		return {
			reset: r,
			invoke_onerror: () => {
				if (!this.#p()) try {
					n = !0, this.#n.onerror?.(e, r), n = !1;
				} catch (e) {
					co(e, this.#i && this.#i.parent);
				}
			}
		};
	}
	#p() {
		return (this.#i.f & (g | v)) !== 0;
	}
	#m() {
		try {
			this.local_pending_count = 0, this.#a = _o(() => {
				this.#r(this.#e);
			}), cr.ensure();
		} catch (e) {
			this.error(e);
		}
	}
	defer_effect(e) {
		this.#l.push(e);
	}
	#h(e) {
		var t = K, n = G, r = ot;
		dc(this.#i), uc(this.#i), st(this.#i.ctx);
		try {
			return cr.ensure().with_view(e);
		} finally {
			dc(t), uc(n), st(r);
		}
	}
	is_ready(e) {
		return e.is_boundary_ready(this.#a);
	}
	reveal() {
		this.is_pending = !1, this.#o && os(this.#o, () => {
			this.#o = null;
		}), this.#c &&= (ga(this.#e, this.#c), null);
	}
	queue_effects(e) {
		for (let t of this.#l) P(t, p), e.push(t);
		this.#l.length = 0;
	}
	update_effect_pending(e) {}
	error(e) {
		throw e;
	}
};
function Z(e, t) {
	var n = t == null ? "" : typeof t == "object" ? `${t}` : t;
	n !== (e[te] ??= eo(e)) && (e[te] = n, e.nodeValue = `${n}`);
}
function tf(e, t) {
	return function(e, t) {
		var n = se;
		ce(!1);
		try {
			return nf(e, t);
		} finally {
			ce(n);
		}
	}(e, t);
}
function nf(e, { target: t, anchor: n, props: r = {}, events: i, context: a, intro: o = !0, transformError: s, renderer: c }) {
	var l = void 0, u = function(e) {
		cr.ensure();
		let t = lo(64 | b, e);
		return (e = {}) => new Promise((n) => {
			e.outro ? os(t, () => {
				is(t), n(void 0);
			}) : (is(t), n(void 0));
		});
	}(() => {
		var o = n ?? ha(t, ta());
		new ef(o, { pending: () => {} }, (t) => {
			ct({});
			var n = ot;
			if (a && (n.c = a), i && (r.$$events = i), j && md(t, null), l = e(t, r) || ut(), j && (K.nodes.end = M, M === null || da(M) !== 8 || eo(M) !== "]")) throw ae(), ie;
			lt();
		}, s);
		var u = c ? null : function(e) {
			var t = /* @__PURE__ */ new Set(), n = (n) => {
				for (var r = 0; r < n.length; r++) {
					var i = n[r];
					if (ms !== null && i === "reset") for (let t of [e, Node.prototype.getRootNode.call(e)]) Node.prototype.addEventListener.call(t, i, ms, !0);
					else if (!t.has(i)) {
						t.add(i);
						var a = id(i);
						for (let t of [e, document]) {
							var o = ld.get(t);
							o === void 0 && (o = /* @__PURE__ */ new Map(), ld.set(t, o));
							var s = o.get(i);
							s === void 0 ? (Node.prototype.addEventListener.call(t, i, fd, { passive: a }), o.set(i, 1)) : o.set(i, s + 1);
						}
					}
				}
			};
			return n(ay(fs)), ps.add(n), () => {
				for (var r of t) for (let t of [e, document]) {
					var i = ld.get(t), a = i.get(r);
					--a == 0 ? (Node.prototype.removeEventListener.call(t, r, fd), i.delete(r), i.size === 0 && ld.delete(t)) : i.set(r, a);
				}
				ps.delete(n);
			};
		}(t);
		return () => {
			if (u?.(), o !== n) {
				var e = ma(o);
				e && function(e, t) {
					return e.removeChild(t);
				}(e, o);
			}
		};
	});
	return rf.set(l, u), l;
}
var rf = /* @__PURE__ */ new WeakMap();
function af(e, t) {
	let n = rf.get(e);
	return n ? (rf.delete(e), n(t)) : Promise.resolve();
}
// node_modules/svelte/src/internal/client/dom/blocks/branches.js
var of = class {
	anchor;
	#e = /* @__PURE__ */ new Map();
	#t = /* @__PURE__ */ new Map();
	#n = /* @__PURE__ */ new Map();
	#r = /* @__PURE__ */ new Set();
	#i = !0;
	#a = null;
	#o = null;
	constructor(e, t = !0) {
		this.anchor = e, this.#i = t, this.#a = ft;
	}
	#s(e, t) {
		if (this.#e.has(t)) {
			if (e && t.is_skipped(e)) P(e, p), this.#c(t);
			else {
				var n = this.#e.get(t), r = this.#t.get(n);
				if (r) cs(r), this.#r.delete(n);
				else {
					var i = this.#n.get(n);
					i && (this.#t.set(n, i.effect), this.#n.delete(n), _a(pa(i.fragment)), ga(this.anchor, i.fragment), r = i.effect, r.f &= ~x, cs(r));
				}
				this.#c(t);
				for (let [e, t] of this.#t) {
					if (e === n || this.#r.has(e)) continue;
					let i = () => {
						if (Array.from(this.#e.values()).includes(e)) {
							var n = sa();
							us(t, n), t.f |= x, cs(t), ha(n, ta()), this.#n.set(e, {
								effect: t,
								fragment: n
							});
						} else is(t);
						this.#r.delete(e), this.#t.delete(e);
					};
					this.#i || !r ? (this.#r.add(e), os(t, i, !1)) : i();
				}
			}
		}
	}
	#c = (e) => {
		for (let t of this.#e.keys()) t !== e && t.linked || this.#e.delete(t);
		let t = Array.from(this.#e.values());
		for (let [e, n] of this.#n) t.includes(e) || (is(n.effect), this.#n.delete(e));
	};
	ensure(e, t) {
		var n = F, r = aa();
		if (t && !this.#t.has(e) && !this.#n.has(e)) {
			if (r) {
				var i = sa(), a = ta();
				ha(i, a);
				var o = _o(() => t(a));
				o.f |= x, n.unskip_new_effect(o), this.#n.set(e, {
					effect: o,
					fragment: i
				});
			} else this.#t.set(e, _o(() => t(this.anchor)));
		}
		if (this.#e.set(n, e), j && (this.anchor = M), r) {
			for (let [t, r] of this.#t) t === e ? n.unskip_effect(r) : n.skip_effect(r);
			for (let [t, r] of this.#n) t === e ? n.unskip_effect(r.effect) : n.skip_effect(r.effect);
			this.#o ??= this.#s.bind(this, K), n.oncommit(this.#o), n.ondiscard(this.#c);
		} else if (this.#s(null, n), n !== null && n.has_skipped_branches) {
			var s = this.#t.get(e);
			s !== void 0 && n.unskip_effect(s);
		}
	}
};
// node_modules/svelte/src/internal/client/dom/blocks/if.js
function Q(e, t, n = !1) {
	var r;
	j && (r = M, ue());
	var i = new of(e);
	function a(e, t) {
		if (j) {
			var n = pe(r);
			if (e !== parseInt(n.substring(1))) {
				var a = fe();
				le(a), i.anchor = a, oe(!1), i.ensure(e, t), oe(!0);
				return;
			}
		}
		i.ensure(e, t);
	}
	go(() => {
		var e = !1;
		t((t, n = 0) => {
			e = !0, a(n, t);
		}), e || a(-1, null);
	}, n ? y : 0);
}
// node_modules/svelte/src/internal/shared/attributes.js
function sf(e) {
	return typeof e == "object" ? function(e) {
		var t = [], n = /* @__PURE__ */ new Map();
		function r(e) {
			var r = t.length;
			if (t.push(e), !cf.test(e)) {
				var i = n.get(e);
				i ? i.push(r) : n.set(e, [r]);
			}
		}
		function i() {
			for (t.pop(); t[t.length - 1] === "";) t.pop();
		}
		function a(e) {
			if (e) {
				if (typeof e == "string" || typeof e == "number") {
					t.length && r(" ");
					for (var o of ("" + e).match(/[^ \t\n\r\f\v\u00a0\ufeff]+|[ \t\n\r\f\v\u00a0\ufeff]/g) || []) r(o);
				} else if (re(e)) for (var s = 0; s < e.length; s++) a(e[s]);
				else if (typeof e == "object") for (var c in e) {
					var l = e[c];
					if (l && c) a(c);
					else if (l === !1) for (var u of c.split(cf)) {
						var d = n.get(u);
						if (d) {
							n.delete(u);
							for (var f of d) f < t.length - 2 ? t[f] = t[f + 1] = "" : (i(), i());
						}
					}
				}
			}
		}
		return a(e), t.join("");
	}(e) : e ?? "";
}
var cf = /[ \t\n\r\f\v\u00a0\ufeff]+/;
function lf(e, t) {
	for (var n = 0; (n = e.indexOf(t, n)) >= 0;) {
		var r = n + t.length;
		if ((n === 0 || cf.test(e[n - 1])) && (r === e.length || cf.test(e[r]))) {
			if (r === e.length) return e.substring(0, n - 1);
			e = e.substring(0, n) + e.substring(r + 1);
		} else n = r;
	}
	return e;
}
function uf(e, t = !1) {
	var n = t ? " !important;" : ";", r = "";
	for (var i of Object.keys(e)) {
		var a = e[i];
		a != null && a !== "" && (r += " " + i + ": " + a + n);
	}
	return r;
}
function df(e) {
	return e[0] !== "-" || e[1] !== "-" ? e.toLowerCase() : e;
}
function ff(e) {
	var t = /* @__PURE__ */ new Set();
	for (let n of e.pending.values()) for (let r of n) t.add(e.items.get(r).e);
	return t;
}
function pf(e, t, n = !0) {
	for (var r = e.pending.size > 0 ? ff(e) : void 0, i = 0; i < t.length; i++) {
		var a = t[i];
		r?.has(a) ? (a.f |= x, us(a, sa()), cs(a), a !== e.effect.last && (ip(e, a.prev, a.next), ip(e, e.effect.last, a), ip(e, a, null))) : is(t[i], n);
	}
}
function mf(e, t) {
	if (e.outrogroups !== null) {
		for (let n of e.outrogroups) if (n.pending.has(t) || n.done.has(t)) return !0;
	}
	return !1;
}
var hf = /* @__PURE__ */ new WeakMap(), gf = {};
function _f() {
	var e = hf.get(ft ?? gf);
	if (e) return e;
	var t = ta();
	return hf.set(ft ?? gf, t), t;
}
function ep(e, t, n, r, i, a = null) {
	var o = e, s = /* @__PURE__ */ new Map();
	if (t & 4) {
		var c = e;
		o = j ? le(/* @__PURE__ */ na(c)) : ha(c, ta());
	}
	j && ue();
	var l = null, u = /* @__PURE__ */ gt(() => {
		var e = n();
		return re(e) ? e : e == null ? [] : ay(e);
	}), d = /* @__PURE__ */ new Map(), f = 0;
	function p(e) {
		if (!(g.effect.f & 16384)) {
			if (g.pending.delete(e), f === 1) return;
			var n = J(u);
			g.fallback = l, function(e, t, n, r, i) {
				var a = !!(r & 8), o = t.length, s = e.items, c = tp(e.effect.first), l, u = null, d, f = [], p = [], m, h, g, _;
				if (a) for (_ = 0; _ < o; _ += 1) m = t[_], h = i(m, _), (g = s.get(h).e).f & 268435456 || (g.nodes?.a?.measure(), (d ??= /* @__PURE__ */ new Set()).add(g));
				for (_ = 0; _ < o; _ += 1) {
					if (m = t[_], h = i(m, _), g = s.get(h).e, e.outrogroups !== null) for (let t of e.outrogroups) t.pending.delete(g), t.done.delete(g);
					if (g.f & 8192 && (cs(g), a && (g.nodes?.a?.unfix(), (d ??= /* @__PURE__ */ new Set()).delete(g))), g.f & 268435456) {
						if (g.f ^= x, a && g.nodes?.a?.unfix(), g === c) rp(g, null, n), cs(g);
						else {
							var v = u ? u.next : c;
							g === e.effect.last && (e.effect.last = g.prev), g.prev && (g.prev.next = g.next), g.next && (g.next.prev = g.prev), ip(e, u, g), ip(e, g, v), rp(g, v, n), cs(g), u = g, f = [], p = [], c = tp(u.next);
							continue;
						}
					}
					if (g !== c) {
						if (l !== void 0 && l.has(g)) {
							if (f.length < p.length) {
								var y = p[0], b;
								u = y.prev;
								var S = f[0], C = f[f.length - 1];
								for (b = 0; b < f.length; b += 1) rp(f[b], y, n);
								for (b = 0; b < p.length; b += 1) l.delete(p[b]);
								ip(e, S.prev, C.next), ip(e, u, S), ip(e, C, y), c = y, u = C, --_, f = [], p = [];
							} else l.delete(g), rp(g, c, n), ip(e, g.prev, g.next), ip(e, g, u === null ? e.effect.first : u.next), ip(e, u, g), u = g;
							continue;
						}
						for (f = [], p = []; c !== null && c !== g;) (l ??= /* @__PURE__ */ new Set()).add(c), p.push(c), c = tp(c.next);
						if (c === null) continue;
					}
					g.f & 268435456 || f.push(g), u = g, c = tp(g.next);
				}
				if (e.outrogroups !== null) {
					for (let t of e.outrogroups) t.pending.size === 0 && (pf(e, ay(t.done)), e.outrogroups?.delete(t));
					e.outrogroups.size === 0 && (e.outrogroups = null);
				}
				if (c !== null || l !== void 0) {
					var w = [];
					if (l !== void 0) for (g of l) g.f & 8192 || w.push(g);
					for (; c !== null;) !(c.f & 268443648) && c !== e.fallback && w.push(c), c = tp(c.next);
					var T = w.length;
					if (T > 0) {
						var E = r & 4 && o === 0 ? n : null;
						if (a) {
							for (_ = 0; _ < T; _ += 1) {
								var D = w[_].nodes?.a;
								D?.measure(), D?.capture_size();
							}
							for (_ = 0; _ < T; _ += 1) w[_].nodes?.a?.set_position();
							for (_ = 0; _ < T; _ += 1) w[_].nodes?.a?.set_transform();
						}
						(
						// node_modules/svelte/src/internal/client/dom/blocks/each.js
						function(e, t, n) {
							for (var r = [], i = t.length, a, o = 0; o < i; o++) {
								let n = t[o];
								os(n, () => {
									if (a) {
										if (a.pending.delete(n), a.done.add(n), a.pending.size === 0) {
											var t = e.outrogroups;
											pf(e, ay(a.done)), t.delete(a), t.size === 0 && (e.outrogroups = null);
										}
									} else r.push(n);
								}, !1);
							}
							if (r.length === i) {
								var s = n !== null && e.pending.size === 0;
								if (s) {
									var c = n, l = ma(c);
									(function(e) {
										e.textContent = "";
									})(l), ha(l, c), e.items.clear();
								}
								pf(e, t, !s);
							} else {
								a = {
									pending: new Set(t),
									done: new Set(r)
								};
								for (let e of r) a.pending.delete(e);
								(e.outrogroups ??= /* @__PURE__ */ new Set()).add(a);
							}
						})(e, w, E);
					}
				}
				a && nt(() => {
					if (d !== void 0) for (g of d) g.nodes?.a?.apply();
				});
			}(g, n, o, t, r), l !== null && (n.length === 0 ? l.f & 268435456 ? (l.f ^= x, rp(l, null, o)) : cs(l) : os(l, () => {
				l = null;
			})), h();
		}
	}
	function m(e) {
		g.pending.delete(e), g.effect.f & 16384 || h();
	}
	function h() {
		for (var e, t = g.effect.last; t !== null;) {
			var n = t.prev;
			if (t.f & 32 && t !== l) {
				if (!(t.f & 268435456)) break;
				!(e ??= ff(g)).has(t) && !mf(g, t) && is(t);
			}
			t = n;
		}
	}
	var g = {
		effect: go(() => {
			var e = ++f === 1, c = J(u), h = c.length;
			let g = !1;
			j && pe(o) === "[!" != (h === 0) && (o = fe(), le(o), oe(!1), g = !0);
			for (var _ = /* @__PURE__ */ new Set(), v = F, y = aa() || !1, b = 0; b < h; b += 1) {
				j && da(M) === 8 && eo(M) === "]" && (o = M, g = !0, oe(!1));
				var S = c[b], C = r(S, b), w = e ? null : s.get(C);
				w ? (w.v && ci(w.v, S), w.i && ci(w.i, b), y && v.unskip_effect(w.e)) : (w = np(s, e ? o : _f(), S, C, b, i, t, n), e || (w.e.f |= x), y && v.unskip_new_effect(w.e), s.set(C, w)), _.add(C);
			}
			if (h === 0 && a && !l && (e ? l = _o(() => a(o)) : (l = _o(() => a(_f())), l.f |= x, y && v.unskip_new_effect(l))), y && l !== null && (h === 0 ? v.unskip_effect(l) : v.skip_effect(l)), h > _.size && function(e) {
				throw Error("https://svelte.dev/e/each_key_duplicate");
			}({
				a: "",
				b: "",
				value: ""
			}), j && h > 0 && le(fe()), !e || y) {
				if (d.set(v, _), y) {
					if (s.size !== _.size) for (let [e, t] of s) _.has(e) || v.skip_effect(t.e);
					v.oncommit(p), v.ondiscard(m);
				} else if (p(v), v !== null && v.has_skipped_branches) {
					for (let e of _) {
						var T = s.get(e);
						T !== void 0 && v.unskip_effect(T.e);
					}
					h === 0 && l !== null && v.unskip_effect(l);
				}
			}
			g && oe(!0), J(u);
		}),
		flags: t,
		items: s,
		pending: d,
		outrogroups: null,
		fallback: l
	};
	j && (o = M);
}
function tp(e) {
	for (; e !== null && !(e.f & 32);) e = e.next;
	return e;
}
function np(e, t, n, r, i, a, o, s) {
	var c = o & 1 ? o & 16 ? ii(n) : /* @__PURE__ */ ai(n, !1, !1) : null, l = o & 2 ? ii(i) : null;
	return {
		v: c,
		i: l,
		e: _o(() => (a(t, c ?? n, l ?? i, s), () => {
			e.delete(r);
		}))
	};
}
function rp(e, t, n) {
	if (e.nodes) for (var r = e.nodes.start, i = e.nodes.end, a = t && !(t.f & 268435456) ? t.nodes.start : n; r !== null;) {
		var o = /* @__PURE__ */ ra(r);
		if (ga(a, r), r === i) return;
		r = o;
	}
}
function ip(e, t, n) {
	t === null ? e.effect.first = n : t.next = n, n === null ? e.effect.last = t : n.prev = t;
}
// node_modules/svelte/src/internal/client/dom/css.js
function ap(e, t) {
	mo(() => {
		e = K?.parent?.nodes?.start ?? e;
		var n = e.getRootNode(), r = n.host ? n : n.head ?? n.ownerDocument.head;
		if (!r.querySelector("#" + t.hash)) {
			let e = oa("style");
			e.id = t.hash, e.textContent = t.code, ha(r, e);
		}
	});
}
// node_modules/svelte/src/internal/client/dom/elements/class.js
function op(e, t, n, r, i, a) {
	var o = e[ee];
	if (j || o !== n || o === void 0) {
		var s = function(e, t, n) {
			var r = e == null ? "" : "" + e;
			if (t && (r = r ? r + " " + t : t), n) for (var i of Object.keys(n)) n[i] ? r = r ? r + " " + i : i : r.length && (r = lf(r, i));
			return r === "" ? null : r;
		}(n, r, a);
		j && s === to(e, "class") || (s == null ? no(e, "class") : t ? e.className = s : la(e, "class", s)), e[ee] = n;
	} else if (a && i !== a) for (var c in a) {
		var l = !!a[c];
		(i == null || l !== !!i[c]) && oo(e, c, l);
	}
	return a;
}
// node_modules/svelte/src/internal/client/dom/elements/style.js
function sp(e, t = {}, n, r) {
	for (var i in n) {
		var a = n[i];
		t[i] !== a && (n[i] == null ? ao(e, i) : io(e, i, a, r));
	}
}
function cp(e, t, n, r) {
	var i = e[k];
	if (j || i !== t) {
		var a = function(e, t) {
			if (t) {
				var n = "", r, i;
				if (Array.isArray(t) ? (r = t[0], i = t[1]) : r = t, e) {
					e = String(e).trim();
					var a = !1, o = 0, s = [];
					r && s.push(...Object.keys(r).map(df)), i && s.push(...Object.keys(i).map(df));
					var c = 0, l = "", u = null;
					let t = e.length;
					for (var d = 0; d <= t; d++) {
						var f = e[d];
						if (a) a === f && (a = !1);
						else if (f === "/" && e[d + 1] === "*") {
							var p = e.indexOf("*/", d + 2);
							if (p === -1) break;
							l += e.slice(c, d), d = p + 1, c = d + 1;
						} else f === "\"" || f === "'" ? a = f : f === "(" ? o++ : f === ")" ? o-- : o === 0 && (f === ":" && u === null ? u = df((l + e.slice(c, d)).trim()) : (f === ";" || d === t) && (u !== null && !s.includes(u) && (l += e.slice(c, d), n += " " + l.trim() + ";"), c = d + 1, l = "", u = null));
					}
				}
				return r && (n += uf(r)), i && (n += uf(i, !0)), (n = n.trim()) === "" ? null : n;
			}
			return e == null ? null : String(e);
		}(t, r);
		j && a === to(e, "style") || (a == null ? no(e, "style") : function(e, t) {
			e.style.cssText = t;
		}(e, a)), e[k] = t;
	} else r && (Array.isArray(r) ? (sp(e, n?.[0], r[0]), sp(e, n?.[1], r[1], "important")) : sp(e, n, r));
	return r;
}
// node_modules/svelte/src/internal/client/dom/elements/bindings/select.js
function lp(e, t) {
	t ? ro(e, "selected") || la(e, "selected", "") : no(e, "selected");
}
function up(e, t, n = !1) {
	if (e.multiple) {
		if (t == null) return;
		if (!re(t)) return console.warn("https://svelte.dev/e/select_multiple_invalid_value"), void 0;
		for (var r of e.options) r.selected = rc(t, pp(r));
	} else {
		for (r of e.options) if (pi(pp(r), t)) {
			e.size > 1 && !r.selected ? e.selectedIndex = r.index : r.selected = !0;
			return;
		}
		n && t === void 0 || (e.selectedIndex = -1);
	}
}
function dp(e) {
	var t = new MutationObserver((t) => {
		t.every(mp) || ("__defaultValue" in e && function(e, t) {
			var n = e.__defaultValue, r = e.multiple, i = r ? n ?? [] : null;
			if (!r || re(i)) {
				e.selectedIndex;
				for (var a of e.options) {
					var o = pp(a);
					lp(a, r ? rc(i, o) : pi(o, n));
				}
			}
		}(e, !1), "__value" in e && up(e, e.__value));
	});
	t.observe(e, {
		childList: !0,
		subtree: !0,
		attributes: !0,
		attributeFilter: ["value"]
	}), uo(() => {
		t.disconnect();
	});
}
function fp(e, t, n = t) {
	var r = /* @__PURE__ */ new WeakSet(), i = !0;
	nc(e, "change", (t) => {
		var i = t ? "[selected]" : ":checked", a;
		if (e.multiple) a = [].map.call(e.querySelectorAll(i), pp);
		else {
			var o = e.querySelector(i) ?? e.querySelector("option:not([disabled])");
			a = o && pp(o);
		}
		n(a), e.__value = a, F !== null && r.add(F);
	}), mo(() => {
		var a = t();
		if (e === document.activeElement && r.has(pn)) {
			if (e.multiple && re(a)) for (let e = 0; e < a.length; e++) a[e];
		} else {
			if (up(e, a, i), i && a === void 0) {
				var o = e.querySelector(":checked");
				o !== null && (a = pp(o), n(a));
			}
			e.__value = a, i = !1;
		}
	});
}
function pp(e) {
	return "__value" in e ? e.__value : e.value;
}
function mp(e) {
	if (e.target.closest("selectedcontent") !== null) return !0;
	if (e.type === "childList") {
		var t = [...e.addedNodes, ...e.removedNodes];
		return t.length > 0 && t.every((e) => e.nodeName === "SELECTEDCONTENT");
	}
	return !1;
}
// node_modules/svelte/src/internal/client/dom/elements/attributes.js
var hp = Symbol("is custom element"), gp = Symbol("is html"), _p = e ? "link" : "LINK";
function em(e) {
	if (j) {
		var t = !1, n = () => {
			if (!t) {
				if (t = !0, ro(e, "value")) {
					var n = e.value, r = /^(email|number|password|search|tel|text|url)$/.test(e.type);
					r && (e.value = n), rm(e, "value", null), r || (e.value = n);
				}
				if (ro(e, "checked")) {
					var i = e.checked;
					rm(e, "checked", null), e.checked = i;
				}
			}
		};
		e[ne] = n, nt(n), _s();
	}
}
function $(e, t, n) {
	var r = im(e);
	t in r && r[t] === n || (r[t] = n, e[t] = n);
}
function tm(e, t) {
	var n = im(e);
	n.value === (n.value = t ?? void 0) || ft == null && typeof t == "string" && e.value === t || function(e, t) {
		t == null && typeof e.value == "number" ? e.removeAttribute("value") : e.value = t ?? "";
	}(e, t);
}
function nm(e, t) {
	var n = im(e);
	n.checked !== (n.checked = t ?? void 0) && (e.checked = t);
}
function rm(e, t, n, r) {
	var i = im(e);
	if (!(j && (i[t] = to(e, t), t === "src" || t === "srcset" || t === "href" && fa(e) === _p))) {
		var a = i[t];
		a !== (i[t] = n) && (n == null ? no(e, t) : typeof n != "string" && function(e) {
			var t = to(e, "is"), n = t || fa(e), r = am.get(n);
			if (r) return r;
			r = /* @__PURE__ */ new Set(), customElements && (t || n.includes("-")) && !customElements.get(t || n.toLowerCase()) || am.set(n, r);
			for (var i, a = e, s = Element.prototype; s !== a;) {
				for (var c in i = o(a)) i[c].set && c !== "innerHTML" && c !== "textContent" && c !== "innerText" && r.add(c);
				a = l(a);
			}
			return r;
		}(e).has(t) ? e[t] = n : (!j || typeof n != "number" && typeof n != "boolean" || a !== String(n)) && la(e, t, n));
	}
}
function im(e) {
	return e[O] ??= {
		[hp]: fa(e).includes("-"),
		[gp]: ft == null && e.namespaceURI === "http://www.w3.org/1999/xhtml"
	};
}
var am = /* @__PURE__ */ new Map();
// node_modules/svelte/src/internal/client/dom/elements/bindings/input.js
function om(e, t, n = t) {
	var r = /* @__PURE__ */ new WeakSet();
	nc(e, "input", async (i) => {
		var a = i ? e.defaultValue : e.value;
		if (a = cm(e) ? lm(a) : a, n(a), F !== null && r.add(F), await gu(), a !== (a = t())) {
			var o = e.selectionStart, s = e.selectionEnd, c = e.value.length;
			if (e.value = a ?? "", s !== null) {
				var l = e.value.length;
				o === s && s === c && l > c ? (e.selectionStart = l, e.selectionEnd = l) : (e.selectionStart = o, e.selectionEnd = Math.min(s, l));
			}
		}
	}), (j && e.defaultValue !== e.value || nd(t) == null && e.value) && (n(cm(e) ? lm(e.value) : e.value), F !== null && r.add(F)), ho(() => {
		var n = t();
		e === document.activeElement && r.has(pn) || cm(e) && n === lm(e.value) || (e.type !== "date" || n || e.value) && n !== e.value && (e.value = n ?? "");
	});
}
function sm(e, t, n = t) {
	nc(e, "change", (t) => {
		n(t ? e.defaultChecked : e.checked);
	}), (j && e.defaultChecked !== e.checked || nd(t) == null) && n(e.checked), ho(() => {
		e.checked = !!t();
	});
}
function cm(e) {
	var t = e.type;
	return t === "number" || t === "range";
}
function lm(e) {
	return e === "" ? null : +e;
}
// node_modules/svelte/src/index-client.js
function um(e) {
	ot === null && (
	// node_modules/svelte/src/internal/shared/errors.js
	function(e) {
		throw Error("https://svelte.dev/e/lifecycle_outside_component");
	})({ name: "onMount" }), function(e) {
		{
			let e = "$effect";
			K === null && (G === null && function(e) {
				throw Error("https://svelte.dev/e/effect_orphan");
			}({ rune: e }), function(e) {
				throw Error("https://svelte.dev/e/effect_in_unowned_derived");
			}()), ic && function(e) {
				throw Error("https://svelte.dev/e/effect_in_teardown");
			}({ rune: e });
		}
		var t = K.f;
		if (!G && t & 32 && ot !== null && !ot.i) {
			var n = ot;
			(n.e ??= []).push(e);
		} else return fo(e);
	}(() => {
		let t = nd(e);
		if (typeof t == "function") return t;
	});
}
// node_modules/svelte/src/internal/disclose-version.js
(function() {
	if (mi === void 0) {
		mi = window, hi = document;
		var e = Element.prototype, t = Node.prototype, n = Text.prototype;
		gi = a(t, "firstChild").get, _i = a(t, "nextSibling").get, u(e) && (e[ee] = void 0, e[O] = null, e[k] = void 0, e.__e = void 0), u(n) && (n[te] = void 0);
	}
})(), typeof window < "u" && ((globalThis.__svelte ??= {}).v ??= /* @__PURE__ */ new Set()).add("5");
// src/lib/api.ts
async function dm(e, t, n = {}, r) {
	return await e.network.json(`tools/${t}`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(n),
		signal: r
	});
}
function fm(e) {
	return e instanceof Error ? e.message : typeof e == "string" ? e : e && typeof e == "object" && "message" in e ? String(e.message) : String(e);
}
function pm(e) {
	switch (e) {
		case "idle_0mb_vram": return "Idle · 0 MB VRAM";
		case "loaded": return "Active Worker";
		case "downloading": return "Preparing Models";
		case "error": return "Error";
		default: return e;
	}
}
function mm(e) {
	switch (e) {
		case "idle_0mb_vram": return "good";
		case "loaded":
		case "downloading": return "warn";
		case "error": return "bad";
		default: return "neutral";
	}
}
function hm(e) {
	switch (e) {
		case "resident_vram": return "Fits in VRAM";
		case "ok": return "Ready to Stream";
		case "no_direct_io": return "No O_DIRECT";
		case "slow_storage": return "Slow Storage";
		case "probe_failed": return "Probe Failed";
		default: return e;
	}
}
function gm(e) {
	switch (e) {
		case "resident_vram":
		case "ok": return "good";
		case "no_direct_io": return "warn";
		case "slow_storage":
		case "probe_failed": return "bad";
		default: return "neutral";
	}
}
function _m(e) {
	return e == null || !Number.isFinite(e) || e < 0 ? "—" : `${e >= 10 ? e.toFixed(1) : e.toFixed(2)} GiB`;
}
function eh(e) {
	return e == null || !Number.isFinite(e) || e < 0 ? "—" : e >= 1024 ? `${(e / 1024).toFixed(1)} GiB` : `${Math.round(e)} MiB`;
}
function th(e) {
	return e == null || !Number.isFinite(e) || e <= 0 ? "—" : e >= 1024 ? `${(e / 1024).toFixed(2)} GiB/s` : `${Math.round(e)} MiB/s`;
}
function nh(e) {
	if (!e || !Number.isFinite(e)) return "—";
	try {
		return (/* @__PURE__ */ new Date(e * 1e3)).toLocaleString();
	} catch {
		return String(e);
	}
}
function rh(e, t) {
	let n = e.replace(/[\\/]+$/, "");
	return n ? `${n}/${t}` : t;
}
function ih(e, t) {
	let n = rh(e, t);
	return `[[plugin]]
name = "layerstream"
args = ["--model", ${JSON.stringify(n)}]`;
}
// src/lib/theme.ts
function ah(e) {
	let t = e.tokens, n = {
		"--ls-bg": `var(--color-background, ${t.background || "#0f1115"})`,
		"--ls-fg": `var(--color-foreground, ${t.foreground || "#eef2f6"})`,
		"--ls-muted": "var(--color-muted-foreground, var(--color-fg-dim, #94a3b8))",
		"--ls-panel": `var(--color-panel, ${t.panel || "rgba(255,255,255,0.04)"})`,
		"--ls-panel-strong": `var(--color-panel-strong, ${t.panelStrong || "rgba(255,255,255,0.07)"})`,
		"--ls-border": `var(--color-border, ${t.border || "rgba(255,255,255,0.14)"})`,
		"--ls-border-soft": `var(--color-border-soft, ${t.borderSoft || "rgba(255,255,255,0.08)"})`,
		"--ls-accent": `var(--color-accent, ${t.accent || "#3b82f6"})`,
		"--ls-accent-ink": `var(--color-accent-ink, ${t.accentInk || "#ffffff"})`,
		"--ls-good": `var(--color-good, ${t.good || "#22c55e"})`,
		"--ls-warn": `var(--color-warn, ${t.warn || "#f59e0b"})`,
		"--ls-bad": `var(--color-bad, ${t.bad || "#ef4444"})`,
		"--ls-radius": `var(--radius, ${t.radius || "8px"})`,
		"--ls-radius-lg": `var(--radius-lg, ${t.radiusLarge || "12px"})`
	};
	return Object.entries(n).map(([e, t]) => `${e}: ${t}`).join("; ");
}
// src/lib/view-mode.ts
var oh = "layerstream.ui.viewMode", 
// src/components/HfGgufSearch.svelte
sh = /* @__PURE__ */ n("<span class=\"pill warn svelte-lmoeid\">Gated</span>"), ch = /* @__PURE__ */ n("<li class=\"hf-item svelte-lmoeid\"><div class=\"hf-meta svelte-lmoeid\"><code> </code> <span class=\"muted svelte-lmoeid\"> </span> <!></div> <button type=\"button\" class=\"btn svelte-lmoeid\">Analyze Quants</button></li>"), lh = /* @__PURE__ */ n("<ul class=\"hf-list svelte-lmoeid\"></ul>"), uh = /* @__PURE__ */ n("<div class=\"hf-panel svelte-lmoeid\" aria-label=\"Hugging Face Hub GGUF search\"><div class=\"hf-row svelte-lmoeid\"><input type=\"text\" aria-label=\"Search Hugging Face GGUF repositories\" placeholder=\"Search public GGUF repos (e.g. Qwen3, Llama-3.3, DeepSeek)…\" class=\"svelte-lmoeid\"/> <button type=\"button\" class=\"btn primary svelte-lmoeid\"> </button></div> <!></div>"), dh = /* @__PURE__ */ n("<div class=\"hf-box svelte-lmoeid\"><button type=\"button\" class=\"btn svelte-lmoeid\"> </button> <!></div>"), fh = {
	hash: "svelte-lmoeid",
	code: ".hf-box.svelte-lmoeid {display:grid;gap:8px;}.hf-panel.svelte-lmoeid {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);display:grid;gap:8px;padding:10px;}.hf-row.svelte-lmoeid {display:flex;flex-wrap:wrap;gap:8px;}input.svelte-lmoeid {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);flex:1 1 220px;font:inherit;font-size:0.85rem;min-width:0;padding:5px 9px;}input.svelte-lmoeid:focus-visible,\n  .btn.svelte-lmoeid:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}.hf-list.svelte-lmoeid {display:grid;gap:6px;list-style:none;margin:0;padding:0;}.hf-item.svelte-lmoeid {align-items:center;border-top:1px solid var(--ls-border-soft);display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;padding-top:6px;}.hf-meta.svelte-lmoeid {align-items:center;display:flex;flex-wrap:wrap;gap:8px;font-size:0.85rem;}.muted.svelte-lmoeid {color:var(--ls-muted);font-size:0.78rem;}.btn.svelte-lmoeid {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);cursor:pointer;font:inherit;font-size:0.78rem;justify-self:start;padding:4px 10px;}.btn.primary.svelte-lmoeid {background:var(--ls-accent);border-color:var(--ls-accent);color:var(--ls-accent-ink);}.btn.svelte-lmoeid:disabled {cursor:not-allowed;opacity:0.55;}.pill.warn.svelte-lmoeid {border:1px solid var(--ls-warn);border-radius:999px;color:var(--ls-warn);font-size:0.78rem;padding:1px 7px;}"
};
hs(["click", "keydown"]);
// src/components/AdvisorTab.svelte
var ph = /* @__PURE__ */ n("<button type=\"button\" class=\"chip svelte-mhd6gp\"> </button>"), mh = /* @__PURE__ */ n("<div class=\"peek svelte-mhd6gp\"><strong>256 KiB Remote Header Peek:</strong> <code> </code></div>"), hh = /* @__PURE__ */ n("<span class=\"pill good svelte-mhd6gp\">Recommended</span>"), gh = /* @__PURE__ */ n("<tr><td class=\"svelte-mhd6gp\"><div class=\"quant-cell svelte-mhd6gp\"><strong> </strong> <!></div> <div class=\"mono-sub svelte-mhd6gp\"> <!></div></td><td class=\"nowrap svelte-mhd6gp\"> </td><td class=\"svelte-mhd6gp\"><div class=\"split-bar svelte-mhd6gp\"><div class=\"split-resident svelte-mhd6gp\"></div></div> <div class=\"mono-sub nowrap svelte-mhd6gp\"> </div></td><td class=\"nowrap svelte-mhd6gp\"><div> </div> <div class=\"mono-sub svelte-mhd6gp\"> </div></td><td class=\"nowrap svelte-mhd6gp\"><span> </span></td><td class=\"nowrap svelte-mhd6gp\"><div class=\"row-actions svelte-mhd6gp\"><button type=\"button\" class=\"btn primary small-btn svelte-mhd6gp\"> </button> <button type=\"button\" class=\"btn small-btn svelte-mhd6gp\">Copy TOML</button> <button type=\"button\" class=\"btn small-btn svelte-mhd6gp\">Inspect</button></div></td></tr>"), _h = /* @__PURE__ */ n("<div class=\"summary-bar svelte-mhd6gp\"><span><strong> </strong></span> <span> </span> <span> </span> <span> </span></div> <!> <div class=\"table-wrap svelte-mhd6gp\"><table class=\"svelte-mhd6gp\"><thead><tr><th class=\"svelte-mhd6gp\">Quant</th><th class=\"svelte-mhd6gp\">Size</th><th class=\"svelte-mhd6gp\">VRAM Resident vs Streamed</th><th class=\"svelte-mhd6gp\">Est. Speed</th><th class=\"svelte-mhd6gp\">Verdict</th><th class=\"svelte-mhd6gp\">Actions</th></tr></thead><tbody></tbody></table></div>", 1), eg = /* @__PURE__ */ n("<span class=\"pill good svelte-mhd6gp\"> <!></span>"), tg = /* @__PURE__ */ n("<span class=\"pill good svelte-mhd6gp\"> </span>"), ng = /* @__PURE__ */ n("<span class=\"pill warn svelte-mhd6gp\">Hybrid-SSM (n_rs_seq rollback)</span>"), rg = /* @__PURE__ */ n("<div class=\"peek svelte-mhd6gp\"><code> </code></div>"), ig = /* @__PURE__ */ n("<div class=\"inspect-card svelte-mhd6gp\"><div class=\"badges svelte-mhd6gp\"><span class=\"pill neutral svelte-mhd6gp\"> </span> <span class=\"pill neutral svelte-mhd6gp\"> </span> <!> <!> <!></div> <!> <dl class=\"kv-grid svelte-mhd6gp\"><div><dt class=\"svelte-mhd6gp\">Name</dt> <dd class=\"svelte-mhd6gp\"> </dd></div> <div><dt class=\"svelte-mhd6gp\">Layers</dt> <dd class=\"svelte-mhd6gp\"> </dd></div> <div><dt class=\"svelte-mhd6gp\">Context Length</dt> <dd class=\"svelte-mhd6gp\"> </dd></div> <div><dt class=\"svelte-mhd6gp\">Embedding Dim</dt> <dd class=\"svelte-mhd6gp\"> </dd></div> <div><dt class=\"svelte-mhd6gp\">Tensors / Metadata KV</dt> <dd class=\"svelte-mhd6gp\"> </dd></div> <div><dt class=\"svelte-mhd6gp\">External Draft Advice</dt> <dd class=\"svelte-mhd6gp\"> </dd></div></dl></div>"), ag = /* @__PURE__ */ n("<div class=\"advisor svelte-mhd6gp\"><section class=\"panel svelte-mhd6gp\"><h2 class=\"svelte-mhd6gp\">Hugging Face Quant Advisor</h2> <p class=\"sub svelte-mhd6gp\">Rank every GGUF quantization in a repository against your host GPU VRAM and NVMe speed before\n      downloading a single gigabyte.</p> <!> <form class=\"form svelte-mhd6gp\"><div class=\"row-grow svelte-mhd6gp\"><label class=\"field grow svelte-mhd6gp\"><span>Hugging Face Repository</span> <input type=\"text\" placeholder=\"Qwen/Qwen2.5-14B-Instruct-GGUF\" required=\"\" class=\"svelte-mhd6gp\"/></label> <label class=\"field small svelte-mhd6gp\"><span>Revision</span> <input type=\"text\" placeholder=\"main\" class=\"svelte-mhd6gp\"/></label></div> <div class=\"quick-picks svelte-mhd6gp\" aria-label=\"Example repositories\"><span class=\"quick-label svelte-mhd6gp\">Examples:</span> <!></div> <div class=\"row-grow svelte-mhd6gp\"><label class=\"field small svelte-mhd6gp\"><span>Free VRAM Override (GiB)</span> <input type=\"number\" min=\"0.5\" step=\"any\" placeholder=\"auto probe\" class=\"svelte-mhd6gp\"/></label> <label class=\"field small svelte-mhd6gp\"><span>NVMe Override (MiB/s)</span> <input type=\"number\" min=\"10\" step=\"any\" placeholder=\"auto probe\" class=\"svelte-mhd6gp\"/></label></div> <div class=\"actions svelte-mhd6gp\"><label class=\"check svelte-mhd6gp\"><input type=\"checkbox\" class=\"svelte-mhd6gp\"/> <span>Conservative 1-tok/sweep (no draft model)</span></label> <button type=\"submit\" class=\"btn primary svelte-mhd6gp\"> </button></div></form> <!></section> <section class=\"panel svelte-mhd6gp\"><h2 class=\"svelte-mhd6gp\">GGUF Header Inspector (~256 KiB Range Read)</h2> <p class=\"sub svelte-mhd6gp\">Inspect architecture, MoE experts, hybrid-SSM state, and built-in MTP speculation heads on\n      any local file or <code>hf://org/repo:file.gguf</code> URI without downloading weights.</p> <form class=\"inspect-form svelte-mhd6gp\"><input type=\"text\" aria-label=\"GGUF path or hf:// URI\" placeholder=\"hf://org/repo:model-Q4_K_M.gguf or /path/to/model.gguf\" required=\"\" class=\"svelte-mhd6gp\"/> <button type=\"submit\" class=\"btn primary svelte-mhd6gp\"> </button></form> <!></section></div>"), og = {
	hash: "svelte-mhd6gp",
	code: ".advisor.svelte-mhd6gp {display:grid;gap:14px;}.panel.svelte-mhd6gp {background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius-lg);display:grid;gap:12px;padding:14px 16px;}h2.svelte-mhd6gp {font-size:1rem;font-weight:600;margin:0;}.sub.svelte-mhd6gp {color:var(--ls-muted);font-size:0.85rem;margin:0;}.form.svelte-mhd6gp {display:grid;gap:10px;}.row-grow.svelte-mhd6gp {align-items:end;display:flex;flex-wrap:wrap;gap:10px;}.field.svelte-mhd6gp {display:grid;font-size:0.85rem;gap:4px;}.field.grow.svelte-mhd6gp {flex:2 1 260px;}.field.small.svelte-mhd6gp {flex:1 1 150px;}.check.svelte-mhd6gp {align-items:center;display:flex;font-size:0.85rem;gap:6px;padding:6px 0;}input[type=\"text\"].svelte-mhd6gp,\n  input[type=\"number\"].svelte-mhd6gp {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);font:inherit;font-size:0.85rem;min-width:0;padding:6px 10px;}.inspect-form.svelte-mhd6gp {display:flex;flex-wrap:wrap;gap:8px;}.inspect-form.svelte-mhd6gp input:where(.svelte-mhd6gp) {flex:1 1 280px;}.quick-picks.svelte-mhd6gp {align-items:center;display:flex;flex-wrap:wrap;gap:6px;}.quick-label.svelte-mhd6gp {color:var(--ls-muted);font-size:0.78rem;}.chip.svelte-mhd6gp {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:999px;color:var(--ls-muted);cursor:pointer;font:inherit;font-size:0.78rem;padding:3px 10px;}.chip.svelte-mhd6gp:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}.actions.svelte-mhd6gp {align-items:center;display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;}.row-actions.svelte-mhd6gp {display:flex;flex-wrap:nowrap;gap:6px;}.nowrap.svelte-mhd6gp {white-space:nowrap;}.btn.svelte-mhd6gp {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);cursor:pointer;font:inherit;font-size:0.85rem;padding:6px 12px;}.btn.primary.svelte-mhd6gp {background:var(--ls-accent);border-color:var(--ls-accent);color:var(--ls-accent-ink);}.btn.small-btn.svelte-mhd6gp {font-size:0.78rem;padding:4px 8px;}input.svelte-mhd6gp:focus-visible,\n  .btn.svelte-mhd6gp:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}.btn.svelte-mhd6gp:disabled {cursor:not-allowed;opacity:0.6;}.btn.primary.svelte-mhd6gp:disabled {background:var(--ls-panel-strong);border-color:var(--ls-border);color:var(--ls-muted);opacity:0.65;}.summary-bar.svelte-mhd6gp {background:var(--ls-panel);border:1px solid var(--ls-border-soft);border-radius:var(--ls-radius);display:flex;flex-wrap:wrap;font-size:0.85rem;gap:14px;padding:8px 12px;}.peek.svelte-mhd6gp {background:var(--ls-panel);border-left:3px solid var(--ls-accent);border-radius:var(--ls-radius);font-size:0.85rem;padding:8px 10px;word-break:break-word;}.table-wrap.svelte-mhd6gp {overflow-x:auto;}table.svelte-mhd6gp {border-collapse:collapse;font-size:0.85rem;min-width:680px;width:100%;}th.svelte-mhd6gp,\n  td.svelte-mhd6gp {border-bottom:1px solid var(--ls-border-soft);padding:10px;text-align:left;vertical-align:top;}th.svelte-mhd6gp {color:var(--ls-muted);font-size:0.78rem;font-weight:600;letter-spacing:0.03em;text-transform:uppercase;}tr.recommended.svelte-mhd6gp td:where(.svelte-mhd6gp) {background:var(--ls-panel);}.quant-cell.svelte-mhd6gp {align-items:center;display:flex;flex-wrap:wrap;gap:6px;}.mono-sub.svelte-mhd6gp {color:var(--ls-muted);font-family:monospace;font-size:0.78rem;word-break:break-all;}.split-bar.svelte-mhd6gp {background:var(--ls-panel);border:1px solid var(--ls-border-soft);border-radius:999px;height:8px;margin-bottom:4px;min-width:110px;overflow:hidden;}.split-resident.svelte-mhd6gp {background:var(--ls-good);height:100%;width:var(--pct, 0%);}.pill.svelte-mhd6gp {border:1px solid var(--ls-border);border-radius:999px;display:inline-flex;font-size:0.78rem;font-weight:600;padding:2px 8px;white-space:nowrap;}.pill.good.svelte-mhd6gp {border-color:var(--ls-good);color:var(--ls-good);}.pill.warn.svelte-mhd6gp {border-color:var(--ls-warn);color:var(--ls-warn);}.pill.bad.svelte-mhd6gp {border-color:var(--ls-bad);color:var(--ls-bad);}.pill.neutral.svelte-mhd6gp {border-color:var(--ls-border);color:var(--ls-muted);}.inspect-card.svelte-mhd6gp {display:grid;gap:10px;}.badges.svelte-mhd6gp {display:flex;flex-wrap:wrap;gap:6px;}.kv-grid.svelte-mhd6gp {display:grid;gap:10px 14px;grid-template-columns:repeat(auto-fit, minmax(260px, 1fr));margin:0;}dt.svelte-mhd6gp {color:var(--ls-muted);font-size:0.78rem;font-weight:600;}dd.svelte-mhd6gp {font-size:0.85rem;margin:2px 0 0;}"
};
hs(["click"]);
// src/components/CacheTab.svelte
var sg = /* @__PURE__ */ n("<span class=\"pill warn svelte-1q0kc7b\"> </span>"), cg = /* @__PURE__ */ n("<span class=\"pill neutral svelte-1q0kc7b\"> </span> <!>", 1), lg = /* @__PURE__ */ n("<p class=\"empty svelte-1q0kc7b\">Loading cache inventory…</p>"), ug = /* @__PURE__ */ n("<p class=\"empty svelte-1q0kc7b\">No cached <code>.gguf</code> files found in this directory.</p>"), dg = /* @__PURE__ */ n("<span class=\"pill good svelte-1q0kc7b\">Active</span>"), fg = /* @__PURE__ */ n("<span class=\"pill neutral svelte-1q0kc7b\">Cached</span>"), pg = /* @__PURE__ */ n("<div class=\"action-row svelte-1q0kc7b\"><button type=\"button\" class=\"btn danger svelte-1q0kc7b\">Confirm Delete</button> <button type=\"button\" class=\"btn svelte-1q0kc7b\">Cancel</button></div>"), mg = /* @__PURE__ */ n("<button type=\"button\" class=\"btn primary svelte-1q0kc7b\"> </button>"), hg = /* @__PURE__ */ n("<button type=\"button\" class=\"btn danger svelte-1q0kc7b\">Delete</button>"), gg = /* @__PURE__ */ n("<div class=\"action-row svelte-1q0kc7b\"><!> <button type=\"button\" class=\"btn svelte-1q0kc7b\">Inspect</button> <button type=\"button\" class=\"btn svelte-1q0kc7b\">Copy Path</button> <button type=\"button\" class=\"btn svelte-1q0kc7b\">Copy TOML</button> <!></div>"), _g = /* @__PURE__ */ n("<tr><td class=\"svelte-1q0kc7b\"><div class=\"filename svelte-1q0kc7b\"> </div> <div class=\"mono-sub svelte-1q0kc7b\"> </div></td><td class=\"nowrap svelte-1q0kc7b\"> </td><td class=\"nowrap svelte-1q0kc7b\"> </td><td class=\"nowrap svelte-1q0kc7b\"><!></td><td class=\"nowrap svelte-1q0kc7b\"><!></td></tr>"), e_ = /* @__PURE__ */ n("<div class=\"table-wrap svelte-1q0kc7b\"><table class=\"svelte-1q0kc7b\"><thead><tr><th class=\"svelte-1q0kc7b\">Artifact</th><th class=\"svelte-1q0kc7b\">Size</th><th class=\"svelte-1q0kc7b\">Modified</th><th class=\"svelte-1q0kc7b\">Status</th><th class=\"svelte-1q0kc7b\">Actions</th></tr></thead><tbody></tbody></table></div>"), t_ = /* @__PURE__ */ n("<section class=\"panel svelte-1q0kc7b\" aria-label=\"Cached GGUF artifacts\"><div class=\"panel-hdr svelte-1q0kc7b\"><div class=\"svelte-1q0kc7b\"><h2 class=\"svelte-1q0kc7b\">NVMe Model Cache</h2> <p class=\"sub svelte-1q0kc7b\">Cached Hugging Face GGUF artifacts in <code> </code>. Activate any\n        cached file immediately (0 MB idle VRAM), inspect its GGUF header, or reclaim NVMe space.</p></div> <div class=\"hdr-right svelte-1q0kc7b\"><!> <button type=\"button\" class=\"btn svelte-1q0kc7b\">Refresh Cache</button></div></div> <!></section>"), n_ = {
	hash: "svelte-1q0kc7b",
	code: ".panel.svelte-1q0kc7b {background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius-lg);display:grid;gap:12px;padding:14px 16px;}.panel-hdr.svelte-1q0kc7b {align-items:flex-start;display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;}.panel-hdr.svelte-1q0kc7b > div:where(.svelte-1q0kc7b):first-child {flex:1 1 320px;min-width:0;}.hdr-right.svelte-1q0kc7b {align-items:center;display:flex;flex-wrap:wrap;gap:8px;}h2.svelte-1q0kc7b {font-size:1rem;font-weight:600;margin:0 0 2px;}.sub.svelte-1q0kc7b {color:var(--ls-muted);font-size:0.85rem;margin:0;}.table-wrap.svelte-1q0kc7b {overflow-x:auto;}table.svelte-1q0kc7b {border-collapse:collapse;font-size:0.85rem;min-width:680px;width:100%;}.nowrap.svelte-1q0kc7b {white-space:nowrap;}th.svelte-1q0kc7b,\n  td.svelte-1q0kc7b {border-bottom:1px solid var(--ls-border-soft);padding:10px;text-align:left;vertical-align:top;}th.svelte-1q0kc7b {color:var(--ls-muted);font-size:0.78rem;font-weight:600;letter-spacing:0.03em;text-transform:uppercase;}.filename.svelte-1q0kc7b {font-weight:600;}.mono-sub.svelte-1q0kc7b {color:var(--ls-muted);font-family:monospace;font-size:0.78rem;word-break:break-all;}.action-row.svelte-1q0kc7b {display:flex;flex-wrap:nowrap;gap:6px;}.btn.svelte-1q0kc7b {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);cursor:pointer;font:inherit;font-size:0.78rem;padding:4px 8px;}.btn.primary.svelte-1q0kc7b {background:var(--ls-accent);border-color:var(--ls-accent);color:var(--ls-accent-ink);}.btn.danger.svelte-1q0kc7b {border-color:var(--ls-bad);color:var(--ls-bad);}.btn.svelte-1q0kc7b:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}.btn.svelte-1q0kc7b:disabled {cursor:not-allowed;opacity:0.5;}.pill.svelte-1q0kc7b {border:1px solid var(--ls-border);border-radius:999px;display:inline-flex;font-size:0.78rem;font-weight:600;padding:2px 8px;white-space:nowrap;}.pill.good.svelte-1q0kc7b {border-color:var(--ls-good);color:var(--ls-good);}.pill.warn.svelte-1q0kc7b {border-color:var(--ls-warn);color:var(--ls-warn);}.pill.neutral.svelte-1q0kc7b {border-color:var(--ls-border);color:var(--ls-muted);}.empty.svelte-1q0kc7b {color:var(--ls-muted);font-size:0.85rem;margin:0;}"
};
hs(["click"]);
// src/components/SetupChecklist.svelte
var r_ = /* @__PURE__ */ n("<div class=\"item svelte-jm17rt\"><div class=\"item-body svelte-jm17rt\"><strong class=\"svelte-jm17rt\">Register or pull your first GGUF model</strong> <p class=\"svelte-jm17rt\">Use <strong class=\"svelte-jm17rt\">Model Advisor</strong> to search Hugging Face, pull a quant, and activate\n              it from <strong class=\"svelte-jm17rt\">Model Cache</strong> — or add a persistent stanza to <code>~/.mesh-llm/config.toml</code>:</p> <pre class=\"snippet svelte-jm17rt\"> </pre></div> <div class=\"btn-group svelte-jm17rt\"><button type=\"button\" class=\"btn primary svelte-jm17rt\">Open Model Advisor</button> <button type=\"button\" class=\"btn svelte-jm17rt\">Copy TOML</button></div></div>"), i_ = /* @__PURE__ */ n("<div class=\"item svelte-jm17rt\"><div class=\"item-body svelte-jm17rt\"><strong class=\"svelte-jm17rt\">Save an I/O scheduling profile for this host</strong> <p class=\"svelte-jm17rt\">No persisted storage tuning profile was found for <code> </code>. Run a short quality-preserving <code>O_DIRECT</code> sweep to optimize thread count and batching automatically.</p></div> <div class=\"btn-group svelte-jm17rt\"><button type=\"button\" class=\"btn primary svelte-jm17rt\"> </button> <button type=\"button\" class=\"btn svelte-jm17rt\">Open I/O Tuning</button></div></div>"), a_ = /* @__PURE__ */ n("<div class=\"item svelte-jm17rt\"><div class=\"item-body svelte-jm17rt\"><strong class=\"svelte-jm17rt\"> </strong> <p class=\"svelte-jm17rt\"> </p></div> <div class=\"btn-group svelte-jm17rt\"><button type=\"button\" class=\"btn svelte-jm17rt\">Inspect I/O Tuning</button></div></div>"), o_ = /* @__PURE__ */ n("<section class=\"checklist svelte-jm17rt\" aria-label=\"Setup checklist\"><div class=\"checklist-hdr svelte-jm17rt\"><h3 class=\"svelte-jm17rt\">Readiness Checklist</h3> <span class=\"sub svelte-jm17rt\">Recommended actions for peak NVMe layer-streaming performance.</span></div> <div class=\"items svelte-jm17rt\"><!> <!> <!></div></section>"), s_ = {
	hash: "svelte-jm17rt",
	code: ".checklist.svelte-jm17rt {background:var(--ls-panel-strong);border:1px solid var(--ls-warn);border-radius:var(--ls-radius-lg);display:grid;gap:12px;padding:14px 16px;}.checklist-hdr.svelte-jm17rt {align-items:baseline;display:flex;flex-wrap:wrap;gap:8px 12px;}.checklist-hdr.svelte-jm17rt h3:where(.svelte-jm17rt) {color:var(--ls-warn);font-size:1rem;font-weight:600;margin:0;}.sub.svelte-jm17rt {color:var(--ls-muted);font-size:0.85rem;}.items.svelte-jm17rt {display:grid;gap:12px;}.item.svelte-jm17rt {align-items:flex-start;border-top:1px solid var(--ls-border-soft);display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;padding-top:12px;}.item-body.svelte-jm17rt {display:grid;flex:1;gap:6px;min-width:240px;}.item-body.svelte-jm17rt strong:where(.svelte-jm17rt) {font-size:0.9rem;}.item-body.svelte-jm17rt p:where(.svelte-jm17rt) {color:var(--ls-muted);font-size:0.85rem;margin:0;}.snippet.svelte-jm17rt {background:var(--ls-bg);border:1px solid var(--ls-border-soft);border-radius:var(--ls-radius);font-size:0.85rem;margin:0;overflow-x:auto;padding:10px 12px;}.btn-group.svelte-jm17rt {display:flex;flex-wrap:wrap;gap:8px;}.btn.svelte-jm17rt {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);cursor:pointer;font:inherit;font-size:0.85rem;padding:6px 12px;}.btn.primary.svelte-jm17rt {background:var(--ls-accent);border-color:var(--ls-accent);color:var(--ls-accent-ink);}.btn.svelte-jm17rt:disabled {cursor:not-allowed;opacity:0.5;}.btn.svelte-jm17rt:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}"
};
hs(["click"]);
// src/components/OverviewTab.svelte
var c_ = /* @__PURE__ */ n("<p class=\"empty svelte-1hv0l4q\">No models registered yet. Add a <code>[[models]]</code> entry with <code>provider = \"layerstream\"</code> or use the Model Advisor tab to pick a quant.</p>"), l_ = /* @__PURE__ */ n("<div class=\"mono-sub svelte-1hv0l4q\"> </div>"), u_ = /* @__PURE__ */ n("<span class=\"pill good svelte-1hv0l4q\">Draft model</span>"), d_ = /* @__PURE__ */ n("<span class=\"pill good svelte-1hv0l4q\">MTP + N-gram</span>"), f_ = /* @__PURE__ */ n("<span class=\"pill neutral svelte-1hv0l4q\">N-gram</span>"), p_ = /* @__PURE__ */ n("<tr><td class=\"svelte-1hv0l4q\"><div class=\"model-id svelte-1hv0l4q\"> </div> <!></td><td class=\"nowrap svelte-1hv0l4q\"><code> </code></td><td class=\"nowrap svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"><!></td></tr>"), m_ = /* @__PURE__ */ n("<div class=\"table-wrap svelte-1hv0l4q\"><table class=\"svelte-1hv0l4q\"><thead><tr><th class=\"svelte-1hv0l4q\">Model ID</th><th class=\"svelte-1hv0l4q\">Architecture</th><th class=\"svelte-1hv0l4q\">Layers</th><th class=\"svelte-1hv0l4q\">Context</th><th class=\"svelte-1hv0l4q\">Size</th><th class=\"svelte-1hv0l4q\">Speculation</th></tr></thead><tbody></tbody></table></div>"), h_ = /* @__PURE__ */ n("<span class=\"pill good svelte-1hv0l4q\"> </span>"), g_ = /* @__PURE__ */ n("<option> </option>"), __ = /* @__PURE__ */ n("<span class=\"pill neutral svelte-1hv0l4q\"> </span>"), e1 = /* @__PURE__ */ n("<div class=\"smoke-result svelte-1hv0l4q\"><div class=\"smoke-meta svelte-1hv0l4q\"><span class=\"pill neutral svelte-1hv0l4q\"> </span> <span class=\"pill neutral svelte-1hv0l4q\"> </span> <span class=\"pill neutral svelte-1hv0l4q\"> </span> <!> <!> <!></div> <pre class=\"smoke-reply svelte-1hv0l4q\"> </pre></div>"), t1 = /* @__PURE__ */ n("<tr><td class=\"nowrap svelte-1hv0l4q\"><code> </code></td><td class=\"history-prompt svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"><strong> </strong></td><td class=\"nowrap svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"> </td></tr>"), n1 = /* @__PURE__ */ n("<div class=\"history-block svelte-1hv0l4q\"><div class=\"history-hdr svelte-1hv0l4q\"><span class=\"label svelte-1hv0l4q\"> </span> <button type=\"button\" class=\"copy-btn svelte-1hv0l4q\">Clear History</button></div> <div class=\"table-wrap svelte-1hv0l4q\"><table class=\"svelte-1hv0l4q\"><thead><tr><th class=\"svelte-1hv0l4q\">Model</th><th class=\"svelte-1hv0l4q\">Prompt</th><th class=\"svelte-1hv0l4q\">Tokens</th><th class=\"svelte-1hv0l4q\">Decode</th><th class=\"svelte-1hv0l4q\">I/O</th><th class=\"svelte-1hv0l4q\">Pinned</th><th class=\"svelte-1hv0l4q\">Elapsed</th></tr></thead><tbody></tbody></table></div></div>"), r1 = /* @__PURE__ */ n("<section class=\"panel svelte-1hv0l4q\" aria-label=\"Quick inference smoke test\"><div class=\"panel-hdr svelte-1hv0l4q\"><div class=\"svelte-1hv0l4q\"><h2 class=\"svelte-1hv0l4q\">Quick Inference Smoke Test</h2> <p class=\"sub svelte-1hv0l4q\">Send a short prompt to a registered model to verify streaming inference and populate live telemetry.</p></div> <!></div> <form class=\"smoke-form svelte-1hv0l4q\"><div class=\"smoke-row svelte-1hv0l4q\"><label class=\"field model-field svelte-1hv0l4q\"><span>Model</span> <select class=\"svelte-1hv0l4q\"></select></label> <label class=\"field num-field svelte-1hv0l4q\"><span>Max Tokens</span> <input type=\"number\" min=\"1\" max=\"256\" step=\"1\" class=\"svelte-1hv0l4q\"/></label> <label class=\"field num-field svelte-1hv0l4q\"><span>Temp</span> <input type=\"number\" min=\"0\" max=\"2\" step=\"0.1\" class=\"svelte-1hv0l4q\"/></label> <label class=\"check svelte-1hv0l4q\"><input type=\"checkbox\" class=\"svelte-1hv0l4q\"/> <span>Disable thinking</span></label></div> <div class=\"smoke-prompt-row svelte-1hv0l4q\"><input type=\"text\" aria-label=\"Smoke test prompt\" placeholder=\"Say hello in one short sentence.\" required=\"\" class=\"svelte-1hv0l4q\"/> <button type=\"submit\" class=\"btn primary svelte-1hv0l4q\"> </button></div></form> <!> <!></section>"), i1 = /* @__PURE__ */ n("<!> <section class=\"panel svelte-1hv0l4q\"><div class=\"panel-hdr svelte-1hv0l4q\"><div class=\"svelte-1hv0l4q\"><h2 class=\"svelte-1hv0l4q\">Registered Models</h2> <p class=\"sub svelte-1hv0l4q\">Models currently served over OpenAI-compatible HTTP with automatic idle eviction.</p></div> <div class=\"actions svelte-1hv0l4q\"><button type=\"button\" class=\"btn svelte-1hv0l4q\"> </button> <button type=\"button\"> </button></div></div> <!></section> <!>", 1), a1 = /* @__PURE__ */ n("<div class=\"vram-meter svelte-1hv0l4q\"><div class=\"meter-labels svelte-1hv0l4q\"><span>GPU Memory</span> <span> <!></span></div> <div class=\"meter-track svelte-1hv0l4q\" role=\"progressbar\"><div class=\"meter-fill svelte-1hv0l4q\"></div></div></div>"), o1 = /* @__PURE__ */ n("<p class=\"sub svelte-1hv0l4q\">GPU acceleration is disabled for this session (CPU mode).</p>"), s1 = /* @__PURE__ */ n("<p class=\"sub svelte-1hv0l4q\">GPU VRAM: Not probed on this backend (integrated/UMA or driver sysfs unavailable).</p>"), c1 = /* @__PURE__ */ n("<div class=\"warn-text svelte-1hv0l4q\"> </div>"), l1 = /* @__PURE__ */ n("<tr><td class=\"svelte-1hv0l4q\"><div class=\"model-id svelte-1hv0l4q\"> </div> <!></td><td class=\"nowrap svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"><span> </span></td><td class=\"nowrap svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"><span> </span></td></tr>"), u1 = /* @__PURE__ */ n("<div class=\"table-wrap svelte-1hv0l4q\"><table class=\"svelte-1hv0l4q\"><thead><tr><th class=\"svelte-1hv0l4q\">Model</th><th class=\"svelte-1hv0l4q\">Size</th><th class=\"svelte-1hv0l4q\">Storage</th><th class=\"svelte-1hv0l4q\">O_DIRECT</th><th class=\"svelte-1hv0l4q\">Est. Floor</th><th class=\"svelte-1hv0l4q\">Verdict</th></tr></thead><tbody></tbody></table></div>"), d1 = /* @__PURE__ */ n("<section class=\"panel svelte-1hv0l4q\" aria-label=\"Preflight check report\"><div class=\"panel-hdr svelte-1hv0l4q\"><div class=\"svelte-1hv0l4q\"><h2 class=\"svelte-1hv0l4q\">Hardware &amp; Storage Preflight</h2> <p class=\"sub svelte-1hv0l4q\">Live GPU memory, NVMe O_DIRECT bandwidth, and per-model streaming verdicts.</p></div> <span class=\"pill neutral svelte-1hv0l4q\"> </span></div> <!> <!></section>"), f1 = /* @__PURE__ */ n("<button type=\"button\" class=\"copy-btn svelte-1hv0l4q\">Copy</button>"), p1 = /* @__PURE__ */ n("<button type=\"button\" class=\"copy-btn svelte-1hv0l4q\">Copy Metrics</button>"), m1 = /* @__PURE__ */ n("<pre class=\"metrics-raw svelte-1hv0l4q\"> </pre>"), h1 = /* @__PURE__ */ n("<section class=\"panel svelte-1hv0l4q\" aria-label=\"Runtime diagnostics\"><h2 class=\"svelte-1hv0l4q\">Runtime Diagnostics</h2> <dl class=\"kv-grid svelte-1hv0l4q\"><div><dt class=\"svelte-1hv0l4q\">OpenAI Endpoint</dt> <dd class=\"copy-row svelte-1hv0l4q\"><code> </code> <button type=\"button\" class=\"copy-btn svelte-1hv0l4q\">Copy</button></dd></div> <div><dt class=\"svelte-1hv0l4q\">Prometheus Metrics</dt> <dd class=\"copy-row svelte-1hv0l4q\"><code> </code> <!></dd></div> <div><dt class=\"svelte-1hv0l4q\">Cache Directory</dt> <dd class=\"svelte-1hv0l4q\"><code> </code></dd></div> <div><dt class=\"svelte-1hv0l4q\">I/O Configuration</dt> <dd class=\"svelte-1hv0l4q\"> </dd></div> <div><dt class=\"svelte-1hv0l4q\">Host Capabilities</dt> <dd class=\"svelte-1hv0l4q\"> </dd></div> <div><dt class=\"svelte-1hv0l4q\">Last Telemetry Update</dt> <dd class=\"svelte-1hv0l4q\"> </dd></div></dl> <div class=\"metrics-viewer svelte-1hv0l4q\" aria-label=\"Live Prometheus metrics\"><div class=\"metrics-hdr svelte-1hv0l4q\"><span class=\"label svelte-1hv0l4q\">Live Prometheus Metrics Snapshot</span> <div class=\"actions svelte-1hv0l4q\"><button type=\"button\" class=\"copy-btn svelte-1hv0l4q\"> </button> <!></div></div> <!></div></section>"), g1 = /* @__PURE__ */ n("<div class=\"overview svelte-1hv0l4q\"><!> <!> <!></div>"), _1 = {
	hash: "svelte-1hv0l4q",
	code: ".overview.svelte-1hv0l4q {display:grid;gap:14px;}.panel.svelte-1hv0l4q {background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius-lg);display:grid;gap:12px;padding:14px 16px;}.panel-hdr.svelte-1hv0l4q {align-items:flex-start;display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;}.panel-hdr.svelte-1hv0l4q > div:where(.svelte-1hv0l4q) {flex:1 1 300px;min-width:0;}h2.svelte-1hv0l4q {font-size:1rem;font-weight:600;margin:0 0 2px;}.sub.svelte-1hv0l4q {color:var(--ls-muted);font-size:0.85rem;margin:0;}.actions.svelte-1hv0l4q {display:flex;flex-wrap:wrap;gap:8px;}.btn.svelte-1hv0l4q {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);cursor:pointer;font:inherit;font-size:0.85rem;padding:6px 12px;}.btn.primary.svelte-1hv0l4q {background:var(--ls-accent);border-color:var(--ls-accent);color:var(--ls-accent-ink);}.btn.svelte-1hv0l4q:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}.btn.svelte-1hv0l4q:disabled {cursor:not-allowed;opacity:0.6;}.btn.primary.svelte-1hv0l4q:disabled {background:var(--ls-panel-strong);border-color:var(--ls-border);color:var(--ls-muted);opacity:0.65;}.pill.svelte-1hv0l4q {border:1px solid var(--ls-border);border-radius:999px;display:inline-flex;font-size:0.78rem;font-weight:600;padding:2px 8px;white-space:nowrap;}.pill.good.svelte-1hv0l4q {border-color:var(--ls-good);color:var(--ls-good);}.pill.warn.svelte-1hv0l4q {border-color:var(--ls-warn);color:var(--ls-warn);}.pill.bad.svelte-1hv0l4q {border-color:var(--ls-bad);color:var(--ls-bad);}.pill.neutral.svelte-1hv0l4q {border-color:var(--ls-border);color:var(--ls-muted);}.table-wrap.svelte-1hv0l4q {overflow-x:auto;}table.svelte-1hv0l4q {border-collapse:collapse;font-size:0.85rem;min-width:560px;width:100%;}.nowrap.svelte-1hv0l4q {white-space:nowrap;}.copy-row.svelte-1hv0l4q {align-items:center;display:flex;flex-wrap:wrap;gap:6px;}.copy-btn.svelte-1hv0l4q {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-muted);cursor:pointer;font:inherit;font-size:0.78rem;padding:2px 6px;}.copy-btn.svelte-1hv0l4q:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}th.svelte-1hv0l4q,\n  td.svelte-1hv0l4q {border-bottom:1px solid var(--ls-border-soft);padding:10px;text-align:left;vertical-align:top;}th.svelte-1hv0l4q {color:var(--ls-muted);font-size:0.78rem;font-weight:600;letter-spacing:0.03em;text-transform:uppercase;}.model-id.svelte-1hv0l4q {font-weight:600;}.mono-sub.svelte-1hv0l4q {color:var(--ls-muted);font-family:monospace;font-size:0.78rem;word-break:break-all;}.warn-text.svelte-1hv0l4q {color:var(--ls-warn);font-size:0.78rem;margin-top:2px;}.empty.svelte-1hv0l4q {color:var(--ls-muted);font-size:0.85rem;margin:0;}.vram-meter.svelte-1hv0l4q {display:grid;gap:6px;}.meter-labels.svelte-1hv0l4q {display:flex;font-size:0.85rem;justify-content:space-between;}.meter-track.svelte-1hv0l4q {background:var(--ls-panel);border:1px solid var(--ls-border-soft);border-radius:999px;height:8px;overflow:hidden;}.meter-fill.svelte-1hv0l4q {background:var(--ls-accent);height:100%;width:var(--fill-pct, 0%);}.kv-grid.svelte-1hv0l4q {display:grid;gap:10px 14px;grid-template-columns:repeat(auto-fit, minmax(280px, 1fr));margin:0;}dt.svelte-1hv0l4q {color:var(--ls-muted);font-size:0.78rem;font-weight:600;}dd.svelte-1hv0l4q {font-size:0.85rem;margin:2px 0 0;word-break:break-all;}.smoke-form.svelte-1hv0l4q {display:grid;gap:10px;}.smoke-row.svelte-1hv0l4q {align-items:end;display:flex;flex-wrap:wrap;gap:10px;}.smoke-prompt-row.svelte-1hv0l4q {display:flex;flex-wrap:wrap;gap:8px;}.smoke-prompt-row.svelte-1hv0l4q input:where(.svelte-1hv0l4q) {flex:1 1 280px;}.field.svelte-1hv0l4q {display:grid;font-size:0.85rem;gap:4px;}.model-field.svelte-1hv0l4q {flex:2 1 220px;}.num-field.svelte-1hv0l4q {flex:0 1 110px;}.check.svelte-1hv0l4q {align-items:center;display:flex;font-size:0.85rem;gap:6px;padding:6px 0;}input[type=\"text\"].svelte-1hv0l4q,\n  input[type=\"number\"].svelte-1hv0l4q,\n  select.svelte-1hv0l4q {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);font:inherit;font-size:0.85rem;min-width:0;padding:6px 10px;}input.svelte-1hv0l4q:focus-visible,\n  select.svelte-1hv0l4q:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}.smoke-result.svelte-1hv0l4q {display:grid;gap:8px;}.smoke-meta.svelte-1hv0l4q {display:flex;flex-wrap:wrap;gap:6px;}.smoke-reply.svelte-1hv0l4q {background:var(--ls-bg);border:1px solid var(--ls-border-soft);border-radius:var(--ls-radius);font-family:inherit;font-size:0.85rem;margin:0;padding:10px 12px;white-space:pre-wrap;word-break:break-word;}.history-block.svelte-1hv0l4q,\n  .metrics-viewer.svelte-1hv0l4q {border-top:1px solid var(--ls-border-soft);display:grid;gap:8px;padding-top:10px;}.history-hdr.svelte-1hv0l4q,\n  .metrics-hdr.svelte-1hv0l4q {align-items:center;display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;}.label.svelte-1hv0l4q {color:var(--ls-muted);font-size:0.78rem;font-weight:600;letter-spacing:0.03em;text-transform:uppercase;}.history-prompt.svelte-1hv0l4q {max-width:240px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}.metrics-raw.svelte-1hv0l4q {background:var(--ls-bg);border:1px solid var(--ls-border-soft);border-radius:var(--ls-radius);font-size:0.78rem;margin:0;max-height:260px;overflow:auto;padding:10px 12px;white-space:pre;}"
};
hs(["click", "change"]);
// src/components/TuningTab.svelte
var e0 = /* @__PURE__ */ n("<span class=\"pill neutral svelte-xq9wng\"> </span>"), t0 = /* @__PURE__ */ n("Measured without saving (profile directory: <code> </code>).", 1), n0 = /* @__PURE__ */ n("· Saved to <code> </code>", 1), r0 = /* @__PURE__ */ n("Profile directory: <code> </code> <!>", 1), i0 = /* @__PURE__ */ n("<div class=\"notice warn svelte-xq9wng\" role=\"status\">One or more buffered candidates appeared OS page-cache influenced; O_DIRECT measurements\n          reflect true cold NVMe streaming throughput.</div>"), a0 = /* @__PURE__ */ n("<span class=\"pill good svelte-xq9wng\">Best</span>"), o0 = /* @__PURE__ */ n("<span class=\"pill warn svelte-xq9wng\">Page-cache</span>"), s0 = /* @__PURE__ */ n("<span class=\"pill good svelte-xq9wng\">Cold I/O</span>"), c0 = /* @__PURE__ */ n("<tr><td class=\"nowrap svelte-xq9wng\"> <!></td><td class=\"nowrap svelte-xq9wng\"><span> </span></td><td class=\"nowrap svelte-xq9wng\"> </td><td class=\"nowrap svelte-xq9wng\"><strong> </strong></td><td class=\"nowrap svelte-xq9wng\"> </td><td class=\"nowrap svelte-xq9wng\"><!></td></tr>"), l0 = /* @__PURE__ */ n("<div class=\"table-wrap svelte-xq9wng\"><table class=\"svelte-xq9wng\"><thead><tr><th class=\"svelte-xq9wng\">Requested I/O</th><th class=\"svelte-xq9wng\">O_DIRECT Active</th><th class=\"svelte-xq9wng\">Threads</th><th class=\"svelte-xq9wng\">Throughput</th><th class=\"svelte-xq9wng\">Elapsed</th><th class=\"svelte-xq9wng\">Cache Flag</th></tr></thead><tbody></tbody></table></div>"), u0 = /* @__PURE__ */ n("<dl class=\"kv-grid svelte-xq9wng\"><div><dt class=\"svelte-xq9wng\">Best Throughput</dt> <dd class=\"svelte-xq9wng\"><strong> </strong></dd></div> <div><dt class=\"svelte-xq9wng\">Best I/O Mode</dt> <dd class=\"svelte-xq9wng\"> </dd></div> <div><dt class=\"svelte-xq9wng\">Best I/O Threads</dt> <dd class=\"svelte-xq9wng\"> </dd></div> <div><dt class=\"svelte-xq9wng\">Best n_batch</dt> <dd class=\"svelte-xq9wng\"> </dd></div></dl> <!>", 1), d0 = /* @__PURE__ */ n("<p class=\"empty svelte-xq9wng\">No saved tuning profile for <code> </code> yet. Run the I/O\n          benchmark above to measure and persist optimal streaming parameters.</p>"), f0 = /* @__PURE__ */ n("<section class=\"panel svelte-xq9wng\"><div class=\"panel-hdr svelte-xq9wng\"><div class=\"svelte-xq9wng\"><h2 class=\"svelte-xq9wng\"> </h2> <p class=\"sub svelte-xq9wng\"><!></p></div> <span> </span></div> <!> <!></section>"), p0 = /* @__PURE__ */ n("<div class=\"tuning svelte-xq9wng\"><section class=\"panel svelte-xq9wng\"><div class=\"panel-hdr svelte-xq9wng\"><div class=\"svelte-xq9wng\"><h2 class=\"svelte-xq9wng\">Quality-Preserving I/O Scheduling Benchmark</h2> <p class=\"sub svelte-xq9wng\">Sweeps <code>O_DIRECT</code> vs buffered reads and I/O thread counts to pick the fastest\n          streaming schedule for your host storage without altering model outputs.</p></div> <!></div> <form class=\"form svelte-xq9wng\"><div class=\"row svelte-xq9wng\"><label class=\"field svelte-xq9wng\"><span>Profile Override</span> <select class=\"svelte-xq9wng\"><option>auto</option><option>edge</option><option>balanced</option><option>performance</option></select></label> <label class=\"field grow svelte-xq9wng\"><span>Optional Local GGUF Path (defaults to probe file in cache_dir)</span> <input type=\"text\" placeholder=\"/path/to/model.gguf\" class=\"svelte-xq9wng\"/></label></div> <div class=\"actions svelte-xq9wng\"><label class=\"check svelte-xq9wng\"><input type=\"checkbox\" class=\"svelte-xq9wng\"/> <span>Dry run (do not persist profile)</span></label> <button type=\"submit\" class=\"btn primary svelte-xq9wng\"> </button></div></form></section> <!></div>"), m0 = {
	hash: "svelte-xq9wng",
	code: ".tuning.svelte-xq9wng {display:grid;gap:14px;}.panel.svelte-xq9wng {background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius-lg);display:grid;gap:12px;padding:14px 16px;}.panel-hdr.svelte-xq9wng {align-items:flex-start;display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;}.panel-hdr.svelte-xq9wng > div:where(.svelte-xq9wng) {flex:1 1 320px;min-width:0;}h2.svelte-xq9wng {font-size:1rem;font-weight:600;margin:0 0 2px;}.sub.svelte-xq9wng {color:var(--ls-muted);font-size:0.85rem;margin:0;}.form.svelte-xq9wng {display:grid;gap:10px;}.row.svelte-xq9wng {display:flex;flex-wrap:wrap;gap:10px;}.field.svelte-xq9wng {display:grid;flex:1 1 180px;font-size:0.85rem;gap:4px;}.field.grow.svelte-xq9wng {flex:2 1 280px;}input[type=\"text\"].svelte-xq9wng,\n  select.svelte-xq9wng {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);font:inherit;font-size:0.85rem;min-width:0;padding:6px 10px;}.actions.svelte-xq9wng {align-items:center;display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;}.check.svelte-xq9wng {align-items:center;display:flex;font-size:0.85rem;gap:6px;}.btn.svelte-xq9wng {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);cursor:pointer;font:inherit;font-size:0.85rem;padding:6px 12px;}.btn.primary.svelte-xq9wng {background:var(--ls-accent);border-color:var(--ls-accent);color:var(--ls-accent-ink);}input.svelte-xq9wng:focus-visible,\n  select.svelte-xq9wng:focus-visible,\n  .btn.svelte-xq9wng:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}.btn.svelte-xq9wng:disabled {cursor:not-allowed;opacity:0.6;}.btn.primary.svelte-xq9wng:disabled {background:var(--ls-panel-strong);border-color:var(--ls-border);color:var(--ls-muted);opacity:0.65;}.notice.warn.svelte-xq9wng {border:1px solid var(--ls-warn);border-radius:var(--ls-radius);color:var(--ls-warn);font-size:0.85rem;padding:8px 12px;}.kv-grid.svelte-xq9wng {display:grid;gap:10px;grid-template-columns:repeat(auto-fit, minmax(160px, 1fr));margin:0;}dt.svelte-xq9wng {color:var(--ls-muted);font-size:0.78rem;font-weight:600;}dd.svelte-xq9wng {font-size:0.9rem;margin:2px 0 0;}.table-wrap.svelte-xq9wng {overflow-x:auto;}table.svelte-xq9wng {border-collapse:collapse;font-size:0.85rem;min-width:560px;width:100%;}tr.winner.svelte-xq9wng td:where(.svelte-xq9wng) {background:var(--ls-panel);}.nowrap.svelte-xq9wng {white-space:nowrap;}th.svelte-xq9wng,\n  td.svelte-xq9wng {border-bottom:1px solid var(--ls-border-soft);padding:10px;text-align:left;}th.svelte-xq9wng {color:var(--ls-muted);font-size:0.78rem;font-weight:600;letter-spacing:0.03em;text-transform:uppercase;}.pill.svelte-xq9wng {border:1px solid var(--ls-border);border-radius:999px;display:inline-flex;font-size:0.78rem;font-weight:600;margin-left:6px;padding:2px 8px;white-space:nowrap;}.pill.good.svelte-xq9wng {border-color:var(--ls-good);color:var(--ls-good);}.pill.warn.svelte-xq9wng {border-color:var(--ls-warn);color:var(--ls-warn);}.pill.neutral.svelte-xq9wng {border-color:var(--ls-border);color:var(--ls-muted);}.empty.svelte-xq9wng {color:var(--ls-muted);font-size:0.85rem;margin:0;}"
}, 
// src/LayerStreamPage.svelte
h0 = /* @__PURE__ */ n("<span class=\"pill neutral svelte-troauh\"> </span> <span> </span>", 1), g0 = /* @__PURE__ */ n("Isolated worker <!>", 1), _0 = /* @__PURE__ */ n("<span class=\"pill good svelte-troauh\">Tuned</span>"), ev = /* @__PURE__ */ n("<span class=\"pill neutral svelte-troauh\">Auto</span>"), tv = /* @__PURE__ */ n("<span class=\"pill neutral svelte-troauh\"> </span>"), nv = /* @__PURE__ */ n(" <!>", 1), rv = /* @__PURE__ */ n("<div class=\"banner warn svelte-troauh\" role=\"status\"><div class=\"banner-body svelte-troauh\"><strong>Preparing models:</strong> <span class=\"banner-detail svelte-troauh\"> </span></div></div>"), iv = /* @__PURE__ */ n("<div class=\"banner bad svelte-troauh\" role=\"alert\"><div class=\"banner-body svelte-troauh\"><strong>Preparation error:</strong> <span class=\"banner-detail svelte-troauh\"> </span></div></div>"), av = /* @__PURE__ */ n("<section class=\"cards svelte-troauh\" aria-label=\"LayerStream status summary\"><article class=\"card svelte-troauh\"><div class=\"card-hdr svelte-troauh\"><span class=\"label svelte-troauh\">Residency</span> <span> </span></div> <strong class=\"value svelte-troauh\"><!></strong> <span class=\"hint svelte-troauh\"><!></span></article> <article class=\"card svelte-troauh\"><div class=\"card-hdr svelte-troauh\"><span class=\"label svelte-troauh\">Hardware Profile</span> <!></div> <strong class=\"value svelte-troauh\"> </strong> <span class=\"hint svelte-troauh\"> </span></article> <article class=\"card svelte-troauh\"><div class=\"card-hdr svelte-troauh\"><span class=\"label svelte-troauh\">Last Inference</span> <!></div> <strong class=\"value svelte-troauh\"><!></strong> <span class=\"hint svelte-troauh\"><!></span></article> <article class=\"card svelte-troauh\"><div class=\"card-hdr svelte-troauh\"><span class=\"label svelte-troauh\">Models &amp; Budget</span> <span class=\"pill neutral svelte-troauh\"> </span></div> <strong class=\"value svelte-troauh\"> </strong> <span class=\"hint svelte-troauh\"> </span></article></section> <!> <!>", 1), ov = /* @__PURE__ */ n("<button type=\"button\" role=\"tab\">Model Cache</button> <button type=\"button\" role=\"tab\">I/O Tuning</button>", 1), sv = /* @__PURE__ */ n("<span class=\"banner-detail svelte-troauh\"> </span>"), cv = /* @__PURE__ */ n("<div role=\"status\" aria-live=\"polite\"><div class=\"banner-body svelte-troauh\"><strong> </strong> <!></div> <button type=\"button\" class=\"dismiss svelte-troauh\" aria-label=\"Dismiss notification\">×</button></div>"), lv = /* @__PURE__ */ n("<div class=\"loading svelte-troauh\">Loading LayerStream status…</div>"), uv = /* @__PURE__ */ n("<main class=\"shell svelte-troauh\"><header class=\"topbar svelte-troauh\"><div class=\"title-block svelte-troauh\"><div class=\"title-row svelte-troauh\"><h1 class=\"svelte-troauh\"> </h1> <!></div> <p class=\"subtitle svelte-troauh\">Oversized dense &amp; MoE GGUF streaming from NVMe with 0 MB idle VRAM.</p></div> <div class=\"controls svelte-troauh\"><div class=\"mode-switch svelte-troauh\" role=\"group\" aria-label=\"Interface complexity\"><button type=\"button\">Simple</button> <button type=\"button\">Advanced</button></div> <button type=\"button\" class=\"btn svelte-troauh\">Refresh</button></div></header> <!> <div class=\"tabs svelte-troauh\" role=\"tablist\" aria-label=\"LayerStream sections\"><button type=\"button\" role=\"tab\">Overview</button> <button type=\"button\" role=\"tab\">Model Advisor</button> <!></div> <!> <!></main>"), dv = {
	hash: "svelte-troauh",
	code: ".shell.svelte-troauh {color:var(--ls-fg);display:grid;gap:16px;width:100%;}.topbar.svelte-troauh {align-items:flex-start;border-bottom:1px solid var(--ls-border-soft);display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;padding-bottom:12px;}.title-block.svelte-troauh {display:grid;gap:4px;}.title-row.svelte-troauh {align-items:center;display:flex;flex-wrap:wrap;gap:8px;}h1.svelte-troauh {font-size:1.25rem;font-weight:600;margin:0;}.subtitle.svelte-troauh {color:var(--ls-muted);font-size:0.85rem;margin:0;}.controls.svelte-troauh {align-items:center;display:flex;flex-wrap:wrap;gap:8px;}.mode-switch.svelte-troauh {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);display:inline-flex;padding:2px;}.seg.svelte-troauh {background:transparent;border:1px solid transparent;border-radius:var(--ls-radius);color:var(--ls-muted);cursor:pointer;font:inherit;font-size:0.85rem;padding:4px 10px;}.seg.active.svelte-troauh {background:var(--ls-panel-strong);border-color:var(--ls-border);color:var(--ls-fg);font-weight:600;}.btn.svelte-troauh {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);cursor:pointer;font:inherit;font-size:0.85rem;padding:6px 12px;}.cards.svelte-troauh {display:grid;gap:12px;grid-template-columns:repeat(auto-fit, minmax(210px, 1fr));}.card.svelte-troauh {align-content:start;background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius-lg);display:grid;gap:8px;padding:14px 16px;}.card-hdr.svelte-troauh {align-items:center;display:flex;gap:8px;justify-content:space-between;}.label.svelte-troauh {color:var(--ls-muted);font-size:0.78rem;letter-spacing:0.03em;text-transform:uppercase;}.value.svelte-troauh {font-size:1rem;font-weight:600;}.hint.svelte-troauh {color:var(--ls-muted);font-size:0.85rem;line-height:1.4;}.tabs.svelte-troauh {border-bottom:1px solid var(--ls-border-soft);display:flex;flex-wrap:wrap;gap:8px;padding-bottom:8px;}.tab.svelte-troauh {background:transparent;border:1px solid transparent;border-radius:var(--ls-radius);color:var(--ls-muted);cursor:pointer;font:inherit;font-size:0.9rem;padding:6px 12px;}.tab.active.svelte-troauh {background:var(--ls-panel-strong);border-color:var(--ls-border);color:var(--ls-fg);font-weight:600;}.seg.svelte-troauh:focus-visible,\n  .btn.svelte-troauh:focus-visible,\n  .tab.svelte-troauh:focus-visible,\n  .dismiss.svelte-troauh:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}.btn.svelte-troauh:disabled {cursor:not-allowed;opacity:0.5;}.pill.svelte-troauh {border:1px solid var(--ls-border);border-radius:999px;display:inline-flex;font-size:0.78rem;font-weight:600;padding:2px 8px;}.pill.good.svelte-troauh {border-color:var(--ls-good);color:var(--ls-good);}.pill.warn.svelte-troauh {border-color:var(--ls-warn);color:var(--ls-warn);}.pill.bad.svelte-troauh {border-color:var(--ls-bad);color:var(--ls-bad);}.pill.neutral.svelte-troauh {border-color:var(--ls-border);color:var(--ls-muted);}.banner.svelte-troauh {align-items:center;background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius);display:flex;font-size:0.85rem;gap:10px;justify-content:space-between;padding:10px 12px;}.banner.warn.svelte-troauh {border-color:var(--ls-warn);}.banner.bad.svelte-troauh {border-color:var(--ls-bad);}.banner-body.svelte-troauh {align-items:baseline;display:flex;flex-wrap:wrap;gap:4px 10px;}.banner-detail.svelte-troauh {color:var(--ls-muted);word-break:break-word;}.dismiss.svelte-troauh {background:transparent;border:0;color:var(--ls-muted);cursor:pointer;font:inherit;font-size:1rem;padding:0 4px;}.loading.svelte-troauh {color:var(--ls-muted);font-size:0.9rem;padding:16px 0;}"
};
function fv(e, t) {
	ct(t, !0), ap(e, dv);
	let n = /* @__PURE__ */ R(B(function() {
		try {
			return typeof window > "u" || !window.localStorage ? "simple" : window.localStorage.getItem("layerstream.ui.viewMode") === "advanced" ? "advanced" : "simple";
		} catch {
			return "simple";
		}
	}())), r = /* @__PURE__ */ R("overview"), i = /* @__PURE__ */ R(!0), a = /* @__PURE__ */ R(null), o = /* @__PURE__ */ R(null), s = /* @__PURE__ */ R(null), c = /* @__PURE__ */ R(null), l = /* @__PURE__ */ R(null), u = /* @__PURE__ */ R([]), d = /* @__PURE__ */ R(null), f = /* @__PURE__ */ R(null), p = /* @__PURE__ */ R(null), m = /* @__PURE__ */ R([]), h = /* @__PURE__ */ R(null), g = /* @__PURE__ */ R(null), _ = /* @__PURE__ */ R(null), v = /* @__PURE__ */ R(null), y = !0, b = 1, x = null, S = 0, C = 0, w = 0;
	function T(e) {
		z(n, B(e)), function(e) {
			try {
				if (typeof window > "u" || !window.localStorage) return;
				window.localStorage.setItem(oh, e);
			} catch {}
		}(e), e === "simple" && (J(r) === "cache" || J(r) === "tuning") && z(r, "overview"), e === "advanced" && (J(_) || O(), J(v) || ee());
	}
	function E(e, n, r) {
		y && (z(o, e === "good" ? null : {
			tone: e,
			title: n,
			detail: r
		}), t.host.notifications.show({
			title: n,
			description: r,
			tone: e === "good" ? "success" : e === "bad" ? "error" : "warning"
		}));
	}
	async function D(e = !1) {
		if (e && (x !== null || document.hidden)) return !0;
		x?.abort();
		let n = new AbortController();
		x = n;
		try {
			let e = await dm(t.host, "status", {}, n.signal);
			return !y || n.signal.aborted ? !1 : (z(s, e), S = 0, (J(o)?.title === "Refresh failed" || J(o)?.title === "Connection interrupted") && z(o, null), !0);
		} catch (t) {
			return !y || n.signal.aborted || (e ? (S += 1) >= 2 && z(o, {
				tone: "warn",
				title: "Connection interrupted",
				detail: `Retrying automatically… (${fm(t)})`
			}) : (S = 0, z(o, {
				tone: "bad",
				title: "Refresh failed",
				detail: fm(t)
			}))), !1;
		} finally {
			x === n && (x = null), y && !n.signal.aborted && z(i, !1);
		}
	}
	async function O() {
		let e = ++C;
		try {
			let n = await dm(t.host, "cache_list", {});
			return y && e === C && z(_, n), !0;
		} catch (t) {
			return y && e === C && E("bad", "Cache list failed", fm(t)), !1;
		}
	}
	async function ee() {
		let e = ++w;
		try {
			let n = await dm(t.host, "tune", { mode: "inspect" });
			y && e === w && z(v, n);
		} catch (t) {
			y && e === w && E("bad", "Tuning inspect failed", fm(t));
		}
	}
	async function k(e, t) {
		z(a, B(e)), z(o, null);
		try {
			await t();
		} catch (t) {
			E("bad", `${e} failed`, fm(t));
		} finally {
			y && z(a, null);
		}
	}
	function te() {
		k("Unload worker", async () => {
			let e = await dm(t.host, "unload", {});
			if (!y) return;
			let n = await D(!1);
			if (!y) return;
			let r = e.unloaded ? "Worker evicted to 0 MB VRAM" : "Already idle at 0 MB VRAM";
			n ? E("good", r) : E("warn", `${r} (refresh failed)`, "Status panel may be stale");
		});
	}
	function ne() {
		k("Preflight check", async () => {
			let e = await dm(t.host, "check", {});
			y && (z(c, e), E("good", "Preflight check complete", e.hardware_profile.label));
		});
	}
	function ie(e) {
		k("Quant advisor", async () => {
			let n = await dm(t.host, "recommend", e);
			y && (z(f, n), E("good", `Ranked ${n.candidates.length} quant(s)`, `${n.repo_id}@${n.revision}`));
		});
	}
	function A(e) {
		k("Inspect GGUF", async () => {
			let n = await dm(t.host, "inspect", { spec: e });
			y && (z(p, n), E("good", "GGUF header inspected", n.summary_line ?? n.architecture));
		});
	}
	function ae(e) {
		k("Search Hugging Face", async () => {
			let n = await dm(t.host, "search_hf", {
				query: e,
				limit: 10
			});
			y && (z(m, n.items), n.items.length === 0 ? E("warn", "No GGUF repositories found", `Query: ${n.query}`) : E("good", `Found ${n.items.length} GGUF repo(s)`, n.query));
		});
	}
	function oe(e, n) {
		k(`Pull ${n}`, async () => {
			z(h, B(e));
			try {
				let r = await dm(t.host, "pull", { spec: e });
				if (!y) return;
				let i = await O();
				if (!y) return;
				let a = `${_m(r.total_gib)} (${r.shard_count} shard${r.shard_count === 1 ? "" : "s"}) — open Model Cache to Activate`;
				i ? E("good", `Downloaded ${n}`, a) : E("warn", `Downloaded ${n} (cache refresh failed)`, `${a}; cache list may be stale`);
			} finally {
				y && z(h, null);
			}
		});
	}
	function se(e) {
		k("Activate cached model", async () => {
			z(g, B(e));
			try {
				let n = await dm(t.host, "register_cached", { relative_path: e });
				if (!y) return;
				let [r, i] = await Promise.all([D(!1), O()]);
				if (!y) return;
				let a = n.already_registered ? "Model already active" : "Activated cached model", o = `${n.model.id} (${n.model.architecture}, ${_m(n.model.file_gib)}, 0 MB idle VRAM)`;
				r && i ? E("good", a, o) : E("warn", `${a} (refresh failed)`, `${o} — view may be stale`);
			} finally {
				y && z(g, null);
			}
		});
	}
	function ce(e) {
		z(r, "advisor"), A(e);
	}
	function le() {
		k("Load metrics", async () => {
			let e = await dm(t.host, "metrics", {});
			y && (z(d, e), E("good", "Loaded Prometheus metrics", `${e.requests_total} request(s) served`));
		});
	}
	function ue(e) {
		k("Smoke test", async () => {
			let n = await dm(t.host, "smoke_test", e);
			if (!y) return;
			z(l, n);
			let r = {
				id: b++,
				prompt: e.prompt,
				result: n
			};
			z(u, [r, ...J(u)].slice(0, 10));
			let i = await D(!1);
			if (!y) return;
			let a = `${n.model} · ${n.completion_tokens} tok in ${n.elapsed_secs.toFixed(2)}s (${n.decode_tok_s.toFixed(1)} tok/s)`;
			i ? E("good", "Smoke test complete", a) : E("warn", "Smoke test complete (refresh failed)", `${a} — status may be stale`);
		});
	}
	function fe() {
		z(u, []);
	}
	function pe() {
		tt("advisor");
	}
	function me() {
		J(n) !== "advanced" && T("advanced"), tt("tuning");
	}
	function he() {
		et({
			mode: "run",
			profile: "auto",
			no_save: !1
		});
	}
	function ge(e, t) {
		typeof navigator < "u" && navigator.clipboard?.writeText ? navigator.clipboard.writeText(t).then(() => E("good", `Copied ${e}`)).catch(() => E("warn", "Clipboard unavailable", t)) : E("warn", "Clipboard unavailable", t);
	}
	function _e(e) {
		k("Delete cached model", async () => {
			let n = await dm(t.host, "cache_delete", { relative_path: e });
			if (y && J(_)) {
				let t = J(_).entries.filter((t) => t.relative_path !== e), n = t.reduce((e, t) => e + t.size_bytes, 0);
				z(_, {
					...J(_),
					entry_count: t.length,
					total_bytes: n,
					total_gib: n / 0x40000000,
					entries: t
				});
			}
			let r = await O();
			y && (r ? E("good", "Deleted cached model", `${n.deleted} (${_m(n.freed_gib)} freed)`) : E("warn", "Deleted cached model (refresh failed)", `${n.deleted} (${_m(n.freed_gib)} freed) — inventory may be stale`));
		});
	}
	function et(e) {
		k("I/O benchmark", async () => {
			let n = await dm(t.host, "tune", e);
			if (!y) return;
			z(v, n);
			let r = await D(!1);
			if (!y) return;
			let i = n.saved_path ? `Saved profile to ${n.saved_path}` : "Dry run complete";
			r ? E("good", "I/O benchmark complete", i) : E("warn", "I/O benchmark complete (refresh failed)", `${i} — status may be stale`);
		});
	}
	function tt(e) {
		z(r, B(e)), e === "cache" && !J(_) ? O() : e === "tuning" && !J(v) && ee();
	}
	um(() => {
		y = !0, D(!1), J(n) === "advanced" && (O(), ee());
		let e = window.setInterval(() => {
			D(!0);
		}, 5e3);
		return () => {
			y = !1, window.clearInterval(e), x?.abort();
		};
	});
	var nt = uv();
	cd("visibilitychange", hi, function() {
		!document.hidden && y && D(!0);
	}), cd("storage", mi, function(e) {
		if (e.key !== "layerstream.ui.viewMode") return;
		let t = e.newValue === "advanced" ? "advanced" : "simple";
		z(n, B(t)), t === "simple" && (J(r) === "cache" || J(r) === "tuning") && z(r, "overview");
	});
	var rt = V(nt), it = V(rt), P = V(it), at = V(P), ot = H(at, !0), st = U(at, 2), ut = (e) => {
		var t = h0(), n = ia(t), r = H(n), i = U(n, 2), a = H(i, !0);
		W((e, t) => {
			Z(r, `v${J(s).version ?? ""}`), op(i, 1, e, "svelte-troauh"), Z(a, t);
		}, [() => sf(["pill", mm(J(s).state)]), () => pm(J(s).state)]), X(e, t);
	};
	Q(st, (e) => {
		J(s) && e(ut);
	}), N(P), de(2), N(it);
	var dt = U(it, 2), ft = V(dt), pt = V(ft), mt = U(pt, 2);
	N(ft);
	var gt = U(ft, 2);
	N(dt), N(rt);
	var _t = U(rt, 2), en = (e) => {
		var t = av(), n = ia(t), r = V(n), i = V(r), a = U(V(i), 2), o = H(a, !0);
		N(i);
		var c = U(i, 2), l = V(c), u = (e) => {
			X(e, gd("GPU Worker Warm"));
		}, d = (e) => {
			X(e, gd("0 MB Idle VRAM"));
		};
		Q(l, (e) => {
			J(s).loaded ? e(u) : e(d, -1);
		}), N(c);
		var f = U(c, 2), p = V(f), m = (e) => {
			var t = g0(), n = U(ia(t)), r = (e) => {
				var t = gd();
				W(() => Z(t, `· PID ${J(s).worker_pid ?? ""}`)), X(e, t);
			}, i = (e) => {
				X(e, gd("· reaped"));
			};
			Q(n, (e) => {
				J(s).worker_pid ? e(r) : e(i, -1);
			}), X(e, t);
		}, h = (e) => {
			X(e, gd("In-process runtime"));
		};
		Q(p, (e) => {
			J(s).worker_isolated ? e(m) : e(h, -1);
		}), N(f), N(r);
		var g = U(r, 2), _ = V(g), v = U(V(_), 2), y = (e) => {
			X(e, _0());
		}, b = (e) => {
			X(e, ev());
		};
		Q(v, (e) => {
			J(s).tuned_profile_loaded ? e(y) : e(b, -1);
		}), N(_);
		var x = U(_, 2), S = H(x, !0), C = H(U(x, 2));
		N(g);
		var w = U(g, 2), T = V(w), E = U(V(T), 2), D = (e) => {
			var t = tv(), n = H(t, !0);
			W((e) => Z(n, e), [() => th(J(s).telemetry.last_io_mib_s)]), X(e, t);
		};
		Q(E, (e) => {
			J(s).telemetry.last_io_mib_s > 0 && e(D);
		}), N(T);
		var O = U(T, 2), ee = V(O), k = (e) => {
			var t = gd();
			W((e) => Z(t, `${e ?? ""} tok/s`), [() => J(s).telemetry.last_decode_tok_s.toFixed(1)]), X(e, t);
		}, te = (e) => {
			X(e, gd("—"));
		};
		Q(ee, (e) => {
			J(s).telemetry.last_decode_tok_s > 0 ? e(k) : e(te, -1);
		}), N(O);
		var ne = U(O, 2), re = V(ne), ie = (e) => {
			var t = nv(), n = ia(t), r = U(n), i = (e) => {
				var t = gd();
				W(() => Z(t, `· ${J(s).telemetry.last_resident_layers ?? ""}/${J(s).telemetry.last_total_layers ?? ""} layers pinned`)), X(e, t);
			};
			Q(r, (e) => {
				J(s).telemetry.last_total_layers > 0 && e(i);
			}), W(() => Z(n, `${J(s).telemetry.last_model_id ?? ""} `)), X(e, t);
		}, A = (e) => {
			var t = gd();
			W(() => Z(t, `${J(s).telemetry.requests_total ?? ""} request${J(s).telemetry.requests_total === 1 ? "" : "s"} served`)), X(e, t);
		};
		Q(re, (e) => {
			J(s).telemetry.last_model_id ? e(ie) : e(A, -1);
		}), N(ne), N(w);
		var ae = U(w, 2), j = V(ae), oe = H(U(V(j), 2));
		N(j);
		var se = U(j, 2), ce = H(se), M = H(U(se, 2));
		N(ae), N(n);
		var le = U(n, 2), ue = (e) => {
			var t = rv(), n = V(t), r = H(U(V(n), 2), !0);
			N(n), N(t), W(() => Z(r, J(s).loading_status)), X(e, t);
		};
		Q(le, (e) => {
			J(s).loading_status && e(ue);
		});
		var de = U(le, 2), fe = (e) => {
			var t = iv(), n = V(t), r = H(U(V(n), 2), !0);
			N(n), N(t), W(() => Z(r, J(s).loading_error)), X(e, t);
		};
		Q(de, (e) => {
			J(s).loading_error && e(fe);
		}), W((e, t, n) => {
			op(a, 1, e, "svelte-troauh"), Z(o, t), Z(S, J(s).hardware_profile.label), Z(C, `${J(s).hardware_profile.backend ?? ""} · ${J(s).hardware_profile.topology ?? ""} · ${J(s).hardware_profile.storage ?? ""}`), Z(oe, `KV ${J(s).kv_cache_type ?? ""}`), Z(ce, `${J(s).models.length ?? ""} model${J(s).models.length === 1 ? "" : "s"}`), Z(M, `VRAM ${n ?? ""} · idle timeout ${J(s).idle_timeout_secs ?? ""}s`);
		}, [
			() => sf(["pill", mm(J(s).state)]),
			() => pm(J(s).state),
			() => J(s).vram_budget_auto ? "auto" : eh(J(s).vram_budget_mb)
		]), X(e, t);
	};
	Q(_t, (e) => {
		J(s) && e(en);
	});
	var tn = U(_t, 2), nn = V(tn), rn = U(nn, 2), an = U(rn, 2), on = (e) => {
		var t = ov(), n = ia(t), i = U(n, 2);
		W(() => {
			rm(n, "aria-selected", J(r) === "cache"), op(n, 1, sf(["tab", J(r) === "cache" && "active"]), "svelte-troauh"), rm(i, "aria-selected", J(r) === "tuning"), op(i, 1, sf(["tab", J(r) === "tuning" && "active"]), "svelte-troauh");
		}), Y("click", n, () => tt("cache")), Y("click", i, () => tt("tuning")), X(e, t);
	};
	Q(an, (e) => {
		J(n) === "advanced" && e(on);
	}), N(tn);
	var F = U(tn, 2), sn = (e) => {
		var t = cv(), n = V(t), r = V(n), i = H(r, !0), a = U(r, 2), s = (e) => {
			var t = sv(), n = H(t, !0);
			W(() => Z(n, J(o).detail)), X(e, t);
		};
		Q(a, (e) => {
			J(o).detail && e(s);
		}), N(n);
		var c = U(n, 2);
		N(t), W(() => {
			op(t, 1, sf(["banner", J(o).tone]), "svelte-troauh"), Z(i, J(o).title);
		}), Y("click", c, () => z(o, null)), X(e, t);
	};
	Q(F, (e) => {
		J(o) && e(sn);
	});
	var I = U(F, 2), cn = (e) => {
		X(e, lv());
	}, ln = (e) => {
		(function(e, t) {
			ct(t, !0), ap(e, _1);
			let n = /* @__PURE__ */ R(""), r = /* @__PURE__ */ R("Say hello in one short sentence."), i = /* @__PURE__ */ R(32), a = /* @__PURE__ */ R(0), o = /* @__PURE__ */ R(!1), s = /* @__PURE__ */ ht(() => {
				let e = t.status?.models ?? [];
				return J(n) && e.some((e) => e.id === J(n)) ? J(n) : e[0]?.id ?? "";
			});
			function c(e) {
				e.preventDefault();
				let n = J(r).trim();
				if (!n || !J(s)) return;
				let c = typeof J(i) == "number" && Number.isFinite(J(i)) ? Math.min(256, Math.max(1, Math.trunc(J(i)))) : 32, l = typeof J(a) == "number" && Number.isFinite(J(a)) ? Math.min(2, Math.max(0, J(a))) : 0;
				t.onRunSmokeTest({
					model: J(s),
					prompt: n,
					max_tokens: c,
					temperature: l,
					enable_thinking: !J(o) && void 0
				});
			}
			let l = /* @__PURE__ */ ht(() => {
				if (!t.check || t.check.gpu_total_mib == null || t.check.gpu_total_mib <= 0 || t.check.gpu_free_mib == null) return null;
				let e = Math.max(0, t.check.gpu_total_mib - t.check.gpu_free_mib);
				return Math.min(100, Math.round(e / t.check.gpu_total_mib * 100));
			}), u = /* @__PURE__ */ ht(() => t.status ? function(e) {
				let t = e.replace(/\/+$/, "");
				return t.endsWith("/v1") ? `${t.slice(0, -3)}/metrics` : `${t}/metrics`;
			}(t.status.endpoint_url) : null);
			var d = g1(), f = V(d), p = (e) => {
				var l = i1(), u = ia(l);
				(function(e, t) {
					ct(t, !0), ap(e, s_);
					let n = /* @__PURE__ */ ht(() => t.status !== null && t.status.models.length === 0), r = /* @__PURE__ */ ht(() => t.status !== null && !t.status.tuned_profile_loaded), i = /* @__PURE__ */ ht(() => t.check ? t.check.models.find((e) => e.verdict === "no_direct_io" || e.verdict === "slow_storage" || e.verdict === "probe_failed") ?? null : null), a = /* @__PURE__ */ ht(() => {
						let e = JSON.stringify(t.status?.plugin_name ?? "layerstream");
						return `[[plugin]]
name = ${e}
exclusive_gpu = true  # evicts on_demand native models during LayerStream requests

[plugin.settings]
idle_timeout_secs = 0  # reap worker synchronously before EOF for exclusive_gpu

[[models]]
model = "unsloth/Qwen3-30B-A3B-GGUF"
provider = ${e}
variant = "Qwen3-30B-A3B-Q4_K_M.gguf"`;
					});
					var o = function() {
						if (j) return md(M, null), M;
						var e = sa(), t = ca(""), n = ta();
						return ha(e, t), ha(e, n), md(t, n), e;
					}(), s = ia(o), c = (e) => {
						var o = o_(), s = U(V(o), 2), c = V(s), l = (e) => {
							var n = r_(), r = V(n), i = H(U(V(r), 4), !0);
							N(r);
							var o = U(r, 2), s = V(o), c = U(s, 2);
							N(o), N(n), W(() => Z(i, J(a))), Y("click", s, function(...e) {
								t.onOpenAdvisor?.apply(this, e);
							}), Y("click", c, () => t.onCopySnippet("Starter [[models]] stanza", J(a))), X(e, n);
						};
						Q(c, (e) => {
							J(n) && e(l);
						});
						var u = U(c, 2), d = (e) => {
							var n = i_(), r = V(n), i = U(V(r), 2), a = H(U(V(i)), !0);
							de(3), N(i), N(r);
							var o = U(r, 2), s = V(o), c = H(s, !0), l = U(s, 2);
							N(o), N(n), W(() => {
								Z(a, t.status?.hardware_profile.label), $(s, "disabled", t.busyOp !== null), Z(c, t.busyOp === "I/O benchmark" ? "Tuning…" : "Run I/O Tuning Sweep");
							}), Y("click", s, function(...e) {
								t.onRunTuneSave?.apply(this, e);
							}), Y("click", l, function(...e) {
								t.onOpenTuning?.apply(this, e);
							}), X(e, n);
						};
						Q(u, (e) => {
							J(r) && e(d);
						});
						var f = U(u, 2), p = (e) => {
							var n = a_(), r = V(n), a = V(r), o = H(a, !0), s = H(U(a, 2), !0);
							N(r);
							var c = H(U(r, 2));
							N(n), W(() => {
								Z(o, J(i).verdict === "slow_storage" ? `Slow storage detected for ${J(i).id}` : J(i).verdict === "probe_failed" ? `Storage probe failed for ${J(i).id}` : `O_DIRECT inactive for ${J(i).id}`), Z(s, J(i).warning ?? "Buffered page-cache reads can stall NVMe layer streaming. Verify the cache sits on local NVMe and re-run the I/O sweep.");
							}), Y("click", c, function(...e) {
								t.onOpenTuning?.apply(this, e);
							}), X(e, n);
						};
						Q(f, (e) => {
							J(i) && e(p);
						}), N(s), N(o), X(e, o);
					};
					Q(s, (e) => {
						(J(n) || J(r) || J(i)) && e(c);
					}), X(e, o), lt();
				})(u, {
					get status() {
						return t.status;
					},
					get check() {
						return t.check;
					},
					get busyOp() {
						return t.busyOp;
					},
					get onOpenAdvisor() {
						return t.onOpenAdvisor;
					},
					get onRunTuneSave() {
						return t.onRunTuneSave;
					},
					get onOpenTuning() {
						return t.onOpenTuning;
					},
					get onCopySnippet() {
						return t.onCopySnippet;
					}
				});
				var d = U(u, 2), f = V(d), p = U(V(f), 2), m = V(p), h = H(m, !0), g = U(m, 2), _ = H(g, !0);
				N(p), N(f);
				var v = U(f, 2), y = (e) => {
					X(e, c_());
				}, b = (e) => {
					var n = m_(), r = V(n), i = U(V(r));
					ep(i, 21, () => t.status.models, (e) => e.id, (e, n) => {
						var r = p_(), i = V(r), a = V(i), o = H(a, !0), s = U(a, 2), c = (e) => {
							var t = l_(), r = H(t, !0);
							W(() => Z(r, J(n).path)), X(e, t);
						};
						Q(s, (e) => {
							t.viewMode === "advanced" && e(c);
						}), N(i);
						var l = U(i), u = H(V(l), !0);
						N(l);
						var d = U(l), f = H(d, !0), p = U(d), m = H(p, !0), h = U(p), g = H(h, !0), _ = U(h), v = V(_), y = (e) => {
							X(e, u_());
						}, b = (e) => {
							X(e, d_());
						}, x = (e) => {
							X(e, f_());
						};
						Q(v, (e) => {
							J(n).has_draft ? e(y) : J(n).has_mtp ? e(b, 1) : e(x, -1);
						}), N(_), N(r), W((e) => {
							Z(o, J(n).id), Z(u, J(n).architecture), Z(f, J(n).n_layers), Z(m, J(n).context_length ?? "—"), Z(g, e);
						}, [() => _m(J(n).file_gib)]), X(e, r);
					}), N(i), N(r), N(n), X(e, n);
				};
				Q(v, (e) => {
					t.status.models.length === 0 ? e(y) : e(b, -1);
				}), N(d);
				var x = U(d, 2), S = (e) => {
					var l = r1(), u = V(l), d = U(V(u), 2), f = (e) => {
						var n = h_(), r = H(n);
						W((e) => Z(r, `${e ?? ""} tok/s`), [() => t.smokeTest.decode_tok_s.toFixed(1)]), X(e, n);
					};
					Q(d, (e) => {
						t.smokeTest && e(f);
					}), N(u);
					var p = U(u, 2), m = V(p), h = V(m), g = U(V(h), 2);
					ep(g, 21, () => t.status.models, (e) => e.id, (e, t) => {
						var n = g_(), r = H(n, !0), i = {};
						W(() => {
							Z(r, J(t).id), i !== (i = J(t).id) && (n.value = (n.__value = i) ?? "");
						}), X(e, n);
					}), N(g);
					var _;
					dp(g), N(h);
					var v = U(h, 2), y = U(V(v), 2);
					em(y), N(v);
					var b = U(v, 2), x = U(V(b), 2);
					em(x), N(b);
					var S = U(b, 2), C = V(S);
					em(C), de(2), N(S), N(m);
					var w = U(m, 2), T = V(w);
					em(T);
					var E = U(T, 2), D = H(E, !0);
					N(w), N(p);
					var O = U(p, 2), ee = (e) => {
						var n = e1(), r = V(n), i = V(r), a = H(i, !0), o = U(i, 2), s = H(o), c = U(o, 2), l = H(c), u = U(c, 2), d = (e) => {
							var n = __(), r = H(n, !0);
							W((e) => Z(r, e), [() => th(t.smokeTest.io_mib_s)]), X(e, n);
						};
						Q(u, (e) => {
							t.smokeTest.io_mib_s > 0 && e(d);
						});
						var f = U(u, 2), p = (e) => {
							var n = __(), r = H(n);
							W(() => Z(r, `${t.smokeTest.resident_layers ?? ""}/${t.smokeTest.total_layers ?? ""} layers pinned`)), X(e, n);
						};
						Q(f, (e) => {
							t.smokeTest.total_layers > 0 && e(p);
						});
						var m = U(f, 2), h = (e) => {
							var n = __(), r = H(n);
							W(() => Z(r, `finish: ${t.smokeTest.finish_reason ?? ""}`)), X(e, n);
						};
						Q(m, (e) => {
							t.smokeTest.finish_reason && e(h);
						}), N(r);
						var g = H(U(r, 2), !0);
						N(n), W((e) => {
							Z(a, t.smokeTest.model), Z(s, `${t.smokeTest.prompt_tokens ?? ""} in / ${t.smokeTest.completion_tokens ?? ""} out tok`), Z(l, `${e ?? ""}s`), Z(g, t.smokeTest.reply || "(empty response)");
						}, [() => t.smokeTest.elapsed_secs.toFixed(2)]), X(e, n);
					};
					Q(O, (e) => {
						t.smokeTest && e(ee);
					});
					var k = U(O, 2), te = (e) => {
						var n = n1(), r = V(n), i = V(r), a = H(i), o = U(i, 2);
						N(r);
						var s = U(r, 2), c = V(s), l = U(V(c));
						ep(l, 21, () => t.smokeHistory, (e) => e.id, (e, t) => {
							var n = t1(), r = V(n), i = H(V(r), !0);
							N(r);
							var a = U(r), o = H(a, !0), s = U(a), c = H(s), l = U(s), u = H(V(l));
							N(l);
							var d = U(l), f = H(d, !0), p = U(d), m = H(p, !0), h = H(U(p));
							N(n), W((e, n, r) => {
								Z(i, J(t).result.model), Z(o, J(t).prompt), Z(c, `${J(t).result.prompt_tokens ?? ""}/${J(t).result.completion_tokens ?? ""}`), Z(u, `${e ?? ""} tok/s`), Z(f, n), Z(m, J(t).result.total_layers > 0 ? `${J(t).result.resident_layers}/${J(t).result.total_layers}` : "—"), Z(h, `${r ?? ""}s`);
							}, [
								() => J(t).result.decode_tok_s.toFixed(1),
								() => th(J(t).result.io_mib_s),
								() => J(t).result.elapsed_secs.toFixed(2)
							]), X(e, n);
						}), N(l), N(c), N(s), N(n), W(() => Z(a, `Session Smoke-Test History (${t.smokeHistory.length ?? ""})`)), Y("click", o, function(...e) {
							t.onClearSmokeHistory?.apply(this, e);
						}), X(e, n);
					};
					Q(k, (e) => {
						t.smokeHistory.length > 0 && e(te);
					}), N(l), W((e) => {
						_ !== (_ = J(s)) && (g.value = (g.__value = _) ?? "", up(g, _)), $(E, "disabled", e), Z(D, t.busyOp === "Smoke test" ? "Generating…" : "Run Smoke Test");
					}, [() => t.busyOp !== null || !J(r).trim() || !J(s)]), cd("submit", p, c), Y("change", g, (e) => z(n, B(e.currentTarget.value))), om(y, () => J(i), (e) => z(i, e)), om(x, () => J(a), (e) => z(a, e)), sm(C, () => J(o), (e) => z(o, e)), om(T, () => J(r), (e) => z(r, e)), X(e, l);
				};
				Q(x, (e) => {
					t.status.models.length > 0 && e(S);
				}), W(() => {
					$(m, "disabled", t.busyOp !== null), Z(h, t.busyOp === "Preflight check" ? "Probing…" : "Run Preflight Check"), op(g, 1, sf(["btn", t.status.loaded && "primary"]), "svelte-1hv0l4q"), $(g, "disabled", t.busyOp !== null || !t.status.loaded), Z(_, t.busyOp === "Unload worker" ? "Unloading…" : "Unload to 0 MB VRAM");
				}), Y("click", m, function(...e) {
					t.onRunCheck?.apply(this, e);
				}), Y("click", g, function(...e) {
					t.onUnload?.apply(this, e);
				}), X(e, l);
			};
			Q(f, (e) => {
				t.status && e(p);
			});
			var m = U(f, 2), h = (e) => {
				var n = d1(), r = V(n), i = H(U(V(r), 2));
				N(r);
				var a = U(r, 2), o = (e) => {
					var n = a1(), r = V(n), i = U(V(r), 2), a = V(i), o = U(a), s = (e) => {
						var t = gd();
						W(() => Z(t, `(${J(l) ?? ""}% used)`)), X(e, t);
					};
					Q(o, (e) => {
						J(l) !== null && e(s);
					}), N(i), N(r);
					var c = U(r, 2);
					rm(c, "aria-valuemin", 0), rm(c, "aria-valuemax", 100);
					var u = V(c);
					let d;
					N(c), N(n), W((e, t) => {
						Z(a, `${e ?? ""} free of ${t ?? ""} `), rm(c, "aria-valuenow", J(l) ?? 0), d = cp(u, "", d, { "--fill-pct": `${J(l) ?? 0}%` });
					}, [() => eh(t.check.gpu_free_mib), () => eh(t.check.gpu_total_mib)]), X(e, n);
				}, s = (e) => {
					X(e, o1());
				}, c = (e) => {
					X(e, s1());
				};
				Q(a, (e) => {
					t.check.use_gpu && t.check.gpu_total_mib != null && t.check.gpu_free_mib != null ? e(o) : t.check.use_gpu ? e(c, -1) : e(s, 1);
				});
				var u = U(a, 2), d = (e) => {
					var n = u1(), r = V(n), i = U(V(r));
					ep(i, 21, () => t.check.models, (e) => e.id, (e, t) => {
						var n = l1(), r = V(n), i = V(r), a = H(i, !0), o = U(i, 2), s = (e) => {
							var n = c1(), r = H(n, !0);
							W(() => Z(r, J(t).warning)), X(e, n);
						};
						Q(o, (e) => {
							J(t).warning && e(s);
						}), N(r);
						var c = U(r), l = H(c, !0), u = U(c), d = H(u, !0), f = U(u), p = V(f), m = H(p, !0);
						N(f);
						var h = U(f), g = H(h, !0), _ = U(h), v = V(_), y = H(v, !0);
						N(_), N(n), W((e, n, r, i, o) => {
							Z(a, J(t).id), Z(l, e), Z(d, n), op(p, 1, sf(["pill", J(t).direct_io ? "good" : "warn"]), "svelte-1hv0l4q"), Z(m, J(t).direct_io ? "Active" : "Buffered"), Z(g, r), op(v, 1, i, "svelte-1hv0l4q"), Z(y, o);
						}, [
							() => _m(J(t).size_gib),
							() => th(J(t).storage_mib_s),
							() => J(t).fits_in_vram ? "Full VRAM" : J(t).est_base_tps > 0 ? `${J(t).est_base_tps.toFixed(2)} tok/s` : "—",
							() => sf(["pill", gm(J(t).verdict)]),
							() => hm(J(t).verdict)
						]), X(e, n);
					}), N(i), N(r), N(n), X(e, n);
				};
				Q(u, (e) => {
					t.check.models.length > 0 && e(d);
				}), N(n), W((e) => Z(i, `Cache I/O: ${e ?? ""}`), [() => th(t.check.cache_storage_mib_s)]), X(e, n);
			};
			Q(m, (e) => {
				t.check && e(h);
			});
			var g = U(m, 2), _ = (e) => {
				var n = h1(), r = U(V(n), 2), i = V(r), a = U(V(i), 2), o = V(a), s = H(o, !0), c = U(o, 2);
				N(a), N(i);
				var l = U(i, 2), d = U(V(l), 2), f = V(d), p = H(f, !0), m = U(f, 2), h = (e) => {
					var n = f1();
					Y("click", n, () => t.onCopySnippet("Prometheus /metrics URL", J(u))), X(e, n);
				};
				Q(m, (e) => {
					J(u) && e(h);
				}), N(d), N(l);
				var g = U(l, 2), _ = U(V(g), 2), v = H(V(_), !0);
				N(_), N(g);
				var y = U(g, 2), b = H(U(V(y), 2));
				N(y);
				var x = U(y, 2), S = H(U(V(x), 2));
				N(x);
				var C = U(x, 2), w = H(U(V(C), 2), !0);
				N(C), N(r);
				var T = U(r, 2), E = V(T), D = U(V(E), 2), O = V(D), ee = H(O, !0), k = U(O, 2), te = (e) => {
					var n = p1();
					Y("click", n, () => t.onCopySnippet("Prometheus metrics text", t.metrics.text)), X(e, n);
				};
				Q(k, (e) => {
					t.metrics && e(te);
				}), N(D), N(E);
				var ne = U(E, 2), re = (e) => {
					var n = m1(), r = H(n, !0);
					W(() => Z(r, t.metrics.text)), X(e, n);
				};
				Q(ne, (e) => {
					t.metrics && e(re);
				}), N(T), N(n), W((e) => {
					Z(s, t.status.endpoint_url), Z(p, J(u)), Z(v, t.status.cache_dir), Z(b, `O_DIRECT ${t.status.prefer_direct_io ? "preferred" : "off"} · threads ${t.status.io_threads ?? t.status.hardware_profile.recommended_io_threads ?? ""}`), Z(S, `model_assets=${t.status.negotiated_capabilities.model_assets ? "yes" : "no"} ·
            plugin_status=${t.status.negotiated_capabilities.plugin_status ? "yes" : "no"}`), Z(w, e), $(O, "disabled", t.busyOp !== null), Z(ee, t.busyOp === "Load metrics" ? "Loading…" : t.metrics ? "Refresh Metrics" : "Load Live Metrics");
				}, [() => nh(t.status.telemetry.last_updated_unix_secs)]), Y("click", c, () => t.onCopySnippet("OpenAI endpoint URL", t.status.endpoint_url)), Y("click", O, function(...e) {
					t.onRefreshMetrics?.apply(this, e);
				}), X(e, n);
			};
			Q(g, (e) => {
				t.status && t.viewMode === "advanced" && e(_);
			}), N(d), X(e, d), lt();
		})(e, {
			get status() {
				return J(s);
			},
			get check() {
				return J(c);
			},
			get smokeTest() {
				return J(l);
			},
			get smokeHistory() {
				return J(u);
			},
			get metrics() {
				return J(d);
			},
			get viewMode() {
				return J(n);
			},
			get busyOp() {
				return J(a);
			},
			onUnload: te,
			onRunCheck: ne,
			onRunSmokeTest: ue,
			onClearSmokeHistory: fe,
			onRefreshMetrics: le,
			onOpenAdvisor: pe,
			onRunTuneSave: he,
			onOpenTuning: me,
			onCopySnippet: ge
		});
	}, un = (e) => {
		(function(e, t) {
			ct(t, !0), ap(e, og);
			let n = /* @__PURE__ */ R(""), r = /* @__PURE__ */ R(""), i = /* @__PURE__ */ R(null), a = /* @__PURE__ */ R(null), o = /* @__PURE__ */ R(!1), s = /* @__PURE__ */ R(""), c = [
				"Qwen/Qwen2.5-14B-Instruct-GGUF",
				"unsloth/Qwen3-30B-A3B-GGUF",
				"bartowski/Llama-3.3-70B-Instruct-GGUF"
			];
			var l = ag(), u = V(l), d = U(V(u), 4);
			(function(e, t) {
				ct(t, !0), ap(e, fh);
				let n = /* @__PURE__ */ R(!1), r = /* @__PURE__ */ R("Qwen3 GGUF");
				function i(e) {
					return e >= 1e6 ? `${(e / 1e6).toFixed(1)}M` : e >= 1e3 ? `${(e / 1e3).toFixed(1)}k` : String(e);
				}
				function a() {
					if (t.busyOp !== null) return;
					let e = J(r).trim();
					e && t.onSearch(e);
				}
				var o = dh(), s = V(o), c = H(s, !0), l = U(s, 2), u = (e) => {
					var o = uh(), s = V(o), c = V(s);
					em(c);
					var l = U(c, 2), u = H(l, !0);
					N(s);
					var d = U(s, 2), f = (e) => {
						var r = lh();
						ep(r, 21, () => t.results, (e) => e.id, (e, r) => {
							var a = ch(), o = V(a), s = V(o), c = H(s, !0), l = U(s, 2), u = H(l), d = U(l, 2), f = (e) => {
								X(e, sh());
							};
							Q(d, (e) => {
								J(r).gated && e(f);
							}), N(o);
							var p = U(o, 2);
							N(a), W((e, n) => {
								Z(c, J(r).id), Z(u, `${e ?? ""} dl · ${n ?? ""} likes`), $(p, "disabled", t.busyOp !== null);
							}, [() => i(J(r).downloads), () => i(J(r).likes)]), Y("click", p, () => {
								t.onPickRepo(J(r).id), z(n, !1);
							}), X(e, a);
						}), N(r), X(e, r);
					};
					Q(d, (e) => {
						t.results.length > 0 && e(f);
					}), N(o), W((e) => {
						$(l, "disabled", e), Z(u, t.busyOp === "Search Hugging Face" ? "Searching…" : "Search Hub");
					}, [() => t.busyOp !== null || J(r).trim().length === 0]), Y("keydown", c, (e) => {
						e.key === "Enter" && (e.preventDefault(), a());
					}), om(c, () => J(r), (e) => z(r, e)), Y("click", l, a), X(e, o);
				};
				Q(l, (e) => {
					J(n) && e(u);
				}), N(o), W(() => {
					rm(s, "aria-expanded", J(n)), Z(c, J(n) ? "Hide Hugging Face Search" : "Browse Hugging Face GGUF Repos…");
				}), Y("click", s, () => z(n, !J(n))), X(e, o), lt();
			})(d, {
				get busyOp() {
					return t.busyOp;
				},
				get results() {
					return t.hfSearchResults;
				},
				get onSearch() {
					return t.onSearchHf;
				},
				onPickRepo: function(e) {
					z(n, B(e)), z(r, "");
					let s = typeof J(i) == "number" && Number.isFinite(J(i)) ? J(i) : void 0, c = typeof J(a) == "number" && Number.isFinite(J(a)) ? J(a) : void 0;
					t.onRecommend({
						repo: e,
						free_ram_gb: s,
						nvme_mib_s: c,
						no_draft: J(o)
					});
				}
			});
			var f = U(d, 2), p = V(f), m = V(p), h = U(V(m), 2);
			em(h), N(m);
			var g = U(m, 2), _ = U(V(g), 2);
			em(_), N(g), N(p);
			var v = U(p, 2);
			ep(U(V(v), 2), 16, () => c, (e) => e, (e, t) => {
				var i = ph(), a = H(i, !0);
				W(() => Z(a, t)), Y("click", i, () => function(e) {
					z(n, B(e)), z(r, "");
				}(t)), X(e, i);
			}), N(v);
			var y = U(v, 2), b = V(y), x = U(V(b), 2);
			em(x), N(b);
			var S = U(b, 2), C = U(V(S), 2);
			em(C), N(S), N(y);
			var w = U(y, 2), T = V(w), E = V(T);
			em(E), de(2), N(T);
			var D = U(T, 2), O = H(D, !0);
			N(w), N(f);
			var ee = U(f, 2), k = (e) => {
				var n = _h(), r = ia(n), i = V(r), a = H(V(i));
				N(i);
				var o = U(i, 2), c = H(o), l = U(o, 2), u = H(l), d = H(U(l, 2));
				N(r);
				var f = U(r, 2), p = (e) => {
					var n = mh(), r = H(U(V(n), 2), !0);
					N(n), W(() => Z(r, t.recommendation.header_peek)), X(e, n);
				};
				Q(f, (e) => {
					t.recommendation.header_peek && e(p);
				});
				var m = U(f, 2), h = V(m), g = U(V(h));
				ep(g, 21, () => t.recommendation.candidates, (e) => e.hf_uri, (e, n) => {
					var r = gh(), i = V(r), a = V(i), o = V(a), c = H(o, !0), l = U(o, 2), u = (e) => {
						X(e, hh());
					};
					Q(l, (e) => {
						J(n).recommended && e(u);
					}), N(a);
					var d = U(a, 2), f = V(d), p = U(f), m = (e) => {
						var t = gd();
						W(() => Z(t, `(${J(n).candidate.shard_count ?? ""} shards)`)), X(e, t);
					};
					Q(p, (e) => {
						J(n).candidate.shard_count > 1 && e(m);
					}), N(d), N(i);
					var h = U(i), g = H(h, !0), _ = U(h), v = V(_), y = V(v);
					let b;
					N(v);
					var x = H(U(v, 2));
					N(_);
					var S = U(_), C = V(S), w = H(C), T = H(U(C, 2));
					N(S);
					var E = U(S), D = V(E), O = H(D, !0);
					N(E);
					var ee = U(E), k = V(ee), te = V(k), ne = H(te, !0), re = U(te, 2), ie = U(re, 2);
					N(k), N(ee), N(r), W((e, i, a, o, s, l) => {
						op(r, 1, sf({ recommended: J(n).recommended }), "svelte-mhd6gp"), Z(c, J(n).candidate.quant), Z(f, `${J(n).candidate.primary_file ?? ""} `), Z(g, e), b = cp(y, "", b, { "--pct": i }), Z(x, `${J(n).pinned_pct ?? ""}% VRAM · ${100 - J(n).pinned_pct}% NVMe`), Z(w, `${a ?? ""}–${o ?? ""} tok/s`), Z(T, `load ~${s ?? ""}s`), op(D, 1, l, "svelte-mhd6gp"), Z(O, J(n).verdict), $(te, "disabled", t.busyOp !== null), Z(ne, t.pullingUri === J(n).hf_uri ? "Pulling…" : "Pull"), $(ie, "disabled", t.busyOp !== null);
					}, [
						() => function(e) {
							if (e == null || !Number.isFinite(e) || e < 0) return "—";
							if (e < 1024) return `${e} B`;
							let t = [
								"KiB",
								"MiB",
								"GiB",
								"TiB"
							], n = e / 1024, r = 0;
							for (; n >= 1024 && r < t.length - 1;) n /= 1024, r += 1;
							return `${n >= 10 ? n.toFixed(1) : n.toFixed(2)} ${t[r]}`;
						}(J(n).candidate.total_bytes),
						() => `${Math.min(100, Math.max(0, J(n).pinned_pct))}%`,
						() => J(n).est_tps_low.toFixed(1),
						() => J(n).est_tps_high.toFixed(1),
						() => J(n).est_load_s.toFixed(1),
						() => sf(["pill", function(e) {
							let t = e.trim().toUpperCase();
							return t === "RESIDENT" || t === "GOOD" || t.includes("VRAM") || t.includes("FIT") || t.includes("HYBRID") ? "good" : t === "VERY_SLOW" || t === "TOO_SLOW_DISK" || t.includes("TOO SLOW") || t.includes("TOO_SLOW") || t.includes("OOM") ? "bad" : t === "SLOW" || t.includes("HEAVY") || t.includes("STREAM") || t.includes("WARN") ? "warn" : "neutral";
						}(J(n).verdict)])
					]), Y("click", te, () => t.onPull(J(n).hf_uri, J(n).candidate.quant)), Y("click", re, () => t.onCopySnippet("Mesh [[models]] snippet", function(e, t, n) {
						let r = [
							"[[models]]",
							`model = ${JSON.stringify(e)}`,
							"provider = \"layerstream\"",
							`variant = ${JSON.stringify(n.candidate.primary_file)}`
						], i = t.trim();
						return i && i !== "main" && (r.push("[models.source]"), r.push(`revision = ${JSON.stringify(i)}`)), r.join("\n");
					}(t.recommendation.repo_id, t.recommendation.revision, J(n)))), Y("click", ie, () => function(e) {
						z(s, B(e.hf_uri)), t.onInspect(e.hf_uri);
					}(J(n))), X(e, r);
				}), N(g), N(h), N(m), W((e, n) => {
					Z(a, `${t.recommendation.repo_id ?? ""}@${t.recommendation.revision ?? ""}`), Z(c, `VRAM: ${e ?? ""} GiB${t.recommendation.vram_fallback ? " (default — override above)" : ""}`), Z(u, `Storage: ${n ?? ""}`), Z(d, `Draft: ${t.recommendation.draft_enabled ? "enabled" : "off"}`);
				}, [() => t.recommendation.free_vram_gib.toFixed(1), () => th(t.recommendation.storage_mib_s)]), X(e, n);
			};
			Q(ee, (e) => {
				t.recommendation && e(k);
			}), N(u);
			var te = U(u, 2), ne = U(V(te), 4), re = V(ne);
			em(re);
			var ie = U(re, 2), A = H(ie, !0);
			N(ne);
			var ae = U(ne, 2), j = (e) => {
				var n = ig(), r = V(n), i = V(r), a = H(i), o = U(i, 2), s = H(o), c = U(o, 2), l = (e) => {
					var n = eg(), r = V(n), i = U(r), a = (e) => {
						var n = gd();
						W(() => Z(n, `(top-${t.inspection.expert_used_count ?? ""})`)), X(e, n);
					};
					Q(i, (e) => {
						t.inspection.expert_used_count && e(a);
					}), N(n), W(() => Z(r, `MoE ${t.inspection.expert_count ?? "?"}x `)), X(e, n);
				};
				Q(c, (e) => {
					t.inspection.is_moe && e(l);
				});
				var u = U(c, 2), d = (e) => {
					var n = tg(), r = H(n);
					W(() => Z(r, `MTP ${t.inspection.mtp_layers ?? ""} heads (self-speculation)`)), X(e, n);
				};
				Q(u, (e) => {
					t.inspection.has_mtp && e(d);
				});
				var f = U(u, 2), p = (e) => {
					X(e, ng());
				};
				Q(f, (e) => {
					t.inspection.is_hybrid_ssm && e(p);
				}), N(r);
				var m = U(r, 2), h = (e) => {
					var n = rg(), r = H(V(n), !0);
					N(n), W(() => Z(r, t.inspection.summary_line)), X(e, n);
				};
				Q(m, (e) => {
					t.inspection.summary_line && e(h);
				});
				var g = U(m, 2), _ = V(g), v = H(U(V(_), 2), !0);
				N(_);
				var y = U(_, 2), b = H(U(V(y), 2), !0);
				N(y);
				var x = U(y, 2), S = H(U(V(x), 2), !0);
				N(x);
				var C = U(x, 2), w = H(U(V(C), 2), !0);
				N(C);
				var T = U(C, 2), E = H(U(V(T), 2));
				N(T);
				var D = U(T, 2), O = H(U(V(D), 2), !0);
				N(D), N(g), N(n), W(() => {
					Z(a, `arch: ${t.inspection.architecture ?? ""}`), Z(s, `GGUF v${t.inspection.gguf_version ?? ""}`), Z(v, t.inspection.name ?? "—"), Z(b, t.inspection.block_count ?? "—"), Z(S, t.inspection.context_length ?? "—"), Z(w, t.inspection.embedding_length ?? "—"), Z(E, `${t.inspection.tensor_count ?? ""} / ${t.inspection.kv_count ?? ""}`), Z(O, t.inspection.has_mtp ? "Built-in MTP ready" : "Recommended for faster streaming");
				}), X(e, n);
			};
			Q(ae, (e) => {
				t.inspection && e(j);
			}), N(te), N(l), W((e, n) => {
				$(D, "disabled", e), Z(O, t.busyOp === "Quant advisor" ? "Analyzing repo…" : "Recommend Quants"), $(ie, "disabled", n), Z(A, t.busyOp === "Inspect GGUF" ? "Inspecting…" : "Inspect Header");
			}, [() => t.busyOp !== null || !J(n).trim(), () => t.busyOp !== null || !J(s).trim()]), cd("submit", f, function(e) {
				e.preventDefault();
				let s = J(n).trim();
				if (!s) return;
				let c = typeof J(i) == "number" && Number.isFinite(J(i)) ? J(i) : void 0, l = typeof J(a) == "number" && Number.isFinite(J(a)) ? J(a) : void 0;
				t.onRecommend({
					repo: s,
					revision: J(r).trim() || void 0,
					free_ram_gb: c,
					nvme_mib_s: l,
					no_draft: J(o)
				});
			}), om(h, () => J(n), (e) => z(n, e)), om(_, () => J(r), (e) => z(r, e)), om(x, () => J(i), (e) => z(i, e)), om(C, () => J(a), (e) => z(a, e)), sm(E, () => J(o), (e) => z(o, e)), cd("submit", ne, function(e) {
				e.preventDefault();
				let n = J(s).trim();
				n && t.onInspect(n);
			}), om(re, () => J(s), (e) => z(s, e)), X(e, l), lt();
		})(e, {
			get recommendation() {
				return J(f);
			},
			get inspection() {
				return J(p);
			},
			get hfSearchResults() {
				return J(m);
			},
			get pullingUri() {
				return J(h);
			},
			get busyOp() {
				return J(a);
			},
			onSearchHf: ae,
			onRecommend: ie,
			onInspect: A,
			onPull: oe,
			onCopySnippet: ge
		});
	}, L = (e) => {
		(function(e, t) {
			ct(t, !0), ap(e, n_);
			let n = /* @__PURE__ */ R(null), r = /* @__PURE__ */ ht(() => t.cache ? t.cache.entries.filter((e) => !e.active).reduce((e, t) => e + t.size_gib, 0) : 0);
			function i(e) {
				z(n, B(e));
			}
			var a = t_(), o = V(a), s = V(o), c = U(V(s), 2), l = H(U(V(c)), !0);
			de(), N(c), N(s);
			var u = U(s, 2), d = V(u), f = (e) => {
				var n = cg(), i = ia(n), a = H(i), o = U(i, 2), s = (e) => {
					var t = sg(), n = H(t);
					W((e) => Z(n, `${e ?? ""} reclaimable`), [() => _m(J(r))]), X(e, t);
				};
				Q(o, (e) => {
					J(r) > .01 && e(s);
				}), W((e) => Z(a, `${t.cache.entry_count ?? ""} file${t.cache.entry_count === 1 ? "" : "s"} · ${e ?? ""}`), [() => _m(t.cache.total_gib)]), X(e, n);
			};
			Q(d, (e) => {
				t.cache && e(f);
			});
			var p = U(d, 2);
			N(u), N(o);
			var m = U(o, 2), h = (e) => {
				X(e, lg());
			}, g = (e) => {
				X(e, ug());
			}, _ = (e) => {
				var r = e_(), a = V(r), o = U(V(a));
				ep(o, 21, () => t.cache.entries, (e) => e.relative_path, (e, r) => {
					var a = _g(), o = V(a), s = V(o), c = H(s, !0), l = H(U(s, 2), !0);
					N(o);
					var u = U(o), d = H(u, !0), f = U(u), p = H(f, !0), m = U(f), h = V(m), g = (e) => {
						X(e, dg());
					}, _ = (e) => {
						X(e, fg());
					};
					Q(h, (e) => {
						J(r).active ? e(g) : e(_, -1);
					}), N(m);
					var v = U(m), y = V(v), b = (e) => {
						var i = pg(), a = V(i), o = U(a, 2);
						N(i), W(() => {
							$(a, "disabled", t.busyOp !== null), $(o, "disabled", t.busyOp !== null);
						}), Y("click", a, () => function(e) {
							z(n, null), t.onDeleteCache(e);
						}(J(r).relative_path)), Y("click", o, () => z(n, null)), X(e, i);
					}, x = (e) => {
						var n = gg(), a = V(n), o = (e) => {
							var n = mg(), i = H(n, !0);
							W(() => {
								$(n, "disabled", t.busyOp !== null), Z(i, t.activatingPath === J(r).relative_path ? "Activating…" : "Activate");
							}), Y("click", n, () => t.onActivateCache(J(r).relative_path)), X(e, n);
						};
						Q(a, (e) => {
							J(r).active || e(o);
						});
						var s = U(a, 2), c = U(s, 2), l = U(c, 2), u = U(l, 2), d = (e) => {
							var n = hg();
							W(() => $(n, "disabled", t.busyOp !== null)), Y("click", n, () => i(J(r).relative_path)), X(e, n);
						};
						Q(u, (e) => {
							J(r).active || e(d);
						}), N(n), W(() => $(s, "disabled", t.busyOp !== null)), Y("click", s, () => t.onInspectCache(rh(t.cache.cache_dir, J(r).relative_path))), Y("click", c, () => t.onCopySnippet("GGUF path", rh(t.cache.cache_dir, J(r).relative_path))), Y("click", l, () => t.onCopySnippet("Plugin config snippet", ih(t.cache.cache_dir, J(r).relative_path))), X(e, n);
					};
					Q(y, (e) => {
						J(n) === J(r).relative_path ? e(b) : e(x, -1);
					}), N(v), N(a), W((e, t) => {
						Z(c, J(r).filename), Z(l, J(r).relative_path), Z(d, e), Z(p, t);
					}, [() => _m(J(r).size_gib), () => nh(J(r).modified_unix_secs)]), X(e, a);
				}), N(o), N(a), N(r), X(e, r);
			};
			Q(m, (e) => {
				t.cache ? t.cache.entries.length === 0 ? e(g, 1) : e(_, -1) : e(h);
			}), N(a), W(() => {
				Z(l, t.cache?.cache_dir ?? "…"), $(p, "disabled", t.busyOp !== null);
			}), Y("click", p, function(...e) {
				t.onRefreshCache?.apply(this, e);
			}), X(e, a), lt();
		})(e, {
			get cache() {
				return J(_);
			},
			get busyOp() {
				return J(a);
			},
			get activatingPath() {
				return J(g);
			},
			onRefreshCache: () => void O(),
			onActivateCache: se,
			onInspectCache: ce,
			onDeleteCache: _e,
			onCopySnippet: ge
		});
	}, dn = (e) => {
		(function(e, t) {
			ct(t, !0), ap(e, m0);
			let n = /* @__PURE__ */ R("auto"), r = /* @__PURE__ */ R(""), i = /* @__PURE__ */ R(!1), a = /* @__PURE__ */ ht(() => t.tune?.profile?.candidates.some((e) => e.cache_influenced) ?? !1), o = /* @__PURE__ */ ht(() => !!(t.tune && t.tune.mode === "run" && !t.tune.saved_path && t.tune.profile));
			function s(e) {
				let n = t.tune?.profile;
				return n != null && e.prefer_direct_io === n.best_prefer_direct_io && e.io_threads === n.best_io_threads;
			}
			var c = p0(), l = V(c), u = V(l), d = U(V(u), 2), f = (e) => {
				var n = e0(), r = H(n);
				W(() => Z(r, `Fingerprint: ${t.tune.hardware_fingerprint ?? ""}`)), X(e, n);
			};
			Q(d, (e) => {
				t.tune && e(f);
			}), N(u);
			var p = U(u, 2), m = V(p), h = V(m), g = U(V(h), 2), _ = V(g);
			_.value = _.__value = "auto";
			var v = U(_);
			v.value = v.__value = "edge";
			var y = U(v);
			y.value = y.__value = "balanced";
			var b = U(y);
			b.value = b.__value = "performance", N(g), dp(g), N(h);
			var x = U(h, 2), S = U(V(x), 2);
			em(S), N(x), N(m);
			var C = U(m, 2), w = V(C), T = V(w);
			em(T), de(2), N(w);
			var E = U(w, 2), D = H(E, !0);
			N(C), N(p), N(l);
			var O = U(l, 2), ee = (e) => {
				var n = f0(), r = V(n), i = V(r), c = V(i), l = H(c, !0), u = U(c, 2), d = V(u), f = (e) => {
					var n = t0(), r = H(U(ia(n)), !0);
					de(), W(() => Z(r, t.tune.tuning_dir)), X(e, n);
				}, p = (e) => {
					var n = r0(), r = U(ia(n)), i = H(r, !0), a = U(r, 2), o = (e) => {
						var n = n0(), r = H(U(ia(n)), !0);
						W(() => Z(r, t.tune.saved_path)), X(e, n);
					};
					Q(a, (e) => {
						t.tune.saved_path && e(o);
					}), W(() => Z(i, t.tune.tuning_dir)), X(e, n);
				};
				Q(d, (e) => {
					J(o) ? e(f) : e(p, -1);
				}), N(u), N(i);
				var m = U(i, 2), h = H(m, !0);
				N(r);
				var g = U(r, 2), _ = (e) => {
					X(e, i0());
				};
				Q(g, (e) => {
					J(a) && e(_);
				});
				var v = U(g, 2), y = (e) => {
					var n = u0(), r = ia(n), i = V(r), a = U(V(i), 2), o = H(V(a), !0);
					N(a), N(i);
					var c = U(i, 2), l = H(U(V(c), 2), !0);
					N(c);
					var u = U(c, 2), d = H(U(V(u), 2), !0);
					N(u);
					var f = U(u, 2), p = H(U(V(f), 2), !0);
					N(f), N(r);
					var m = U(r, 2), h = (e) => {
						var n = l0(), r = V(n), i = U(V(r));
						ep(i, 21, () => t.tune.profile.candidates, (e) => `${e.prefer_direct_io}-${e.io_threads}`, (e, t) => {
							var n = c0(), r = V(n), i = V(r), a = U(i), o = (e) => {
								X(e, a0());
							}, c = /* @__PURE__ */ ht(() => s(J(t)));
							Q(a, (e) => {
								J(c) && e(o);
							}), N(r);
							var l = U(r), u = V(l), d = H(u, !0);
							N(l);
							var f = U(l), p = H(f, !0), m = U(f), h = H(V(m), !0);
							N(m);
							var g = U(m), _ = H(g), v = U(g), y = V(v), b = (e) => {
								X(e, o0());
							}, x = (e) => {
								X(e, s0());
							};
							Q(y, (e) => {
								J(t).cache_influenced ? e(b) : e(x, -1);
							}), N(v), N(n), W((e, r) => {
								op(n, 1, e, "svelte-xq9wng"), Z(i, `${J(t).prefer_direct_io ? "O_DIRECT" : "Buffered"} `), op(u, 1, sf(["pill", J(t).direct_io_active ? "good" : "neutral"]), "svelte-xq9wng"), Z(d, J(t).direct_io_active ? "Yes" : "No"), Z(p, J(t).io_threads), Z(h, r), Z(_, `${J(t).elapsed_ms ?? ""} ms`);
							}, [() => sf({ winner: s(J(t)) }), () => th(J(t).measured_mib_per_s)]), X(e, n);
						}), N(i), N(r), N(n), X(e, n);
					};
					Q(m, (e) => {
						t.tune.profile.candidates.length > 0 && e(h);
					}), W((e) => {
						Z(o, e), Z(l, t.tune.profile.best_prefer_direct_io ? "O_DIRECT" : "Buffered pread"), Z(d, t.tune.profile.best_io_threads), Z(p, t.tune.profile.best_n_batch);
					}, [() => th(t.tune.profile.measured_mib_per_s)]), X(e, n);
				}, b = (e) => {
					var n = d0(), r = H(U(V(n)), !0);
					de(), N(n), W(() => Z(r, t.tune.hardware_profile.label)), X(e, n);
				};
				Q(v, (e) => {
					t.tune.profile ? e(y) : e(b, -1);
				}), N(n), W(() => {
					Z(l, J(o) ? "Unsaved Benchmark Result (Dry Run)" : "Saved Hardware Tuning Profile"), op(m, 1, sf(["pill", J(o) ? "warn" : t.tune.profile ? "good" : "neutral"]), "svelte-xq9wng"), Z(h, J(o) ? "Dry Run" : t.tune.profile ? "Tuned" : "Using Heuristics");
				}), X(e, n);
			};
			Q(O, (e) => {
				t.tune && e(ee);
			}), N(c), W(() => {
				$(E, "disabled", t.busyOp !== null), Z(D, t.busyOp === "I/O benchmark" ? "Running Sweep…" : "Run I/O Benchmark");
			}), cd("submit", p, function(e) {
				e.preventDefault(), t.onRunTune({
					mode: "run",
					profile: J(n),
					model: J(r).trim() || void 0,
					no_save: J(i)
				});
			}), fp(g, () => J(n), (e) => z(n, g.multiple ? function(e, t) {
				if (re(e) && t.some((e) => typeof e == "object" && !!e)) {
					var n = /* @__PURE__ */ new Map();
					for (var r of e) {
						var i = fi(r);
						i !== r && n.set(i, r);
					}
					for (var a = 0; a < t.length; a++) t[a] = n.get(t[a]) ?? t[a];
				}
				return B(t);
			}(J(n), e) : e)), om(S, () => J(r), (e) => z(r, e)), sm(T, () => J(i), (e) => z(i, e)), X(e, c), lt();
		})(e, {
			get tune() {
				return J(v);
			},
			get busyOp() {
				return J(a);
			},
			onRunTune: et
		});
	};
	Q(I, (e) => {
		J(i) && !J(s) ? e(cn) : J(r) === "overview" ? e(ln, 1) : J(r) === "advisor" ? e(un, 2) : J(r) === "cache" ? e(L, 3) : e(dn, -1);
	}), N(nt), W((e) => {
		cp(nt, e), Z(ot, t.page.label || "LayerStream"), op(pt, 1, sf(["seg", J(n) === "simple" && "active"]), "svelte-troauh"), rm(pt, "aria-pressed", J(n) === "simple"), op(mt, 1, sf(["seg", J(n) === "advanced" && "active"]), "svelte-troauh"), rm(mt, "aria-pressed", J(n) === "advanced"), $(gt, "disabled", J(a) !== null), rm(nn, "aria-selected", J(r) === "overview"), op(nn, 1, sf(["tab", J(r) === "overview" && "active"]), "svelte-troauh"), rm(rn, "aria-selected", J(r) === "advisor"), op(rn, 1, sf(["tab", J(r) === "advisor" && "active"]), "svelte-troauh");
	}, [() => ah(t.host.appearance)]), Y("click", pt, () => T("simple")), Y("click", mt, () => T("advanced")), Y("click", gt, () => D(!1)), Y("click", nn, () => tt("overview")), Y("click", rn, () => tt("advisor")), X(e, nt), lt();
}
hs(["click"]);
// node_modules/svelte/src/reactivity/set.js
var pv = [
	"forEach",
	"isDisjointFrom",
	"isSubsetOf",
	"isSupersetOf"
], mv = [
	"difference",
	"intersection",
	"symmetricDifference",
	"union"
], hv = !1, gv = class e extends Set {
	#e = /* @__PURE__ */ new Map();
	#t = /* @__PURE__ */ R(0);
	#n = /* @__PURE__ */ R(0);
	#r = il || -1;
	constructor(e) {
		if (super(), e) {
			for (var t of e) super.add(t);
			this.#n.v = super.size;
		}
		hv || this.#a();
	}
	#i(e) {
		return il === this.#r ? /* @__PURE__ */ R(e) : ii(e);
	}
	#a() {
		hv = !0;
		var t = e.prototype, n = Set.prototype;
		for (let e of pv) t[e] = function(...t) {
			return J(this.#t), n[e].apply(this, t);
		};
		for (let r of mv) t[r] = function(...t) {
			J(this.#t);
			var i = n[r].apply(this, t);
			return new e(i);
		};
	}
	has(e) {
		var t = super.has(e), n = this.#e, r = n.get(e);
		if (r === void 0) {
			if (!t) return J(this.#t), !1;
			r = this.#i(!0), n.set(e, r);
		}
		return J(r), t;
	}
	add(e) {
		return oi(this.#t), super.has(e) || (super.add(e), si(this.#n, super.size), ui(this.#t)), this;
	}
	delete(e) {
		var t = this.#e, n = t.get(e);
		oi(this.#t);
		var r = super.delete(e);
		return n !== void 0 && (t.delete(e), si(n, !1)), r && (si(this.#n, super.size), ui(this.#t)), r;
	}
	clear() {
		if (oi(this.#t), super.size !== 0) {
			super.clear();
			var e = this.#e;
			for (var t of e.values()) si(t, !1);
			e.clear(), si(this.#n, 0), ui(this.#t);
		}
	}
	keys() {
		return this.values();
	}
	values() {
		return J(this.#t), super.values();
	}
	entries() {
		return J(this.#t), super.entries();
	}
	[Symbol.iterator]() {
		return this.keys();
	}
	get size() {
		return J(this.#n);
	}
}, 
// src/SettingsSection.svelte
_v = /* @__PURE__ */ n("<section class=\"settings svelte-ptojff\"><header class=\"hdr svelte-ptojff\"><h3 class=\"svelte-ptojff\"> </h3> <p class=\"sub svelte-ptojff\">Streaming memory budget, idle eviction, KV quantization, and Hugging Face cache defaults.</p></header> <div class=\"grid svelte-ptojff\"><div class=\"field svelte-ptojff\"><label for=\"ls-vram-budget\">VRAM Budget (<code>auto</code> or MiB)</label> <div class=\"row svelte-ptojff\"><input id=\"ls-vram-budget\" type=\"text\" placeholder=\"auto\" class=\"svelte-ptojff\"/> <button type=\"button\" class=\"svelte-ptojff\">Save</button></div></div> <div class=\"field svelte-ptojff\"><label for=\"ls-idle-timeout\">Idle Eviction Timeout (seconds, 0 = immediate)</label> <div class=\"row svelte-ptojff\"><input id=\"ls-idle-timeout\" type=\"number\" min=\"0\" step=\"1\" class=\"svelte-ptojff\"/> <button type=\"button\" class=\"svelte-ptojff\">Save</button></div></div> <div class=\"field svelte-ptojff\"><label for=\"ls-kv-cache\">KV Cache Quantization</label> <div class=\"row svelte-ptojff\"><select id=\"ls-kv-cache\" class=\"svelte-ptojff\"><option>f16 (full precision)</option><option>q8_0 (balanced default)</option><option>q4_0 (lowest VRAM)</option></select></div></div> <div class=\"field svelte-ptojff\"><label for=\"ls-profile\">Hardware Scheduling Profile</label> <div class=\"row svelte-ptojff\"><select id=\"ls-profile\" class=\"svelte-ptojff\"><option>auto (detect hardware)</option><option>edge (low-VRAM / Jetson)</option><option>balanced</option><option>performance</option></select></div></div> <label class=\"field toggle svelte-ptojff\"><input type=\"checkbox\" class=\"svelte-ptojff\"/> <span>Enable low-VRAM edge preset (CPU embeddings + streamed output head)</span></label> <label class=\"field toggle svelte-ptojff\"><input type=\"checkbox\" class=\"svelte-ptojff\"/> <span>Allow streaming oversized models from slow storage (&lt; 150 MiB/s)</span></label> <div class=\"field svelte-ptojff\"><label for=\"ls-draft-model\">Default Speculative Draft Model</label> <div class=\"row svelte-ptojff\"><input id=\"ls-draft-model\" type=\"text\" placeholder=\"auto, local path, or hf:// URI\" class=\"svelte-ptojff\"/> <button type=\"button\" class=\"svelte-ptojff\">Save</button></div></div> <div class=\"field svelte-ptojff\"><label for=\"ls-cache-dir\">Hugging Face GGUF Cache Directory</label> <div class=\"row svelte-ptojff\"><input id=\"ls-cache-dir\" type=\"text\" placeholder=\"Default: $XDG_CACHE_HOME/layerstream/models\" class=\"svelte-ptojff\"/> <button type=\"button\" class=\"svelte-ptojff\">Save</button></div></div> <div class=\"field svelte-ptojff\"><label for=\"ls-attach-url\">Upstream URL (Optional Attach Mode)</label> <div class=\"row svelte-ptojff\"><input id=\"ls-attach-url\" type=\"text\" placeholder=\"Leave empty for local managed mode, or http://host:8080/v1\" class=\"svelte-ptojff\"/> <button type=\"button\" class=\"svelte-ptojff\">Save</button></div></div></div> <p class=\"footnote svelte-ptojff\">Settings persist to your Mesh-LLM plugin config and take effect when LayerStream starts or reloads.</p></section>"), ey = {
	hash: "svelte-ptojff",
	code: ".settings.svelte-ptojff {background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius-lg);color:var(--ls-fg);display:grid;gap:12px;padding:14px 16px;}.hdr.svelte-ptojff h3:where(.svelte-ptojff) {font-size:1rem;font-weight:600;margin:0 0 4px;}.sub.svelte-ptojff {color:var(--ls-muted);font-size:0.85rem;margin:0;}.grid.svelte-ptojff {display:grid;gap:12px;grid-template-columns:repeat(auto-fit, minmax(320px, 1fr));}.footnote.svelte-ptojff {border-top:1px solid var(--ls-border-soft);color:var(--ls-muted);font-size:0.78rem;margin:2px 0 0;padding-top:10px;}.field.svelte-ptojff {display:grid;font-size:0.85rem;gap:6px;}.toggle.svelte-ptojff {align-items:center;display:flex;gap:8px;grid-column:1 / -1;}.row.svelte-ptojff {display:flex;gap:8px;}input[type=\"number\"].svelte-ptojff,\n  input[type=\"text\"].svelte-ptojff,\n  select.svelte-ptojff {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);flex:1;font:inherit;min-width:0;padding:6px 10px;}button.svelte-ptojff {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);cursor:pointer;font:inherit;padding:6px 12px;}input.svelte-ptojff:focus-visible,\n  select.svelte-ptojff:focus-visible,\n  button.svelte-ptojff:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}button.svelte-ptojff:disabled {cursor:not-allowed;opacity:0.5;}"
};
function ty(e, t) {
	ct(t, !0), ap(e, ey);
	function n(e, t) {
		switch (t) {
			case "vram_budget_mb": return String(e.vram_budget_mb ?? "auto");
			case "idle_timeout_secs": {
				let t = Number(e.idle_timeout_secs ?? 60);
				return Number.isFinite(t) && t >= 0 ? Math.trunc(t) : 60;
			}
			case "kv_cache_type": return String(e.kv_cache_type ?? "q8_0");
			case "profile": return String(e.profile ?? "auto");
			case "low_vram": return !!(e.low_vram ?? !1);
			case "allow_slow": return !!(e.allow_slow ?? !1);
			case "draft_model": return String(e.draft_model ?? "");
			case "cache_dir": return String(e.cache_dir ?? "");
			case "url": return String(e.url ?? "");
		}
	}
	let r = /* @__PURE__ */ new Set([
		"kv_cache_type",
		"profile",
		"low_vram",
		"allow_slow"
	]), i = /* @__PURE__ */ R({}), a = /* @__PURE__ */ R({}), o = /* @__PURE__ */ R(null), s = new gv(), c = !0;
	um(() => (c = !0, () => {
		c = !1;
	}));
	let l = /* @__PURE__ */ ht(() => {
		let e = t.host.config.visible.settings ?? {};
		return {
			vram_budget_mb: J(i).vram_budget_mb ?? n(e, "vram_budget_mb"),
			idle_timeout_secs: J(i).idle_timeout_secs ?? n(e, "idle_timeout_secs"),
			kv_cache_type: J(i).kv_cache_type ?? n(e, "kv_cache_type"),
			profile: J(i).profile ?? n(e, "profile"),
			low_vram: J(i).low_vram ?? n(e, "low_vram"),
			allow_slow: J(i).allow_slow ?? n(e, "allow_slow"),
			draft_model: J(i).draft_model ?? n(e, "draft_model"),
			cache_dir: J(i).cache_dir ?? n(e, "cache_dir"),
			url: J(i).url ?? n(e, "url")
		};
	});
	function u(e) {
		let t = J(a)[e];
		return t === void 0 ? J(l)[e] : t;
	}
	function d(e, t) {
		z(a, {
			...J(a),
			[e]: t
		});
	}
	function f(e) {
		if (!(e in J(a))) return;
		let t = { ...J(a) };
		delete t[e], z(a, t);
	}
	async function p(e, l) {
		if (e === "vram_budget_mb") {
			let e = String(l).trim();
			if (e !== "auto" && !/^\d+$/.test(e)) {
				t.host.notifications.show({
					title: "Invalid VRAM budget",
					description: "Enter \"auto\" or a non-negative integer MiB value.",
					tone: "error"
				});
				return;
			}
		}
		if (e === "idle_timeout_secs") {
			let e = Number(l);
			if (!Number.isFinite(e) || e < 0) {
				t.host.notifications.show({
					title: "Invalid idle timeout",
					description: "Enter 0 or a positive number of seconds.",
					tone: "error"
				});
				return;
			}
		}
		if (e === "url") {
			let e = String(l).trim();
			if (e && !function(e) {
				let t = e.trim();
				if (!t || /[\s\u0000-\u001f\u007f\\?#]/.test(t)) return !1;
				try {
					let e = new URL(t);
					if (e.protocol !== "http:" && e.protocol !== "https:" || !e.hostname || e.username || e.password || e.search || e.hash) return !1;
					let n = t.slice(t.indexOf("://") + 3).split("/")[0] ?? "";
					return !(!n || n.includes("@"));
				} catch {
					return !1;
				}
			}(e)) {
				t.host.notifications.show({
					title: "Invalid upstream URL",
					description: "Enter an http:// or https:// base URL without credentials, query, or fragment, or leave empty for local managed mode.",
					tone: "error"
				});
				return;
			}
		}
		s.add(e);
		try {
			let r = await t.host.config.requestMutation({
				plugin: t.host.plugin.name,
				settings: { [e]: l }
			});
			if (!c) return;
			let s = r?.settings && Object.hasOwn(r.settings, e) ? n(r.settings, e) : l;
			if (z(i, {
				...J(i),
				[e]: s
			}), e === "idle_timeout_secs") J(o) !== null && J(o).trim() === String(l) && z(o, null);
			else {
				let t = J(a)[e];
				(typeof t == "string" ? t.trim() : t) === l && f(e);
			}
			t.host.notifications.show({
				title: "LayerStream setting updated",
				description: `${e} = ${String(s)}`,
				tone: "success"
			});
		} catch (n) {
			if (!c) return;
			r.has(e) && J(a)[e] === l && f(e), t.host.notifications.show({
				title: "Failed updating setting",
				description: fm(n),
				tone: "error"
			});
		} finally {
			c && s.delete(e);
		}
	}
	var m = _v(), h = V(m), g = H(V(h), !0);
	de(2), N(h);
	var _ = U(h, 2), v = V(_), y = U(V(v), 2), b = V(y);
	em(b);
	var x = U(b, 2);
	N(y), N(v);
	var S = U(v, 2), C = U(V(S), 2), w = V(C);
	em(w);
	var T = U(w, 2);
	N(C), N(S);
	var E = U(S, 2), D = U(V(E), 2), O = V(D), ee = V(O);
	ee.value = ee.__value = "f16";
	var k = U(ee);
	k.value = k.__value = "q8_0";
	var te = U(k);
	te.value = te.__value = "q4_0", N(O);
	var ne;
	dp(O), N(D), N(E);
	var re = U(E, 2), ie = U(V(re), 2), A = V(ie), ae = V(A);
	ae.value = ae.__value = "auto";
	var j = U(ae);
	j.value = j.__value = "edge";
	var oe = U(j);
	oe.value = oe.__value = "balanced";
	var se = U(oe);
	se.value = se.__value = "performance", N(A);
	var ce;
	dp(A), N(ie), N(re);
	var M = U(re, 2), le = V(M);
	em(le), de(2), N(M);
	var ue = U(M, 2), fe = V(ue);
	em(fe), de(2), N(ue);
	var pe = U(ue, 2), me = U(V(pe), 2), he = V(me);
	em(he);
	var ge = U(he, 2);
	N(me), N(pe);
	var _e = U(pe, 2), et = U(V(_e), 2), tt = V(et);
	em(tt);
	var nt = U(tt, 2);
	N(et), N(_e);
	var rt = U(_e, 2), it = U(V(rt), 2), P = V(it);
	em(P);
	var at = U(P, 2);
	N(it), N(rt), N(_), de(2), N(m), W((e, n, r, i, a, o, s, c, l, u, d, f, p, h, _, v, y, S, C) => {
		cp(m, e), Z(g, t.section.title), tm(b, n), $(x, "disabled", r), tm(w, i), $(T, "disabled", a), $(O, "disabled", o), ne !== (ne = s) && (O.value = (O.__value = ne) ?? "", up(O, ne)), $(A, "disabled", c), ce !== (ce = l) && (A.value = (A.__value = ce) ?? "", up(A, ce)), nm(le, u), $(le, "disabled", d), nm(fe, f), $(fe, "disabled", p), tm(he, h), $(ge, "disabled", _), tm(tt, v), $(nt, "disabled", y), tm(P, S), $(at, "disabled", C);
	}, [
		() => ah(t.host.appearance),
		() => u("vram_budget_mb"),
		() => s.has("vram_budget_mb"),
		() => J(o) ?? String(J(l).idle_timeout_secs),
		() => s.has("idle_timeout_secs"),
		() => s.has("kv_cache_type"),
		() => u("kv_cache_type"),
		() => s.has("profile"),
		() => u("profile"),
		() => u("low_vram"),
		() => s.has("low_vram"),
		() => u("allow_slow"),
		() => s.has("allow_slow"),
		() => u("draft_model"),
		() => s.has("draft_model"),
		() => u("cache_dir"),
		() => s.has("cache_dir"),
		() => u("url"),
		() => s.has("url")
	]), Y("input", b, (e) => d("vram_budget_mb", e.currentTarget.value)), Y("click", x, () => p("vram_budget_mb", u("vram_budget_mb").trim())), Y("input", w, (e) => z(o, B(e.currentTarget.value))), Y("click", T, () => {
		let e = (J(o) ?? String(J(l).idle_timeout_secs)).trim();
		/^\d+$/.test(e) ? p("idle_timeout_secs", Number(e)) : t.host.notifications.show({
			title: "Invalid idle timeout",
			description: "Enter 0 or a non-negative integer number of seconds.",
			tone: "error"
		});
	}), Y("change", O, (e) => {
		let t = e.currentTarget.value;
		d("kv_cache_type", t), p("kv_cache_type", t);
	}), Y("change", A, (e) => {
		let t = e.currentTarget.value;
		d("profile", t), p("profile", t);
	}), Y("change", le, (e) => {
		let t = e.currentTarget.checked;
		d("low_vram", t), p("low_vram", t);
	}), Y("change", fe, (e) => {
		let t = e.currentTarget.checked;
		d("allow_slow", t), p("allow_slow", t);
	}), Y("input", he, (e) => d("draft_model", e.currentTarget.value)), Y("click", ge, () => p("draft_model", u("draft_model").trim())), Y("input", tt, (e) => d("cache_dir", e.currentTarget.value)), Y("click", nt, () => p("cache_dir", u("cache_dir").trim())), Y("input", P, (e) => d("url", e.currentTarget.value)), Y("click", at, () => p("url", u("url").trim())), X(e, m), lt();
}
hs([
	"input",
	"click",
	"change"
]);
// src/components/LogsStreamingContribution.svelte
var ny = /* @__PURE__ */ n("<span class=\"contrib svelte-1ar2l3z\"><button type=\"button\"> </button></span>"), ry = {
	hash: "svelte-1ar2l3z",
	code: ".contrib.svelte-1ar2l3z {align-items:center;display:inline-flex;}.pill-btn.svelte-1ar2l3z {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:999px;color:var(--ls-fg);cursor:pointer;font:inherit;font-size:0.78rem;font-weight:600;padding:2px 10px;white-space:nowrap;}.pill-btn.good.svelte-1ar2l3z {border-color:var(--ls-good);color:var(--ls-good);}.pill-btn.warn.svelte-1ar2l3z {border-color:var(--ls-warn);color:var(--ls-warn);}.pill-btn.bad.svelte-1ar2l3z {border-color:var(--ls-bad);color:var(--ls-bad);}.pill-btn.svelte-1ar2l3z:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}"
};
function iy(e, t) {
	ct(t, !0), ap(e, ry);
	let n = /* @__PURE__ */ R(null), r = /* @__PURE__ */ ht(() => J(n) ? J(n).state === "error" ? {
		label: "LayerStream · Error",
		tone: "bad"
	} : J(n).loaded ? {
		label: `LayerStream · Loaded${J(n).telemetry.last_decode_tok_s > 0 ? ` · ${J(n).telemetry.last_decode_tok_s.toFixed(1)} tok/s` : ""}`,
		tone: "warn"
	} : {
		label: "LayerStream · 0 MB Idle",
		tone: "good"
	} : {
		label: "LayerStream",
		tone: "neutral"
	}), i = /* @__PURE__ */ ht(() => t.subject.slot === "logs_request" ? `Open LayerStream console (request ${t.subject.requestId})` : "Open LayerStream console");
	um(() => {
		let e = new AbortController();
		return dm(t.host, "status", {}, e.signal).then((t) => {
			e.signal.aborted || z(n, t);
		}).catch(() => {}), () => e.abort();
	});
	var a = ny(), o = V(a), s = H(o, !0);
	N(a), W((e) => {
		cp(a, e), op(o, 1, sf(["pill-btn", J(r).tone]), "svelte-1ar2l3z"), rm(o, "title", J(i)), Z(s, J(r).label);
	}, [() => ah(t.host.appearance)]), Y("click", o, () => t.host.navigation.openPluginPage("streaming")), X(e, a), lt();
}
hs(["click"]);
// src/register-mesh-plugin-ui.ts
async function r(e) {
	return {
		pages: { streaming: ({ element: e, host: t, page: n }) => {
			let r = tf(fv, {
				target: e,
				props: {
					host: t,
					page: n
				}
			});
			return { unmount: () => af(r) };
		} },
		configSections: { settings: ({ element: e, host: t, section: n }) => {
			let r = tf(ty, {
				target: e,
				props: {
					host: t,
					section: n
				}
			});
			return { unmount: () => af(r) };
		} },
		contributions: { "logs-streaming": ({ element: e, host: t, subject: n }) => {
			let r = tf(iy, {
				target: e,
				props: {
					host: t,
					subject: n
				}
			});
			return { unmount: () => af(r) };
		} }
	};
}
export { r as registerMeshPluginUi };
