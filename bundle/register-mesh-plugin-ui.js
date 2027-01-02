// node_modules/svelte/src/internal/shared/utils.js
var ie = Array.isArray, et = Array.prototype.indexOf, gd = Array.prototype.includes, ay = Array.from, i = Object.defineProperty, a = Object.getOwnPropertyDescriptor, o = Object.getOwnPropertyDescriptors, s = Object.prototype, c = Array.prototype, l = Object.getPrototypeOf, u = Object.isExtensible, d = Object.prototype.hasOwnProperty, f = () => {}, p = 2048, m = 4096, h = 8192, g = 16384, _ = 32768, v = 1 << 25, y = 65536, b = 1 << 19, x = 1 << 28, S = 1 << 21, C = 1 << 22, w = 1 << 23, T = 1 << 26, E = Symbol("$state"), D = Symbol("component"), O = Symbol("attributes"), ee = Symbol("class"), te = Symbol("style"), ne = Symbol("text"), re = Symbol("form reset"), e = !!globalThis.document?.contentType && /* @__PURE__ */ globalThis.document.contentType.includes("xml"), 
// node_modules/svelte/src/constants.js
ae = {}, k = Symbol("uninitialized");
function oe(e) {
	console.warn("https://svelte.dev/e/hydration_mismatch");
}
// node_modules/svelte/src/internal/client/dom/hydration.js
var A = !1;
function se(e) {
	A = e;
}
var ce = !1;
function le(e) {
	ce = e;
}
var j;
function ue(e) {
	if (e === null) throw oe(), ae;
	return j = e;
}
function de() {
	return ue(/* @__PURE__ */ ia(j));
}
function M(e) {
	if (A) {
		if (/* @__PURE__ */ ia(j) !== null) throw oe(), ae;
		j = e;
	}
}
function fe(e = 1) {
	if (A) {
		for (var t = e, n = j; t--;) n = /* @__PURE__ */ ia(n);
		j = n;
	}
}
function pe(e = !0) {
	for (var t = 0, n = j;;) {
		if (fa(n) === 8) {
			var r = to(n) ?? "";
			if (r === "]") {
				if (t === 0) return n;
				--t;
			} else (r === "[" || r === "[!" || r.startsWith("[?") || r[0] === "[" && !isNaN(Number(r.slice(1)))) && (t += 1);
		}
		var i = /* @__PURE__ */ ia(n);
		e && eo(n), n = i;
	}
}
function me(e) {
	if (!e || fa(e) !== 8) throw oe(), ae;
	return to(e) ?? "";
}
// node_modules/svelte/src/internal/client/reactivity/equality.js
function he(e) {
	return e === this.v;
}
function ge(e) {
	return !function(e, t) {
		return e == e ? e !== t || typeof e == "object" && !!e || typeof e == "function" : t == t;
	}(e, this.v);
}
function _e(e) {
	throw Error("https://svelte.dev/e/effect_update_depth_exceeded");
}
function t(e) {
	throw Error("https://svelte.dev/e/invalid_bundler_config");
}
// node_modules/svelte/src/internal/client/dom/task.js
var tt = [];
function nt() {
	var e = tt;
	tt = [], function(e) {
		for (var t = 0; t < e.length; t++) e[t]();
	}(e);
}
function rt(e) {
	if (tt.length === 0 && !gn) {
		var t = tt;
		queueMicrotask(() => {
			t === tt && nt();
		});
	}
	tt.push(e);
}
function it() {
	for (; tt.length > 0;) nt();
}
// node_modules/svelte/src/internal/client/reactivity/status.js
var at = ~(p | m);
function N(e, t) {
	e.f = e.f & at | t;
}
function ot(e) {
	e.f & 512 || e.edges === null ? N(e, 0) : N(e, m);
}
// node_modules/svelte/src/internal/client/context.js
var st = null;
function ct(e) {
	st = e;
}
function lt(e, t = !1, n) {
	st = {
		p: st,
		i: !1,
		c: null,
		e: null,
		s: e,
		x: null,
		r: G,
		l: null
	};
}
function ut(e) {
	var t = st, n = t.e;
	if (n !== null) {
		t.e = null;
		for (var r of n) po(r);
	}
	return e !== void 0 && (t.x = e), t.i = !0, st = t.p, dt(e);
}
function dt(e = {}) {
	return i(e, D, { value: !0 }), e;
}
function ft() {
	return !0;
}
// node_modules/svelte/src/internal/client/custom-renderer/state.js
var pt = null;
function mt(e) {
	for (; e.merged !== null;) e = e.merged;
	return e;
}
/*#__NO_SIDE_EFFECTS__*/
function ht(e) {
	var t = 2 | p;
	return G !== null && (G.f |= b), {
		ctx: st,
		deps: null,
		dv: null,
		edges: null,
		effects: null,
		equals: he,
		f: t,
		fn: e,
		reactions: null,
		mv: 0,
		rv: 0,
		v: k,
		wv: 0,
		parent: G,
		ac: null
	};
}
/*#__NO_SIDE_EFFECTS__*/
function gt(e) {
	let t = /* @__PURE__ */ ht(e);
	return mc(t), t;
}
/*#__NO_SIDE_EFFECTS__*/
function _t(e) {
	let t = /* @__PURE__ */ ht(e);
	return t.equals = ge, t;
}
function en(e) {
	var t = e.effects;
	if (t !== null) {
		e.effects = null;
		for (var n = 0; n < t.length; n += 1) as(t[n]);
	}
}
function tn(e) {
	var t = G, n = e.parent;
	if (!ac && n !== null && e.v !== k && n.f & 24576) return console.warn("https://svelte.dev/e/derived_inert"), ot(e), e.v;
	fc(n);
	try {
		return en(e), au(e);
	} finally {
		fc(t);
	}
}
function nn(e) {
	if (nu(e)) {
		var t = mn?.records, n = t?.get(e), r = n === void 0 ? null : eu(e);
		if (n !== void 0 && hl(n.deps, n.dv, r)) {
			if (tu(r)) return;
			t.delete(e), uu(e, n);
		} else tn(e);
	}
}
function rn(e) {
	return e;
}
function an(e) {
	if (e.effects !== null) for (let t of e.effects) t.teardown && t.fn !== null && gu(t);
}
// node_modules/svelte/src/internal/client/reactivity/batch.js
var on = null, sn = null, P = null, cn = null, F = null;
function ln(e) {
	F = e;
}
function un(e) {
	var t = F = {
		reverted_values: new Map(F?.reverted_values),
		derived_cache: null,
		parent: F
	};
	for (let [n, r] of e ?? []) t.reverted_values.set(n, r);
	return t;
}
function dn(e, t) {
	for (var n = F; n !== null; n = n.parent) {
		var r = n.reverted_values;
		if (t !== void 0) {
			var i = r.get(e);
			if (i === void 0 || i.v === fn(e)) continue;
			r.set(t, {
				v: t.v,
				wv: pl(),
				e: !1,
				assigned: !1
			});
		}
		r.delete(e), n.derived_cache?.clear();
	}
}
var I = null;
function fn(e) {
	return (I?.get(e) ?? e).v;
}
var pn = null, mn = null, hn = null, gn = !1, _n = null, er = null, tr = 0, nr = 0;
function rr() {
	return ++nr;
}
var ir = 1, ar = null, or = 0, sr = [], cr = [], lr = class e {
	id = ir++;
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
		sn === null ? on = sn = this : (sn.next = this, this.prev = sn), sn = this;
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
		if (P = cn = this, this.#n !== null && this.#r.length > 0) {
			for (let e of this.#r) {
				var t = this.#n.get(e) ?? 0;
				t <= 1 ? this.#n.delete(e) : this.#n.set(e, t - 1);
			}
			this.#r.length = 0;
		}
		if (F?.derived_cache?.clear(), this.started = !0, ar = this.id, this.#a !== null) {
			for (let [e, t] of this.#a) this.#x(e, t);
			this.#a.clear();
		}
		this.activate();
		var n = _n = [], r = [], i = er = [];
		for (or + 1; this.#o.length > 0;) {
			tr++ > 1e3 && (this.#C(), fr());
			var a = ++or, o = this.#d(a);
			sr.push(o), cr.push(a);
			try {
				for (let e = 0; e < o.length; e++) {
					var s = o[e];
					s.f & 16384 || this.#m(s, n, r, a);
				}
			} catch (e) {
				let t = this.#l();
				if (t) this.#y(r), this.#y(n), this.#y(this.#o), this.#y(i);
				else {
					for (let e of this.#o) N(e, 0);
					for (let e of i) N(e, 0);
				}
				this.#o = [];
				for (let e of o) ii(e, 0);
				throw t || this.discard(), e;
			} finally {
				sr.pop(), cr.pop();
			}
			if (this.#o.length > 0) {
				for (let e of r) this.#o.push(e);
				for (let e of n) this.#o.push(e);
				r.length = 0, n.length = 0;
			}
		}
		if (P = null, i.length > 0) {
			var c = e.ensure();
			for (let e of i) e.f & 6144 && c.schedule(e, m);
		}
		if (er = _n = null, this.merge_requests !== null && this.merge_requests.size > 0) {
			let e = Array.from(this.merge_requests, mt).filter((e) => e !== this && e.linked && !e.is_fork).sort((e, t) => e.id - t.id);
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
		var p = pr, h = mr;
		try {
			pr = !0, ei(n, ei(r));
		} finally {
			pr = p, mr = h;
		}
		this.#i?.resolve();
		var g = P;
		if (this.#n?.size || this.#o.length !== 0 && g === null || this.#C(), g !== null && F !== null) for (let [e, t] of F.reverted_values) g.previous.get(e)?.wv !== t.wv && F.reverted_values.delete(e);
		return g;
	}
	#m(e, t, n, r) {
		e.wv = r - 1;
		for (var i = e.first; i !== null;) {
			var a = i.f, o = !!(a & 96);
			if (!(o && i.wv < r || a & 139264 || this.#u(i)) && i.fn !== null) {
				o ? a & 64 && (i.wv = r - 1) : a & 4 ? t.push(i) : a & 1048576 ? n.push(i) : nu(i) && gu(i);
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
			r !== 0 && (this.#v(n, n.dv === null ? m : r), N(n, 0));
		}
	}
	capture(e, t, n, r = !1, i = null) {
		var a = this.previous.get(e), o = function(e, t) {
			for (var n = e.next; n !== null && (n.is_fork || !n.current.has(t));) n = n.next;
			return n;
		}(this, e);
		a === void 0 && ((a = o?.previous.get(e)) !== void 0 || e.v === k && e.f & 4194306 || (a = {
			v: e.v,
			wv: e.wv,
			e: (e.f & w) !== 0,
			assigned: (e.f & T) !== 0
		}), a !== void 0 && this.previous.set(e, a)), ac ? dn(e) : a !== void 0 && (F?.reverted_values.set(e, a), F?.derived_cache?.clear());
		var s = {
			v: t,
			wv: n ? e.wv : pl(),
			e: r,
			assigned: !!(e.f & 2),
			async: (e.f & C) !== 0
		};
		this.current.set(e, s), pr && (mr ??= /* @__PURE__ */ new Set()).add(e), I?.set(e, s), n && dl(), pn?.delete(e), !this.is_fork && o !== null && o.previous.set(e, s), !this.is_fork && !n && o === null && function(e, t) {
			dl(), e.v = t.v, e.wv = t.wv, e.f = t.e ? e.f | w : e.f & ~w, e.f & 2 && (e.f |= T, ot(e));
		}(e, s), n || (nr++, this.mark(e, p, i));
	}
	deactivate() {
		P = cn = mn = null;
	}
	flush() {
		var e = un(this.previous);
		try {
			this.#f();
		} finally {
			tr = 0, er = _n = hn = null, F = e.parent, this.deactivate();
		}
	}
	discard() {
		this.#b(this.#t), this.#C(), this.#i?.resolve();
	}
	commit_writes() {}
	increment(e) {}
	decrement(e) {}
	oncommit(e) {
		(this.#e ??= /* @__PURE__ */ new Map()).set(e, gr?.size ? gr : null);
	}
	ondiscard(e) {
		(this.#t ??= /* @__PURE__ */ new Map()).set(e, gr?.size ? gr : null);
	}
	#b(e) {
		e !== null && e.size !== 0 && (rd(() => {
			for (let [n, r] of e) if (r === null) n(this);
			else {
				var t = un();
				for (let [e, n] of r) t.reverted_values.has(e) && t.reverted_values.set(e, n);
				try {
					n(this);
				} finally {
					F = t.parent;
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
		if (P === null) {
			let t = P = new e();
			cn === null && !gn && rt(() => {
				t.started || t.flush();
			});
		}
		return P;
	}
	activate() {
		P = this, mn = this, ar !== this.id && (ar = null);
	}
	with_view(e) {
		return mn === this ? e() : function(e) {
			var t = mn;
			mn = null;
			try {
				return e();
			} finally {
				mn = t;
			}
		}(() => (this.activate(), e()));
	}
	get_record(e) {
		return this.records?.get(e);
	}
	mark(e, t, n = null) {
		var r = e.reactions;
		if (r !== null) for (var i = ft(), a = r.length, o = 0; o < a; o++) {
			var s = r[o], c = s.f;
			if (i || s !== G) {
				var l = (c & p) === 0;
				if (mo && c & 131072) {
					if (!this.is_fork) {
						l && N(s, t);
						var u = s;
						ti.size === 0 && rt(ni), ti.set(u, this);
					}
				} else if (c & 2) {
					l && N(s, t);
					var d = s;
					pn?.delete(d), d.mv !== nr && (d.mv = nr, this.mark(d, m, n));
				} else if (l) {
					var f = s;
					c & 16 && hr !== null && (N(f, t), hr.add(f)), n === null ? this.schedule(f, t) : (N(f, t), n.push(f));
				}
			}
		}
	}
	schedule(e, t) {
		hn = e, cn === this || !this.started && !this.is_fork && e === W || !this.started && !this.is_fork && this.prev === null && this.next === null && mn === null ? this.#x(e, t) : (e.f & 2097152 || (t = m), this.#v(e, t));
	}
	#x(e, t) {
		e.f & 2048 || N(e, t), this.#o.push(e);
	}
	#S(e = !1) {
		var t = this.records;
		if (t !== null) {
			this.records = null;
			for (let [n, r] of t) n.f & 16386 || (e && uu(n, r), fu(n));
		}
	}
	#C() {
		if (this.linked) {
			var e = this.prev, t = this.next;
			e === null ? on = t : e.next = t, t === null ? sn = e : t.prev = e, this.linked = !1, this.#S();
		}
	}
};
function ur(e) {
	return dr(e);
}
function dr(e) {
	var t = gn, n = mn === P ? null : mn;
	gn = !0;
	try {
		var r;
		for (e && (dr(), r = e());;) {
			if (it(), P === null) return r;
			P.flush();
		}
	} finally {
		gn = t, mn = n;
	}
}
function fr() {
	try {
		_e();
	} catch (e) {
		lo(e, hn);
	}
}
var pr = !1, mr = null, hr = null, gr = null;
function _r(e) {
	if ((e.f & 32772) != 4) return !1;
	for (var t = e.b; t !== null; t = t.parent) if (t.is_pending) return t.defer_effect(e), !0;
	return !1;
}
function ei(e, t = null) {
	var n = e.length;
	if (n === 0) return t;
	for (var r = 0; r < n;) {
		var i = e[r++];
		if (!(i.f & 24576) && !P?.is_skipped(i) && !_r(i) && nu(i)) {
			hr = /* @__PURE__ */ new Set();
			var a = _c;
			if (gu(i), i.edges === null && i.first === null && i.nodes === null && i.teardown === null && i.ac === null && os(i), hr?.size > 0) {
				var o = F;
				t !== null && un(t);
				var s = gr;
				gr = new Map(t);
				try {
					for (let e of hr) {
						if (e.f & 24576 || P?.is_skipped(e)) continue;
						let t = [e], n = e.parent;
						for (; n !== null;) hr.has(n) && (hr.delete(n), t.push(n)), n = n.parent;
						for (let e = t.length - 1; e >= 0; e--) {
							let n = t[e];
							n.f & 24576 || P?.is_skipped(n) || gu(n);
						}
					}
				} finally {
					gr = s, hr?.clear(), F = o;
				}
			}
			if (_c !== a && P !== null && mr !== null) for (let e of mr) {
				var c = P.current.get(e);
				c !== void 0 && c.wv > a && (t ??= /* @__PURE__ */ new Map()).set(e, c);
			}
		}
		mr?.clear();
	}
	return hr = null, t;
}
var ti = /* @__PURE__ */ new Map();
function ni() {
	ur(() => {
		let e = ti;
		ti = /* @__PURE__ */ new Map();
		for (let [t, n] of e) {
			let e = ri.get(t);
			t.f & 16384 || !(t.f & 10240) && (t.f & 4096 || N(t, m), nu(t) === !1) || ui(e);
		}
	});
}
var ri = /* @__PURE__ */ new WeakMap();
function ii(e, t) {
	if (!(t !== 0 && e.f & 32 && e.wv < t)) {
		N(e, 0);
		for (var n = e.first; n !== null;) ii(n, t), n = n.next;
	}
}
function ai(e, t) {
	return {
		f: 0,
		v: e,
		reactions: null,
		equals: he,
		rv: 0,
		wv: 0
	};
}
/*#__NO_SIDE_EFFECTS__*/
function L(e, t) {
	let n = ai(e, t);
	return mc(n), n;
}
/*#__NO_SIDE_EFFECTS__*/
function oi(e, t = !1, n = !0) {
	let r = ai(e);
	return t || (r.equals = ge), r;
}
function si(e) {
	if (W !== null) {
		var t = W.f;
		(t & 131072 || !uc && t & 4194322) && ft() && (pc === null || !pc.has(e)) && function(e) {
			throw Error("https://svelte.dev/e/state_unsafe_mutation");
		}();
	}
}
function R(e, t) {
	return si(e), ci(e, t);
}
function ci(e, t) {
	return li(e, t, er);
}
function li(e, t, n = null) {
	var r = e.equals(t) && !(e.f & 8388608), i = I?.get(e);
	if (!r || i !== void 0 && (i.e || !e.equals.call(i, t))) {
		var a = lr.ensure();
		(e.f & 67110914) == 2050 && tn(e), a.capture(e, t, r, !1, n), ft() && G !== null && !(G.f & 6240) && function(e) {
			lc !== null && (gc ??= []).push(e);
		}(e);
	} else ac && dn(e);
	return t;
}
function ui(e) {
	si(e), di(e);
}
function di(e) {
	ci(e, e.v + 1);
}
function fi(e) {
	return ((ac && e.wv <= oc ? F?.reverted_values.get(e) : void 0) ?? I?.get(e) ?? e).v;
}
function z(e) {
	if (typeof e != "object" || !e || E in e || D in e) return e;
	let t = l(e);
	if (t !== s && t !== c) return e;
	var n = /* @__PURE__ */ new Map(), r = ie(e), i = /* @__PURE__ */ L(0), o = null, f = al, p = (e) => {
		if (al === f) return e();
		var t = W, n = al;
		dc(null), ol(f);
		var r = e();
		return dc(t), ol(n), r;
	};
	r && n.set("length", /* @__PURE__ */ L(e.length, o));
	var m = (e, t) => p(() => {
		var e = t?.writable ? t.value : k, n = /* @__PURE__ */ L(e, o);
		try {
			n.v = z(e);
		} catch {}
		return n;
	});
	return new Proxy(e, {
		defineProperty(e, t, r) {
			"value" in r && r.configurable !== !1 && r.enumerable !== !1 && r.writable !== !1 || function(e) {
				throw Error("https://svelte.dev/e/state_descriptors_fixed");
			}(), si(i);
			var a = n.get(t);
			return a === void 0 ? p(() => {
				var e = /* @__PURE__ */ L(r.value, o);
				return n.set(t, e), e;
			}) : ci(a, z(r.value)), !0;
		},
		deleteProperty(e, t) {
			si(i);
			var r = n.get(t);
			if (r === void 0) {
				var o = a(e, t);
				if (o === void 0) return !0;
				r = m(t, o), n.set(t, r);
			} else if (fn(r) === k) return ac && dn(r, i), !0;
			return ci(r, k), di(i), !0;
		},
		get(r, i, s) {
			if (i === E) return e;
			var c = n.get(i);
			if (c === void 0) {
				var l = i in r, u = l ? a(r, i) : void 0;
				(!l || u?.writable || !u && W !== null) && (c = p(() => /* @__PURE__ */ L(u ? z(r[i]) : k, o)), n.set(i, c));
			}
			if (c !== void 0) {
				var d = q(c);
				return d === k ? Reflect.get(t, i, s) : d;
			}
			return Reflect.get(r, i, s);
		},
		getOwnPropertyDescriptor(e, t) {
			this.has?.(e, t);
			var r = Reflect.getOwnPropertyDescriptor(e, t), i = n.get(t);
			if (i === void 0 && r === void 0 && W !== null && (i = m(t, r), n.set(t, i)), i !== void 0) {
				var a = q(i);
				if (a === k) return;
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
			return i !== void 0 || (G !== null || W !== null) && (!s || a(e, r)?.writable) ? (i === void 0 && (i = p(() => /* @__PURE__ */ L(s ? z(e[r]) : k, o)), n.set(r, i)), q(i) !== k || r in t) : s;
		},
		set(e, o, c, l) {
			si(i);
			var d = n.get(o), f = a(e, o), h = d === void 0 ? f !== void 0 : fn(d) !== k;
			if (!h && f === void 0 && o in e && (!(a(t, o) ?? a(s, o))?.writable || !u(e))) return !0;
			if (r && o === "length") for (var g = c; g < fn(d); g += 1) {
				var _ = n.get(g + "");
				_ === void 0 && g in e && (_ = m(g + "", a(e, g)), n.set(g + "", _)), _ !== void 0 && ci(_, k);
			}
			if (d === void 0) (!h || f?.writable) && (d = m(o, f), ci(d, z(c)), n.set(o, d));
			else {
				var v = p(() => z(c));
				ci(d, v);
			}
			if (f?.set && f.set.call(l, c), !h) {
				if (r && typeof o == "string" && function(e) {
					var t = e >>> 0;
					return t !== 0xffffffff && String(t) === e;
				}(o)) {
					var y = n.get("length"), b = Number(o);
					b >= fn(y) && ci(y, b + 1);
				}
				di(i);
			}
			return !0;
		},
		ownKeys(e) {
			q(i);
			var t = Reflect.ownKeys(e).filter((e) => {
				var t = n.get(e);
				return t === void 0 || fi(t) !== k;
			});
			for (var [r, a] of n) fi(a) !== k && !d.call(e, r) && t.push(r);
			return t;
		},
		setPrototypeOf() {
			(function(e) {
				throw Error("https://svelte.dev/e/state_prototype_fixed");
			})();
		}
	});
}
function pi(e) {
	try {
		if (typeof e == "object" && e && E in e) return e[E];
	} catch {}
	return e;
}
function mi(e, t) {
	return Object.is(pi(e), pi(t));
}
// node_modules/svelte/src/internal/client/dom/operations.js
var hi, gi, _i = t, ea = t;
function ta() {
	return document.createTextNode("");
}
function na() {
	return document.createTextNode("");
}
/*@__NO_SIDE_EFFECTS__*/
function ra(e) {
	return _i.call(e);
}
/*@__NO_SIDE_EFFECTS__*/
function ia(e) {
	return ea.call(e);
}
function B(e, t) {
	if (!A) return /* @__PURE__ */ ra(e);
	var n = /* @__PURE__ */ ra(j);
	if (n === null) n = ga(j, ta());
	else if (t && fa(n) !== 3) {
		var r = ta();
		return _a(n, r), ue(r), r;
	}
	return t && da(n), ue(n), n;
}
function aa(e, t = !1) {
	if (!A) {
		var n = /* @__PURE__ */ ra(e);
		return n instanceof Comment && to(n) === "" ? /* @__PURE__ */ ia(n) : n;
	}
	if (t) {
		if (fa(j) !== 3) {
			var r = ta();
			return j && _a(j, r), ue(r), r;
		}
		da(j);
	}
	return j;
}
function V(e, t = !1) {
	if (!A) return /* @__PURE__ */ ra(e);
	var n = B(e, t);
	return M(e), n;
}
function H(e, t = 1, n = !1) {
	let r = A ? j : e;
	for (var i; t--;) i = r, r = /* @__PURE__ */ ia(r);
	if (!A) return r;
	if (n) {
		if (fa(r) !== 3) {
			var a = ta();
			return r === null ? i && function(e, t) {
				e.after(t);
			}(i, a) : _a(r, a), ue(a), a;
		}
		da(r);
	}
	return ue(r), r;
}
function oa() {
	return gr !== null && (G.f & _) !== 0;
}
function sa(e, t, n) {
	return t == null || t === "http://www.w3.org/1999/xhtml" ? n ? document.createElement(e, { is: n }) : document.createElement(e) : n ? document.createElementNS(t, e, { is: n }) : document.createElementNS(t, e);
}
function ca() {
	return document.createDocumentFragment();
}
function la(e = "") {
	return document.createComment(e);
}
function ua(e, t, n = "") {
	if (t.startsWith("xlink:")) e.setAttributeNS("http://www.w3.org/1999/xlink", t, n);
	else return e.setAttribute(t, n);
}
function da(e) {
	if (e.nodeValue.length < 65536) return;
	let t = e.nextSibling;
	for (; t !== null && fa(t) === 3;) t.remove(), e.nodeValue += t.nodeValue, t = e.nextSibling;
}
function fa(e) {
	if (e != null) return e.nodeType;
}
function pa(e) {
	return e.nodeName;
}
function ma(e) {
	return e.lastChild;
}
function ha(e) {
	return e.parentNode;
}
function ga(e, t) {
	return e.appendChild(t);
}
function _a(e, t) {
	e.before(t);
}
function eo(e) {
	e.remove();
}
function to(e) {
	return e.nodeValue;
}
function no(e, t) {
	return e.getAttribute(t);
}
function ro(e, t) {
	e.removeAttribute(t);
}
function io(e, t) {
	return e.hasAttribute(t);
}
function ao(e, t, n, r) {
	e.style.setProperty(t, n, r);
}
function oo(e, t) {
	e.style.removeProperty(t);
}
function so(e, t, n) {
	e.classList.toggle(t, n);
}
// node_modules/svelte/src/internal/client/error-handling.js
function co(e) {
	var t = G;
	if (t === null) return e;
	if (!(t.f & 32768) && !(t.f & 4)) throw e;
	lo(e, t);
}
function lo(e, t) {
	if (e === ae) throw e;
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
function uo(e, t) {
	var n = G;
	n !== null && n.f & 8192 && (e |= h);
	var r = {
		ctx: st,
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
		r: pt
	}, i = r;
	if (e & 4) _n === null ? lr.ensure().schedule(r, p) : _n.push(r);
	else if (t !== null) {
		try {
			gu(r);
		} catch (e) {
			throw as(r), e;
		}
		i.edges === null && i.teardown === null && i.nodes === null && i.first === i.last && !(i.f & 524288) && (i = i.first, e & 16 && e & 65536 && i !== null && (i.f |= y));
	}
	if (i !== null && (i.parent = n, n !== null && function(e, t) {
		var n = t.last;
		n === null ? t.last = t.first = e : (n.next = e, e.prev = n, t.last = e);
	}(i, n), W !== null && W.f & 2 && !(e & 64))) {
		var a = W;
		(a.effects ??= []).push(i);
	}
	return r;
}
function fo(e) {
	let t = uo(0, null);
	return N(t, 0), t.teardown = e, t;
}
function po(e) {
	return uo(4, e);
}
var mo = !1;
function ho(e) {
	return uo(4, e);
}
function go(e, t = 0) {
	return uo(t, e);
}
function U(e, t = [], n = [], r = []) {
	(
	// node_modules/svelte/src/internal/client/reactivity/async.js
	function(e, t, n, r) {
		r(t.map(ft() ? ht : _t));
	})(r, t, n, (t) => {
		uo(0, () => {
			e(...t.map(q));
		});
	});
}
function _o(e, t = 0) {
	return uo(16 | t, e);
}
function es(e) {
	return uo(32 | b, e);
}
function ts(e) {
	var t = e.teardown;
	if (t !== null) {
		e.teardown = null;
		let n = ac, r = oc, i = F, a = W;
		sc(!0), dc(null);
		try {
			t.call(null);
		} catch (t) {
			lo(t, e.parent);
		} finally {
			sc(n, r), ln(i), dc(a);
		}
	}
}
function ns(e, t = !1, n = null) {
	var r = n === null ? e.first : n.next;
	for (n === null && (e.first = e.last = null); r !== null;) {
		var i = r.next;
		r.f & 64 ? (n !== null && os(r), is(r)) : as(r, t), r = i;
	}
}
function rs(e) {
	for (var t = e.first; t !== null;) {
		var n = t.next;
		t.f & 64 ? (os(t), is(t)) : t.f & 32 || as(t), t = n;
	}
}
function is(e) {
	e.parent = e.prev = e.next = null, function(e) {
		for (let t = cr.length - 1; t >= 0; t--) e.wv >= cr[t] && sr[t].push(e);
	}(e);
}
function as(e, t = !0) {
	var n = !1;
	t && e.nodes !== null && e.nodes.end !== null && (function(e, t) {
		for (; e !== null;) {
			var n = e === t ? null : /* @__PURE__ */ ia(e);
			eo(e), e = n;
		}
	}(e.nodes.start, e.nodes.end), n = !0), e.f |= v, ns(e, t && !n), hu(e);
	var r = e.nodes && e.nodes.t;
	if (r !== null) for (let e of r) e.stop();
	ts(e), e.f ^= v, e.f |= g;
	var i = e.parent;
	i !== null && i.first !== null && os(e), e.next = e.prev = e.teardown = e.ctx = e.deps = e.dv = e.edges = e.fn = e.nodes = e.ac = e.b = e.r = null;
}
function os(e) {
	var t = e.parent, n = e.prev, r = e.next;
	n !== null && (n.next = r), r !== null && (r.prev = n), t !== null && (t.first === e && (t.first = r), t.last === e && (t.last = n)), e.prev = e.next = null;
}
function ss(e, t, n = !0) {
	var r = [];
	e.f |= 256, cs(e, r, !0);
	var i = () => {
		n && as(e), t && t();
	}, a = r.length;
	if (a > 0) {
		var o = F, s = () => {
			if (!--a) {
				var e = F;
				try {
					o && (o.derived_cache?.clear(), ln(o)), i();
				} finally {
					o && ln(e);
				}
			}
		};
		for (var c of r) c.out(s);
	} else i();
}
function cs(e, t, n) {
	if (!(e.f & 8192)) {
		e.f ^= h;
		var r = e.nodes && e.nodes.t;
		if (r !== null) for (let e of r) (e.is_global || n) && t.push(e);
		for (var i = e.first; i !== null;) {
			var a = i.next;
			if (!(i.f & 268435520)) {
				var o = !!(i.f & 65536) || !!(i.f & 32) && !!(e.f & 16);
				cs(i, t, o ? n : !1);
			}
			i = a;
		}
	}
}
function ls(e) {
	if (e.f & 8448) {
		var t = (e.f & x) === 0;
		t && (e.f &= -257), us(e, !0, t);
	}
}
function us(e, t, n) {
	e.f &= ~h, e.f & 6144 && lr.ensure().schedule(e, m);
	for (var r = e.first; r !== null;) {
		var i = r.next, a = !!(r.f & 65536) || !!(r.f & 32);
		r.f & 268435776 || us(r, a ? t : !1, n), r = i;
	}
	var o = e.nodes && e.nodes.t;
	if (n && o !== null) for (let e of o) (e.is_global || t) && e.in();
}
function ds(e, t) {
	if (e.nodes) for (var n = e.nodes.start, r = e.nodes.end; n !== null;) {
		var i = n === r ? null : /* @__PURE__ */ ia(n);
		ga(t, n), n = i;
	}
}
// node_modules/svelte/src/internal/client/legacy.js
var fs = null, 
// node_modules/svelte/src/internal/client/dom/elements/event-roots.js
ps = /* @__PURE__ */ new Set(), ms = /* @__PURE__ */ new Set(), hs = null;
function gs(e) {
	for (var t = 0; t < e.length; t++) ps.add(e[t]);
	for (var n of ms) n(e);
}
// node_modules/svelte/src/internal/client/dom/elements/misc.js
var _s = /* @__PURE__ */ new WeakSet();
function ec() {
	{
		let e = tc;
		hs === null && (hs = e, Node.prototype.addEventListener.call(document, "reset", e, !0), gs(["reset"]));
	}
}
function tc(e) {
	if (!(e.target instanceof HTMLFormElement) || _s.has(e)) return;
	let t = e.target;
	_s.add(e), Promise.resolve().then(function n() {
		if (e.eventPhase !== Event.NONE) setTimeout(n);
		else if (_s.delete(e), !e.defaultPrevented) {
			var r = Reflect.get(HTMLFormElement.prototype, "elements", t);
			for (let e of r) e[re]?.();
		}
	});
}
// node_modules/svelte/src/internal/client/dom/elements/bindings/shared.js
function nc(e) {
	var t = W, n = G;
	dc(null), fc(null);
	try {
		return e();
	} finally {
		dc(t), fc(n);
	}
}
function rc(e, t, n, r = n) {
	e.addEventListener(t, () => {
		(function(e) {
			var t = Node.prototype.getRootNode.call(e);
			t !== document && Node.prototype.addEventListener.call(t, "reset", tc, !0);
		})(e), nc(n);
	});
	let i = e[re];
	e[re] = i ? () => {
		i(), r(!0);
	} : () => r(!0), ec();
}
function ic(e, t) {
	return typeof t == "object" && t ? e.some((e) => e === t || pi(e) === t) : e.includes(t);
}
// node_modules/svelte/src/internal/client/runtime.js
var ac = !1, oc = 0;
function sc(e, t = _c) {
	ac = e, oc = t;
}
var cc = {
	v: void 0,
	wv: 0,
	e: !1,
	assigned: !1
}, W = null, lc = null, uc = !1;
function dc(e) {
	W = e;
}
var G = null;
function fc(e) {
	G = e;
}
var pc = null;
function mc(e) {
	W !== null && (W.f & 2097152 || W.f & 2) && (pc ??= /* @__PURE__ */ new Set()).add(e);
}
var K = null, hc = null, gc = null, _c = 1, el = [], tl = 1, nl = 1;
function rl() {
	return nl - tl - (K === null ? 0 : K.length);
}
var il = 0, al = 0;
function ol(e) {
	al = e;
}
var sl = 0, cl = null, ll = 0, ul = 0;
function dl() {
	(sl !== 0 || I !== null) && (cl?.clear(), ul++, ll = rr());
}
function fl() {
	sl = 0, cl = null;
}
function pl(e = !1) {
	return e || dl(), ++_c;
}
function ml(e) {
	return I === null ? (e.f & 2 && nn(e), e.wv) : e.f & 2 ? rn(e).wv : (I.get(e) ?? e).wv;
}
function hl(e, t, n = null) {
	if (e !== null) {
		sl !== 0 && I !== null && (sl += t.length) > 1e5 && (cl ??= /* @__PURE__ */ new Map());
		for (var r = 0; r < t.length; r++) {
			var i = ml(e[r]);
			if (tu(n)) return !0;
			if (i !== t[r]) return !1;
		}
	}
	return !0;
}
function gl(e, t, n = null, r = null) {
	if (e !== null) for (var i = 0; i < e.length; i++) {
		if (tu(n)) return !1;
		var a = e[i];
		if (a.f & 2) {
			var o = a;
			if (I === null ? nn(a) : o = rn(a), tu(n)) return !1;
			if (o.wv > t) {
				if (o === a ? a.f & 67108864 : !("dv" in o)) return !0;
				if (r === null) r = /* @__PURE__ */ new Set();
				else if (r.has(o)) continue;
				if (gl(o.deps, t, n, r)) return !0;
				r.add(o);
			}
		} else if (ml(a) > t) return !0;
	}
	return !1;
}
function _l(e) {
	return !!(e.f & 4194320) && mn?.get_record(e) || e;
}
function eu(e) {
	var t = e.f & 2 ? e.parent : e;
	return tu(t) ? null : t;
}
function tu(e) {
	return e !== null && !!(e.f & 16384);
}
function nu(e) {
	var t = e.f;
	if (!(t & 6144)) return !1;
	if ((t & 67110912) == 2048) return !0;
	var n = eu(e);
	if (t & 67108864) {
		if (gl(e.deps, e.wv, n)) return !0;
	} else {
		var r = _l(e), i = r.deps, a = r.dv;
		if (a === null) return !0;
		if (sl !== 0 && (t & 514) == 2 && I === null) {
			var o = e, s = ll;
			if (o.mv === s) return !1;
			if (!hl(i, a, n)) return !0;
			s === ll && !tu(n) && (o.mv = s);
		} else if (!hl(i, a, n)) return !0;
	}
	return tu(n) || t & 512 && N(e, 0), !1;
}
function ru(e, t, n, r = p) {
	var i = e.reactions;
	if (i !== null && !(pc !== null && pc.has(e))) for (var a = 0; a < i.length; a++) {
		var o = i[a];
		if (o.f & 2) {
			var s = o;
			if (s.mv === n) continue;
			s.mv = n, ru(s, t, n, m);
		} else t === o && lr.ensure().schedule(t, r);
	}
}
var iu = null;
function au(e) {
	var t = K, n = tl, r = hc, i = gc, a = W, o = lc, s = pc, c = st, l = uc, u = al, d = e.f, f = e.deps;
	tl = nl, gc = hc = K = null, W = d & 96 ? null : e, pc = null, lc = e, ct(e.ctx), uc = !1, al = ++il;
	var p = iu;
	iu = null;
	try {
		e.f |= S;
		var m = (0, e.fn)();
		if (e.f |= _, su(e, d, m, !1), gc !== null && ft() && !uc && nl > tl && !(e.f & 6146)) for (var h = rr(), g = 0; g < gc.length; g++) ru(gc[g], e, h);
		return gc !== null && a !== null && a === o && a !== e && (i === null ? i = gc : i.push(...gc)), m;
	} catch (t) {
		var v = t;
		try {
			v = co(t);
		} finally {
			su(e, d, v, v === t);
		}
		return v;
	} finally {
		iu?.signal, K !== null && ou(K, K.length), f !== null && ou(f, rl()), e.f ^= S, nl = tl, tl = n, K = t, hc = r, gc = i, W = a, lc = o, pc = s, ct(c), uc = l, al = u, iu = p;
	}
}
function ou(e, t) {
	if (tl === 1) for (let n = 0; n < t; n++) e[n].rv = 0;
	else for (let n = t - 1; n >= 0; n--) e[n].rv = el.pop();
}
function su(e, t, n, r) {
	var i = e.deps, a = nl - tl, o = e.dv;
	if (!(e.f & 16384)) {
		if (t & 2 && ac) (function(e, t, n, r, i) {
			for (var a = 0, o = rl(), s = 0; s < t; s++) {
				var c = s < o ? e[s] : K[s - o];
				a = Math.max(a, nd(c));
			}
			cc = {
				v: r,
				wv: a,
				e: i,
				assigned: (n & T) !== 0
			};
		})(i, a, t, n, r);
		else if (t & 2 && I === null && on !== null && on.next !== null && lu(e, t), K === null && I === null && o !== null && a === i?.length && e.edges === i && !(t & 4194320)) {
			for (var s = 0; s < a; s++) o[s] = i[s].wv;
			o.length !== a && (o.length = a), t & 2 && cu(e, n, r);
		} else (function(e, t, n, r, i) {
			var a = !(t & 4194304) && (t & 32784) != 32784 ? !1 : mn !== null && mn === P, o = e.deps, s = o, c = rl();
			(K !== null || c !== o?.length) && (s = c === 0 ? K : o.slice(0, c).concat(K ?? []));
			var l = (!a && I === null ? e.dv : hc) ?? [];
			if (I === null) for (var u = 0; u < n; u++) l[u] = s[u].wv;
			else for (u = 0; u < n; u++) {
				var d = s[u];
				d.f & 2 ? l[u] ??= -1 : l[u] = (I.get(d) ?? d).wv;
			}
			if (I !== null && t & 2) {
				var f = e, p = I.get(f);
				for (a = p !== void 0 && p.wv !== f.wv, u = 0; !a && u < n; u++) d = s[u], a = l[u] !== d.wv || !!(d.f & 6144);
				a || lu(f, t);
			}
			l.length !== n && (l.length = n);
			var m = a || du(e), h = W !== null && !uc && !!(e.f & 512), g = e.edges;
			if (a && g !== null) {
				if (K !== null) {
					e.edges = g = g.slice();
					for (d of K) gd.call(g, d) || (g.push(d), h && (d.reactions ??= []).push(e));
				}
			} else if (!m && g === o) {
				if (g !== null) for (u = c; u < g.length; u++) mu(e, g[u]);
				if (h && K !== null) for (d of K) (d.reactions ??= []).push(e);
				e.edges = s;
			} else {
				var _ = new Set(s);
				if (m) for (var v = on; v !== null; v = v.next) for (d of v.records?.get(e)?.deps ?? []) _.add(d);
				var y = m ? Array.from(_) : s;
				for (d of g ?? []) _.delete(d) || mu(e, d);
				if (h) for (d of _) (d.reactions ??= []).push(e);
				e.edges = y;
			}
			if (a) {
				var b = mn;
				(b.records ??= /* @__PURE__ */ new Map()).set(e, t & 2 ? {
					deps: s,
					dv: l,
					v: r,
					e: i,
					wv: function(e, t, n, r) {
						return e.wv;
					}(e, b, r, i),
					ac: iu
				} : {
					deps: s,
					dv: l,
					ac: iu
				});
			} else e.deps = s, e.dv = l, t & 2 && (cu(e, r, i), mn?.records?.delete(e));
		})(e, t, a, n, r);
	}
}
function cu(e, t, n) {
	var r = e.f & ~T;
	(n || r & 8388608 || !e.equals(t)) && (e.v = t, e.wv = pl(!0), r = n ? r | w : r & ~w), e.f = r, ot(e);
}
function lu(e, t) {
	var n = e.dv;
	if (!(n === null || n.length === 0 || t & 67108864)) for (var r, i = on; i !== null; i = i.next) i !== mn && !i.records?.has(e) && (r ??= {
		deps: e.deps,
		dv: n.slice(),
		v: e.v,
		wv: e.wv,
		e: (t & w) !== 0
	}, (i.records ??= /* @__PURE__ */ new Map()).set(e, r));
}
function uu(e, t) {
	if (e.deps = t.deps, e.dv = e.f & 2 ? t.dv.slice() : t.dv, e.f & 2) {
		var n = e;
		n.v = t.v, n.wv = t.wv, n.f = (t.e ? n.f | w : n.f & ~w) & ~T, ot(n);
	}
	e.ac = t.ac ?? null, t.ac = null;
}
function du(e) {
	for (var t = on; t !== null; t = t.next) if (t.records?.has(e)) return !0;
	return !1;
}
function fu(e) {
	var t = e.edges, n = e.deps;
	if (!(t === n || du(e))) {
		for (var r of t) n !== null && gd.call(n, r) || mu(e, r);
		e.edges = n;
	}
}
function pu(e, t) {
	var n = e.reactions ??= [];
	gd.call(n, t) || n.push(t);
}
function mu(e, t) {
	let n = t.reactions;
	if (n !== null) {
		var r = et.call(n, e);
		if (r !== -1) {
			var i = n.length - 1;
			i === 0 ? n = t.reactions = null : (n[r] = n[i], n.pop());
		}
	}
	if (n === null && t.f & 2 && (K === null || !gd.call(K, t))) {
		var a = t;
		a.f & 512 && (a.f ^= 512, pn?.delete(a)), a.v !== k && ot(a), function(e) {
			if (e.effects !== null) for (let t of e.effects) (t.teardown || t.f & 0x8000000) && (t.teardown?.(), t.fn !== null && (t.teardown = f), hu(t), ns(t));
		}(a), hu(a);
	}
}
function hu(e) {
	var t = e.edges;
	if (t !== null) for (var n = 0; n < t.length; n++) mu(e, t[n]);
}
function gu(e) {
	var t = e.f;
	if (!(t & 16384)) {
		N(e, 0);
		var n = G;
		G = e;
		try {
			if (t & 16777232 ? rs(e) : ns(e), ts(e), e.f & 16384) return;
			var r = au(e);
			e.teardown = typeof r == "function" ? r : null, t & 96 || (e.wv = _c);
		} finally {
			G = n;
		}
	}
}
async function _u() {
	await Promise.resolve(), ur();
}
function q(e) {
	var t = e.f, n = !!(t & 2), r = !1;
	fs?.add(e);
	var i = null, a = !1;
	if (W !== null && !uc && !(G !== null && G.f & 16384) && (pc === null || !pc.has(e))) {
		r = n && !(e.f & 512) && !!(W.f & 512);
		var o = W.deps;
		if (W.f & 2097152) e.rv < tl && (tl !== 1 && el.push(e.rv), e.rv = nl++, K === null ? (o === null || o[e.rv - tl] !== e) && (K = [e]) : K.push(e)), a = !0;
		else {
			i = W;
			var s = W.edges;
			s !== null && gd.call(s, e) || (W.edges = s === null ? [e] : [...s, e]), pu(e, W);
		}
	}
	if (ac) {
		var c = td(e);
		if (c !== void 0) {
			if (c.e) throw c.v;
			return c.v;
		}
	}
	var l;
	if (n) {
		var u = e, d = !(t & 32768) && u.edges === null;
		if (r && (u.f |= 512), !(t & 512) && !d) {
			var f = sl === 0;
			f && (sl = 1, ll = rr());
			try {
				I === null ? nn(u) : l = rn(u);
			} finally {
				f && fl(), r && (an(u), ed(u));
			}
		} else I === null ? nn(u) : l = rn(u);
		if (l !== void 0 && a) {
			var p = e.rv - tl, m = hc ??= Array(p + 1), h = m[p];
			h === void 0 ? m[p] = l.wv : h !== l.wv && (m[p] = -1);
		}
	} else I !== null && (l = I.get(e));
	if (i !== null && function(e, t, n) {
		var r = _l(e), i = r.deps;
		r.dv === null || i !== null && gd.call(i, t) || (r.deps = i === null ? [t] : [...i, t], r.dv.push(n));
	}(i, e, l === void 0 ? e.wv : l.wv), l !== void 0 && l !== e) {
		if (l.e) throw l.v;
		return l.v;
	}
	if (e.f & 8388608) throw e.v;
	return e.v;
}
function ed(e) {
	if (e.f |= 512, e.edges !== null) for (let t of e.edges) pu(t, e), t.f & 2 && !(t.f & 512) && (an(t), ed(t));
}
function td(e) {
	var t = e.wv > oc ? void 0 : F?.reverted_values.get(e);
	if (!(e.f & 2)) return t;
	var n = (F ?? un()).derived_cache ??= /* @__PURE__ */ new Map(), r = n.get(e);
	if (r !== void 0) return r;
	var i = t ?? I?.get(e), a = i === void 0 ? (e.f & T) !== 0 : i.assigned, o = i === void 0 && !a ? e.dv : null, s = e.deps ?? [], c = a || o !== null, l = o?.length ?? s.length;
	i ??= {
		v: e.v,
		wv: e.wv,
		e: (e.f & w) !== 0,
		assigned: (e.f & T) !== 0
	};
	for (var u = 0; c && u < l; u++) {
		var d = nd(s[u]);
		c = o === null ? d <= i.wv : d === o[u];
	}
	return c ? r = i : (tn(e), r = cc, i.wv < r.wv && !i.e && !r.e && e.equals.call(i, r.v) && (r.wv = i.wv)), n.set(e, r), r;
}
function nd(e) {
	return (td(e) ?? I?.get(e) ?? e).wv;
}
function rd(e) {
	var t = uc;
	try {
		return uc = !0, e();
	} finally {
		uc = t;
	}
}
[.../* @__PURE__ */ "allowfullscreen.async.autofocus.autoplay.checked.controls.default.disabled.formnovalidate.indeterminate.inert.ismap.loop.multiple.muted.nomodule.novalidate.open.playsinline.readonly.required.reversed.seamless.selected.webkitdirectory.defer.disablepictureinpicture.disableremoteplayback".split(".")];
var id = ["touchstart", "touchmove"];
function ad(e) {
	return id.includes(e);
}
// node_modules/svelte/src/internal/client/dom/elements/events.js
var od = Symbol("events"), sd = Symbol("propagation stopped at");
function cd(e, t, n, r = {}) {
	var i = pt != null;
	function a(...e) {
		if (i) return nc(() => n?.apply(this, e));
		var a = e[0];
		if (r.capture || pd.call(t, a), r.capture || a[sd] !== t) return nc(() => n?.call(this, a));
	}
	return function(e, t, n, r) {
		e.addEventListener(t, n, r);
	}(t, e, a, r), a;
}
function ld(e, t, n, r, i) {
	var a = {
		capture: r,
		passive: i
	}, o = cd(e, t, n, a);
	pt == null && (t === document.body || t === window || t === document || typeof HTMLMediaElement < "u" && t instanceof HTMLMediaElement) && fo(() => {
		{
			let n = t, r = e, i = o, s = a;
			n.removeEventListener(r, i, s);
		}
	});
}
function J(e, t, n) {
	(t[od] ??= {})[e] = n;
}
var ud = /* @__PURE__ */ new Map(), dd = null, fd = !1;
function pd(e) {
	var t = this, n = e.cancelBubble;
	if (!(n && e[sd] === t)) {
		n || delete e[sd];
		var r = t.ownerDocument, a = e.type, o = e.composedPath?.() || [], s = o[0] || e.target;
		dd = e, fd || (fd = !0, setTimeout(() => {
			fd = !1, dd = null;
		}));
		var c = 0, l = dd === e && e[od];
		if (l) {
			var u = o.indexOf(l);
			if (u !== -1 && (t === document || t === window)) {
				e[od] = t;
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
			var f = W, p = G;
			dc(null), fc(null);
			try {
				for (var m, h = []; s !== null && s !== t;) {
					try {
						var g = s[od]?.[a];
						g == null || s.disabled && e.target !== s || g.call(s, e);
					} catch (e) {
						m ? h.push(e) : m = e;
					}
					if (e.cancelBubble) {
						n || (e[sd] = t);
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
				s = null, e[od] = t, delete e.currentTarget, dc(f), fc(p);
			}
		}
	}
}
// node_modules/svelte/src/internal/client/dom/reconciler.js
var md = globalThis?.window?.trustedTypes && /* @__PURE__ */ globalThis.window.trustedTypes.createPolicy("svelte-trusted-html", { createHTML: (e) => e });
// node_modules/svelte/src/internal/client/dom/template.js
function hd(e, t) {
	var n = G;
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
		if (A) return hd(j, null), j;
		r === void 0 && (r = function(e) {
			var t, n = sa("template");
			return n.innerHTML = (t = e.replaceAll("<!>", "<!---->"), md?.createHTML(t) ?? t), n.content;
		}(i ? e : "<!>" + e), n || (r = /* @__PURE__ */ ra(r)));
		var t = function(e, t) {
			return document.importNode(e, t);
		}(r, !0);
		return n ? hd(/* @__PURE__ */ ra(t), ma(t)) : hd(t, t), t;
	};
}
function _d(e = "") {
	if (!A) {
		var t = function(e) {
			return document.createTextNode(e);
		}(e + "");
		return hd(t, t), t;
	}
	var n = j;
	return fa(n) === 3 ? da(n) : (_a(n, n = ta()), ue(n)), hd(n, n), n;
}
function Y(e, t) {
	if (A) {
		var n = G;
		n.f & 32768 && n.nodes.end !== null || (n.nodes.end = j), de();
	} else e !== null && _a(e, t);
}
// node_modules/svelte/src/internal/client/dom/blocks/boundary.js
var ef = y | b, tf = class {
	parent;
	is_pending = !1;
	transform_error;
	#e;
	#t = A ? j : null;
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
			var t = G;
			t.b = this, t.f |= 128, n(e);
		}, this.parent = G.b, this.transform_error = r ?? this.parent?.transform_error ?? ((e) => e), this.#i = _o(() => {
			if (A) {
				let e = me(this.#t);
				if (de(), e.startsWith("[?")) {
					let t = JSON.parse(e.slice(2));
					this.#d(t);
				} else this.#u();
			} else this.#m();
		}, ef), A && (this.#e = j);
	}
	#u() {
		var e = A;
		try {
			this.#a = es(() => this.#r(this.#e));
		} catch (t) {
			e && se(!0), this.error(t);
		}
	}
	#d(e) {
		let t = rd(() => this.#n.failed), { reset: n, invoke_onerror: r } = this.#f(e);
		rt(r), t && (this.#s = es(() => {
			t(this.#e, () => e, () => n);
		}));
	}
	#f(e) {
		var t = !1, n = !1;
		let r = () => {
			this.#p() || (t ? console.warn("https://svelte.dev/e/svelte_boundary_reset_noop") : (t = !0, n && function(e) {
				throw Error("https://svelte.dev/e/svelte_boundary_reset_onerror");
			}(), this.#s !== null && ss(this.#s, () => {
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
					lo(e, this.#i && this.#i.parent);
				}
			}
		};
	}
	#p() {
		return (this.#i.f & (g | v)) !== 0;
	}
	#m() {
		try {
			this.local_pending_count = 0, this.#a = es(() => {
				this.#r(this.#e);
			}), lr.ensure();
		} catch (e) {
			this.error(e);
		}
	}
	defer_effect(e) {
		this.#l.push(e);
	}
	#h(e) {
		var t = G, n = W, r = st;
		fc(this.#i), dc(this.#i), ct(this.#i.ctx);
		try {
			return lr.ensure().with_view(e);
		} finally {
			fc(t), dc(n), ct(r);
		}
	}
	is_ready(e) {
		return e.is_boundary_ready(this.#a);
	}
	reveal() {
		this.is_pending = !1, this.#o && ss(this.#o, () => {
			this.#o = null;
		}), this.#c &&= (_a(this.#e, this.#c), null);
	}
	queue_effects(e) {
		for (let t of this.#l) N(t, p), e.push(t);
		this.#l.length = 0;
	}
	update_effect_pending(e) {}
	error(e) {
		throw e;
	}
};
function X(e, t) {
	var n = t == null ? "" : typeof t == "object" ? `${t}` : t;
	n !== (e[ne] ??= to(e)) && (e[ne] = n, e.nodeValue = `${n}`);
}
function nf(e, t) {
	return function(e, t) {
		var n = ce;
		le(!1);
		try {
			return rf(e, t);
		} finally {
			le(n);
		}
	}(e, t);
}
function rf(e, { target: t, anchor: n, props: r = {}, events: i, context: a, intro: o = !0, transformError: s, renderer: c }) {
	var l = void 0, u = function(e) {
		lr.ensure();
		let t = uo(64 | b, e);
		return (e = {}) => new Promise((n) => {
			e.outro ? ss(t, () => {
				as(t), n(void 0);
			}) : (as(t), n(void 0));
		});
	}(() => {
		var o = n ?? ga(t, na());
		new tf(o, { pending: () => {} }, (t) => {
			lt({});
			var n = st;
			if (a && (n.c = a), i && (r.$$events = i), A && hd(t, null), l = e(t, r) || dt(), A && (G.nodes.end = j, j === null || fa(j) !== 8 || to(j) !== "]")) throw oe(), ae;
			ut();
		}, s);
		var u = c ? null : function(e) {
			var t = /* @__PURE__ */ new Set(), n = (n) => {
				for (var r = 0; r < n.length; r++) {
					var i = n[r];
					if (hs !== null && i === "reset") for (let t of [e, Node.prototype.getRootNode.call(e)]) Node.prototype.addEventListener.call(t, i, hs, !0);
					else if (!t.has(i)) {
						t.add(i);
						var a = ad(i);
						for (let t of [e, document]) {
							var o = ud.get(t);
							o === void 0 && (o = /* @__PURE__ */ new Map(), ud.set(t, o));
							var s = o.get(i);
							s === void 0 ? (Node.prototype.addEventListener.call(t, i, pd, { passive: a }), o.set(i, 1)) : o.set(i, s + 1);
						}
					}
				}
			};
			return n(ay(ps)), ms.add(n), () => {
				for (var r of t) for (let t of [e, document]) {
					var i = ud.get(t), a = i.get(r);
					--a == 0 ? (Node.prototype.removeEventListener.call(t, r, pd), i.delete(r), i.size === 0 && ud.delete(t)) : i.set(r, a);
				}
				ms.delete(n);
			};
		}(t);
		return () => {
			if (u?.(), o !== n) {
				var e = ha(o);
				e && function(e, t) {
					return e.removeChild(t);
				}(e, o);
			}
		};
	});
	return af.set(l, u), l;
}
var af = /* @__PURE__ */ new WeakMap();
function of(e, t) {
	let n = af.get(e);
	return n ? (af.delete(e), n(t)) : Promise.resolve();
}
// node_modules/svelte/src/internal/client/dom/blocks/branches.js
var sf = class {
	anchor;
	#e = /* @__PURE__ */ new Map();
	#t = /* @__PURE__ */ new Map();
	#n = /* @__PURE__ */ new Map();
	#r = /* @__PURE__ */ new Set();
	#i = !0;
	#a = null;
	#o = null;
	constructor(e, t = !0) {
		this.anchor = e, this.#i = t, this.#a = pt;
	}
	#s(e, t) {
		if (this.#e.has(t)) {
			if (e && t.is_skipped(e)) N(e, p), this.#c(t);
			else {
				var n = this.#e.get(t), r = this.#t.get(n);
				if (r) ls(r), this.#r.delete(n);
				else {
					var i = this.#n.get(n);
					i && (this.#t.set(n, i.effect), this.#n.delete(n), eo(ma(i.fragment)), _a(this.anchor, i.fragment), r = i.effect, r.f &= ~x, ls(r));
				}
				this.#c(t);
				for (let [e, t] of this.#t) {
					if (e === n || this.#r.has(e)) continue;
					let i = () => {
						if (Array.from(this.#e.values()).includes(e)) {
							var n = ca();
							ds(t, n), t.f |= x, ls(t), ga(n, na()), this.#n.set(e, {
								effect: t,
								fragment: n
							});
						} else as(t);
						this.#r.delete(e), this.#t.delete(e);
					};
					this.#i || !r ? (this.#r.add(e), ss(t, i, !1)) : i();
				}
			}
		}
	}
	#c = (e) => {
		for (let t of this.#e.keys()) t !== e && t.linked || this.#e.delete(t);
		let t = Array.from(this.#e.values());
		for (let [e, n] of this.#n) t.includes(e) || (as(n.effect), this.#n.delete(e));
	};
	ensure(e, t) {
		var n = P, r = oa();
		if (t && !this.#t.has(e) && !this.#n.has(e)) {
			if (r) {
				var i = ca(), a = na();
				ga(i, a);
				var o = es(() => t(a));
				o.f |= x, n.unskip_new_effect(o), this.#n.set(e, {
					effect: o,
					fragment: i
				});
			} else this.#t.set(e, es(() => t(this.anchor)));
		}
		if (this.#e.set(n, e), A && (this.anchor = j), r) {
			for (let [t, r] of this.#t) t === e ? n.unskip_effect(r) : n.skip_effect(r);
			for (let [t, r] of this.#n) t === e ? n.unskip_effect(r.effect) : n.skip_effect(r.effect);
			this.#o ??= this.#s.bind(this, G), n.oncommit(this.#o), n.ondiscard(this.#c);
		} else if (this.#s(null, n), n !== null && n.has_skipped_branches) {
			var s = this.#t.get(e);
			s !== void 0 && n.unskip_effect(s);
		}
	}
};
// node_modules/svelte/src/internal/client/dom/blocks/if.js
function Z(e, t, n = !1) {
	var r;
	A && (r = j, de());
	var i = new sf(e);
	function a(e, t) {
		if (A) {
			var n = me(r);
			if (e !== parseInt(n.substring(1))) {
				var a = pe();
				ue(a), i.anchor = a, se(!1), i.ensure(e, t), se(!0);
				return;
			}
		}
		i.ensure(e, t);
	}
	_o(() => {
		var e = !1;
		t((t, n = 0) => {
			e = !0, a(n, t);
		}), e || a(-1, null);
	}, n ? y : 0);
}
// node_modules/svelte/src/internal/shared/attributes.js
function cf(e) {
	return typeof e == "object" ? function(e) {
		var t = [], n = /* @__PURE__ */ new Map();
		function r(e) {
			var r = t.length;
			if (t.push(e), !lf.test(e)) {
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
				} else if (ie(e)) for (var s = 0; s < e.length; s++) a(e[s]);
				else if (typeof e == "object") for (var c in e) {
					var l = e[c];
					if (l && c) a(c);
					else if (l === !1) for (var u of c.split(lf)) {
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
var lf = /[ \t\n\r\f\v\u00a0\ufeff]+/;
function uf(e, t) {
	for (var n = 0; (n = e.indexOf(t, n)) >= 0;) {
		var r = n + t.length;
		if ((n === 0 || lf.test(e[n - 1])) && (r === e.length || lf.test(e[r]))) {
			if (r === e.length) return e.substring(0, n - 1);
			e = e.substring(0, n) + e.substring(r + 1);
		} else n = r;
	}
	return e;
}
function df(e, t = !1) {
	var n = t ? " !important;" : ";", r = "";
	for (var i of Object.keys(e)) {
		var a = e[i];
		a != null && a !== "" && (r += " " + i + ": " + a + n);
	}
	return r;
}
function ff(e) {
	return e[0] !== "-" || e[1] !== "-" ? e.toLowerCase() : e;
}
function pf(e) {
	var t = /* @__PURE__ */ new Set();
	for (let n of e.pending.values()) for (let r of n) t.add(e.items.get(r).e);
	return t;
}
function mf(e, t, n = !0) {
	for (var r = e.pending.size > 0 ? pf(e) : void 0, i = 0; i < t.length; i++) {
		var a = t[i];
		r?.has(a) ? (a.f |= x, ds(a, ca()), ls(a), a !== e.effect.last && (ap(e, a.prev, a.next), ap(e, e.effect.last, a), ap(e, a, null))) : as(t[i], n);
	}
}
function hf(e, t) {
	if (e.outrogroups !== null) {
		for (let n of e.outrogroups) if (n.pending.has(t) || n.done.has(t)) return !0;
	}
	return !1;
}
var gf = /* @__PURE__ */ new WeakMap(), _f = {};
function ep() {
	var e = gf.get(pt ?? _f);
	if (e) return e;
	var t = na();
	return gf.set(pt ?? _f, t), t;
}
function tp(e, t, n, r, i, a = null) {
	var o = e, s = /* @__PURE__ */ new Map();
	if (t & 4) {
		var c = e;
		o = A ? ue(/* @__PURE__ */ ra(c)) : ga(c, na());
	}
	A && de();
	var l = null, u = /* @__PURE__ */ _t(() => {
		var e = n();
		return ie(e) ? e : e == null ? [] : ay(e);
	}), d = /* @__PURE__ */ new Map(), f = 0;
	function p(e) {
		if (!(g.effect.f & 16384)) {
			if (g.pending.delete(e), f === 1) return;
			var n = q(u);
			g.fallback = l, function(e, t, n, r, i) {
				var a = !!(r & 8), o = t.length, s = e.items, c = np(e.effect.first), l, u = null, d, f = [], p = [], m, h, g, _;
				if (a) for (_ = 0; _ < o; _ += 1) m = t[_], h = i(m, _), (g = s.get(h).e).f & 268435456 || (g.nodes?.a?.measure(), (d ??= /* @__PURE__ */ new Set()).add(g));
				for (_ = 0; _ < o; _ += 1) {
					if (m = t[_], h = i(m, _), g = s.get(h).e, e.outrogroups !== null) for (let t of e.outrogroups) t.pending.delete(g), t.done.delete(g);
					if (g.f & 8192 && (ls(g), a && (g.nodes?.a?.unfix(), (d ??= /* @__PURE__ */ new Set()).delete(g))), g.f & 268435456) {
						if (g.f ^= x, a && g.nodes?.a?.unfix(), g === c) ip(g, null, n), ls(g);
						else {
							var v = u ? u.next : c;
							g === e.effect.last && (e.effect.last = g.prev), g.prev && (g.prev.next = g.next), g.next && (g.next.prev = g.prev), ap(e, u, g), ap(e, g, v), ip(g, v, n), ls(g), u = g, f = [], p = [], c = np(u.next);
							continue;
						}
					}
					if (g !== c) {
						if (l !== void 0 && l.has(g)) {
							if (f.length < p.length) {
								var y = p[0], b;
								u = y.prev;
								var S = f[0], C = f[f.length - 1];
								for (b = 0; b < f.length; b += 1) ip(f[b], y, n);
								for (b = 0; b < p.length; b += 1) l.delete(p[b]);
								ap(e, S.prev, C.next), ap(e, u, S), ap(e, C, y), c = y, u = C, --_, f = [], p = [];
							} else l.delete(g), ip(g, c, n), ap(e, g.prev, g.next), ap(e, g, u === null ? e.effect.first : u.next), ap(e, u, g), u = g;
							continue;
						}
						for (f = [], p = []; c !== null && c !== g;) (l ??= /* @__PURE__ */ new Set()).add(c), p.push(c), c = np(c.next);
						if (c === null) continue;
					}
					g.f & 268435456 || f.push(g), u = g, c = np(g.next);
				}
				if (e.outrogroups !== null) {
					for (let t of e.outrogroups) t.pending.size === 0 && (mf(e, ay(t.done)), e.outrogroups?.delete(t));
					e.outrogroups.size === 0 && (e.outrogroups = null);
				}
				if (c !== null || l !== void 0) {
					var w = [];
					if (l !== void 0) for (g of l) g.f & 8192 || w.push(g);
					for (; c !== null;) !(c.f & 268443648) && c !== e.fallback && w.push(c), c = np(c.next);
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
								ss(n, () => {
									if (a) {
										if (a.pending.delete(n), a.done.add(n), a.pending.size === 0) {
											var t = e.outrogroups;
											mf(e, ay(a.done)), t.delete(a), t.size === 0 && (e.outrogroups = null);
										}
									} else r.push(n);
								}, !1);
							}
							if (r.length === i) {
								var s = n !== null && e.pending.size === 0;
								if (s) {
									var c = n, l = ha(c);
									(function(e) {
										e.textContent = "";
									})(l), ga(l, c), e.items.clear();
								}
								mf(e, t, !s);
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
				a && rt(() => {
					if (d !== void 0) for (g of d) g.nodes?.a?.apply();
				});
			}(g, n, o, t, r), l !== null && (n.length === 0 ? l.f & 268435456 ? (l.f ^= x, ip(l, null, o)) : ls(l) : ss(l, () => {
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
				!(e ??= pf(g)).has(t) && !hf(g, t) && as(t);
			}
			t = n;
		}
	}
	var g = {
		effect: _o(() => {
			var e = ++f === 1, c = q(u), h = c.length;
			let g = !1;
			A && me(o) === "[!" != (h === 0) && (o = pe(), ue(o), se(!1), g = !0);
			for (var _ = /* @__PURE__ */ new Set(), v = P, y = oa() || !1, b = 0; b < h; b += 1) {
				A && fa(j) === 8 && to(j) === "]" && (o = j, g = !0, se(!1));
				var S = c[b], C = r(S, b), w = e ? null : s.get(C);
				w ? (w.v && li(w.v, S), w.i && li(w.i, b), y && v.unskip_effect(w.e)) : (w = rp(s, e ? o : ep(), S, C, b, i, t, n), e || (w.e.f |= x), y && v.unskip_new_effect(w.e), s.set(C, w)), _.add(C);
			}
			if (h === 0 && a && !l && (e ? l = es(() => a(o)) : (l = es(() => a(ep())), l.f |= x, y && v.unskip_new_effect(l))), y && l !== null && (h === 0 ? v.unskip_effect(l) : v.skip_effect(l)), h > _.size && function(e) {
				throw Error("https://svelte.dev/e/each_key_duplicate");
			}({
				a: "",
				b: "",
				value: ""
			}), A && h > 0 && ue(pe()), !e || y) {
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
			g && se(!0), q(u);
		}),
		flags: t,
		items: s,
		pending: d,
		outrogroups: null,
		fallback: l
	};
	A && (o = j);
}
function np(e) {
	for (; e !== null && !(e.f & 32);) e = e.next;
	return e;
}
function rp(e, t, n, r, i, a, o, s) {
	var c = o & 1 ? o & 16 ? ai(n) : /* @__PURE__ */ oi(n, !1, !1) : null, l = o & 2 ? ai(i) : null;
	return {
		v: c,
		i: l,
		e: es(() => (a(t, c ?? n, l ?? i, s), () => {
			e.delete(r);
		}))
	};
}
function ip(e, t, n) {
	if (e.nodes) for (var r = e.nodes.start, i = e.nodes.end, a = t && !(t.f & 268435456) ? t.nodes.start : n; r !== null;) {
		var o = /* @__PURE__ */ ia(r);
		if (_a(a, r), r === i) return;
		r = o;
	}
}
function ap(e, t, n) {
	t === null ? e.effect.first = n : t.next = n, n === null ? e.effect.last = t : n.prev = t;
}
// node_modules/svelte/src/internal/client/dom/css.js
function op(e, t) {
	ho(() => {
		e = G?.parent?.nodes?.start ?? e;
		var n = e.getRootNode(), r = n.host ? n : n.head ?? n.ownerDocument.head;
		if (!r.querySelector("#" + t.hash)) {
			let e = sa("style");
			e.id = t.hash, e.textContent = t.code, ga(r, e);
		}
	});
}
// node_modules/svelte/src/internal/client/dom/elements/class.js
function sp(e, t, n, r, i, a) {
	var o = e[ee];
	if (A || o !== n || o === void 0) {
		var s = function(e, t, n) {
			var r = e == null ? "" : "" + e;
			if (t && (r = r ? r + " " + t : t), n) for (var i of Object.keys(n)) n[i] ? r = r ? r + " " + i : i : r.length && (r = uf(r, i));
			return r === "" ? null : r;
		}(n, r, a);
		A && s === no(e, "class") || (s == null ? ro(e, "class") : t ? e.className = s : ua(e, "class", s)), e[ee] = n;
	} else if (a && i !== a) for (var c in a) {
		var l = !!a[c];
		(i == null || l !== !!i[c]) && so(e, c, l);
	}
	return a;
}
// node_modules/svelte/src/internal/client/dom/elements/style.js
function cp(e, t = {}, n, r) {
	for (var i in n) {
		var a = n[i];
		t[i] !== a && (n[i] == null ? oo(e, i) : ao(e, i, a, r));
	}
}
function lp(e, t, n, r) {
	var i = e[te];
	if (A || i !== t) {
		var a = function(e, t) {
			if (t) {
				var n = "", r, i;
				if (Array.isArray(t) ? (r = t[0], i = t[1]) : r = t, e) {
					e = String(e).trim();
					var a = !1, o = 0, s = [];
					r && s.push(...Object.keys(r).map(ff)), i && s.push(...Object.keys(i).map(ff));
					var c = 0, l = "", u = null;
					let t = e.length;
					for (var d = 0; d <= t; d++) {
						var f = e[d];
						if (a) a === f && (a = !1);
						else if (f === "/" && e[d + 1] === "*") {
							var p = e.indexOf("*/", d + 2);
							if (p === -1) break;
							l += e.slice(c, d), d = p + 1, c = d + 1;
						} else f === "\"" || f === "'" ? a = f : f === "(" ? o++ : f === ")" ? o-- : o === 0 && (f === ":" && u === null ? u = ff((l + e.slice(c, d)).trim()) : (f === ";" || d === t) && (u !== null && !s.includes(u) && (l += e.slice(c, d), n += " " + l.trim() + ";"), c = d + 1, l = "", u = null));
					}
				}
				return r && (n += df(r)), i && (n += df(i, !0)), (n = n.trim()) === "" ? null : n;
			}
			return e == null ? null : String(e);
		}(t, r);
		A && a === no(e, "style") || (a == null ? ro(e, "style") : function(e, t) {
			e.style.cssText = t;
		}(e, a)), e[te] = t;
	} else r && (Array.isArray(r) ? (cp(e, n?.[0], r[0]), cp(e, n?.[1], r[1], "important")) : cp(e, n, r));
	return r;
}
// node_modules/svelte/src/internal/client/dom/elements/bindings/select.js
function up(e, t) {
	t ? io(e, "selected") || ua(e, "selected", "") : ro(e, "selected");
}
function dp(e, t, n = !1) {
	if (e.multiple) {
		if (t == null) return;
		if (!ie(t)) return console.warn("https://svelte.dev/e/select_multiple_invalid_value"), void 0;
		for (var r of e.options) r.selected = ic(t, mp(r));
	} else {
		for (r of e.options) if (mi(mp(r), t)) {
			e.size > 1 && !r.selected ? e.selectedIndex = r.index : r.selected = !0;
			return;
		}
		n && t === void 0 || (e.selectedIndex = -1);
	}
}
function fp(e) {
	var t = new MutationObserver((t) => {
		t.every(hp) || ("__defaultValue" in e && function(e, t) {
			var n = e.__defaultValue, r = e.multiple, i = r ? n ?? [] : null;
			if (!r || ie(i)) {
				e.selectedIndex;
				for (var a of e.options) {
					var o = mp(a);
					up(a, r ? ic(i, o) : mi(o, n));
				}
			}
		}(e, !1), "__value" in e && dp(e, e.__value));
	});
	t.observe(e, {
		childList: !0,
		subtree: !0,
		attributes: !0,
		attributeFilter: ["value"]
	}), fo(() => {
		t.disconnect();
	});
}
function pp(e, t, n = t) {
	var r = /* @__PURE__ */ new WeakSet(), i = !0;
	rc(e, "change", (t) => {
		var i = t ? "[selected]" : ":checked", a;
		if (e.multiple) a = [].map.call(e.querySelectorAll(i), mp);
		else {
			var o = e.querySelector(i) ?? e.querySelector("option:not([disabled])");
			a = o && mp(o);
		}
		n(a), e.__value = a, P !== null && r.add(P);
	}), ho(() => {
		var a = t();
		if (e === document.activeElement && r.has(mn)) {
			if (e.multiple && ie(a)) for (let e = 0; e < a.length; e++) a[e];
		} else {
			if (dp(e, a, i), i && a === void 0) {
				var o = e.querySelector(":checked");
				o !== null && (a = mp(o), n(a));
			}
			e.__value = a, i = !1;
		}
	});
}
function mp(e) {
	return "__value" in e ? e.__value : e.value;
}
function hp(e) {
	if (e.target.closest("selectedcontent") !== null) return !0;
	if (e.type === "childList") {
		var t = [...e.addedNodes, ...e.removedNodes];
		return t.length > 0 && t.every((e) => e.nodeName === "SELECTEDCONTENT");
	}
	return !1;
}
// node_modules/svelte/src/internal/client/dom/elements/attributes.js
var gp = Symbol("is custom element"), _p = Symbol("is html"), em = e ? "link" : "LINK";
function Q(e) {
	if (A) {
		var t = !1, n = () => {
			if (!t) {
				if (t = !0, io(e, "value")) {
					var n = e.value, r = /^(email|number|password|search|tel|text|url)$/.test(e.type);
					r && (e.value = n), rm(e, "value", null), r || (e.value = n);
				}
				if (io(e, "checked")) {
					var i = e.checked;
					rm(e, "checked", null), e.checked = i;
				}
			}
		};
		e[re] = n, rt(n), ec();
	}
}
function $(e, t, n) {
	var r = im(e);
	t in r && r[t] === n || (r[t] = n, e[t] = n);
}
function tm(e, t) {
	var n = im(e);
	n.value === (n.value = t ?? void 0) || pt == null && typeof t == "string" && e.value === t || function(e, t) {
		t == null && typeof e.value == "number" ? e.removeAttribute("value") : e.value = t ?? "";
	}(e, t);
}
function nm(e, t) {
	var n = im(e);
	n.checked !== (n.checked = t ?? void 0) && (e.checked = t);
}
function rm(e, t, n, r) {
	var i = im(e);
	if (!(A && (i[t] = no(e, t), t === "src" || t === "srcset" || t === "href" && pa(e) === em))) {
		var a = i[t];
		a !== (i[t] = n) && (n == null ? ro(e, t) : typeof n != "string" && function(e) {
			var t = no(e, "is"), n = t || pa(e), r = am.get(n);
			if (r) return r;
			r = /* @__PURE__ */ new Set(), customElements && (t || n.includes("-")) && !customElements.get(t || n.toLowerCase()) || am.set(n, r);
			for (var i, a = e, s = Element.prototype; s !== a;) {
				for (var c in i = o(a)) i[c].set && c !== "innerHTML" && c !== "textContent" && c !== "innerText" && r.add(c);
				a = l(a);
			}
			return r;
		}(e).has(t) ? e[t] = n : (!A || typeof n != "number" && typeof n != "boolean" || a !== String(n)) && ua(e, t, n));
	}
}
function im(e) {
	return e[O] ??= {
		[gp]: pa(e).includes("-"),
		[_p]: pt == null && e.namespaceURI === "http://www.w3.org/1999/xhtml"
	};
}
var am = /* @__PURE__ */ new Map();
// node_modules/svelte/src/internal/client/dom/elements/bindings/input.js
function om(e, t, n = t) {
	var r = /* @__PURE__ */ new WeakSet();
	rc(e, "input", async (i) => {
		var a = i ? e.defaultValue : e.value;
		if (a = cm(e) ? lm(a) : a, n(a), P !== null && r.add(P), await _u(), a !== (a = t())) {
			var o = e.selectionStart, s = e.selectionEnd, c = e.value.length;
			if (e.value = a ?? "", s !== null) {
				var l = e.value.length;
				o === s && s === c && l > c ? (e.selectionStart = l, e.selectionEnd = l) : (e.selectionStart = o, e.selectionEnd = Math.min(s, l));
			}
		}
	}), (A && e.defaultValue !== e.value || rd(t) == null && e.value) && (n(cm(e) ? lm(e.value) : e.value), P !== null && r.add(P)), go(() => {
		var n = t();
		e === document.activeElement && r.has(mn) || cm(e) && n === lm(e.value) || (e.type !== "date" || n || e.value) && n !== e.value && (e.value = n ?? "");
	});
}
function sm(e, t, n = t) {
	rc(e, "change", (t) => {
		n(t ? e.defaultChecked : e.checked);
	}), (A && e.defaultChecked !== e.checked || rd(t) == null) && n(e.checked), go(() => {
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
	st === null && (
	// node_modules/svelte/src/internal/shared/errors.js
	function(e) {
		throw Error("https://svelte.dev/e/lifecycle_outside_component");
	})({ name: "onMount" }), function(e) {
		{
			let e = "$effect";
			G === null && (W === null && function(e) {
				throw Error("https://svelte.dev/e/effect_orphan");
			}({ rune: e }), function(e) {
				throw Error("https://svelte.dev/e/effect_in_unowned_derived");
			}()), ac && function(e) {
				throw Error("https://svelte.dev/e/effect_in_teardown");
			}({ rune: e });
		}
		var t = G.f;
		if (!W && t & 32 && st !== null && !st.i) {
			var n = st;
			(n.e ??= []).push(e);
		} else return po(e);
	}(() => {
		let t = rd(e);
		if (typeof t == "function") return t;
	});
}
// node_modules/svelte/src/internal/disclose-version.js
(function() {
	if (hi === void 0) {
		hi = window, gi = document;
		var e = Element.prototype, t = Node.prototype, n = Text.prototype;
		_i = a(t, "firstChild").get, ea = a(t, "nextSibling").get, u(e) && (e[ee] = void 0, e[O] = null, e[te] = void 0, e.__e = void 0), u(n) && (n[ne] = void 0);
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
	return `[[plugin]]
name = "layerstream"
args = ["--model", "${rh(e, t)}"]`;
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
sh = /* @__PURE__ */ n("<span class=\"pill warn svelte-lmoeid\">Gated</span>"), ch = /* @__PURE__ */ n("<li class=\"hf-item svelte-lmoeid\"><div class=\"hf-meta svelte-lmoeid\"><code> </code> <span class=\"muted svelte-lmoeid\"> </span> <!></div> <button type=\"button\" class=\"btn sm svelte-lmoeid\">Analyze Quants</button></li>"), lh = /* @__PURE__ */ n("<ul class=\"hf-list svelte-lmoeid\"></ul>"), uh = /* @__PURE__ */ n("<div class=\"hf-panel svelte-lmoeid\" aria-label=\"Hugging Face Hub GGUF search\"><div class=\"hf-row svelte-lmoeid\"><input type=\"text\" aria-label=\"Search Hugging Face GGUF repositories\" placeholder=\"Search public GGUF repos (e.g. Qwen3, Llama-3.3, DeepSeek)…\" class=\"svelte-lmoeid\"/> <button type=\"button\" class=\"btn primary sm svelte-lmoeid\"> </button></div> <!></div>"), dh = /* @__PURE__ */ n("<div class=\"hf-box svelte-lmoeid\"><button type=\"button\" class=\"btn sm svelte-lmoeid\"> </button> <!></div>"), fh = {
	hash: "svelte-lmoeid",
	code: ".hf-box.svelte-lmoeid {display:grid;gap:8px;}.hf-panel.svelte-lmoeid {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);display:grid;gap:8px;padding:10px;}.hf-row.svelte-lmoeid {display:flex;flex-wrap:wrap;gap:8px;}input.svelte-lmoeid {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);flex:1 1 220px;font:inherit;font-size:0.85rem;min-width:0;padding:5px 9px;}input.svelte-lmoeid:focus-visible,\n  .btn.svelte-lmoeid:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}.hf-list.svelte-lmoeid {display:grid;gap:6px;list-style:none;margin:0;padding:0;}.hf-item.svelte-lmoeid {align-items:center;border-top:1px solid var(--ls-border-soft);display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;padding-top:6px;}.hf-meta.svelte-lmoeid {align-items:center;display:flex;flex-wrap:wrap;gap:8px;font-size:0.85rem;}.muted.svelte-lmoeid {color:var(--ls-muted);font-size:0.78rem;}.btn.svelte-lmoeid {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);cursor:pointer;font:inherit;font-size:0.78rem;justify-self:start;padding:4px 10px;}.btn.primary.svelte-lmoeid {background:var(--ls-accent);border-color:var(--ls-accent);color:var(--ls-accent-ink);}.btn.svelte-lmoeid:disabled {cursor:not-allowed;opacity:0.55;}.pill.warn.svelte-lmoeid {border:1px solid var(--ls-warn);border-radius:999px;color:var(--ls-warn);font-size:0.78rem;padding:1px 7px;}"
};
gs(["click", "keydown"]);
// src/components/AdvisorTab.svelte
var ph = /* @__PURE__ */ n("<button type=\"button\" class=\"chip svelte-mhd6gp\"> </button>"), mh = /* @__PURE__ */ n("<div class=\"peek svelte-mhd6gp\"><strong>256 KiB Remote Header Peek:</strong> <code> </code></div>"), hh = /* @__PURE__ */ n("<span class=\"pill good svelte-mhd6gp\">Recommended</span>"), gh = /* @__PURE__ */ n("<tr><td class=\"svelte-mhd6gp\"><div class=\"quant-cell svelte-mhd6gp\"><strong> </strong> <!></div> <div class=\"mono-sub svelte-mhd6gp\"> <!></div></td><td class=\"nowrap svelte-mhd6gp\"> </td><td class=\"svelte-mhd6gp\"><div class=\"split-bar svelte-mhd6gp\"><div class=\"split-resident svelte-mhd6gp\"></div></div> <div class=\"mono-sub nowrap svelte-mhd6gp\"> </div></td><td class=\"nowrap svelte-mhd6gp\"><div> </div> <div class=\"mono-sub svelte-mhd6gp\"> </div></td><td class=\"nowrap svelte-mhd6gp\"><span> </span></td><td class=\"nowrap svelte-mhd6gp\"><div class=\"row-actions svelte-mhd6gp\"><button type=\"button\" class=\"btn primary small-btn svelte-mhd6gp\"> </button> <button type=\"button\" class=\"btn small-btn svelte-mhd6gp\">Copy TOML</button> <button type=\"button\" class=\"btn small-btn svelte-mhd6gp\">Inspect</button></div></td></tr>"), _h = /* @__PURE__ */ n("<div class=\"summary-bar svelte-mhd6gp\"><span><strong> </strong></span> <span> </span> <span> </span> <span> </span></div> <!> <div class=\"table-wrap svelte-mhd6gp\"><table class=\"svelte-mhd6gp\"><thead><tr><th class=\"svelte-mhd6gp\">Quant</th><th class=\"svelte-mhd6gp\">Size</th><th class=\"svelte-mhd6gp\">VRAM Resident vs Streamed</th><th class=\"svelte-mhd6gp\">Est. Speed</th><th class=\"svelte-mhd6gp\">Verdict</th><th class=\"svelte-mhd6gp\">Actions</th></tr></thead><tbody></tbody></table></div>", 1), eg = /* @__PURE__ */ n("<span class=\"pill good svelte-mhd6gp\"> <!></span>"), tg = /* @__PURE__ */ n("<span class=\"pill good svelte-mhd6gp\"> </span>"), ng = /* @__PURE__ */ n("<span class=\"pill warn svelte-mhd6gp\">Hybrid-SSM (n_rs_seq rollback)</span>"), rg = /* @__PURE__ */ n("<div class=\"peek svelte-mhd6gp\"><code> </code></div>"), ig = /* @__PURE__ */ n("<div class=\"inspect-card svelte-mhd6gp\"><div class=\"badges svelte-mhd6gp\"><span class=\"pill neutral svelte-mhd6gp\"> </span> <span class=\"pill neutral svelte-mhd6gp\"> </span> <!> <!> <!></div> <!> <dl class=\"kv-grid svelte-mhd6gp\"><div><dt class=\"svelte-mhd6gp\">Name</dt> <dd class=\"svelte-mhd6gp\"> </dd></div> <div><dt class=\"svelte-mhd6gp\">Layers</dt> <dd class=\"svelte-mhd6gp\"> </dd></div> <div><dt class=\"svelte-mhd6gp\">Context Length</dt> <dd class=\"svelte-mhd6gp\"> </dd></div> <div><dt class=\"svelte-mhd6gp\">Embedding Dim</dt> <dd class=\"svelte-mhd6gp\"> </dd></div> <div><dt class=\"svelte-mhd6gp\">Tensors / Metadata KV</dt> <dd class=\"svelte-mhd6gp\"> </dd></div> <div><dt class=\"svelte-mhd6gp\">External Draft Advice</dt> <dd class=\"svelte-mhd6gp\"> </dd></div></dl></div>"), ag = /* @__PURE__ */ n("<div class=\"advisor svelte-mhd6gp\"><section class=\"panel svelte-mhd6gp\"><h2 class=\"svelte-mhd6gp\">Hugging Face Quant Advisor</h2> <p class=\"sub svelte-mhd6gp\">Rank every GGUF quantization in a repository against your host GPU VRAM and NVMe speed before\n      downloading a single gigabyte.</p> <!> <form class=\"form svelte-mhd6gp\"><div class=\"row-grow svelte-mhd6gp\"><label class=\"field grow svelte-mhd6gp\"><span>Hugging Face Repository</span> <input type=\"text\" placeholder=\"Qwen/Qwen2.5-14B-Instruct-GGUF\" required=\"\" class=\"svelte-mhd6gp\"/></label> <label class=\"field small svelte-mhd6gp\"><span>Revision</span> <input type=\"text\" placeholder=\"main\" class=\"svelte-mhd6gp\"/></label></div> <div class=\"quick-picks svelte-mhd6gp\" aria-label=\"Example repositories\"><span class=\"quick-label svelte-mhd6gp\">Examples:</span> <!></div> <div class=\"row-grow svelte-mhd6gp\"><label class=\"field small svelte-mhd6gp\"><span>Free VRAM Override (GiB)</span> <input type=\"number\" min=\"0.5\" step=\"any\" placeholder=\"auto probe\" class=\"svelte-mhd6gp\"/></label> <label class=\"field small svelte-mhd6gp\"><span>NVMe Override (MiB/s)</span> <input type=\"number\" min=\"10\" step=\"any\" placeholder=\"auto probe\" class=\"svelte-mhd6gp\"/></label></div> <div class=\"actions svelte-mhd6gp\"><label class=\"check svelte-mhd6gp\"><input type=\"checkbox\" class=\"svelte-mhd6gp\"/> <span>Conservative 1-tok/sweep (no draft model)</span></label> <button type=\"submit\" class=\"btn primary svelte-mhd6gp\"> </button></div></form> <!></section> <section class=\"panel svelte-mhd6gp\"><h2 class=\"svelte-mhd6gp\">GGUF Header Inspector (~256 KiB Range Read)</h2> <p class=\"sub svelte-mhd6gp\">Inspect architecture, MoE experts, hybrid-SSM state, and built-in MTP speculation heads on\n      any local file or <code>hf://org/repo:file.gguf</code> URI without downloading weights.</p> <form class=\"inspect-form svelte-mhd6gp\"><input type=\"text\" aria-label=\"GGUF path or hf:// URI\" placeholder=\"hf://org/repo:model-Q4_K_M.gguf or /path/to/model.gguf\" required=\"\" class=\"svelte-mhd6gp\"/> <button type=\"submit\" class=\"btn primary svelte-mhd6gp\"> </button></form> <!></section></div>"), og = {
	hash: "svelte-mhd6gp",
	code: ".advisor.svelte-mhd6gp {display:grid;gap:14px;}.panel.svelte-mhd6gp {background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius-lg);display:grid;gap:12px;padding:14px 16px;}h2.svelte-mhd6gp {font-size:1rem;font-weight:600;margin:0;}.sub.svelte-mhd6gp {color:var(--ls-muted);font-size:0.85rem;margin:0;}.form.svelte-mhd6gp {display:grid;gap:10px;}.row-grow.svelte-mhd6gp {align-items:end;display:flex;flex-wrap:wrap;gap:10px;}.field.svelte-mhd6gp {display:grid;font-size:0.85rem;gap:4px;}.field.grow.svelte-mhd6gp {flex:2 1 260px;}.field.small.svelte-mhd6gp {flex:1 1 150px;}.check.svelte-mhd6gp {align-items:center;display:flex;font-size:0.85rem;gap:6px;padding:6px 0;}input[type=\"text\"].svelte-mhd6gp,\n  input[type=\"number\"].svelte-mhd6gp {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);font:inherit;font-size:0.85rem;min-width:0;padding:6px 10px;}.inspect-form.svelte-mhd6gp {display:flex;flex-wrap:wrap;gap:8px;}.inspect-form.svelte-mhd6gp input:where(.svelte-mhd6gp) {flex:1 1 280px;}.quick-picks.svelte-mhd6gp {align-items:center;display:flex;flex-wrap:wrap;gap:6px;}.quick-label.svelte-mhd6gp {color:var(--ls-muted);font-size:0.78rem;}.chip.svelte-mhd6gp {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:999px;color:var(--ls-muted);cursor:pointer;font:inherit;font-size:0.78rem;padding:3px 10px;}.chip.svelte-mhd6gp:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}.actions.svelte-mhd6gp {align-items:center;display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;}.row-actions.svelte-mhd6gp {display:flex;flex-wrap:nowrap;gap:6px;}.nowrap.svelte-mhd6gp {white-space:nowrap;}.btn.svelte-mhd6gp {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);cursor:pointer;font:inherit;font-size:0.85rem;padding:6px 12px;}.btn.primary.svelte-mhd6gp {background:var(--ls-accent);border-color:var(--ls-accent);color:var(--ls-accent-ink);}.btn.small-btn.svelte-mhd6gp {font-size:0.78rem;padding:4px 8px;}input.svelte-mhd6gp:focus-visible,\n  .btn.svelte-mhd6gp:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}.btn.svelte-mhd6gp:disabled {cursor:not-allowed;opacity:0.6;}.btn.primary.svelte-mhd6gp:disabled {background:var(--ls-panel-strong);border-color:var(--ls-border);color:var(--ls-muted);opacity:0.65;}.summary-bar.svelte-mhd6gp {background:var(--ls-panel);border:1px solid var(--ls-border-soft);border-radius:var(--ls-radius);display:flex;flex-wrap:wrap;font-size:0.85rem;gap:14px;padding:8px 12px;}.peek.svelte-mhd6gp {background:var(--ls-panel);border-left:3px solid var(--ls-accent);border-radius:var(--ls-radius);font-size:0.85rem;padding:8px 10px;word-break:break-word;}.table-wrap.svelte-mhd6gp {overflow-x:auto;}table.svelte-mhd6gp {border-collapse:collapse;font-size:0.85rem;min-width:680px;width:100%;}th.svelte-mhd6gp,\n  td.svelte-mhd6gp {border-bottom:1px solid var(--ls-border-soft);padding:10px;text-align:left;vertical-align:top;}th.svelte-mhd6gp {color:var(--ls-muted);font-size:0.78rem;font-weight:600;letter-spacing:0.03em;text-transform:uppercase;}tr.recommended.svelte-mhd6gp td:where(.svelte-mhd6gp) {background:var(--ls-panel);}.quant-cell.svelte-mhd6gp {align-items:center;display:flex;flex-wrap:wrap;gap:6px;}.mono-sub.svelte-mhd6gp {color:var(--ls-muted);font-family:monospace;font-size:0.78rem;word-break:break-all;}.split-bar.svelte-mhd6gp {background:var(--ls-panel);border:1px solid var(--ls-border-soft);border-radius:999px;height:8px;margin-bottom:4px;min-width:110px;overflow:hidden;}.split-resident.svelte-mhd6gp {background:var(--ls-good);height:100%;width:var(--pct, 0%);}.pill.svelte-mhd6gp {border:1px solid var(--ls-border);border-radius:999px;display:inline-flex;font-size:0.78rem;font-weight:600;padding:2px 8px;white-space:nowrap;}.pill.good.svelte-mhd6gp {border-color:var(--ls-good);color:var(--ls-good);}.pill.warn.svelte-mhd6gp {border-color:var(--ls-warn);color:var(--ls-warn);}.pill.bad.svelte-mhd6gp {border-color:var(--ls-bad);color:var(--ls-bad);}.pill.neutral.svelte-mhd6gp {border-color:var(--ls-border);color:var(--ls-muted);}.inspect-card.svelte-mhd6gp {display:grid;gap:10px;}.badges.svelte-mhd6gp {display:flex;flex-wrap:wrap;gap:6px;}.kv-grid.svelte-mhd6gp {display:grid;gap:10px 14px;grid-template-columns:repeat(auto-fit, minmax(260px, 1fr));margin:0;}dt.svelte-mhd6gp {color:var(--ls-muted);font-size:0.78rem;font-weight:600;}dd.svelte-mhd6gp {font-size:0.85rem;margin:2px 0 0;}"
};
gs(["click"]);
// src/components/CacheTab.svelte
var sg = /* @__PURE__ */ n("<span class=\"pill warn svelte-1q0kc7b\"> </span>"), cg = /* @__PURE__ */ n("<span class=\"pill neutral svelte-1q0kc7b\"> </span> <!>", 1), lg = /* @__PURE__ */ n("<p class=\"empty svelte-1q0kc7b\">Loading cache inventory…</p>"), ug = /* @__PURE__ */ n("<p class=\"empty svelte-1q0kc7b\">No cached <code>.gguf</code> files found in this directory.</p>"), dg = /* @__PURE__ */ n("<span class=\"pill good svelte-1q0kc7b\">Active</span>"), fg = /* @__PURE__ */ n("<span class=\"pill neutral svelte-1q0kc7b\">Cached</span>"), pg = /* @__PURE__ */ n("<div class=\"action-row svelte-1q0kc7b\"><button type=\"button\" class=\"btn danger svelte-1q0kc7b\">Confirm Delete</button> <button type=\"button\" class=\"btn svelte-1q0kc7b\">Cancel</button></div>"), mg = /* @__PURE__ */ n("<button type=\"button\" class=\"btn primary svelte-1q0kc7b\"> </button>"), hg = /* @__PURE__ */ n("<button type=\"button\" class=\"btn danger svelte-1q0kc7b\">Delete</button>"), gg = /* @__PURE__ */ n("<div class=\"action-row svelte-1q0kc7b\"><!> <button type=\"button\" class=\"btn svelte-1q0kc7b\">Inspect</button> <button type=\"button\" class=\"btn svelte-1q0kc7b\">Copy Path</button> <button type=\"button\" class=\"btn svelte-1q0kc7b\">Copy TOML</button> <!></div>"), _g = /* @__PURE__ */ n("<tr><td class=\"svelte-1q0kc7b\"><div class=\"filename svelte-1q0kc7b\"> </div> <div class=\"mono-sub svelte-1q0kc7b\"> </div></td><td class=\"nowrap svelte-1q0kc7b\"> </td><td class=\"nowrap svelte-1q0kc7b\"> </td><td class=\"nowrap svelte-1q0kc7b\"><!></td><td class=\"nowrap svelte-1q0kc7b\"><!></td></tr>"), e_ = /* @__PURE__ */ n("<div class=\"table-wrap svelte-1q0kc7b\"><table class=\"svelte-1q0kc7b\"><thead><tr><th class=\"svelte-1q0kc7b\">Artifact</th><th class=\"svelte-1q0kc7b\">Size</th><th class=\"svelte-1q0kc7b\">Modified</th><th class=\"svelte-1q0kc7b\">Status</th><th class=\"svelte-1q0kc7b\">Actions</th></tr></thead><tbody></tbody></table></div>"), t_ = /* @__PURE__ */ n("<section class=\"panel svelte-1q0kc7b\" aria-label=\"Cached GGUF artifacts\"><div class=\"panel-hdr svelte-1q0kc7b\"><div class=\"svelte-1q0kc7b\"><h2 class=\"svelte-1q0kc7b\">NVMe Model Cache</h2> <p class=\"sub svelte-1q0kc7b\">Cached Hugging Face GGUF artifacts in <code> </code>. Activate any\n        cached file immediately (0 MB idle VRAM), inspect its GGUF header, or reclaim NVMe space.</p></div> <div class=\"hdr-right svelte-1q0kc7b\"><!> <button type=\"button\" class=\"btn svelte-1q0kc7b\">Refresh Cache</button></div></div> <!></section>"), n_ = {
	hash: "svelte-1q0kc7b",
	code: ".panel.svelte-1q0kc7b {background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius-lg);display:grid;gap:12px;padding:14px 16px;}.panel-hdr.svelte-1q0kc7b {align-items:flex-start;display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;}.panel-hdr.svelte-1q0kc7b > div:where(.svelte-1q0kc7b):first-child {flex:1 1 320px;min-width:0;}.hdr-right.svelte-1q0kc7b {align-items:center;display:flex;flex-wrap:wrap;gap:8px;}h2.svelte-1q0kc7b {font-size:1rem;font-weight:600;margin:0 0 2px;}.sub.svelte-1q0kc7b {color:var(--ls-muted);font-size:0.85rem;margin:0;}.table-wrap.svelte-1q0kc7b {overflow-x:auto;}table.svelte-1q0kc7b {border-collapse:collapse;font-size:0.85rem;min-width:680px;width:100%;}.nowrap.svelte-1q0kc7b {white-space:nowrap;}th.svelte-1q0kc7b,\n  td.svelte-1q0kc7b {border-bottom:1px solid var(--ls-border-soft);padding:10px;text-align:left;vertical-align:top;}th.svelte-1q0kc7b {color:var(--ls-muted);font-size:0.78rem;font-weight:600;letter-spacing:0.03em;text-transform:uppercase;}.filename.svelte-1q0kc7b {font-weight:600;}.mono-sub.svelte-1q0kc7b {color:var(--ls-muted);font-family:monospace;font-size:0.78rem;word-break:break-all;}.action-row.svelte-1q0kc7b {display:flex;flex-wrap:nowrap;gap:6px;}.btn.svelte-1q0kc7b {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);cursor:pointer;font:inherit;font-size:0.78rem;padding:4px 8px;}.btn.primary.svelte-1q0kc7b {background:var(--ls-accent);border-color:var(--ls-accent);color:var(--ls-accent-ink);}.btn.danger.svelte-1q0kc7b {border-color:var(--ls-bad);color:var(--ls-bad);}.btn.svelte-1q0kc7b:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}.btn.svelte-1q0kc7b:disabled {cursor:not-allowed;opacity:0.5;}.pill.svelte-1q0kc7b {border:1px solid var(--ls-border);border-radius:999px;display:inline-flex;font-size:0.78rem;font-weight:600;padding:2px 8px;white-space:nowrap;}.pill.good.svelte-1q0kc7b {border-color:var(--ls-good);color:var(--ls-good);}.pill.warn.svelte-1q0kc7b {border-color:var(--ls-warn);color:var(--ls-warn);}.pill.neutral.svelte-1q0kc7b {border-color:var(--ls-border);color:var(--ls-muted);}.empty.svelte-1q0kc7b {color:var(--ls-muted);font-size:0.85rem;margin:0;}"
};
gs(["click"]);
// src/components/SetupChecklist.svelte
var r_ = /* @__PURE__ */ n("<div class=\"item svelte-jm17rt\"><div class=\"item-body svelte-jm17rt\"><strong class=\"svelte-jm17rt\">Register or pull your first GGUF model</strong> <p class=\"svelte-jm17rt\">Use <strong class=\"svelte-jm17rt\">Model Advisor</strong> to search Hugging Face, pull a quant, and activate\n              it from <strong class=\"svelte-jm17rt\">Model Cache</strong> — or add a persistent stanza to <code>~/.mesh-llm/config.toml</code>:</p> <pre class=\"snippet svelte-jm17rt\"> </pre></div> <div class=\"btn-group svelte-jm17rt\"><button type=\"button\" class=\"btn primary svelte-jm17rt\">Open Model Advisor</button> <button type=\"button\" class=\"btn svelte-jm17rt\">Copy TOML</button></div></div>"), i_ = /* @__PURE__ */ n("<div class=\"item svelte-jm17rt\"><div class=\"item-body svelte-jm17rt\"><strong class=\"svelte-jm17rt\">Save an I/O scheduling profile for this host</strong> <p class=\"svelte-jm17rt\">No persisted storage tuning profile was found for <code> </code>. Run a short quality-preserving <code>O_DIRECT</code> sweep to optimize thread count and batching automatically.</p></div> <div class=\"btn-group svelte-jm17rt\"><button type=\"button\" class=\"btn primary svelte-jm17rt\"> </button> <button type=\"button\" class=\"btn svelte-jm17rt\">Open I/O Tuning</button></div></div>"), a_ = /* @__PURE__ */ n("<div class=\"item svelte-jm17rt\"><div class=\"item-body svelte-jm17rt\"><strong class=\"svelte-jm17rt\"> </strong> <p class=\"svelte-jm17rt\"> </p></div> <div class=\"btn-group svelte-jm17rt\"><button type=\"button\" class=\"btn svelte-jm17rt\">Inspect I/O Tuning</button></div></div>"), o_ = /* @__PURE__ */ n("<section class=\"checklist svelte-jm17rt\" aria-label=\"Setup checklist\"><div class=\"checklist-hdr svelte-jm17rt\"><h3 class=\"svelte-jm17rt\">Readiness Checklist</h3> <span class=\"sub svelte-jm17rt\">Recommended actions for peak NVMe layer-streaming performance.</span></div> <div class=\"items svelte-jm17rt\"><!> <!> <!></div></section>"), s_ = {
	hash: "svelte-jm17rt",
	code: ".checklist.svelte-jm17rt {background:var(--ls-panel-strong);border:1px solid var(--ls-warn);border-radius:var(--ls-radius-lg);display:grid;gap:12px;padding:14px 16px;}.checklist-hdr.svelte-jm17rt {align-items:baseline;display:flex;flex-wrap:wrap;gap:8px 12px;}.checklist-hdr.svelte-jm17rt h3:where(.svelte-jm17rt) {color:var(--ls-warn);font-size:1rem;font-weight:600;margin:0;}.sub.svelte-jm17rt {color:var(--ls-muted);font-size:0.85rem;}.items.svelte-jm17rt {display:grid;gap:12px;}.item.svelte-jm17rt {align-items:flex-start;border-top:1px solid var(--ls-border-soft);display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;padding-top:12px;}.item-body.svelte-jm17rt {display:grid;flex:1;gap:6px;min-width:240px;}.item-body.svelte-jm17rt strong:where(.svelte-jm17rt) {font-size:0.9rem;}.item-body.svelte-jm17rt p:where(.svelte-jm17rt) {color:var(--ls-muted);font-size:0.85rem;margin:0;}.snippet.svelte-jm17rt {background:var(--ls-bg);border:1px solid var(--ls-border-soft);border-radius:var(--ls-radius);font-size:0.85rem;margin:0;overflow-x:auto;padding:10px 12px;}.btn-group.svelte-jm17rt {display:flex;flex-wrap:wrap;gap:8px;}.btn.svelte-jm17rt {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);cursor:pointer;font:inherit;font-size:0.85rem;padding:6px 12px;}.btn.primary.svelte-jm17rt {background:var(--ls-accent);border-color:var(--ls-accent);color:var(--ls-accent-ink);}.btn.svelte-jm17rt:disabled {cursor:not-allowed;opacity:0.5;}.btn.svelte-jm17rt:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}"
};
gs(["click"]);
// src/components/OverviewTab.svelte
var c_ = /* @__PURE__ */ n("<p class=\"empty svelte-1hv0l4q\">No models registered yet. Add a <code>[[models]]</code> entry with <code>provider = \"layerstream\"</code> or use the Model Advisor tab to pick a quant.</p>"), l_ = /* @__PURE__ */ n("<div class=\"mono-sub svelte-1hv0l4q\"> </div>"), u_ = /* @__PURE__ */ n("<span class=\"pill good svelte-1hv0l4q\">Draft model</span>"), d_ = /* @__PURE__ */ n("<span class=\"pill good svelte-1hv0l4q\">MTP + N-gram</span>"), f_ = /* @__PURE__ */ n("<span class=\"pill neutral svelte-1hv0l4q\">N-gram</span>"), p_ = /* @__PURE__ */ n("<tr><td class=\"svelte-1hv0l4q\"><div class=\"model-id svelte-1hv0l4q\"> </div> <!></td><td class=\"nowrap svelte-1hv0l4q\"><code> </code></td><td class=\"nowrap svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"><!></td></tr>"), m_ = /* @__PURE__ */ n("<div class=\"table-wrap svelte-1hv0l4q\"><table class=\"svelte-1hv0l4q\"><thead><tr><th class=\"svelte-1hv0l4q\">Model ID</th><th class=\"svelte-1hv0l4q\">Architecture</th><th class=\"svelte-1hv0l4q\">Layers</th><th class=\"svelte-1hv0l4q\">Context</th><th class=\"svelte-1hv0l4q\">Size</th><th class=\"svelte-1hv0l4q\">Speculation</th></tr></thead><tbody></tbody></table></div>"), h_ = /* @__PURE__ */ n("<span class=\"pill good svelte-1hv0l4q\"> </span>"), g_ = /* @__PURE__ */ n("<option> </option>"), __ = /* @__PURE__ */ n("<span class=\"pill neutral svelte-1hv0l4q\"> </span>"), e1 = /* @__PURE__ */ n("<div class=\"smoke-result svelte-1hv0l4q\"><div class=\"smoke-meta svelte-1hv0l4q\"><span class=\"pill neutral svelte-1hv0l4q\"> </span> <span class=\"pill neutral svelte-1hv0l4q\"> </span> <span class=\"pill neutral svelte-1hv0l4q\"> </span> <!> <!> <!></div> <pre class=\"smoke-reply svelte-1hv0l4q\"> </pre></div>"), t1 = /* @__PURE__ */ n("<tr><td class=\"nowrap svelte-1hv0l4q\"><code> </code></td><td class=\"history-prompt svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"><strong> </strong></td><td class=\"nowrap svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"> </td></tr>"), n1 = /* @__PURE__ */ n("<div class=\"history-block svelte-1hv0l4q\"><div class=\"history-hdr svelte-1hv0l4q\"><span class=\"label svelte-1hv0l4q\"> </span> <button type=\"button\" class=\"copy-btn svelte-1hv0l4q\">Clear History</button></div> <div class=\"table-wrap svelte-1hv0l4q\"><table class=\"svelte-1hv0l4q\"><thead><tr><th class=\"svelte-1hv0l4q\">Model</th><th class=\"svelte-1hv0l4q\">Prompt</th><th class=\"svelte-1hv0l4q\">Tokens</th><th class=\"svelte-1hv0l4q\">Decode</th><th class=\"svelte-1hv0l4q\">I/O</th><th class=\"svelte-1hv0l4q\">Pinned</th><th class=\"svelte-1hv0l4q\">Elapsed</th></tr></thead><tbody></tbody></table></div></div>"), r1 = /* @__PURE__ */ n("<section class=\"panel svelte-1hv0l4q\" aria-label=\"Quick inference smoke test\"><div class=\"panel-hdr svelte-1hv0l4q\"><div class=\"svelte-1hv0l4q\"><h2 class=\"svelte-1hv0l4q\">Quick Inference Smoke Test</h2> <p class=\"sub svelte-1hv0l4q\">Send a short prompt to a registered model to verify streaming inference and populate live telemetry.</p></div> <!></div> <form class=\"smoke-form svelte-1hv0l4q\"><div class=\"smoke-row svelte-1hv0l4q\"><label class=\"field model-field svelte-1hv0l4q\"><span>Model</span> <select class=\"svelte-1hv0l4q\"></select></label> <label class=\"field num-field svelte-1hv0l4q\"><span>Max Tokens</span> <input type=\"number\" min=\"1\" max=\"256\" step=\"1\" class=\"svelte-1hv0l4q\"/></label> <label class=\"field num-field svelte-1hv0l4q\"><span>Temp</span> <input type=\"number\" min=\"0\" max=\"2\" step=\"0.1\" class=\"svelte-1hv0l4q\"/></label> <label class=\"check svelte-1hv0l4q\"><input type=\"checkbox\" class=\"svelte-1hv0l4q\"/> <span>Disable thinking</span></label></div> <div class=\"smoke-prompt-row svelte-1hv0l4q\"><input type=\"text\" aria-label=\"Smoke test prompt\" placeholder=\"Say hello in one short sentence.\" required=\"\" class=\"svelte-1hv0l4q\"/> <button type=\"submit\" class=\"btn primary svelte-1hv0l4q\"> </button></div></form> <!> <!></section>"), i1 = /* @__PURE__ */ n("<!> <section class=\"panel svelte-1hv0l4q\"><div class=\"panel-hdr svelte-1hv0l4q\"><div class=\"svelte-1hv0l4q\"><h2 class=\"svelte-1hv0l4q\">Registered Models</h2> <p class=\"sub svelte-1hv0l4q\">Models currently served over OpenAI-compatible HTTP with automatic idle eviction.</p></div> <div class=\"actions svelte-1hv0l4q\"><button type=\"button\" class=\"btn svelte-1hv0l4q\"> </button> <button type=\"button\"> </button></div></div> <!></section> <!>", 1), a1 = /* @__PURE__ */ n("<div class=\"vram-meter svelte-1hv0l4q\"><div class=\"meter-labels svelte-1hv0l4q\"><span>GPU Memory</span> <span> <!></span></div> <div class=\"meter-track svelte-1hv0l4q\" role=\"progressbar\"><div class=\"meter-fill svelte-1hv0l4q\"></div></div></div>"), o1 = /* @__PURE__ */ n("<p class=\"sub svelte-1hv0l4q\">GPU acceleration is disabled for this session (CPU mode).</p>"), s1 = /* @__PURE__ */ n("<p class=\"sub svelte-1hv0l4q\">GPU VRAM: Not probed on this backend (integrated/UMA or driver sysfs unavailable).</p>"), c1 = /* @__PURE__ */ n("<div class=\"warn-text svelte-1hv0l4q\"> </div>"), l1 = /* @__PURE__ */ n("<tr><td class=\"svelte-1hv0l4q\"><div class=\"model-id svelte-1hv0l4q\"> </div> <!></td><td class=\"nowrap svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"><span> </span></td><td class=\"nowrap svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"><span> </span></td></tr>"), u1 = /* @__PURE__ */ n("<div class=\"table-wrap svelte-1hv0l4q\"><table class=\"svelte-1hv0l4q\"><thead><tr><th class=\"svelte-1hv0l4q\">Model</th><th class=\"svelte-1hv0l4q\">Size</th><th class=\"svelte-1hv0l4q\">Storage</th><th class=\"svelte-1hv0l4q\">O_DIRECT</th><th class=\"svelte-1hv0l4q\">Est. Floor</th><th class=\"svelte-1hv0l4q\">Verdict</th></tr></thead><tbody></tbody></table></div>"), d1 = /* @__PURE__ */ n("<section class=\"panel svelte-1hv0l4q\" aria-label=\"Preflight check report\"><div class=\"panel-hdr svelte-1hv0l4q\"><div class=\"svelte-1hv0l4q\"><h2 class=\"svelte-1hv0l4q\">Hardware &amp; Storage Preflight</h2> <p class=\"sub svelte-1hv0l4q\">Live GPU memory, NVMe O_DIRECT bandwidth, and per-model streaming verdicts.</p></div> <span class=\"pill neutral svelte-1hv0l4q\"> </span></div> <!> <!></section>"), f1 = /* @__PURE__ */ n("<button type=\"button\" class=\"copy-btn svelte-1hv0l4q\">Copy</button>"), p1 = /* @__PURE__ */ n("<button type=\"button\" class=\"copy-btn svelte-1hv0l4q\">Copy Metrics</button>"), m1 = /* @__PURE__ */ n("<pre class=\"metrics-raw svelte-1hv0l4q\"> </pre>"), h1 = /* @__PURE__ */ n("<section class=\"panel svelte-1hv0l4q\" aria-label=\"Runtime diagnostics\"><h2 class=\"svelte-1hv0l4q\">Runtime Diagnostics</h2> <dl class=\"kv-grid svelte-1hv0l4q\"><div><dt class=\"svelte-1hv0l4q\">OpenAI Endpoint</dt> <dd class=\"copy-row svelte-1hv0l4q\"><code> </code> <button type=\"button\" class=\"copy-btn svelte-1hv0l4q\">Copy</button></dd></div> <div><dt class=\"svelte-1hv0l4q\">Prometheus Metrics</dt> <dd class=\"copy-row svelte-1hv0l4q\"><code> </code> <!></dd></div> <div><dt class=\"svelte-1hv0l4q\">Cache Directory</dt> <dd class=\"svelte-1hv0l4q\"><code> </code></dd></div> <div><dt class=\"svelte-1hv0l4q\">I/O Configuration</dt> <dd class=\"svelte-1hv0l4q\"> </dd></div> <div><dt class=\"svelte-1hv0l4q\">Host Capabilities</dt> <dd class=\"svelte-1hv0l4q\"> </dd></div> <div><dt class=\"svelte-1hv0l4q\">Last Telemetry Update</dt> <dd class=\"svelte-1hv0l4q\"> </dd></div></dl> <div class=\"metrics-viewer svelte-1hv0l4q\" aria-label=\"Live Prometheus metrics\"><div class=\"metrics-hdr svelte-1hv0l4q\"><span class=\"label svelte-1hv0l4q\">Live Prometheus Metrics Snapshot</span> <div class=\"actions svelte-1hv0l4q\"><button type=\"button\" class=\"copy-btn svelte-1hv0l4q\"> </button> <!></div></div> <!></div></section>"), g1 = /* @__PURE__ */ n("<div class=\"overview svelte-1hv0l4q\"><!> <!> <!></div>"), _1 = {
	hash: "svelte-1hv0l4q",
	code: ".overview.svelte-1hv0l4q {display:grid;gap:14px;}.panel.svelte-1hv0l4q {background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius-lg);display:grid;gap:12px;padding:14px 16px;}.panel-hdr.svelte-1hv0l4q {align-items:flex-start;display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;}.panel-hdr.svelte-1hv0l4q > div:where(.svelte-1hv0l4q) {flex:1 1 300px;min-width:0;}h2.svelte-1hv0l4q {font-size:1rem;font-weight:600;margin:0 0 2px;}.sub.svelte-1hv0l4q {color:var(--ls-muted);font-size:0.85rem;margin:0;}.actions.svelte-1hv0l4q {display:flex;flex-wrap:wrap;gap:8px;}.btn.svelte-1hv0l4q {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);cursor:pointer;font:inherit;font-size:0.85rem;padding:6px 12px;}.btn.primary.svelte-1hv0l4q {background:var(--ls-accent);border-color:var(--ls-accent);color:var(--ls-accent-ink);}.btn.svelte-1hv0l4q:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}.btn.svelte-1hv0l4q:disabled {cursor:not-allowed;opacity:0.6;}.btn.primary.svelte-1hv0l4q:disabled {background:var(--ls-panel-strong);border-color:var(--ls-border);color:var(--ls-muted);opacity:0.65;}.pill.svelte-1hv0l4q {border:1px solid var(--ls-border);border-radius:999px;display:inline-flex;font-size:0.78rem;font-weight:600;padding:2px 8px;white-space:nowrap;}.pill.good.svelte-1hv0l4q {border-color:var(--ls-good);color:var(--ls-good);}.pill.warn.svelte-1hv0l4q {border-color:var(--ls-warn);color:var(--ls-warn);}.pill.bad.svelte-1hv0l4q {border-color:var(--ls-bad);color:var(--ls-bad);}.pill.neutral.svelte-1hv0l4q {border-color:var(--ls-border);color:var(--ls-muted);}.table-wrap.svelte-1hv0l4q {overflow-x:auto;}table.svelte-1hv0l4q {border-collapse:collapse;font-size:0.85rem;min-width:560px;width:100%;}.nowrap.svelte-1hv0l4q {white-space:nowrap;}.copy-row.svelte-1hv0l4q {align-items:center;display:flex;flex-wrap:wrap;gap:6px;}.copy-btn.svelte-1hv0l4q {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-muted);cursor:pointer;font:inherit;font-size:0.78rem;padding:2px 6px;}.copy-btn.svelte-1hv0l4q:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}th.svelte-1hv0l4q,\n  td.svelte-1hv0l4q {border-bottom:1px solid var(--ls-border-soft);padding:10px;text-align:left;vertical-align:top;}th.svelte-1hv0l4q {color:var(--ls-muted);font-size:0.78rem;font-weight:600;letter-spacing:0.03em;text-transform:uppercase;}.model-id.svelte-1hv0l4q {font-weight:600;}.mono-sub.svelte-1hv0l4q {color:var(--ls-muted);font-family:monospace;font-size:0.78rem;word-break:break-all;}.warn-text.svelte-1hv0l4q {color:var(--ls-warn);font-size:0.78rem;margin-top:2px;}.empty.svelte-1hv0l4q {color:var(--ls-muted);font-size:0.85rem;margin:0;}.vram-meter.svelte-1hv0l4q {display:grid;gap:6px;}.meter-labels.svelte-1hv0l4q {display:flex;font-size:0.85rem;justify-content:space-between;}.meter-track.svelte-1hv0l4q {background:var(--ls-panel);border:1px solid var(--ls-border-soft);border-radius:999px;height:8px;overflow:hidden;}.meter-fill.svelte-1hv0l4q {background:var(--ls-accent);height:100%;width:var(--fill-pct, 0%);}.kv-grid.svelte-1hv0l4q {display:grid;gap:10px 14px;grid-template-columns:repeat(auto-fit, minmax(280px, 1fr));margin:0;}dt.svelte-1hv0l4q {color:var(--ls-muted);font-size:0.78rem;font-weight:600;}dd.svelte-1hv0l4q {font-size:0.85rem;margin:2px 0 0;word-break:break-all;}.smoke-form.svelte-1hv0l4q {display:grid;gap:10px;}.smoke-row.svelte-1hv0l4q {align-items:end;display:flex;flex-wrap:wrap;gap:10px;}.smoke-prompt-row.svelte-1hv0l4q {display:flex;flex-wrap:wrap;gap:8px;}.smoke-prompt-row.svelte-1hv0l4q input:where(.svelte-1hv0l4q) {flex:1 1 280px;}.field.svelte-1hv0l4q {display:grid;font-size:0.85rem;gap:4px;}.model-field.svelte-1hv0l4q {flex:2 1 220px;}.num-field.svelte-1hv0l4q {flex:0 1 110px;}.check.svelte-1hv0l4q {align-items:center;display:flex;font-size:0.85rem;gap:6px;padding:6px 0;}input[type=\"text\"].svelte-1hv0l4q,\n  input[type=\"number\"].svelte-1hv0l4q,\n  select.svelte-1hv0l4q {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);font:inherit;font-size:0.85rem;min-width:0;padding:6px 10px;}input.svelte-1hv0l4q:focus-visible,\n  select.svelte-1hv0l4q:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}.smoke-result.svelte-1hv0l4q {display:grid;gap:8px;}.smoke-meta.svelte-1hv0l4q {display:flex;flex-wrap:wrap;gap:6px;}.smoke-reply.svelte-1hv0l4q {background:var(--ls-bg);border:1px solid var(--ls-border-soft);border-radius:var(--ls-radius);font-family:inherit;font-size:0.85rem;margin:0;padding:10px 12px;white-space:pre-wrap;word-break:break-word;}.history-block.svelte-1hv0l4q,\n  .metrics-viewer.svelte-1hv0l4q {border-top:1px solid var(--ls-border-soft);display:grid;gap:8px;padding-top:10px;}.history-hdr.svelte-1hv0l4q,\n  .metrics-hdr.svelte-1hv0l4q {align-items:center;display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;}.label.svelte-1hv0l4q {color:var(--ls-muted);font-size:0.78rem;font-weight:600;letter-spacing:0.03em;text-transform:uppercase;}.history-prompt.svelte-1hv0l4q {max-width:240px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}.metrics-raw.svelte-1hv0l4q {background:var(--ls-bg);border:1px solid var(--ls-border-soft);border-radius:var(--ls-radius);font-size:0.78rem;margin:0;max-height:260px;overflow:auto;padding:10px 12px;white-space:pre;}"
};
gs(["click", "change"]);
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
	lt(t, !0), op(e, dv);
	let n = /* @__PURE__ */ L(z(function() {
		try {
			return typeof window > "u" || !window.localStorage ? "simple" : window.localStorage.getItem("layerstream.ui.viewMode") === "advanced" ? "advanced" : "simple";
		} catch {
			return "simple";
		}
	}())), r = /* @__PURE__ */ L("overview"), i = /* @__PURE__ */ L(!0), a = /* @__PURE__ */ L(null), o = /* @__PURE__ */ L(null), s = /* @__PURE__ */ L(null), c = /* @__PURE__ */ L(null), l = /* @__PURE__ */ L(null), u = /* @__PURE__ */ L([]), d = /* @__PURE__ */ L(null), f = /* @__PURE__ */ L(null), p = /* @__PURE__ */ L(null), m = /* @__PURE__ */ L([]), h = /* @__PURE__ */ L(null), g = /* @__PURE__ */ L(null), _ = /* @__PURE__ */ L(null), v = /* @__PURE__ */ L(null), y = !0, b = 1, x = null, S = 0;
	function C(e) {
		R(n, z(e)), function(e) {
			try {
				if (typeof window > "u" || !window.localStorage) return;
				window.localStorage.setItem(oh, e);
			} catch {}
		}(e), e === "simple" && (q(r) === "cache" || q(r) === "tuning") && R(r, "overview"), e === "advanced" && (q(_) || E(), q(v) || D());
	}
	function w(e, n, r) {
		R(o, e === "good" ? null : {
			tone: e,
			title: n,
			detail: r
		}), t.host.notifications.show({
			title: n,
			description: r,
			tone: e === "good" ? "success" : e === "bad" ? "error" : "warning"
		});
	}
	async function T(e = !1) {
		if (e && (x !== null || document.hidden)) return;
		x?.abort();
		let n = new AbortController();
		x = n;
		try {
			let e = await dm(t.host, "status", {}, n.signal);
			if (!y || n.signal.aborted) return;
			R(s, e), S = 0, (q(o)?.title === "Refresh failed" || q(o)?.title === "Connection interrupted") && R(o, null);
		} catch (t) {
			if (!y || n.signal.aborted) return;
			e ? (S += 1) >= 2 && R(o, {
				tone: "warn",
				title: "Connection interrupted",
				detail: `Retrying automatically… (${fm(t)})`
			}) : (S = 0, R(o, {
				tone: "bad",
				title: "Refresh failed",
				detail: fm(t)
			}));
		} finally {
			x === n && (x = null), y && !n.signal.aborted && R(i, !1);
		}
	}
	async function E() {
		try {
			let e = await dm(t.host, "cache_list", {});
			return y && R(_, e), !0;
		} catch (e) {
			return y && w("bad", "Cache list failed", fm(e)), !1;
		}
	}
	async function D() {
		try {
			let e = await dm(t.host, "tune", { mode: "inspect" });
			y && R(v, e);
		} catch (e) {
			y && w("bad", "Tuning inspect failed", fm(e));
		}
	}
	async function O(e, t) {
		R(a, z(e)), R(o, null);
		try {
			await t();
		} catch (t) {
			w("bad", `${e} failed`, fm(t));
		} finally {
			y && R(a, null);
		}
	}
	function ee() {
		O("Unload worker", async () => {
			let e = await dm(t.host, "unload", {});
			await T(!1), w("good", e.unloaded ? "Worker evicted to 0 MB VRAM" : "Already idle at 0 MB VRAM");
		});
	}
	function te() {
		O("Preflight check", async () => {
			let e = await dm(t.host, "check", {});
			y && (R(c, e), w("good", "Preflight check complete", e.hardware_profile.label));
		});
	}
	function ne(e) {
		O("Quant advisor", async () => {
			let n = await dm(t.host, "recommend", e);
			y && (R(f, n), w("good", `Ranked ${n.candidates.length} quant(s)`, `${n.repo_id}@${n.revision}`));
		});
	}
	function re(e) {
		O("Inspect GGUF", async () => {
			let n = await dm(t.host, "inspect", { spec: e });
			y && (R(p, n), w("good", "GGUF header inspected", n.summary_line ?? n.architecture));
		});
	}
	function ae(e) {
		O("Search Hugging Face", async () => {
			let n = await dm(t.host, "search_hf", {
				query: e,
				limit: 10
			});
			y && (R(m, n.items), n.items.length === 0 ? w("warn", "No GGUF repositories found", `Query: ${n.query}`) : w("good", `Found ${n.items.length} GGUF repo(s)`, n.query));
		});
	}
	function k(e, n) {
		O(`Pull ${n}`, async () => {
			R(h, z(e));
			try {
				let r = await dm(t.host, "pull", { spec: e });
				if (!y || (await E(), !y)) return;
				w("good", `Downloaded ${n}`, `${_m(r.total_gib)} (${r.shard_count} shard${r.shard_count === 1 ? "" : "s"}) — open Model Cache to Activate`);
			} finally {
				y && R(h, null);
			}
		});
	}
	function oe(e) {
		O("Activate cached model", async () => {
			R(g, z(e));
			try {
				let n = await dm(t.host, "register_cached", { relative_path: e });
				if (!y || (await Promise.all([T(!1), E()]), !y)) return;
				w("good", n.already_registered ? "Model already active" : "Activated cached model", `${n.model.id} (${n.model.architecture}, ${_m(n.model.file_gib)}, 0 MB idle VRAM)`);
			} finally {
				y && R(g, null);
			}
		});
	}
	function se(e) {
		R(r, "advisor"), re(e);
	}
	function ce() {
		O("Load metrics", async () => {
			let e = await dm(t.host, "metrics", {});
			y && (R(d, e), w("good", "Loaded Prometheus metrics", `${e.requests_total} request(s) served`));
		});
	}
	function le(e) {
		O("Smoke test", async () => {
			let n = await dm(t.host, "smoke_test", e);
			if (!y) return;
			R(l, n);
			let r = {
				id: b++,
				prompt: e.prompt,
				result: n,
				timestamp_ms: Date.now()
			};
			R(u, [r, ...q(u)].slice(0, 10)), await T(!1), y && w("good", "Smoke test complete", `${n.model} · ${n.completion_tokens} tok in ${n.elapsed_secs.toFixed(2)}s (${n.decode_tok_s.toFixed(1)} tok/s)`);
		});
	}
	function ue() {
		R(u, []);
	}
	function de() {
		et("advisor");
	}
	function pe() {
		q(n) !== "advanced" && C("advanced"), et("tuning");
	}
	function me() {
		_e({
			mode: "run",
			profile: "auto",
			no_save: !1
		});
	}
	function he(e, t) {
		typeof navigator < "u" && navigator.clipboard?.writeText ? navigator.clipboard.writeText(t).then(() => w("good", `Copied ${e}`)).catch(() => w("warn", "Clipboard unavailable", t)) : w("warn", "Clipboard unavailable", t);
	}
	function ge(e) {
		O("Delete cached model", async () => {
			let n = await dm(t.host, "cache_delete", { relative_path: e });
			if (y && q(_)) {
				let t = q(_).entries.filter((t) => t.relative_path !== e), n = t.reduce((e, t) => e + t.size_bytes, 0);
				R(_, {
					...q(_),
					entry_count: t.length,
					total_bytes: n,
					total_gib: n / 0x40000000,
					entries: t
				});
			}
			let r = await E();
			y && (r ? w("good", "Deleted cached model", `${n.deleted} (${_m(n.freed_gib)} freed)`) : w("warn", "Deleted cached model (refresh failed)", `${n.deleted} (${_m(n.freed_gib)} freed) — inventory may be stale`));
		});
	}
	function _e(e) {
		O("I/O benchmark", async () => {
			let n = await dm(t.host, "tune", e);
			y && (R(v, n), await T(!1), w("good", "I/O benchmark complete", n.saved_path ? `Saved profile to ${n.saved_path}` : "Dry run complete"));
		});
	}
	function et(e) {
		R(r, z(e)), e === "cache" && !q(_) ? E() : e === "tuning" && !q(v) && D();
	}
	um(() => {
		y = !0, T(!1), q(n) === "advanced" && (E(), D());
		let e = window.setInterval(() => {
			T(!0);
		}, 5e3);
		return () => {
			y = !1, window.clearInterval(e), x?.abort();
		};
	});
	var tt = uv();
	ld("visibilitychange", gi, function() {
		!document.hidden && y && T(!0);
	}), ld("storage", hi, function(e) {
		if (e.key !== "layerstream.ui.viewMode") return;
		let t = e.newValue === "advanced" ? "advanced" : "simple";
		R(n, z(t)), t === "simple" && (q(r) === "cache" || q(r) === "tuning") && R(r, "overview");
	});
	var nt = B(tt), rt = B(nt), it = B(rt), at = B(it), N = V(at, !0), ot = H(at, 2), st = (e) => {
		var t = h0(), n = aa(t), r = V(n), i = H(n, 2), a = V(i, !0);
		U((e, t) => {
			X(r, `v${q(s).version ?? ""}`), sp(i, 1, e, "svelte-troauh"), X(a, t);
		}, [() => cf(["pill", mm(q(s).state)]), () => pm(q(s).state)]), Y(e, t);
	};
	Z(ot, (e) => {
		q(s) && e(st);
	}), M(it), fe(2), M(rt);
	var ct = H(rt, 2), dt = B(ct), ft = B(dt), pt = H(ft, 2);
	M(dt);
	var mt = H(dt, 2);
	M(ct), M(nt);
	var ht = H(nt, 2), _t = (e) => {
		var t = av(), n = aa(t), r = B(n), i = B(r), a = H(B(i), 2), o = V(a, !0);
		M(i);
		var c = H(i, 2), l = B(c), u = (e) => {
			Y(e, _d("GPU Worker Warm"));
		}, d = (e) => {
			Y(e, _d("0 MB Idle VRAM"));
		};
		Z(l, (e) => {
			q(s).loaded ? e(u) : e(d, -1);
		}), M(c);
		var f = H(c, 2), p = B(f), m = (e) => {
			var t = g0(), n = H(aa(t)), r = (e) => {
				var t = _d();
				U(() => X(t, `· PID ${q(s).worker_pid ?? ""}`)), Y(e, t);
			}, i = (e) => {
				Y(e, _d("· reaped"));
			};
			Z(n, (e) => {
				q(s).worker_pid ? e(r) : e(i, -1);
			}), Y(e, t);
		}, h = (e) => {
			Y(e, _d("In-process runtime"));
		};
		Z(p, (e) => {
			q(s).worker_isolated ? e(m) : e(h, -1);
		}), M(f), M(r);
		var g = H(r, 2), _ = B(g), v = H(B(_), 2), y = (e) => {
			Y(e, _0());
		}, b = (e) => {
			Y(e, ev());
		};
		Z(v, (e) => {
			q(s).tuned_profile_loaded ? e(y) : e(b, -1);
		}), M(_);
		var x = H(_, 2), S = V(x, !0), C = V(H(x, 2));
		M(g);
		var w = H(g, 2), T = B(w), E = H(B(T), 2), D = (e) => {
			var t = tv(), n = V(t, !0);
			U((e) => X(n, e), [() => th(q(s).telemetry.last_io_mib_s)]), Y(e, t);
		};
		Z(E, (e) => {
			q(s).telemetry.last_io_mib_s > 0 && e(D);
		}), M(T);
		var O = H(T, 2), ee = B(O), te = (e) => {
			var t = _d();
			U((e) => X(t, `${e ?? ""} tok/s`), [() => q(s).telemetry.last_decode_tok_s.toFixed(1)]), Y(e, t);
		}, ne = (e) => {
			Y(e, _d("—"));
		};
		Z(ee, (e) => {
			q(s).telemetry.last_decode_tok_s > 0 ? e(te) : e(ne, -1);
		}), M(O);
		var re = H(O, 2), ie = B(re), ae = (e) => {
			var t = nv(), n = aa(t), r = H(n), i = (e) => {
				var t = _d();
				U(() => X(t, `· ${q(s).telemetry.last_resident_layers ?? ""}/${q(s).telemetry.last_total_layers ?? ""} layers pinned`)), Y(e, t);
			};
			Z(r, (e) => {
				q(s).telemetry.last_total_layers > 0 && e(i);
			}), U(() => X(n, `${q(s).telemetry.last_model_id ?? ""} `)), Y(e, t);
		}, k = (e) => {
			var t = _d();
			U(() => X(t, `${q(s).telemetry.requests_total ?? ""} request${q(s).telemetry.requests_total === 1 ? "" : "s"} served`)), Y(e, t);
		};
		Z(ie, (e) => {
			q(s).telemetry.last_model_id ? e(ae) : e(k, -1);
		}), M(re), M(w);
		var oe = H(w, 2), A = B(oe), se = V(H(B(A), 2));
		M(A);
		var ce = H(A, 2), le = V(ce), j = V(H(ce, 2));
		M(oe), M(n);
		var ue = H(n, 2), de = (e) => {
			var t = rv(), n = B(t), r = V(H(B(n), 2), !0);
			M(n), M(t), U(() => X(r, q(s).loading_status)), Y(e, t);
		};
		Z(ue, (e) => {
			q(s).loading_status && e(de);
		});
		var fe = H(ue, 2), pe = (e) => {
			var t = iv(), n = B(t), r = V(H(B(n), 2), !0);
			M(n), M(t), U(() => X(r, q(s).loading_error)), Y(e, t);
		};
		Z(fe, (e) => {
			q(s).loading_error && e(pe);
		}), U((e, t, n) => {
			sp(a, 1, e, "svelte-troauh"), X(o, t), X(S, q(s).hardware_profile.label), X(C, `${q(s).hardware_profile.backend ?? ""} · ${q(s).hardware_profile.topology ?? ""} · ${q(s).hardware_profile.storage ?? ""}`), X(se, `KV ${q(s).kv_cache_type ?? ""}`), X(le, `${q(s).models.length ?? ""} model${q(s).models.length === 1 ? "" : "s"}`), X(j, `VRAM ${n ?? ""} · idle timeout ${q(s).idle_timeout_secs ?? ""}s`);
		}, [
			() => cf(["pill", mm(q(s).state)]),
			() => pm(q(s).state),
			() => q(s).vram_budget_auto ? "auto" : eh(q(s).vram_budget_mb)
		]), Y(e, t);
	};
	Z(ht, (e) => {
		q(s) && e(_t);
	});
	var en = H(ht, 2), tn = B(en), nn = H(tn, 2), rn = H(nn, 2), an = (e) => {
		var t = ov(), n = aa(t), i = H(n, 2);
		U(() => {
			rm(n, "aria-selected", q(r) === "cache"), sp(n, 1, cf(["tab", q(r) === "cache" && "active"]), "svelte-troauh"), rm(i, "aria-selected", q(r) === "tuning"), sp(i, 1, cf(["tab", q(r) === "tuning" && "active"]), "svelte-troauh");
		}), J("click", n, () => et("cache")), J("click", i, () => et("tuning")), Y(e, t);
	};
	Z(rn, (e) => {
		q(n) === "advanced" && e(an);
	}), M(en);
	var on = H(en, 2), sn = (e) => {
		var t = cv(), n = B(t), r = B(n), i = V(r, !0), a = H(r, 2), s = (e) => {
			var t = sv(), n = V(t, !0);
			U(() => X(n, q(o).detail)), Y(e, t);
		};
		Z(a, (e) => {
			q(o).detail && e(s);
		}), M(n);
		var c = H(n, 2);
		M(t), U(() => {
			sp(t, 1, cf(["banner", q(o).tone]), "svelte-troauh"), X(i, q(o).title);
		}), J("click", c, () => R(o, null)), Y(e, t);
	};
	Z(on, (e) => {
		q(o) && e(sn);
	});
	var P = H(on, 2), cn = (e) => {
		Y(e, lv());
	}, F = (e) => {
		(function(e, t) {
			lt(t, !0), op(e, _1);
			let n = /* @__PURE__ */ L(""), r = /* @__PURE__ */ L("Say hello in one short sentence."), i = /* @__PURE__ */ L(32), a = /* @__PURE__ */ L(0), o = /* @__PURE__ */ L(!1), s = /* @__PURE__ */ gt(() => {
				let e = t.status?.models ?? [];
				return q(n) && e.some((e) => e.id === q(n)) ? q(n) : e[0]?.id ?? "";
			});
			function c(e) {
				e.preventDefault();
				let n = q(r).trim();
				if (!n || !q(s)) return;
				let c = typeof q(i) == "number" && Number.isFinite(q(i)) ? Math.min(256, Math.max(1, Math.trunc(q(i)))) : 32, l = typeof q(a) == "number" && Number.isFinite(q(a)) ? Math.min(2, Math.max(0, q(a))) : 0;
				t.onRunSmokeTest({
					model: q(s),
					prompt: n,
					max_tokens: c,
					temperature: l,
					enable_thinking: !q(o) && void 0
				});
			}
			let l = /* @__PURE__ */ gt(() => {
				if (!t.check || t.check.gpu_total_mib == null || t.check.gpu_total_mib <= 0 || t.check.gpu_free_mib == null) return null;
				let e = Math.max(0, t.check.gpu_total_mib - t.check.gpu_free_mib);
				return Math.min(100, Math.round(e / t.check.gpu_total_mib * 100));
			}), u = /* @__PURE__ */ gt(() => t.status ? function(e) {
				let t = e.replace(/\/+$/, "");
				return t.endsWith("/v1") ? `${t.slice(0, -3)}/metrics` : `${t}/metrics`;
			}(t.status.endpoint_url) : null);
			var d = g1(), f = B(d), p = (e) => {
				var l = i1(), u = aa(l);
				(function(e, t) {
					lt(t, !0), op(e, s_);
					let n = /* @__PURE__ */ gt(() => t.status !== null && t.status.models.length === 0), r = /* @__PURE__ */ gt(() => t.status !== null && !t.status.tuned_profile_loaded), i = /* @__PURE__ */ gt(() => t.check ? t.check.models.find((e) => e.verdict === "no_direct_io" || e.verdict === "slow_storage") ?? null : null), a = /* @__PURE__ */ gt(() => `[[plugin]]
name = "${t.status?.plugin_name ?? "layerstream"}"
exclusive_gpu = true  # evicts on_demand native models during LayerStream requests

[plugin.settings]
idle_timeout_secs = 0  # reap worker synchronously before EOF for exclusive_gpu

[[models]]
model = "unsloth/Qwen3-30B-A3B-GGUF"
provider = "${t.status?.plugin_name ?? "layerstream"}"
variant = "Qwen3-30B-A3B-Q4_K_M.gguf"`);
					var o = function() {
						if (A) return hd(j, null), j;
						var e = ca(), t = la(""), n = na();
						return ga(e, t), ga(e, n), hd(t, n), e;
					}(), s = aa(o), c = (e) => {
						var o = o_(), s = H(B(o), 2), c = B(s), l = (e) => {
							var n = r_(), r = B(n), i = V(H(B(r), 4), !0);
							M(r);
							var o = H(r, 2), s = B(o), c = H(s, 2);
							M(o), M(n), U(() => X(i, q(a))), J("click", s, function(...e) {
								t.onOpenAdvisor?.apply(this, e);
							}), J("click", c, () => t.onCopySnippet("Starter [[models]] stanza", q(a))), Y(e, n);
						};
						Z(c, (e) => {
							q(n) && e(l);
						});
						var u = H(c, 2), d = (e) => {
							var n = i_(), r = B(n), i = H(B(r), 2), a = V(H(B(i)), !0);
							fe(3), M(i), M(r);
							var o = H(r, 2), s = B(o), c = V(s, !0), l = H(s, 2);
							M(o), M(n), U(() => {
								X(a, t.status?.hardware_profile.label), $(s, "disabled", t.busyOp !== null), X(c, t.busyOp === "I/O benchmark" ? "Tuning…" : "Run I/O Tuning Sweep");
							}), J("click", s, function(...e) {
								t.onRunTuneSave?.apply(this, e);
							}), J("click", l, function(...e) {
								t.onOpenTuning?.apply(this, e);
							}), Y(e, n);
						};
						Z(u, (e) => {
							q(r) && e(d);
						});
						var f = H(u, 2), p = (e) => {
							var n = a_(), r = B(n), a = B(r), o = V(a, !0), s = V(H(a, 2), !0);
							M(r);
							var c = V(H(r, 2));
							M(n), U(() => {
								X(o, q(i).verdict === "slow_storage" ? `Slow storage detected for ${q(i).id}` : `O_DIRECT inactive for ${q(i).id}`), X(s, q(i).warning ?? "Buffered page-cache reads can stall NVMe layer streaming. Verify the cache sits on local NVMe and re-run the I/O sweep.");
							}), J("click", c, function(...e) {
								t.onOpenTuning?.apply(this, e);
							}), Y(e, n);
						};
						Z(f, (e) => {
							q(i) && e(p);
						}), M(s), M(o), Y(e, o);
					};
					Z(s, (e) => {
						(q(n) || q(r) || q(i)) && e(c);
					}), Y(e, o), ut();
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
				var d = H(u, 2), f = B(d), p = H(B(f), 2), m = B(p), h = V(m, !0), g = H(m, 2), _ = V(g, !0);
				M(p), M(f);
				var v = H(f, 2), y = (e) => {
					Y(e, c_());
				}, b = (e) => {
					var n = m_(), r = B(n), i = H(B(r));
					tp(i, 21, () => t.status.models, (e) => e.id, (e, n) => {
						var r = p_(), i = B(r), a = B(i), o = V(a, !0), s = H(a, 2), c = (e) => {
							var t = l_(), r = V(t, !0);
							U(() => X(r, q(n).path)), Y(e, t);
						};
						Z(s, (e) => {
							t.viewMode === "advanced" && e(c);
						}), M(i);
						var l = H(i), u = V(B(l), !0);
						M(l);
						var d = H(l), f = V(d, !0), p = H(d), m = V(p, !0), h = H(p), g = V(h, !0), _ = H(h), v = B(_), y = (e) => {
							Y(e, u_());
						}, b = (e) => {
							Y(e, d_());
						}, x = (e) => {
							Y(e, f_());
						};
						Z(v, (e) => {
							q(n).has_draft ? e(y) : q(n).has_mtp ? e(b, 1) : e(x, -1);
						}), M(_), M(r), U((e) => {
							X(o, q(n).id), X(u, q(n).architecture), X(f, q(n).n_layers), X(m, q(n).context_length ?? "—"), X(g, e);
						}, [() => _m(q(n).file_gib)]), Y(e, r);
					}), M(i), M(r), M(n), Y(e, n);
				};
				Z(v, (e) => {
					t.status.models.length === 0 ? e(y) : e(b, -1);
				}), M(d);
				var x = H(d, 2), S = (e) => {
					var l = r1(), u = B(l), d = H(B(u), 2), f = (e) => {
						var n = h_(), r = V(n);
						U((e) => X(r, `${e ?? ""} tok/s`), [() => t.smokeTest.decode_tok_s.toFixed(1)]), Y(e, n);
					};
					Z(d, (e) => {
						t.smokeTest && e(f);
					}), M(u);
					var p = H(u, 2), m = B(p), h = B(m), g = H(B(h), 2);
					tp(g, 21, () => t.status.models, (e) => e.id, (e, t) => {
						var n = g_(), r = V(n, !0), i = {};
						U(() => {
							X(r, q(t).id), i !== (i = q(t).id) && (n.value = (n.__value = i) ?? "");
						}), Y(e, n);
					}), M(g);
					var _;
					fp(g), M(h);
					var v = H(h, 2), y = H(B(v), 2);
					Q(y), M(v);
					var b = H(v, 2), x = H(B(b), 2);
					Q(x), M(b);
					var S = H(b, 2), C = B(S);
					Q(C), fe(2), M(S), M(m);
					var w = H(m, 2), T = B(w);
					Q(T);
					var E = H(T, 2), D = V(E, !0);
					M(w), M(p);
					var O = H(p, 2), ee = (e) => {
						var n = e1(), r = B(n), i = B(r), a = V(i, !0), o = H(i, 2), s = V(o), c = H(o, 2), l = V(c), u = H(c, 2), d = (e) => {
							var n = __(), r = V(n, !0);
							U((e) => X(r, e), [() => th(t.smokeTest.io_mib_s)]), Y(e, n);
						};
						Z(u, (e) => {
							t.smokeTest.io_mib_s > 0 && e(d);
						});
						var f = H(u, 2), p = (e) => {
							var n = __(), r = V(n);
							U(() => X(r, `${t.smokeTest.resident_layers ?? ""}/${t.smokeTest.total_layers ?? ""} layers pinned`)), Y(e, n);
						};
						Z(f, (e) => {
							t.smokeTest.total_layers > 0 && e(p);
						});
						var m = H(f, 2), h = (e) => {
							var n = __(), r = V(n);
							U(() => X(r, `finish: ${t.smokeTest.finish_reason ?? ""}`)), Y(e, n);
						};
						Z(m, (e) => {
							t.smokeTest.finish_reason && e(h);
						}), M(r);
						var g = V(H(r, 2), !0);
						M(n), U((e) => {
							X(a, t.smokeTest.model), X(s, `${t.smokeTest.prompt_tokens ?? ""} in / ${t.smokeTest.completion_tokens ?? ""} out tok`), X(l, `${e ?? ""}s`), X(g, t.smokeTest.reply || "(empty response)");
						}, [() => t.smokeTest.elapsed_secs.toFixed(2)]), Y(e, n);
					};
					Z(O, (e) => {
						t.smokeTest && e(ee);
					});
					var te = H(O, 2), ne = (e) => {
						var n = n1(), r = B(n), i = B(r), a = V(i), o = H(i, 2);
						M(r);
						var s = H(r, 2), c = B(s), l = H(B(c));
						tp(l, 21, () => t.smokeHistory, (e) => e.id, (e, t) => {
							var n = t1(), r = B(n), i = V(B(r), !0);
							M(r);
							var a = H(r), o = V(a, !0), s = H(a), c = V(s), l = H(s), u = V(B(l));
							M(l);
							var d = H(l), f = V(d, !0), p = H(d), m = V(p, !0), h = V(H(p));
							M(n), U((e, n, r) => {
								X(i, q(t).result.model), X(o, q(t).prompt), X(c, `${q(t).result.prompt_tokens ?? ""}/${q(t).result.completion_tokens ?? ""}`), X(u, `${e ?? ""} tok/s`), X(f, n), X(m, q(t).result.total_layers > 0 ? `${q(t).result.resident_layers}/${q(t).result.total_layers}` : "—"), X(h, `${r ?? ""}s`);
							}, [
								() => q(t).result.decode_tok_s.toFixed(1),
								() => th(q(t).result.io_mib_s),
								() => q(t).result.elapsed_secs.toFixed(2)
							]), Y(e, n);
						}), M(l), M(c), M(s), M(n), U(() => X(a, `Session Smoke-Test History (${t.smokeHistory.length ?? ""})`)), J("click", o, function(...e) {
							t.onClearSmokeHistory?.apply(this, e);
						}), Y(e, n);
					};
					Z(te, (e) => {
						t.smokeHistory.length > 0 && e(ne);
					}), M(l), U((e) => {
						_ !== (_ = q(s)) && (g.value = (g.__value = _) ?? "", dp(g, _)), $(E, "disabled", e), X(D, t.busyOp === "Smoke test" ? "Generating…" : "Run Smoke Test");
					}, [() => t.busyOp !== null || !q(r).trim() || !q(s)]), ld("submit", p, c), J("change", g, (e) => R(n, z(e.currentTarget.value))), om(y, () => q(i), (e) => R(i, e)), om(x, () => q(a), (e) => R(a, e)), sm(C, () => q(o), (e) => R(o, e)), om(T, () => q(r), (e) => R(r, e)), Y(e, l);
				};
				Z(x, (e) => {
					t.status.models.length > 0 && e(S);
				}), U(() => {
					$(m, "disabled", t.busyOp !== null), X(h, t.busyOp === "Preflight check" ? "Probing…" : "Run Preflight Check"), sp(g, 1, cf(["btn", t.status.loaded && "primary"]), "svelte-1hv0l4q"), $(g, "disabled", t.busyOp !== null || !t.status.loaded), X(_, t.busyOp === "Unload worker" ? "Unloading…" : "Unload to 0 MB VRAM");
				}), J("click", m, function(...e) {
					t.onRunCheck?.apply(this, e);
				}), J("click", g, function(...e) {
					t.onUnload?.apply(this, e);
				}), Y(e, l);
			};
			Z(f, (e) => {
				t.status && e(p);
			});
			var m = H(f, 2), h = (e) => {
				var n = d1(), r = B(n), i = V(H(B(r), 2));
				M(r);
				var a = H(r, 2), o = (e) => {
					var n = a1(), r = B(n), i = H(B(r), 2), a = B(i), o = H(a), s = (e) => {
						var t = _d();
						U(() => X(t, `(${q(l) ?? ""}% used)`)), Y(e, t);
					};
					Z(o, (e) => {
						q(l) !== null && e(s);
					}), M(i), M(r);
					var c = H(r, 2);
					rm(c, "aria-valuemin", 0), rm(c, "aria-valuemax", 100);
					var u = B(c);
					let d;
					M(c), M(n), U((e, t) => {
						X(a, `${e ?? ""} free of ${t ?? ""} `), rm(c, "aria-valuenow", q(l) ?? 0), d = lp(u, "", d, { "--fill-pct": `${q(l) ?? 0}%` });
					}, [() => eh(t.check.gpu_free_mib), () => eh(t.check.gpu_total_mib)]), Y(e, n);
				}, s = (e) => {
					Y(e, o1());
				}, c = (e) => {
					Y(e, s1());
				};
				Z(a, (e) => {
					t.check.use_gpu && t.check.gpu_total_mib != null && t.check.gpu_free_mib != null ? e(o) : t.check.use_gpu ? e(c, -1) : e(s, 1);
				});
				var u = H(a, 2), d = (e) => {
					var n = u1(), r = B(n), i = H(B(r));
					tp(i, 21, () => t.check.models, (e) => e.id, (e, t) => {
						var n = l1(), r = B(n), i = B(r), a = V(i, !0), o = H(i, 2), s = (e) => {
							var n = c1(), r = V(n, !0);
							U(() => X(r, q(t).warning)), Y(e, n);
						};
						Z(o, (e) => {
							q(t).warning && e(s);
						}), M(r);
						var c = H(r), l = V(c, !0), u = H(c), d = V(u, !0), f = H(u), p = B(f), m = V(p, !0);
						M(f);
						var h = H(f), g = V(h, !0), _ = H(h), v = B(_), y = V(v, !0);
						M(_), M(n), U((e, n, r, i, o) => {
							X(a, q(t).id), X(l, e), X(d, n), sp(p, 1, cf(["pill", q(t).direct_io ? "good" : "warn"]), "svelte-1hv0l4q"), X(m, q(t).direct_io ? "Active" : "Buffered"), X(g, r), sp(v, 1, i, "svelte-1hv0l4q"), X(y, o);
						}, [
							() => _m(q(t).size_gib),
							() => th(q(t).storage_mib_s),
							() => q(t).fits_in_vram ? "Full VRAM" : q(t).est_base_tps > 0 ? `${q(t).est_base_tps.toFixed(2)} tok/s` : "—",
							() => cf(["pill", gm(q(t).verdict)]),
							() => hm(q(t).verdict)
						]), Y(e, n);
					}), M(i), M(r), M(n), Y(e, n);
				};
				Z(u, (e) => {
					t.check.models.length > 0 && e(d);
				}), M(n), U((e) => X(i, `Cache I/O: ${e ?? ""}`), [() => th(t.check.cache_storage_mib_s)]), Y(e, n);
			};
			Z(m, (e) => {
				t.check && e(h);
			});
			var g = H(m, 2), _ = (e) => {
				var n = h1(), r = H(B(n), 2), i = B(r), a = H(B(i), 2), o = B(a), s = V(o, !0), c = H(o, 2);
				M(a), M(i);
				var l = H(i, 2), d = H(B(l), 2), f = B(d), p = V(f, !0), m = H(f, 2), h = (e) => {
					var n = f1();
					J("click", n, () => t.onCopySnippet("Prometheus /metrics URL", q(u))), Y(e, n);
				};
				Z(m, (e) => {
					q(u) && e(h);
				}), M(d), M(l);
				var g = H(l, 2), _ = H(B(g), 2), v = V(B(_), !0);
				M(_), M(g);
				var y = H(g, 2), b = V(H(B(y), 2));
				M(y);
				var x = H(y, 2), S = V(H(B(x), 2));
				M(x);
				var C = H(x, 2), w = V(H(B(C), 2), !0);
				M(C), M(r);
				var T = H(r, 2), E = B(T), D = H(B(E), 2), O = B(D), ee = V(O, !0), te = H(O, 2), ne = (e) => {
					var n = p1();
					J("click", n, () => t.onCopySnippet("Prometheus metrics text", t.metrics.text)), Y(e, n);
				};
				Z(te, (e) => {
					t.metrics && e(ne);
				}), M(D), M(E);
				var re = H(E, 2), ie = (e) => {
					var n = m1(), r = V(n, !0);
					U(() => X(r, t.metrics.text)), Y(e, n);
				};
				Z(re, (e) => {
					t.metrics && e(ie);
				}), M(T), M(n), U((e) => {
					X(s, t.status.endpoint_url), X(p, q(u)), X(v, t.status.cache_dir), X(b, `O_DIRECT ${t.status.prefer_direct_io ? "preferred" : "off"} · threads ${t.status.io_threads ?? t.status.hardware_profile.recommended_io_threads ?? ""}`), X(S, `model_assets=${t.status.negotiated_capabilities.model_assets ? "yes" : "no"} ·
            plugin_status=${t.status.negotiated_capabilities.plugin_status ? "yes" : "no"}`), X(w, e), $(O, "disabled", t.busyOp !== null), X(ee, t.busyOp === "Load metrics" ? "Loading…" : t.metrics ? "Refresh Metrics" : "Load Live Metrics");
				}, [() => nh(t.status.telemetry.last_updated_unix_secs)]), J("click", c, () => t.onCopySnippet("OpenAI endpoint URL", t.status.endpoint_url)), J("click", O, function(...e) {
					t.onRefreshMetrics?.apply(this, e);
				}), Y(e, n);
			};
			Z(g, (e) => {
				t.status && t.viewMode === "advanced" && e(_);
			}), M(d), Y(e, d), ut();
		})(e, {
			get status() {
				return q(s);
			},
			get check() {
				return q(c);
			},
			get smokeTest() {
				return q(l);
			},
			get smokeHistory() {
				return q(u);
			},
			get metrics() {
				return q(d);
			},
			get viewMode() {
				return q(n);
			},
			get busyOp() {
				return q(a);
			},
			onUnload: ee,
			onRunCheck: te,
			onRunSmokeTest: le,
			onClearSmokeHistory: ue,
			onRefreshMetrics: ce,
			onOpenAdvisor: de,
			onRunTuneSave: me,
			onOpenTuning: pe,
			onCopySnippet: he
		});
	}, ln = (e) => {
		(function(e, t) {
			lt(t, !0), op(e, og);
			let n = /* @__PURE__ */ L(""), r = /* @__PURE__ */ L(""), i = /* @__PURE__ */ L(null), a = /* @__PURE__ */ L(null), o = /* @__PURE__ */ L(!1), s = /* @__PURE__ */ L(""), c = [
				"Qwen/Qwen2.5-14B-Instruct-GGUF",
				"unsloth/Qwen3-30B-A3B-GGUF",
				"bartowski/Llama-3.3-70B-Instruct-GGUF"
			];
			var l = ag(), u = B(l), d = H(B(u), 4);
			(function(e, t) {
				lt(t, !0), op(e, fh);
				let n = /* @__PURE__ */ L(!1), r = /* @__PURE__ */ L("Qwen3 GGUF");
				function i(e) {
					return e >= 1e6 ? `${(e / 1e6).toFixed(1)}M` : e >= 1e3 ? `${(e / 1e3).toFixed(1)}k` : String(e);
				}
				function a() {
					if (t.busyOp !== null) return;
					let e = q(r).trim();
					e && t.onSearch(e);
				}
				var o = dh(), s = B(o), c = V(s, !0), l = H(s, 2), u = (e) => {
					var o = uh(), s = B(o), c = B(s);
					Q(c);
					var l = H(c, 2), u = V(l, !0);
					M(s);
					var d = H(s, 2), f = (e) => {
						var r = lh();
						tp(r, 21, () => t.results, (e) => e.id, (e, r) => {
							var a = ch(), o = B(a), s = B(o), c = V(s, !0), l = H(s, 2), u = V(l), d = H(l, 2), f = (e) => {
								Y(e, sh());
							};
							Z(d, (e) => {
								q(r).gated && e(f);
							}), M(o);
							var p = H(o, 2);
							M(a), U((e, n) => {
								X(c, q(r).id), X(u, `${e ?? ""} dl · ${n ?? ""} likes`), $(p, "disabled", t.busyOp !== null);
							}, [() => i(q(r).downloads), () => i(q(r).likes)]), J("click", p, () => {
								t.onPickRepo(q(r).id), R(n, !1);
							}), Y(e, a);
						}), M(r), Y(e, r);
					};
					Z(d, (e) => {
						t.results.length > 0 && e(f);
					}), M(o), U((e) => {
						$(l, "disabled", e), X(u, t.busyOp === "Search Hugging Face" ? "Searching…" : "Search Hub");
					}, [() => t.busyOp !== null || q(r).trim().length === 0]), J("keydown", c, (e) => {
						e.key === "Enter" && (e.preventDefault(), a());
					}), om(c, () => q(r), (e) => R(r, e)), J("click", l, a), Y(e, o);
				};
				Z(l, (e) => {
					q(n) && e(u);
				}), M(o), U(() => {
					rm(s, "aria-expanded", q(n)), X(c, q(n) ? "Hide Hugging Face Search" : "Browse Hugging Face GGUF Repos…");
				}), J("click", s, () => R(n, !q(n))), Y(e, o), ut();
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
					R(n, z(e)), R(r, "");
					let s = typeof q(i) == "number" && Number.isFinite(q(i)) ? q(i) : void 0, c = typeof q(a) == "number" && Number.isFinite(q(a)) ? q(a) : void 0;
					t.onRecommend({
						repo: e,
						free_ram_gb: s,
						nvme_mib_s: c,
						no_draft: q(o)
					});
				}
			});
			var f = H(d, 2), p = B(f), m = B(p), h = H(B(m), 2);
			Q(h), M(m);
			var g = H(m, 2), _ = H(B(g), 2);
			Q(_), M(g), M(p);
			var v = H(p, 2);
			tp(H(B(v), 2), 16, () => c, (e) => e, (e, t) => {
				var i = ph(), a = V(i, !0);
				U(() => X(a, t)), J("click", i, () => function(e) {
					R(n, z(e)), R(r, "");
				}(t)), Y(e, i);
			}), M(v);
			var y = H(v, 2), b = B(y), x = H(B(b), 2);
			Q(x), M(b);
			var S = H(b, 2), C = H(B(S), 2);
			Q(C), M(S), M(y);
			var w = H(y, 2), T = B(w), E = B(T);
			Q(E), fe(2), M(T);
			var D = H(T, 2), O = V(D, !0);
			M(w), M(f);
			var ee = H(f, 2), te = (e) => {
				var n = _h(), r = aa(n), i = B(r), a = V(B(i));
				M(i);
				var o = H(i, 2), c = V(o), l = H(o, 2), u = V(l), d = V(H(l, 2));
				M(r);
				var f = H(r, 2), p = (e) => {
					var n = mh(), r = V(H(B(n), 2), !0);
					M(n), U(() => X(r, t.recommendation.header_peek)), Y(e, n);
				};
				Z(f, (e) => {
					t.recommendation.header_peek && e(p);
				});
				var m = H(f, 2), h = B(m), g = H(B(h));
				tp(g, 21, () => t.recommendation.candidates, (e) => e.hf_uri, (e, n) => {
					var r = gh(), i = B(r), a = B(i), o = B(a), c = V(o, !0), l = H(o, 2), u = (e) => {
						Y(e, hh());
					};
					Z(l, (e) => {
						q(n).recommended && e(u);
					}), M(a);
					var d = H(a, 2), f = B(d), p = H(f), m = (e) => {
						var t = _d();
						U(() => X(t, `(${q(n).candidate.shard_count ?? ""} shards)`)), Y(e, t);
					};
					Z(p, (e) => {
						q(n).candidate.shard_count > 1 && e(m);
					}), M(d), M(i);
					var h = H(i), g = V(h, !0), _ = H(h), v = B(_), y = B(v);
					let b;
					M(v);
					var x = V(H(v, 2));
					M(_);
					var S = H(_), C = B(S), w = V(C), T = V(H(C, 2));
					M(S);
					var E = H(S), D = B(E), O = V(D, !0);
					M(E);
					var ee = H(E), te = B(ee), ne = B(te), re = V(ne, !0), ie = H(ne, 2), ae = H(ie, 2);
					M(te), M(ee), M(r), U((e, i, a, o, s, l) => {
						sp(r, 1, cf({ recommended: q(n).recommended }), "svelte-mhd6gp"), X(c, q(n).candidate.quant), X(f, `${q(n).candidate.primary_file ?? ""} `), X(g, e), b = lp(y, "", b, { "--pct": i }), X(x, `${q(n).pinned_pct ?? ""}% VRAM · ${100 - q(n).pinned_pct}% NVMe`), X(w, `${a ?? ""}–${o ?? ""} tok/s`), X(T, `load ~${s ?? ""}s`), sp(D, 1, l, "svelte-mhd6gp"), X(O, q(n).verdict), $(ne, "disabled", t.busyOp !== null), X(re, t.pullingUri === q(n).hf_uri ? "Pulling…" : "Pull"), $(ae, "disabled", t.busyOp !== null);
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
						}(q(n).candidate.total_bytes),
						() => `${Math.min(100, Math.max(0, q(n).pinned_pct))}%`,
						() => q(n).est_tps_low.toFixed(1),
						() => q(n).est_tps_high.toFixed(1),
						() => q(n).est_load_s.toFixed(1),
						() => cf(["pill", function(e) {
							let t = e.trim().toUpperCase();
							return t === "RESIDENT" || t === "GOOD" || t.includes("VRAM") || t.includes("FIT") || t.includes("HYBRID") ? "good" : t === "VERY_SLOW" || t === "TOO_SLOW_DISK" || t.includes("TOO SLOW") || t.includes("TOO_SLOW") || t.includes("OOM") ? "bad" : t === "SLOW" || t.includes("HEAVY") || t.includes("STREAM") || t.includes("WARN") ? "warn" : "neutral";
						}(q(n).verdict)])
					]), J("click", ne, () => t.onPull(q(n).hf_uri, q(n).candidate.quant)), J("click", ie, () => t.onCopySnippet("Mesh [[models]] snippet", function(e, t, n) {
						let r = [
							"[[models]]",
							`model = "${e}"`,
							"provider = \"layerstream\"",
							`variant = "${n.candidate.primary_file}"`
						], i = t.trim();
						return i && i !== "main" && (r.push("[models.source]"), r.push(`revision = "${i}"`)), r.join("\n");
					}(t.recommendation.repo_id, t.recommendation.revision, q(n)))), J("click", ae, () => function(e) {
						R(s, z(e.hf_uri)), t.onInspect(e.hf_uri);
					}(q(n))), Y(e, r);
				}), M(g), M(h), M(m), U((e, n) => {
					X(a, `${t.recommendation.repo_id ?? ""}@${t.recommendation.revision ?? ""}`), X(c, `VRAM: ${e ?? ""} GiB${t.recommendation.vram_fallback ? " (default — override above)" : ""}`), X(u, `Storage: ${n ?? ""}`), X(d, `Draft: ${t.recommendation.draft_enabled ? "enabled" : "off"}`);
				}, [() => t.recommendation.free_vram_gib.toFixed(1), () => th(t.recommendation.storage_mib_s)]), Y(e, n);
			};
			Z(ee, (e) => {
				t.recommendation && e(te);
			}), M(u);
			var ne = H(u, 2), re = H(B(ne), 4), ie = B(re);
			Q(ie);
			var ae = H(ie, 2), k = V(ae, !0);
			M(re);
			var oe = H(re, 2), A = (e) => {
				var n = ig(), r = B(n), i = B(r), a = V(i), o = H(i, 2), s = V(o), c = H(o, 2), l = (e) => {
					var n = eg(), r = B(n), i = H(r), a = (e) => {
						var n = _d();
						U(() => X(n, `(top-${t.inspection.expert_used_count ?? ""})`)), Y(e, n);
					};
					Z(i, (e) => {
						t.inspection.expert_used_count && e(a);
					}), M(n), U(() => X(r, `MoE ${t.inspection.expert_count ?? "?"}x `)), Y(e, n);
				};
				Z(c, (e) => {
					t.inspection.is_moe && e(l);
				});
				var u = H(c, 2), d = (e) => {
					var n = tg(), r = V(n);
					U(() => X(r, `MTP ${t.inspection.mtp_layers ?? ""} heads (self-speculation)`)), Y(e, n);
				};
				Z(u, (e) => {
					t.inspection.has_mtp && e(d);
				});
				var f = H(u, 2), p = (e) => {
					Y(e, ng());
				};
				Z(f, (e) => {
					t.inspection.is_hybrid_ssm && e(p);
				}), M(r);
				var m = H(r, 2), h = (e) => {
					var n = rg(), r = V(B(n), !0);
					M(n), U(() => X(r, t.inspection.summary_line)), Y(e, n);
				};
				Z(m, (e) => {
					t.inspection.summary_line && e(h);
				});
				var g = H(m, 2), _ = B(g), v = V(H(B(_), 2), !0);
				M(_);
				var y = H(_, 2), b = V(H(B(y), 2), !0);
				M(y);
				var x = H(y, 2), S = V(H(B(x), 2), !0);
				M(x);
				var C = H(x, 2), w = V(H(B(C), 2), !0);
				M(C);
				var T = H(C, 2), E = V(H(B(T), 2));
				M(T);
				var D = H(T, 2), O = V(H(B(D), 2), !0);
				M(D), M(g), M(n), U(() => {
					X(a, `arch: ${t.inspection.architecture ?? ""}`), X(s, `GGUF v${t.inspection.gguf_version ?? ""}`), X(v, t.inspection.name ?? "—"), X(b, t.inspection.block_count ?? "—"), X(S, t.inspection.context_length ?? "—"), X(w, t.inspection.embedding_length ?? "—"), X(E, `${t.inspection.tensor_count ?? ""} / ${t.inspection.kv_count ?? ""}`), X(O, t.inspection.has_mtp ? "Built-in MTP ready" : "Recommended for faster streaming");
				}), Y(e, n);
			};
			Z(oe, (e) => {
				t.inspection && e(A);
			}), M(ne), M(l), U((e, n) => {
				$(D, "disabled", e), X(O, t.busyOp === "Quant advisor" ? "Analyzing repo…" : "Recommend Quants"), $(ae, "disabled", n), X(k, t.busyOp === "Inspect GGUF" ? "Inspecting…" : "Inspect Header");
			}, [() => t.busyOp !== null || !q(n).trim(), () => t.busyOp !== null || !q(s).trim()]), ld("submit", f, function(e) {
				e.preventDefault();
				let s = q(n).trim();
				if (!s) return;
				let c = typeof q(i) == "number" && Number.isFinite(q(i)) ? q(i) : void 0, l = typeof q(a) == "number" && Number.isFinite(q(a)) ? q(a) : void 0;
				t.onRecommend({
					repo: s,
					revision: q(r).trim() || void 0,
					free_ram_gb: c,
					nvme_mib_s: l,
					no_draft: q(o)
				});
			}), om(h, () => q(n), (e) => R(n, e)), om(_, () => q(r), (e) => R(r, e)), om(x, () => q(i), (e) => R(i, e)), om(C, () => q(a), (e) => R(a, e)), sm(E, () => q(o), (e) => R(o, e)), ld("submit", re, function(e) {
				e.preventDefault();
				let n = q(s).trim();
				n && t.onInspect(n);
			}), om(ie, () => q(s), (e) => R(s, e)), Y(e, l), ut();
		})(e, {
			get recommendation() {
				return q(f);
			},
			get inspection() {
				return q(p);
			},
			get hfSearchResults() {
				return q(m);
			},
			get pullingUri() {
				return q(h);
			},
			get busyOp() {
				return q(a);
			},
			onSearchHf: ae,
			onRecommend: ne,
			onInspect: re,
			onPull: k,
			onCopySnippet: he
		});
	}, un = (e) => {
		(function(e, t) {
			lt(t, !0), op(e, n_);
			let n = /* @__PURE__ */ L(null), r = /* @__PURE__ */ gt(() => t.cache ? t.cache.entries.filter((e) => !e.active).reduce((e, t) => e + t.size_gib, 0) : 0);
			function i(e) {
				R(n, z(e));
			}
			var a = t_(), o = B(a), s = B(o), c = H(B(s), 2), l = V(H(B(c)), !0);
			fe(), M(c), M(s);
			var u = H(s, 2), d = B(u), f = (e) => {
				var n = cg(), i = aa(n), a = V(i), o = H(i, 2), s = (e) => {
					var t = sg(), n = V(t);
					U((e) => X(n, `${e ?? ""} reclaimable`), [() => _m(q(r))]), Y(e, t);
				};
				Z(o, (e) => {
					q(r) > .01 && e(s);
				}), U((e) => X(a, `${t.cache.entry_count ?? ""} file${t.cache.entry_count === 1 ? "" : "s"} · ${e ?? ""}`), [() => _m(t.cache.total_gib)]), Y(e, n);
			};
			Z(d, (e) => {
				t.cache && e(f);
			});
			var p = H(d, 2);
			M(u), M(o);
			var m = H(o, 2), h = (e) => {
				Y(e, lg());
			}, g = (e) => {
				Y(e, ug());
			}, _ = (e) => {
				var r = e_(), a = B(r), o = H(B(a));
				tp(o, 21, () => t.cache.entries, (e) => e.relative_path, (e, r) => {
					var a = _g(), o = B(a), s = B(o), c = V(s, !0), l = V(H(s, 2), !0);
					M(o);
					var u = H(o), d = V(u, !0), f = H(u), p = V(f, !0), m = H(f), h = B(m), g = (e) => {
						Y(e, dg());
					}, _ = (e) => {
						Y(e, fg());
					};
					Z(h, (e) => {
						q(r).active ? e(g) : e(_, -1);
					}), M(m);
					var v = H(m), y = B(v), b = (e) => {
						var i = pg(), a = B(i), o = H(a, 2);
						M(i), U(() => {
							$(a, "disabled", t.busyOp !== null), $(o, "disabled", t.busyOp !== null);
						}), J("click", a, () => function(e) {
							R(n, null), t.onDeleteCache(e);
						}(q(r).relative_path)), J("click", o, () => R(n, null)), Y(e, i);
					}, x = (e) => {
						var n = gg(), a = B(n), o = (e) => {
							var n = mg(), i = V(n, !0);
							U(() => {
								$(n, "disabled", t.busyOp !== null), X(i, t.activatingPath === q(r).relative_path ? "Activating…" : "Activate");
							}), J("click", n, () => t.onActivateCache(q(r).relative_path)), Y(e, n);
						};
						Z(a, (e) => {
							q(r).active || e(o);
						});
						var s = H(a, 2), c = H(s, 2), l = H(c, 2), u = H(l, 2), d = (e) => {
							var n = hg();
							U(() => $(n, "disabled", t.busyOp !== null)), J("click", n, () => i(q(r).relative_path)), Y(e, n);
						};
						Z(u, (e) => {
							q(r).active || e(d);
						}), M(n), U(() => $(s, "disabled", t.busyOp !== null)), J("click", s, () => t.onInspectCache(rh(t.cache.cache_dir, q(r).relative_path))), J("click", c, () => t.onCopySnippet("GGUF path", rh(t.cache.cache_dir, q(r).relative_path))), J("click", l, () => t.onCopySnippet("Plugin config snippet", ih(t.cache.cache_dir, q(r).relative_path))), Y(e, n);
					};
					Z(y, (e) => {
						q(n) === q(r).relative_path ? e(b) : e(x, -1);
					}), M(v), M(a), U((e, t) => {
						X(c, q(r).filename), X(l, q(r).relative_path), X(d, e), X(p, t);
					}, [() => _m(q(r).size_gib), () => nh(q(r).modified_unix_secs)]), Y(e, a);
				}), M(o), M(a), M(r), Y(e, r);
			};
			Z(m, (e) => {
				t.cache ? t.cache.entries.length === 0 ? e(g, 1) : e(_, -1) : e(h);
			}), M(a), U(() => {
				X(l, t.cache?.cache_dir ?? "…"), $(p, "disabled", t.busyOp !== null);
			}), J("click", p, function(...e) {
				t.onRefreshCache?.apply(this, e);
			}), Y(e, a), ut();
		})(e, {
			get cache() {
				return q(_);
			},
			get busyOp() {
				return q(a);
			},
			get activatingPath() {
				return q(g);
			},
			onRefreshCache: () => void E(),
			onActivateCache: oe,
			onInspectCache: se,
			onDeleteCache: ge,
			onCopySnippet: he
		});
	}, dn = (e) => {
		(function(e, t) {
			lt(t, !0), op(e, m0);
			let n = /* @__PURE__ */ L("auto"), r = /* @__PURE__ */ L(""), i = /* @__PURE__ */ L(!1), a = /* @__PURE__ */ gt(() => t.tune?.profile?.candidates.some((e) => e.cache_influenced) ?? !1), o = /* @__PURE__ */ gt(() => !!(t.tune && t.tune.mode === "run" && !t.tune.saved_path && t.tune.profile));
			function s(e) {
				let n = t.tune?.profile;
				return n != null && e.prefer_direct_io === n.best_prefer_direct_io && e.io_threads === n.best_io_threads;
			}
			var c = p0(), l = B(c), u = B(l), d = H(B(u), 2), f = (e) => {
				var n = e0(), r = V(n);
				U(() => X(r, `Fingerprint: ${t.tune.hardware_fingerprint ?? ""}`)), Y(e, n);
			};
			Z(d, (e) => {
				t.tune && e(f);
			}), M(u);
			var p = H(u, 2), m = B(p), h = B(m), g = H(B(h), 2), _ = B(g);
			_.value = _.__value = "auto";
			var v = H(_);
			v.value = v.__value = "edge";
			var y = H(v);
			y.value = y.__value = "balanced";
			var b = H(y);
			b.value = b.__value = "performance", M(g), fp(g), M(h);
			var x = H(h, 2), S = H(B(x), 2);
			Q(S), M(x), M(m);
			var C = H(m, 2), w = B(C), T = B(w);
			Q(T), fe(2), M(w);
			var E = H(w, 2), D = V(E, !0);
			M(C), M(p), M(l);
			var O = H(l, 2), ee = (e) => {
				var n = f0(), r = B(n), i = B(r), c = B(i), l = V(c, !0), u = H(c, 2), d = B(u), f = (e) => {
					var n = t0(), r = V(H(aa(n)), !0);
					fe(), U(() => X(r, t.tune.tuning_dir)), Y(e, n);
				}, p = (e) => {
					var n = r0(), r = H(aa(n)), i = V(r, !0), a = H(r, 2), o = (e) => {
						var n = n0(), r = V(H(aa(n)), !0);
						U(() => X(r, t.tune.saved_path)), Y(e, n);
					};
					Z(a, (e) => {
						t.tune.saved_path && e(o);
					}), U(() => X(i, t.tune.tuning_dir)), Y(e, n);
				};
				Z(d, (e) => {
					q(o) ? e(f) : e(p, -1);
				}), M(u), M(i);
				var m = H(i, 2), h = V(m, !0);
				M(r);
				var g = H(r, 2), _ = (e) => {
					Y(e, i0());
				};
				Z(g, (e) => {
					q(a) && e(_);
				});
				var v = H(g, 2), y = (e) => {
					var n = u0(), r = aa(n), i = B(r), a = H(B(i), 2), o = V(B(a), !0);
					M(a), M(i);
					var c = H(i, 2), l = V(H(B(c), 2), !0);
					M(c);
					var u = H(c, 2), d = V(H(B(u), 2), !0);
					M(u);
					var f = H(u, 2), p = V(H(B(f), 2), !0);
					M(f), M(r);
					var m = H(r, 2), h = (e) => {
						var n = l0(), r = B(n), i = H(B(r));
						tp(i, 21, () => t.tune.profile.candidates, (e) => `${e.prefer_direct_io}-${e.io_threads}`, (e, t) => {
							var n = c0(), r = B(n), i = B(r), a = H(i), o = (e) => {
								Y(e, a0());
							}, c = /* @__PURE__ */ gt(() => s(q(t)));
							Z(a, (e) => {
								q(c) && e(o);
							}), M(r);
							var l = H(r), u = B(l), d = V(u, !0);
							M(l);
							var f = H(l), p = V(f, !0), m = H(f), h = V(B(m), !0);
							M(m);
							var g = H(m), _ = V(g), v = H(g), y = B(v), b = (e) => {
								Y(e, o0());
							}, x = (e) => {
								Y(e, s0());
							};
							Z(y, (e) => {
								q(t).cache_influenced ? e(b) : e(x, -1);
							}), M(v), M(n), U((e, r) => {
								sp(n, 1, e, "svelte-xq9wng"), X(i, `${q(t).prefer_direct_io ? "O_DIRECT" : "Buffered"} `), sp(u, 1, cf(["pill", q(t).direct_io_active ? "good" : "neutral"]), "svelte-xq9wng"), X(d, q(t).direct_io_active ? "Yes" : "No"), X(p, q(t).io_threads), X(h, r), X(_, `${q(t).elapsed_ms ?? ""} ms`);
							}, [() => cf({ winner: s(q(t)) }), () => th(q(t).measured_mib_per_s)]), Y(e, n);
						}), M(i), M(r), M(n), Y(e, n);
					};
					Z(m, (e) => {
						t.tune.profile.candidates.length > 0 && e(h);
					}), U((e) => {
						X(o, e), X(l, t.tune.profile.best_prefer_direct_io ? "O_DIRECT" : "Buffered pread"), X(d, t.tune.profile.best_io_threads), X(p, t.tune.profile.best_n_batch);
					}, [() => th(t.tune.profile.measured_mib_per_s)]), Y(e, n);
				}, b = (e) => {
					var n = d0(), r = V(H(B(n)), !0);
					fe(), M(n), U(() => X(r, t.tune.hardware_profile.label)), Y(e, n);
				};
				Z(v, (e) => {
					t.tune.profile ? e(y) : e(b, -1);
				}), M(n), U(() => {
					X(l, q(o) ? "Unsaved Benchmark Result (Dry Run)" : "Saved Hardware Tuning Profile"), sp(m, 1, cf(["pill", q(o) ? "warn" : t.tune.profile ? "good" : "neutral"]), "svelte-xq9wng"), X(h, q(o) ? "Dry Run" : t.tune.profile ? "Tuned" : "Using Heuristics");
				}), Y(e, n);
			};
			Z(O, (e) => {
				t.tune && e(ee);
			}), M(c), U(() => {
				$(E, "disabled", t.busyOp !== null), X(D, t.busyOp === "I/O benchmark" ? "Running Sweep…" : "Run I/O Benchmark");
			}), ld("submit", p, function(e) {
				e.preventDefault(), t.onRunTune({
					mode: "run",
					profile: q(n),
					model: q(r).trim() || void 0,
					no_save: q(i)
				});
			}), pp(g, () => q(n), (e) => R(n, g.multiple ? function(e, t) {
				if (ie(e) && t.some((e) => typeof e == "object" && !!e)) {
					var n = /* @__PURE__ */ new Map();
					for (var r of e) {
						var i = pi(r);
						i !== r && n.set(i, r);
					}
					for (var a = 0; a < t.length; a++) t[a] = n.get(t[a]) ?? t[a];
				}
				return z(t);
			}(q(n), e) : e)), om(S, () => q(r), (e) => R(r, e)), sm(T, () => q(i), (e) => R(i, e)), Y(e, c), ut();
		})(e, {
			get tune() {
				return q(v);
			},
			get busyOp() {
				return q(a);
			},
			onRunTune: _e
		});
	};
	Z(P, (e) => {
		q(i) && !q(s) ? e(cn) : q(r) === "overview" ? e(F, 1) : q(r) === "advisor" ? e(ln, 2) : q(r) === "cache" ? e(un, 3) : e(dn, -1);
	}), M(tt), U((e) => {
		lp(tt, e), X(N, t.page.label || "LayerStream"), sp(ft, 1, cf(["seg", q(n) === "simple" && "active"]), "svelte-troauh"), rm(ft, "aria-pressed", q(n) === "simple"), sp(pt, 1, cf(["seg", q(n) === "advanced" && "active"]), "svelte-troauh"), rm(pt, "aria-pressed", q(n) === "advanced"), $(mt, "disabled", q(a) !== null), rm(tn, "aria-selected", q(r) === "overview"), sp(tn, 1, cf(["tab", q(r) === "overview" && "active"]), "svelte-troauh"), rm(nn, "aria-selected", q(r) === "advisor"), sp(nn, 1, cf(["tab", q(r) === "advisor" && "active"]), "svelte-troauh");
	}, [() => ah(t.host.appearance)]), J("click", ft, () => C("simple")), J("click", pt, () => C("advanced")), J("click", mt, () => T(!1)), J("click", tn, () => et("overview")), J("click", nn, () => et("advisor")), Y(e, tt), ut();
}
gs(["click"]);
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
	#t = /* @__PURE__ */ L(0);
	#n = /* @__PURE__ */ L(0);
	#r = al || -1;
	constructor(e) {
		if (super(), e) {
			for (var t of e) super.add(t);
			this.#n.v = super.size;
		}
		hv || this.#a();
	}
	#i(e) {
		return al === this.#r ? /* @__PURE__ */ L(e) : ai(e);
	}
	#a() {
		hv = !0;
		var t = e.prototype, n = Set.prototype;
		for (let e of pv) t[e] = function(...t) {
			return q(this.#t), n[e].apply(this, t);
		};
		for (let r of mv) t[r] = function(...t) {
			q(this.#t);
			var i = n[r].apply(this, t);
			return new e(i);
		};
	}
	has(e) {
		var t = super.has(e), n = this.#e, r = n.get(e);
		if (r === void 0) {
			if (!t) return q(this.#t), !1;
			r = this.#i(!0), n.set(e, r);
		}
		return q(r), t;
	}
	add(e) {
		return si(this.#t), super.has(e) || (super.add(e), ci(this.#n, super.size), di(this.#t)), this;
	}
	delete(e) {
		var t = this.#e, n = t.get(e);
		si(this.#t);
		var r = super.delete(e);
		return n !== void 0 && (t.delete(e), ci(n, !1)), r && (ci(this.#n, super.size), di(this.#t)), r;
	}
	clear() {
		if (si(this.#t), super.size !== 0) {
			super.clear();
			var e = this.#e;
			for (var t of e.values()) ci(t, !1);
			e.clear(), ci(this.#n, 0), di(this.#t);
		}
	}
	keys() {
		return this.values();
	}
	values() {
		return q(this.#t), super.values();
	}
	entries() {
		return q(this.#t), super.entries();
	}
	[Symbol.iterator]() {
		return this.keys();
	}
	get size() {
		return q(this.#n);
	}
}, 
// src/SettingsSection.svelte
_v = /* @__PURE__ */ n("<section class=\"settings svelte-ptojff\"><header class=\"hdr svelte-ptojff\"><h3 class=\"svelte-ptojff\"> </h3> <p class=\"sub svelte-ptojff\">Streaming memory budget, idle eviction, KV quantization, and Hugging Face cache defaults.</p></header> <div class=\"grid svelte-ptojff\"><div class=\"field svelte-ptojff\"><label for=\"ls-vram-budget\">VRAM Budget (<code>auto</code> or MiB)</label> <div class=\"row svelte-ptojff\"><input id=\"ls-vram-budget\" type=\"text\" placeholder=\"auto\" class=\"svelte-ptojff\"/> <button type=\"button\" class=\"svelte-ptojff\">Save</button></div></div> <div class=\"field svelte-ptojff\"><label for=\"ls-idle-timeout\">Idle Eviction Timeout (seconds, 0 = immediate)</label> <div class=\"row svelte-ptojff\"><input id=\"ls-idle-timeout\" type=\"number\" min=\"0\" step=\"1\" class=\"svelte-ptojff\"/> <button type=\"button\" class=\"svelte-ptojff\">Save</button></div></div> <div class=\"field svelte-ptojff\"><label for=\"ls-kv-cache\">KV Cache Quantization</label> <div class=\"row svelte-ptojff\"><select id=\"ls-kv-cache\" class=\"svelte-ptojff\"><option>f16 (full precision)</option><option>q8_0 (balanced default)</option><option>q4_0 (lowest VRAM)</option></select></div></div> <div class=\"field svelte-ptojff\"><label for=\"ls-profile\">Hardware Scheduling Profile</label> <div class=\"row svelte-ptojff\"><select id=\"ls-profile\" class=\"svelte-ptojff\"><option>auto (detect hardware)</option><option>edge (low-VRAM / Jetson)</option><option>balanced</option><option>performance</option></select></div></div> <label class=\"field toggle svelte-ptojff\"><input type=\"checkbox\" class=\"svelte-ptojff\"/> <span>Enable low-VRAM edge preset (CPU embeddings + streamed output head)</span></label> <label class=\"field toggle svelte-ptojff\"><input type=\"checkbox\" class=\"svelte-ptojff\"/> <span>Allow streaming oversized models from slow storage (&lt; 150 MiB/s)</span></label> <div class=\"field svelte-ptojff\"><label for=\"ls-draft-model\">Default Speculative Draft Model</label> <div class=\"row svelte-ptojff\"><input id=\"ls-draft-model\" type=\"text\" placeholder=\"auto, local path, or hf:// URI\" class=\"svelte-ptojff\"/> <button type=\"button\" class=\"svelte-ptojff\">Save</button></div></div> <div class=\"field svelte-ptojff\"><label for=\"ls-cache-dir\">Hugging Face GGUF Cache Directory</label> <div class=\"row svelte-ptojff\"><input id=\"ls-cache-dir\" type=\"text\" placeholder=\"Default: $XDG_CACHE_HOME/layerstream/models\" class=\"svelte-ptojff\"/> <button type=\"button\" class=\"svelte-ptojff\">Save</button></div></div> <div class=\"field svelte-ptojff\"><label for=\"ls-attach-url\">Upstream URL (Optional Attach Mode)</label> <div class=\"row svelte-ptojff\"><input id=\"ls-attach-url\" type=\"text\" placeholder=\"Leave empty for local managed mode, or http://host:8080/v1\" class=\"svelte-ptojff\"/> <button type=\"button\" class=\"svelte-ptojff\">Save</button></div></div></div> <p class=\"footnote svelte-ptojff\">Settings persist to your Mesh-LLM plugin config and take effect when LayerStream starts or reloads.</p></section>"), ey = {
	hash: "svelte-ptojff",
	code: ".settings.svelte-ptojff {background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius-lg);color:var(--ls-fg);display:grid;gap:12px;padding:14px 16px;}.hdr.svelte-ptojff h3:where(.svelte-ptojff) {font-size:1rem;font-weight:600;margin:0 0 4px;}.sub.svelte-ptojff {color:var(--ls-muted);font-size:0.85rem;margin:0;}.grid.svelte-ptojff {display:grid;gap:12px;grid-template-columns:repeat(auto-fit, minmax(320px, 1fr));}.footnote.svelte-ptojff {border-top:1px solid var(--ls-border-soft);color:var(--ls-muted);font-size:0.78rem;margin:2px 0 0;padding-top:10px;}.field.svelte-ptojff {display:grid;font-size:0.85rem;gap:6px;}.toggle.svelte-ptojff {align-items:center;display:flex;gap:8px;grid-column:1 / -1;}.row.svelte-ptojff {display:flex;gap:8px;}input[type=\"number\"].svelte-ptojff,\n  input[type=\"text\"].svelte-ptojff,\n  select.svelte-ptojff {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);flex:1;font:inherit;min-width:0;padding:6px 10px;}button.svelte-ptojff {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);cursor:pointer;font:inherit;padding:6px 12px;}input.svelte-ptojff:focus-visible,\n  select.svelte-ptojff:focus-visible,\n  button.svelte-ptojff:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}button.svelte-ptojff:disabled {cursor:not-allowed;opacity:0.5;}"
};
function ty(e, t) {
	lt(t, !0), op(e, ey);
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
	]), i = /* @__PURE__ */ L({}), a = /* @__PURE__ */ L({}), o = /* @__PURE__ */ L(null), s = new gv(), c = /* @__PURE__ */ gt(() => {
		let e = t.host.config.visible.settings ?? {};
		return {
			vram_budget_mb: q(i).vram_budget_mb ?? n(e, "vram_budget_mb"),
			idle_timeout_secs: q(i).idle_timeout_secs ?? n(e, "idle_timeout_secs"),
			kv_cache_type: q(i).kv_cache_type ?? n(e, "kv_cache_type"),
			profile: q(i).profile ?? n(e, "profile"),
			low_vram: q(i).low_vram ?? n(e, "low_vram"),
			allow_slow: q(i).allow_slow ?? n(e, "allow_slow"),
			draft_model: q(i).draft_model ?? n(e, "draft_model"),
			cache_dir: q(i).cache_dir ?? n(e, "cache_dir"),
			url: q(i).url ?? n(e, "url")
		};
	});
	function l(e) {
		let t = q(a)[e];
		return t === void 0 ? q(c)[e] : t;
	}
	function u(e, t) {
		R(a, {
			...q(a),
			[e]: t
		});
	}
	function d(e) {
		if (!(e in q(a))) return;
		let t = { ...q(a) };
		delete t[e], R(a, t);
	}
	async function f(e, c) {
		if (e === "vram_budget_mb") {
			let e = String(c).trim();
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
			let e = Number(c);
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
			let e = String(c).trim();
			if (e && !/^https?:\/\/[^/\s@?#]+/i.test(e)) {
				t.host.notifications.show({
					title: "Invalid upstream URL",
					description: "Enter an http:// or https:// base URL without credentials, or leave empty for local managed mode.",
					tone: "error"
				});
				return;
			}
		}
		s.add(e);
		try {
			let r = await t.host.config.requestMutation({
				plugin: t.host.plugin.name,
				settings: { [e]: c }
			}), s = r?.settings && Object.hasOwn(r.settings, e) ? n(r.settings, e) : c;
			R(i, {
				...q(i),
				[e]: s
			}), e === "idle_timeout_secs" ? q(o) !== null && q(o).trim() === String(c) && R(o, null) : q(a)[e] === c && d(e), t.host.notifications.show({
				title: "LayerStream setting updated",
				description: `${e} = ${String(s)}`,
				tone: "success"
			});
		} catch (n) {
			r.has(e) && q(a)[e] === c && d(e), t.host.notifications.show({
				title: "Failed updating setting",
				description: fm(n),
				tone: "error"
			});
		} finally {
			s.delete(e);
		}
	}
	var p = _v(), m = B(p), h = V(B(m), !0);
	fe(2), M(m);
	var g = H(m, 2), _ = B(g), v = H(B(_), 2), y = B(v);
	Q(y);
	var b = H(y, 2);
	M(v), M(_);
	var x = H(_, 2), S = H(B(x), 2), C = B(S);
	Q(C);
	var w = H(C, 2);
	M(S), M(x);
	var T = H(x, 2), E = H(B(T), 2), D = B(E), O = B(D);
	O.value = O.__value = "f16";
	var ee = H(O);
	ee.value = ee.__value = "q8_0";
	var te = H(ee);
	te.value = te.__value = "q4_0", M(D);
	var ne;
	fp(D), M(E), M(T);
	var re = H(T, 2), ie = H(B(re), 2), ae = B(ie), k = B(ae);
	k.value = k.__value = "auto";
	var oe = H(k);
	oe.value = oe.__value = "edge";
	var A = H(oe);
	A.value = A.__value = "balanced";
	var se = H(A);
	se.value = se.__value = "performance", M(ae);
	var ce;
	fp(ae), M(ie), M(re);
	var le = H(re, 2), j = B(le);
	Q(j), fe(2), M(le);
	var ue = H(le, 2), de = B(ue);
	Q(de), fe(2), M(ue);
	var pe = H(ue, 2), me = H(B(pe), 2), he = B(me);
	Q(he);
	var ge = H(he, 2);
	M(me), M(pe);
	var _e = H(pe, 2), et = H(B(_e), 2), tt = B(et);
	Q(tt);
	var nt = H(tt, 2);
	M(et), M(_e);
	var rt = H(_e, 2), it = H(B(rt), 2), at = B(it);
	Q(at);
	var N = H(at, 2);
	M(it), M(rt), M(g), fe(2), M(p), U((e, n, r, i, a, o, s, c, l, u, d, f, m, g, _, v, x, S, T) => {
		lp(p, e), X(h, t.section.title), tm(y, n), $(b, "disabled", r), tm(C, i), $(w, "disabled", a), $(D, "disabled", o), ne !== (ne = s) && (D.value = (D.__value = ne) ?? "", dp(D, ne)), $(ae, "disabled", c), ce !== (ce = l) && (ae.value = (ae.__value = ce) ?? "", dp(ae, ce)), nm(j, u), $(j, "disabled", d), nm(de, f), $(de, "disabled", m), tm(he, g), $(ge, "disabled", _), tm(tt, v), $(nt, "disabled", x), tm(at, S), $(N, "disabled", T);
	}, [
		() => ah(t.host.appearance),
		() => l("vram_budget_mb"),
		() => s.has("vram_budget_mb"),
		() => q(o) ?? String(q(c).idle_timeout_secs),
		() => s.has("idle_timeout_secs"),
		() => s.has("kv_cache_type"),
		() => l("kv_cache_type"),
		() => s.has("profile"),
		() => l("profile"),
		() => l("low_vram"),
		() => s.has("low_vram"),
		() => l("allow_slow"),
		() => s.has("allow_slow"),
		() => l("draft_model"),
		() => s.has("draft_model"),
		() => l("cache_dir"),
		() => s.has("cache_dir"),
		() => l("url"),
		() => s.has("url")
	]), J("input", y, (e) => u("vram_budget_mb", e.currentTarget.value)), J("click", b, () => f("vram_budget_mb", l("vram_budget_mb").trim())), J("input", C, (e) => R(o, z(e.currentTarget.value))), J("click", w, () => {
		let e = (q(o) ?? String(q(c).idle_timeout_secs)).trim();
		/^\d+$/.test(e) ? f("idle_timeout_secs", Number(e)) : t.host.notifications.show({
			title: "Invalid idle timeout",
			description: "Enter 0 or a non-negative integer number of seconds.",
			tone: "error"
		});
	}), J("change", D, (e) => {
		let t = e.currentTarget.value;
		u("kv_cache_type", t), f("kv_cache_type", t);
	}), J("change", ae, (e) => {
		let t = e.currentTarget.value;
		u("profile", t), f("profile", t);
	}), J("change", j, (e) => {
		let t = e.currentTarget.checked;
		u("low_vram", t), f("low_vram", t);
	}), J("change", de, (e) => {
		let t = e.currentTarget.checked;
		u("allow_slow", t), f("allow_slow", t);
	}), J("input", he, (e) => u("draft_model", e.currentTarget.value)), J("click", ge, () => f("draft_model", l("draft_model").trim())), J("input", tt, (e) => u("cache_dir", e.currentTarget.value)), J("click", nt, () => f("cache_dir", l("cache_dir").trim())), J("input", at, (e) => u("url", e.currentTarget.value)), J("click", N, () => f("url", l("url").trim())), Y(e, p), ut();
}
gs([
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
	lt(t, !0), op(e, ry);
	let n = /* @__PURE__ */ L(null), r = /* @__PURE__ */ gt(() => q(n) ? q(n).state === "error" ? {
		label: "LayerStream · Error",
		tone: "bad"
	} : q(n).loaded ? {
		label: `LayerStream · Loaded${q(n).telemetry.last_decode_tok_s > 0 ? ` · ${q(n).telemetry.last_decode_tok_s.toFixed(1)} tok/s` : ""}`,
		tone: "warn"
	} : {
		label: "LayerStream · 0 MB Idle",
		tone: "good"
	} : {
		label: "LayerStream",
		tone: "neutral"
	}), i = /* @__PURE__ */ gt(() => t.subject.slot === "logs_request" ? `Open LayerStream console (request ${t.subject.requestId})` : "Open LayerStream console");
	um(() => {
		let e = new AbortController();
		return dm(t.host, "status", {}, e.signal).then((t) => {
			e.signal.aborted || R(n, t);
		}).catch(() => {}), () => e.abort();
	});
	var a = ny(), o = B(a), s = V(o, !0);
	M(a), U((e) => {
		lp(a, e), sp(o, 1, cf(["pill-btn", q(r).tone]), "svelte-1ar2l3z"), rm(o, "title", q(i)), X(s, q(r).label);
	}, [() => ah(t.host.appearance)]), J("click", o, () => t.host.navigation.openPluginPage("streaming")), Y(e, a), ut();
}
gs(["click"]);
// src/register-mesh-plugin-ui.ts
async function r(e) {
	return {
		pages: { streaming: ({ element: e, host: t, page: n }) => {
			let r = nf(fv, {
				target: e,
				props: {
					host: t,
					page: n
				}
			});
			return { unmount: () => of(r) };
		} },
		configSections: { settings: ({ element: e, host: t, section: n }) => {
			let r = nf(ty, {
				target: e,
				props: {
					host: t,
					section: n
				}
			});
			return { unmount: () => of(r) };
		} },
		contributions: { "logs-streaming": ({ element: e, host: t, subject: n }) => {
			let r = nf(iy, {
				target: e,
				props: {
					host: t,
					subject: n
				}
			});
			return { unmount: () => of(r) };
		} }
	};
}
export { r as registerMeshPluginUi };
