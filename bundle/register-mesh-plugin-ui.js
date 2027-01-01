// node_modules/svelte/src/internal/shared/utils.js
var ae = Array.isArray, _e = Array.prototype.indexOf, md = Array.prototype.includes, p0 = Array.from, i = Object.defineProperty, a = Object.getOwnPropertyDescriptor, o = Object.getOwnPropertyDescriptors, s = Object.prototype, c = Array.prototype, l = Object.getPrototypeOf, u = Object.isExtensible, d = Object.prototype.hasOwnProperty, f = () => {}, p = 2048, m = 4096, h = 8192, g = 16384, _ = 32768, v = 1 << 25, y = 65536, b = 1 << 19, x = 1 << 28, S = 1 << 21, C = 1 << 22, w = 1 << 23, T = 1 << 26, E = Symbol("$state"), D = Symbol("component"), ee = Symbol("attributes"), te = Symbol("class"), ne = Symbol("style"), re = Symbol("text"), ie = Symbol("form reset"), e = !!globalThis.document?.contentType && /* @__PURE__ */ globalThis.document.contentType.includes("xml"), 
// node_modules/svelte/src/constants.js
O = {}, k = Symbol("uninitialized");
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
function M(e) {
	if (e === null) throw oe(), O;
	return j = e;
}
function ue() {
	return M(/* @__PURE__ */ ra(j));
}
function N(e) {
	if (A) {
		if (/* @__PURE__ */ ra(j) !== null) throw oe(), O;
		j = e;
	}
}
function de(e = 1) {
	if (A) {
		for (var t = e, n = j; t--;) n = /* @__PURE__ */ ra(n);
		j = n;
	}
}
function fe(e = !0) {
	for (var t = 0, n = j;;) {
		if (ua(n) === 8) {
			var r = _a(n) ?? "";
			if (r === "]") {
				if (t === 0) return n;
				--t;
			} else (r === "[" || r === "[!" || r.startsWith("[?") || r[0] === "[" && !isNaN(Number(r.slice(1)))) && (t += 1);
		}
		var i = /* @__PURE__ */ ra(n);
		e && ga(n), n = i;
	}
}
function pe(e) {
	if (!e || ua(e) !== 8) throw oe(), O;
	return _a(e) ?? "";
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
	if (et.length === 0 && !mn) {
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
		for (var r of n) uo(r);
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
		v: k,
		wv: 0,
		parent: K,
		ac: null
	};
}
/*#__NO_SIDE_EFFECTS__*/
function ht(e) {
	let t = /* @__PURE__ */ mt(e);
	return fc(t), t;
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
		for (var n = 0; n < t.length; n += 1) rs(t[n]);
	}
}
function en(e) {
	var t = K, n = e.parent;
	if (!rc && n !== null && e.v !== k && n.f & 24576) return console.warn("https://svelte.dev/e/derived_inert"), at(e), e.v;
	uc(n);
	try {
		return _t(e), ru(e);
	} finally {
		uc(t);
	}
}
function tn(e) {
	if (eu(e)) {
		var t = R?.records, n = t?.get(e), r = n === void 0 ? null : gl(e);
		if (n !== void 0 && pl(n.deps, n.dv, r)) {
			if (_l(r)) return;
			t.delete(e), cu(e, n);
		} else en(e);
	}
}
function nn(e) {
	return e;
}
function rn(e) {
	if (e.effects !== null) for (let t of e.effects) t.teardown && t.fn !== null && mu(t);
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
				wv: dl(),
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
var fn = null, R = null, pn = null, mn = !1, hn = null, gn = null, _n = 0, er = 0;
function tr() {
	return ++er;
}
var nr = 1, rr = null, ir = 0, ar = [], or = [], sr = class e {
	id = nr++;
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
		if (I?.derived_cache?.clear(), this.started = !0, rr = this.id, this.#a !== null) {
			for (let [e, t] of this.#a) this.#x(e, t);
			this.#a.clear();
		}
		this.activate();
		var n = hn = [], r = [], i = gn = [];
		for (ir + 1; this.#o.length > 0;) {
			_n++ > 1e3 && (this.#C(), ur());
			var a = ++ir, o = this.#d(a);
			ar.push(o), or.push(a);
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
				for (let e of o) ni(e, 0);
				throw t || this.discard(), e;
			} finally {
				ar.pop(), or.pop();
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
		if (gn = hn = null, this.merge_requests !== null && this.merge_requests.size > 0) {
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
		var p = dr, h = fr;
		try {
			dr = !0, gr(n, gr(r));
		} finally {
			dr = p, fr = h;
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
				o ? a & 64 && (i.wv = r - 1) : a & 4 ? t.push(i) : a & 1048576 ? n.push(i) : eu(i) && mu(i);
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
		a === void 0 && ((a = o?.previous.get(e)) !== void 0 || e.v === k && e.f & 4194306 || (a = {
			v: e.v,
			wv: e.wv,
			e: (e.f & w) !== 0,
			assigned: (e.f & T) !== 0
		}), a !== void 0 && this.previous.set(e, a)), rc ? un(e) : a !== void 0 && (I?.reverted_values.set(e, a), I?.derived_cache?.clear());
		var s = {
			v: t,
			wv: n ? e.wv : dl(),
			e: r,
			assigned: !!(e.f & 2),
			async: (e.f & C) !== 0
		};
		this.current.set(e, s), dr && (fr ??= /* @__PURE__ */ new Set()).add(e), L?.set(e, s), n && ll(), fn?.delete(e), !this.is_fork && o !== null && o.previous.set(e, s), !this.is_fork && !n && o === null && function(e, t) {
			ll(), e.v = t.v, e.wv = t.wv, e.f = t.e ? e.f | w : e.f & ~w, e.f & 2 && (e.f |= T, at(e));
		}(e, s), n || (er++, this.mark(e, p, i));
	}
	deactivate() {
		F = sn = R = null;
	}
	flush() {
		var e = ln(this.previous);
		try {
			this.#f();
		} finally {
			_n = 0, gn = hn = pn = null, I = e.parent, this.deactivate();
		}
	}
	discard() {
		this.#b(this.#t), this.#C(), this.#i?.resolve();
	}
	commit_writes() {}
	increment(e) {}
	decrement(e) {}
	oncommit(e) {
		(this.#e ??= /* @__PURE__ */ new Map()).set(e, mr?.size ? mr : null);
	}
	ondiscard(e) {
		(this.#t ??= /* @__PURE__ */ new Map()).set(e, mr?.size ? mr : null);
	}
	#b(e) {
		e !== null && e.size !== 0 && (td(() => {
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
			sn === null && !mn && nt(() => {
				t.started || t.flush();
			});
		}
		return F;
	}
	activate() {
		F = this, R = this, rr !== this.id && (rr = null);
	}
	with_view(e) {
		return R === this ? e() : function(e) {
			var t = R;
			R = null;
			try {
				return e();
			} finally {
				R = t;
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
				if (fo && c & 131072) {
					if (!this.is_fork) {
						l && P(s, t);
						var u = s;
						_r.size === 0 && nt(ei), _r.set(u, this);
					}
				} else if (c & 2) {
					l && P(s, t);
					var d = s;
					fn?.delete(d), d.mv !== er && (d.mv = er, this.mark(d, m, n));
				} else if (l) {
					var f = s;
					c & 16 && pr !== null && (P(f, t), pr.add(f)), n === null ? this.schedule(f, t) : (P(f, t), n.push(f));
				}
			}
		}
	}
	schedule(e, t) {
		pn = e, sn === this || !this.started && !this.is_fork && e === G || !this.started && !this.is_fork && this.prev === null && this.next === null && R === null ? this.#x(e, t) : (e.f & 2097152 || (t = m), this.#v(e, t));
	}
	#x(e, t) {
		e.f & 2048 || P(e, t), this.#o.push(e);
	}
	#S(e = !1) {
		var t = this.records;
		if (t !== null) {
			this.records = null;
			for (let [n, r] of t) n.f & 16386 || (e && cu(n, r), uu(n));
		}
	}
	#C() {
		if (this.linked) {
			var e = this.prev, t = this.next;
			e === null ? an = t : e.next = t, t === null ? on = e : t.prev = e, this.linked = !1, this.#S();
		}
	}
};
function cr(e) {
	return lr(e);
}
function lr(e) {
	var t = mn, n = R === F ? null : R;
	mn = !0;
	try {
		var r;
		for (e && (lr(), r = e());;) {
			if (rt(), F === null) return r;
			F.flush();
		}
	} finally {
		mn = t, R = n;
	}
}
function ur() {
	try {
		ge();
	} catch (e) {
		so(e, pn);
	}
}
var dr = !1, fr = null, pr = null, mr = null;
function hr(e) {
	if ((e.f & 32772) != 4) return !1;
	for (var t = e.b; t !== null; t = t.parent) if (t.is_pending) return t.defer_effect(e), !0;
	return !1;
}
function gr(e, t = null) {
	var n = e.length;
	if (n === 0) return t;
	for (var r = 0; r < n;) {
		var i = e[r++];
		if (!(i.f & 24576) && !F?.is_skipped(i) && !hr(i) && eu(i)) {
			pr = /* @__PURE__ */ new Set();
			var a = hc;
			if (mu(i), i.edges === null && i.first === null && i.nodes === null && i.teardown === null && i.ac === null && is(i), pr?.size > 0) {
				var o = I;
				t !== null && ln(t);
				var s = mr;
				mr = new Map(t);
				try {
					for (let e of pr) {
						if (e.f & 24576 || F?.is_skipped(e)) continue;
						let t = [e], n = e.parent;
						for (; n !== null;) pr.has(n) && (pr.delete(n), t.push(n)), n = n.parent;
						for (let e = t.length - 1; e >= 0; e--) {
							let n = t[e];
							n.f & 24576 || F?.is_skipped(n) || mu(n);
						}
					}
				} finally {
					mr = s, pr?.clear(), I = o;
				}
			}
			if (hc !== a && F !== null && fr !== null) for (let e of fr) {
				var c = F.current.get(e);
				c !== void 0 && c.wv > a && (t ??= /* @__PURE__ */ new Map()).set(e, c);
			}
		}
		fr?.clear();
	}
	return pr = null, t;
}
var _r = /* @__PURE__ */ new Map();
function ei() {
	cr(() => {
		let e = _r;
		_r = /* @__PURE__ */ new Map();
		for (let [t, n] of e) {
			let e = ti.get(t);
			t.f & 16384 || !(t.f & 10240) && (t.f & 4096 || P(t, m), eu(t) === !1) || ci(e);
		}
	});
}
var ti = /* @__PURE__ */ new WeakMap();
function ni(e, t) {
	if (!(t !== 0 && e.f & 32 && e.wv < t)) {
		P(e, 0);
		for (var n = e.first; n !== null;) ni(n, t), n = n.next;
	}
}
function ri(e, t) {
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
function z(e, t) {
	let n = ri(e, t);
	return fc(n), n;
}
/*#__NO_SIDE_EFFECTS__*/
function ii(e, t = !1, n = !0) {
	let r = ri(e);
	return t || (r.equals = he), r;
}
function ai(e) {
	if (G !== null) {
		var t = G.f;
		(t & 131072 || !cc && t & 4194322) && dt() && (dc === null || !dc.has(e)) && function(e) {
			throw Error("https://svelte.dev/e/state_unsafe_mutation");
		}();
	}
}
function B(e, t) {
	return ai(e), oi(e, t);
}
function oi(e, t) {
	return si(e, t, gn);
}
function si(e, t, n = null) {
	var r = e.equals(t) && !(e.f & 8388608), i = L?.get(e);
	if (!r || i !== void 0 && (i.e || !e.equals.call(i, t))) {
		var a = sr.ensure();
		(e.f & 67110914) == 2050 && en(e), a.capture(e, t, r, !1, n), dt() && K !== null && !(K.f & 6240) && function(e) {
			sc !== null && (mc ??= []).push(e);
		}(e);
	} else rc && un(e);
	return t;
}
function ci(e) {
	ai(e), li(e);
}
function li(e) {
	oi(e, e.v + 1);
}
function ui(e) {
	return ((rc && e.wv <= ic ? I?.reverted_values.get(e) : void 0) ?? L?.get(e) ?? e).v;
}
function di(e) {
	if (typeof e != "object" || !e || E in e || D in e) return e;
	let t = l(e);
	if (t !== s && t !== c) return e;
	var n = /* @__PURE__ */ new Map(), r = ae(e), i = /* @__PURE__ */ z(0), o = null, f = rl, p = (e) => {
		if (rl === f) return e();
		var t = G, n = rl;
		lc(null), il(f);
		var r = e();
		return lc(t), il(n), r;
	};
	r && n.set("length", /* @__PURE__ */ z(e.length, o));
	var m = (e, t) => p(() => {
		var e = t?.writable ? t.value : k, n = /* @__PURE__ */ z(e, o);
		try {
			n.v = di(e);
		} catch {}
		return n;
	});
	return new Proxy(e, {
		defineProperty(e, t, r) {
			"value" in r && r.configurable !== !1 && r.enumerable !== !1 && r.writable !== !1 || function(e) {
				throw Error("https://svelte.dev/e/state_descriptors_fixed");
			}(), ai(i);
			var a = n.get(t);
			return a === void 0 ? p(() => {
				var e = /* @__PURE__ */ z(r.value, o);
				return n.set(t, e), e;
			}) : oi(a, di(r.value)), !0;
		},
		deleteProperty(e, t) {
			ai(i);
			var r = n.get(t);
			if (r === void 0) {
				var o = a(e, t);
				if (o === void 0) return !0;
				r = m(t, o), n.set(t, r);
			} else if (dn(r) === k) return rc && un(r, i), !0;
			return oi(r, k), li(i), !0;
		},
		get(r, i, s) {
			if (i === E) return e;
			var c = n.get(i);
			if (c === void 0) {
				var l = i in r, u = l ? a(r, i) : void 0;
				(!l || u?.writable || !u && G !== null) && (c = p(() => /* @__PURE__ */ z(u ? di(r[i]) : k, o)), n.set(i, c));
			}
			if (c !== void 0) {
				var d = J(c);
				return d === k ? Reflect.get(t, i, s) : d;
			}
			return Reflect.get(r, i, s);
		},
		getOwnPropertyDescriptor(e, t) {
			this.has?.(e, t);
			var r = Reflect.getOwnPropertyDescriptor(e, t), i = n.get(t);
			if (i === void 0 && r === void 0 && G !== null && (i = m(t, r), n.set(t, i)), i !== void 0) {
				var a = J(i);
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
			return i !== void 0 || (K !== null || G !== null) && (!s || a(e, r)?.writable) ? (i === void 0 && (i = p(() => /* @__PURE__ */ z(s ? di(e[r]) : k, o)), n.set(r, i)), J(i) !== k || r in t) : s;
		},
		set(e, o, c, l) {
			ai(i);
			var d = n.get(o), f = a(e, o), h = d === void 0 ? f !== void 0 : dn(d) !== k;
			if (!h && f === void 0 && o in e && (!(a(t, o) ?? a(s, o))?.writable || !u(e))) return !0;
			if (r && o === "length") for (var g = c; g < dn(d); g += 1) {
				var _ = n.get(g + "");
				_ === void 0 && g in e && (_ = m(g + "", a(e, g)), n.set(g + "", _)), _ !== void 0 && oi(_, k);
			}
			if (d === void 0) (!h || f?.writable) && (d = m(o, f), oi(d, di(c)), n.set(o, d));
			else {
				var v = p(() => di(c));
				oi(d, v);
			}
			if (f?.set && f.set.call(l, c), !h) {
				if (r && typeof o == "string" && function(e) {
					var t = e >>> 0;
					return t !== 0xffffffff && String(t) === e;
				}(o)) {
					var y = n.get("length"), b = Number(o);
					b >= dn(y) && oi(y, b + 1);
				}
				li(i);
			}
			return !0;
		},
		ownKeys(e) {
			J(i);
			var t = Reflect.ownKeys(e).filter((e) => {
				var t = n.get(e);
				return t === void 0 || ui(t) !== k;
			});
			for (var [r, a] of n) ui(a) !== k && !d.call(e, r) && t.push(r);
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
	if (!A) return /* @__PURE__ */ na(e);
	var n = /* @__PURE__ */ na(j);
	if (n === null) n = ma(j, ea());
	else if (t && ua(n) !== 3) {
		var r = ea();
		return ha(n, r), M(r), r;
	}
	return t && la(n), M(n), n;
}
function ia(e, t = !1) {
	if (!A) {
		var n = /* @__PURE__ */ na(e);
		return n instanceof Comment && _a(n) === "" ? /* @__PURE__ */ ra(n) : n;
	}
	if (t) {
		if (ua(j) !== 3) {
			var r = ea();
			return j && ha(j, r), M(r), r;
		}
		la(j);
	}
	return j;
}
function H(e, t = !1) {
	if (!A) return /* @__PURE__ */ na(e);
	var n = V(e, t);
	return N(e), n;
}
function U(e, t = 1, n = !1) {
	let r = A ? j : e;
	for (var i; t--;) i = r, r = /* @__PURE__ */ ra(r);
	if (!A) return r;
	if (n) {
		if (ua(r) !== 3) {
			var a = ea();
			return r === null ? i && function(e, t) {
				e.after(t);
			}(i, a) : ha(r, a), M(a), a;
		}
		la(r);
	}
	return M(r), r;
}
function aa() {
	return mr !== null && (K.f & _) !== 0;
}
function oa(e, t, n) {
	return t == null || t === "http://www.w3.org/1999/xhtml" ? n ? document.createElement(e, { is: n }) : document.createElement(e) : n ? document.createElementNS(t, e, { is: n }) : document.createElementNS(t, e);
}
function sa() {
	return document.createDocumentFragment();
}
function ca(e, t, n = "") {
	if (t.startsWith("xlink:")) e.setAttributeNS("http://www.w3.org/1999/xlink", t, n);
	else return e.setAttribute(t, n);
}
function la(e) {
	if (e.nodeValue.length < 65536) return;
	let t = e.nextSibling;
	for (; t !== null && ua(t) === 3;) t.remove(), e.nodeValue += t.nodeValue, t = e.nextSibling;
}
function ua(e) {
	if (e != null) return e.nodeType;
}
function da(e) {
	return e.nodeName;
}
function fa(e) {
	return e.lastChild;
}
function pa(e) {
	return e.parentNode;
}
function ma(e, t) {
	return e.appendChild(t);
}
function ha(e, t) {
	e.before(t);
}
function ga(e) {
	e.remove();
}
function _a(e) {
	return e.nodeValue;
}
function eo(e, t) {
	return e.getAttribute(t);
}
function to(e, t) {
	e.removeAttribute(t);
}
function no(e, t) {
	return e.hasAttribute(t);
}
function ro(e, t, n, r) {
	e.style.setProperty(t, n, r);
}
function io(e, t) {
	e.style.removeProperty(t);
}
function ao(e, t, n) {
	e.classList.toggle(t, n);
}
// node_modules/svelte/src/internal/client/error-handling.js
function oo(e) {
	var t = K;
	if (t === null) return e;
	if (!(t.f & 32768) && !(t.f & 4)) throw e;
	so(e, t);
}
function so(e, t) {
	if (e === O) throw e;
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
function co(e, t) {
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
	if (e & 4) hn === null ? sr.ensure().schedule(r, p) : hn.push(r);
	else if (t !== null) {
		try {
			mu(r);
		} catch (e) {
			throw rs(r), e;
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
function lo(e) {
	let t = co(0, null);
	return P(t, 0), t.teardown = e, t;
}
function uo(e) {
	return co(4, e);
}
var fo = !1;
function po(e) {
	return co(4, e);
}
function mo(e, t = 0) {
	return co(t, e);
}
function W(e, t = [], n = [], r = []) {
	(
	// node_modules/svelte/src/internal/client/reactivity/async.js
	function(e, t, n, r) {
		r(t.map(dt() ? mt : gt));
	})(r, t, n, (t) => {
		co(0, () => {
			e(...t.map(J));
		});
	});
}
function ho(e, t = 0) {
	return co(16 | t, e);
}
function go(e) {
	return co(32 | b, e);
}
function _o(e) {
	var t = e.teardown;
	if (t !== null) {
		e.teardown = null;
		let n = rc, r = ic, i = I, a = G;
		ac(!0), lc(null);
		try {
			t.call(null);
		} catch (t) {
			so(t, e.parent);
		} finally {
			ac(n, r), cn(i), lc(a);
		}
	}
}
function es(e, t = !1, n = null) {
	var r = n === null ? e.first : n.next;
	for (n === null && (e.first = e.last = null); r !== null;) {
		var i = r.next;
		r.f & 64 ? (n !== null && is(r), ns(r)) : rs(r, t), r = i;
	}
}
function ts(e) {
	for (var t = e.first; t !== null;) {
		var n = t.next;
		t.f & 64 ? (is(t), ns(t)) : t.f & 32 || rs(t), t = n;
	}
}
function ns(e) {
	e.parent = e.prev = e.next = null, function(e) {
		for (let t = or.length - 1; t >= 0; t--) e.wv >= or[t] && ar[t].push(e);
	}(e);
}
function rs(e, t = !0) {
	var n = !1;
	t && e.nodes !== null && e.nodes.end !== null && (function(e, t) {
		for (; e !== null;) {
			var n = e === t ? null : /* @__PURE__ */ ra(e);
			ga(e), e = n;
		}
	}(e.nodes.start, e.nodes.end), n = !0), e.f |= v, es(e, t && !n), pu(e);
	var r = e.nodes && e.nodes.t;
	if (r !== null) for (let e of r) e.stop();
	_o(e), e.f ^= v, e.f |= g;
	var i = e.parent;
	i !== null && i.first !== null && is(e), e.next = e.prev = e.teardown = e.ctx = e.deps = e.dv = e.edges = e.fn = e.nodes = e.ac = e.b = e.r = null;
}
function is(e) {
	var t = e.parent, n = e.prev, r = e.next;
	n !== null && (n.next = r), r !== null && (r.prev = n), t !== null && (t.first === e && (t.first = r), t.last === e && (t.last = n)), e.prev = e.next = null;
}
function as(e, t, n = !0) {
	var r = [];
	e.f |= 256, os(e, r, !0);
	var i = () => {
		n && rs(e), t && t();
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
function os(e, t, n) {
	if (!(e.f & 8192)) {
		e.f ^= h;
		var r = e.nodes && e.nodes.t;
		if (r !== null) for (let e of r) (e.is_global || n) && t.push(e);
		for (var i = e.first; i !== null;) {
			var a = i.next;
			if (!(i.f & 268435520)) {
				var o = !!(i.f & 65536) || !!(i.f & 32) && !!(e.f & 16);
				os(i, t, o ? n : !1);
			}
			i = a;
		}
	}
}
function ss(e) {
	if (e.f & 8448) {
		var t = (e.f & x) === 0;
		t && (e.f &= -257), cs(e, !0, t);
	}
}
function cs(e, t, n) {
	e.f &= ~h, e.f & 6144 && sr.ensure().schedule(e, m);
	for (var r = e.first; r !== null;) {
		var i = r.next, a = !!(r.f & 65536) || !!(r.f & 32);
		r.f & 268435776 || cs(r, a ? t : !1, n), r = i;
	}
	var o = e.nodes && e.nodes.t;
	if (n && o !== null) for (let e of o) (e.is_global || t) && e.in();
}
function ls(e, t) {
	if (e.nodes) for (var n = e.nodes.start, r = e.nodes.end; n !== null;) {
		var i = n === r ? null : /* @__PURE__ */ ra(n);
		ma(t, n), n = i;
	}
}
// node_modules/svelte/src/internal/client/legacy.js
var us = null, 
// node_modules/svelte/src/internal/client/dom/elements/event-roots.js
ds = /* @__PURE__ */ new Set(), fs = /* @__PURE__ */ new Set(), ps = null;
function ms(e) {
	for (var t = 0; t < e.length; t++) ds.add(e[t]);
	for (var n of fs) n(e);
}
// node_modules/svelte/src/internal/client/dom/elements/misc.js
var hs = /* @__PURE__ */ new WeakSet();
function gs() {
	{
		let e = _s;
		ps === null && (ps = e, Node.prototype.addEventListener.call(document, "reset", e, !0), ms(["reset"]));
	}
}
function _s(e) {
	if (!(e.target instanceof HTMLFormElement) || hs.has(e)) return;
	let t = e.target;
	hs.add(e), Promise.resolve().then(function n() {
		if (e.eventPhase !== Event.NONE) setTimeout(n);
		else if (hs.delete(e), !e.defaultPrevented) {
			var r = Reflect.get(HTMLFormElement.prototype, "elements", t);
			for (let e of r) e[ie]?.();
		}
	});
}
// node_modules/svelte/src/internal/client/dom/elements/bindings/shared.js
function ec(e) {
	var t = G, n = K;
	lc(null), uc(null);
	try {
		return e();
	} finally {
		lc(t), uc(n);
	}
}
function tc(e, t, n, r = n) {
	e.addEventListener(t, () => {
		(function(e) {
			var t = Node.prototype.getRootNode.call(e);
			t !== document && Node.prototype.addEventListener.call(t, "reset", _s, !0);
		})(e), ec(n);
	});
	let i = e[ie];
	e[ie] = i ? () => {
		i(), r(!0);
	} : () => r(!0), gs();
}
function nc(e, t) {
	return typeof t == "object" && t ? e.some((e) => e === t || fi(e) === t) : e.includes(t);
}
// node_modules/svelte/src/internal/client/runtime.js
var rc = !1, ic = 0;
function ac(e, t = hc) {
	rc = e, ic = t;
}
var oc = {
	v: void 0,
	wv: 0,
	e: !1,
	assigned: !1
}, G = null, sc = null, cc = !1;
function lc(e) {
	G = e;
}
var K = null;
function uc(e) {
	K = e;
}
var dc = null;
function fc(e) {
	G !== null && (G.f & 2097152 || G.f & 2) && (dc ??= /* @__PURE__ */ new Set()).add(e);
}
var q = null, pc = null, mc = null, hc = 1, gc = [], _c = 1, el = 1;
function tl() {
	return el - _c - (q === null ? 0 : q.length);
}
var nl = 0, rl = 0;
function il(e) {
	rl = e;
}
var al = 0, ol = null, sl = 0, cl = 0;
function ll() {
	(al !== 0 || L !== null) && (ol?.clear(), cl++, sl = tr());
}
function ul() {
	al = 0, ol = null;
}
function dl(e = !1) {
	return e || ll(), ++hc;
}
function fl(e) {
	return L === null ? (e.f & 2 && tn(e), e.wv) : e.f & 2 ? nn(e).wv : (L.get(e) ?? e).wv;
}
function pl(e, t, n = null) {
	if (e !== null) {
		al !== 0 && L !== null && (al += t.length) > 1e5 && (ol ??= /* @__PURE__ */ new Map());
		for (var r = 0; r < t.length; r++) {
			var i = fl(e[r]);
			if (_l(n)) return !0;
			if (i !== t[r]) return !1;
		}
	}
	return !0;
}
function ml(e, t, n = null, r = null) {
	if (e !== null) for (var i = 0; i < e.length; i++) {
		if (_l(n)) return !1;
		var a = e[i];
		if (a.f & 2) {
			var o = a;
			if (L === null ? tn(a) : o = nn(a), _l(n)) return !1;
			if (o.wv > t) {
				if (o === a ? a.f & 67108864 : !("dv" in o)) return !0;
				if (r === null) r = /* @__PURE__ */ new Set();
				else if (r.has(o)) continue;
				if (ml(o.deps, t, n, r)) return !0;
				r.add(o);
			}
		} else if (fl(a) > t) return !0;
	}
	return !1;
}
function hl(e) {
	return !!(e.f & 4194320) && R?.get_record(e) || e;
}
function gl(e) {
	var t = e.f & 2 ? e.parent : e;
	return _l(t) ? null : t;
}
function _l(e) {
	return e !== null && !!(e.f & 16384);
}
function eu(e) {
	var t = e.f;
	if (!(t & 6144)) return !1;
	if ((t & 67110912) == 2048) return !0;
	var n = gl(e);
	if (t & 67108864) {
		if (ml(e.deps, e.wv, n)) return !0;
	} else {
		var r = hl(e), i = r.deps, a = r.dv;
		if (a === null) return !0;
		if (al !== 0 && (t & 514) == 2 && L === null) {
			var o = e, s = sl;
			if (o.mv === s) return !1;
			if (!pl(i, a, n)) return !0;
			s === sl && !_l(n) && (o.mv = s);
		} else if (!pl(i, a, n)) return !0;
	}
	return _l(n) || t & 512 && P(e, 0), !1;
}
function tu(e, t, n, r = p) {
	var i = e.reactions;
	if (i !== null && !(dc !== null && dc.has(e))) for (var a = 0; a < i.length; a++) {
		var o = i[a];
		if (o.f & 2) {
			var s = o;
			if (s.mv === n) continue;
			s.mv = n, tu(s, t, n, m);
		} else t === o && sr.ensure().schedule(t, r);
	}
}
var nu = null;
function ru(e) {
	var t = q, n = _c, r = pc, i = mc, a = G, o = sc, s = dc, c = ot, l = cc, u = rl, d = e.f, f = e.deps;
	_c = el, mc = pc = q = null, G = d & 96 ? null : e, dc = null, sc = e, st(e.ctx), cc = !1, rl = ++nl;
	var p = nu;
	nu = null;
	try {
		e.f |= S;
		var m = (0, e.fn)();
		if (e.f |= _, au(e, d, m, !1), mc !== null && dt() && !cc && el > _c && !(e.f & 6146)) for (var h = tr(), g = 0; g < mc.length; g++) tu(mc[g], e, h);
		return mc !== null && a !== null && a === o && a !== e && (i === null ? i = mc : i.push(...mc)), m;
	} catch (t) {
		var v = t;
		try {
			v = oo(t);
		} finally {
			au(e, d, v, v === t);
		}
		return v;
	} finally {
		nu?.signal, q !== null && iu(q, q.length), f !== null && iu(f, tl()), e.f ^= S, el = _c, _c = n, q = t, pc = r, mc = i, G = a, sc = o, dc = s, st(c), cc = l, rl = u, nu = p;
	}
}
function iu(e, t) {
	if (_c === 1) for (let n = 0; n < t; n++) e[n].rv = 0;
	else for (let n = t - 1; n >= 0; n--) e[n].rv = gc.pop();
}
function au(e, t, n, r) {
	var i = e.deps, a = el - _c, o = e.dv;
	if (!(e.f & 16384)) {
		if (t & 2 && rc) (function(e, t, n, r, i) {
			for (var a = 0, o = tl(), s = 0; s < t; s++) {
				var c = s < o ? e[s] : q[s - o];
				a = Math.max(a, ed(c));
			}
			oc = {
				v: r,
				wv: a,
				e: i,
				assigned: (n & T) !== 0
			};
		})(i, a, t, n, r);
		else if (t & 2 && L === null && an !== null && an.next !== null && su(e, t), q === null && L === null && o !== null && a === i?.length && e.edges === i && !(t & 4194320)) {
			for (var s = 0; s < a; s++) o[s] = i[s].wv;
			o.length !== a && (o.length = a), t & 2 && ou(e, n, r);
		} else (function(e, t, n, r, i) {
			var a = !(t & 4194304) && (t & 32784) != 32784 ? !1 : R !== null && R === F, o = e.deps, s = o, c = tl();
			(q !== null || c !== o?.length) && (s = c === 0 ? q : o.slice(0, c).concat(q ?? []));
			var l = (!a && L === null ? e.dv : pc) ?? [];
			if (L === null) for (var u = 0; u < n; u++) l[u] = s[u].wv;
			else for (u = 0; u < n; u++) {
				var d = s[u];
				d.f & 2 ? l[u] ??= -1 : l[u] = (L.get(d) ?? d).wv;
			}
			if (L !== null && t & 2) {
				var f = e, p = L.get(f);
				for (a = p !== void 0 && p.wv !== f.wv, u = 0; !a && u < n; u++) d = s[u], a = l[u] !== d.wv || !!(d.f & 6144);
				a || su(f, t);
			}
			l.length !== n && (l.length = n);
			var m = a || lu(e), h = G !== null && !cc && !!(e.f & 512), g = e.edges;
			if (a && g !== null) {
				if (q !== null) {
					e.edges = g = g.slice();
					for (d of q) md.call(g, d) || (g.push(d), h && (d.reactions ??= []).push(e));
				}
			} else if (!m && g === o) {
				if (g !== null) for (u = c; u < g.length; u++) fu(e, g[u]);
				if (h && q !== null) for (d of q) (d.reactions ??= []).push(e);
				e.edges = s;
			} else {
				var _ = new Set(s);
				if (m) for (var v = an; v !== null; v = v.next) for (d of v.records?.get(e)?.deps ?? []) _.add(d);
				var y = m ? Array.from(_) : s;
				for (d of g ?? []) _.delete(d) || fu(e, d);
				if (h) for (d of _) (d.reactions ??= []).push(e);
				e.edges = y;
			}
			if (a) {
				var b = R;
				(b.records ??= /* @__PURE__ */ new Map()).set(e, t & 2 ? {
					deps: s,
					dv: l,
					v: r,
					e: i,
					wv: function(e, t, n, r) {
						return e.wv;
					}(e, b, r, i),
					ac: nu
				} : {
					deps: s,
					dv: l,
					ac: nu
				});
			} else e.deps = s, e.dv = l, t & 2 && (ou(e, r, i), R?.records?.delete(e));
		})(e, t, a, n, r);
	}
}
function ou(e, t, n) {
	var r = e.f & ~T;
	(n || r & 8388608 || !e.equals(t)) && (e.v = t, e.wv = dl(!0), r = n ? r | w : r & ~w), e.f = r, at(e);
}
function su(e, t) {
	var n = e.dv;
	if (!(n === null || n.length === 0 || t & 67108864)) for (var r, i = an; i !== null; i = i.next) i !== R && !i.records?.has(e) && (r ??= {
		deps: e.deps,
		dv: n.slice(),
		v: e.v,
		wv: e.wv,
		e: (t & w) !== 0
	}, (i.records ??= /* @__PURE__ */ new Map()).set(e, r));
}
function cu(e, t) {
	if (e.deps = t.deps, e.dv = e.f & 2 ? t.dv.slice() : t.dv, e.f & 2) {
		var n = e;
		n.v = t.v, n.wv = t.wv, n.f = (t.e ? n.f | w : n.f & ~w) & ~T, at(n);
	}
	e.ac = t.ac ?? null, t.ac = null;
}
function lu(e) {
	for (var t = an; t !== null; t = t.next) if (t.records?.has(e)) return !0;
	return !1;
}
function uu(e) {
	var t = e.edges, n = e.deps;
	if (!(t === n || lu(e))) {
		for (var r of t) n !== null && md.call(n, r) || fu(e, r);
		e.edges = n;
	}
}
function du(e, t) {
	var n = e.reactions ??= [];
	md.call(n, t) || n.push(t);
}
function fu(e, t) {
	let n = t.reactions;
	if (n !== null) {
		var r = _e.call(n, e);
		if (r !== -1) {
			var i = n.length - 1;
			i === 0 ? n = t.reactions = null : (n[r] = n[i], n.pop());
		}
	}
	if (n === null && t.f & 2 && (q === null || !md.call(q, t))) {
		var a = t;
		a.f & 512 && (a.f ^= 512, fn?.delete(a)), a.v !== k && at(a), function(e) {
			if (e.effects !== null) for (let t of e.effects) (t.teardown || t.f & 0x8000000) && (t.teardown?.(), t.fn !== null && (t.teardown = f), pu(t), es(t));
		}(a), pu(a);
	}
}
function pu(e) {
	var t = e.edges;
	if (t !== null) for (var n = 0; n < t.length; n++) fu(e, t[n]);
}
function mu(e) {
	var t = e.f;
	if (!(t & 16384)) {
		P(e, 0);
		var n = K;
		K = e;
		try {
			if (t & 16777232 ? ts(e) : es(e), _o(e), e.f & 16384) return;
			var r = ru(e);
			e.teardown = typeof r == "function" ? r : null, t & 96 || (e.wv = hc);
		} finally {
			K = n;
		}
	}
}
async function hu() {
	await Promise.resolve(), cr();
}
function J(e) {
	var t = e.f, n = !!(t & 2), r = !1;
	us?.add(e);
	var i = null, a = !1;
	if (G !== null && !cc && !(K !== null && K.f & 16384) && (dc === null || !dc.has(e))) {
		r = n && !(e.f & 512) && !!(G.f & 512);
		var o = G.deps;
		if (G.f & 2097152) e.rv < _c && (_c !== 1 && gc.push(e.rv), e.rv = el++, q === null ? (o === null || o[e.rv - _c] !== e) && (q = [e]) : q.push(e)), a = !0;
		else {
			i = G;
			var s = G.edges;
			s !== null && md.call(s, e) || (G.edges = s === null ? [e] : [...s, e]), du(e, G);
		}
	}
	if (rc) {
		var c = _u(e);
		if (c !== void 0) {
			if (c.e) throw c.v;
			return c.v;
		}
	}
	var l;
	if (n) {
		var u = e, d = !(t & 32768) && u.edges === null;
		if (r && (u.f |= 512), !(t & 512) && !d) {
			var f = al === 0;
			f && (al = 1, sl = tr());
			try {
				L === null ? tn(u) : l = nn(u);
			} finally {
				f && ul(), r && (rn(u), gu(u));
			}
		} else L === null ? tn(u) : l = nn(u);
		if (l !== void 0 && a) {
			var p = e.rv - _c, m = pc ??= Array(p + 1), h = m[p];
			h === void 0 ? m[p] = l.wv : h !== l.wv && (m[p] = -1);
		}
	} else L !== null && (l = L.get(e));
	if (i !== null && function(e, t, n) {
		var r = hl(e), i = r.deps;
		r.dv === null || i !== null && md.call(i, t) || (r.deps = i === null ? [t] : [...i, t], r.dv.push(n));
	}(i, e, l === void 0 ? e.wv : l.wv), l !== void 0 && l !== e) {
		if (l.e) throw l.v;
		return l.v;
	}
	if (e.f & 8388608) throw e.v;
	return e.v;
}
function gu(e) {
	if (e.f |= 512, e.edges !== null) for (let t of e.edges) du(t, e), t.f & 2 && !(t.f & 512) && (rn(t), gu(t));
}
function _u(e) {
	var t = e.wv > ic ? void 0 : I?.reverted_values.get(e);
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
		var d = ed(s[u]);
		c = o === null ? d <= i.wv : d === o[u];
	}
	return c ? r = i : (en(e), r = oc, i.wv < r.wv && !i.e && !r.e && e.equals.call(i, r.v) && (r.wv = i.wv)), n.set(e, r), r;
}
function ed(e) {
	return (_u(e) ?? L?.get(e) ?? e).wv;
}
function td(e) {
	var t = cc;
	try {
		return cc = !0, e();
	} finally {
		cc = t;
	}
}
[.../* @__PURE__ */ "allowfullscreen.async.autofocus.autoplay.checked.controls.default.disabled.formnovalidate.indeterminate.inert.ismap.loop.multiple.muted.nomodule.novalidate.open.playsinline.readonly.required.reversed.seamless.selected.webkitdirectory.defer.disablepictureinpicture.disableremoteplayback".split(".")];
var nd = ["touchstart", "touchmove"];
function rd(e) {
	return nd.includes(e);
}
// node_modules/svelte/src/internal/client/dom/elements/events.js
var id = Symbol("events"), ad = Symbol("propagation stopped at");
function od(e, t, n, r = {}) {
	var i = ft != null;
	function a(...e) {
		if (i) return ec(() => n?.apply(this, e));
		var a = e[0];
		if (r.capture || dd.call(t, a), r.capture || a[ad] !== t) return ec(() => n?.call(this, a));
	}
	return function(e, t, n, r) {
		e.addEventListener(t, n, r);
	}(t, e, a, r), a;
}
function sd(e, t, n, r, i) {
	var a = {
		capture: r,
		passive: i
	}, o = od(e, t, n, a);
	ft == null && (t === document.body || t === window || t === document || typeof HTMLMediaElement < "u" && t instanceof HTMLMediaElement) && lo(() => {
		{
			let n = t, r = e, i = o, s = a;
			n.removeEventListener(r, i, s);
		}
	});
}
function Y(e, t, n) {
	(t[id] ??= {})[e] = n;
}
var cd = /* @__PURE__ */ new Map(), ld = null, ud = !1;
function dd(e) {
	var t = this, n = e.cancelBubble;
	if (!(n && e[ad] === t)) {
		n || delete e[ad];
		var r = t.ownerDocument, a = e.type, o = e.composedPath?.() || [], s = o[0] || e.target;
		ld = e, ud || (ud = !0, setTimeout(() => {
			ud = !1, ld = null;
		}));
		var c = 0, l = ld === e && e[id];
		if (l) {
			var u = o.indexOf(l);
			if (u !== -1 && (t === document || t === window)) {
				e[id] = t;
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
			lc(null), uc(null);
			try {
				for (var m, h = []; s !== null && s !== t;) {
					try {
						var g = s[id]?.[a];
						g == null || s.disabled && e.target !== s || g.call(s, e);
					} catch (e) {
						m ? h.push(e) : m = e;
					}
					if (e.cancelBubble) {
						n || (e[ad] = t);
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
				s = null, e[id] = t, delete e.currentTarget, lc(f), uc(p);
			}
		}
	}
}
// node_modules/svelte/src/internal/client/dom/reconciler.js
var fd = globalThis?.window?.trustedTypes && /* @__PURE__ */ globalThis.window.trustedTypes.createPolicy("svelte-trusted-html", { createHTML: (e) => e });
// node_modules/svelte/src/internal/client/dom/template.js
function pd(e, t) {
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
		if (A) return pd(j, null), j;
		r === void 0 && (r = function(e) {
			var t, n = oa("template");
			return n.innerHTML = (t = e.replaceAll("<!>", "<!---->"), fd?.createHTML(t) ?? t), n.content;
		}(i ? e : "<!>" + e), n || (r = /* @__PURE__ */ na(r)));
		var t = function(e, t) {
			return document.importNode(e, t);
		}(r, !0);
		return n ? pd(/* @__PURE__ */ na(t), fa(t)) : pd(t, t), t;
	};
}
function hd(e = "") {
	if (!A) {
		var t = function(e) {
			return document.createTextNode(e);
		}(e + "");
		return pd(t, t), t;
	}
	var n = j;
	return ua(n) === 3 ? la(n) : (ha(n, n = ea()), M(n)), pd(n, n), n;
}
function X(e, t) {
	if (A) {
		var n = K;
		n.f & 32768 && n.nodes.end !== null || (n.nodes.end = j), ue();
	} else e !== null && ha(e, t);
}
// node_modules/svelte/src/internal/client/dom/blocks/boundary.js
var gd = y | b, _d = class {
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
			var t = K;
			t.b = this, t.f |= 128, n(e);
		}, this.parent = K.b, this.transform_error = r ?? this.parent?.transform_error ?? ((e) => e), this.#i = ho(() => {
			if (A) {
				let e = pe(this.#t);
				if (ue(), e.startsWith("[?")) {
					let t = JSON.parse(e.slice(2));
					this.#d(t);
				} else this.#u();
			} else this.#m();
		}, gd), A && (this.#e = j);
	}
	#u() {
		var e = A;
		try {
			this.#a = go(() => this.#r(this.#e));
		} catch (t) {
			e && se(!0), this.error(t);
		}
	}
	#d(e) {
		let t = td(() => this.#n.failed), { reset: n, invoke_onerror: r } = this.#f(e);
		nt(r), t && (this.#s = go(() => {
			t(this.#e, () => e, () => n);
		}));
	}
	#f(e) {
		var t = !1, n = !1;
		let r = () => {
			this.#p() || (t ? console.warn("https://svelte.dev/e/svelte_boundary_reset_noop") : (t = !0, n && function(e) {
				throw Error("https://svelte.dev/e/svelte_boundary_reset_onerror");
			}(), this.#s !== null && as(this.#s, () => {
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
					so(e, this.#i && this.#i.parent);
				}
			}
		};
	}
	#p() {
		return (this.#i.f & (g | v)) !== 0;
	}
	#m() {
		try {
			this.local_pending_count = 0, this.#a = go(() => {
				this.#r(this.#e);
			}), sr.ensure();
		} catch (e) {
			this.error(e);
		}
	}
	defer_effect(e) {
		this.#l.push(e);
	}
	#h(e) {
		var t = K, n = G, r = ot;
		uc(this.#i), lc(this.#i), st(this.#i.ctx);
		try {
			return sr.ensure().with_view(e);
		} finally {
			uc(t), lc(n), st(r);
		}
	}
	is_ready(e) {
		return e.is_boundary_ready(this.#a);
	}
	reveal() {
		this.is_pending = !1, this.#o && as(this.#o, () => {
			this.#o = null;
		}), this.#c &&= (ha(this.#e, this.#c), null);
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
	n !== (e[re] ??= _a(e)) && (e[re] = n, e.nodeValue = `${n}`);
}
function ef(e, t) {
	return function(e, t) {
		var n = ce;
		le(!1);
		try {
			return tf(e, t);
		} finally {
			le(n);
		}
	}(e, t);
}
function tf(e, { target: t, anchor: n, props: r = {}, events: i, context: a, intro: o = !0, transformError: s, renderer: c }) {
	var l = void 0, u = function(e) {
		sr.ensure();
		let t = co(64 | b, e);
		return (e = {}) => new Promise((n) => {
			e.outro ? as(t, () => {
				rs(t), n(void 0);
			}) : (rs(t), n(void 0));
		});
	}(() => {
		var o = n ?? ma(t, ta());
		new _d(o, { pending: () => {} }, (t) => {
			ct({});
			var n = ot;
			if (a && (n.c = a), i && (r.$$events = i), A && pd(t, null), l = e(t, r) || ut(), A && (K.nodes.end = j, j === null || ua(j) !== 8 || _a(j) !== "]")) throw oe(), O;
			lt();
		}, s);
		var u = c ? null : function(e) {
			var t = /* @__PURE__ */ new Set(), n = (n) => {
				for (var r = 0; r < n.length; r++) {
					var i = n[r];
					if (ps !== null && i === "reset") for (let t of [e, Node.prototype.getRootNode.call(e)]) Node.prototype.addEventListener.call(t, i, ps, !0);
					else if (!t.has(i)) {
						t.add(i);
						var a = rd(i);
						for (let t of [e, document]) {
							var o = cd.get(t);
							o === void 0 && (o = /* @__PURE__ */ new Map(), cd.set(t, o));
							var s = o.get(i);
							s === void 0 ? (Node.prototype.addEventListener.call(t, i, dd, { passive: a }), o.set(i, 1)) : o.set(i, s + 1);
						}
					}
				}
			};
			return n(p0(ds)), fs.add(n), () => {
				for (var r of t) for (let t of [e, document]) {
					var i = cd.get(t), a = i.get(r);
					--a == 0 ? (Node.prototype.removeEventListener.call(t, r, dd), i.delete(r), i.size === 0 && cd.delete(t)) : i.set(r, a);
				}
				fs.delete(n);
			};
		}(t);
		return () => {
			if (u?.(), o !== n) {
				var e = pa(o);
				e && function(e, t) {
					return e.removeChild(t);
				}(e, o);
			}
		};
	});
	return nf.set(l, u), l;
}
var nf = /* @__PURE__ */ new WeakMap();
function rf(e, t) {
	let n = nf.get(e);
	return n ? (nf.delete(e), n(t)) : Promise.resolve();
}
// node_modules/svelte/src/internal/client/dom/blocks/branches.js
var af = class {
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
				if (r) ss(r), this.#r.delete(n);
				else {
					var i = this.#n.get(n);
					i && (this.#t.set(n, i.effect), this.#n.delete(n), ga(fa(i.fragment)), ha(this.anchor, i.fragment), r = i.effect, r.f &= ~x, ss(r));
				}
				this.#c(t);
				for (let [e, t] of this.#t) {
					if (e === n || this.#r.has(e)) continue;
					let i = () => {
						if (Array.from(this.#e.values()).includes(e)) {
							var n = sa();
							ls(t, n), t.f |= x, ss(t), ma(n, ta()), this.#n.set(e, {
								effect: t,
								fragment: n
							});
						} else rs(t);
						this.#r.delete(e), this.#t.delete(e);
					};
					this.#i || !r ? (this.#r.add(e), as(t, i, !1)) : i();
				}
			}
		}
	}
	#c = (e) => {
		for (let t of this.#e.keys()) t !== e && t.linked || this.#e.delete(t);
		let t = Array.from(this.#e.values());
		for (let [e, n] of this.#n) t.includes(e) || (rs(n.effect), this.#n.delete(e));
	};
	ensure(e, t) {
		var n = F, r = aa();
		if (t && !this.#t.has(e) && !this.#n.has(e)) {
			if (r) {
				var i = sa(), a = ta();
				ma(i, a);
				var o = go(() => t(a));
				o.f |= x, n.unskip_new_effect(o), this.#n.set(e, {
					effect: o,
					fragment: i
				});
			} else this.#t.set(e, go(() => t(this.anchor)));
		}
		if (this.#e.set(n, e), A && (this.anchor = j), r) {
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
	A && (r = j, ue());
	var i = new af(e);
	function a(e, t) {
		if (A) {
			var n = pe(r);
			if (e !== parseInt(n.substring(1))) {
				var a = fe();
				M(a), i.anchor = a, se(!1), i.ensure(e, t), se(!0);
				return;
			}
		}
		i.ensure(e, t);
	}
	ho(() => {
		var e = !1;
		t((t, n = 0) => {
			e = !0, a(n, t);
		}), e || a(-1, null);
	}, n ? y : 0);
}
// node_modules/svelte/src/internal/shared/attributes.js
function of(e) {
	return typeof e == "object" ? function(e) {
		var t = [], n = /* @__PURE__ */ new Map();
		function r(e) {
			var r = t.length;
			if (t.push(e), !sf.test(e)) {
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
				} else if (ae(e)) for (var s = 0; s < e.length; s++) a(e[s]);
				else if (typeof e == "object") for (var c in e) {
					var l = e[c];
					if (l && c) a(c);
					else if (l === !1) for (var u of c.split(sf)) {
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
var sf = /[ \t\n\r\f\v\u00a0\ufeff]+/;
function cf(e, t) {
	for (var n = 0; (n = e.indexOf(t, n)) >= 0;) {
		var r = n + t.length;
		if ((n === 0 || sf.test(e[n - 1])) && (r === e.length || sf.test(e[r]))) {
			if (r === e.length) return e.substring(0, n - 1);
			e = e.substring(0, n) + e.substring(r + 1);
		} else n = r;
	}
	return e;
}
function lf(e, t = !1) {
	var n = t ? " !important;" : ";", r = "";
	for (var i of Object.keys(e)) {
		var a = e[i];
		a != null && a !== "" && (r += " " + i + ": " + a + n);
	}
	return r;
}
function uf(e) {
	return e[0] !== "-" || e[1] !== "-" ? e.toLowerCase() : e;
}
function df(e) {
	var t = /* @__PURE__ */ new Set();
	for (let n of e.pending.values()) for (let r of n) t.add(e.items.get(r).e);
	return t;
}
function ff(e, t, n = !0) {
	for (var r = e.pending.size > 0 ? df(e) : void 0, i = 0; i < t.length; i++) {
		var a = t[i];
		r?.has(a) ? (a.f |= x, ls(a, sa()), ss(a), a !== e.effect.last && (rp(e, a.prev, a.next), rp(e, e.effect.last, a), rp(e, a, null))) : rs(t[i], n);
	}
}
function pf(e, t) {
	if (e.outrogroups !== null) {
		for (let n of e.outrogroups) if (n.pending.has(t) || n.done.has(t)) return !0;
	}
	return !1;
}
var mf = /* @__PURE__ */ new WeakMap(), hf = {};
function gf() {
	var e = mf.get(ft ?? hf);
	if (e) return e;
	var t = ta();
	return mf.set(ft ?? hf, t), t;
}
function _f(e, t, n, r, i, a = null) {
	var o = e, s = /* @__PURE__ */ new Map();
	if (t & 4) {
		var c = e;
		o = A ? M(/* @__PURE__ */ na(c)) : ma(c, ta());
	}
	A && ue();
	var l = null, u = /* @__PURE__ */ gt(() => {
		var e = n();
		return ae(e) ? e : e == null ? [] : p0(e);
	}), d = /* @__PURE__ */ new Map(), f = 0;
	function p(e) {
		if (!(g.effect.f & 16384)) {
			if (g.pending.delete(e), f === 1) return;
			var n = J(u);
			g.fallback = l, function(e, t, n, r, i) {
				var a = !!(r & 8), o = t.length, s = e.items, c = ep(e.effect.first), l, u = null, d, f = [], p = [], m, h, g, _;
				if (a) for (_ = 0; _ < o; _ += 1) m = t[_], h = i(m, _), (g = s.get(h).e).f & 268435456 || (g.nodes?.a?.measure(), (d ??= /* @__PURE__ */ new Set()).add(g));
				for (_ = 0; _ < o; _ += 1) {
					if (m = t[_], h = i(m, _), g = s.get(h).e, e.outrogroups !== null) for (let t of e.outrogroups) t.pending.delete(g), t.done.delete(g);
					if (g.f & 8192 && (ss(g), a && (g.nodes?.a?.unfix(), (d ??= /* @__PURE__ */ new Set()).delete(g))), g.f & 268435456) {
						if (g.f ^= x, a && g.nodes?.a?.unfix(), g === c) np(g, null, n), ss(g);
						else {
							var v = u ? u.next : c;
							g === e.effect.last && (e.effect.last = g.prev), g.prev && (g.prev.next = g.next), g.next && (g.next.prev = g.prev), rp(e, u, g), rp(e, g, v), np(g, v, n), ss(g), u = g, f = [], p = [], c = ep(u.next);
							continue;
						}
					}
					if (g !== c) {
						if (l !== void 0 && l.has(g)) {
							if (f.length < p.length) {
								var y = p[0], b;
								u = y.prev;
								var S = f[0], C = f[f.length - 1];
								for (b = 0; b < f.length; b += 1) np(f[b], y, n);
								for (b = 0; b < p.length; b += 1) l.delete(p[b]);
								rp(e, S.prev, C.next), rp(e, u, S), rp(e, C, y), c = y, u = C, --_, f = [], p = [];
							} else l.delete(g), np(g, c, n), rp(e, g.prev, g.next), rp(e, g, u === null ? e.effect.first : u.next), rp(e, u, g), u = g;
							continue;
						}
						for (f = [], p = []; c !== null && c !== g;) (l ??= /* @__PURE__ */ new Set()).add(c), p.push(c), c = ep(c.next);
						if (c === null) continue;
					}
					g.f & 268435456 || f.push(g), u = g, c = ep(g.next);
				}
				if (e.outrogroups !== null) {
					for (let t of e.outrogroups) t.pending.size === 0 && (ff(e, p0(t.done)), e.outrogroups?.delete(t));
					e.outrogroups.size === 0 && (e.outrogroups = null);
				}
				if (c !== null || l !== void 0) {
					var w = [];
					if (l !== void 0) for (g of l) g.f & 8192 || w.push(g);
					for (; c !== null;) !(c.f & 268443648) && c !== e.fallback && w.push(c), c = ep(c.next);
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
								as(n, () => {
									if (a) {
										if (a.pending.delete(n), a.done.add(n), a.pending.size === 0) {
											var t = e.outrogroups;
											ff(e, p0(a.done)), t.delete(a), t.size === 0 && (e.outrogroups = null);
										}
									} else r.push(n);
								}, !1);
							}
							if (r.length === i) {
								var s = n !== null && e.pending.size === 0;
								if (s) {
									var c = n, l = pa(c);
									(function(e) {
										e.textContent = "";
									})(l), ma(l, c), e.items.clear();
								}
								ff(e, t, !s);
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
			}(g, n, o, t, r), l !== null && (n.length === 0 ? l.f & 268435456 ? (l.f ^= x, np(l, null, o)) : ss(l) : as(l, () => {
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
				!(e ??= df(g)).has(t) && !pf(g, t) && rs(t);
			}
			t = n;
		}
	}
	var g = {
		effect: ho(() => {
			var e = ++f === 1, c = J(u), h = c.length;
			let g = !1;
			A && pe(o) === "[!" != (h === 0) && (o = fe(), M(o), se(!1), g = !0);
			for (var _ = /* @__PURE__ */ new Set(), v = F, y = aa() || !1, b = 0; b < h; b += 1) {
				A && ua(j) === 8 && _a(j) === "]" && (o = j, g = !0, se(!1));
				var S = c[b], C = r(S, b), w = e ? null : s.get(C);
				w ? (w.v && si(w.v, S), w.i && si(w.i, b), y && v.unskip_effect(w.e)) : (w = tp(s, e ? o : gf(), S, C, b, i, t, n), e || (w.e.f |= x), y && v.unskip_new_effect(w.e), s.set(C, w)), _.add(C);
			}
			if (h === 0 && a && !l && (e ? l = go(() => a(o)) : (l = go(() => a(gf())), l.f |= x, y && v.unskip_new_effect(l))), y && l !== null && (h === 0 ? v.unskip_effect(l) : v.skip_effect(l)), h > _.size && function(e) {
				throw Error("https://svelte.dev/e/each_key_duplicate");
			}({
				a: "",
				b: "",
				value: ""
			}), A && h > 0 && M(fe()), !e || y) {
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
			g && se(!0), J(u);
		}),
		flags: t,
		items: s,
		pending: d,
		outrogroups: null,
		fallback: l
	};
	A && (o = j);
}
function ep(e) {
	for (; e !== null && !(e.f & 32);) e = e.next;
	return e;
}
function tp(e, t, n, r, i, a, o, s) {
	var c = o & 1 ? o & 16 ? ri(n) : /* @__PURE__ */ ii(n, !1, !1) : null, l = o & 2 ? ri(i) : null;
	return {
		v: c,
		i: l,
		e: go(() => (a(t, c ?? n, l ?? i, s), () => {
			e.delete(r);
		}))
	};
}
function np(e, t, n) {
	if (e.nodes) for (var r = e.nodes.start, i = e.nodes.end, a = t && !(t.f & 268435456) ? t.nodes.start : n; r !== null;) {
		var o = /* @__PURE__ */ ra(r);
		if (ha(a, r), r === i) return;
		r = o;
	}
}
function rp(e, t, n) {
	t === null ? e.effect.first = n : t.next = n, n === null ? e.effect.last = t : n.prev = t;
}
// node_modules/svelte/src/internal/client/dom/css.js
function ip(e, t) {
	po(() => {
		e = K?.parent?.nodes?.start ?? e;
		var n = e.getRootNode(), r = n.host ? n : n.head ?? n.ownerDocument.head;
		if (!r.querySelector("#" + t.hash)) {
			let e = oa("style");
			e.id = t.hash, e.textContent = t.code, ma(r, e);
		}
	});
}
// node_modules/svelte/src/internal/client/dom/elements/class.js
function ap(e, t, n, r, i, a) {
	var o = e[te];
	if (A || o !== n || o === void 0) {
		var s = function(e, t, n) {
			var r = e == null ? "" : "" + e;
			if (t && (r = r ? r + " " + t : t), n) for (var i of Object.keys(n)) n[i] ? r = r ? r + " " + i : i : r.length && (r = cf(r, i));
			return r === "" ? null : r;
		}(n, r, a);
		A && s === eo(e, "class") || (s == null ? to(e, "class") : t ? e.className = s : ca(e, "class", s)), e[te] = n;
	} else if (a && i !== a) for (var c in a) {
		var l = !!a[c];
		(i == null || l !== !!i[c]) && ao(e, c, l);
	}
	return a;
}
// node_modules/svelte/src/internal/client/dom/elements/style.js
function op(e, t = {}, n, r) {
	for (var i in n) {
		var a = n[i];
		t[i] !== a && (n[i] == null ? io(e, i) : ro(e, i, a, r));
	}
}
function sp(e, t, n, r) {
	var i = e[ne];
	if (A || i !== t) {
		var a = function(e, t) {
			if (t) {
				var n = "", r, i;
				if (Array.isArray(t) ? (r = t[0], i = t[1]) : r = t, e) {
					e = String(e).trim();
					var a = !1, o = 0, s = [];
					r && s.push(...Object.keys(r).map(uf)), i && s.push(...Object.keys(i).map(uf));
					var c = 0, l = "", u = null;
					let t = e.length;
					for (var d = 0; d <= t; d++) {
						var f = e[d];
						if (a) a === f && (a = !1);
						else if (f === "/" && e[d + 1] === "*") {
							var p = e.indexOf("*/", d + 2);
							if (p === -1) break;
							l += e.slice(c, d), d = p + 1, c = d + 1;
						} else f === "\"" || f === "'" ? a = f : f === "(" ? o++ : f === ")" ? o-- : o === 0 && (f === ":" && u === null ? u = uf((l + e.slice(c, d)).trim()) : (f === ";" || d === t) && (u !== null && !s.includes(u) && (l += e.slice(c, d), n += " " + l.trim() + ";"), c = d + 1, l = "", u = null));
					}
				}
				return r && (n += lf(r)), i && (n += lf(i, !0)), (n = n.trim()) === "" ? null : n;
			}
			return e == null ? null : String(e);
		}(t, r);
		A && a === eo(e, "style") || (a == null ? to(e, "style") : function(e, t) {
			e.style.cssText = t;
		}(e, a)), e[ne] = t;
	} else r && (Array.isArray(r) ? (op(e, n?.[0], r[0]), op(e, n?.[1], r[1], "important")) : op(e, n, r));
	return r;
}
// node_modules/svelte/src/internal/client/dom/elements/bindings/select.js
function cp(e, t) {
	t ? no(e, "selected") || ca(e, "selected", "") : to(e, "selected");
}
function lp(e, t, n = !1) {
	if (e.multiple) {
		if (t == null) return;
		if (!ae(t)) return console.warn("https://svelte.dev/e/select_multiple_invalid_value"), void 0;
		for (var r of e.options) r.selected = nc(t, fp(r));
	} else {
		for (r of e.options) if (pi(fp(r), t)) {
			e.size > 1 && !r.selected ? e.selectedIndex = r.index : r.selected = !0;
			return;
		}
		n && t === void 0 || (e.selectedIndex = -1);
	}
}
function up(e) {
	var t = new MutationObserver((t) => {
		t.every(pp) || ("__defaultValue" in e && function(e, t) {
			var n = e.__defaultValue, r = e.multiple, i = r ? n ?? [] : null;
			if (!r || ae(i)) {
				e.selectedIndex;
				for (var a of e.options) {
					var o = fp(a);
					cp(a, r ? nc(i, o) : pi(o, n));
				}
			}
		}(e, !1), "__value" in e && lp(e, e.__value));
	});
	t.observe(e, {
		childList: !0,
		subtree: !0,
		attributes: !0,
		attributeFilter: ["value"]
	}), lo(() => {
		t.disconnect();
	});
}
function dp(e, t, n = t) {
	var r = /* @__PURE__ */ new WeakSet(), i = !0;
	tc(e, "change", (t) => {
		var i = t ? "[selected]" : ":checked", a;
		if (e.multiple) a = [].map.call(e.querySelectorAll(i), fp);
		else {
			var o = e.querySelector(i) ?? e.querySelector("option:not([disabled])");
			a = o && fp(o);
		}
		n(a), e.__value = a, F !== null && r.add(F);
	}), po(() => {
		var a = t();
		if (e === document.activeElement && r.has(R)) {
			if (e.multiple && ae(a)) for (let e = 0; e < a.length; e++) a[e];
		} else {
			if (lp(e, a, i), i && a === void 0) {
				var o = e.querySelector(":checked");
				o !== null && (a = fp(o), n(a));
			}
			e.__value = a, i = !1;
		}
	});
}
function fp(e) {
	return "__value" in e ? e.__value : e.value;
}
function pp(e) {
	if (e.target.closest("selectedcontent") !== null) return !0;
	if (e.type === "childList") {
		var t = [...e.addedNodes, ...e.removedNodes];
		return t.length > 0 && t.every((e) => e.nodeName === "SELECTEDCONTENT");
	}
	return !1;
}
// node_modules/svelte/src/internal/client/dom/elements/attributes.js
var mp = Symbol("is custom element"), hp = Symbol("is html"), gp = e ? "link" : "LINK";
function _p(e) {
	if (A) {
		var t = !1, n = () => {
			if (!t) {
				if (t = !0, no(e, "value")) {
					var n = e.value, r = /^(email|number|password|search|tel|text|url)$/.test(e.type);
					r && (e.value = n), nm(e, "value", null), r || (e.value = n);
				}
				if (no(e, "checked")) {
					var i = e.checked;
					nm(e, "checked", null), e.checked = i;
				}
			}
		};
		e[ie] = n, nt(n), gs();
	}
}
function $(e, t, n) {
	var r = rm(e);
	t in r && r[t] === n || (r[t] = n, e[t] = n);
}
function em(e, t) {
	var n = rm(e);
	n.value === (n.value = t ?? void 0) || ft == null && typeof t == "string" && e.value === t || function(e, t) {
		t == null && typeof e.value == "number" ? e.removeAttribute("value") : e.value = t ?? "";
	}(e, t);
}
function tm(e, t) {
	var n = rm(e);
	n.checked !== (n.checked = t ?? void 0) && (e.checked = t);
}
function nm(e, t, n, r) {
	var i = rm(e);
	if (!(A && (i[t] = eo(e, t), t === "src" || t === "srcset" || t === "href" && da(e) === gp))) {
		var a = i[t];
		a !== (i[t] = n) && (n == null ? to(e, t) : typeof n != "string" && function(e) {
			var t = eo(e, "is"), n = t || da(e), r = im.get(n);
			if (r) return r;
			r = /* @__PURE__ */ new Set(), customElements && (t || n.includes("-")) && !customElements.get(t || n.toLowerCase()) || im.set(n, r);
			for (var i, a = e, s = Element.prototype; s !== a;) {
				for (var c in i = o(a)) i[c].set && c !== "innerHTML" && c !== "textContent" && c !== "innerText" && r.add(c);
				a = l(a);
			}
			return r;
		}(e).has(t) ? e[t] = n : (!A || typeof n != "number" && typeof n != "boolean" || a !== String(n)) && ca(e, t, n));
	}
}
function rm(e) {
	return e[ee] ??= {
		[mp]: da(e).includes("-"),
		[hp]: ft == null && e.namespaceURI === "http://www.w3.org/1999/xhtml"
	};
}
var im = /* @__PURE__ */ new Map();
// node_modules/svelte/src/internal/client/dom/elements/bindings/input.js
function am(e, t, n = t) {
	var r = /* @__PURE__ */ new WeakSet();
	tc(e, "input", async (i) => {
		var a = i ? e.defaultValue : e.value;
		if (a = sm(e) ? cm(a) : a, n(a), F !== null && r.add(F), await hu(), a !== (a = t())) {
			var o = e.selectionStart, s = e.selectionEnd, c = e.value.length;
			if (e.value = a ?? "", s !== null) {
				var l = e.value.length;
				o === s && s === c && l > c ? (e.selectionStart = l, e.selectionEnd = l) : (e.selectionStart = o, e.selectionEnd = Math.min(s, l));
			}
		}
	}), (A && e.defaultValue !== e.value || td(t) == null && e.value) && (n(sm(e) ? cm(e.value) : e.value), F !== null && r.add(F)), mo(() => {
		var n = t();
		e === document.activeElement && r.has(R) || sm(e) && n === cm(e.value) || (e.type !== "date" || n || e.value) && n !== e.value && (e.value = n ?? "");
	});
}
function om(e, t, n = t) {
	tc(e, "change", (t) => {
		n(t ? e.defaultChecked : e.checked);
	}), (A && e.defaultChecked !== e.checked || td(t) == null) && n(e.checked), mo(() => {
		e.checked = !!t();
	});
}
function sm(e) {
	var t = e.type;
	return t === "number" || t === "range";
}
function cm(e) {
	return e === "" ? null : +e;
}
// node_modules/svelte/src/internal/disclose-version.js
(function() {
	if (mi === void 0) {
		mi = window, hi = document;
		var e = Element.prototype, t = Node.prototype, n = Text.prototype;
		gi = a(t, "firstChild").get, _i = a(t, "nextSibling").get, u(e) && (e[te] = void 0, e[ee] = null, e[ne] = void 0, e.__e = void 0), u(n) && (n[re] = void 0);
	}
})(), typeof window < "u" && ((globalThis.__svelte ??= {}).v ??= /* @__PURE__ */ new Set()).add("5");
// src/lib/api.ts
async function lm(e, t, n = {}, r) {
	return await e.network.json(`tools/${t}`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(n),
		signal: r
	});
}
function um(e) {
	return e instanceof Error ? e.message : typeof e == "string" ? e : e && typeof e == "object" && "message" in e ? String(e.message) : String(e);
}
function dm(e) {
	switch (e) {
		case "idle_0mb_vram": return "Idle · 0 MB VRAM";
		case "loaded": return "Active Worker";
		case "downloading": return "Preparing Models";
		case "error": return "Error";
		default: return e;
	}
}
function fm(e) {
	switch (e) {
		case "idle_0mb_vram": return "good";
		case "loaded":
		case "downloading": return "warn";
		case "error": return "bad";
		default: return "neutral";
	}
}
function pm(e) {
	switch (e) {
		case "resident_vram": return "Fits in VRAM";
		case "ok": return "Ready to Stream";
		case "no_direct_io": return "No O_DIRECT";
		case "slow_storage": return "Slow Storage";
		case "probe_failed": return "Probe Failed";
		default: return e;
	}
}
function mm(e) {
	switch (e) {
		case "resident_vram":
		case "ok": return "good";
		case "no_direct_io": return "warn";
		case "slow_storage":
		case "probe_failed": return "bad";
		default: return "neutral";
	}
}
function hm(e) {
	return e == null || !Number.isFinite(e) || e < 0 ? "—" : `${e >= 10 ? e.toFixed(1) : e.toFixed(2)} GiB`;
}
function gm(e) {
	return e == null || !Number.isFinite(e) || e < 0 ? "—" : e >= 1024 ? `${(e / 1024).toFixed(1)} GiB` : `${Math.round(e)} MiB`;
}
function _m(e) {
	return e == null || !Number.isFinite(e) || e <= 0 ? "—" : e >= 1024 ? `${(e / 1024).toFixed(2)} GiB/s` : `${Math.round(e)} MiB/s`;
}
function eh(e) {
	if (!e || !Number.isFinite(e)) return "—";
	try {
		return (/* @__PURE__ */ new Date(e * 1e3)).toLocaleString();
	} catch {
		return String(e);
	}
}
// src/lib/theme.ts
function th(e) {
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
var nh = "layerstream.ui.viewMode", 
// src/components/AdvisorTab.svelte
rh = /* @__PURE__ */ n("<button type=\"button\" class=\"chip svelte-mhd6gp\"> </button>"), ih = /* @__PURE__ */ n("<div class=\"peek svelte-mhd6gp\"><strong>256 KiB Remote Header Peek:</strong> <code> </code></div>"), ah = /* @__PURE__ */ n("<span class=\"pill good svelte-mhd6gp\">Recommended</span>"), oh = /* @__PURE__ */ n("<tr><td class=\"svelte-mhd6gp\"><div class=\"quant-cell svelte-mhd6gp\"><strong> </strong> <!></div> <div class=\"mono-sub svelte-mhd6gp\"> <!></div></td><td class=\"nowrap svelte-mhd6gp\"> </td><td class=\"svelte-mhd6gp\"><div class=\"split-bar svelte-mhd6gp\"><div class=\"split-resident svelte-mhd6gp\"></div></div> <div class=\"mono-sub nowrap svelte-mhd6gp\"> </div></td><td class=\"nowrap svelte-mhd6gp\"><div> </div> <div class=\"mono-sub svelte-mhd6gp\"> </div></td><td class=\"nowrap svelte-mhd6gp\"><span> </span></td><td class=\"nowrap svelte-mhd6gp\"><div class=\"row-actions svelte-mhd6gp\"><button type=\"button\" class=\"btn small-btn svelte-mhd6gp\">Copy TOML</button> <button type=\"button\" class=\"btn small-btn svelte-mhd6gp\">Inspect</button></div></td></tr>"), sh = /* @__PURE__ */ n("<div class=\"summary-bar svelte-mhd6gp\"><span><strong> </strong></span> <span> <!></span> <span> </span> <span> </span></div> <!> <div class=\"table-wrap svelte-mhd6gp\"><table class=\"svelte-mhd6gp\"><thead><tr><th class=\"svelte-mhd6gp\">Quant</th><th class=\"svelte-mhd6gp\">Size</th><th class=\"svelte-mhd6gp\">VRAM Resident vs Streamed</th><th class=\"svelte-mhd6gp\">Est. Speed</th><th class=\"svelte-mhd6gp\">Verdict</th><th class=\"svelte-mhd6gp\">Actions</th></tr></thead><tbody></tbody></table></div>", 1), ch = /* @__PURE__ */ n("<span class=\"pill good svelte-mhd6gp\"> <!></span>"), lh = /* @__PURE__ */ n("<span class=\"pill good svelte-mhd6gp\"> </span>"), uh = /* @__PURE__ */ n("<span class=\"pill warn svelte-mhd6gp\">Hybrid-SSM (n_rs_seq rollback)</span>"), dh = /* @__PURE__ */ n("<div class=\"peek svelte-mhd6gp\"><code> </code></div>"), fh = /* @__PURE__ */ n("<div class=\"inspect-card svelte-mhd6gp\"><div class=\"badges svelte-mhd6gp\"><span class=\"pill neutral svelte-mhd6gp\"> </span> <span class=\"pill neutral svelte-mhd6gp\"> </span> <!> <!> <!></div> <!> <dl class=\"kv-grid svelte-mhd6gp\"><div><dt class=\"svelte-mhd6gp\">Name</dt> <dd class=\"svelte-mhd6gp\"> </dd></div> <div><dt class=\"svelte-mhd6gp\">Layers</dt> <dd class=\"svelte-mhd6gp\"> </dd></div> <div><dt class=\"svelte-mhd6gp\">Context Length</dt> <dd class=\"svelte-mhd6gp\"> </dd></div> <div><dt class=\"svelte-mhd6gp\">Embedding Dim</dt> <dd class=\"svelte-mhd6gp\"> </dd></div> <div><dt class=\"svelte-mhd6gp\">Tensors / Metadata KV</dt> <dd class=\"svelte-mhd6gp\"> </dd></div> <div><dt class=\"svelte-mhd6gp\">External Draft Advice</dt> <dd class=\"svelte-mhd6gp\"> </dd></div></dl></div>"), ph = /* @__PURE__ */ n("<div class=\"advisor svelte-mhd6gp\"><section class=\"panel svelte-mhd6gp\"><h2 class=\"svelte-mhd6gp\">Hugging Face Quant Advisor</h2> <p class=\"sub svelte-mhd6gp\">Rank every GGUF quantization in a repository against your host GPU VRAM and NVMe speed before\n      downloading a single gigabyte.</p> <form class=\"form svelte-mhd6gp\"><div class=\"row-grow svelte-mhd6gp\"><label class=\"field grow svelte-mhd6gp\"><span>Hugging Face Repository</span> <input type=\"text\" placeholder=\"Qwen/Qwen2.5-14B-Instruct-GGUF\" required=\"\" class=\"svelte-mhd6gp\"/></label> <label class=\"field small svelte-mhd6gp\"><span>Revision</span> <input type=\"text\" placeholder=\"main\" class=\"svelte-mhd6gp\"/></label></div> <div class=\"quick-picks svelte-mhd6gp\" aria-label=\"Example repositories\"><span class=\"quick-label svelte-mhd6gp\">Examples:</span> <!></div> <div class=\"row-grow svelte-mhd6gp\"><label class=\"field small svelte-mhd6gp\"><span>Free VRAM Override (GiB)</span> <input type=\"number\" min=\"0.5\" step=\"any\" placeholder=\"auto probe\" class=\"svelte-mhd6gp\"/></label> <label class=\"field small svelte-mhd6gp\"><span>NVMe Override (MiB/s)</span> <input type=\"number\" min=\"10\" step=\"any\" placeholder=\"auto probe\" class=\"svelte-mhd6gp\"/></label></div> <div class=\"actions svelte-mhd6gp\"><label class=\"check svelte-mhd6gp\"><input type=\"checkbox\" class=\"svelte-mhd6gp\"/> <span>Conservative 1-tok/sweep (no draft model)</span></label> <button type=\"submit\" class=\"btn primary svelte-mhd6gp\"> </button></div></form> <!></section> <section class=\"panel svelte-mhd6gp\"><h2 class=\"svelte-mhd6gp\">GGUF Header Inspector (~256 KiB Range Read)</h2> <p class=\"sub svelte-mhd6gp\">Inspect architecture, MoE experts, hybrid-SSM state, and built-in MTP speculation heads on\n      any local file or <code>hf://org/repo:file.gguf</code> URI without downloading weights.</p> <form class=\"inspect-form svelte-mhd6gp\"><input type=\"text\" aria-label=\"GGUF path or hf:// URI\" placeholder=\"hf://org/repo:model-Q4_K_M.gguf or /path/to/model.gguf\" required=\"\" class=\"svelte-mhd6gp\"/> <button type=\"submit\" class=\"btn primary svelte-mhd6gp\"> </button></form> <!></section></div>"), mh = {
	hash: "svelte-mhd6gp",
	code: ".advisor.svelte-mhd6gp {display:grid;gap:14px;}.panel.svelte-mhd6gp {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius-lg);display:grid;gap:12px;padding:14px 16px;}h2.svelte-mhd6gp {font-size:1rem;font-weight:600;margin:0;}.sub.svelte-mhd6gp {color:var(--ls-muted);font-size:0.85rem;margin:0;}.form.svelte-mhd6gp {display:grid;gap:10px;}.row-grow.svelte-mhd6gp {align-items:end;display:flex;flex-wrap:wrap;gap:10px;}.field.svelte-mhd6gp {display:grid;font-size:0.85rem;gap:4px;}.field.grow.svelte-mhd6gp {flex:2 1 260px;}.field.small.svelte-mhd6gp {flex:1 1 150px;}.check.svelte-mhd6gp {align-items:center;display:flex;font-size:0.85rem;gap:6px;padding:6px 0;}input[type=\"text\"].svelte-mhd6gp,\n  input[type=\"number\"].svelte-mhd6gp {background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);font:inherit;font-size:0.85rem;min-width:0;padding:6px 10px;}.inspect-form.svelte-mhd6gp {display:flex;flex-wrap:wrap;gap:8px;}.inspect-form.svelte-mhd6gp input:where(.svelte-mhd6gp) {flex:1 1 280px;}.quick-picks.svelte-mhd6gp {align-items:center;display:flex;flex-wrap:wrap;gap:6px;}.quick-label.svelte-mhd6gp {color:var(--ls-muted);font-size:0.78rem;}.chip.svelte-mhd6gp {background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:999px;color:var(--ls-muted);cursor:pointer;font:inherit;font-size:0.78rem;padding:2px 10px;}.chip.svelte-mhd6gp:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}.actions.svelte-mhd6gp {align-items:center;display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;}.row-actions.svelte-mhd6gp {display:flex;flex-wrap:nowrap;gap:6px;}.nowrap.svelte-mhd6gp {white-space:nowrap;}.btn.svelte-mhd6gp {background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);cursor:pointer;font:inherit;font-size:0.85rem;font-weight:600;padding:6px 12px;}.btn.primary.svelte-mhd6gp {background:var(--ls-accent);border-color:var(--ls-accent);color:var(--ls-accent-ink);}.btn.small-btn.svelte-mhd6gp {font-size:0.78rem;padding:4px 8px;}input.svelte-mhd6gp:focus-visible,\n  .btn.svelte-mhd6gp:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}.btn.svelte-mhd6gp:disabled {cursor:not-allowed;opacity:0.6;}.btn.primary.svelte-mhd6gp:disabled {background:var(--ls-panel-strong);border-color:var(--ls-border);color:var(--ls-muted);opacity:0.65;}.summary-bar.svelte-mhd6gp {background:var(--ls-panel-strong);border:1px solid var(--ls-border-soft);border-radius:var(--ls-radius);display:flex;flex-wrap:wrap;font-size:0.85rem;gap:14px;padding:8px 12px;}.peek.svelte-mhd6gp {background:var(--ls-panel-strong);border-left:3px solid var(--ls-accent);border-radius:var(--ls-radius);font-size:0.85rem;padding:8px 10px;word-break:break-word;}.table-wrap.svelte-mhd6gp {overflow-x:auto;}table.svelte-mhd6gp {border-collapse:collapse;font-size:0.85rem;min-width:680px;width:100%;}th.svelte-mhd6gp,\n  td.svelte-mhd6gp {border-bottom:1px solid var(--ls-border-soft);padding:8px 10px;text-align:left;vertical-align:top;}th.svelte-mhd6gp {color:var(--ls-muted);font-size:0.78rem;font-weight:600;}tr.recommended.svelte-mhd6gp td:where(.svelte-mhd6gp) {background:var(--ls-panel-strong);}.quant-cell.svelte-mhd6gp {align-items:center;display:flex;flex-wrap:wrap;gap:6px;}.mono-sub.svelte-mhd6gp {color:var(--ls-muted);font-family:monospace;font-size:0.78rem;word-break:break-all;}.split-bar.svelte-mhd6gp {background:var(--ls-panel-strong);border:1px solid var(--ls-border-soft);border-radius:999px;height:8px;margin-bottom:4px;min-width:110px;overflow:hidden;}.split-resident.svelte-mhd6gp {background:var(--ls-good);height:100%;width:var(--pct, 0%);}.pill.svelte-mhd6gp {border:1px solid var(--ls-border);border-radius:999px;display:inline-flex;font-size:0.78rem;font-weight:600;padding:2px 8px;white-space:nowrap;}.pill.good.svelte-mhd6gp {border-color:var(--ls-good);color:var(--ls-good);}.pill.warn.svelte-mhd6gp {border-color:var(--ls-warn);color:var(--ls-warn);}.pill.bad.svelte-mhd6gp {border-color:var(--ls-bad);color:var(--ls-bad);}.pill.neutral.svelte-mhd6gp {border-color:var(--ls-border);color:var(--ls-muted);}.inspect-card.svelte-mhd6gp {display:grid;gap:10px;}.badges.svelte-mhd6gp {display:flex;flex-wrap:wrap;gap:6px;}.kv-grid.svelte-mhd6gp {display:grid;gap:10px 14px;grid-template-columns:repeat(auto-fit, minmax(260px, 1fr));margin:0;}dt.svelte-mhd6gp {color:var(--ls-muted);font-size:0.78rem;font-weight:600;}dd.svelte-mhd6gp {font-size:0.85rem;margin:2px 0 0;}"
};
ms(["click"]);
// src/components/CacheTab.svelte
var hh = /* @__PURE__ */ n("<span class=\"pill warn svelte-1q0kc7b\"> </span>"), gh = /* @__PURE__ */ n("<span class=\"pill neutral svelte-1q0kc7b\"> </span> <!>", 1), _h = /* @__PURE__ */ n("<p class=\"empty svelte-1q0kc7b\">Loading cache inventory…</p>"), eg = /* @__PURE__ */ n("<p class=\"empty svelte-1q0kc7b\">No cached <code>.gguf</code> files found in this directory.</p>"), tg = /* @__PURE__ */ n("<span class=\"pill good svelte-1q0kc7b\">Active</span>"), ng = /* @__PURE__ */ n("<span class=\"pill neutral svelte-1q0kc7b\">Cached</span>"), rg = /* @__PURE__ */ n("<span class=\"muted-note svelte-1q0kc7b\">In use</span>"), ig = /* @__PURE__ */ n("<div class=\"confirm-row svelte-1q0kc7b\"><button type=\"button\" class=\"btn danger svelte-1q0kc7b\">Confirm Delete</button> <button type=\"button\" class=\"btn svelte-1q0kc7b\">Cancel</button></div>"), ag = /* @__PURE__ */ n("<button type=\"button\" class=\"btn svelte-1q0kc7b\">Delete</button>"), og = /* @__PURE__ */ n("<tr><td class=\"svelte-1q0kc7b\"><div class=\"filename svelte-1q0kc7b\"> </div> <div class=\"mono-sub svelte-1q0kc7b\"> </div></td><td class=\"nowrap svelte-1q0kc7b\"> </td><td class=\"nowrap svelte-1q0kc7b\"> </td><td class=\"nowrap svelte-1q0kc7b\"><!></td><td class=\"nowrap svelte-1q0kc7b\"><!></td></tr>"), sg = /* @__PURE__ */ n("<div class=\"table-wrap svelte-1q0kc7b\"><table class=\"svelte-1q0kc7b\"><thead><tr><th class=\"svelte-1q0kc7b\">Artifact</th><th class=\"svelte-1q0kc7b\">Size</th><th class=\"svelte-1q0kc7b\">Modified</th><th class=\"svelte-1q0kc7b\">Status</th><th class=\"svelte-1q0kc7b\">Action</th></tr></thead><tbody></tbody></table></div>"), cg = /* @__PURE__ */ n("<section class=\"panel svelte-1q0kc7b\" aria-label=\"Cached GGUF artifacts\"><div class=\"panel-hdr svelte-1q0kc7b\"><div class=\"svelte-1q0kc7b\"><h2 class=\"svelte-1q0kc7b\">NVMe Model Cache</h2> <p class=\"sub svelte-1q0kc7b\">Cached Hugging Face GGUF artifacts in <code> </code>. Active\n        registered models are protected from deletion.</p></div> <div class=\"hdr-right svelte-1q0kc7b\"><!> <button type=\"button\" class=\"btn svelte-1q0kc7b\">Refresh Cache</button></div></div> <!></section>"), lg = {
	hash: "svelte-1q0kc7b",
	code: ".panel.svelte-1q0kc7b {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius-lg);display:grid;gap:12px;padding:14px 16px;}.panel-hdr.svelte-1q0kc7b {align-items:flex-start;display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;}.panel-hdr.svelte-1q0kc7b > div:where(.svelte-1q0kc7b):first-child {flex:1 1 320px;min-width:0;}.hdr-right.svelte-1q0kc7b {align-items:center;display:flex;flex-wrap:wrap;gap:8px;}h2.svelte-1q0kc7b {font-size:1rem;font-weight:600;margin:0 0 2px;}.sub.svelte-1q0kc7b {color:var(--ls-muted);font-size:0.85rem;margin:0;}.table-wrap.svelte-1q0kc7b {overflow-x:auto;}table.svelte-1q0kc7b {border-collapse:collapse;font-size:0.85rem;min-width:560px;width:100%;}.nowrap.svelte-1q0kc7b {white-space:nowrap;}th.svelte-1q0kc7b,\n  td.svelte-1q0kc7b {border-bottom:1px solid var(--ls-border-soft);padding:8px 10px;text-align:left;vertical-align:top;}th.svelte-1q0kc7b {color:var(--ls-muted);font-size:0.78rem;font-weight:600;}.filename.svelte-1q0kc7b {font-weight:600;}.mono-sub.svelte-1q0kc7b {color:var(--ls-muted);font-family:monospace;font-size:0.78rem;word-break:break-all;}.confirm-row.svelte-1q0kc7b {display:flex;flex-wrap:wrap;gap:6px;}.btn.svelte-1q0kc7b {background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);cursor:pointer;font:inherit;font-size:0.78rem;font-weight:600;padding:4px 10px;}.btn.danger.svelte-1q0kc7b {border-color:var(--ls-bad);color:var(--ls-bad);}.btn.svelte-1q0kc7b:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}.btn.svelte-1q0kc7b:disabled {cursor:not-allowed;opacity:0.5;}.pill.svelte-1q0kc7b {border:1px solid var(--ls-border);border-radius:999px;display:inline-flex;font-size:0.78rem;font-weight:600;padding:2px 8px;white-space:nowrap;}.pill.good.svelte-1q0kc7b {border-color:var(--ls-good);color:var(--ls-good);}.pill.warn.svelte-1q0kc7b {border-color:var(--ls-warn);color:var(--ls-warn);}.pill.neutral.svelte-1q0kc7b {border-color:var(--ls-border);color:var(--ls-muted);}.muted-note.svelte-1q0kc7b,\n  .empty.svelte-1q0kc7b {color:var(--ls-muted);font-size:0.85rem;margin:0;}"
};
ms(["click"]);
// src/components/OverviewTab.svelte
var ug = /* @__PURE__ */ n("<p class=\"empty svelte-1hv0l4q\">No models registered yet. Add a <code>[[models]]</code> entry with <code>provider = \"layerstream\"</code> or use the Model Advisor tab to pick a quant.</p>"), dg = /* @__PURE__ */ n("<div class=\"mono-sub svelte-1hv0l4q\"> </div>"), fg = /* @__PURE__ */ n("<span class=\"pill good svelte-1hv0l4q\">Draft model</span>"), pg = /* @__PURE__ */ n("<span class=\"pill good svelte-1hv0l4q\">MTP + N-gram</span>"), mg = /* @__PURE__ */ n("<span class=\"pill neutral svelte-1hv0l4q\">N-gram</span>"), hg = /* @__PURE__ */ n("<tr><td class=\"svelte-1hv0l4q\"><div class=\"model-id svelte-1hv0l4q\"> </div> <!></td><td class=\"nowrap svelte-1hv0l4q\"><code> </code></td><td class=\"nowrap svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"><!></td></tr>"), gg = /* @__PURE__ */ n("<div class=\"table-wrap svelte-1hv0l4q\"><table class=\"svelte-1hv0l4q\"><thead><tr><th class=\"svelte-1hv0l4q\">Model ID</th><th class=\"svelte-1hv0l4q\">Architecture</th><th class=\"svelte-1hv0l4q\">Layers</th><th class=\"svelte-1hv0l4q\">Context</th><th class=\"svelte-1hv0l4q\">Size</th><th class=\"svelte-1hv0l4q\">Speculation</th></tr></thead><tbody></tbody></table></div>"), _g = /* @__PURE__ */ n("<section class=\"panel svelte-1hv0l4q\"><div class=\"panel-hdr svelte-1hv0l4q\"><div class=\"svelte-1hv0l4q\"><h2 class=\"svelte-1hv0l4q\">Registered Models</h2> <p class=\"sub svelte-1hv0l4q\">Models currently served over OpenAI-compatible HTTP with automatic idle eviction.</p></div> <div class=\"actions svelte-1hv0l4q\"><button type=\"button\" class=\"btn svelte-1hv0l4q\"> </button> <button type=\"button\"> </button></div></div> <!></section>"), e_ = /* @__PURE__ */ n("<div class=\"vram-meter svelte-1hv0l4q\"><div class=\"meter-labels svelte-1hv0l4q\"><span>GPU Memory</span> <span> <!></span></div> <div class=\"meter-track svelte-1hv0l4q\" role=\"progressbar\"><div class=\"meter-fill svelte-1hv0l4q\"></div></div></div>"), t_ = /* @__PURE__ */ n("<p class=\"sub svelte-1hv0l4q\">GPU acceleration is disabled for this session (CPU mode).</p>"), n_ = /* @__PURE__ */ n("<p class=\"sub svelte-1hv0l4q\">GPU VRAM: Not probed on this backend (integrated/UMA or driver sysfs unavailable).</p>"), r_ = /* @__PURE__ */ n("<div class=\"warn-text svelte-1hv0l4q\"> </div>"), i_ = /* @__PURE__ */ n("<tr><td class=\"svelte-1hv0l4q\"><div class=\"model-id svelte-1hv0l4q\"> </div> <!></td><td class=\"nowrap svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"><span> </span></td><td class=\"nowrap svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"><span> </span></td></tr>"), a_ = /* @__PURE__ */ n("<div class=\"table-wrap svelte-1hv0l4q\"><table class=\"svelte-1hv0l4q\"><thead><tr><th class=\"svelte-1hv0l4q\">Model</th><th class=\"svelte-1hv0l4q\">Size</th><th class=\"svelte-1hv0l4q\">Storage</th><th class=\"svelte-1hv0l4q\">O_DIRECT</th><th class=\"svelte-1hv0l4q\">Est. Floor</th><th class=\"svelte-1hv0l4q\">Verdict</th></tr></thead><tbody></tbody></table></div>"), o_ = /* @__PURE__ */ n("<section class=\"panel svelte-1hv0l4q\" aria-label=\"Preflight check report\"><div class=\"panel-hdr svelte-1hv0l4q\"><div class=\"svelte-1hv0l4q\"><h2 class=\"svelte-1hv0l4q\">Hardware &amp; Storage Preflight</h2> <p class=\"sub svelte-1hv0l4q\">Live GPU memory, NVMe O_DIRECT bandwidth, and per-model streaming verdicts.</p></div> <span class=\"pill neutral svelte-1hv0l4q\"> </span></div> <!> <!></section>"), s_ = /* @__PURE__ */ n("<button type=\"button\" class=\"copy-btn svelte-1hv0l4q\">Copy</button>"), c_ = /* @__PURE__ */ n("<section class=\"panel svelte-1hv0l4q\" aria-label=\"Runtime diagnostics\"><h2 class=\"svelte-1hv0l4q\">Runtime Diagnostics</h2> <dl class=\"kv-grid svelte-1hv0l4q\"><div><dt class=\"svelte-1hv0l4q\">OpenAI Endpoint</dt> <dd class=\"copy-row svelte-1hv0l4q\"><code> </code> <button type=\"button\" class=\"copy-btn svelte-1hv0l4q\">Copy</button></dd></div> <div><dt class=\"svelte-1hv0l4q\">Prometheus Metrics</dt> <dd class=\"copy-row svelte-1hv0l4q\"><code> </code> <!></dd></div> <div><dt class=\"svelte-1hv0l4q\">Cache Directory</dt> <dd class=\"svelte-1hv0l4q\"><code> </code></dd></div> <div><dt class=\"svelte-1hv0l4q\">I/O Configuration</dt> <dd class=\"svelte-1hv0l4q\"> </dd></div> <div><dt class=\"svelte-1hv0l4q\">Host Capabilities</dt> <dd class=\"svelte-1hv0l4q\"> </dd></div> <div><dt class=\"svelte-1hv0l4q\">Last Telemetry Update</dt> <dd class=\"svelte-1hv0l4q\"> </dd></div></dl></section>"), l_ = /* @__PURE__ */ n("<div class=\"overview svelte-1hv0l4q\"><!> <!> <!></div>"), u_ = {
	hash: "svelte-1hv0l4q",
	code: ".overview.svelte-1hv0l4q {display:grid;gap:14px;}.panel.svelte-1hv0l4q {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius-lg);display:grid;gap:12px;padding:14px 16px;}.panel-hdr.svelte-1hv0l4q {align-items:flex-start;display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;}.panel-hdr.svelte-1hv0l4q > div:where(.svelte-1hv0l4q) {flex:1 1 300px;min-width:0;}h2.svelte-1hv0l4q {font-size:1rem;font-weight:600;margin:0 0 2px;}.sub.svelte-1hv0l4q {color:var(--ls-muted);font-size:0.85rem;margin:0;}.actions.svelte-1hv0l4q {display:flex;flex-wrap:wrap;gap:8px;}.btn.svelte-1hv0l4q {background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);cursor:pointer;font:inherit;font-size:0.85rem;font-weight:600;padding:6px 12px;}.btn.primary.svelte-1hv0l4q {background:var(--ls-accent);border-color:var(--ls-accent);color:var(--ls-accent-ink);}.btn.svelte-1hv0l4q:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}.btn.svelte-1hv0l4q:disabled {cursor:not-allowed;opacity:0.6;}.btn.primary.svelte-1hv0l4q:disabled {background:var(--ls-panel-strong);border-color:var(--ls-border);color:var(--ls-muted);opacity:0.65;}.pill.svelte-1hv0l4q {border:1px solid var(--ls-border);border-radius:999px;display:inline-flex;font-size:0.78rem;font-weight:600;padding:2px 8px;white-space:nowrap;}.pill.good.svelte-1hv0l4q {border-color:var(--ls-good);color:var(--ls-good);}.pill.warn.svelte-1hv0l4q {border-color:var(--ls-warn);color:var(--ls-warn);}.pill.bad.svelte-1hv0l4q {border-color:var(--ls-bad);color:var(--ls-bad);}.pill.neutral.svelte-1hv0l4q {border-color:var(--ls-border);color:var(--ls-muted);}.table-wrap.svelte-1hv0l4q {overflow-x:auto;}table.svelte-1hv0l4q {border-collapse:collapse;font-size:0.85rem;min-width:560px;width:100%;}.nowrap.svelte-1hv0l4q {white-space:nowrap;}.copy-row.svelte-1hv0l4q {align-items:center;display:flex;flex-wrap:wrap;gap:6px;}.copy-btn.svelte-1hv0l4q {background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-muted);cursor:pointer;font:inherit;font-size:0.78rem;font-weight:600;padding:2px 6px;}.copy-btn.svelte-1hv0l4q:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}th.svelte-1hv0l4q,\n  td.svelte-1hv0l4q {border-bottom:1px solid var(--ls-border-soft);padding:8px 10px;text-align:left;vertical-align:top;}th.svelte-1hv0l4q {color:var(--ls-muted);font-size:0.78rem;font-weight:600;}.model-id.svelte-1hv0l4q {font-weight:600;}.mono-sub.svelte-1hv0l4q {color:var(--ls-muted);font-family:monospace;font-size:0.78rem;word-break:break-all;}.warn-text.svelte-1hv0l4q {color:var(--ls-warn);font-size:0.78rem;margin-top:2px;}.empty.svelte-1hv0l4q {color:var(--ls-muted);font-size:0.85rem;margin:0;}.vram-meter.svelte-1hv0l4q {display:grid;gap:6px;}.meter-labels.svelte-1hv0l4q {display:flex;font-size:0.85rem;justify-content:space-between;}.meter-track.svelte-1hv0l4q {background:var(--ls-panel-strong);border:1px solid var(--ls-border-soft);border-radius:999px;height:8px;overflow:hidden;}.meter-fill.svelte-1hv0l4q {background:var(--ls-accent);height:100%;width:var(--fill-pct, 0%);}.kv-grid.svelte-1hv0l4q {display:grid;gap:10px 14px;grid-template-columns:repeat(auto-fit, minmax(280px, 1fr));margin:0;}dt.svelte-1hv0l4q {color:var(--ls-muted);font-size:0.78rem;font-weight:600;}dd.svelte-1hv0l4q {font-size:0.85rem;margin:2px 0 0;word-break:break-all;}"
};
ms(["click"]);
// src/components/TuningTab.svelte
var d_ = /* @__PURE__ */ n("<span class=\"pill neutral svelte-xq9wng\"> </span>"), f_ = /* @__PURE__ */ n("Measured without saving (profile directory: <code> </code>).", 1), p_ = /* @__PURE__ */ n("· Saved to <code> </code>", 1), m_ = /* @__PURE__ */ n("Profile directory: <code> </code> <!>", 1), h_ = /* @__PURE__ */ n("<div class=\"notice warn svelte-xq9wng\" role=\"status\">One or more buffered candidates appeared OS page-cache influenced; O_DIRECT measurements\n          reflect true cold NVMe streaming throughput.</div>"), g_ = /* @__PURE__ */ n("<span class=\"pill good svelte-xq9wng\">Best</span>"), __ = /* @__PURE__ */ n("<span class=\"pill warn svelte-xq9wng\">Page-cache</span>"), e1 = /* @__PURE__ */ n("<span class=\"pill good svelte-xq9wng\">Cold I/O</span>"), t1 = /* @__PURE__ */ n("<tr><td class=\"nowrap svelte-xq9wng\"> <!></td><td class=\"nowrap svelte-xq9wng\"><span> </span></td><td class=\"nowrap svelte-xq9wng\"> </td><td class=\"nowrap svelte-xq9wng\"><strong> </strong></td><td class=\"nowrap svelte-xq9wng\"> </td><td class=\"nowrap svelte-xq9wng\"><!></td></tr>"), n1 = /* @__PURE__ */ n("<div class=\"table-wrap svelte-xq9wng\"><table class=\"svelte-xq9wng\"><thead><tr><th class=\"svelte-xq9wng\">Requested I/O</th><th class=\"svelte-xq9wng\">O_DIRECT Active</th><th class=\"svelte-xq9wng\">Threads</th><th class=\"svelte-xq9wng\">Throughput</th><th class=\"svelte-xq9wng\">Elapsed</th><th class=\"svelte-xq9wng\">Cache Flag</th></tr></thead><tbody></tbody></table></div>"), r1 = /* @__PURE__ */ n("<dl class=\"kv-grid svelte-xq9wng\"><div><dt class=\"svelte-xq9wng\">Best Throughput</dt> <dd class=\"svelte-xq9wng\"><strong> </strong></dd></div> <div><dt class=\"svelte-xq9wng\">Best I/O Mode</dt> <dd class=\"svelte-xq9wng\"> </dd></div> <div><dt class=\"svelte-xq9wng\">Best I/O Threads</dt> <dd class=\"svelte-xq9wng\"> </dd></div> <div><dt class=\"svelte-xq9wng\">Best n_batch</dt> <dd class=\"svelte-xq9wng\"> </dd></div></dl> <!>", 1), i1 = /* @__PURE__ */ n("<p class=\"empty svelte-xq9wng\">No saved tuning profile for <code> </code> yet. Run the I/O\n          benchmark above to measure and persist optimal streaming parameters.</p>"), a1 = /* @__PURE__ */ n("<section class=\"panel svelte-xq9wng\"><div class=\"panel-hdr svelte-xq9wng\"><div class=\"svelte-xq9wng\"><h2 class=\"svelte-xq9wng\"> </h2> <p class=\"sub svelte-xq9wng\"><!></p></div> <span> </span></div> <!> <!></section>"), o1 = /* @__PURE__ */ n("<div class=\"tuning svelte-xq9wng\"><section class=\"panel svelte-xq9wng\"><div class=\"panel-hdr svelte-xq9wng\"><div class=\"svelte-xq9wng\"><h2 class=\"svelte-xq9wng\">Quality-Preserving I/O Scheduling Benchmark</h2> <p class=\"sub svelte-xq9wng\">Sweeps <code>O_DIRECT</code> vs buffered reads and I/O thread counts to pick the fastest\n          streaming schedule for your host storage without altering model outputs.</p></div> <!></div> <form class=\"form svelte-xq9wng\"><div class=\"row svelte-xq9wng\"><label class=\"field svelte-xq9wng\"><span>Profile Override</span> <select class=\"svelte-xq9wng\"><option>auto</option><option>edge</option><option>balanced</option><option>performance</option></select></label> <label class=\"field grow svelte-xq9wng\"><span>Optional Local GGUF Path (defaults to probe file in cache_dir)</span> <input type=\"text\" placeholder=\"/path/to/model.gguf\" class=\"svelte-xq9wng\"/></label></div> <div class=\"actions svelte-xq9wng\"><label class=\"check svelte-xq9wng\"><input type=\"checkbox\" class=\"svelte-xq9wng\"/> <span>Dry run (do not persist profile)</span></label> <button type=\"submit\" class=\"btn primary svelte-xq9wng\"> </button></div></form></section> <!></div>"), s1 = {
	hash: "svelte-xq9wng",
	code: ".tuning.svelte-xq9wng {display:grid;gap:14px;}.panel.svelte-xq9wng {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius-lg);display:grid;gap:12px;padding:14px 16px;}.panel-hdr.svelte-xq9wng {align-items:flex-start;display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;}.panel-hdr.svelte-xq9wng > div:where(.svelte-xq9wng) {flex:1 1 320px;min-width:0;}h2.svelte-xq9wng {font-size:1rem;font-weight:600;margin:0 0 2px;}.sub.svelte-xq9wng {color:var(--ls-muted);font-size:0.85rem;margin:0;}.form.svelte-xq9wng {display:grid;gap:10px;}.row.svelte-xq9wng {display:flex;flex-wrap:wrap;gap:10px;}.field.svelte-xq9wng {display:grid;flex:1 1 180px;font-size:0.85rem;gap:4px;}.field.grow.svelte-xq9wng {flex:2 1 280px;}input[type=\"text\"].svelte-xq9wng,\n  select.svelte-xq9wng {background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);font:inherit;font-size:0.85rem;min-width:0;padding:6px 10px;}.actions.svelte-xq9wng {align-items:center;display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;}.check.svelte-xq9wng {align-items:center;display:flex;font-size:0.85rem;gap:6px;}.btn.svelte-xq9wng {background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);cursor:pointer;font:inherit;font-size:0.85rem;font-weight:600;padding:6px 12px;}.btn.primary.svelte-xq9wng {background:var(--ls-accent);border-color:var(--ls-accent);color:var(--ls-accent-ink);}input.svelte-xq9wng:focus-visible,\n  select.svelte-xq9wng:focus-visible,\n  .btn.svelte-xq9wng:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}.btn.svelte-xq9wng:disabled {cursor:not-allowed;opacity:0.6;}.btn.primary.svelte-xq9wng:disabled {background:var(--ls-panel-strong);border-color:var(--ls-border);color:var(--ls-muted);opacity:0.65;}.notice.warn.svelte-xq9wng {border:1px solid var(--ls-warn);border-radius:var(--ls-radius);color:var(--ls-warn);font-size:0.85rem;padding:8px 12px;}.kv-grid.svelte-xq9wng {display:grid;gap:10px;grid-template-columns:repeat(auto-fit, minmax(160px, 1fr));margin:0;}dt.svelte-xq9wng {color:var(--ls-muted);font-size:0.78rem;font-weight:600;}dd.svelte-xq9wng {font-size:0.9rem;margin:2px 0 0;}.table-wrap.svelte-xq9wng {overflow-x:auto;}table.svelte-xq9wng {border-collapse:collapse;font-size:0.85rem;min-width:560px;width:100%;}tr.winner.svelte-xq9wng td:where(.svelte-xq9wng) {background:var(--ls-panel-strong);}.nowrap.svelte-xq9wng {white-space:nowrap;}th.svelte-xq9wng,\n  td.svelte-xq9wng {border-bottom:1px solid var(--ls-border-soft);padding:8px 10px;text-align:left;}th.svelte-xq9wng {color:var(--ls-muted);font-size:0.78rem;font-weight:600;}.pill.svelte-xq9wng {border:1px solid var(--ls-border);border-radius:999px;display:inline-flex;font-size:0.78rem;font-weight:600;margin-left:6px;padding:2px 8px;white-space:nowrap;}.pill.good.svelte-xq9wng {border-color:var(--ls-good);color:var(--ls-good);}.pill.warn.svelte-xq9wng {border-color:var(--ls-warn);color:var(--ls-warn);}.pill.neutral.svelte-xq9wng {border-color:var(--ls-border);color:var(--ls-muted);}.empty.svelte-xq9wng {color:var(--ls-muted);font-size:0.85rem;margin:0;}"
}, 
// src/LayerStreamPage.svelte
c1 = /* @__PURE__ */ n("<span class=\"pill neutral svelte-troauh\"> </span> <span> </span>", 1), l1 = /* @__PURE__ */ n("Isolated worker <!>", 1), u1 = /* @__PURE__ */ n("<span class=\"pill good svelte-troauh\">Tuned</span>"), d1 = /* @__PURE__ */ n("<span class=\"pill neutral svelte-troauh\">Auto</span>"), f1 = /* @__PURE__ */ n("<span class=\"pill neutral svelte-troauh\"> </span>"), p1 = /* @__PURE__ */ n(" <!>", 1), m1 = /* @__PURE__ */ n("<div class=\"banner warn svelte-troauh\" role=\"status\"><div class=\"banner-body svelte-troauh\"><strong>Preparing models:</strong> <span class=\"banner-detail svelte-troauh\"> </span></div></div>"), h1 = /* @__PURE__ */ n("<div class=\"banner bad svelte-troauh\" role=\"alert\"><div class=\"banner-body svelte-troauh\"><strong>Preparation error:</strong> <span class=\"banner-detail svelte-troauh\"> </span></div></div>"), g1 = /* @__PURE__ */ n("<section class=\"cards svelte-troauh\" aria-label=\"LayerStream status summary\"><article class=\"card svelte-troauh\"><div class=\"card-hdr svelte-troauh\"><span class=\"label svelte-troauh\">Residency</span> <span> </span></div> <strong class=\"value svelte-troauh\"><!></strong> <span class=\"hint svelte-troauh\"><!></span></article> <article class=\"card svelte-troauh\"><div class=\"card-hdr svelte-troauh\"><span class=\"label svelte-troauh\">Hardware Profile</span> <!></div> <strong class=\"value svelte-troauh\"> </strong> <span class=\"hint svelte-troauh\"> </span></article> <article class=\"card svelte-troauh\"><div class=\"card-hdr svelte-troauh\"><span class=\"label svelte-troauh\">Last Inference</span> <!></div> <strong class=\"value svelte-troauh\"><!></strong> <span class=\"hint svelte-troauh\"><!></span></article> <article class=\"card svelte-troauh\"><div class=\"card-hdr svelte-troauh\"><span class=\"label svelte-troauh\">Models &amp; Budget</span> <span class=\"pill neutral svelte-troauh\"> </span></div> <strong class=\"value svelte-troauh\"> </strong> <span class=\"hint svelte-troauh\"> </span></article></section> <!> <!>", 1), _1 = /* @__PURE__ */ n("<button type=\"button\" role=\"tab\">Model Cache</button> <button type=\"button\" role=\"tab\">I/O Tuning</button>", 1), e0 = /* @__PURE__ */ n("<span class=\"banner-detail svelte-troauh\"> </span>"), t0 = /* @__PURE__ */ n("<div role=\"status\" aria-live=\"polite\"><div class=\"banner-body svelte-troauh\"><strong> </strong> <!></div> <button type=\"button\" class=\"dismiss svelte-troauh\" aria-label=\"Dismiss notification\">×</button></div>"), n0 = /* @__PURE__ */ n("<div class=\"loading svelte-troauh\">Loading LayerStream status…</div>"), r0 = /* @__PURE__ */ n("<main class=\"shell svelte-troauh\"><header class=\"topbar svelte-troauh\"><div class=\"title-block svelte-troauh\"><div class=\"title-row svelte-troauh\"><h1 class=\"svelte-troauh\"> </h1> <!></div> <p class=\"subtitle svelte-troauh\">Oversized dense &amp; MoE GGUF streaming from NVMe with 0 MB idle VRAM.</p></div> <div class=\"controls svelte-troauh\"><div class=\"mode-switch svelte-troauh\" role=\"group\" aria-label=\"Interface complexity\"><button type=\"button\">Simple</button> <button type=\"button\">Advanced</button></div> <button type=\"button\" class=\"btn svelte-troauh\">Refresh</button></div></header> <!> <div class=\"tabs svelte-troauh\" role=\"tablist\" aria-label=\"LayerStream sections\"><button type=\"button\" role=\"tab\">Overview</button> <button type=\"button\" role=\"tab\">Model Advisor</button> <!></div> <!> <!></main>"), i0 = {
	hash: "svelte-troauh",
	code: ".shell.svelte-troauh {background:var(--ls-bg);color:var(--ls-fg);display:grid;gap:14px;padding:16px;}.topbar.svelte-troauh {align-items:flex-start;display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;}.title-block.svelte-troauh {display:grid;gap:4px;}.title-row.svelte-troauh {align-items:center;display:flex;flex-wrap:wrap;gap:8px;}h1.svelte-troauh {font-size:1.25rem;font-weight:600;margin:0;}.subtitle.svelte-troauh {color:var(--ls-muted);font-size:0.85rem;margin:0;}.controls.svelte-troauh {align-items:center;display:flex;flex-wrap:wrap;gap:8px;}.mode-switch.svelte-troauh {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);display:inline-flex;padding:2px;}.seg.svelte-troauh {background:transparent;border:1px solid transparent;border-radius:var(--ls-radius);color:var(--ls-muted);cursor:pointer;font:inherit;font-size:0.78rem;font-weight:600;padding:4px 10px;}.seg.active.svelte-troauh {background:var(--ls-panel-strong);border-color:var(--ls-border);color:var(--ls-fg);}.btn.svelte-troauh {background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);cursor:pointer;font:inherit;font-size:0.85rem;font-weight:600;padding:6px 12px;}.cards.svelte-troauh {display:grid;gap:10px;grid-template-columns:repeat(auto-fit, minmax(210px, 1fr));}.card.svelte-troauh {align-content:start;background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius-lg);display:grid;gap:6px;padding:12px 14px;}.card-hdr.svelte-troauh {align-items:center;display:flex;gap:8px;justify-content:space-between;}.label.svelte-troauh {color:var(--ls-muted);font-size:0.78rem;font-weight:600;letter-spacing:0.03em;text-transform:uppercase;}.value.svelte-troauh {font-size:1rem;font-weight:600;}.hint.svelte-troauh {color:var(--ls-muted);font-size:0.78rem;}.tabs.svelte-troauh {border-bottom:1px solid var(--ls-border);display:flex;flex-wrap:wrap;gap:6px;padding-bottom:10px;}.tab.svelte-troauh {background:transparent;border:1px solid transparent;border-radius:var(--ls-radius);color:var(--ls-muted);cursor:pointer;font:inherit;font-size:0.85rem;font-weight:600;padding:6px 12px;}.tab.active.svelte-troauh {background:var(--ls-panel-strong);border-color:var(--ls-border);color:var(--ls-fg);}.seg.svelte-troauh:focus-visible,\n  .btn.svelte-troauh:focus-visible,\n  .tab.svelte-troauh:focus-visible,\n  .dismiss.svelte-troauh:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}.btn.svelte-troauh:disabled {cursor:not-allowed;opacity:0.5;}.pill.svelte-troauh {border:1px solid var(--ls-border);border-radius:999px;display:inline-flex;font-size:0.78rem;font-weight:600;padding:2px 8px;}.pill.good.svelte-troauh {border-color:var(--ls-good);color:var(--ls-good);}.pill.warn.svelte-troauh {border-color:var(--ls-warn);color:var(--ls-warn);}.pill.bad.svelte-troauh {border-color:var(--ls-bad);color:var(--ls-bad);}.pill.neutral.svelte-troauh {border-color:var(--ls-border);color:var(--ls-muted);}.banner.svelte-troauh {align-items:center;background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius);display:flex;font-size:0.85rem;gap:10px;justify-content:space-between;padding:10px 12px;}.banner.warn.svelte-troauh {border-color:var(--ls-warn);}.banner.bad.svelte-troauh {border-color:var(--ls-bad);}.banner-body.svelte-troauh {align-items:baseline;display:flex;flex-wrap:wrap;gap:4px 10px;}.banner-detail.svelte-troauh {color:var(--ls-muted);word-break:break-word;}.dismiss.svelte-troauh {background:transparent;border:0;color:var(--ls-muted);cursor:pointer;font:inherit;font-size:1rem;padding:0 4px;}.loading.svelte-troauh {color:var(--ls-muted);font-size:0.9rem;padding:16px 0;}"
};
function a0(e, t) {
	ct(t, !0), ip(e, i0);
	let n = /* @__PURE__ */ z(di(function() {
		try {
			return typeof window > "u" || !window.localStorage ? "simple" : window.localStorage.getItem("layerstream.ui.viewMode") === "advanced" ? "advanced" : "simple";
		} catch {
			return "simple";
		}
	}())), r = /* @__PURE__ */ z("overview"), i = /* @__PURE__ */ z(!0), a = /* @__PURE__ */ z(null), o = /* @__PURE__ */ z(null), s = /* @__PURE__ */ z(null), c = /* @__PURE__ */ z(null), l = /* @__PURE__ */ z(null), u = /* @__PURE__ */ z(null), d = /* @__PURE__ */ z(null), f = /* @__PURE__ */ z(null), p = !0, m = null, h = 0;
	function g(e) {
		B(n, di(e)), function(e) {
			try {
				if (typeof window > "u" || !window.localStorage) return;
				window.localStorage.setItem(nh, e);
			} catch {}
		}(e), e === "simple" && (J(r) === "cache" || J(r) === "tuning") && B(r, "overview"), e === "advanced" && (J(d) || y(), J(f) || b());
	}
	function _(e, n, r) {
		B(o, e === "good" ? null : {
			tone: e,
			title: n,
			detail: r
		}), t.host.notifications.show({
			title: n,
			description: r,
			tone: e === "good" ? "success" : e === "bad" ? "error" : "warning"
		});
	}
	async function v(e = !1) {
		if (e && (m !== null || document.hidden)) return;
		m?.abort();
		let n = new AbortController();
		m = n;
		try {
			let e = await lm(t.host, "status", {}, n.signal);
			if (!p || n.signal.aborted) return;
			B(s, e), h = 0, (J(o)?.title === "Refresh failed" || J(o)?.title === "Connection interrupted") && B(o, null);
		} catch (t) {
			if (!p || n.signal.aborted) return;
			e ? (h += 1) >= 2 && B(o, {
				tone: "warn",
				title: "Connection interrupted",
				detail: `Retrying automatically… (${um(t)})`
			}) : (h = 0, B(o, {
				tone: "bad",
				title: "Refresh failed",
				detail: um(t)
			}));
		} finally {
			m === n && (m = null), p && !n.signal.aborted && B(i, !1);
		}
	}
	async function y() {
		try {
			let e = await lm(t.host, "cache_list", {});
			return p && B(d, e), !0;
		} catch (e) {
			return p && _("bad", "Cache list failed", um(e)), !1;
		}
	}
	async function b() {
		try {
			let e = await lm(t.host, "tune", { mode: "inspect" });
			p && B(f, e);
		} catch (e) {
			p && _("bad", "Tuning inspect failed", um(e));
		}
	}
	async function x(e, t) {
		B(a, di(e)), B(o, null);
		try {
			await t();
		} catch (t) {
			_("bad", `${e} failed`, um(t));
		} finally {
			p && B(a, null);
		}
	}
	function S() {
		x("Unload worker", async () => {
			let e = await lm(t.host, "unload", {});
			await v(!1), _("good", e.unloaded ? "Worker evicted to 0 MB VRAM" : "Already idle at 0 MB VRAM");
		});
	}
	function C() {
		x("Preflight check", async () => {
			let e = await lm(t.host, "check", {});
			p && (B(c, e), _("good", "Preflight check complete", e.hardware_profile.label));
		});
	}
	function w(e) {
		x("Quant advisor", async () => {
			let n = await lm(t.host, "recommend", e);
			p && (B(l, n), _("good", `Ranked ${n.candidates.length} quant(s)`, `${n.repo_id}@${n.revision}`));
		});
	}
	function T(e) {
		x("Inspect GGUF", async () => {
			let n = await lm(t.host, "inspect", { spec: e });
			p && (B(u, n), _("good", "GGUF header inspected", n.summary_line ?? n.architecture));
		});
	}
	function E(e, t) {
		typeof navigator < "u" && navigator.clipboard?.writeText ? navigator.clipboard.writeText(t).then(() => _("good", `Copied ${e}`)).catch(() => _("warn", "Clipboard unavailable", t)) : _("warn", "Clipboard unavailable", t);
	}
	function D(e) {
		x("Delete cached model", async () => {
			let n = await lm(t.host, "cache_delete", { relative_path: e });
			if (p && J(d)) {
				let t = J(d).entries.filter((t) => t.relative_path !== e), n = t.reduce((e, t) => e + t.size_bytes, 0);
				B(d, {
					...J(d),
					entry_count: t.length,
					total_bytes: n,
					total_gib: n / 0x40000000,
					entries: t
				});
			}
			let r = await y();
			p && (r ? _("good", "Deleted cached model", `${n.deleted} (${hm(n.freed_gib)} freed)`) : _("warn", "Deleted cached model (refresh failed)", `${n.deleted} (${hm(n.freed_gib)} freed) — inventory may be stale`));
		});
	}
	function ee(e) {
		x("I/O benchmark", async () => {
			let n = await lm(t.host, "tune", e);
			p && (B(f, n), await v(!1), _("good", "I/O benchmark complete", n.saved_path ? `Saved profile to ${n.saved_path}` : "Dry run complete"));
		});
	}
	function te(e) {
		B(r, di(e)), e === "cache" && !J(d) ? y() : e === "tuning" && !J(f) && b();
	}
	(
	// node_modules/svelte/src/index-client.js
	function(e) {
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
				}()), rc && function(e) {
					throw Error("https://svelte.dev/e/effect_in_teardown");
				}({ rune: e });
			}
			var t = K.f;
			if (!G && t & 32 && ot !== null && !ot.i) {
				var n = ot;
				(n.e ??= []).push(e);
			} else return uo(e);
		}(() => {
			let t = td(e);
			if (typeof t == "function") return t;
		});
	})(() => {
		p = !0, v(!1), J(n) === "advanced" && (y(), b());
		let e = window.setInterval(() => {
			v(!0);
		}, 5e3);
		return () => {
			p = !1, window.clearInterval(e), m?.abort();
		};
	});
	var ne = r0();
	sd("visibilitychange", hi, function() {
		!document.hidden && p && v(!0);
	}), sd("storage", mi, function(e) {
		if (e.key !== "layerstream.ui.viewMode") return;
		let t = e.newValue === "advanced" ? "advanced" : "simple";
		B(n, di(t)), t === "simple" && (J(r) === "cache" || J(r) === "tuning") && B(r, "overview");
	});
	var re = V(ne), ie = V(re), O = V(ie), k = V(O), oe = H(k, !0), A = U(k, 2), se = (e) => {
		var t = c1(), n = ia(t), r = H(n), i = U(n, 2), a = H(i, !0);
		W((e, t) => {
			Z(r, `v${J(s).version ?? ""}`), ap(i, 1, e, "svelte-troauh"), Z(a, t);
		}, [() => of(["pill", fm(J(s).state)]), () => dm(J(s).state)]), X(e, t);
	};
	Q(A, (e) => {
		J(s) && e(se);
	}), N(O), de(2), N(ie);
	var ce = U(ie, 2), le = V(ce), j = V(le), M = U(j, 2);
	N(le);
	var ue = U(le, 2);
	N(ce), N(re);
	var fe = U(re, 2), pe = (e) => {
		var t = g1(), n = ia(t), r = V(n), i = V(r), a = U(V(i), 2), o = H(a, !0);
		N(i);
		var c = U(i, 2), l = V(c), u = (e) => {
			X(e, hd("GPU Worker Warm"));
		}, d = (e) => {
			X(e, hd("0 MB Idle VRAM"));
		};
		Q(l, (e) => {
			J(s).loaded ? e(u) : e(d, -1);
		}), N(c);
		var f = U(c, 2), p = V(f), m = (e) => {
			var t = l1(), n = U(ia(t)), r = (e) => {
				var t = hd();
				W(() => Z(t, `· PID ${J(s).worker_pid ?? ""}`)), X(e, t);
			}, i = (e) => {
				X(e, hd("· reaped"));
			};
			Q(n, (e) => {
				J(s).worker_pid ? e(r) : e(i, -1);
			}), X(e, t);
		}, h = (e) => {
			X(e, hd("In-process runtime"));
		};
		Q(p, (e) => {
			J(s).worker_isolated ? e(m) : e(h, -1);
		}), N(f), N(r);
		var g = U(r, 2), _ = V(g), v = U(V(_), 2), y = (e) => {
			X(e, u1());
		}, b = (e) => {
			X(e, d1());
		};
		Q(v, (e) => {
			J(s).tuned_profile_loaded ? e(y) : e(b, -1);
		}), N(_);
		var x = U(_, 2), S = H(x, !0), C = H(U(x, 2));
		N(g);
		var w = U(g, 2), T = V(w), E = U(V(T), 2), D = (e) => {
			var t = f1(), n = H(t, !0);
			W((e) => Z(n, e), [() => _m(J(s).telemetry.last_io_mib_s)]), X(e, t);
		};
		Q(E, (e) => {
			J(s).telemetry.last_io_mib_s > 0 && e(D);
		}), N(T);
		var ee = U(T, 2), te = V(ee), ne = (e) => {
			var t = hd();
			W((e) => Z(t, `${e ?? ""} tok/s`), [() => J(s).telemetry.last_decode_tok_s.toFixed(1)]), X(e, t);
		}, re = (e) => {
			X(e, hd("—"));
		};
		Q(te, (e) => {
			J(s).telemetry.last_decode_tok_s > 0 ? e(ne) : e(re, -1);
		}), N(ee);
		var ie = U(ee, 2), ae = V(ie), O = (e) => {
			var t = p1(), n = ia(t), r = U(n), i = (e) => {
				var t = hd();
				W(() => Z(t, `· ${J(s).telemetry.last_resident_layers ?? ""}/${J(s).telemetry.last_total_layers ?? ""} layers pinned`)), X(e, t);
			};
			Q(r, (e) => {
				J(s).telemetry.last_total_layers > 0 && e(i);
			}), W(() => Z(n, `${J(s).telemetry.last_model_id ?? ""} `)), X(e, t);
		}, k = (e) => {
			var t = hd();
			W(() => Z(t, `${J(s).telemetry.requests_total ?? ""} request${J(s).telemetry.requests_total === 1 ? "" : "s"} served`)), X(e, t);
		};
		Q(ae, (e) => {
			J(s).telemetry.last_model_id ? e(O) : e(k, -1);
		}), N(ie), N(w);
		var oe = U(w, 2), A = V(oe), se = H(U(V(A), 2));
		N(A);
		var ce = U(A, 2), le = H(ce), j = H(U(ce, 2));
		N(oe), N(n);
		var M = U(n, 2), ue = (e) => {
			var t = m1(), n = V(t), r = H(U(V(n), 2), !0);
			N(n), N(t), W(() => Z(r, J(s).loading_status)), X(e, t);
		};
		Q(M, (e) => {
			J(s).loading_status && e(ue);
		});
		var de = U(M, 2), fe = (e) => {
			var t = h1(), n = V(t), r = H(U(V(n), 2), !0);
			N(n), N(t), W(() => Z(r, J(s).loading_error)), X(e, t);
		};
		Q(de, (e) => {
			J(s).loading_error && e(fe);
		}), W((e, t, n) => {
			ap(a, 1, e, "svelte-troauh"), Z(o, t), Z(S, J(s).hardware_profile.label), Z(C, `${J(s).hardware_profile.backend ?? ""} · ${J(s).hardware_profile.topology ?? ""} · ${J(s).hardware_profile.storage ?? ""}`), Z(se, `KV ${J(s).kv_cache_type ?? ""}`), Z(le, `${J(s).models.length ?? ""} model${J(s).models.length === 1 ? "" : "s"}`), Z(j, `VRAM ${n ?? ""} · idle timeout ${J(s).idle_timeout_secs ?? ""}s`);
		}, [
			() => of(["pill", fm(J(s).state)]),
			() => dm(J(s).state),
			() => J(s).vram_budget_auto ? "auto" : gm(J(s).vram_budget_mb)
		]), X(e, t);
	};
	Q(fe, (e) => {
		J(s) && e(pe);
	});
	var me = U(fe, 2), he = V(me), ge = U(he, 2), _e = U(ge, 2), et = (e) => {
		var t = _1(), n = ia(t), i = U(n, 2);
		W(() => {
			nm(n, "aria-selected", J(r) === "cache"), ap(n, 1, of(["tab", J(r) === "cache" && "active"]), "svelte-troauh"), nm(i, "aria-selected", J(r) === "tuning"), ap(i, 1, of(["tab", J(r) === "tuning" && "active"]), "svelte-troauh");
		}), Y("click", n, () => te("cache")), Y("click", i, () => te("tuning")), X(e, t);
	};
	Q(_e, (e) => {
		J(n) === "advanced" && e(et);
	}), N(me);
	var tt = U(me, 2), nt = (e) => {
		var t = t0(), n = V(t), r = V(n), i = H(r, !0), a = U(r, 2), s = (e) => {
			var t = e0(), n = H(t, !0);
			W(() => Z(n, J(o).detail)), X(e, t);
		};
		Q(a, (e) => {
			J(o).detail && e(s);
		}), N(n);
		var c = U(n, 2);
		N(t), W(() => {
			ap(t, 1, of(["banner", J(o).tone]), "svelte-troauh"), Z(i, J(o).title);
		}), Y("click", c, () => B(o, null)), X(e, t);
	};
	Q(tt, (e) => {
		J(o) && e(nt);
	});
	var rt = U(tt, 2), it = (e) => {
		X(e, n0());
	}, P = (e) => {
		(function(e, t) {
			ct(t, !0), ip(e, u_);
			let n = /* @__PURE__ */ ht(() => {
				if (!t.check || t.check.gpu_total_mib == null || t.check.gpu_total_mib <= 0 || t.check.gpu_free_mib == null) return null;
				let e = Math.max(0, t.check.gpu_total_mib - t.check.gpu_free_mib);
				return Math.min(100, Math.round(e / t.check.gpu_total_mib * 100));
			}), r = /* @__PURE__ */ ht(() => t.status ? function(e) {
				let t = e.replace(/\/+$/, "");
				return t.endsWith("/v1") ? `${t.slice(0, -3)}/metrics` : `${t}/metrics`;
			}(t.status.endpoint_url) : null);
			var i = l_(), a = V(i), o = (e) => {
				var n = _g(), r = V(n), i = U(V(r), 2), a = V(i), o = H(a, !0), s = U(a, 2), c = H(s, !0);
				N(i), N(r);
				var l = U(r, 2), u = (e) => {
					X(e, ug());
				}, d = (e) => {
					var n = gg(), r = V(n), i = U(V(r));
					_f(i, 21, () => t.status.models, (e) => e.id, (e, n) => {
						var r = hg(), i = V(r), a = V(i), o = H(a, !0), s = U(a, 2), c = (e) => {
							var t = dg(), r = H(t, !0);
							W(() => Z(r, J(n).path)), X(e, t);
						};
						Q(s, (e) => {
							t.viewMode === "advanced" && e(c);
						}), N(i);
						var l = U(i), u = H(V(l), !0);
						N(l);
						var d = U(l), f = H(d, !0), p = U(d), m = H(p, !0), h = U(p), g = H(h, !0), _ = U(h), v = V(_), y = (e) => {
							X(e, fg());
						}, b = (e) => {
							X(e, pg());
						}, x = (e) => {
							X(e, mg());
						};
						Q(v, (e) => {
							J(n).has_draft ? e(y) : J(n).has_mtp ? e(b, 1) : e(x, -1);
						}), N(_), N(r), W((e) => {
							Z(o, J(n).id), Z(u, J(n).architecture), Z(f, J(n).n_layers), Z(m, J(n).context_length ?? "—"), Z(g, e);
						}, [() => hm(J(n).file_gib)]), X(e, r);
					}), N(i), N(r), N(n), X(e, n);
				};
				Q(l, (e) => {
					t.status.models.length === 0 ? e(u) : e(d, -1);
				}), N(n), W(() => {
					$(a, "disabled", t.busyOp !== null), Z(o, t.busyOp === "Preflight check" ? "Probing…" : "Run Preflight Check"), ap(s, 1, of(["btn", t.status.loaded && "primary"]), "svelte-1hv0l4q"), $(s, "disabled", t.busyOp !== null || !t.status.loaded), Z(c, t.busyOp === "Unload worker" ? "Unloading…" : "Unload to 0 MB VRAM");
				}), Y("click", a, function(...e) {
					t.onRunCheck?.apply(this, e);
				}), Y("click", s, function(...e) {
					t.onUnload?.apply(this, e);
				}), X(e, n);
			};
			Q(a, (e) => {
				t.status && e(o);
			});
			var s = U(a, 2), c = (e) => {
				var r = o_(), i = V(r), a = H(U(V(i), 2));
				N(i);
				var o = U(i, 2), s = (e) => {
					var r = e_(), i = V(r), a = U(V(i), 2), o = V(a), s = U(o), c = (e) => {
						var t = hd();
						W(() => Z(t, `(${J(n) ?? ""}% used)`)), X(e, t);
					};
					Q(s, (e) => {
						J(n) !== null && e(c);
					}), N(a), N(i);
					var l = U(i, 2);
					nm(l, "aria-valuemin", 0), nm(l, "aria-valuemax", 100);
					var u = V(l);
					let d;
					N(l), N(r), W((e, t) => {
						Z(o, `${e ?? ""} free of ${t ?? ""} `), nm(l, "aria-valuenow", J(n) ?? 0), d = sp(u, "", d, { "--fill-pct": `${J(n) ?? 0}%` });
					}, [() => gm(t.check.gpu_free_mib), () => gm(t.check.gpu_total_mib)]), X(e, r);
				}, c = (e) => {
					X(e, t_());
				}, l = (e) => {
					X(e, n_());
				};
				Q(o, (e) => {
					t.check.use_gpu && t.check.gpu_total_mib != null && t.check.gpu_free_mib != null ? e(s) : t.check.use_gpu ? e(l, -1) : e(c, 1);
				});
				var u = U(o, 2), d = (e) => {
					var n = a_(), r = V(n), i = U(V(r));
					_f(i, 21, () => t.check.models, (e) => e.id, (e, t) => {
						var n = i_(), r = V(n), i = V(r), a = H(i, !0), o = U(i, 2), s = (e) => {
							var n = r_(), r = H(n, !0);
							W(() => Z(r, J(t).warning)), X(e, n);
						};
						Q(o, (e) => {
							J(t).warning && e(s);
						}), N(r);
						var c = U(r), l = H(c, !0), u = U(c), d = H(u, !0), f = U(u), p = V(f), m = H(p, !0);
						N(f);
						var h = U(f), g = H(h, !0), _ = U(h), v = V(_), y = H(v, !0);
						N(_), N(n), W((e, n, r, i, o) => {
							Z(a, J(t).id), Z(l, e), Z(d, n), ap(p, 1, of(["pill", J(t).direct_io ? "good" : "warn"]), "svelte-1hv0l4q"), Z(m, J(t).direct_io ? "Active" : "Buffered"), Z(g, r), ap(v, 1, i, "svelte-1hv0l4q"), Z(y, o);
						}, [
							() => hm(J(t).size_gib),
							() => _m(J(t).storage_mib_s),
							() => J(t).fits_in_vram ? "Full VRAM" : J(t).est_base_tps > 0 ? `${J(t).est_base_tps.toFixed(2)} tok/s` : "—",
							() => of(["pill", mm(J(t).verdict)]),
							() => pm(J(t).verdict)
						]), X(e, n);
					}), N(i), N(r), N(n), X(e, n);
				};
				Q(u, (e) => {
					t.check.models.length > 0 && e(d);
				}), N(r), W((e) => Z(a, `Cache I/O: ${e ?? ""}`), [() => _m(t.check.cache_storage_mib_s)]), X(e, r);
			};
			Q(s, (e) => {
				t.check && e(c);
			});
			var l = U(s, 2), u = (e) => {
				var n = c_(), i = U(V(n), 2), a = V(i), o = U(V(a), 2), s = V(o), c = H(s, !0), l = U(s, 2);
				N(o), N(a);
				var u = U(a, 2), d = U(V(u), 2), f = V(d), p = H(f, !0), m = U(f, 2), h = (e) => {
					var n = s_();
					Y("click", n, () => t.onCopySnippet("Prometheus /metrics URL", J(r))), X(e, n);
				};
				Q(m, (e) => {
					J(r) && e(h);
				}), N(d), N(u);
				var g = U(u, 2), _ = U(V(g), 2), v = H(V(_), !0);
				N(_), N(g);
				var y = U(g, 2), b = H(U(V(y), 2));
				N(y);
				var x = U(y, 2), S = H(U(V(x), 2));
				N(x);
				var C = U(x, 2), w = H(U(V(C), 2), !0);
				N(C), N(i), N(n), W((e) => {
					Z(c, t.status.endpoint_url), Z(p, J(r)), Z(v, t.status.cache_dir), Z(b, `O_DIRECT ${t.status.prefer_direct_io ? "preferred" : "off"} · threads ${t.status.io_threads ?? t.status.hardware_profile.recommended_io_threads ?? ""}`), Z(S, `model_assets=${t.status.negotiated_capabilities.model_assets ? "yes" : "no"} ·
            plugin_status=${t.status.negotiated_capabilities.plugin_status ? "yes" : "no"}`), Z(w, e);
				}, [() => eh(t.status.telemetry.last_updated_unix_secs)]), Y("click", l, () => t.onCopySnippet("OpenAI endpoint URL", t.status.endpoint_url)), X(e, n);
			};
			Q(l, (e) => {
				t.status && t.viewMode === "advanced" && e(u);
			}), N(i), X(e, i), lt();
		})(e, {
			get status() {
				return J(s);
			},
			get check() {
				return J(c);
			},
			get viewMode() {
				return J(n);
			},
			get busyOp() {
				return J(a);
			},
			onUnload: S,
			onRunCheck: C,
			onCopySnippet: E
		});
	}, at = (e) => {
		(function(e, t) {
			ct(t, !0), ip(e, mh);
			let n = /* @__PURE__ */ z(""), r = /* @__PURE__ */ z(""), i = /* @__PURE__ */ z(null), a = /* @__PURE__ */ z(null), o = /* @__PURE__ */ z(!1), s = /* @__PURE__ */ z(""), c = [
				"Qwen/Qwen2.5-14B-Instruct-GGUF",
				"unsloth/Qwen3-30B-A3B-GGUF",
				"bartowski/Llama-3.3-70B-Instruct-GGUF"
			];
			var l = ph(), u = V(l), d = U(V(u), 4), f = V(d), p = V(f), m = U(V(p), 2);
			_p(m), N(p);
			var h = U(p, 2), g = U(V(h), 2);
			_p(g), N(h), N(f);
			var _ = U(f, 2);
			_f(U(V(_), 2), 16, () => c, (e) => e, (e, t) => {
				var i = rh(), a = H(i, !0);
				W(() => Z(a, t)), Y("click", i, () => function(e) {
					B(n, di(e)), B(r, "");
				}(t)), X(e, i);
			}), N(_);
			var v = U(_, 2), y = V(v), b = U(V(y), 2);
			_p(b), N(y);
			var x = U(y, 2), S = U(V(x), 2);
			_p(S), N(x), N(v);
			var C = U(v, 2), w = V(C), T = V(w);
			_p(T), de(2), N(w);
			var E = U(w, 2), D = H(E, !0);
			N(C), N(d);
			var ee = U(d, 2), te = (e) => {
				var n = sh(), r = ia(n), i = V(r), a = H(V(i));
				N(i);
				var o = U(i, 2), c = V(o), l = U(c), u = (e) => {
					var t = hd();
					t.nodeValue = " (default — override above)", X(e, t);
				};
				Q(l, (e) => {
					t.recommendation.vram_fallback && e(u);
				}), N(o);
				var d = U(o, 2), f = H(d), p = H(U(d, 2));
				N(r);
				var m = U(r, 2), h = (e) => {
					var n = ih(), r = H(U(V(n), 2), !0);
					N(n), W(() => Z(r, t.recommendation.header_peek)), X(e, n);
				};
				Q(m, (e) => {
					t.recommendation.header_peek && e(h);
				});
				var g = U(m, 2), _ = V(g), v = U(V(_));
				_f(v, 21, () => t.recommendation.candidates, (e) => e.hf_uri, (e, n) => {
					var r = oh(), i = V(r), a = V(i), o = V(a), c = H(o, !0), l = U(o, 2), u = (e) => {
						X(e, ah());
					};
					Q(l, (e) => {
						J(n).recommended && e(u);
					}), N(a);
					var d = U(a, 2), f = V(d), p = U(f), m = (e) => {
						var t = hd();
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
					var E = U(S), D = V(E), ee = H(D, !0);
					N(E);
					var te = U(E), ne = V(te), re = V(ne), ie = U(re, 2);
					N(ne), N(te), N(r), W((e, i, a, o, s, l) => {
						ap(r, 1, of({ recommended: J(n).recommended }), "svelte-mhd6gp"), Z(c, J(n).candidate.quant), Z(f, `${J(n).candidate.primary_file ?? ""} `), Z(g, e), b = sp(y, "", b, { "--pct": i }), Z(x, `${J(n).pinned_pct ?? ""}% VRAM · ${100 - J(n).pinned_pct}% NVMe`), Z(w, `${a ?? ""}–${o ?? ""} tok/s`), Z(T, `load ~${s ?? ""}s`), ap(D, 1, l, "svelte-mhd6gp"), Z(ee, J(n).verdict), $(ie, "disabled", t.busyOp !== null);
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
						() => of(["pill", function(e) {
							let t = e.trim().toUpperCase();
							return t === "RESIDENT" || t === "GOOD" || t.includes("VRAM") || t.includes("FIT") || t.includes("HYBRID") ? "good" : t === "VERY_SLOW" || t === "TOO_SLOW_DISK" || t.includes("TOO SLOW") || t.includes("TOO_SLOW") || t.includes("OOM") ? "bad" : t === "SLOW" || t.includes("HEAVY") || t.includes("STREAM") || t.includes("WARN") ? "warn" : "neutral";
						}(J(n).verdict)])
					]), Y("click", re, () => t.onCopySnippet("Mesh [[models]] snippet", function(e, t, n) {
						let r = [
							"[[models]]",
							`model = "${e}"`,
							"provider = \"layerstream\"",
							`variant = "${n.candidate.primary_file}"`
						], i = t.trim();
						return i && i !== "main" && (r.push("[models.source]"), r.push(`revision = "${i}"`)), r.join("\n");
					}(t.recommendation.repo_id, t.recommendation.revision, J(n)))), Y("click", ie, () => function(e) {
						B(s, di(e.hf_uri)), t.onInspect(e.hf_uri);
					}(J(n))), X(e, r);
				}), N(v), N(_), N(g), W((e, n) => {
					Z(a, `${t.recommendation.repo_id ?? ""}@${t.recommendation.revision ?? ""}`), Z(c, `VRAM: ${e ?? ""} GiB`), Z(f, `Storage: ${n ?? ""}`), Z(p, `Draft: ${t.recommendation.draft_enabled ? "enabled" : "off"}`);
				}, [() => t.recommendation.free_vram_gib.toFixed(1), () => _m(t.recommendation.storage_mib_s)]), X(e, n);
			};
			Q(ee, (e) => {
				t.recommendation && e(te);
			}), N(u);
			var ne = U(u, 2), re = U(V(ne), 4), ie = V(re);
			_p(ie);
			var ae = U(ie, 2), O = H(ae, !0);
			N(re);
			var k = U(re, 2), oe = (e) => {
				var n = fh(), r = V(n), i = V(r), a = H(i), o = U(i, 2), s = H(o), c = U(o, 2), l = (e) => {
					var n = ch(), r = V(n), i = U(r), a = (e) => {
						var n = hd();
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
					var n = lh(), r = H(n);
					W(() => Z(r, `MTP ${t.inspection.mtp_layers ?? ""} heads (self-speculation)`)), X(e, n);
				};
				Q(u, (e) => {
					t.inspection.has_mtp && e(d);
				});
				var f = U(u, 2), p = (e) => {
					X(e, uh());
				};
				Q(f, (e) => {
					t.inspection.is_hybrid_ssm && e(p);
				}), N(r);
				var m = U(r, 2), h = (e) => {
					var n = dh(), r = H(V(n), !0);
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
				var D = U(T, 2), ee = H(U(V(D), 2), !0);
				N(D), N(g), N(n), W(() => {
					Z(a, `arch: ${t.inspection.architecture ?? ""}`), Z(s, `GGUF v${t.inspection.gguf_version ?? ""}`), Z(v, t.inspection.name ?? "—"), Z(b, t.inspection.block_count ?? "—"), Z(S, t.inspection.context_length ?? "—"), Z(w, t.inspection.embedding_length ?? "—"), Z(E, `${t.inspection.tensor_count ?? ""} / ${t.inspection.kv_count ?? ""}`), Z(ee, t.inspection.has_mtp ? "Built-in MTP ready" : "Recommended for faster streaming");
				}), X(e, n);
			};
			Q(k, (e) => {
				t.inspection && e(oe);
			}), N(ne), N(l), W((e, n) => {
				$(E, "disabled", e), Z(D, t.busyOp === "Quant advisor" ? "Analyzing repo…" : "Recommend Quants"), $(ae, "disabled", n), Z(O, t.busyOp === "Inspect GGUF" ? "Inspecting…" : "Inspect Header");
			}, [() => t.busyOp !== null || !J(n).trim(), () => t.busyOp !== null || !J(s).trim()]), sd("submit", d, function(e) {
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
			}), am(m, () => J(n), (e) => B(n, e)), am(g, () => J(r), (e) => B(r, e)), am(b, () => J(i), (e) => B(i, e)), am(S, () => J(a), (e) => B(a, e)), om(T, () => J(o), (e) => B(o, e)), sd("submit", re, function(e) {
				e.preventDefault();
				let n = J(s).trim();
				n && t.onInspect(n);
			}), am(ie, () => J(s), (e) => B(s, e)), X(e, l), lt();
		})(e, {
			get recommendation() {
				return J(l);
			},
			get inspection() {
				return J(u);
			},
			get busyOp() {
				return J(a);
			},
			onRecommend: w,
			onInspect: T,
			onCopySnippet: E
		});
	}, st = (e) => {
		(function(e, t) {
			ct(t, !0), ip(e, lg);
			let n = /* @__PURE__ */ z(null), r = /* @__PURE__ */ ht(() => t.cache ? t.cache.entries.filter((e) => !e.active).reduce((e, t) => e + t.size_gib, 0) : 0);
			var i = cg(), a = V(i), o = V(a), s = U(V(o), 2), c = H(U(V(s)), !0);
			de(), N(s), N(o);
			var l = U(o, 2), u = V(l), d = (e) => {
				var n = gh(), i = ia(n), a = H(i), o = U(i, 2), s = (e) => {
					var t = hh(), n = H(t);
					W((e) => Z(n, `${e ?? ""} reclaimable`), [() => hm(J(r))]), X(e, t);
				};
				Q(o, (e) => {
					J(r) > .01 && e(s);
				}), W((e) => Z(a, `${t.cache.entry_count ?? ""} file${t.cache.entry_count === 1 ? "" : "s"} · ${e ?? ""}`), [() => hm(t.cache.total_gib)]), X(e, n);
			};
			Q(u, (e) => {
				t.cache && e(d);
			});
			var f = U(u, 2);
			N(l), N(a);
			var p = U(a, 2), m = (e) => {
				X(e, _h());
			}, h = (e) => {
				X(e, eg());
			}, g = (e) => {
				var r = sg(), i = V(r), a = U(V(i));
				_f(a, 21, () => t.cache.entries, (e) => e.relative_path, (e, r) => {
					var i = og(), a = V(i), o = V(a), s = H(o, !0), c = H(U(o, 2), !0);
					N(a);
					var l = U(a), u = H(l, !0), d = U(l), f = H(d, !0), p = U(d), m = V(p), h = (e) => {
						X(e, tg());
					}, g = (e) => {
						X(e, ng());
					};
					Q(m, (e) => {
						J(r).active ? e(h) : e(g, -1);
					}), N(p);
					var _ = U(p), v = V(_), y = (e) => {
						X(e, rg());
					}, b = (e) => {
						var i = ig(), a = V(i), o = U(a, 2);
						N(i), W(() => {
							$(a, "disabled", t.busyOp !== null), $(o, "disabled", t.busyOp !== null);
						}), Y("click", a, () => function(e) {
							B(n, null), t.onDeleteCache(e);
						}(J(r).relative_path)), Y("click", o, () => B(n, null)), X(e, i);
					}, x = (e) => {
						var i = ag();
						W(() => $(i, "disabled", t.busyOp !== null)), Y("click", i, () => function(e) {
							B(n, di(e));
						}(J(r).relative_path)), X(e, i);
					};
					Q(v, (e) => {
						J(r).active ? e(y) : J(n) === J(r).relative_path ? e(b, 1) : e(x, -1);
					}), N(_), N(i), W((e, t) => {
						Z(s, J(r).filename), Z(c, J(r).relative_path), Z(u, e), Z(f, t);
					}, [() => hm(J(r).size_gib), () => eh(J(r).modified_unix_secs)]), X(e, i);
				}), N(a), N(i), N(r), X(e, r);
			};
			Q(p, (e) => {
				t.cache ? t.cache.entries.length === 0 ? e(h, 1) : e(g, -1) : e(m);
			}), N(i), W(() => {
				Z(c, t.cache?.cache_dir ?? "…"), $(f, "disabled", t.busyOp !== null);
			}), Y("click", f, function(...e) {
				t.onRefreshCache?.apply(this, e);
			}), X(e, i), lt();
		})(e, {
			get cache() {
				return J(d);
			},
			get busyOp() {
				return J(a);
			},
			onRefreshCache: () => void y(),
			onDeleteCache: D
		});
	}, ut = (e) => {
		(function(e, t) {
			ct(t, !0), ip(e, s1);
			let n = /* @__PURE__ */ z("auto"), r = /* @__PURE__ */ z(""), i = /* @__PURE__ */ z(!1), a = /* @__PURE__ */ ht(() => t.tune?.profile?.candidates.some((e) => e.cache_influenced) ?? !1), o = /* @__PURE__ */ ht(() => !!(t.tune && t.tune.mode === "run" && !t.tune.saved_path && t.tune.profile));
			function s(e) {
				let n = t.tune?.profile;
				return n != null && e.prefer_direct_io === n.best_prefer_direct_io && e.io_threads === n.best_io_threads;
			}
			var c = o1(), l = V(c), u = V(l), d = U(V(u), 2), f = (e) => {
				var n = d_(), r = H(n);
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
			b.value = b.__value = "performance", N(g), up(g), N(h);
			var x = U(h, 2), S = U(V(x), 2);
			_p(S), N(x), N(m);
			var C = U(m, 2), w = V(C), T = V(w);
			_p(T), de(2), N(w);
			var E = U(w, 2), D = H(E, !0);
			N(C), N(p), N(l);
			var ee = U(l, 2), te = (e) => {
				var n = a1(), r = V(n), i = V(r), c = V(i), l = H(c, !0), u = U(c, 2), d = V(u), f = (e) => {
					var n = f_(), r = H(U(ia(n)), !0);
					de(), W(() => Z(r, t.tune.tuning_dir)), X(e, n);
				}, p = (e) => {
					var n = m_(), r = U(ia(n)), i = H(r, !0), a = U(r, 2), o = (e) => {
						var n = p_(), r = H(U(ia(n)), !0);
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
					X(e, h_());
				};
				Q(g, (e) => {
					J(a) && e(_);
				});
				var v = U(g, 2), y = (e) => {
					var n = r1(), r = ia(n), i = V(r), a = U(V(i), 2), o = H(V(a), !0);
					N(a), N(i);
					var c = U(i, 2), l = H(U(V(c), 2), !0);
					N(c);
					var u = U(c, 2), d = H(U(V(u), 2), !0);
					N(u);
					var f = U(u, 2), p = H(U(V(f), 2), !0);
					N(f), N(r);
					var m = U(r, 2), h = (e) => {
						var n = n1(), r = V(n), i = U(V(r));
						_f(i, 21, () => t.tune.profile.candidates, (e) => `${e.prefer_direct_io}-${e.io_threads}`, (e, t) => {
							var n = t1(), r = V(n), i = V(r), a = U(i), o = (e) => {
								X(e, g_());
							}, c = /* @__PURE__ */ ht(() => s(J(t)));
							Q(a, (e) => {
								J(c) && e(o);
							}), N(r);
							var l = U(r), u = V(l), d = H(u, !0);
							N(l);
							var f = U(l), p = H(f, !0), m = U(f), h = H(V(m), !0);
							N(m);
							var g = U(m), _ = H(g), v = U(g), y = V(v), b = (e) => {
								X(e, __());
							}, x = (e) => {
								X(e, e1());
							};
							Q(y, (e) => {
								J(t).cache_influenced ? e(b) : e(x, -1);
							}), N(v), N(n), W((e, r) => {
								ap(n, 1, e, "svelte-xq9wng"), Z(i, `${J(t).prefer_direct_io ? "O_DIRECT" : "Buffered"} `), ap(u, 1, of(["pill", J(t).direct_io_active ? "good" : "neutral"]), "svelte-xq9wng"), Z(d, J(t).direct_io_active ? "Yes" : "No"), Z(p, J(t).io_threads), Z(h, r), Z(_, `${J(t).elapsed_ms ?? ""} ms`);
							}, [() => of({ winner: s(J(t)) }), () => _m(J(t).measured_mib_per_s)]), X(e, n);
						}), N(i), N(r), N(n), X(e, n);
					};
					Q(m, (e) => {
						t.tune.profile.candidates.length > 0 && e(h);
					}), W((e) => {
						Z(o, e), Z(l, t.tune.profile.best_prefer_direct_io ? "O_DIRECT" : "Buffered pread"), Z(d, t.tune.profile.best_io_threads), Z(p, t.tune.profile.best_n_batch);
					}, [() => _m(t.tune.profile.measured_mib_per_s)]), X(e, n);
				}, b = (e) => {
					var n = i1(), r = H(U(V(n)), !0);
					de(), N(n), W(() => Z(r, t.tune.hardware_profile.label)), X(e, n);
				};
				Q(v, (e) => {
					t.tune.profile ? e(y) : e(b, -1);
				}), N(n), W(() => {
					Z(l, J(o) ? "Unsaved Benchmark Result (Dry Run)" : "Saved Hardware Tuning Profile"), ap(m, 1, of(["pill", J(o) ? "warn" : t.tune.profile ? "good" : "neutral"]), "svelte-xq9wng"), Z(h, J(o) ? "Dry Run" : t.tune.profile ? "Tuned" : "Using Heuristics");
				}), X(e, n);
			};
			Q(ee, (e) => {
				t.tune && e(te);
			}), N(c), W(() => {
				$(E, "disabled", t.busyOp !== null), Z(D, t.busyOp === "I/O benchmark" ? "Running Sweep…" : "Run I/O Benchmark");
			}), sd("submit", p, function(e) {
				e.preventDefault(), t.onRunTune({
					mode: "run",
					profile: J(n),
					model: J(r).trim() || void 0,
					no_save: J(i)
				});
			}), dp(g, () => J(n), (e) => B(n, g.multiple ? function(e, t) {
				if (ae(e) && t.some((e) => typeof e == "object" && !!e)) {
					var n = /* @__PURE__ */ new Map();
					for (var r of e) {
						var i = fi(r);
						i !== r && n.set(i, r);
					}
					for (var a = 0; a < t.length; a++) t[a] = n.get(t[a]) ?? t[a];
				}
				return di(t);
			}(J(n), e) : e)), am(S, () => J(r), (e) => B(r, e)), om(T, () => J(i), (e) => B(i, e)), X(e, c), lt();
		})(e, {
			get tune() {
				return J(f);
			},
			get busyOp() {
				return J(a);
			},
			onRunTune: ee
		});
	};
	Q(rt, (e) => {
		J(i) && !J(s) ? e(it) : J(r) === "overview" ? e(P, 1) : J(r) === "advisor" ? e(at, 2) : J(r) === "cache" ? e(st, 3) : e(ut, -1);
	}), N(ne), W((e) => {
		sp(ne, e), Z(oe, t.page.label || "LayerStream"), ap(j, 1, of(["seg", J(n) === "simple" && "active"]), "svelte-troauh"), nm(j, "aria-pressed", J(n) === "simple"), ap(M, 1, of(["seg", J(n) === "advanced" && "active"]), "svelte-troauh"), nm(M, "aria-pressed", J(n) === "advanced"), $(ue, "disabled", J(a) !== null), nm(he, "aria-selected", J(r) === "overview"), ap(he, 1, of(["tab", J(r) === "overview" && "active"]), "svelte-troauh"), nm(ge, "aria-selected", J(r) === "advisor"), ap(ge, 1, of(["tab", J(r) === "advisor" && "active"]), "svelte-troauh");
	}, [() => th(t.host.appearance)]), Y("click", j, () => g("simple")), Y("click", M, () => g("advanced")), Y("click", ue, () => v(!1)), Y("click", he, () => te("overview")), Y("click", ge, () => te("advisor")), X(e, ne), lt();
}
ms(["click"]);
// node_modules/svelte/src/reactivity/set.js
var o0 = [
	"forEach",
	"isDisjointFrom",
	"isSubsetOf",
	"isSupersetOf"
], s0 = [
	"difference",
	"intersection",
	"symmetricDifference",
	"union"
], c0 = !1, l0 = class e extends Set {
	#e = /* @__PURE__ */ new Map();
	#t = /* @__PURE__ */ z(0);
	#n = /* @__PURE__ */ z(0);
	#r = rl || -1;
	constructor(e) {
		if (super(), e) {
			for (var t of e) super.add(t);
			this.#n.v = super.size;
		}
		c0 || this.#a();
	}
	#i(e) {
		return rl === this.#r ? /* @__PURE__ */ z(e) : ri(e);
	}
	#a() {
		c0 = !0;
		var t = e.prototype, n = Set.prototype;
		for (let e of o0) t[e] = function(...t) {
			return J(this.#t), n[e].apply(this, t);
		};
		for (let r of s0) t[r] = function(...t) {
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
		return ai(this.#t), super.has(e) || (super.add(e), oi(this.#n, super.size), li(this.#t)), this;
	}
	delete(e) {
		var t = this.#e, n = t.get(e);
		ai(this.#t);
		var r = super.delete(e);
		return n !== void 0 && (t.delete(e), oi(n, !1)), r && (oi(this.#n, super.size), li(this.#t)), r;
	}
	clear() {
		if (ai(this.#t), super.size !== 0) {
			super.clear();
			var e = this.#e;
			for (var t of e.values()) oi(t, !1);
			e.clear(), oi(this.#n, 0), li(this.#t);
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
u0 = /* @__PURE__ */ n("<section class=\"settings svelte-ptojff\"><header class=\"hdr svelte-ptojff\"><h3 class=\"svelte-ptojff\"> </h3> <p class=\"sub svelte-ptojff\">Streaming memory budget, idle eviction, KV quantization, and Hugging Face cache defaults.</p></header> <div class=\"grid svelte-ptojff\"><div class=\"field svelte-ptojff\"><label for=\"ls-vram-budget\">VRAM Budget (<code>auto</code> or MiB)</label> <div class=\"row svelte-ptojff\"><input id=\"ls-vram-budget\" type=\"text\" placeholder=\"auto\" class=\"svelte-ptojff\"/> <button type=\"button\" class=\"svelte-ptojff\">Save</button></div></div> <div class=\"field svelte-ptojff\"><label for=\"ls-idle-timeout\">Idle Eviction Timeout (seconds, 0 = immediate)</label> <div class=\"row svelte-ptojff\"><input id=\"ls-idle-timeout\" type=\"number\" min=\"0\" step=\"1\" class=\"svelte-ptojff\"/> <button type=\"button\" class=\"svelte-ptojff\">Save</button></div></div> <div class=\"field svelte-ptojff\"><label for=\"ls-kv-cache\">KV Cache Quantization</label> <div class=\"row svelte-ptojff\"><select id=\"ls-kv-cache\" class=\"svelte-ptojff\"><option>f16 (full precision)</option><option>q8_0 (balanced default)</option><option>q4_0 (lowest VRAM)</option></select></div></div> <div class=\"field svelte-ptojff\"><label for=\"ls-profile\">Hardware Scheduling Profile</label> <div class=\"row svelte-ptojff\"><select id=\"ls-profile\" class=\"svelte-ptojff\"><option>auto (detect hardware)</option><option>edge (low-VRAM / Jetson)</option><option>balanced</option><option>performance</option></select></div></div> <label class=\"field toggle svelte-ptojff\"><input type=\"checkbox\" class=\"svelte-ptojff\"/> <span>Enable low-VRAM edge preset (CPU embeddings + streamed output head)</span></label> <label class=\"field toggle svelte-ptojff\"><input type=\"checkbox\" class=\"svelte-ptojff\"/> <span>Allow streaming oversized models from slow storage (&lt; 150 MiB/s)</span></label> <div class=\"field svelte-ptojff\"><label for=\"ls-draft-model\">Default Speculative Draft Model</label> <div class=\"row svelte-ptojff\"><input id=\"ls-draft-model\" type=\"text\" placeholder=\"auto, local path, or hf:// URI\" class=\"svelte-ptojff\"/> <button type=\"button\" class=\"svelte-ptojff\">Save</button></div></div> <div class=\"field svelte-ptojff\"><label for=\"ls-cache-dir\">Hugging Face GGUF Cache Directory</label> <div class=\"row svelte-ptojff\"><input id=\"ls-cache-dir\" type=\"text\" placeholder=\"Default: $XDG_CACHE_HOME/layerstream/models\" class=\"svelte-ptojff\"/> <button type=\"button\" class=\"svelte-ptojff\">Save</button></div></div></div> <p class=\"footnote svelte-ptojff\">Settings persist to your Mesh-LLM plugin config and take effect when LayerStream starts or reloads.</p></section>"), d0 = {
	hash: "svelte-ptojff",
	code: ".settings.svelte-ptojff {background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius-lg);color:var(--ls-fg);display:grid;gap:12px;padding:14px 16px;}.hdr.svelte-ptojff h3:where(.svelte-ptojff) {font-size:1rem;font-weight:600;margin:0 0 4px;}.sub.svelte-ptojff {color:var(--ls-muted);font-size:0.85rem;margin:0;}.grid.svelte-ptojff {display:grid;gap:12px;grid-template-columns:repeat(auto-fit, minmax(320px, 1fr));}.footnote.svelte-ptojff {border-top:1px solid var(--ls-border-soft);color:var(--ls-muted);font-size:0.78rem;margin:2px 0 0;padding-top:10px;}.field.svelte-ptojff {display:grid;font-size:0.85rem;gap:6px;}.toggle.svelte-ptojff {align-items:center;display:flex;gap:8px;grid-column:1 / -1;}.row.svelte-ptojff {display:flex;gap:8px;}input[type=\"number\"].svelte-ptojff,\n  input[type=\"text\"].svelte-ptojff,\n  select.svelte-ptojff {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);flex:1;font:inherit;min-width:0;padding:6px 10px;}button.svelte-ptojff {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);cursor:pointer;font:inherit;font-weight:600;padding:6px 12px;}input.svelte-ptojff:focus-visible,\n  select.svelte-ptojff:focus-visible,\n  button.svelte-ptojff:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}button.svelte-ptojff:disabled {cursor:not-allowed;opacity:0.5;}"
};
function f0(e, t) {
	ct(t, !0), ip(e, d0);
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
		}
	}
	let r = /* @__PURE__ */ new Set([
		"kv_cache_type",
		"profile",
		"low_vram",
		"allow_slow"
	]), i = /* @__PURE__ */ z({}), a = /* @__PURE__ */ z({}), o = /* @__PURE__ */ z(null), s = new l0(), c = /* @__PURE__ */ ht(() => {
		let e = t.host.config.visible.settings ?? {};
		return {
			vram_budget_mb: J(i).vram_budget_mb ?? n(e, "vram_budget_mb"),
			idle_timeout_secs: J(i).idle_timeout_secs ?? n(e, "idle_timeout_secs"),
			kv_cache_type: J(i).kv_cache_type ?? n(e, "kv_cache_type"),
			profile: J(i).profile ?? n(e, "profile"),
			low_vram: J(i).low_vram ?? n(e, "low_vram"),
			allow_slow: J(i).allow_slow ?? n(e, "allow_slow"),
			draft_model: J(i).draft_model ?? n(e, "draft_model"),
			cache_dir: J(i).cache_dir ?? n(e, "cache_dir")
		};
	});
	function l(e) {
		let t = J(a)[e];
		return t === void 0 ? J(c)[e] : t;
	}
	function u(e, t) {
		B(a, {
			...J(a),
			[e]: t
		});
	}
	function d(e) {
		if (!(e in J(a))) return;
		let t = { ...J(a) };
		delete t[e], B(a, t);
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
		s.add(e);
		try {
			let r = await t.host.config.requestMutation({
				plugin: t.host.plugin.name,
				settings: { [e]: c }
			}), s = r?.settings && Object.hasOwn(r.settings, e) ? n(r.settings, e) : c;
			B(i, {
				...J(i),
				[e]: s
			}), e === "idle_timeout_secs" ? J(o) !== null && J(o).trim() === String(c) && B(o, null) : J(a)[e] === c && d(e), t.host.notifications.show({
				title: "LayerStream setting updated",
				description: `${e} = ${String(s)}`,
				tone: "success"
			});
		} catch (n) {
			r.has(e) && J(a)[e] === c && d(e), t.host.notifications.show({
				title: "Failed updating setting",
				description: um(n),
				tone: "error"
			});
		} finally {
			s.delete(e);
		}
	}
	var p = u0(), m = V(p), h = H(V(m), !0);
	de(2), N(m);
	var g = U(m, 2), _ = V(g), v = U(V(_), 2), y = V(v);
	_p(y);
	var b = U(y, 2);
	N(v), N(_);
	var x = U(_, 2), S = U(V(x), 2), C = V(S);
	_p(C);
	var w = U(C, 2);
	N(S), N(x);
	var T = U(x, 2), E = U(V(T), 2), D = V(E), ee = V(D);
	ee.value = ee.__value = "f16";
	var te = U(ee);
	te.value = te.__value = "q8_0";
	var ne = U(te);
	ne.value = ne.__value = "q4_0", N(D);
	var re;
	up(D), N(E), N(T);
	var ie = U(T, 2), ae = U(V(ie), 2), O = V(ae), k = V(O);
	k.value = k.__value = "auto";
	var oe = U(k);
	oe.value = oe.__value = "edge";
	var A = U(oe);
	A.value = A.__value = "balanced";
	var se = U(A);
	se.value = se.__value = "performance", N(O);
	var ce;
	up(O), N(ae), N(ie);
	var le = U(ie, 2), j = V(le);
	_p(j), de(2), N(le);
	var M = U(le, 2), ue = V(M);
	_p(ue), de(2), N(M);
	var fe = U(M, 2), pe = U(V(fe), 2), me = V(pe);
	_p(me);
	var he = U(me, 2);
	N(pe), N(fe);
	var ge = U(fe, 2), _e = U(V(ge), 2), et = V(_e);
	_p(et);
	var tt = U(et, 2);
	N(_e), N(ge), N(g), de(2), N(p), W((e, n, r, i, a, o, s, c, l, u, d, f, m, g, _, v, x) => {
		sp(p, e), Z(h, t.section.title), em(y, n), $(b, "disabled", r), em(C, i), $(w, "disabled", a), $(D, "disabled", o), re !== (re = s) && (D.value = (D.__value = re) ?? "", lp(D, re)), $(O, "disabled", c), ce !== (ce = l) && (O.value = (O.__value = ce) ?? "", lp(O, ce)), tm(j, u), $(j, "disabled", d), tm(ue, f), $(ue, "disabled", m), em(me, g), $(he, "disabled", _), em(et, v), $(tt, "disabled", x);
	}, [
		() => th(t.host.appearance),
		() => l("vram_budget_mb"),
		() => s.has("vram_budget_mb"),
		() => J(o) ?? String(J(c).idle_timeout_secs),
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
		() => s.has("cache_dir")
	]), Y("input", y, (e) => u("vram_budget_mb", e.currentTarget.value)), Y("click", b, () => f("vram_budget_mb", l("vram_budget_mb").trim())), Y("input", C, (e) => B(o, di(e.currentTarget.value))), Y("click", w, () => {
		let e = (J(o) ?? String(J(c).idle_timeout_secs)).trim();
		/^\d+$/.test(e) ? f("idle_timeout_secs", Number(e)) : t.host.notifications.show({
			title: "Invalid idle timeout",
			description: "Enter 0 or a non-negative integer number of seconds.",
			tone: "error"
		});
	}), Y("change", D, (e) => {
		let t = e.currentTarget.value;
		u("kv_cache_type", t), f("kv_cache_type", t);
	}), Y("change", O, (e) => {
		let t = e.currentTarget.value;
		u("profile", t), f("profile", t);
	}), Y("change", j, (e) => {
		let t = e.currentTarget.checked;
		u("low_vram", t), f("low_vram", t);
	}), Y("change", ue, (e) => {
		let t = e.currentTarget.checked;
		u("allow_slow", t), f("allow_slow", t);
	}), Y("input", me, (e) => u("draft_model", e.currentTarget.value)), Y("click", he, () => f("draft_model", l("draft_model").trim())), Y("input", et, (e) => u("cache_dir", e.currentTarget.value)), Y("click", tt, () => f("cache_dir", l("cache_dir").trim())), X(e, p), lt();
}
ms([
	"input",
	"click",
	"change"
]);
// src/register-mesh-plugin-ui.ts
async function r(e) {
	return {
		pages: { streaming: ({ element: e, host: t, page: n }) => {
			let r = ef(a0, {
				target: e,
				props: {
					host: t,
					page: n
				}
			});
			return { unmount: () => rf(r) };
		} },
		configSections: { settings: ({ element: e, host: t, section: n }) => {
			let r = ef(f0, {
				target: e,
				props: {
					host: t,
					section: n
				}
			});
			return { unmount: () => rf(r) };
		} }
	};
}
export { r as registerMeshPluginUi };
