// node_modules/svelte/src/internal/shared/utils.js
var D = Array.isArray, et = Array.prototype.indexOf, hd = Array.prototype.includes, u0 = Array.from, i = Object.defineProperty, a = Object.getOwnPropertyDescriptor, o = Object.getOwnPropertyDescriptors, s = Object.prototype, c = Array.prototype, l = Object.getPrototypeOf, u = Object.isExtensible, d = Object.prototype.hasOwnProperty, f = () => {}, p = 2048, m = 4096, h = 8192, g = 16384, _ = 32768, v = 1 << 25, y = 65536, b = 1 << 19, x = 1 << 28, S = 1 << 21, C = 1 << 22, w = 1 << 23, T = 1 << 26, E = Symbol("$state"), ee = Symbol("component"), te = Symbol("attributes"), ne = Symbol("class"), re = Symbol("style"), ie = Symbol("text"), ae = Symbol("form reset"), e = !!globalThis.document?.contentType && /* @__PURE__ */ globalThis.document.contentType.includes("xml"), 
// node_modules/svelte/src/constants.js
oe = {}, O = Symbol("uninitialized");
function se(e) {
	console.warn("https://svelte.dev/e/hydration_mismatch");
}
// node_modules/svelte/src/internal/client/dom/hydration.js
var k = !1;
function ce(e) {
	k = e;
}
var le = !1;
function ue(e) {
	le = e;
}
var A;
function j(e) {
	if (e === null) throw se(), oe;
	return A = e;
}
function de() {
	return j(/* @__PURE__ */ ia(A));
}
function M(e) {
	if (k) {
		if (/* @__PURE__ */ ia(A) !== null) throw se(), oe;
		A = e;
	}
}
function fe(e = 1) {
	if (k) {
		for (var t = e, n = A; t--;) n = /* @__PURE__ */ ia(n);
		A = n;
	}
}
function pe(e = !0) {
	for (var t = 0, n = A;;) {
		if (da(n) === 8) {
			var r = eo(n) ?? "";
			if (r === "]") {
				if (t === 0) return n;
				--t;
			} else (r === "[" || r === "[!" || r.startsWith("[?") || r[0] === "[" && !isNaN(Number(r.slice(1)))) && (t += 1);
		}
		var i = /* @__PURE__ */ ia(n);
		e && _a(n), n = i;
	}
}
function me(e) {
	if (!e || da(e) !== 8) throw se(), oe;
	return eo(e) ?? "";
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
	if (tt.length === 0 && !hn) {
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
		for (var r of n) fo(r);
	}
	return e !== void 0 && (t.x = e), t.i = !0, st = t.p, dt(e);
}
function dt(e = {}) {
	return i(e, ee, { value: !0 }), e;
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
		v: O,
		wv: 0,
		parent: G,
		ac: null
	};
}
/*#__NO_SIDE_EFFECTS__*/
function gt(e) {
	let t = /* @__PURE__ */ ht(e);
	return pc(t), t;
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
		for (var n = 0; n < t.length; n += 1) is(t[n]);
	}
}
function tn(e) {
	var t = G, n = e.parent;
	if (!ic && n !== null && e.v !== O && n.f & 24576) return console.warn("https://svelte.dev/e/derived_inert"), ot(e), e.v;
	dc(n);
	try {
		return en(e), iu(e);
	} finally {
		dc(t);
	}
}
function nn(e) {
	if (tu(e)) {
		var t = L?.records, n = t?.get(e), r = n === void 0 ? null : _l(e);
		if (n !== void 0 && ml(n.deps, n.dv, r)) {
			if (eu(r)) return;
			t.delete(e), lu(e, n);
		} else tn(e);
	}
}
function rn(e) {
	return e;
}
function an(e) {
	if (e.effects !== null) for (let t of e.effects) t.teardown && t.fn !== null && hu(t);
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
				wv: fl(),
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
var pn = null, L = null, mn = null, hn = !1, gn = null, _n = null, er = 0, tr = 0;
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
		if (F?.derived_cache?.clear(), this.started = !0, ir = this.id, this.#a !== null) {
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
					for (let e of this.#o) N(e, 0);
					for (let e of i) N(e, 0);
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
		if (P = null, i.length > 0) {
			var c = e.ensure();
			for (let e of i) e.f & 6144 && c.schedule(e, m);
		}
		if (_n = gn = null, this.merge_requests !== null && this.merge_requests.size > 0) {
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
		var p = fr, h = pr;
		try {
			fr = !0, _r(n, _r(r));
		} finally {
			fr = p, pr = h;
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
			r !== 0 && (this.#v(n, n.dv === null ? m : r), N(n, 0));
		}
	}
	capture(e, t, n, r = !1, i = null) {
		var a = this.previous.get(e), o = function(e, t) {
			for (var n = e.next; n !== null && (n.is_fork || !n.current.has(t));) n = n.next;
			return n;
		}(this, e);
		a === void 0 && ((a = o?.previous.get(e)) !== void 0 || e.v === O && e.f & 4194306 || (a = {
			v: e.v,
			wv: e.wv,
			e: (e.f & w) !== 0,
			assigned: (e.f & T) !== 0
		}), a !== void 0 && this.previous.set(e, a)), ic ? dn(e) : a !== void 0 && (F?.reverted_values.set(e, a), F?.derived_cache?.clear());
		var s = {
			v: t,
			wv: n ? e.wv : fl(),
			e: r,
			assigned: !!(e.f & 2),
			async: (e.f & C) !== 0
		};
		this.current.set(e, s), fr && (pr ??= /* @__PURE__ */ new Set()).add(e), I?.set(e, s), n && ul(), pn?.delete(e), !this.is_fork && o !== null && o.previous.set(e, s), !this.is_fork && !n && o === null && function(e, t) {
			ul(), e.v = t.v, e.wv = t.wv, e.f = t.e ? e.f | w : e.f & ~w, e.f & 2 && (e.f |= T, ot(e));
		}(e, s), n || (tr++, this.mark(e, p, i));
	}
	deactivate() {
		P = cn = L = null;
	}
	flush() {
		var e = un(this.previous);
		try {
			this.#f();
		} finally {
			er = 0, _n = gn = mn = null, F = e.parent, this.deactivate();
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
			cn === null && !hn && rt(() => {
				t.started || t.flush();
			});
		}
		return P;
	}
	activate() {
		P = this, L = this, ir !== this.id && (ir = null);
	}
	with_view(e) {
		return L === this ? e() : function(e) {
			var t = L;
			L = null;
			try {
				return e();
			} finally {
				L = t;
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
				if (po && c & 131072) {
					if (!this.is_fork) {
						l && N(s, t);
						var u = s;
						ei.size === 0 && rt(ti), ei.set(u, this);
					}
				} else if (c & 2) {
					l && N(s, t);
					var d = s;
					pn?.delete(d), d.mv !== tr && (d.mv = tr, this.mark(d, m, n));
				} else if (l) {
					var f = s;
					c & 16 && mr !== null && (N(f, t), mr.add(f)), n === null ? this.schedule(f, t) : (N(f, t), n.push(f));
				}
			}
		}
	}
	schedule(e, t) {
		mn = e, cn === this || !this.started && !this.is_fork && e === W || !this.started && !this.is_fork && this.prev === null && this.next === null && L === null ? this.#x(e, t) : (e.f & 2097152 || (t = m), this.#v(e, t));
	}
	#x(e, t) {
		e.f & 2048 || N(e, t), this.#o.push(e);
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
			e === null ? on = t : e.next = t, t === null ? sn = e : t.prev = e, this.linked = !1, this.#S();
		}
	}
};
function lr(e) {
	return ur(e);
}
function ur(e) {
	var t = hn, n = L === P ? null : L;
	hn = !0;
	try {
		var r;
		for (e && (ur(), r = e());;) {
			if (it(), P === null) return r;
			P.flush();
		}
	} finally {
		hn = t, L = n;
	}
}
function dr() {
	try {
		_e();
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
		if (!(i.f & 24576) && !P?.is_skipped(i) && !gr(i) && tu(i)) {
			mr = /* @__PURE__ */ new Set();
			var a = gc;
			if (hu(i), i.edges === null && i.first === null && i.nodes === null && i.teardown === null && i.ac === null && as(i), mr?.size > 0) {
				var o = F;
				t !== null && un(t);
				var s = hr;
				hr = new Map(t);
				try {
					for (let e of mr) {
						if (e.f & 24576 || P?.is_skipped(e)) continue;
						let t = [e], n = e.parent;
						for (; n !== null;) mr.has(n) && (mr.delete(n), t.push(n)), n = n.parent;
						for (let e = t.length - 1; e >= 0; e--) {
							let n = t[e];
							n.f & 24576 || P?.is_skipped(n) || hu(n);
						}
					}
				} finally {
					hr = s, mr?.clear(), F = o;
				}
			}
			if (gc !== a && P !== null && pr !== null) for (let e of pr) {
				var c = P.current.get(e);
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
			t.f & 16384 || !(t.f & 10240) && (t.f & 4096 || N(t, m), tu(t) === !1) || li(e);
		}
	});
}
var ni = /* @__PURE__ */ new WeakMap();
function ri(e, t) {
	if (!(t !== 0 && e.f & 32 && e.wv < t)) {
		N(e, 0);
		for (var n = e.first; n !== null;) ri(n, t), n = n.next;
	}
}
function ii(e, t) {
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
function R(e, t) {
	let n = ii(e, t);
	return pc(n), n;
}
/*#__NO_SIDE_EFFECTS__*/
function ai(e, t = !1, n = !0) {
	let r = ii(e);
	return t || (r.equals = ge), r;
}
function oi(e) {
	if (W !== null) {
		var t = W.f;
		(t & 131072 || !lc && t & 4194322) && ft() && (fc === null || !fc.has(e)) && function(e) {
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
	var r = e.equals(t) && !(e.f & 8388608), i = I?.get(e);
	if (!r || i !== void 0 && (i.e || !e.equals.call(i, t))) {
		var a = cr.ensure();
		(e.f & 67110914) == 2050 && tn(e), a.capture(e, t, r, !1, n), ft() && G !== null && !(G.f & 6240) && function(e) {
			cc !== null && (hc ??= []).push(e);
		}(e);
	} else ic && dn(e);
	return t;
}
function li(e) {
	oi(e), ui(e);
}
function ui(e) {
	si(e, e.v + 1);
}
function di(e) {
	return ((ic && e.wv <= ac ? F?.reverted_values.get(e) : void 0) ?? I?.get(e) ?? e).v;
}
function fi(e) {
	if (typeof e != "object" || !e || E in e || ee in e) return e;
	let t = l(e);
	if (t !== s && t !== c) return e;
	var n = /* @__PURE__ */ new Map(), r = D(e), i = /* @__PURE__ */ R(0), o = null, f = il, p = (e) => {
		if (il === f) return e();
		var t = W, n = il;
		uc(null), al(f);
		var r = e();
		return uc(t), al(n), r;
	};
	r && n.set("length", /* @__PURE__ */ R(e.length, o));
	var m = (e, t) => p(() => {
		var e = t?.writable ? t.value : O, n = /* @__PURE__ */ R(e, o);
		try {
			n.v = fi(e);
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
			}) : si(a, fi(r.value)), !0;
		},
		deleteProperty(e, t) {
			oi(i);
			var r = n.get(t);
			if (r === void 0) {
				var o = a(e, t);
				if (o === void 0) return !0;
				r = m(t, o), n.set(t, r);
			} else if (fn(r) === O) return ic && dn(r, i), !0;
			return si(r, O), ui(i), !0;
		},
		get(r, i, s) {
			if (i === E) return e;
			var c = n.get(i);
			if (c === void 0) {
				var l = i in r, u = l ? a(r, i) : void 0;
				(!l || u?.writable || !u && W !== null) && (c = p(() => /* @__PURE__ */ R(u ? fi(r[i]) : O, o)), n.set(i, c));
			}
			if (c !== void 0) {
				var d = q(c);
				return d === O ? Reflect.get(t, i, s) : d;
			}
			return Reflect.get(r, i, s);
		},
		getOwnPropertyDescriptor(e, t) {
			this.has?.(e, t);
			var r = Reflect.getOwnPropertyDescriptor(e, t), i = n.get(t);
			if (i === void 0 && r === void 0 && W !== null && (i = m(t, r), n.set(t, i)), i !== void 0) {
				var a = q(i);
				if (a === O) return;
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
			return i !== void 0 || (G !== null || W !== null) && (!s || a(e, r)?.writable) ? (i === void 0 && (i = p(() => /* @__PURE__ */ R(s ? fi(e[r]) : O, o)), n.set(r, i)), q(i) !== O || r in t) : s;
		},
		set(e, o, c, l) {
			oi(i);
			var d = n.get(o), f = a(e, o), h = d === void 0 ? f !== void 0 : fn(d) !== O;
			if (!h && f === void 0 && o in e && (!(a(t, o) ?? a(s, o))?.writable || !u(e))) return !0;
			if (r && o === "length") for (var g = c; g < fn(d); g += 1) {
				var _ = n.get(g + "");
				_ === void 0 && g in e && (_ = m(g + "", a(e, g)), n.set(g + "", _)), _ !== void 0 && si(_, O);
			}
			if (d === void 0) (!h || f?.writable) && (d = m(o, f), si(d, fi(c)), n.set(o, d));
			else {
				var v = p(() => fi(c));
				si(d, v);
			}
			if (f?.set && f.set.call(l, c), !h) {
				if (r && typeof o == "string" && function(e) {
					var t = e >>> 0;
					return t !== 0xffffffff && String(t) === e;
				}(o)) {
					var y = n.get("length"), b = Number(o);
					b >= fn(y) && si(y, b + 1);
				}
				ui(i);
			}
			return !0;
		},
		ownKeys(e) {
			q(i);
			var t = Reflect.ownKeys(e).filter((e) => {
				var t = n.get(e);
				return t === void 0 || di(t) !== O;
			});
			for (var [r, a] of n) di(a) !== O && !d.call(e, r) && t.push(r);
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
	if (!k) return /* @__PURE__ */ ra(e);
	var n = /* @__PURE__ */ ra(A);
	if (n === null) n = ha(A, ta());
	else if (t && da(n) !== 3) {
		var r = ta();
		return ga(n, r), j(r), r;
	}
	return t && ua(n), j(n), n;
}
function aa(e, t = !1) {
	if (!k) {
		var n = /* @__PURE__ */ ra(e);
		return n instanceof Comment && eo(n) === "" ? /* @__PURE__ */ ia(n) : n;
	}
	if (t) {
		if (da(A) !== 3) {
			var r = ta();
			return A && ga(A, r), j(r), r;
		}
		ua(A);
	}
	return A;
}
function V(e, t = !1) {
	if (!k) return /* @__PURE__ */ ra(e);
	var n = B(e, t);
	return M(e), n;
}
function H(e, t = 1, n = !1) {
	let r = k ? A : e;
	for (var i; t--;) i = r, r = /* @__PURE__ */ ia(r);
	if (!k) return r;
	if (n) {
		if (da(r) !== 3) {
			var a = ta();
			return r === null ? i && function(e, t) {
				e.after(t);
			}(i, a) : ga(r, a), j(a), a;
		}
		ua(r);
	}
	return j(r), r;
}
function oa() {
	return hr !== null && (G.f & _) !== 0;
}
function sa(e, t, n) {
	return t == null || t === "http://www.w3.org/1999/xhtml" ? n ? document.createElement(e, { is: n }) : document.createElement(e) : n ? document.createElementNS(t, e, { is: n }) : document.createElementNS(t, e);
}
function ca() {
	return document.createDocumentFragment();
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
	var t = G;
	if (t === null) return e;
	if (!(t.f & 32768) && !(t.f & 4)) throw e;
	co(e, t);
}
function co(e, t) {
	if (e === oe) throw e;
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
	}(i, n), W !== null && W.f & 2 && !(e & 64))) {
		var a = W;
		(a.effects ??= []).push(i);
	}
	return r;
}
function uo(e) {
	let t = lo(0, null);
	return N(t, 0), t.teardown = e, t;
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
function U(e, t = [], n = [], r = []) {
	(
	// node_modules/svelte/src/internal/client/reactivity/async.js
	function(e, t, n, r) {
		r(t.map(ft() ? ht : _t));
	})(r, t, n, (t) => {
		lo(0, () => {
			e(...t.map(q));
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
		let n = ic, r = ac, i = F, a = W;
		oc(!0), uc(null);
		try {
			t.call(null);
		} catch (t) {
			co(t, e.parent);
		} finally {
			oc(n, r), ln(i), uc(a);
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
			var n = e === t ? null : /* @__PURE__ */ ia(e);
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
		var i = n === r ? null : /* @__PURE__ */ ia(n);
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
			for (let e of r) e[ae]?.();
		}
	});
}
// node_modules/svelte/src/internal/client/dom/elements/bindings/shared.js
function tc(e) {
	var t = W, n = G;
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
	let i = e[ae];
	e[ae] = i ? () => {
		i(), r(!0);
	} : () => r(!0), _s();
}
function rc(e, t) {
	return typeof t == "object" && t ? e.some((e) => e === t || pi(e) === t) : e.includes(t);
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
}, W = null, cc = null, lc = !1;
function uc(e) {
	W = e;
}
var G = null;
function dc(e) {
	G = e;
}
var fc = null;
function pc(e) {
	W !== null && (W.f & 2097152 || W.f & 2) && (fc ??= /* @__PURE__ */ new Set()).add(e);
}
var K = null, mc = null, hc = null, gc = 1, _c = [], el = 1, tl = 1;
function nl() {
	return tl - el - (K === null ? 0 : K.length);
}
var rl = 0, il = 0;
function al(e) {
	il = e;
}
var ol = 0, sl = null, cl = 0, ll = 0;
function ul() {
	(ol !== 0 || I !== null) && (sl?.clear(), ll++, cl = nr());
}
function dl() {
	ol = 0, sl = null;
}
function fl(e = !1) {
	return e || ul(), ++gc;
}
function pl(e) {
	return I === null ? (e.f & 2 && nn(e), e.wv) : e.f & 2 ? rn(e).wv : (I.get(e) ?? e).wv;
}
function ml(e, t, n = null) {
	if (e !== null) {
		ol !== 0 && I !== null && (ol += t.length) > 1e5 && (sl ??= /* @__PURE__ */ new Map());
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
			if (I === null ? nn(a) : o = rn(a), eu(n)) return !1;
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
	return !!(e.f & 4194320) && L?.get_record(e) || e;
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
		if (ol !== 0 && (t & 514) == 2 && I === null) {
			var o = e, s = cl;
			if (o.mv === s) return !1;
			if (!ml(i, a, n)) return !0;
			s === cl && !eu(n) && (o.mv = s);
		} else if (!ml(i, a, n)) return !0;
	}
	return eu(n) || t & 512 && N(e, 0), !1;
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
	var t = K, n = el, r = mc, i = hc, a = W, o = cc, s = fc, c = st, l = lc, u = il, d = e.f, f = e.deps;
	el = tl, hc = mc = K = null, W = d & 96 ? null : e, fc = null, cc = e, ct(e.ctx), lc = !1, il = ++rl;
	var p = ru;
	ru = null;
	try {
		e.f |= S;
		var m = (0, e.fn)();
		if (e.f |= _, ou(e, d, m, !1), hc !== null && ft() && !lc && tl > el && !(e.f & 6146)) for (var h = nr(), g = 0; g < hc.length; g++) nu(hc[g], e, h);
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
		ru?.signal, K !== null && au(K, K.length), f !== null && au(f, nl()), e.f ^= S, tl = el, el = n, K = t, mc = r, hc = i, W = a, cc = o, fc = s, ct(c), lc = l, il = u, ru = p;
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
				var c = s < o ? e[s] : K[s - o];
				a = Math.max(a, td(c));
			}
			sc = {
				v: r,
				wv: a,
				e: i,
				assigned: (n & T) !== 0
			};
		})(i, a, t, n, r);
		else if (t & 2 && I === null && on !== null && on.next !== null && cu(e, t), K === null && I === null && o !== null && a === i?.length && e.edges === i && !(t & 4194320)) {
			for (var s = 0; s < a; s++) o[s] = i[s].wv;
			o.length !== a && (o.length = a), t & 2 && su(e, n, r);
		} else (function(e, t, n, r, i) {
			var a = !(t & 4194304) && (t & 32784) != 32784 ? !1 : L !== null && L === P, o = e.deps, s = o, c = nl();
			(K !== null || c !== o?.length) && (s = c === 0 ? K : o.slice(0, c).concat(K ?? []));
			var l = (!a && I === null ? e.dv : mc) ?? [];
			if (I === null) for (var u = 0; u < n; u++) l[u] = s[u].wv;
			else for (u = 0; u < n; u++) {
				var d = s[u];
				d.f & 2 ? l[u] ??= -1 : l[u] = (I.get(d) ?? d).wv;
			}
			if (I !== null && t & 2) {
				var f = e, p = I.get(f);
				for (a = p !== void 0 && p.wv !== f.wv, u = 0; !a && u < n; u++) d = s[u], a = l[u] !== d.wv || !!(d.f & 6144);
				a || cu(f, t);
			}
			l.length !== n && (l.length = n);
			var m = a || uu(e), h = W !== null && !lc && !!(e.f & 512), g = e.edges;
			if (a && g !== null) {
				if (K !== null) {
					e.edges = g = g.slice();
					for (d of K) hd.call(g, d) || (g.push(d), h && (d.reactions ??= []).push(e));
				}
			} else if (!m && g === o) {
				if (g !== null) for (u = c; u < g.length; u++) pu(e, g[u]);
				if (h && K !== null) for (d of K) (d.reactions ??= []).push(e);
				e.edges = s;
			} else {
				var _ = new Set(s);
				if (m) for (var v = on; v !== null; v = v.next) for (d of v.records?.get(e)?.deps ?? []) _.add(d);
				var y = m ? Array.from(_) : s;
				for (d of g ?? []) _.delete(d) || pu(e, d);
				if (h) for (d of _) (d.reactions ??= []).push(e);
				e.edges = y;
			}
			if (a) {
				var b = L;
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
			} else e.deps = s, e.dv = l, t & 2 && (su(e, r, i), L?.records?.delete(e));
		})(e, t, a, n, r);
	}
}
function su(e, t, n) {
	var r = e.f & ~T;
	(n || r & 8388608 || !e.equals(t)) && (e.v = t, e.wv = fl(!0), r = n ? r | w : r & ~w), e.f = r, ot(e);
}
function cu(e, t) {
	var n = e.dv;
	if (!(n === null || n.length === 0 || t & 67108864)) for (var r, i = on; i !== null; i = i.next) i !== L && !i.records?.has(e) && (r ??= {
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
		n.v = t.v, n.wv = t.wv, n.f = (t.e ? n.f | w : n.f & ~w) & ~T, ot(n);
	}
	e.ac = t.ac ?? null, t.ac = null;
}
function uu(e) {
	for (var t = on; t !== null; t = t.next) if (t.records?.has(e)) return !0;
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
		var r = et.call(n, e);
		if (r !== -1) {
			var i = n.length - 1;
			i === 0 ? n = t.reactions = null : (n[r] = n[i], n.pop());
		}
	}
	if (n === null && t.f & 2 && (K === null || !hd.call(K, t))) {
		var a = t;
		a.f & 512 && (a.f ^= 512, pn?.delete(a)), a.v !== O && ot(a), function(e) {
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
		N(e, 0);
		var n = G;
		G = e;
		try {
			if (t & 16777232 ? ns(e) : ts(e), es(e), e.f & 16384) return;
			var r = iu(e);
			e.teardown = typeof r == "function" ? r : null, t & 96 || (e.wv = gc);
		} finally {
			G = n;
		}
	}
}
async function gu() {
	await Promise.resolve(), lr();
}
function q(e) {
	var t = e.f, n = !!(t & 2), r = !1;
	ds?.add(e);
	var i = null, a = !1;
	if (W !== null && !lc && !(G !== null && G.f & 16384) && (fc === null || !fc.has(e))) {
		r = n && !(e.f & 512) && !!(W.f & 512);
		var o = W.deps;
		if (W.f & 2097152) e.rv < el && (el !== 1 && _c.push(e.rv), e.rv = tl++, K === null ? (o === null || o[e.rv - el] !== e) && (K = [e]) : K.push(e)), a = !0;
		else {
			i = W;
			var s = W.edges;
			s !== null && hd.call(s, e) || (W.edges = s === null ? [e] : [...s, e]), fu(e, W);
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
				I === null ? nn(u) : l = rn(u);
			} finally {
				f && dl(), r && (an(u), _u(u));
			}
		} else I === null ? nn(u) : l = rn(u);
		if (l !== void 0 && a) {
			var p = e.rv - el, m = mc ??= Array(p + 1), h = m[p];
			h === void 0 ? m[p] = l.wv : h !== l.wv && (m[p] = -1);
		}
	} else I !== null && (l = I.get(e));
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
	if (e.f |= 512, e.edges !== null) for (let t of e.edges) fu(t, e), t.f & 2 && !(t.f & 512) && (an(t), _u(t));
}
function ed(e) {
	var t = e.wv > ac ? void 0 : F?.reverted_values.get(e);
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
		var d = td(s[u]);
		c = o === null ? d <= i.wv : d === o[u];
	}
	return c ? r = i : (tn(e), r = sc, i.wv < r.wv && !i.e && !r.e && e.equals.call(i, r.v) && (r.wv = i.wv)), n.set(e, r), r;
}
function td(e) {
	return (ed(e) ?? I?.get(e) ?? e).wv;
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
	var i = pt != null;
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
	pt == null && (t === document.body || t === window || t === document || typeof HTMLMediaElement < "u" && t instanceof HTMLMediaElement) && uo(() => {
		{
			let n = t, r = e, i = o, s = a;
			n.removeEventListener(r, i, s);
		}
	});
}
function J(e, t, n) {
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
			var f = W, p = G;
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
		if (k) return md(A, null), A;
		r === void 0 && (r = function(e) {
			var t, n = sa("template");
			return n.innerHTML = (t = e.replaceAll("<!>", "<!---->"), pd?.createHTML(t) ?? t), n.content;
		}(i ? e : "<!>" + e), n || (r = /* @__PURE__ */ ra(r)));
		var t = function(e, t) {
			return document.importNode(e, t);
		}(r, !0);
		return n ? md(/* @__PURE__ */ ra(t), pa(t)) : md(t, t), t;
	};
}
function gd(e = "") {
	if (!k) {
		var t = function(e) {
			return document.createTextNode(e);
		}(e + "");
		return md(t, t), t;
	}
	var n = A;
	return da(n) === 3 ? ua(n) : (ga(n, n = ta()), j(n)), md(n, n), n;
}
function Y(e, t) {
	if (k) {
		var n = G;
		n.f & 32768 && n.nodes.end !== null || (n.nodes.end = A), de();
	} else e !== null && ga(e, t);
}
// node_modules/svelte/src/internal/client/dom/blocks/boundary.js
var _d = y | b, ef = class {
	parent;
	is_pending = !1;
	transform_error;
	#e;
	#t = k ? A : null;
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
		}, this.parent = G.b, this.transform_error = r ?? this.parent?.transform_error ?? ((e) => e), this.#i = go(() => {
			if (k) {
				let e = me(this.#t);
				if (de(), e.startsWith("[?")) {
					let t = JSON.parse(e.slice(2));
					this.#d(t);
				} else this.#u();
			} else this.#m();
		}, _d), k && (this.#e = A);
	}
	#u() {
		var e = k;
		try {
			this.#a = _o(() => this.#r(this.#e));
		} catch (t) {
			e && ce(!0), this.error(t);
		}
	}
	#d(e) {
		let t = nd(() => this.#n.failed), { reset: n, invoke_onerror: r } = this.#f(e);
		rt(r), t && (this.#s = _o(() => {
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
		var t = G, n = W, r = st;
		dc(this.#i), uc(this.#i), ct(this.#i.ctx);
		try {
			return cr.ensure().with_view(e);
		} finally {
			dc(t), uc(n), ct(r);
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
	n !== (e[ie] ??= eo(e)) && (e[ie] = n, e.nodeValue = `${n}`);
}
function tf(e, t) {
	return function(e, t) {
		var n = le;
		ue(!1);
		try {
			return nf(e, t);
		} finally {
			ue(n);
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
		var o = n ?? ha(t, na());
		new ef(o, { pending: () => {} }, (t) => {
			lt({});
			var n = st;
			if (a && (n.c = a), i && (r.$$events = i), k && md(t, null), l = e(t, r) || dt(), k && (G.nodes.end = A, A === null || da(A) !== 8 || eo(A) !== "]")) throw se(), oe;
			ut();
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
			return n(u0(fs)), ps.add(n), () => {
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
		this.anchor = e, this.#i = t, this.#a = pt;
	}
	#s(e, t) {
		if (this.#e.has(t)) {
			if (e && t.is_skipped(e)) N(e, p), this.#c(t);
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
							var n = ca();
							us(t, n), t.f |= x, cs(t), ha(n, na()), this.#n.set(e, {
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
		var n = P, r = oa();
		if (t && !this.#t.has(e) && !this.#n.has(e)) {
			if (r) {
				var i = ca(), a = na();
				ha(i, a);
				var o = _o(() => t(a));
				o.f |= x, n.unskip_new_effect(o), this.#n.set(e, {
					effect: o,
					fragment: i
				});
			} else this.#t.set(e, _o(() => t(this.anchor)));
		}
		if (this.#e.set(n, e), k && (this.anchor = A), r) {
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
	k && (r = A, de());
	var i = new of(e);
	function a(e, t) {
		if (k) {
			var n = me(r);
			if (e !== parseInt(n.substring(1))) {
				var a = pe();
				j(a), i.anchor = a, ce(!1), i.ensure(e, t), ce(!0);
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
function Q(e) {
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
				} else if (D(e)) for (var s = 0; s < e.length; s++) a(e[s]);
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
		r?.has(a) ? (a.f |= x, us(a, ca()), cs(a), a !== e.effect.last && (rp(e, a.prev, a.next), rp(e, e.effect.last, a), rp(e, a, null))) : is(t[i], n);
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
	var e = mf.get(pt ?? hf);
	if (e) return e;
	var t = na();
	return mf.set(pt ?? hf, t), t;
}
function _f(e, t, n, r, i, a = null) {
	var o = e, s = /* @__PURE__ */ new Map();
	if (t & 4) {
		var c = e;
		o = k ? j(/* @__PURE__ */ ra(c)) : ha(c, na());
	}
	k && de();
	var l = null, u = /* @__PURE__ */ _t(() => {
		var e = n();
		return D(e) ? e : e == null ? [] : u0(e);
	}), d = /* @__PURE__ */ new Map(), f = 0;
	function p(e) {
		if (!(g.effect.f & 16384)) {
			if (g.pending.delete(e), f === 1) return;
			var n = q(u);
			g.fallback = l, function(e, t, n, r, i) {
				var a = !!(r & 8), o = t.length, s = e.items, c = ep(e.effect.first), l, u = null, d, f = [], p = [], m, h, g, _;
				if (a) for (_ = 0; _ < o; _ += 1) m = t[_], h = i(m, _), (g = s.get(h).e).f & 268435456 || (g.nodes?.a?.measure(), (d ??= /* @__PURE__ */ new Set()).add(g));
				for (_ = 0; _ < o; _ += 1) {
					if (m = t[_], h = i(m, _), g = s.get(h).e, e.outrogroups !== null) for (let t of e.outrogroups) t.pending.delete(g), t.done.delete(g);
					if (g.f & 8192 && (cs(g), a && (g.nodes?.a?.unfix(), (d ??= /* @__PURE__ */ new Set()).delete(g))), g.f & 268435456) {
						if (g.f ^= x, a && g.nodes?.a?.unfix(), g === c) np(g, null, n), cs(g);
						else {
							var v = u ? u.next : c;
							g === e.effect.last && (e.effect.last = g.prev), g.prev && (g.prev.next = g.next), g.next && (g.next.prev = g.prev), rp(e, u, g), rp(e, g, v), np(g, v, n), cs(g), u = g, f = [], p = [], c = ep(u.next);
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
					for (let t of e.outrogroups) t.pending.size === 0 && (ff(e, u0(t.done)), e.outrogroups?.delete(t));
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
								var ee = w[_].nodes?.a;
								ee?.measure(), ee?.capture_size();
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
											ff(e, u0(a.done)), t.delete(a), t.size === 0 && (e.outrogroups = null);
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
				a && rt(() => {
					if (d !== void 0) for (g of d) g.nodes?.a?.apply();
				});
			}(g, n, o, t, r), l !== null && (n.length === 0 ? l.f & 268435456 ? (l.f ^= x, np(l, null, o)) : cs(l) : os(l, () => {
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
				!(e ??= df(g)).has(t) && !pf(g, t) && is(t);
			}
			t = n;
		}
	}
	var g = {
		effect: go(() => {
			var e = ++f === 1, c = q(u), h = c.length;
			let g = !1;
			k && me(o) === "[!" != (h === 0) && (o = pe(), j(o), ce(!1), g = !0);
			for (var _ = /* @__PURE__ */ new Set(), v = P, y = oa() || !1, b = 0; b < h; b += 1) {
				k && da(A) === 8 && eo(A) === "]" && (o = A, g = !0, ce(!1));
				var S = c[b], C = r(S, b), w = e ? null : s.get(C);
				w ? (w.v && ci(w.v, S), w.i && ci(w.i, b), y && v.unskip_effect(w.e)) : (w = tp(s, e ? o : gf(), S, C, b, i, t, n), e || (w.e.f |= x), y && v.unskip_new_effect(w.e), s.set(C, w)), _.add(C);
			}
			if (h === 0 && a && !l && (e ? l = _o(() => a(o)) : (l = _o(() => a(gf())), l.f |= x, y && v.unskip_new_effect(l))), y && l !== null && (h === 0 ? v.unskip_effect(l) : v.skip_effect(l)), h > _.size && function(e) {
				throw Error("https://svelte.dev/e/each_key_duplicate");
			}({
				a: "",
				b: "",
				value: ""
			}), k && h > 0 && j(pe()), !e || y) {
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
			g && ce(!0), q(u);
		}),
		flags: t,
		items: s,
		pending: d,
		outrogroups: null,
		fallback: l
	};
	k && (o = A);
}
function ep(e) {
	for (; e !== null && !(e.f & 32);) e = e.next;
	return e;
}
function tp(e, t, n, r, i, a, o, s) {
	var c = o & 1 ? o & 16 ? ii(n) : /* @__PURE__ */ ai(n, !1, !1) : null, l = o & 2 ? ii(i) : null;
	return {
		v: c,
		i: l,
		e: _o(() => (a(t, c ?? n, l ?? i, s), () => {
			e.delete(r);
		}))
	};
}
function np(e, t, n) {
	if (e.nodes) for (var r = e.nodes.start, i = e.nodes.end, a = t && !(t.f & 268435456) ? t.nodes.start : n; r !== null;) {
		var o = /* @__PURE__ */ ia(r);
		if (ga(a, r), r === i) return;
		r = o;
	}
}
function rp(e, t, n) {
	t === null ? e.effect.first = n : t.next = n, n === null ? e.effect.last = t : n.prev = t;
}
// node_modules/svelte/src/internal/client/dom/css.js
function ip(e, t) {
	mo(() => {
		e = G?.parent?.nodes?.start ?? e;
		var n = e.getRootNode(), r = n.host ? n : n.head ?? n.ownerDocument.head;
		if (!r.querySelector("#" + t.hash)) {
			let e = sa("style");
			e.id = t.hash, e.textContent = t.code, ha(r, e);
		}
	});
}
// node_modules/svelte/src/internal/client/dom/elements/class.js
function ap(e, t, n, r, i, a) {
	var o = e[ne];
	if (k || o !== n || o === void 0) {
		var s = function(e, t, n) {
			var r = e == null ? "" : "" + e;
			if (t && (r = r ? r + " " + t : t), n) for (var i of Object.keys(n)) n[i] ? r = r ? r + " " + i : i : r.length && (r = cf(r, i));
			return r === "" ? null : r;
		}(n, r, a);
		k && s === to(e, "class") || (s == null ? no(e, "class") : t ? e.className = s : la(e, "class", s)), e[ne] = n;
	} else if (a && i !== a) for (var c in a) {
		var l = !!a[c];
		(i == null || l !== !!i[c]) && oo(e, c, l);
	}
	return a;
}
// node_modules/svelte/src/internal/client/dom/elements/style.js
function op(e, t = {}, n, r) {
	for (var i in n) {
		var a = n[i];
		t[i] !== a && (n[i] == null ? ao(e, i) : io(e, i, a, r));
	}
}
function sp(e, t, n, r) {
	var i = e[re];
	if (k || i !== t) {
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
		k && a === to(e, "style") || (a == null ? no(e, "style") : function(e, t) {
			e.style.cssText = t;
		}(e, a)), e[re] = t;
	} else r && (Array.isArray(r) ? (op(e, n?.[0], r[0]), op(e, n?.[1], r[1], "important")) : op(e, n, r));
	return r;
}
// node_modules/svelte/src/internal/client/dom/elements/bindings/select.js
function cp(e, t) {
	t ? ro(e, "selected") || la(e, "selected", "") : no(e, "selected");
}
function lp(e, t, n = !1) {
	if (e.multiple) {
		if (t == null) return;
		if (!D(t)) return console.warn("https://svelte.dev/e/select_multiple_invalid_value"), void 0;
		for (var r of e.options) r.selected = rc(t, fp(r));
	} else {
		for (r of e.options) if (mi(fp(r), t)) {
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
			if (!r || D(i)) {
				e.selectedIndex;
				for (var a of e.options) {
					var o = fp(a);
					cp(a, r ? rc(i, o) : mi(o, n));
				}
			}
		}(e, !1), "__value" in e && lp(e, e.__value));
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
function dp(e, t, n = t) {
	var r = /* @__PURE__ */ new WeakSet(), i = !0;
	nc(e, "change", (t) => {
		var i = t ? "[selected]" : ":checked", a;
		if (e.multiple) a = [].map.call(e.querySelectorAll(i), fp);
		else {
			var o = e.querySelector(i) ?? e.querySelector("option:not([disabled])");
			a = o && fp(o);
		}
		n(a), e.__value = a, P !== null && r.add(P);
	}), mo(() => {
		var a = t();
		if (e === document.activeElement && r.has(L)) {
			if (e.multiple && D(a)) for (let e = 0; e < a.length; e++) a[e];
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
	if (k) {
		var t = !1, n = () => {
			if (!t) {
				if (t = !0, ro(e, "value")) {
					var n = e.value, r = /^(email|number|password|search|tel|text|url)$/.test(e.type);
					r && (e.value = n), nm(e, "value", null), r || (e.value = n);
				}
				if (ro(e, "checked")) {
					var i = e.checked;
					nm(e, "checked", null), e.checked = i;
				}
			}
		};
		e[ae] = n, rt(n), _s();
	}
}
function $(e, t, n) {
	var r = rm(e);
	t in r && r[t] === n || (r[t] = n, e[t] = n);
}
function em(e, t) {
	var n = rm(e);
	n.value === (n.value = t ?? void 0) || pt == null && typeof t == "string" && e.value === t || function(e, t) {
		t == null && typeof e.value == "number" ? e.removeAttribute("value") : e.value = t ?? "";
	}(e, t);
}
function tm(e, t) {
	var n = rm(e);
	n.checked !== (n.checked = t ?? void 0) && (e.checked = t);
}
function nm(e, t, n, r) {
	var i = rm(e);
	if (!(k && (i[t] = to(e, t), t === "src" || t === "srcset" || t === "href" && fa(e) === gp))) {
		var a = i[t];
		a !== (i[t] = n) && (n == null ? no(e, t) : typeof n != "string" && function(e) {
			var t = to(e, "is"), n = t || fa(e), r = im.get(n);
			if (r) return r;
			r = /* @__PURE__ */ new Set(), customElements && (t || n.includes("-")) && !customElements.get(t || n.toLowerCase()) || im.set(n, r);
			for (var i, a = e, s = Element.prototype; s !== a;) {
				for (var c in i = o(a)) i[c].set && c !== "innerHTML" && c !== "textContent" && c !== "innerText" && r.add(c);
				a = l(a);
			}
			return r;
		}(e).has(t) ? e[t] = n : (!k || typeof n != "number" && typeof n != "boolean" || a !== String(n)) && la(e, t, n));
	}
}
function rm(e) {
	return e[te] ??= {
		[mp]: fa(e).includes("-"),
		[hp]: pt == null && e.namespaceURI === "http://www.w3.org/1999/xhtml"
	};
}
var im = /* @__PURE__ */ new Map();
// node_modules/svelte/src/internal/client/dom/elements/bindings/input.js
function am(e, t, n = t) {
	var r = /* @__PURE__ */ new WeakSet();
	nc(e, "input", async (i) => {
		var a = i ? e.defaultValue : e.value;
		if (a = sm(e) ? cm(a) : a, n(a), P !== null && r.add(P), await gu(), a !== (a = t())) {
			var o = e.selectionStart, s = e.selectionEnd, c = e.value.length;
			if (e.value = a ?? "", s !== null) {
				var l = e.value.length;
				o === s && s === c && l > c ? (e.selectionStart = l, e.selectionEnd = l) : (e.selectionStart = o, e.selectionEnd = Math.min(s, l));
			}
		}
	}), (k && e.defaultValue !== e.value || nd(t) == null && e.value) && (n(sm(e) ? cm(e.value) : e.value), P !== null && r.add(P)), ho(() => {
		var n = t();
		e === document.activeElement && r.has(L) || sm(e) && n === cm(e.value) || (e.type !== "date" || n || e.value) && n !== e.value && (e.value = n ?? "");
	});
}
function om(e, t, n = t) {
	nc(e, "change", (t) => {
		n(t ? e.defaultChecked : e.checked);
	}), (k && e.defaultChecked !== e.checked || nd(t) == null) && n(e.checked), ho(() => {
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
	if (hi === void 0) {
		hi = window, gi = document;
		var e = Element.prototype, t = Node.prototype, n = Text.prototype;
		_i = a(t, "firstChild").get, ea = a(t, "nextSibling").get, u(e) && (e[ne] = void 0, e[te] = null, e[re] = void 0, e.__e = void 0), u(n) && (n[ie] = void 0);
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
rh = /* @__PURE__ */ n("<button type=\"button\" class=\"chip svelte-mhd6gp\"> </button>"), ih = /* @__PURE__ */ n("<div class=\"peek svelte-mhd6gp\"><strong>256 KiB Remote Header Peek:</strong> <code> </code></div>"), ah = /* @__PURE__ */ n("<span class=\"pill good svelte-mhd6gp\">Recommended</span>"), oh = /* @__PURE__ */ n("<tr><td class=\"svelte-mhd6gp\"><div class=\"quant-cell svelte-mhd6gp\"><strong> </strong> <!></div> <div class=\"mono-sub svelte-mhd6gp\"> <!></div></td><td class=\"nowrap svelte-mhd6gp\"> </td><td class=\"svelte-mhd6gp\"><div class=\"split-bar svelte-mhd6gp\"><div class=\"split-resident svelte-mhd6gp\"></div></div> <div class=\"mono-sub nowrap svelte-mhd6gp\"> </div></td><td class=\"nowrap svelte-mhd6gp\"><div> </div> <div class=\"mono-sub svelte-mhd6gp\"> </div></td><td class=\"nowrap svelte-mhd6gp\"><span> </span></td><td class=\"nowrap svelte-mhd6gp\"><div class=\"row-actions svelte-mhd6gp\"><button type=\"button\" class=\"btn small-btn svelte-mhd6gp\">Copy TOML</button> <button type=\"button\" class=\"btn small-btn svelte-mhd6gp\">Inspect</button></div></td></tr>"), sh = /* @__PURE__ */ n("<div class=\"summary-bar svelte-mhd6gp\"><span><strong> </strong></span> <span> </span> <span> </span> <span> </span></div> <!> <div class=\"table-wrap svelte-mhd6gp\"><table class=\"svelte-mhd6gp\"><thead><tr><th class=\"svelte-mhd6gp\">Quant</th><th class=\"svelte-mhd6gp\">Size</th><th class=\"svelte-mhd6gp\">VRAM Resident vs Streamed</th><th class=\"svelte-mhd6gp\">Est. Speed</th><th class=\"svelte-mhd6gp\">Verdict</th><th class=\"svelte-mhd6gp\">Actions</th></tr></thead><tbody></tbody></table></div>", 1), ch = /* @__PURE__ */ n("<span class=\"pill good svelte-mhd6gp\"> <!></span>"), lh = /* @__PURE__ */ n("<span class=\"pill good svelte-mhd6gp\"> </span>"), uh = /* @__PURE__ */ n("<span class=\"pill warn svelte-mhd6gp\">Hybrid-SSM (n_rs_seq rollback)</span>"), dh = /* @__PURE__ */ n("<div class=\"peek svelte-mhd6gp\"><code> </code></div>"), fh = /* @__PURE__ */ n("<div class=\"inspect-card svelte-mhd6gp\"><div class=\"badges svelte-mhd6gp\"><span class=\"pill neutral svelte-mhd6gp\"> </span> <span class=\"pill neutral svelte-mhd6gp\"> </span> <!> <!> <!></div> <!> <dl class=\"kv-grid svelte-mhd6gp\"><div><dt class=\"svelte-mhd6gp\">Name</dt> <dd class=\"svelte-mhd6gp\"> </dd></div> <div><dt class=\"svelte-mhd6gp\">Layers</dt> <dd class=\"svelte-mhd6gp\"> </dd></div> <div><dt class=\"svelte-mhd6gp\">Context Length</dt> <dd class=\"svelte-mhd6gp\"> </dd></div> <div><dt class=\"svelte-mhd6gp\">Embedding Dim</dt> <dd class=\"svelte-mhd6gp\"> </dd></div> <div><dt class=\"svelte-mhd6gp\">Tensors / Metadata KV</dt> <dd class=\"svelte-mhd6gp\"> </dd></div> <div><dt class=\"svelte-mhd6gp\">External Draft Advice</dt> <dd class=\"svelte-mhd6gp\"> </dd></div></dl></div>"), ph = /* @__PURE__ */ n("<div class=\"advisor svelte-mhd6gp\"><section class=\"panel svelte-mhd6gp\"><h2 class=\"svelte-mhd6gp\">Hugging Face Quant Advisor</h2> <p class=\"sub svelte-mhd6gp\">Rank every GGUF quantization in a repository against your host GPU VRAM and NVMe speed before\n      downloading a single gigabyte.</p> <form class=\"form svelte-mhd6gp\"><div class=\"row-grow svelte-mhd6gp\"><label class=\"field grow svelte-mhd6gp\"><span>Hugging Face Repository</span> <input type=\"text\" placeholder=\"Qwen/Qwen2.5-14B-Instruct-GGUF\" required=\"\" class=\"svelte-mhd6gp\"/></label> <label class=\"field small svelte-mhd6gp\"><span>Revision</span> <input type=\"text\" placeholder=\"main\" class=\"svelte-mhd6gp\"/></label></div> <div class=\"quick-picks svelte-mhd6gp\" aria-label=\"Example repositories\"><span class=\"quick-label svelte-mhd6gp\">Examples:</span> <!></div> <div class=\"row-grow svelte-mhd6gp\"><label class=\"field small svelte-mhd6gp\"><span>Free VRAM Override (GiB)</span> <input type=\"number\" min=\"0.5\" step=\"any\" placeholder=\"auto probe\" class=\"svelte-mhd6gp\"/></label> <label class=\"field small svelte-mhd6gp\"><span>NVMe Override (MiB/s)</span> <input type=\"number\" min=\"10\" step=\"any\" placeholder=\"auto probe\" class=\"svelte-mhd6gp\"/></label></div> <div class=\"actions svelte-mhd6gp\"><label class=\"check svelte-mhd6gp\"><input type=\"checkbox\" class=\"svelte-mhd6gp\"/> <span>Conservative 1-tok/sweep (no draft model)</span></label> <button type=\"submit\" class=\"btn primary svelte-mhd6gp\"> </button></div></form> <!></section> <section class=\"panel svelte-mhd6gp\"><h2 class=\"svelte-mhd6gp\">GGUF Header Inspector (~256 KiB Range Read)</h2> <p class=\"sub svelte-mhd6gp\">Inspect architecture, MoE experts, hybrid-SSM state, and built-in MTP speculation heads on\n      any local file or <code>hf://org/repo:file.gguf</code> URI without downloading weights.</p> <form class=\"inspect-form svelte-mhd6gp\"><input type=\"text\" aria-label=\"GGUF path or hf:// URI\" placeholder=\"hf://org/repo:model-Q4_K_M.gguf or /path/to/model.gguf\" required=\"\" class=\"svelte-mhd6gp\"/> <button type=\"submit\" class=\"btn primary svelte-mhd6gp\"> </button></form> <!></section></div>"), mh = {
	hash: "svelte-mhd6gp",
	code: ".advisor.svelte-mhd6gp {display:grid;gap:14px;}.panel.svelte-mhd6gp {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius-lg);display:grid;gap:12px;padding:14px 16px;}h2.svelte-mhd6gp {font-size:1rem;font-weight:600;margin:0;}.sub.svelte-mhd6gp {color:var(--ls-muted);font-size:0.85rem;margin:0;}.form.svelte-mhd6gp {display:grid;gap:10px;}.row-grow.svelte-mhd6gp {align-items:end;display:flex;flex-wrap:wrap;gap:10px;}.field.svelte-mhd6gp {display:grid;font-size:0.85rem;gap:4px;}.field.grow.svelte-mhd6gp {flex:2 1 260px;}.field.small.svelte-mhd6gp {flex:1 1 150px;}.check.svelte-mhd6gp {align-items:center;display:flex;font-size:0.85rem;gap:6px;padding:6px 0;}input[type=\"text\"].svelte-mhd6gp,\n  input[type=\"number\"].svelte-mhd6gp {background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);font:inherit;font-size:0.85rem;min-width:0;padding:6px 10px;}.inspect-form.svelte-mhd6gp {display:flex;flex-wrap:wrap;gap:8px;}.inspect-form.svelte-mhd6gp input:where(.svelte-mhd6gp) {flex:1 1 280px;}.quick-picks.svelte-mhd6gp {align-items:center;display:flex;flex-wrap:wrap;gap:6px;}.quick-label.svelte-mhd6gp {color:var(--ls-muted);font-size:0.78rem;}.chip.svelte-mhd6gp {background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:999px;color:var(--ls-muted);cursor:pointer;font:inherit;font-size:0.78rem;padding:2px 10px;}.chip.svelte-mhd6gp:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}.actions.svelte-mhd6gp {align-items:center;display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;}.row-actions.svelte-mhd6gp {display:flex;flex-wrap:nowrap;gap:6px;}.nowrap.svelte-mhd6gp {white-space:nowrap;}.btn.svelte-mhd6gp {background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);cursor:pointer;font:inherit;font-size:0.85rem;font-weight:600;padding:6px 12px;}.btn.primary.svelte-mhd6gp {background:var(--ls-accent);border-color:var(--ls-accent);color:var(--ls-accent-ink);}.btn.small-btn.svelte-mhd6gp {font-size:0.78rem;padding:4px 8px;}input.svelte-mhd6gp:focus-visible,\n  .btn.svelte-mhd6gp:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}.btn.svelte-mhd6gp:disabled {cursor:not-allowed;opacity:0.5;}.summary-bar.svelte-mhd6gp {background:var(--ls-panel-strong);border:1px solid var(--ls-border-soft);border-radius:var(--ls-radius);display:flex;flex-wrap:wrap;font-size:0.85rem;gap:14px;padding:8px 12px;}.peek.svelte-mhd6gp {background:var(--ls-panel-strong);border-left:3px solid var(--ls-accent);border-radius:var(--ls-radius);font-size:0.85rem;padding:8px 10px;word-break:break-word;}.table-wrap.svelte-mhd6gp {overflow-x:auto;}table.svelte-mhd6gp {border-collapse:collapse;font-size:0.85rem;min-width:680px;width:100%;}th.svelte-mhd6gp,\n  td.svelte-mhd6gp {border-bottom:1px solid var(--ls-border-soft);padding:8px 10px;text-align:left;vertical-align:top;}th.svelte-mhd6gp {color:var(--ls-muted);font-size:0.78rem;font-weight:600;}tr.recommended.svelte-mhd6gp td:where(.svelte-mhd6gp) {background:var(--ls-panel-strong);}.quant-cell.svelte-mhd6gp {align-items:center;display:flex;flex-wrap:wrap;gap:6px;}.mono-sub.svelte-mhd6gp {color:var(--ls-muted);font-family:monospace;font-size:0.78rem;word-break:break-all;}.split-bar.svelte-mhd6gp {background:var(--ls-panel-strong);border:1px solid var(--ls-border-soft);border-radius:999px;height:8px;margin-bottom:4px;min-width:110px;overflow:hidden;}.split-resident.svelte-mhd6gp {background:var(--ls-good);height:100%;width:var(--pct, 0%);}.pill.svelte-mhd6gp {border:1px solid var(--ls-border);border-radius:999px;display:inline-flex;font-size:0.78rem;font-weight:600;padding:2px 8px;white-space:nowrap;}.pill.good.svelte-mhd6gp {border-color:var(--ls-good);color:var(--ls-good);}.pill.warn.svelte-mhd6gp {border-color:var(--ls-warn);color:var(--ls-warn);}.pill.bad.svelte-mhd6gp {border-color:var(--ls-bad);color:var(--ls-bad);}.pill.neutral.svelte-mhd6gp {border-color:var(--ls-border);color:var(--ls-muted);}.inspect-card.svelte-mhd6gp {display:grid;gap:10px;}.badges.svelte-mhd6gp {display:flex;flex-wrap:wrap;gap:6px;}.kv-grid.svelte-mhd6gp {display:grid;gap:10px 14px;grid-template-columns:repeat(auto-fit, minmax(260px, 1fr));margin:0;}dt.svelte-mhd6gp {color:var(--ls-muted);font-size:0.78rem;font-weight:600;}dd.svelte-mhd6gp {font-size:0.85rem;margin:2px 0 0;}"
};
hs(["click"]);
// src/components/CacheTab.svelte
var hh = /* @__PURE__ */ n("<span class=\"pill warn svelte-1q0kc7b\"> </span>"), gh = /* @__PURE__ */ n("<span class=\"pill neutral svelte-1q0kc7b\"> </span> <!>", 1), _h = /* @__PURE__ */ n("<p class=\"empty svelte-1q0kc7b\">Loading cache inventory…</p>"), eg = /* @__PURE__ */ n("<p class=\"empty svelte-1q0kc7b\">No cached <code>.gguf</code> files found in this directory.</p>"), tg = /* @__PURE__ */ n("<span class=\"pill good svelte-1q0kc7b\">Active</span>"), ng = /* @__PURE__ */ n("<span class=\"pill neutral svelte-1q0kc7b\">Cached</span>"), rg = /* @__PURE__ */ n("<span class=\"muted-note svelte-1q0kc7b\">In use</span>"), ig = /* @__PURE__ */ n("<div class=\"confirm-row svelte-1q0kc7b\"><button type=\"button\" class=\"btn danger svelte-1q0kc7b\">Confirm Delete</button> <button type=\"button\" class=\"btn svelte-1q0kc7b\">Cancel</button></div>"), ag = /* @__PURE__ */ n("<button type=\"button\" class=\"btn svelte-1q0kc7b\">Delete</button>"), og = /* @__PURE__ */ n("<tr><td class=\"svelte-1q0kc7b\"><div class=\"filename svelte-1q0kc7b\"> </div> <div class=\"mono-sub svelte-1q0kc7b\"> </div></td><td class=\"nowrap svelte-1q0kc7b\"> </td><td class=\"nowrap svelte-1q0kc7b\"> </td><td class=\"nowrap svelte-1q0kc7b\"><!></td><td class=\"nowrap svelte-1q0kc7b\"><!></td></tr>"), sg = /* @__PURE__ */ n("<div class=\"table-wrap svelte-1q0kc7b\"><table class=\"svelte-1q0kc7b\"><thead><tr><th class=\"svelte-1q0kc7b\">Artifact</th><th class=\"svelte-1q0kc7b\">Size</th><th class=\"svelte-1q0kc7b\">Modified</th><th class=\"svelte-1q0kc7b\">Status</th><th class=\"svelte-1q0kc7b\">Action</th></tr></thead><tbody></tbody></table></div>"), cg = /* @__PURE__ */ n("<section class=\"panel svelte-1q0kc7b\" aria-label=\"Cached GGUF artifacts\"><div class=\"panel-hdr svelte-1q0kc7b\"><div class=\"svelte-1q0kc7b\"><h2 class=\"svelte-1q0kc7b\">NVMe Model Cache</h2> <p class=\"sub svelte-1q0kc7b\">Cached Hugging Face GGUF artifacts in <code> </code>. Active\n        registered models are protected from deletion.</p></div> <div class=\"hdr-right svelte-1q0kc7b\"><!> <button type=\"button\" class=\"btn svelte-1q0kc7b\">Refresh Cache</button></div></div> <!></section>"), lg = {
	hash: "svelte-1q0kc7b",
	code: ".panel.svelte-1q0kc7b {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius-lg);display:grid;gap:12px;padding:14px 16px;}.panel-hdr.svelte-1q0kc7b {align-items:flex-start;display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;}.panel-hdr.svelte-1q0kc7b > div:where(.svelte-1q0kc7b):first-child {flex:1 1 320px;min-width:0;}.hdr-right.svelte-1q0kc7b {align-items:center;display:flex;flex-wrap:wrap;gap:8px;}h2.svelte-1q0kc7b {font-size:1rem;font-weight:600;margin:0 0 2px;}.sub.svelte-1q0kc7b {color:var(--ls-muted);font-size:0.85rem;margin:0;}.table-wrap.svelte-1q0kc7b {overflow-x:auto;}table.svelte-1q0kc7b {border-collapse:collapse;font-size:0.85rem;min-width:560px;width:100%;}.nowrap.svelte-1q0kc7b {white-space:nowrap;}th.svelte-1q0kc7b,\n  td.svelte-1q0kc7b {border-bottom:1px solid var(--ls-border-soft);padding:8px 10px;text-align:left;vertical-align:top;}th.svelte-1q0kc7b {color:var(--ls-muted);font-size:0.78rem;font-weight:600;}.filename.svelte-1q0kc7b {font-weight:600;}.mono-sub.svelte-1q0kc7b {color:var(--ls-muted);font-family:monospace;font-size:0.78rem;word-break:break-all;}.confirm-row.svelte-1q0kc7b {display:flex;flex-wrap:wrap;gap:6px;}.btn.svelte-1q0kc7b {background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);cursor:pointer;font:inherit;font-size:0.78rem;font-weight:600;padding:4px 10px;}.btn.danger.svelte-1q0kc7b {border-color:var(--ls-bad);color:var(--ls-bad);}.btn.svelte-1q0kc7b:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}.btn.svelte-1q0kc7b:disabled {cursor:not-allowed;opacity:0.5;}.pill.svelte-1q0kc7b {border:1px solid var(--ls-border);border-radius:999px;display:inline-flex;font-size:0.78rem;font-weight:600;padding:2px 8px;white-space:nowrap;}.pill.good.svelte-1q0kc7b {border-color:var(--ls-good);color:var(--ls-good);}.pill.warn.svelte-1q0kc7b {border-color:var(--ls-warn);color:var(--ls-warn);}.pill.neutral.svelte-1q0kc7b {border-color:var(--ls-border);color:var(--ls-muted);}.muted-note.svelte-1q0kc7b,\n  .empty.svelte-1q0kc7b {color:var(--ls-muted);font-size:0.85rem;margin:0;}"
};
hs(["click"]);
// src/components/OverviewTab.svelte
var ug = /* @__PURE__ */ n("Isolated worker <!>", 1), dg = /* @__PURE__ */ n("<span class=\"pill good svelte-1hv0l4q\">Tuned</span>"), fg = /* @__PURE__ */ n("<span class=\"pill neutral svelte-1hv0l4q\">Auto</span>"), pg = /* @__PURE__ */ n("<span class=\"pill neutral svelte-1hv0l4q\"> </span>"), mg = /* @__PURE__ */ n(" <!>", 1), hg = /* @__PURE__ */ n("<div class=\"notice warn svelte-1hv0l4q\" role=\"status\"><strong>Preparing models:</strong> </div>"), gg = /* @__PURE__ */ n("<div class=\"notice bad svelte-1hv0l4q\" role=\"alert\"><strong>Preparation error:</strong> </div>"), _g = /* @__PURE__ */ n("<p class=\"empty svelte-1hv0l4q\">No models registered yet. Add a <code>[[models]]</code> entry with <code>provider = \"layerstream\"</code> or use the Model Advisor tab to pick a quant.</p>"), e_ = /* @__PURE__ */ n("<div class=\"mono-sub svelte-1hv0l4q\"> </div>"), t_ = /* @__PURE__ */ n("<span class=\"pill good svelte-1hv0l4q\">Draft model</span>"), n_ = /* @__PURE__ */ n("<span class=\"pill neutral svelte-1hv0l4q\">N-gram / MTP</span>"), r_ = /* @__PURE__ */ n("<tr><td class=\"svelte-1hv0l4q\"><div class=\"model-id svelte-1hv0l4q\"> </div> <!></td><td class=\"nowrap svelte-1hv0l4q\"><code> </code></td><td class=\"nowrap svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"><!></td></tr>"), i_ = /* @__PURE__ */ n("<div class=\"table-wrap svelte-1hv0l4q\"><table class=\"svelte-1hv0l4q\"><thead><tr><th class=\"svelte-1hv0l4q\">Model ID</th><th class=\"svelte-1hv0l4q\">Architecture</th><th class=\"svelte-1hv0l4q\">Layers</th><th class=\"svelte-1hv0l4q\">Context</th><th class=\"svelte-1hv0l4q\">Size</th><th class=\"svelte-1hv0l4q\">Speculation</th></tr></thead><tbody></tbody></table></div>"), a_ = /* @__PURE__ */ n("<section class=\"cards svelte-1hv0l4q\" aria-label=\"LayerStream status summary\"><article class=\"card svelte-1hv0l4q\"><div class=\"card-hdr svelte-1hv0l4q\"><span class=\"label svelte-1hv0l4q\">Residency</span> <span> </span></div> <strong class=\"value svelte-1hv0l4q\"><!></strong> <span class=\"hint svelte-1hv0l4q\"><!></span></article> <article class=\"card svelte-1hv0l4q\"><div class=\"card-hdr svelte-1hv0l4q\"><span class=\"label svelte-1hv0l4q\">Hardware Profile</span> <!></div> <strong class=\"value svelte-1hv0l4q\"> </strong> <span class=\"hint svelte-1hv0l4q\"> </span></article> <article class=\"card svelte-1hv0l4q\"><div class=\"card-hdr svelte-1hv0l4q\"><span class=\"label svelte-1hv0l4q\">Last Inference</span> <!></div> <strong class=\"value svelte-1hv0l4q\"><!></strong> <span class=\"hint svelte-1hv0l4q\"><!></span></article> <article class=\"card svelte-1hv0l4q\"><div class=\"card-hdr svelte-1hv0l4q\"><span class=\"label svelte-1hv0l4q\">Models &amp; Budget</span> <span class=\"pill neutral svelte-1hv0l4q\"> </span></div> <strong class=\"value svelte-1hv0l4q\"> </strong> <span class=\"hint svelte-1hv0l4q\"> </span></article></section> <!> <!> <section class=\"panel svelte-1hv0l4q\"><div class=\"panel-hdr svelte-1hv0l4q\"><div class=\"svelte-1hv0l4q\"><h2 class=\"svelte-1hv0l4q\">Registered Models</h2> <p class=\"sub svelte-1hv0l4q\">Models currently served over OpenAI-compatible HTTP with automatic idle eviction.</p></div> <div class=\"actions svelte-1hv0l4q\"><button type=\"button\" class=\"btn svelte-1hv0l4q\"> </button> <button type=\"button\" class=\"btn primary svelte-1hv0l4q\"> </button></div></div> <!></section>", 1), o_ = /* @__PURE__ */ n("<div class=\"vram-meter svelte-1hv0l4q\"><div class=\"meter-labels svelte-1hv0l4q\"><span>GPU Memory</span> <span> <!></span></div> <div class=\"meter-track svelte-1hv0l4q\" role=\"progressbar\"><div class=\"meter-fill svelte-1hv0l4q\"></div></div></div>"), s_ = /* @__PURE__ */ n("<p class=\"sub svelte-1hv0l4q\">GPU acceleration is disabled for this session (CPU mode).</p>"), c_ = /* @__PURE__ */ n("<div class=\"warn-text svelte-1hv0l4q\"> </div>"), l_ = /* @__PURE__ */ n("<tr><td class=\"svelte-1hv0l4q\"><div class=\"model-id svelte-1hv0l4q\"> </div> <!></td><td class=\"nowrap svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"><span> </span></td><td class=\"nowrap svelte-1hv0l4q\"> </td><td class=\"nowrap svelte-1hv0l4q\"><span> </span></td></tr>"), u_ = /* @__PURE__ */ n("<div class=\"table-wrap svelte-1hv0l4q\"><table class=\"svelte-1hv0l4q\"><thead><tr><th class=\"svelte-1hv0l4q\">Model</th><th class=\"svelte-1hv0l4q\">Size</th><th class=\"svelte-1hv0l4q\">Storage</th><th class=\"svelte-1hv0l4q\">O_DIRECT</th><th class=\"svelte-1hv0l4q\">Est. Floor</th><th class=\"svelte-1hv0l4q\">Verdict</th></tr></thead><tbody></tbody></table></div>"), d_ = /* @__PURE__ */ n("<section class=\"panel svelte-1hv0l4q\" aria-label=\"Preflight check report\"><div class=\"panel-hdr svelte-1hv0l4q\"><div class=\"svelte-1hv0l4q\"><h2 class=\"svelte-1hv0l4q\">Hardware &amp; Storage Preflight</h2> <p class=\"sub svelte-1hv0l4q\">Live GPU memory, NVMe O_DIRECT bandwidth, and per-model streaming verdicts.</p></div> <span class=\"pill neutral svelte-1hv0l4q\"> </span></div> <!> <!></section>"), f_ = /* @__PURE__ */ n("<button type=\"button\" class=\"copy-btn svelte-1hv0l4q\">Copy</button>"), p_ = /* @__PURE__ */ n("<section class=\"panel svelte-1hv0l4q\" aria-label=\"Runtime diagnostics\"><h2 class=\"svelte-1hv0l4q\">Runtime Diagnostics</h2> <dl class=\"kv-grid svelte-1hv0l4q\"><div><dt class=\"svelte-1hv0l4q\">OpenAI Endpoint</dt> <dd class=\"copy-row svelte-1hv0l4q\"><code> </code> <button type=\"button\" class=\"copy-btn svelte-1hv0l4q\">Copy</button></dd></div> <div><dt class=\"svelte-1hv0l4q\">Prometheus Metrics</dt> <dd class=\"copy-row svelte-1hv0l4q\"><code> </code> <!></dd></div> <div><dt class=\"svelte-1hv0l4q\">Cache Directory</dt> <dd class=\"svelte-1hv0l4q\"><code> </code></dd></div> <div><dt class=\"svelte-1hv0l4q\">I/O Configuration</dt> <dd class=\"svelte-1hv0l4q\"> </dd></div> <div><dt class=\"svelte-1hv0l4q\">Host Capabilities</dt> <dd class=\"svelte-1hv0l4q\"> </dd></div> <div><dt class=\"svelte-1hv0l4q\">Last Telemetry Update</dt> <dd class=\"svelte-1hv0l4q\"> </dd></div></dl></section>"), m_ = /* @__PURE__ */ n("<div class=\"overview svelte-1hv0l4q\"><!> <!> <!></div>"), h_ = {
	hash: "svelte-1hv0l4q",
	code: ".overview.svelte-1hv0l4q {display:grid;gap:14px;}.cards.svelte-1hv0l4q {display:grid;gap:10px;grid-template-columns:repeat(auto-fit, minmax(210px, 1fr));}.card.svelte-1hv0l4q {align-content:start;background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius-lg);display:grid;gap:6px;padding:12px 14px;}.card-hdr.svelte-1hv0l4q {align-items:center;display:flex;gap:8px;justify-content:space-between;}.label.svelte-1hv0l4q {color:var(--ls-muted);font-size:0.78rem;font-weight:600;letter-spacing:0.03em;text-transform:uppercase;}.value.svelte-1hv0l4q {font-size:1rem;font-weight:600;}.hint.svelte-1hv0l4q {color:var(--ls-muted);font-size:0.78rem;}.panel.svelte-1hv0l4q {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius-lg);display:grid;gap:12px;padding:14px 16px;}.panel-hdr.svelte-1hv0l4q {align-items:flex-start;display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;}.panel-hdr.svelte-1hv0l4q > div:where(.svelte-1hv0l4q) {flex:1 1 300px;min-width:0;}h2.svelte-1hv0l4q {font-size:1rem;font-weight:600;margin:0 0 2px;}.sub.svelte-1hv0l4q {color:var(--ls-muted);font-size:0.85rem;margin:0;}.actions.svelte-1hv0l4q {display:flex;flex-wrap:wrap;gap:8px;}.btn.svelte-1hv0l4q {background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);cursor:pointer;font:inherit;font-size:0.85rem;font-weight:600;padding:6px 12px;}.btn.primary.svelte-1hv0l4q {background:var(--ls-accent);border-color:var(--ls-accent);color:var(--ls-accent-ink);}.btn.svelte-1hv0l4q:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}.btn.svelte-1hv0l4q:disabled {cursor:not-allowed;opacity:0.5;}.pill.svelte-1hv0l4q {border:1px solid var(--ls-border);border-radius:999px;display:inline-flex;font-size:0.78rem;font-weight:600;padding:2px 8px;white-space:nowrap;}.pill.good.svelte-1hv0l4q {border-color:var(--ls-good);color:var(--ls-good);}.pill.warn.svelte-1hv0l4q {border-color:var(--ls-warn);color:var(--ls-warn);}.pill.bad.svelte-1hv0l4q {border-color:var(--ls-bad);color:var(--ls-bad);}.pill.neutral.svelte-1hv0l4q {border-color:var(--ls-border);color:var(--ls-muted);}.notice.svelte-1hv0l4q {border:1px solid var(--ls-border);border-radius:var(--ls-radius);font-size:0.85rem;padding:10px 12px;}.notice.warn.svelte-1hv0l4q {border-color:var(--ls-warn);color:var(--ls-warn);}.notice.bad.svelte-1hv0l4q {border-color:var(--ls-bad);color:var(--ls-bad);}.table-wrap.svelte-1hv0l4q {overflow-x:auto;}table.svelte-1hv0l4q {border-collapse:collapse;font-size:0.85rem;min-width:560px;width:100%;}.nowrap.svelte-1hv0l4q {white-space:nowrap;}.copy-row.svelte-1hv0l4q {align-items:center;display:flex;flex-wrap:wrap;gap:6px;}.copy-btn.svelte-1hv0l4q {background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-muted);cursor:pointer;font:inherit;font-size:0.78rem;font-weight:600;padding:2px 6px;}.copy-btn.svelte-1hv0l4q:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}th.svelte-1hv0l4q,\n  td.svelte-1hv0l4q {border-bottom:1px solid var(--ls-border-soft);padding:8px 10px;text-align:left;vertical-align:top;}th.svelte-1hv0l4q {color:var(--ls-muted);font-size:0.78rem;font-weight:600;}.model-id.svelte-1hv0l4q {font-weight:600;}.mono-sub.svelte-1hv0l4q {color:var(--ls-muted);font-family:monospace;font-size:0.78rem;word-break:break-all;}.warn-text.svelte-1hv0l4q {color:var(--ls-warn);font-size:0.78rem;margin-top:2px;}.empty.svelte-1hv0l4q {color:var(--ls-muted);font-size:0.85rem;margin:0;}.vram-meter.svelte-1hv0l4q {display:grid;gap:6px;}.meter-labels.svelte-1hv0l4q {display:flex;font-size:0.85rem;justify-content:space-between;}.meter-track.svelte-1hv0l4q {background:var(--ls-panel-strong);border:1px solid var(--ls-border-soft);border-radius:999px;height:8px;overflow:hidden;}.meter-fill.svelte-1hv0l4q {background:var(--ls-accent);height:100%;width:var(--fill-pct, 0%);}.kv-grid.svelte-1hv0l4q {display:grid;gap:10px 14px;grid-template-columns:repeat(auto-fit, minmax(280px, 1fr));margin:0;}dt.svelte-1hv0l4q {color:var(--ls-muted);font-size:0.78rem;font-weight:600;}dd.svelte-1hv0l4q {font-size:0.85rem;margin:2px 0 0;word-break:break-all;}"
};
hs(["click"]);
// src/components/TuningTab.svelte
var g_ = /* @__PURE__ */ n("<span class=\"pill neutral svelte-xq9wng\"> </span>"), __ = /* @__PURE__ */ n("Measured without saving (profile directory: <code> </code>).", 1), e1 = /* @__PURE__ */ n("· Saved to <code> </code>", 1), t1 = /* @__PURE__ */ n("Profile directory: <code> </code> <!>", 1), n1 = /* @__PURE__ */ n("<div class=\"notice warn svelte-xq9wng\" role=\"status\">One or more buffered candidates appeared OS page-cache influenced; O_DIRECT measurements\n          reflect true cold NVMe streaming throughput.</div>"), r1 = /* @__PURE__ */ n("<span class=\"pill good svelte-xq9wng\">Best</span>"), i1 = /* @__PURE__ */ n("<span class=\"pill warn svelte-xq9wng\">Page-cache</span>"), a1 = /* @__PURE__ */ n("<span class=\"pill good svelte-xq9wng\">Cold I/O</span>"), o1 = /* @__PURE__ */ n("<tr><td class=\"nowrap svelte-xq9wng\"> <!></td><td class=\"nowrap svelte-xq9wng\"><span> </span></td><td class=\"nowrap svelte-xq9wng\"> </td><td class=\"nowrap svelte-xq9wng\"><strong> </strong></td><td class=\"nowrap svelte-xq9wng\"> </td><td class=\"nowrap svelte-xq9wng\"><!></td></tr>"), s1 = /* @__PURE__ */ n("<div class=\"table-wrap svelte-xq9wng\"><table class=\"svelte-xq9wng\"><thead><tr><th class=\"svelte-xq9wng\">Requested I/O</th><th class=\"svelte-xq9wng\">O_DIRECT Active</th><th class=\"svelte-xq9wng\">Threads</th><th class=\"svelte-xq9wng\">Throughput</th><th class=\"svelte-xq9wng\">Elapsed</th><th class=\"svelte-xq9wng\">Cache Flag</th></tr></thead><tbody></tbody></table></div>"), c1 = /* @__PURE__ */ n("<dl class=\"kv-grid svelte-xq9wng\"><div><dt class=\"svelte-xq9wng\">Best Throughput</dt> <dd class=\"svelte-xq9wng\"><strong> </strong></dd></div> <div><dt class=\"svelte-xq9wng\">Best I/O Mode</dt> <dd class=\"svelte-xq9wng\"> </dd></div> <div><dt class=\"svelte-xq9wng\">Best I/O Threads</dt> <dd class=\"svelte-xq9wng\"> </dd></div> <div><dt class=\"svelte-xq9wng\">Best n_batch</dt> <dd class=\"svelte-xq9wng\"> </dd></div></dl> <!>", 1), l1 = /* @__PURE__ */ n("<p class=\"empty svelte-xq9wng\">No saved tuning profile for <code> </code> yet. Run the I/O\n          benchmark above to measure and persist optimal streaming parameters.</p>"), u1 = /* @__PURE__ */ n("<section class=\"panel svelte-xq9wng\"><div class=\"panel-hdr svelte-xq9wng\"><div class=\"svelte-xq9wng\"><h2 class=\"svelte-xq9wng\"> </h2> <p class=\"sub svelte-xq9wng\"><!></p></div> <span> </span></div> <!> <!></section>"), d1 = /* @__PURE__ */ n("<div class=\"tuning svelte-xq9wng\"><section class=\"panel svelte-xq9wng\"><div class=\"panel-hdr svelte-xq9wng\"><div class=\"svelte-xq9wng\"><h2 class=\"svelte-xq9wng\">Quality-Preserving I/O Scheduling Benchmark</h2> <p class=\"sub svelte-xq9wng\">Sweeps <code>O_DIRECT</code> vs buffered reads and I/O thread counts to pick the fastest\n          streaming schedule for your host storage without altering model outputs.</p></div> <!></div> <form class=\"form svelte-xq9wng\"><div class=\"row svelte-xq9wng\"><label class=\"field svelte-xq9wng\"><span>Profile Override</span> <select class=\"svelte-xq9wng\"><option>auto</option><option>edge</option><option>balanced</option><option>performance</option></select></label> <label class=\"field grow svelte-xq9wng\"><span>Optional Local GGUF Path (defaults to probe file in cache_dir)</span> <input type=\"text\" placeholder=\"/path/to/model.gguf\" class=\"svelte-xq9wng\"/></label></div> <div class=\"actions svelte-xq9wng\"><label class=\"check svelte-xq9wng\"><input type=\"checkbox\" class=\"svelte-xq9wng\"/> <span>Dry run (do not persist profile)</span></label> <button type=\"submit\" class=\"btn primary svelte-xq9wng\"> </button></div></form></section> <!></div>"), f1 = {
	hash: "svelte-xq9wng",
	code: ".tuning.svelte-xq9wng {display:grid;gap:14px;}.panel.svelte-xq9wng {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius-lg);display:grid;gap:12px;padding:14px 16px;}.panel-hdr.svelte-xq9wng {align-items:flex-start;display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;}.panel-hdr.svelte-xq9wng > div:where(.svelte-xq9wng) {flex:1 1 320px;min-width:0;}h2.svelte-xq9wng {font-size:1rem;font-weight:600;margin:0 0 2px;}.sub.svelte-xq9wng {color:var(--ls-muted);font-size:0.85rem;margin:0;}.form.svelte-xq9wng {display:grid;gap:10px;}.row.svelte-xq9wng {display:flex;flex-wrap:wrap;gap:10px;}.field.svelte-xq9wng {display:grid;flex:1 1 180px;font-size:0.85rem;gap:4px;}.field.grow.svelte-xq9wng {flex:2 1 280px;}input[type=\"text\"].svelte-xq9wng,\n  select.svelte-xq9wng {background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);font:inherit;font-size:0.85rem;min-width:0;padding:6px 10px;}.actions.svelte-xq9wng {align-items:center;display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;}.check.svelte-xq9wng {align-items:center;display:flex;font-size:0.85rem;gap:6px;}.btn.svelte-xq9wng {background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);cursor:pointer;font:inherit;font-size:0.85rem;font-weight:600;padding:6px 12px;}.btn.primary.svelte-xq9wng {background:var(--ls-accent);border-color:var(--ls-accent);color:var(--ls-accent-ink);}input.svelte-xq9wng:focus-visible,\n  select.svelte-xq9wng:focus-visible,\n  .btn.svelte-xq9wng:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}.btn.svelte-xq9wng:disabled {cursor:not-allowed;opacity:0.5;}.notice.warn.svelte-xq9wng {border:1px solid var(--ls-warn);border-radius:var(--ls-radius);color:var(--ls-warn);font-size:0.85rem;padding:8px 12px;}.kv-grid.svelte-xq9wng {display:grid;gap:10px;grid-template-columns:repeat(auto-fit, minmax(160px, 1fr));margin:0;}dt.svelte-xq9wng {color:var(--ls-muted);font-size:0.78rem;font-weight:600;}dd.svelte-xq9wng {font-size:0.9rem;margin:2px 0 0;}.table-wrap.svelte-xq9wng {overflow-x:auto;}table.svelte-xq9wng {border-collapse:collapse;font-size:0.85rem;min-width:560px;width:100%;}tr.winner.svelte-xq9wng td:where(.svelte-xq9wng) {background:var(--ls-panel-strong);}.nowrap.svelte-xq9wng {white-space:nowrap;}th.svelte-xq9wng,\n  td.svelte-xq9wng {border-bottom:1px solid var(--ls-border-soft);padding:8px 10px;text-align:left;}th.svelte-xq9wng {color:var(--ls-muted);font-size:0.78rem;font-weight:600;}.pill.svelte-xq9wng {border:1px solid var(--ls-border);border-radius:999px;display:inline-flex;font-size:0.78rem;font-weight:600;margin-left:6px;padding:2px 8px;white-space:nowrap;}.pill.good.svelte-xq9wng {border-color:var(--ls-good);color:var(--ls-good);}.pill.warn.svelte-xq9wng {border-color:var(--ls-warn);color:var(--ls-warn);}.pill.neutral.svelte-xq9wng {border-color:var(--ls-border);color:var(--ls-muted);}.empty.svelte-xq9wng {color:var(--ls-muted);font-size:0.85rem;margin:0;}"
}, 
// src/LayerStreamPage.svelte
p1 = /* @__PURE__ */ n("<span> </span> <span class=\"version svelte-troauh\"> </span>", 1), m1 = /* @__PURE__ */ n("<button type=\"button\" role=\"tab\">Model Cache</button> <button type=\"button\" role=\"tab\">I/O Tuning</button>", 1), h1 = /* @__PURE__ */ n("<span class=\"banner-detail svelte-troauh\"> </span>"), g1 = /* @__PURE__ */ n("<div role=\"status\" aria-live=\"polite\"><div class=\"banner-body svelte-troauh\"><strong> </strong> <!></div> <button type=\"button\" class=\"dismiss svelte-troauh\" aria-label=\"Dismiss notification\">×</button></div>"), _1 = /* @__PURE__ */ n("<div class=\"loading svelte-troauh\">Loading LayerStream status…</div>"), e0 = /* @__PURE__ */ n("<main class=\"shell svelte-troauh\"><header class=\"topbar svelte-troauh\"><div class=\"title-block svelte-troauh\"><div class=\"title-row svelte-troauh\"><h1 class=\"svelte-troauh\"> </h1> <!></div> <p class=\"subtitle svelte-troauh\">Oversized dense &amp; MoE GGUF streaming from NVMe with 0 MB idle VRAM.</p></div> <div class=\"controls svelte-troauh\"><div class=\"mode-switch svelte-troauh\" role=\"group\" aria-label=\"Interface complexity\"><button type=\"button\">Simple</button> <button type=\"button\">Advanced</button></div> <button type=\"button\" class=\"btn svelte-troauh\">Refresh</button></div></header> <div class=\"tabs svelte-troauh\" role=\"tablist\" aria-label=\"LayerStream sections\"><button type=\"button\" role=\"tab\">Overview</button> <button type=\"button\" role=\"tab\">Model Advisor</button> <!></div> <!> <!></main>"), t0 = {
	hash: "svelte-troauh",
	code: ".shell.svelte-troauh {background:var(--ls-bg);color:var(--ls-fg);display:grid;gap:14px;padding:16px;}.topbar.svelte-troauh {align-items:flex-start;display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;}.title-block.svelte-troauh {display:grid;gap:4px;}.title-row.svelte-troauh {align-items:center;display:flex;flex-wrap:wrap;gap:8px;}h1.svelte-troauh {font-size:1.25rem;font-weight:600;margin:0;}.version.svelte-troauh {color:var(--ls-muted);font-size:0.78rem;}.subtitle.svelte-troauh {color:var(--ls-muted);font-size:0.85rem;margin:0;}.controls.svelte-troauh {align-items:center;display:flex;flex-wrap:wrap;gap:8px;}.mode-switch.svelte-troauh {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);display:inline-flex;padding:2px;}.seg.svelte-troauh {background:transparent;border:0;border-radius:var(--ls-radius);color:var(--ls-muted);cursor:pointer;font:inherit;font-size:0.78rem;font-weight:600;padding:4px 10px;}.seg.active.svelte-troauh {background:var(--ls-accent);color:var(--ls-accent-ink);}.btn.svelte-troauh {background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);cursor:pointer;font:inherit;font-size:0.85rem;font-weight:600;padding:6px 12px;}.tabs.svelte-troauh {border-bottom:1px solid var(--ls-border);display:flex;flex-wrap:wrap;gap:6px;}.tab.svelte-troauh {background:transparent;border:0;border-bottom:2px solid transparent;color:var(--ls-muted);cursor:pointer;font:inherit;font-size:0.9rem;font-weight:600;padding:8px 12px;}.tab.active.svelte-troauh {border-bottom-color:var(--ls-accent);color:var(--ls-fg);}.seg.svelte-troauh:focus-visible,\n  .btn.svelte-troauh:focus-visible,\n  .tab.svelte-troauh:focus-visible,\n  .dismiss.svelte-troauh:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}.btn.svelte-troauh:disabled {cursor:not-allowed;opacity:0.5;}.pill.svelte-troauh {border:1px solid var(--ls-border);border-radius:999px;display:inline-flex;font-size:0.78rem;font-weight:600;padding:2px 8px;}.pill.good.svelte-troauh {border-color:var(--ls-good);color:var(--ls-good);}.pill.warn.svelte-troauh {border-color:var(--ls-warn);color:var(--ls-warn);}.pill.bad.svelte-troauh {border-color:var(--ls-bad);color:var(--ls-bad);}.pill.neutral.svelte-troauh {border-color:var(--ls-border);color:var(--ls-muted);}.banner.svelte-troauh {align-items:center;background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius);display:flex;font-size:0.85rem;gap:10px;justify-content:space-between;padding:10px 12px;}.banner.good.svelte-troauh {border-color:var(--ls-good);}.banner.warn.svelte-troauh {border-color:var(--ls-warn);}.banner.bad.svelte-troauh {border-color:var(--ls-bad);}.banner-body.svelte-troauh {align-items:baseline;display:flex;flex-wrap:wrap;gap:4px 10px;}.banner-detail.svelte-troauh {color:var(--ls-muted);word-break:break-word;}.dismiss.svelte-troauh {background:transparent;border:0;color:var(--ls-muted);cursor:pointer;font:inherit;font-size:1rem;padding:0 4px;}.loading.svelte-troauh {color:var(--ls-muted);font-size:0.9rem;padding:16px 0;}"
};
function n0(e, t) {
	lt(t, !0), ip(e, t0);
	let n = /* @__PURE__ */ R(fi(function() {
		try {
			return typeof window > "u" || !window.localStorage ? "simple" : window.localStorage.getItem("layerstream.ui.viewMode") === "advanced" ? "advanced" : "simple";
		} catch {
			return "simple";
		}
	}())), r = /* @__PURE__ */ R("overview"), i = /* @__PURE__ */ R(!0), a = /* @__PURE__ */ R(null), o = /* @__PURE__ */ R(null), s = /* @__PURE__ */ R(null), c = /* @__PURE__ */ R(null), l = /* @__PURE__ */ R(null), u = /* @__PURE__ */ R(null), d = /* @__PURE__ */ R(null), f = /* @__PURE__ */ R(null), p = !0, m = null, h = 0;
	function g(e) {
		z(n, fi(e)), function(e) {
			try {
				if (typeof window > "u" || !window.localStorage) return;
				window.localStorage.setItem(nh, e);
			} catch {}
		}(e), e === "simple" && (q(r) === "cache" || q(r) === "tuning") && z(r, "overview"), e === "advanced" && (q(d) || y(), q(f) || b());
	}
	function _(e, n, r) {
		z(o, {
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
			z(s, e), h = 0, (q(o)?.title === "Refresh failed" || q(o)?.title === "Connection interrupted") && z(o, null);
		} catch (t) {
			if (!p || n.signal.aborted) return;
			e ? (h += 1) >= 2 && z(o, {
				tone: "warn",
				title: "Connection interrupted",
				detail: `Retrying automatically… (${um(t)})`
			}) : (h = 0, z(o, {
				tone: "bad",
				title: "Refresh failed",
				detail: um(t)
			}));
		} finally {
			m === n && (m = null), p && !n.signal.aborted && z(i, !1);
		}
	}
	async function y() {
		try {
			let e = await lm(t.host, "cache_list", {});
			return p && z(d, e), !0;
		} catch (e) {
			return p && _("bad", "Cache list failed", um(e)), !1;
		}
	}
	async function b() {
		try {
			let e = await lm(t.host, "tune", { mode: "inspect" });
			p && z(f, e);
		} catch (e) {
			p && _("bad", "Tuning inspect failed", um(e));
		}
	}
	async function x(e, t) {
		z(a, fi(e)), z(o, null);
		try {
			await t();
		} catch (t) {
			_("bad", `${e} failed`, um(t));
		} finally {
			p && z(a, null);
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
			p && (z(c, e), _("good", "Preflight check complete", e.hardware_profile.label));
		});
	}
	function w(e) {
		x("Quant advisor", async () => {
			let n = await lm(t.host, "recommend", e);
			p && (z(l, n), _("good", `Ranked ${n.candidates.length} quant(s)`, `${n.repo_id}@${n.revision}`));
		});
	}
	function T(e) {
		x("Inspect GGUF", async () => {
			let n = await lm(t.host, "inspect", { spec: e });
			p && (z(u, n), _("good", "GGUF header inspected", n.summary_line ?? n.architecture));
		});
	}
	function E(e, t) {
		typeof navigator < "u" && navigator.clipboard?.writeText ? navigator.clipboard.writeText(t).then(() => _("good", `Copied ${e}`)).catch(() => _("warn", "Clipboard unavailable", t)) : _("warn", "Clipboard unavailable", t);
	}
	function ee(e) {
		x("Delete cached model", async () => {
			let n = await lm(t.host, "cache_delete", { relative_path: e });
			if (p && q(d)) {
				let t = q(d).entries.filter((t) => t.relative_path !== e), n = t.reduce((e, t) => e + t.size_bytes, 0);
				z(d, {
					...q(d),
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
	function te(e) {
		x("I/O benchmark", async () => {
			let n = await lm(t.host, "tune", e);
			p && (z(f, n), await v(!1), _("good", "I/O benchmark complete", n.saved_path ? `Saved profile to ${n.saved_path}` : "Dry run complete"));
		});
	}
	function ne(e) {
		z(r, fi(e)), e === "cache" && !q(d) ? y() : e === "tuning" && !q(f) && b();
	}
	(
	// node_modules/svelte/src/index-client.js
	function(e) {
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
				}()), ic && function(e) {
					throw Error("https://svelte.dev/e/effect_in_teardown");
				}({ rune: e });
			}
			var t = G.f;
			if (!W && t & 32 && st !== null && !st.i) {
				var n = st;
				(n.e ??= []).push(e);
			} else return fo(e);
		}(() => {
			let t = nd(e);
			if (typeof t == "function") return t;
		});
	})(() => {
		p = !0, v(!1), q(n) === "advanced" && (y(), b());
		let e = window.setInterval(() => {
			v(!0);
		}, 5e3);
		return () => {
			p = !1, window.clearInterval(e), m?.abort();
		};
	});
	var re = e0();
	cd("visibilitychange", gi, function() {
		!document.hidden && p && v(!0);
	}), cd("storage", hi, function(e) {
		if (e.key !== "layerstream.ui.viewMode") return;
		let t = e.newValue === "advanced" ? "advanced" : "simple";
		z(n, fi(t)), t === "simple" && (q(r) === "cache" || q(r) === "tuning") && z(r, "overview");
	});
	var ie = B(re), ae = B(ie), oe = B(ae), O = B(oe), se = V(O, !0), k = H(O, 2), ce = (e) => {
		var t = p1(), n = aa(t), r = V(n, !0), i = V(H(n, 2));
		U((e, t) => {
			ap(n, 1, e, "svelte-troauh"), X(r, t), X(i, `v${q(s).version ?? ""}`);
		}, [() => Q(["pill", fm(q(s).state)]), () => dm(q(s).state)]), Y(e, t);
	};
	Z(k, (e) => {
		q(s) && e(ce);
	}), M(oe), fe(2), M(ae);
	var le = H(ae, 2), ue = B(le), A = B(ue), j = H(A, 2);
	M(ue);
	var de = H(ue, 2);
	M(le), M(ie);
	var pe = H(ie, 2), me = B(pe), he = H(me, 2), ge = H(he, 2), _e = (e) => {
		var t = m1(), n = aa(t), i = H(n, 2);
		U(() => {
			nm(n, "aria-selected", q(r) === "cache"), ap(n, 1, Q(["tab", q(r) === "cache" && "active"]), "svelte-troauh"), nm(i, "aria-selected", q(r) === "tuning"), ap(i, 1, Q(["tab", q(r) === "tuning" && "active"]), "svelte-troauh");
		}), J("click", n, () => ne("cache")), J("click", i, () => ne("tuning")), Y(e, t);
	};
	Z(ge, (e) => {
		q(n) === "advanced" && e(_e);
	}), M(pe);
	var et = H(pe, 2), tt = (e) => {
		var t = g1(), n = B(t), r = B(n), i = V(r, !0), a = H(r, 2), s = (e) => {
			var t = h1(), n = V(t, !0);
			U(() => X(n, q(o).detail)), Y(e, t);
		};
		Z(a, (e) => {
			q(o).detail && e(s);
		}), M(n);
		var c = H(n, 2);
		M(t), U(() => {
			ap(t, 1, Q(["banner", q(o).tone]), "svelte-troauh"), X(i, q(o).title);
		}), J("click", c, () => z(o, null)), Y(e, t);
	};
	Z(et, (e) => {
		q(o) && e(tt);
	});
	var nt = H(et, 2), rt = (e) => {
		Y(e, _1());
	}, it = (e) => {
		(function(e, t) {
			lt(t, !0), ip(e, h_);
			let n = /* @__PURE__ */ gt(() => t.status ? fm(t.status.state) : "neutral"), r = /* @__PURE__ */ gt(() => {
				if (!t.check || t.check.gpu_total_mib == null || t.check.gpu_total_mib <= 0 || t.check.gpu_free_mib == null) return null;
				let e = Math.max(0, t.check.gpu_total_mib - t.check.gpu_free_mib);
				return Math.min(100, Math.round(e / t.check.gpu_total_mib * 100));
			}), i = /* @__PURE__ */ gt(() => t.status ? function(e) {
				let t = e.replace(/\/+$/, "");
				return t.endsWith("/v1") ? `${t.slice(0, -3)}/metrics` : `${t}/metrics`;
			}(t.status.endpoint_url) : null);
			var a = m_(), o = B(a), s = (e) => {
				var r = a_(), i = aa(r), a = B(i), o = B(a), s = H(B(o), 2), c = V(s, !0);
				M(o);
				var l = H(o, 2), u = B(l), d = (e) => {
					Y(e, gd("GPU Worker Warm"));
				}, f = (e) => {
					Y(e, gd("0 MB Idle VRAM"));
				};
				Z(u, (e) => {
					t.status.loaded ? e(d) : e(f, -1);
				}), M(l);
				var p = H(l, 2), m = B(p), h = (e) => {
					var n = ug(), r = H(aa(n)), i = (e) => {
						var n = gd();
						U(() => X(n, `· PID ${t.status.worker_pid ?? ""}`)), Y(e, n);
					}, a = (e) => {
						Y(e, gd("· reaped"));
					};
					Z(r, (e) => {
						t.status.worker_pid ? e(i) : e(a, -1);
					}), Y(e, n);
				}, g = (e) => {
					Y(e, gd("In-process runtime"));
				};
				Z(m, (e) => {
					t.status.worker_isolated ? e(h) : e(g, -1);
				}), M(p), M(a);
				var _ = H(a, 2), v = B(_), y = H(B(v), 2), b = (e) => {
					Y(e, dg());
				}, x = (e) => {
					Y(e, fg());
				};
				Z(y, (e) => {
					t.status.tuned_profile_loaded ? e(b) : e(x, -1);
				}), M(v);
				var S = H(v, 2), C = V(S, !0), w = V(H(S, 2));
				M(_);
				var T = H(_, 2), E = B(T), ee = H(B(E), 2), te = (e) => {
					var n = pg(), r = V(n, !0);
					U((e) => X(r, e), [() => _m(t.status.telemetry.last_io_mib_s)]), Y(e, n);
				};
				Z(ee, (e) => {
					t.status.telemetry.last_io_mib_s > 0 && e(te);
				}), M(E);
				var ne = H(E, 2), re = B(ne), ie = (e) => {
					var n = gd();
					U((e) => X(n, `${e ?? ""} tok/s`), [() => t.status.telemetry.last_decode_tok_s.toFixed(1)]), Y(e, n);
				}, ae = (e) => {
					Y(e, gd("—"));
				};
				Z(re, (e) => {
					t.status.telemetry.last_decode_tok_s > 0 ? e(ie) : e(ae, -1);
				}), M(ne);
				var D = H(ne, 2), oe = B(D), O = (e) => {
					var n = mg(), r = aa(n), i = H(r), a = (e) => {
						var n = gd();
						U(() => X(n, `· ${t.status.telemetry.last_resident_layers ?? ""}/${t.status.telemetry.last_total_layers ?? ""} layers pinned`)), Y(e, n);
					};
					Z(i, (e) => {
						t.status.telemetry.last_total_layers > 0 && e(a);
					}), U(() => X(r, `${t.status.telemetry.last_model_id ?? ""} `)), Y(e, n);
				}, se = (e) => {
					var n = gd();
					U(() => X(n, `${t.status.telemetry.requests_total ?? ""} request${t.status.telemetry.requests_total === 1 ? "" : "s"} served`)), Y(e, n);
				};
				Z(oe, (e) => {
					t.status.telemetry.last_model_id ? e(O) : e(se, -1);
				}), M(D), M(T);
				var k = H(T, 2), ce = B(k), le = V(H(B(ce), 2));
				M(ce);
				var ue = H(ce, 2), A = V(ue), j = V(H(ue, 2));
				M(k), M(i);
				var de = H(i, 2), fe = (e) => {
					var n = hg(), r = H(B(n));
					M(n), U(() => X(r, ` ${t.status.loading_status ?? ""}`)), Y(e, n);
				};
				Z(de, (e) => {
					t.status.loading_status && e(fe);
				});
				var pe = H(de, 2), me = (e) => {
					var n = gg(), r = H(B(n));
					M(n), U(() => X(r, ` ${t.status.loading_error ?? ""}`)), Y(e, n);
				};
				Z(pe, (e) => {
					t.status.loading_error && e(me);
				});
				var he = H(pe, 2), ge = B(he), _e = H(B(ge), 2), et = B(_e), tt = V(et, !0), nt = H(et, 2), rt = V(nt, !0);
				M(_e), M(ge);
				var it = H(ge, 2), at = (e) => {
					Y(e, _g());
				}, N = (e) => {
					var n = i_(), r = B(n), i = H(B(r));
					_f(i, 21, () => t.status.models, (e) => e.id, (e, n) => {
						var r = r_(), i = B(r), a = B(i), o = V(a, !0), s = H(a, 2), c = (e) => {
							var t = e_(), r = V(t, !0);
							U(() => X(r, q(n).path)), Y(e, t);
						};
						Z(s, (e) => {
							t.viewMode === "advanced" && e(c);
						}), M(i);
						var l = H(i), u = V(B(l), !0);
						M(l);
						var d = H(l), f = V(d, !0), p = H(d), m = V(p, !0), h = H(p), g = V(h, !0), _ = H(h), v = B(_), y = (e) => {
							Y(e, t_());
						}, b = (e) => {
							Y(e, n_());
						};
						Z(v, (e) => {
							q(n).has_draft ? e(y) : e(b, -1);
						}), M(_), M(r), U((e) => {
							X(o, q(n).id), X(u, q(n).architecture), X(f, q(n).n_layers), X(m, q(n).context_length ?? "—"), X(g, e);
						}, [() => hm(q(n).file_gib)]), Y(e, r);
					}), M(i), M(r), M(n), Y(e, n);
				};
				Z(it, (e) => {
					t.status.models.length === 0 ? e(at) : e(N, -1);
				}), M(he), U((e, r) => {
					ap(s, 1, Q(["pill", q(n)]), "svelte-1hv0l4q"), X(c, e), X(C, t.status.hardware_profile.label), X(w, `${t.status.hardware_profile.backend ?? ""} · ${t.status.hardware_profile.topology ?? ""} · ${t.status.hardware_profile.storage ?? ""}`), X(le, `KV ${t.status.kv_cache_type ?? ""}`), X(A, `${t.status.models.length ?? ""} model${t.status.models.length === 1 ? "" : "s"}`), X(j, `VRAM ${r ?? ""} · idle timeout ${t.status.idle_timeout_secs ?? ""}s`), $(et, "disabled", t.busyOp !== null), X(tt, t.busyOp === "Preflight check" ? "Probing…" : "Run Preflight Check"), $(nt, "disabled", t.busyOp !== null || !t.status.loaded), X(rt, t.busyOp === "Unload worker" ? "Unloading…" : "Unload to 0 MB VRAM");
				}, [() => dm(t.status.state), () => t.status.vram_budget_auto ? "auto" : gm(t.status.vram_budget_mb)]), J("click", et, function(...e) {
					t.onRunCheck?.apply(this, e);
				}), J("click", nt, function(...e) {
					t.onUnload?.apply(this, e);
				}), Y(e, r);
			};
			Z(o, (e) => {
				t.status && e(s);
			});
			var c = H(o, 2), l = (e) => {
				var n = d_(), i = B(n), a = V(H(B(i), 2));
				M(i);
				var o = H(i, 2), s = (e) => {
					var n = o_(), i = B(n), a = H(B(i), 2), o = B(a), s = H(o), c = (e) => {
						var t = gd();
						U(() => X(t, `(${q(r) ?? ""}% used)`)), Y(e, t);
					};
					Z(s, (e) => {
						q(r) !== null && e(c);
					}), M(a), M(i);
					var l = H(i, 2);
					nm(l, "aria-valuemin", 0), nm(l, "aria-valuemax", 100);
					var u = B(l);
					let d;
					M(l), M(n), U((e, t) => {
						X(o, `${e ?? ""} free of ${t ?? ""} `), nm(l, "aria-valuenow", q(r) ?? 0), d = sp(u, "", d, { "--fill-pct": `${q(r) ?? 0}%` });
					}, [() => gm(t.check.gpu_free_mib), () => gm(t.check.gpu_total_mib)]), Y(e, n);
				}, c = (e) => {
					Y(e, s_());
				};
				Z(o, (e) => {
					t.check.use_gpu && t.check.gpu_total_mib != null && t.check.gpu_free_mib != null ? e(s) : t.check.use_gpu || e(c, 1);
				});
				var l = H(o, 2), u = (e) => {
					var n = u_(), r = B(n), i = H(B(r));
					_f(i, 21, () => t.check.models, (e) => e.id, (e, t) => {
						var n = l_(), r = B(n), i = B(r), a = V(i, !0), o = H(i, 2), s = (e) => {
							var n = c_(), r = V(n, !0);
							U(() => X(r, q(t).warning)), Y(e, n);
						};
						Z(o, (e) => {
							q(t).warning && e(s);
						}), M(r);
						var c = H(r), l = V(c, !0), u = H(c), d = V(u, !0), f = H(u), p = B(f), m = V(p, !0);
						M(f);
						var h = H(f), g = V(h, !0), _ = H(h), v = B(_), y = V(v, !0);
						M(_), M(n), U((e, n, r, i, o) => {
							X(a, q(t).id), X(l, e), X(d, n), ap(p, 1, Q(["pill", q(t).direct_io ? "good" : "warn"]), "svelte-1hv0l4q"), X(m, q(t).direct_io ? "Active" : "Buffered"), X(g, r), ap(v, 1, i, "svelte-1hv0l4q"), X(y, o);
						}, [
							() => hm(q(t).size_gib),
							() => _m(q(t).storage_mib_s),
							() => q(t).fits_in_vram ? "Full VRAM" : q(t).est_base_tps > 0 ? `${q(t).est_base_tps.toFixed(2)} tok/s` : "—",
							() => Q(["pill", mm(q(t).verdict)]),
							() => pm(q(t).verdict)
						]), Y(e, n);
					}), M(i), M(r), M(n), Y(e, n);
				};
				Z(l, (e) => {
					t.check.models.length > 0 && e(u);
				}), M(n), U((e) => X(a, `Cache I/O: ${e ?? ""}`), [() => _m(t.check.cache_storage_mib_s)]), Y(e, n);
			};
			Z(c, (e) => {
				t.check && e(l);
			});
			var u = H(c, 2), d = (e) => {
				var n = p_(), r = H(B(n), 2), a = B(r), o = H(B(a), 2), s = B(o), c = V(s, !0), l = H(s, 2);
				M(o), M(a);
				var u = H(a, 2), d = H(B(u), 2), f = B(d), p = V(f, !0), m = H(f, 2), h = (e) => {
					var n = f_();
					J("click", n, () => t.onCopySnippet("Prometheus /metrics URL", q(i))), Y(e, n);
				};
				Z(m, (e) => {
					q(i) && e(h);
				}), M(d), M(u);
				var g = H(u, 2), _ = H(B(g), 2), v = V(B(_), !0);
				M(_), M(g);
				var y = H(g, 2), b = V(H(B(y), 2));
				M(y);
				var x = H(y, 2), S = V(H(B(x), 2));
				M(x);
				var C = H(x, 2), w = V(H(B(C), 2), !0);
				M(C), M(r), M(n), U((e) => {
					X(c, t.status.endpoint_url), X(p, q(i)), X(v, t.status.cache_dir), X(b, `O_DIRECT ${t.status.prefer_direct_io ? "preferred" : "off"} · threads ${t.status.io_threads ?? t.status.hardware_profile.recommended_io_threads ?? ""}`), X(S, `model_assets=${t.status.negotiated_capabilities.model_assets ? "yes" : "no"} ·
            plugin_status=${t.status.negotiated_capabilities.plugin_status ? "yes" : "no"}`), X(w, e);
				}, [() => eh(t.status.telemetry.last_updated_unix_secs)]), J("click", l, () => t.onCopySnippet("OpenAI endpoint URL", t.status.endpoint_url)), Y(e, n);
			};
			Z(u, (e) => {
				t.status && t.viewMode === "advanced" && e(d);
			}), M(a), Y(e, a), ut();
		})(e, {
			get status() {
				return q(s);
			},
			get check() {
				return q(c);
			},
			get viewMode() {
				return q(n);
			},
			get busyOp() {
				return q(a);
			},
			onUnload: S,
			onRunCheck: C,
			onCopySnippet: E
		});
	}, at = (e) => {
		(function(e, t) {
			lt(t, !0), ip(e, mh);
			let n = /* @__PURE__ */ R(""), r = /* @__PURE__ */ R(""), i = /* @__PURE__ */ R(null), a = /* @__PURE__ */ R(null), o = /* @__PURE__ */ R(!1), s = /* @__PURE__ */ R(""), c = [
				"Qwen/Qwen2.5-14B-Instruct-GGUF",
				"unsloth/Qwen3-30B-A3B-GGUF",
				"bartowski/Llama-3.3-70B-Instruct-GGUF"
			];
			var l = ph(), u = B(l), d = H(B(u), 4), f = B(d), p = B(f), m = H(B(p), 2);
			_p(m), M(p);
			var h = H(p, 2), g = H(B(h), 2);
			_p(g), M(h), M(f);
			var _ = H(f, 2);
			_f(H(B(_), 2), 16, () => c, (e) => e, (e, t) => {
				var i = rh(), a = V(i, !0);
				U(() => X(a, t)), J("click", i, () => function(e) {
					z(n, fi(e)), z(r, "");
				}(t)), Y(e, i);
			}), M(_);
			var v = H(_, 2), y = B(v), b = H(B(y), 2);
			_p(b), M(y);
			var x = H(y, 2), S = H(B(x), 2);
			_p(S), M(x), M(v);
			var C = H(v, 2), w = B(C), T = B(w);
			_p(T), fe(2), M(w);
			var E = H(w, 2), ee = V(E, !0);
			M(C), M(d);
			var te = H(d, 2), ne = (e) => {
				var n = sh(), r = aa(n), i = B(r), a = V(B(i));
				M(i);
				var o = H(i, 2), c = V(o), l = H(o, 2), u = V(l), d = V(H(l, 2));
				M(r);
				var f = H(r, 2), p = (e) => {
					var n = ih(), r = V(H(B(n), 2), !0);
					M(n), U(() => X(r, t.recommendation.header_peek)), Y(e, n);
				};
				Z(f, (e) => {
					t.recommendation.header_peek && e(p);
				});
				var m = H(f, 2), h = B(m), g = H(B(h));
				_f(g, 21, () => t.recommendation.candidates, (e) => e.hf_uri, (e, n) => {
					var r = oh(), i = B(r), a = B(i), o = B(a), c = V(o, !0), l = H(o, 2), u = (e) => {
						Y(e, ah());
					};
					Z(l, (e) => {
						q(n).recommended && e(u);
					}), M(a);
					var d = H(a, 2), f = B(d), p = H(f), m = (e) => {
						var t = gd();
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
					var E = H(S), ee = B(E), te = V(ee, !0);
					M(E);
					var ne = H(E), re = B(ne), ie = B(re), ae = H(ie, 2);
					M(re), M(ne), M(r), U((e, i, a, o, s, l) => {
						ap(r, 1, Q({ recommended: q(n).recommended }), "svelte-mhd6gp"), X(c, q(n).candidate.quant), X(f, `${q(n).candidate.primary_file ?? ""} `), X(g, e), b = sp(y, "", b, { "--pct": i }), X(x, `${q(n).pinned_pct ?? ""}% VRAM · ${100 - q(n).pinned_pct}% NVMe`), X(w, `${a ?? ""}–${o ?? ""} tok/s`), X(T, `load ~${s ?? ""}s`), ap(ee, 1, l, "svelte-mhd6gp"), X(te, q(n).verdict), $(ae, "disabled", t.busyOp !== null);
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
						() => Q(["pill", function(e) {
							let t = e.trim().toUpperCase();
							return t === "RESIDENT" || t === "GOOD" || t.includes("VRAM") || t.includes("FIT") || t.includes("HYBRID") ? "good" : t === "VERY_SLOW" || t === "TOO_SLOW_DISK" || t.includes("TOO SLOW") || t.includes("TOO_SLOW") || t.includes("OOM") ? "bad" : t === "SLOW" || t.includes("HEAVY") || t.includes("STREAM") || t.includes("WARN") ? "warn" : "neutral";
						}(q(n).verdict)])
					]), J("click", ie, () => t.onCopySnippet("Mesh [[models]] snippet", function(e, t, n) {
						let r = [
							"[[models]]",
							`model = "${e}"`,
							"provider = \"layerstream\"",
							`variant = "${n.candidate.primary_file}"`
						], i = t.trim();
						return i && i !== "main" && (r.push("[models.source]"), r.push(`revision = "${i}"`)), r.join("\n");
					}(t.recommendation.repo_id, t.recommendation.revision, q(n)))), J("click", ae, () => function(e) {
						z(s, fi(e.hf_uri)), t.onInspect(e.hf_uri);
					}(q(n))), Y(e, r);
				}), M(g), M(h), M(m), U((e, n) => {
					X(a, `${t.recommendation.repo_id ?? ""}@${t.recommendation.revision ?? ""}`), X(c, `VRAM: ${e ?? ""} GiB`), X(u, `Storage: ${n ?? ""}`), X(d, `Draft: ${t.recommendation.draft_enabled ? "enabled" : "off"}`);
				}, [() => t.recommendation.free_vram_gib.toFixed(1), () => _m(t.recommendation.storage_mib_s)]), Y(e, n);
			};
			Z(te, (e) => {
				t.recommendation && e(ne);
			}), M(u);
			var re = H(u, 2), ie = H(B(re), 4), ae = B(ie);
			_p(ae);
			var D = H(ae, 2), oe = V(D, !0);
			M(ie);
			var O = H(ie, 2), se = (e) => {
				var n = fh(), r = B(n), i = B(r), a = V(i), o = H(i, 2), s = V(o), c = H(o, 2), l = (e) => {
					var n = ch(), r = B(n), i = H(r), a = (e) => {
						var n = gd();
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
					var n = lh(), r = V(n);
					U(() => X(r, `MTP ${t.inspection.mtp_layers ?? ""} heads (self-speculation)`)), Y(e, n);
				};
				Z(u, (e) => {
					t.inspection.has_mtp && e(d);
				});
				var f = H(u, 2), p = (e) => {
					Y(e, uh());
				};
				Z(f, (e) => {
					t.inspection.is_hybrid_ssm && e(p);
				}), M(r);
				var m = H(r, 2), h = (e) => {
					var n = dh(), r = V(B(n), !0);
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
				var ee = H(T, 2), te = V(H(B(ee), 2), !0);
				M(ee), M(g), M(n), U(() => {
					X(a, `arch: ${t.inspection.architecture ?? ""}`), X(s, `GGUF v${t.inspection.gguf_version ?? ""}`), X(v, t.inspection.name ?? "—"), X(b, t.inspection.block_count ?? "—"), X(S, t.inspection.context_length ?? "—"), X(w, t.inspection.embedding_length ?? "—"), X(E, `${t.inspection.tensor_count ?? ""} / ${t.inspection.kv_count ?? ""}`), X(te, t.inspection.has_mtp ? "Built-in MTP ready" : "Recommended for faster streaming");
				}), Y(e, n);
			};
			Z(O, (e) => {
				t.inspection && e(se);
			}), M(re), M(l), U((e, n) => {
				$(E, "disabled", e), X(ee, t.busyOp === "Quant advisor" ? "Analyzing repo…" : "Recommend Quants"), $(D, "disabled", n), X(oe, t.busyOp === "Inspect GGUF" ? "Inspecting…" : "Inspect Header");
			}, [() => t.busyOp !== null || !q(n).trim(), () => t.busyOp !== null || !q(s).trim()]), cd("submit", d, function(e) {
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
			}), am(m, () => q(n), (e) => z(n, e)), am(g, () => q(r), (e) => z(r, e)), am(b, () => q(i), (e) => z(i, e)), am(S, () => q(a), (e) => z(a, e)), om(T, () => q(o), (e) => z(o, e)), cd("submit", ie, function(e) {
				e.preventDefault();
				let n = q(s).trim();
				n && t.onInspect(n);
			}), am(ae, () => q(s), (e) => z(s, e)), Y(e, l), ut();
		})(e, {
			get recommendation() {
				return q(l);
			},
			get inspection() {
				return q(u);
			},
			get busyOp() {
				return q(a);
			},
			onRecommend: w,
			onInspect: T,
			onCopySnippet: E
		});
	}, N = (e) => {
		(function(e, t) {
			lt(t, !0), ip(e, lg);
			let n = /* @__PURE__ */ R(null), r = /* @__PURE__ */ gt(() => t.cache ? t.cache.entries.filter((e) => !e.active).reduce((e, t) => e + t.size_gib, 0) : 0);
			var i = cg(), a = B(i), o = B(a), s = H(B(o), 2), c = V(H(B(s)), !0);
			fe(), M(s), M(o);
			var l = H(o, 2), u = B(l), d = (e) => {
				var n = gh(), i = aa(n), a = V(i), o = H(i, 2), s = (e) => {
					var t = hh(), n = V(t);
					U((e) => X(n, `${e ?? ""} reclaimable`), [() => hm(q(r))]), Y(e, t);
				};
				Z(o, (e) => {
					q(r) > .01 && e(s);
				}), U((e) => X(a, `${t.cache.entry_count ?? ""} file${t.cache.entry_count === 1 ? "" : "s"} · ${e ?? ""}`), [() => hm(t.cache.total_gib)]), Y(e, n);
			};
			Z(u, (e) => {
				t.cache && e(d);
			});
			var f = H(u, 2);
			M(l), M(a);
			var p = H(a, 2), m = (e) => {
				Y(e, _h());
			}, h = (e) => {
				Y(e, eg());
			}, g = (e) => {
				var r = sg(), i = B(r), a = H(B(i));
				_f(a, 21, () => t.cache.entries, (e) => e.relative_path, (e, r) => {
					var i = og(), a = B(i), o = B(a), s = V(o, !0), c = V(H(o, 2), !0);
					M(a);
					var l = H(a), u = V(l, !0), d = H(l), f = V(d, !0), p = H(d), m = B(p), h = (e) => {
						Y(e, tg());
					}, g = (e) => {
						Y(e, ng());
					};
					Z(m, (e) => {
						q(r).active ? e(h) : e(g, -1);
					}), M(p);
					var _ = H(p), v = B(_), y = (e) => {
						Y(e, rg());
					}, b = (e) => {
						var i = ig(), a = B(i), o = H(a, 2);
						M(i), U(() => {
							$(a, "disabled", t.busyOp !== null), $(o, "disabled", t.busyOp !== null);
						}), J("click", a, () => function(e) {
							z(n, null), t.onDeleteCache(e);
						}(q(r).relative_path)), J("click", o, () => z(n, null)), Y(e, i);
					}, x = (e) => {
						var i = ag();
						U(() => $(i, "disabled", t.busyOp !== null)), J("click", i, () => function(e) {
							z(n, fi(e));
						}(q(r).relative_path)), Y(e, i);
					};
					Z(v, (e) => {
						q(r).active ? e(y) : q(n) === q(r).relative_path ? e(b, 1) : e(x, -1);
					}), M(_), M(i), U((e, t) => {
						X(s, q(r).filename), X(c, q(r).relative_path), X(u, e), X(f, t);
					}, [() => hm(q(r).size_gib), () => eh(q(r).modified_unix_secs)]), Y(e, i);
				}), M(a), M(i), M(r), Y(e, r);
			};
			Z(p, (e) => {
				t.cache ? t.cache.entries.length === 0 ? e(h, 1) : e(g, -1) : e(m);
			}), M(i), U(() => {
				X(c, t.cache?.cache_dir ?? "…"), $(f, "disabled", t.busyOp !== null);
			}), J("click", f, function(...e) {
				t.onRefreshCache?.apply(this, e);
			}), Y(e, i), ut();
		})(e, {
			get cache() {
				return q(d);
			},
			get busyOp() {
				return q(a);
			},
			onRefreshCache: () => void y(),
			onDeleteCache: ee
		});
	}, ot = (e) => {
		(function(e, t) {
			lt(t, !0), ip(e, f1);
			let n = /* @__PURE__ */ R("auto"), r = /* @__PURE__ */ R(""), i = /* @__PURE__ */ R(!1), a = /* @__PURE__ */ gt(() => t.tune?.profile?.candidates.some((e) => e.cache_influenced) ?? !1), o = /* @__PURE__ */ gt(() => !!(t.tune && t.tune.mode === "run" && !t.tune.saved_path && t.tune.profile));
			function s(e) {
				let n = t.tune?.profile;
				return n != null && e.prefer_direct_io === n.best_prefer_direct_io && e.io_threads === n.best_io_threads;
			}
			var c = d1(), l = B(c), u = B(l), d = H(B(u), 2), f = (e) => {
				var n = g_(), r = V(n);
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
			b.value = b.__value = "performance", M(g), up(g), M(h);
			var x = H(h, 2), S = H(B(x), 2);
			_p(S), M(x), M(m);
			var C = H(m, 2), w = B(C), T = B(w);
			_p(T), fe(2), M(w);
			var E = H(w, 2), ee = V(E, !0);
			M(C), M(p), M(l);
			var te = H(l, 2), ne = (e) => {
				var n = u1(), r = B(n), i = B(r), c = B(i), l = V(c, !0), u = H(c, 2), d = B(u), f = (e) => {
					var n = __(), r = V(H(aa(n)), !0);
					fe(), U(() => X(r, t.tune.tuning_dir)), Y(e, n);
				}, p = (e) => {
					var n = t1(), r = H(aa(n)), i = V(r, !0), a = H(r, 2), o = (e) => {
						var n = e1(), r = V(H(aa(n)), !0);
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
					Y(e, n1());
				};
				Z(g, (e) => {
					q(a) && e(_);
				});
				var v = H(g, 2), y = (e) => {
					var n = c1(), r = aa(n), i = B(r), a = H(B(i), 2), o = V(B(a), !0);
					M(a), M(i);
					var c = H(i, 2), l = V(H(B(c), 2), !0);
					M(c);
					var u = H(c, 2), d = V(H(B(u), 2), !0);
					M(u);
					var f = H(u, 2), p = V(H(B(f), 2), !0);
					M(f), M(r);
					var m = H(r, 2), h = (e) => {
						var n = s1(), r = B(n), i = H(B(r));
						_f(i, 21, () => t.tune.profile.candidates, (e) => `${e.prefer_direct_io}-${e.io_threads}`, (e, t) => {
							var n = o1(), r = B(n), i = B(r), a = H(i), o = (e) => {
								Y(e, r1());
							}, c = /* @__PURE__ */ gt(() => s(q(t)));
							Z(a, (e) => {
								q(c) && e(o);
							}), M(r);
							var l = H(r), u = B(l), d = V(u, !0);
							M(l);
							var f = H(l), p = V(f, !0), m = H(f), h = V(B(m), !0);
							M(m);
							var g = H(m), _ = V(g), v = H(g), y = B(v), b = (e) => {
								Y(e, i1());
							}, x = (e) => {
								Y(e, a1());
							};
							Z(y, (e) => {
								q(t).cache_influenced ? e(b) : e(x, -1);
							}), M(v), M(n), U((e, r) => {
								ap(n, 1, e, "svelte-xq9wng"), X(i, `${q(t).prefer_direct_io ? "O_DIRECT" : "Buffered"} `), ap(u, 1, Q(["pill", q(t).direct_io_active ? "good" : "neutral"]), "svelte-xq9wng"), X(d, q(t).direct_io_active ? "Yes" : "No"), X(p, q(t).io_threads), X(h, r), X(_, `${q(t).elapsed_ms ?? ""} ms`);
							}, [() => Q({ winner: s(q(t)) }), () => _m(q(t).measured_mib_per_s)]), Y(e, n);
						}), M(i), M(r), M(n), Y(e, n);
					};
					Z(m, (e) => {
						t.tune.profile.candidates.length > 0 && e(h);
					}), U((e) => {
						X(o, e), X(l, t.tune.profile.best_prefer_direct_io ? "O_DIRECT" : "Buffered pread"), X(d, t.tune.profile.best_io_threads), X(p, t.tune.profile.best_n_batch);
					}, [() => _m(t.tune.profile.measured_mib_per_s)]), Y(e, n);
				}, b = (e) => {
					var n = l1(), r = V(H(B(n)), !0);
					fe(), M(n), U(() => X(r, t.tune.hardware_profile.label)), Y(e, n);
				};
				Z(v, (e) => {
					t.tune.profile ? e(y) : e(b, -1);
				}), M(n), U(() => {
					X(l, q(o) ? "Unsaved Benchmark Result (Dry Run)" : "Saved Hardware Tuning Profile"), ap(m, 1, Q(["pill", q(o) ? "warn" : t.tune.profile ? "good" : "neutral"]), "svelte-xq9wng"), X(h, q(o) ? "Dry Run" : t.tune.profile ? "Tuned" : "Using Heuristics");
				}), Y(e, n);
			};
			Z(te, (e) => {
				t.tune && e(ne);
			}), M(c), U(() => {
				$(E, "disabled", t.busyOp !== null), X(ee, t.busyOp === "I/O benchmark" ? "Running Sweep…" : "Run I/O Benchmark");
			}), cd("submit", p, function(e) {
				e.preventDefault(), t.onRunTune({
					mode: "run",
					profile: q(n),
					model: q(r).trim() || void 0,
					no_save: q(i)
				});
			}), dp(g, () => q(n), (e) => z(n, g.multiple ? function(e, t) {
				if (D(e) && t.some((e) => typeof e == "object" && !!e)) {
					var n = /* @__PURE__ */ new Map();
					for (var r of e) {
						var i = pi(r);
						i !== r && n.set(i, r);
					}
					for (var a = 0; a < t.length; a++) t[a] = n.get(t[a]) ?? t[a];
				}
				return fi(t);
			}(q(n), e) : e)), am(S, () => q(r), (e) => z(r, e)), om(T, () => q(i), (e) => z(i, e)), Y(e, c), ut();
		})(e, {
			get tune() {
				return q(f);
			},
			get busyOp() {
				return q(a);
			},
			onRunTune: te
		});
	};
	Z(nt, (e) => {
		q(i) && !q(s) ? e(rt) : q(r) === "overview" ? e(it, 1) : q(r) === "advisor" ? e(at, 2) : q(r) === "cache" ? e(N, 3) : e(ot, -1);
	}), M(re), U((e) => {
		sp(re, e), X(se, t.page.label || "LayerStream"), ap(A, 1, Q(["seg", q(n) === "simple" && "active"]), "svelte-troauh"), nm(A, "aria-pressed", q(n) === "simple"), ap(j, 1, Q(["seg", q(n) === "advanced" && "active"]), "svelte-troauh"), nm(j, "aria-pressed", q(n) === "advanced"), $(de, "disabled", q(a) !== null), nm(me, "aria-selected", q(r) === "overview"), ap(me, 1, Q(["tab", q(r) === "overview" && "active"]), "svelte-troauh"), nm(he, "aria-selected", q(r) === "advisor"), ap(he, 1, Q(["tab", q(r) === "advisor" && "active"]), "svelte-troauh");
	}, [() => th(t.host.appearance)]), J("click", A, () => g("simple")), J("click", j, () => g("advanced")), J("click", de, () => v(!1)), J("click", me, () => ne("overview")), J("click", he, () => ne("advisor")), Y(e, re), ut();
}
hs(["click"]);
// node_modules/svelte/src/reactivity/set.js
var r0 = [
	"forEach",
	"isDisjointFrom",
	"isSubsetOf",
	"isSupersetOf"
], i0 = [
	"difference",
	"intersection",
	"symmetricDifference",
	"union"
], a0 = !1, o0 = class e extends Set {
	#e = /* @__PURE__ */ new Map();
	#t = /* @__PURE__ */ R(0);
	#n = /* @__PURE__ */ R(0);
	#r = il || -1;
	constructor(e) {
		if (super(), e) {
			for (var t of e) super.add(t);
			this.#n.v = super.size;
		}
		a0 || this.#a();
	}
	#i(e) {
		return il === this.#r ? /* @__PURE__ */ R(e) : ii(e);
	}
	#a() {
		a0 = !0;
		var t = e.prototype, n = Set.prototype;
		for (let e of r0) t[e] = function(...t) {
			return q(this.#t), n[e].apply(this, t);
		};
		for (let r of i0) t[r] = function(...t) {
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
s0 = /* @__PURE__ */ n("<section class=\"settings svelte-ptojff\"><header class=\"hdr svelte-ptojff\"><h3 class=\"svelte-ptojff\"> </h3> <p class=\"sub svelte-ptojff\">Streaming memory budget, idle eviction, KV quantization, and Hugging Face cache defaults.</p></header> <div class=\"grid svelte-ptojff\"><div class=\"field svelte-ptojff\"><label for=\"ls-vram-budget\">VRAM Budget (<code>auto</code> or MiB)</label> <div class=\"row svelte-ptojff\"><input id=\"ls-vram-budget\" type=\"text\" placeholder=\"auto\" class=\"svelte-ptojff\"/> <button type=\"button\" class=\"svelte-ptojff\">Save</button></div></div> <div class=\"field svelte-ptojff\"><label for=\"ls-idle-timeout\">Idle Eviction Timeout (seconds, 0 = immediate)</label> <div class=\"row svelte-ptojff\"><input id=\"ls-idle-timeout\" type=\"number\" min=\"0\" class=\"svelte-ptojff\"/> <button type=\"button\" class=\"svelte-ptojff\">Save</button></div></div> <div class=\"field svelte-ptojff\"><label for=\"ls-kv-cache\">KV Cache Quantization</label> <div class=\"row svelte-ptojff\"><select id=\"ls-kv-cache\" class=\"svelte-ptojff\"><option>f16 (full precision)</option><option>q8_0 (balanced default)</option><option>q4_0 (lowest VRAM)</option></select></div></div> <div class=\"field svelte-ptojff\"><label for=\"ls-profile\">Hardware Scheduling Profile</label> <div class=\"row svelte-ptojff\"><select id=\"ls-profile\" class=\"svelte-ptojff\"><option>auto (detect hardware)</option><option>edge (low-VRAM / Jetson)</option><option>balanced</option><option>performance</option></select></div></div> <label class=\"field toggle svelte-ptojff\"><input type=\"checkbox\" class=\"svelte-ptojff\"/> <span>Enable low-VRAM edge preset (CPU embeddings + streamed output head)</span></label> <label class=\"field toggle svelte-ptojff\"><input type=\"checkbox\" class=\"svelte-ptojff\"/> <span>Allow streaming oversized models from slow storage (&lt; 150 MiB/s)</span></label> <div class=\"field svelte-ptojff\"><label for=\"ls-draft-model\">Default Speculative Draft Model</label> <div class=\"row svelte-ptojff\"><input id=\"ls-draft-model\" type=\"text\" placeholder=\"auto, local path, or hf:// URI\" class=\"svelte-ptojff\"/> <button type=\"button\" class=\"svelte-ptojff\">Save</button></div></div> <div class=\"field svelte-ptojff\"><label for=\"ls-cache-dir\">Hugging Face GGUF Cache Directory</label> <div class=\"row svelte-ptojff\"><input id=\"ls-cache-dir\" type=\"text\" placeholder=\"Default: $XDG_CACHE_HOME/layerstream/models\" class=\"svelte-ptojff\"/> <button type=\"button\" class=\"svelte-ptojff\">Save</button></div></div></div> <p class=\"footnote svelte-ptojff\">Settings persist to your Mesh-LLM plugin config and take effect when LayerStream starts or reloads.</p></section>"), c0 = {
	hash: "svelte-ptojff",
	code: ".settings.svelte-ptojff {background:var(--ls-panel-strong);border:1px solid var(--ls-border);border-radius:var(--ls-radius-lg);color:var(--ls-fg);display:grid;gap:12px;padding:14px 16px;}.hdr.svelte-ptojff h3:where(.svelte-ptojff) {font-size:1rem;font-weight:600;margin:0 0 4px;}.sub.svelte-ptojff {color:var(--ls-muted);font-size:0.85rem;margin:0;}.grid.svelte-ptojff {display:grid;gap:12px;grid-template-columns:repeat(auto-fit, minmax(320px, 1fr));}.footnote.svelte-ptojff {border-top:1px solid var(--ls-border-soft);color:var(--ls-muted);font-size:0.78rem;margin:2px 0 0;padding-top:10px;}.field.svelte-ptojff {display:grid;font-size:0.85rem;gap:6px;}.toggle.svelte-ptojff {align-items:center;display:flex;gap:8px;grid-column:1 / -1;}.row.svelte-ptojff {display:flex;gap:8px;}input[type=\"number\"].svelte-ptojff,\n  input[type=\"text\"].svelte-ptojff,\n  select.svelte-ptojff {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);flex:1;font:inherit;min-width:0;padding:6px 10px;}button.svelte-ptojff {background:var(--ls-panel);border:1px solid var(--ls-border);border-radius:var(--ls-radius);color:var(--ls-fg);cursor:pointer;font:inherit;font-weight:600;padding:6px 12px;}input.svelte-ptojff:focus-visible,\n  select.svelte-ptojff:focus-visible,\n  button.svelte-ptojff:focus-visible {outline:2px solid var(--ls-accent);outline-offset:2px;}button.svelte-ptojff:disabled {cursor:not-allowed;opacity:0.5;}"
};
function l0(e, t) {
	lt(t, !0), ip(e, c0);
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
	]), i = /* @__PURE__ */ R({}), a = /* @__PURE__ */ R({}), o = new o0(), s = /* @__PURE__ */ gt(() => {
		let e = t.host.config.visible.settings ?? {};
		return {
			vram_budget_mb: q(i).vram_budget_mb ?? n(e, "vram_budget_mb"),
			idle_timeout_secs: q(i).idle_timeout_secs ?? n(e, "idle_timeout_secs"),
			kv_cache_type: q(i).kv_cache_type ?? n(e, "kv_cache_type"),
			profile: q(i).profile ?? n(e, "profile"),
			low_vram: q(i).low_vram ?? n(e, "low_vram"),
			allow_slow: q(i).allow_slow ?? n(e, "allow_slow"),
			draft_model: q(i).draft_model ?? n(e, "draft_model"),
			cache_dir: q(i).cache_dir ?? n(e, "cache_dir")
		};
	});
	function c(e) {
		let t = q(a)[e];
		return t === void 0 ? q(s)[e] : t;
	}
	function l(e, t) {
		z(a, {
			...q(a),
			[e]: t
		});
	}
	function u(e) {
		if (!(e in q(a))) return;
		let t = { ...q(a) };
		delete t[e], z(a, t);
	}
	async function d(e, s) {
		if (e === "vram_budget_mb") {
			let e = String(s).trim();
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
			let e = Number(s);
			if (!Number.isFinite(e) || e < 0) {
				t.host.notifications.show({
					title: "Invalid idle timeout",
					description: "Enter 0 or a positive number of seconds.",
					tone: "error"
				});
				return;
			}
		}
		o.add(e);
		try {
			let r = await t.host.config.requestMutation({
				plugin: t.host.plugin.name,
				settings: { [e]: s }
			}), o = r?.settings && Object.hasOwn(r.settings, e) ? n(r.settings, e) : s;
			z(i, {
				...q(i),
				[e]: o
			}), q(a)[e] === s && u(e), t.host.notifications.show({
				title: "LayerStream setting updated",
				description: `${e} = ${String(o)}`,
				tone: "success"
			});
		} catch (n) {
			r.has(e) && q(a)[e] === s && u(e), t.host.notifications.show({
				title: "Failed updating setting",
				description: um(n),
				tone: "error"
			});
		} finally {
			o.delete(e);
		}
	}
	var f = s0(), p = B(f), m = V(B(p), !0);
	fe(2), M(p);
	var h = H(p, 2), g = B(h), _ = H(B(g), 2), v = B(_);
	_p(v);
	var y = H(v, 2);
	M(_), M(g);
	var b = H(g, 2), x = H(B(b), 2), S = B(x);
	_p(S);
	var C = H(S, 2);
	M(x), M(b);
	var w = H(b, 2), T = H(B(w), 2), E = B(T), ee = B(E);
	ee.value = ee.__value = "f16";
	var te = H(ee);
	te.value = te.__value = "q8_0";
	var ne = H(te);
	ne.value = ne.__value = "q4_0", M(E);
	var re;
	up(E), M(T), M(w);
	var ie = H(w, 2), ae = H(B(ie), 2), D = B(ae), oe = B(D);
	oe.value = oe.__value = "auto";
	var O = H(oe);
	O.value = O.__value = "edge";
	var se = H(O);
	se.value = se.__value = "balanced";
	var k = H(se);
	k.value = k.__value = "performance", M(D);
	var ce;
	up(D), M(ae), M(ie);
	var le = H(ie, 2), ue = B(le);
	_p(ue), fe(2), M(le);
	var A = H(le, 2), j = B(A);
	_p(j), fe(2), M(A);
	var de = H(A, 2), pe = H(B(de), 2), me = B(pe);
	_p(me);
	var he = H(me, 2);
	M(pe), M(de);
	var ge = H(de, 2), _e = H(B(ge), 2), et = B(_e);
	_p(et);
	var tt = H(et, 2);
	M(_e), M(ge), M(h), fe(2), M(f), U((e, n, r, i, a, o, s, c, l, u, d, p, h, g, _, b, x) => {
		sp(f, e), X(m, t.section.title), em(v, n), $(y, "disabled", r), em(S, i), $(C, "disabled", a), $(E, "disabled", o), re !== (re = s) && (E.value = (E.__value = re) ?? "", lp(E, re)), $(D, "disabled", c), ce !== (ce = l) && (D.value = (D.__value = ce) ?? "", lp(D, ce)), tm(ue, u), $(ue, "disabled", d), tm(j, p), $(j, "disabled", h), em(me, g), $(he, "disabled", _), em(et, b), $(tt, "disabled", x);
	}, [
		() => th(t.host.appearance),
		() => c("vram_budget_mb"),
		() => o.has("vram_budget_mb"),
		() => c("idle_timeout_secs"),
		() => o.has("idle_timeout_secs"),
		() => o.has("kv_cache_type"),
		() => c("kv_cache_type"),
		() => o.has("profile"),
		() => c("profile"),
		() => c("low_vram"),
		() => o.has("low_vram"),
		() => c("allow_slow"),
		() => o.has("allow_slow"),
		() => c("draft_model"),
		() => o.has("draft_model"),
		() => c("cache_dir"),
		() => o.has("cache_dir")
	]), J("input", v, (e) => l("vram_budget_mb", e.currentTarget.value)), J("click", y, () => d("vram_budget_mb", c("vram_budget_mb").trim())), J("input", S, (e) => l("idle_timeout_secs", Number(e.currentTarget.value))), J("click", C, () => d("idle_timeout_secs", c("idle_timeout_secs"))), J("change", E, (e) => {
		let t = e.currentTarget.value;
		l("kv_cache_type", t), d("kv_cache_type", t);
	}), J("change", D, (e) => {
		let t = e.currentTarget.value;
		l("profile", t), d("profile", t);
	}), J("change", ue, (e) => {
		let t = e.currentTarget.checked;
		l("low_vram", t), d("low_vram", t);
	}), J("change", j, (e) => {
		let t = e.currentTarget.checked;
		l("allow_slow", t), d("allow_slow", t);
	}), J("input", me, (e) => l("draft_model", e.currentTarget.value)), J("click", he, () => d("draft_model", c("draft_model").trim())), J("input", et, (e) => l("cache_dir", e.currentTarget.value)), J("click", tt, () => d("cache_dir", c("cache_dir").trim())), Y(e, f), ut();
}
hs([
	"input",
	"click",
	"change"
]);
// src/register-mesh-plugin-ui.ts
async function r(e) {
	return {
		pages: { streaming: ({ element: e, host: t, page: n }) => {
			let r = tf(n0, {
				target: e,
				props: {
					host: t,
					page: n
				}
			});
			return { unmount: () => af(r) };
		} },
		configSections: { settings: ({ element: e, host: t, section: n }) => {
			let r = tf(l0, {
				target: e,
				props: {
					host: t,
					section: n
				}
			});
			return { unmount: () => af(r) };
		} }
	};
}
export { r as registerMeshPluginUi };
