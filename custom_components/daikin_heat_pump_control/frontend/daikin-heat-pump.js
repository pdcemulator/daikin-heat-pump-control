// node_modules/@lit/reactive-element/css-tag.js
var e = globalThis, t = e.ShadowRoot && (e.ShadyCSS === void 0 || e.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, n = Symbol(), r = /* @__PURE__ */ new WeakMap(), i = class {
	constructor(e, t, r) {
		if (this._$cssResult$ = !0, r !== n) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
		this.cssText = e, this.t = t;
	}
	get styleSheet() {
		let e = this.o, n = this.t;
		if (t && e === void 0) {
			let t = n !== void 0 && n.length === 1;
			t && (e = r.get(n)), e === void 0 && ((this.o = e = new CSSStyleSheet()).replaceSync(this.cssText), t && r.set(n, e));
		}
		return e;
	}
	toString() {
		return this.cssText;
	}
}, a = (e) => new i(typeof e == "string" ? e : e + "", void 0, n), o = (e, ...t) => new i(e.length === 1 ? e[0] : t.reduce((t, n, r) => t + ((e) => {
	if (!0 === e._$cssResult$) return e.cssText;
	if (typeof e == "number") return e;
	throw Error("Value passed to 'css' function must be a 'css' function result: " + e + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
})(n) + e[r + 1], e[0]), e, n), s = (n, r) => {
	if (t) n.adoptedStyleSheets = r.map((e) => e instanceof CSSStyleSheet ? e : e.styleSheet);
	else for (let t of r) {
		let r = document.createElement("style"), i = e.litNonce;
		i !== void 0 && r.setAttribute("nonce", i), r.textContent = t.cssText, n.appendChild(r);
	}
}, c = t ? (e) => e : (e) => e instanceof CSSStyleSheet ? ((e) => {
	let t = "";
	for (let n of e.cssRules) t += n.cssText;
	return a(t);
})(e) : e, { is: l, defineProperty: u, getOwnPropertyDescriptor: d, getOwnPropertyNames: ee, getOwnPropertySymbols: f, getPrototypeOf: te } = Object, p = globalThis, ne = p.trustedTypes, re = ne ? ne.emptyScript : "", ie = p.reactiveElementPolyfillSupport, m = (e, t) => e, ae = {
	toAttribute(e, t) {
		switch (t) {
			case Boolean:
				e = e ? re : null;
				break;
			case Object:
			case Array: e = e == null ? e : JSON.stringify(e);
		}
		return e;
	},
	fromAttribute(e, t) {
		let n = e;
		switch (t) {
			case Boolean:
				n = e !== null;
				break;
			case Number:
				n = e === null ? null : Number(e);
				break;
			case Object:
			case Array: try {
				n = JSON.parse(e);
			} catch {
				n = null;
			}
		}
		return n;
	}
}, oe = (e, t) => !l(e, t), se = {
	attribute: !0,
	type: String,
	converter: ae,
	reflect: !1,
	useDefault: !1,
	hasChanged: oe
};
Symbol.metadata ??= Symbol("metadata"), p.litPropertyMetadata ??= /* @__PURE__ */ new WeakMap();
var h = class extends HTMLElement {
	static addInitializer(e) {
		this._$Ei(), (this.l ??= []).push(e);
	}
	static get observedAttributes() {
		return this.finalize(), this._$Eh && [...this._$Eh.keys()];
	}
	static createProperty(e, t = se) {
		if (t.state && (t.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(e) && ((t = Object.create(t)).wrapped = !0), this.elementProperties.set(e, t), !t.noAccessor) {
			let n = Symbol(), r = this.getPropertyDescriptor(e, n, t);
			r !== void 0 && u(this.prototype, e, r);
		}
	}
	static getPropertyDescriptor(e, t, n) {
		let { get: r, set: i } = d(this.prototype, e) ?? {
			get() {
				return this[t];
			},
			set(e) {
				this[t] = e;
			}
		};
		return {
			get: r,
			set(t) {
				let a = r?.call(this);
				i?.call(this, t), this.requestUpdate(e, a, n);
			},
			configurable: !0,
			enumerable: !0
		};
	}
	static getPropertyOptions(e) {
		return this.elementProperties.get(e) ?? se;
	}
	static _$Ei() {
		if (this.hasOwnProperty(m("elementProperties"))) return;
		let e = te(this);
		e.finalize(), e.l !== void 0 && (this.l = [...e.l]), this.elementProperties = new Map(e.elementProperties);
	}
	static finalize() {
		if (this.hasOwnProperty(m("finalized"))) return;
		if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(m("properties"))) {
			let e = this.properties, t = [...ee(e), ...f(e)];
			for (let n of t) this.createProperty(n, e[n]);
		}
		let e = this[Symbol.metadata];
		if (e !== null) {
			let t = litPropertyMetadata.get(e);
			if (t !== void 0) for (let [e, n] of t) this.elementProperties.set(e, n);
		}
		this._$Eh = /* @__PURE__ */ new Map();
		for (let [e, t] of this.elementProperties) {
			let n = this._$Eu(e, t);
			n !== void 0 && this._$Eh.set(n, e);
		}
		this.elementStyles = this.finalizeStyles(this.styles);
	}
	static finalizeStyles(e) {
		let t = [];
		if (Array.isArray(e)) {
			let n = new Set(e.flat(1 / 0).reverse());
			for (let e of n) t.unshift(c(e));
		} else e !== void 0 && t.push(c(e));
		return t;
	}
	static _$Eu(e, t) {
		let n = t.attribute;
		return !1 === n ? void 0 : typeof n == "string" ? n : typeof e == "string" ? e.toLowerCase() : void 0;
	}
	constructor() {
		super(), this._$Ep = void 0, this.isUpdatePending = !1, this.hasUpdated = !1, this._$Em = null, this._$Ev();
	}
	_$Ev() {
		this._$ES = new Promise((e) => this.enableUpdating = e), this._$AL = /* @__PURE__ */ new Map(), this._$E_(), this.requestUpdate(), this.constructor.l?.forEach((e) => e(this));
	}
	addController(e) {
		(this._$EO ??= /* @__PURE__ */ new Set()).add(e), this.renderRoot !== void 0 && this.isConnected && e.hostConnected?.();
	}
	removeController(e) {
		this._$EO?.delete(e);
	}
	_$E_() {
		let e = /* @__PURE__ */ new Map(), t = this.constructor.elementProperties;
		for (let n of t.keys()) this.hasOwnProperty(n) && (e.set(n, this[n]), delete this[n]);
		e.size > 0 && (this._$Ep = e);
	}
	createRenderRoot() {
		let e = this.shadowRoot ?? this.attachShadow(this.constructor.shadowRootOptions);
		return s(e, this.constructor.elementStyles), e;
	}
	connectedCallback() {
		this.renderRoot ??= this.createRenderRoot(), this.enableUpdating(!0), this._$EO?.forEach((e) => e.hostConnected?.());
	}
	enableUpdating(e) {}
	disconnectedCallback() {
		this._$EO?.forEach((e) => e.hostDisconnected?.());
	}
	attributeChangedCallback(e, t, n) {
		this._$AK(e, n);
	}
	_$ET(e, t) {
		let n = this.constructor.elementProperties.get(e), r = this.constructor._$Eu(e, n);
		if (r !== void 0 && !0 === n.reflect) {
			let i = (n.converter?.toAttribute === void 0 ? ae : n.converter).toAttribute(t, n.type);
			this._$Em = e, i == null ? this.removeAttribute(r) : this.setAttribute(r, i), this._$Em = null;
		}
	}
	_$AK(e, t) {
		let n = this.constructor, r = n._$Eh.get(e);
		if (r !== void 0 && this._$Em !== r) {
			let e = n.getPropertyOptions(r), i = typeof e.converter == "function" ? { fromAttribute: e.converter } : e.converter?.fromAttribute === void 0 ? ae : e.converter;
			this._$Em = r;
			let a = i.fromAttribute(t, e.type);
			this[r] = a ?? this._$Ej?.get(r) ?? a, this._$Em = null;
		}
	}
	requestUpdate(e, t, n, r = !1, i) {
		if (e !== void 0) {
			let a = this.constructor;
			if (!1 === r && (i = this[e]), n ??= a.getPropertyOptions(e), !((n.hasChanged ?? oe)(i, t) || n.useDefault && n.reflect && i === this._$Ej?.get(e) && !this.hasAttribute(a._$Eu(e, n)))) return;
			this.C(e, t, n);
		}
		!1 === this.isUpdatePending && (this._$ES = this._$EP());
	}
	C(e, t, { useDefault: n, reflect: r, wrapped: i }, a) {
		n && !(this._$Ej ??= /* @__PURE__ */ new Map()).has(e) && (this._$Ej.set(e, a ?? t ?? this[e]), !0 !== i || a !== void 0) || (this._$AL.has(e) || (this.hasUpdated || n || (t = void 0), this._$AL.set(e, t)), !0 === r && this._$Em !== e && (this._$Eq ??= /* @__PURE__ */ new Set()).add(e));
	}
	async _$EP() {
		this.isUpdatePending = !0;
		try {
			await this._$ES;
		} catch (e) {
			Promise.reject(e);
		}
		let e = this.scheduleUpdate();
		return e != null && await e, !this.isUpdatePending;
	}
	scheduleUpdate() {
		return this.performUpdate();
	}
	performUpdate() {
		if (!this.isUpdatePending) return;
		if (!this.hasUpdated) {
			if (this.renderRoot ??= this.createRenderRoot(), this._$Ep) {
				for (let [e, t] of this._$Ep) this[e] = t;
				this._$Ep = void 0;
			}
			let e = this.constructor.elementProperties;
			if (e.size > 0) for (let [t, n] of e) {
				let { wrapped: e } = n, r = this[t];
				!0 !== e || this._$AL.has(t) || r === void 0 || this.C(t, void 0, n, r);
			}
		}
		let e = !1, t = this._$AL;
		try {
			e = this.shouldUpdate(t), e ? (this.willUpdate(t), this._$EO?.forEach((e) => e.hostUpdate?.()), this.update(t)) : this._$EM();
		} catch (t) {
			throw e = !1, this._$EM(), t;
		}
		e && this._$AE(t);
	}
	willUpdate(e) {}
	_$AE(e) {
		this._$EO?.forEach((e) => e.hostUpdated?.()), this.hasUpdated || (this.hasUpdated = !0, this.firstUpdated(e)), this.updated(e);
	}
	_$EM() {
		this._$AL = /* @__PURE__ */ new Map(), this.isUpdatePending = !1;
	}
	get updateComplete() {
		return this.getUpdateComplete();
	}
	getUpdateComplete() {
		return this._$ES;
	}
	shouldUpdate(e) {
		return !0;
	}
	update(e) {
		this._$Eq &&= this._$Eq.forEach((e) => this._$ET(e, this[e])), this._$EM();
	}
	updated(e) {}
	firstUpdated(e) {}
};
h.elementStyles = [], h.shadowRootOptions = { mode: "open" }, h[m("elementProperties")] = /* @__PURE__ */ new Map(), h[m("finalized")] = /* @__PURE__ */ new Map(), ie?.({ ReactiveElement: h }), (p.reactiveElementVersions ??= []).push("2.1.2");
// node_modules/lit-html/lit-html.js
var ce = globalThis, le = (e) => e, ue = ce.trustedTypes, de = ue ? ue.createPolicy("lit-html", { createHTML: (e) => e }) : void 0, fe = "$lit$", g = `lit$${Math.random().toFixed(9).slice(2)}$`, pe = "?" + g, me = `<${pe}>`, _ = document, v = () => _.createComment(""), y = (e) => e === null || typeof e != "object" && typeof e != "function", he = Array.isArray, ge = (e) => he(e) || typeof e?.[Symbol.iterator] == "function", _e = "[ 	\n\f\r]", b = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, ve = /-->/g, ye = />/g, x = RegExp(`>|${_e}(?:([^\\s"'>=/]+)(${_e}*=${_e}*(?:[^ \t\n\f\r"'\`<>=]|("|')|))|$)`, "g"), be = /'/g, xe = /"/g, Se = /^(?:script|style|textarea|title)$/i, S = ((e) => (t, ...n) => ({
	_$litType$: e,
	strings: t,
	values: n
}))(1), C = Symbol.for("lit-noChange"), w = Symbol.for("lit-nothing"), Ce = /* @__PURE__ */ new WeakMap(), T = _.createTreeWalker(_, 129);
function we(e, t) {
	if (!he(e) || !e.hasOwnProperty("raw")) throw Error("invalid template strings array");
	return de === void 0 ? t : de.createHTML(t);
}
var Te = (e, t) => {
	let n = e.length - 1, r = [], i, a = t === 2 ? "<svg>" : t === 3 ? "<math>" : "", o = b;
	for (let t = 0; t < n; t++) {
		let n = e[t], s, c, l = -1, u = 0;
		for (; u < n.length && (o.lastIndex = u, c = o.exec(n), c !== null);) u = o.lastIndex, o === b ? c[1] === "!--" ? o = ve : c[1] === void 0 ? c[2] === void 0 ? c[3] !== void 0 && (o = x) : (Se.test(c[2]) && (i = RegExp("</" + c[2], "g")), o = x) : o = ye : o === x ? c[0] === ">" ? (o = i ?? b, l = -1) : c[1] === void 0 ? l = -2 : (l = o.lastIndex - c[2].length, s = c[1], o = c[3] === void 0 ? x : c[3] === "\"" ? xe : be) : o === xe || o === be ? o = x : o === ve || o === ye ? o = b : (o = x, i = void 0);
		let d = o === x && e[t + 1].startsWith("/>") ? " " : "";
		a += o === b ? n + me : l >= 0 ? (r.push(s), n.slice(0, l) + fe + n.slice(l) + g + d) : n + g + (l === -2 ? t : d);
	}
	return [we(e, a + (e[n] || "<?>") + (t === 2 ? "</svg>" : t === 3 ? "</math>" : "")), r];
}, Ee = class e {
	constructor({ strings: t, _$litType$: n }, r) {
		let i;
		this.parts = [];
		let a = 0, o = 0, s = t.length - 1, c = this.parts, [l, u] = Te(t, n);
		if (this.el = e.createElement(l, r), T.currentNode = this.el.content, n === 2 || n === 3) {
			let e = this.el.content.firstChild;
			e.replaceWith(...e.childNodes);
		}
		for (; (i = T.nextNode()) !== null && c.length < s;) {
			if (i.nodeType === 1) {
				if (i.hasAttributes()) for (let e of i.getAttributeNames()) if (e.endsWith(fe)) {
					let t = u[o++], n = i.getAttribute(e).split(g), r = /([.?@])?(.*)/.exec(t);
					c.push({
						type: 1,
						index: a,
						name: r[2],
						strings: n,
						ctor: r[1] === "." ? Ae : r[1] === "?" ? je : r[1] === "@" ? Me : ke
					}), i.removeAttribute(e);
				} else e.startsWith(g) && (c.push({
					type: 6,
					index: a
				}), i.removeAttribute(e));
				if (Se.test(i.tagName)) {
					let e = i.textContent.split(g), t = e.length - 1;
					if (t > 0) {
						i.textContent = ue ? ue.emptyScript : "";
						for (let n = 0; n < t; n++) i.append(e[n], v()), T.nextNode(), c.push({
							type: 2,
							index: ++a
						});
						i.append(e[t], v());
					}
				}
			} else if (i.nodeType === 8) {
				if (i.data === pe) c.push({
					type: 2,
					index: a
				});
				else {
					let e = -1;
					for (; (e = i.data.indexOf(g, e + 1)) !== -1;) c.push({
						type: 7,
						index: a
					}), e += g.length - 1;
				}
			}
			a++;
		}
	}
	static createElement(e, t) {
		let n = _.createElement("template");
		return n.innerHTML = e, n;
	}
};
function E(e, t, n = e, r) {
	if (t === C) return t;
	let i = r === void 0 ? n._$Cl : n._$Co?.[r], a = y(t) ? void 0 : t._$litDirective$;
	return i?.constructor !== a && (i?._$AO?.(!1), a === void 0 ? i = void 0 : (i = new a(e), i._$AT(e, n, r)), r === void 0 ? n._$Cl = i : (n._$Co ??= [])[r] = i), i !== void 0 && (t = E(e, i._$AS(e, t.values), i, r)), t;
}
var De = class {
	constructor(e, t) {
		this._$AV = [], this._$AN = void 0, this._$AD = e, this._$AM = t;
	}
	get parentNode() {
		return this._$AM.parentNode;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	u(e) {
		let { el: { content: t }, parts: n } = this._$AD, r = (e?.creationScope ?? _).importNode(t, !0);
		T.currentNode = r;
		let i = T.nextNode(), a = 0, o = 0, s = n[0];
		for (; s !== void 0;) {
			if (a === s.index) {
				let t;
				s.type === 2 ? t = new Oe(i, i.nextSibling, this, e) : s.type === 1 ? t = new s.ctor(i, s.name, s.strings, this, e) : s.type === 6 && (t = new Ne(i, this, e)), this._$AV.push(t), s = n[++o];
			}
			a !== s?.index && (i = T.nextNode(), a++);
		}
		return T.currentNode = _, r;
	}
	p(e) {
		let t = 0;
		for (let n of this._$AV) n !== void 0 && (n.strings === void 0 ? n._$AI(e[t]) : (n._$AI(e, n, t), t += n.strings.length - 2)), t++;
	}
}, Oe = class e {
	get _$AU() {
		return this._$AM?._$AU ?? this._$Cv;
	}
	constructor(e, t, n, r) {
		this.type = 2, this._$AH = w, this._$AN = void 0, this._$AA = e, this._$AB = t, this._$AM = n, this.options = r, this._$Cv = r?.isConnected ?? !0;
	}
	get parentNode() {
		let e = this._$AA.parentNode, t = this._$AM;
		return t !== void 0 && e?.nodeType === 11 && (e = t.parentNode), e;
	}
	get startNode() {
		return this._$AA;
	}
	get endNode() {
		return this._$AB;
	}
	_$AI(e, t = this) {
		e = E(this, e, t), y(e) ? e === w || e == null || e === "" ? (this._$AH !== w && this._$AR(), this._$AH = w) : e !== this._$AH && e !== C && this._(e) : e._$litType$ === void 0 ? e.nodeType === void 0 ? ge(e) ? this.k(e) : this._(e) : this.T(e) : this.$(e);
	}
	O(e) {
		return this._$AA.parentNode.insertBefore(e, this._$AB);
	}
	T(e) {
		this._$AH !== e && (this._$AR(), this._$AH = this.O(e));
	}
	_(e) {
		this._$AH !== w && y(this._$AH) ? this._$AA.nextSibling.data = e : this.T(_.createTextNode(e)), this._$AH = e;
	}
	$(e) {
		let { values: t, _$litType$: n } = e, r = typeof n == "number" ? this._$AC(e) : (n.el === void 0 && (n.el = Ee.createElement(we(n.h, n.h[0]), this.options)), n);
		if (this._$AH?._$AD === r) this._$AH.p(t);
		else {
			let e = new De(r, this), n = e.u(this.options);
			e.p(t), this.T(n), this._$AH = e;
		}
	}
	_$AC(e) {
		let t = Ce.get(e.strings);
		return t === void 0 && Ce.set(e.strings, t = new Ee(e)), t;
	}
	k(t) {
		he(this._$AH) || (this._$AH = [], this._$AR());
		let n = this._$AH, r, i = 0;
		for (let a of t) i === n.length ? n.push(r = new e(this.O(v()), this.O(v()), this, this.options)) : r = n[i], r._$AI(a), i++;
		i < n.length && (this._$AR(r && r._$AB.nextSibling, i), n.length = i);
	}
	_$AR(e = this._$AA.nextSibling, t) {
		for (this._$AP?.(!1, !0, t); e !== this._$AB;) {
			let t = le(e).nextSibling;
			le(e).remove(), e = t;
		}
	}
	setConnected(e) {
		this._$AM === void 0 && (this._$Cv = e, this._$AP?.(e));
	}
}, ke = class {
	get tagName() {
		return this.element.tagName;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	constructor(e, t, n, r, i) {
		this.type = 1, this._$AH = w, this._$AN = void 0, this.element = e, this.name = t, this._$AM = r, this.options = i, n.length > 2 || n[0] !== "" || n[1] !== "" ? (this._$AH = Array(n.length - 1).fill(/* @__PURE__ */ new String()), this.strings = n) : this._$AH = w;
	}
	_$AI(e, t = this, n, r) {
		let i = this.strings, a = !1;
		if (i === void 0) e = E(this, e, t, 0), a = !y(e) || e !== this._$AH && e !== C, a && (this._$AH = e);
		else {
			let r = e, o, s;
			for (e = i[0], o = 0; o < i.length - 1; o++) s = E(this, r[n + o], t, o), s === C && (s = this._$AH[o]), a ||= !y(s) || s !== this._$AH[o], s === w ? e = w : e !== w && (e += (s ?? "") + i[o + 1]), this._$AH[o] = s;
		}
		a && !r && this.j(e);
	}
	j(e) {
		e === w ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, e ?? "");
	}
}, Ae = class extends ke {
	constructor() {
		super(...arguments), this.type = 3;
	}
	j(e) {
		this.element[this.name] = e === w ? void 0 : e;
	}
}, je = class extends ke {
	constructor() {
		super(...arguments), this.type = 4;
	}
	j(e) {
		this.element.toggleAttribute(this.name, !!e && e !== w);
	}
}, Me = class extends ke {
	constructor(e, t, n, r, i) {
		super(e, t, n, r, i), this.type = 5;
	}
	_$AI(e, t = this) {
		if ((e = E(this, e, t, 0) ?? w) === C) return;
		let n = this._$AH, r = e === w && n !== w || e.capture !== n.capture || e.once !== n.once || e.passive !== n.passive, i = e !== w && (n === w || r);
		r && this.element.removeEventListener(this.name, this, n), i && this.element.addEventListener(this.name, this, e), this._$AH = e;
	}
	handleEvent(e) {
		typeof this._$AH == "function" ? this._$AH.call(this.options?.host ?? this.element, e) : this._$AH.handleEvent(e);
	}
}, Ne = class {
	constructor(e, t, n) {
		this.element = e, this.type = 6, this._$AN = void 0, this._$AM = t, this.options = n;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	_$AI(e) {
		E(this, e);
	}
};
(0, ce.litHtmlPolyfillSupport)?.(Ee, Oe), (ce.litHtmlVersions ??= []).push("3.3.3");
var Pe = (e, t, n) => {
	let r = n?.renderBefore ?? t, i = r._$litPart$;
	if (i === void 0) {
		let e = n?.renderBefore ?? null;
		r._$litPart$ = i = new Oe(t.insertBefore(v(), e), e, void 0, n ?? {});
	}
	return i._$AI(e), i;
}, Fe = globalThis, D = class extends h {
	constructor() {
		super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
	}
	createRenderRoot() {
		let e = super.createRenderRoot();
		return this.renderOptions.renderBefore ??= e.firstChild, e;
	}
	update(e) {
		let t = this.render();
		this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(e), this._$Do = Pe(t, this.renderRoot, this.renderOptions);
	}
	connectedCallback() {
		super.connectedCallback(), this._$Do?.setConnected(!0);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this._$Do?.setConnected(!1);
	}
	render() {
		return C;
	}
};
D._$litElement$ = !0, D.finalized = !0, Fe.litElementHydrateSupport?.({ LitElement: D }), (0, Fe.litElementPolyfillSupport)?.({ LitElement: D }), (Fe.litElementVersions ??= []).push("4.2.2");
// node_modules/@lit/reactive-element/decorators/property.js
var Ie = {
	attribute: !0,
	type: String,
	converter: ae,
	reflect: !1,
	hasChanged: oe
}, Le = (e = Ie, t, n) => {
	let { kind: r, metadata: i } = n, a = globalThis.litPropertyMetadata.get(i);
	if (a === void 0 && globalThis.litPropertyMetadata.set(i, a = /* @__PURE__ */ new Map()), r === "setter" && ((e = Object.create(e)).wrapped = !0), a.set(n.name, e), r === "accessor") {
		let { name: r } = n;
		return {
			set(n) {
				let i = t.get.call(this);
				t.set.call(this, n), this.requestUpdate(r, i, e, !0, n);
			},
			init(t) {
				return t !== void 0 && this.C(r, void 0, e, t), t;
			}
		};
	}
	if (r === "setter") {
		let { name: r } = n;
		return function(n) {
			let i = this[r];
			t.call(this, n), this.requestUpdate(r, i, e, !0, n);
		};
	}
	throw Error("Unsupported decorator location: " + r);
};
function O(e) {
	return (t, n) => typeof n == "object" ? Le(e, t, n) : ((e, t, n) => {
		let r = t.hasOwnProperty(n);
		return t.constructor.createProperty(n, e), r ? Object.getOwnPropertyDescriptor(t, n) : void 0;
	})(e, t, n);
}
// node_modules/@lit/reactive-element/decorators/state.js
function k(e) {
	return O({
		...e,
		state: !0,
		attribute: !1
	});
}
// node_modules/@lit/reactive-element/decorators/base.js
var Re = (e, t, n) => (n.configurable = !0, n.enumerable = !0, Reflect.decorate && typeof t != "object" && Object.defineProperty(e, t, n), n);
// node_modules/@lit/reactive-element/decorators/query.js
function ze(e, t) {
	return (n, r, i) => {
		let a = (t) => t.renderRoot?.querySelector(e) ?? null;
		if (t) {
			let { get: e, set: t } = typeof r == "object" ? n : i ?? (() => {
				let e = Symbol();
				return {
					get() {
						return this[e];
					},
					set(t) {
						this[e] = t;
					}
				};
			})();
			return Re(n, r, { get() {
				let n = e.call(this);
				return n === void 0 && (n = a(this), (n !== null || this.hasUpdated) && t.call(this, n)), n;
			} });
		}
		return Re(n, r, { get() {
			return a(this);
		} });
	};
}
// src/appearance.ts
var Be = [
	"auto",
	"light",
	"dark",
	"petrol"
];
function Ve(e, t) {
	return `daikin_glass_${e === void 0 || e === "auto" ? t ? "dark" : "light" : e}.svg`;
}
var He = (e) => Math.min(100, Math.max(0, Number(e)));
function Ue(e) {
	if (!e) return;
	let t = e.trim().match(/^#([0-9a-f]{3,8})$/i);
	if (t?.[1]) {
		let e = t[1];
		(e.length === 3 || e.length === 4) && (e = [...e].map((e) => e + e).join(""));
		let n = parseInt(e.slice(0, 6), 16), r = e.length === 8 ? parseInt(e.slice(6, 8), 16) / 255 : 1;
		return [
			n >> 16 & 255,
			n >> 8 & 255,
			n & 255,
			r
		];
	}
	let n = e.match(/rgba?\(([^)]+)\)/);
	if (n?.[1]) {
		let [e = 0, t = 0, r = 0, i = 1] = n[1].split(",").map(parseFloat);
		return [
			e,
			t,
			r,
			i
		];
	}
}
function A(e, t, n) {
	if (e === void 0 && t === void 0) return;
	let r = Ue(n), i = e ?? r?.slice(0, 3);
	if (!i) return;
	let a = t === void 0 ? e ? 1 : r?.[3] ?? 1 : He(t) / 100, [o, s, c] = i;
	return a >= 1 ? `rgb(${o},${s},${c})` : `rgba(${o},${s},${c},${a})`;
}
var j = (e) => Array.isArray(e) && e.length === 3 && e.every((e) => Number.isInteger(e) && e >= 0 && e <= 255), We = (e) => typeof e == "number" && e >= 0 && e <= 100, Ge = {
	background: {
		show: (e) => typeof e == "boolean",
		color: j,
		opacity: We
	},
	box: {
		fill: j,
		fill_opacity: We,
		border: j,
		border_opacity: We
	},
	text: {
		value_color: j,
		label_color: j
	}
};
function Ke(e) {
	for (let [t, n] of Object.entries(e)) {
		if (t === "type" || t === "grid_options" || t === "view_layout") continue;
		if (t === "layout") {
			if (!Be.includes(n)) throw Error(`Invalid layout: ${String(n)}`);
			continue;
		}
		if (t === "animations") {
			if (typeof n != "boolean") throw Error(`Invalid option: ${t}`);
			continue;
		}
		let e = Ge[t];
		if (!e) throw Error(`Unknown option: ${t}`);
		if (typeof n != "object" || !n || Array.isArray(n)) throw Error(`Invalid option: ${t}`);
		for (let [r, i] of Object.entries(n)) {
			let n = e[r];
			if (!n) throw Error(`Unknown option: ${t}.${r}`);
			if (!n(i)) throw Error(`Invalid option: ${t}.${r}`);
		}
	}
	return e;
}
function qe(e) {
	let t = {};
	for (let [n, r] of Object.entries(e)) if (r != null && r !== "" && (n !== "layout" || r !== "auto") && (n !== "animations" || r !== !0)) {
		if (n in Ge && typeof r == "object") {
			let e = Object.fromEntries(Object.entries(r).filter(([e, t]) => t != null && t !== "" && (n !== "background" || e !== "show" || t !== !0)));
			Object.keys(e).length > 0 && (t[n] = e);
		} else t[n] = r;
	}
	return t;
}
// \0@oxc-project+runtime@0.160.0/helpers/esm/decorate.js
function M(e, t, n, r) {
	var i = arguments.length, a = i < 3 ? t : r === null ? r = Object.getOwnPropertyDescriptor(t, n) : r, o;
	if (typeof Reflect == "object" && typeof Reflect.decorate == "function") a = Reflect.decorate(e, t, n, r);
	else for (var s = e.length - 1; s >= 0; s--) (o = e[s]) && (a = (i < 3 ? o(a) : i > 3 ? o(t, n, a) : o(t, n)) || a);
	return i > 3 && a && Object.defineProperty(t, n, a), a;
}
// src/card.ts
var Je = "daikin-heat-pump-card", Ye = "daikin-heat-pump-card-editor", Xe = class extends D {
	constructor(...e) {
		super(...e), this.inPanelView = !1;
	}
	connectedCallback() {
		super.connectedCallback(), this.inPanelView = Ze(this);
	}
	setConfig(e) {
		Ke(e), this.config = e;
	}
	static getConfigElement() {
		return document.createElement(Ye);
	}
	static getStubConfig() {
		return {};
	}
	getCardSize() {
		return 12;
	}
	getGridOptions() {
		return {
			columns: "full",
			min_columns: 6,
			rows: "auto"
		};
	}
	render() {
		return S`<ha-card>
      <daikin-heat-pump-view
        ?fit=${this.inPanelView}
        .hass=${this.hass}
        .appearance=${this.config ?? {}}
      ></daikin-heat-pump-view>
    </ha-card>`;
	}
	static {
		this.styles = o`
    :host {
      --daikin-view-height: calc(100vh - var(--header-height, 56px));
    }
    ha-card {
      overflow: hidden;
    }
  `;
	}
};
M([O({ attribute: !1 })], Xe.prototype, "hass", void 0), M([k()], Xe.prototype, "config", void 0), M([k()], Xe.prototype, "inPanelView", void 0);
function Ze(e) {
	let t = e;
	for (; t;) {
		if (t.tagName.toLowerCase() === "hui-panel-view") return !0;
		t = t.parentElement ?? (t.getRootNode() instanceof ShadowRoot ? t.getRootNode().host : null);
	}
	return !1;
}
var Qe = {
	label: {
		temperature_outside: "TA",
		ta2: "TA2",
		expansion_valve: "EEV",
		circulation_pump: "Umwälzpumpe",
		flow_rate: "Durchfluss",
		return_flow: "Rücklauf",
		spread: "Spreizung",
		flow: "Vorlauf",
		flow_setpoint: "Vorlauf-Soll",
		pressure: "Druck",
		flow_bh: "Vorlauf BH",
		fan: "Lüfter",
		compressor: "Verdichter",
		storage: "Speicher",
		storage_setpoint: "Soll",
		backup_heater: "Heizstab"
	},
	info: {
		error_code: "Fehlercode:",
		operating_mode: "Modus:",
		mode_of_operating: "Betriebsart:",
		thermal_power: "Therm. Leistung:",
		electric_power: "El. Leistung:",
		cop: "COP:",
		room_temperature: "Raum-Ist:",
		room_setpoint: "Raum-Soll:"
	},
	row: {
		liquid_temperature: "Kondensat",
		subcooling: "Unterkühlung",
		hot_gas_temperature: "Heißgas",
		discharge_superheat: "Überhitzung",
		hot_gas_condenser: "Heißgas",
		evaporator_temperature: "Wärmetauscher",
		evaporating_temperature: "Verdampfung",
		condensing_temperature: "Kondensation",
		refrigerant_high_pressure: "Hochdruck",
		refrigerant_low_pressure: "Niederdruck"
	},
	state: {
		unavailable: "n. v.",
		not_loaded: "Daikin Heat Pump Control ist nicht eingerichtet oder nicht geladen.",
		load_error: "Das Dashboard konnte nicht geladen werden."
	},
	editor: {
		layout: "Layout",
		layout_auto: "Automatisch (Dark-Mode)",
		layout_light: "Glas, hell",
		layout_dark: "Glas, dunkel",
		layout_petrol: "Glas, Petrol",
		animations: "Animationen",
		background: "Hintergrund",
		show: "Hintergrund anzeigen",
		color: "Farbe",
		opacity: "Deckkraft",
		box: "Boxen",
		fill: "Füllung",
		fill_opacity: "Deckkraft Füllung",
		border: "Rahmen",
		border_opacity: "Deckkraft Rahmen",
		text: "Text",
		value_color: "Werte",
		label_color: "Beschriftungen",
		reset: "Auf das Layout zurücksetzen",
		hint: "Werte, externe Entities und die Info-Box werden in den Optionen der Integration eingestellt (Dashboard)."
	},
	panel: {
		title: "Wärmepumpe",
		settings: "Darstellung",
		save: "Speichern",
		cancel: "Abbrechen",
		save_error: "Die Darstellung konnte nicht gespeichert werden.",
		all_users: "Die Darstellung des Panels gilt für alle Nutzer."
	},
	card: {
		name: "Daikin Wärmepumpe",
		description: "Schema der Wärmepumpe mit allen Werten der Integration Daikin Heat Pump Control."
	},
	master: {
		claim: "Master werden",
		claim_error: "Diese Instanz konnte nicht Master werden."
	},
	debugger: {
		can_logs: "CAN Logs aktivieren",
		uart_logs: "UART Logs aktivieren",
		filter: "Filter",
		pause: "Pause",
		resume: "Fortsetzen",
		clear: "Leeren",
		copy: "Kopieren",
		copied: "Kopiert",
		autoscroll: "Automatisch scrollen",
		lines: "{count} Zeilen",
		paused: "angehalten, {count} neue Zeilen",
		empty: "Noch keine Zeilen. Aktiviere die CAN- oder UART-Logs.",
		not_loaded: "Daikin Heat Pump Control ist nicht eingerichtet oder nicht geladen.",
		event_unknown: "kein abgefragter Wert",
		event_implausible: "unplausibler Wert von {target}",
		event_no_answer: "keine Antwort: {target}",
		event_no_read_back: "kein Rücklesen nach dem Schreiben: {target}",
		event_checksum: "falsche Prüfsumme, trotzdem genutzt",
		event_dropped: "Bytes verworfen",
		event_nak: "abgelehnt (NAK): {target}",
		event_short_payload: "zu wenige Bytes für {target}",
		event_overflow: "Pufferüberlauf der Bridge: {count} verloren",
		event_detection: "Protokollerkennung",
		newest_first: "Neueste zuerst",
		export: "Exportieren",
		import: "Importieren",
		import_error: "Die Datei ist kein Log des Daikin Debuggers.",
		imported: "Datei {file}, {count} neue Live-Zeilen",
		names: "Werte:",
		names_name: "Name",
		names_key: "Schlüssel",
		device_indoor: "Innengerät",
		device_outdoor: "Außengerät",
		device_protocol: "Protokoll",
		device_detected: "erkannt",
		device_master: "Master",
		device_integration: "Integration",
		device_bridge: "Bridge",
		device_unknown: "–",
		device_survey: "Bestandsaufnahme vom {at}: {answer} Antworten, {nak} NAK, {none} ohne Antwort",
		device_no_survey: "Noch keine Bestandsaufnahme der UART-Register: sie läuft zu Beginn jeder Langzeitaufzeichnung.",
		yes: "ja",
		no: "nein",
		event_survey_answer: "Bestandsaufnahme {target}: Antwort",
		event_survey_nak: "Bestandsaufnahme {target}: NAK",
		event_survey_none: "Bestandsaufnahme {target}: keine Antwort",
		recording_title: "Langzeitaufzeichnung",
		recording_start: "Aufzeichnung starten",
		recording_stop: "Aufzeichnung beenden",
		recording_duration: "Dauer:",
		recording_running: "läuft bis {end}",
		recording_survey: "Bestandsaufnahme der UART-Register {progress}/{total}",
		recording_not_master: "Nein: Diese Instanz war nicht die ganze Zeit Master, die Anfragen (TX) der anderen Instanz fehlen in der Aufzeichnung.",
		recording_list: "Aufzeichnungen ({count}/{max})",
		recording_empty: "Noch keine Aufzeichnungen.",
		recording_col_start: "Beginn",
		recording_col_duration: "Dauer",
		recording_col_lines: "Zeilen",
		recording_col_size: "Größe",
		recording_col_end: "Ende",
		recording_reason_done: "vollständig",
		recording_reason_stopped: "abgebrochen",
		recording_reason_restart: "unterbrochen",
		recording_reason_interrupted: "unterbrochen",
		recording_download: "Herunterladen",
		recording_delete: "Löschen",
		recording_delete_confirm: "Aufzeichnung vom {start} löschen?",
		recording_error_active: "Es läuft schon eine Aufzeichnung.",
		recording_error_too_many: "Zu viele Aufzeichnungen: bitte zuerst eine löschen.",
		recording_error_not_found: "Die Aufzeichnung gibt es nicht mehr.",
		recording_error_not_loaded: "Daikin Heat Pump Control ist nicht geladen.",
		recording_error_failed: "Das hat nicht geklappt.",
		recording_error_minutes: "Diese Dauer ist nicht möglich.",
		recording_until_complete: "Heizen + WW + Abtauen (max. 24 h)",
		recording_goal_hot_water: "Warmwasserbereitung",
		recording_goal_heating: "30 min Heizen",
		recording_goal_heating_progress: "30 min Heizen ({minutes} min)",
		recording_goal_defrost: "Abtauen",
		recording_goal_defrost_not_needed: "Abtauen (nicht nötig, ≥ 7 °C)",
		recording_goal_complete: "vollständig – endet in 20 min",
		recording_reason_complete: "Ziele erreicht",
		recording_reason_done_incomplete: "nach 24 h unvollständig",
		recording_col_contents: "Inhalt",
		recording_contents_heating: "Heizen {duration}",
		recording_contents_hot_water: "WW {count}× ({duration})",
		recording_contents_defrost: "Abtauen {count}× ({duration})",
		recording_col_master: "TX / Master",
		can_send_title: "CAN-Nachricht senden",
		can_send_hint: "Nur in einer Entwicklungsinstanz. Erlaubt sind nur Leseanfragen; sie reihen sich in die CAN-Abfrage ein.",
		can_send_label: "Leseanfrage (Hex):",
		can_send_send: "Senden",
		can_send_preview: "Gesendet wird {frame}",
		can_send_fault_empty: "Bitte Hex-Bytes eingeben, z. B. 31 00 FA 01 99.",
		can_send_fault_character: "Nur Hex-Ziffern (0–9, A–F), Leerzeichen, Komma und 0x sind erlaubt.",
		can_send_fault_incomplete_byte: "Unvollständiges Byte: jedes Byte hat zwei Hex-Ziffern.",
		can_send_fault_not_read: "Nur Leseanfragen erlaubt: Byte 0 muss auf 1 enden (z. B. 31).",
		can_send_fault_too_long: "Zu lang: höchstens 7 Bytes.",
		can_send_fault_too_short: "Zu kurz: mindestens 3 Bytes.",
		can_send_fault_long_register_short: "Langes Register (FA): mindestens 5 Bytes.",
		can_send_no_answer: "keine Antwort (3 s)",
		can_send_word: "16 Bit: {unsigned} / mit Vorzeichen {signed}",
		can_send_empty: "Noch nichts gesendet.",
		can_send_col_time: "Zeit",
		can_send_col_sent: "Gesendet",
		can_send_col_answer: "Antwort",
		can_send_reuse: "Klicken übernimmt die Nachricht ins Textfeld",
		can_send_error_not_master: "Diese Instanz ist nicht Master.",
		can_send_error_unavailable: "Der CAN-Bus ist nicht verfügbar.",
		can_send_error_not_sent: "Nicht gesendet.",
		can_send_error_not_dev: "Nur in einer Entwicklungsinstanz.",
		can_send_error_no_can: "Kein CAN-Bus eingerichtet.",
		can_send_error_not_loaded: "Daikin Heat Pump Control ist nicht geladen.",
		can_send_error_invalid: "Keine gültige Leseanfrage.",
		can_send_error_failed: "Das hat nicht geklappt.",
		device_from_indoor: "laut Innengerät",
		device_controller: "Regler",
		recording_extra: "+ {count} Zusatzregister (1/min)",
		recording_load: "Laden",
		recording_load_title: "In die Kennlinien laden (ersetzt die Live-Daten)",
		recording_load_error: "Laden fehlgeschlagen",
		upload_error: "Das Log konnte nicht in die Kennlinien geladen werden ({reason})."
	},
	short: { hot_water: "Warmwasser" },
	action: {
		dhw_run: "Warmwasser bereiten",
		dhw_run_started: "Warmwasser wird bereitet",
		dhw_run_failed: "Warmwasser bereiten fehlgeschlagen"
	},
	charts: {
		title: "Kennlinien",
		loading: "Wird geladen …",
		unavailable: "Die Diagramme von Home Assistant sind nicht verfügbar.",
		empty: "Noch keine Werte im Datenbestand.",
		no_store: "Der Datenbestand des Debuggers ist nicht verfügbar.",
		error: "Die Werte konnten nicht geladen werden.",
		choose: "Werte auswählen, um ihre Kennlinien zu sehen.",
		filter: "Werte filtern",
		none: "Auswahl leeren",
		count: "{chosen} von {count} Werten gewählt",
		whole: "Gesamt",
		unknown: "Unbekannt",
		live: "live",
		recording: "Aufzeichnung vom {start}",
		back_to_live: "Zurück zu Live",
		import: "Log „{file}“"
	}
}, $e = {
	label: {
		temperature_outside: "TA",
		ta2: "TA2",
		expansion_valve: "EEV",
		circulation_pump: "Circulation pump",
		flow_rate: "Flow rate",
		return_flow: "Return",
		spread: "Spread",
		flow: "Flow",
		flow_setpoint: "Setpoint",
		pressure: "Pressure",
		flow_bh: "Flow BH",
		fan: "Fan",
		compressor: "Compressor",
		storage: "Tank",
		storage_setpoint: "Setpoint",
		backup_heater: "Backup heater"
	},
	info: {
		error_code: "Error code:",
		operating_mode: "Mode:",
		mode_of_operating: "Operation:",
		thermal_power: "Thermal power:",
		electric_power: "Electric power:",
		cop: "COP:",
		room_temperature: "Room:",
		room_setpoint: "Room setpoint:"
	},
	row: {
		liquid_temperature: "Liquid",
		subcooling: "Subcooling",
		hot_gas_temperature: "Hot gas",
		discharge_superheat: "Superheat",
		hot_gas_condenser: "Hot gas",
		evaporator_temperature: "Heat exchanger",
		evaporating_temperature: "Evaporating",
		condensing_temperature: "Condensing",
		refrigerant_high_pressure: "High pressure",
		refrigerant_low_pressure: "Low pressure"
	},
	state: {
		unavailable: "N/A",
		not_loaded: "Daikin Heat Pump Control is not set up or not loaded.",
		load_error: "The dashboard could not be loaded."
	},
	editor: {
		layout: "Layout",
		layout_auto: "Automatic (dark mode)",
		layout_light: "Glass, light",
		layout_dark: "Glass, dark",
		layout_petrol: "Glass, petrol",
		animations: "Animations",
		background: "Background",
		show: "Show background",
		color: "Colour",
		opacity: "Opacity",
		box: "Boxes",
		fill: "Fill",
		fill_opacity: "Fill opacity",
		border: "Border",
		border_opacity: "Border opacity",
		text: "Text",
		value_color: "Values",
		label_color: "Labels",
		reset: "Reset to the layout",
		hint: "Values, external entities and the info box are set in the options of the integration (Dashboard)."
	},
	panel: {
		title: "Heat pump",
		settings: "Appearance",
		save: "Save",
		cancel: "Cancel",
		save_error: "The appearance could not be saved.",
		all_users: "The appearance of the panel applies to all users."
	},
	card: {
		name: "Daikin heat pump",
		description: "Schematic of the heat pump with all values of the Daikin Heat Pump Control integration."
	},
	master: {
		claim: "Become master",
		claim_error: "This instance could not become the master."
	},
	debugger: {
		can_logs: "Enable CAN logs",
		uart_logs: "Enable UART logs",
		filter: "Filter",
		pause: "Pause",
		resume: "Resume",
		clear: "Clear",
		copy: "Copy",
		copied: "Copied",
		autoscroll: "Scroll automatically",
		lines: "{count} lines",
		paused: "paused, {count} new lines",
		empty: "No lines yet. Enable the CAN or UART logs.",
		not_loaded: "Daikin Heat Pump Control is not set up or not loaded.",
		event_unknown: "no polled value",
		event_implausible: "implausible value of {target}",
		event_no_answer: "no answer: {target}",
		event_no_read_back: "no read-back of the write: {target}",
		event_checksum: "wrong checksum, used anyway",
		event_dropped: "bytes dropped",
		event_nak: "rejected (NAK): {target}",
		event_short_payload: "too few bytes for {target}",
		event_overflow: "bridge buffer overflow: {count} lost",
		event_detection: "protocol detection",
		newest_first: "Newest first",
		export: "Export",
		import: "Import",
		import_error: "The file is not a log of the Daikin Debugger.",
		imported: "file {file}, {count} new live lines",
		names: "Values:",
		names_name: "Name",
		names_key: "Key",
		device_indoor: "Indoor unit",
		device_outdoor: "Outdoor unit",
		device_protocol: "Protocol",
		device_detected: "detected",
		device_master: "Master",
		device_integration: "Integration",
		device_bridge: "Bridge",
		device_unknown: "–",
		device_survey: "Survey of {at}: {answer} answers, {nak} NAK, {none} without answer",
		device_no_survey: "No survey of the UART registers yet: it runs at the start of every long recording.",
		yes: "yes",
		no: "no",
		event_survey_answer: "survey {target}: answer",
		event_survey_nak: "survey {target}: NAK",
		event_survey_none: "survey {target}: no answer",
		recording_title: "Long recording",
		recording_start: "Start recording",
		recording_stop: "Stop recording",
		recording_duration: "Duration:",
		recording_running: "running until {end}",
		recording_survey: "Survey of the UART registers {progress}/{total}",
		recording_not_master: "No: this instance was not the master all the time; the requests (TX) of the other instance are missing from the recording.",
		recording_list: "Recordings ({count}/{max})",
		recording_empty: "No recordings yet.",
		recording_col_start: "Start",
		recording_col_duration: "Duration",
		recording_col_lines: "Lines",
		recording_col_size: "Size",
		recording_col_end: "End",
		recording_reason_done: "complete",
		recording_reason_stopped: "cancelled",
		recording_reason_restart: "interrupted",
		recording_reason_interrupted: "interrupted",
		recording_download: "Download",
		recording_delete: "Delete",
		recording_delete_confirm: "Delete the recording of {start}?",
		recording_error_active: "A recording is already running.",
		recording_error_too_many: "Too many recordings: delete one first.",
		recording_error_not_found: "The recording no longer exists.",
		recording_error_not_loaded: "Daikin Heat Pump Control is not loaded.",
		recording_error_failed: "That did not work.",
		recording_error_minutes: "This duration is not possible.",
		recording_until_complete: "Heating + DHW + defrost (max. 24 h)",
		recording_goal_hot_water: "Hot water run",
		recording_goal_heating: "30 min heating",
		recording_goal_heating_progress: "30 min heating ({minutes} min)",
		recording_goal_defrost: "Defrost",
		recording_goal_defrost_not_needed: "Defrost (not needed, ≥ 7 °C)",
		recording_goal_complete: "complete – ends in 20 min",
		recording_reason_complete: "goals reached",
		recording_reason_done_incomplete: "incomplete after 24 h",
		recording_col_contents: "Contents",
		recording_contents_heating: "Heating {duration}",
		recording_contents_hot_water: "DHW {count}× ({duration})",
		recording_contents_defrost: "Defrost {count}× ({duration})",
		recording_col_master: "TX / master",
		can_send_title: "Send CAN message",
		can_send_hint: "Development builds only. Only read requests are allowed; they queue up with the CAN polling.",
		can_send_label: "Read request (hex):",
		can_send_send: "Send",
		can_send_preview: "Sends {frame}",
		can_send_fault_empty: "Enter hex bytes, e.g. 31 00 FA 01 99.",
		can_send_fault_character: "Only hex digits (0–9, A–F), spaces, commas and 0x are allowed.",
		can_send_fault_incomplete_byte: "Incomplete byte: every byte has two hex digits.",
		can_send_fault_not_read: "Only read requests are allowed: byte 0 must end in 1 (e.g. 31).",
		can_send_fault_too_long: "Too long: at most 7 bytes.",
		can_send_fault_too_short: "Too short: at least 3 bytes.",
		can_send_fault_long_register_short: "Long register (FA): at least 5 bytes.",
		can_send_no_answer: "no answer (3 s)",
		can_send_word: "16 bit: {unsigned} / signed {signed}",
		can_send_empty: "Nothing sent yet.",
		can_send_col_time: "Time",
		can_send_col_sent: "Sent",
		can_send_col_answer: "Answer",
		can_send_reuse: "Click to put the message into the text field",
		can_send_error_not_master: "This instance is not the master.",
		can_send_error_unavailable: "The CAN bus is not available.",
		can_send_error_not_sent: "Not sent.",
		can_send_error_not_dev: "Development builds only.",
		can_send_error_no_can: "No CAN bus set up.",
		can_send_error_not_loaded: "Daikin Heat Pump Control is not loaded.",
		can_send_error_invalid: "Not a valid read request.",
		can_send_error_failed: "That did not work.",
		device_from_indoor: "from the indoor unit",
		device_controller: "Controller",
		recording_extra: "+ {count} extra registers (1/min)",
		recording_load: "Load",
		recording_load_title: "Load into the charts (replaces the live data)",
		recording_load_error: "Loading failed",
		upload_error: "The log could not be loaded into the charts ({reason})."
	},
	short: { hot_water: "Hot water" },
	action: {
		dhw_run: "Make hot water",
		dhw_run_started: "Hot water is being made",
		dhw_run_failed: "Make hot water failed"
	},
	charts: {
		title: "Charts",
		loading: "Loading …",
		unavailable: "The charts of Home Assistant are not available.",
		empty: "No values in the data store yet.",
		no_store: "The data store of the debugger is not available.",
		error: "The values could not be loaded.",
		choose: "Choose values to see their charts.",
		filter: "Filter values",
		none: "Clear selection",
		count: "{chosen} of {count} values chosen",
		whole: "All",
		unknown: "Unknown",
		live: "live",
		recording: "Recording of {start}",
		back_to_live: "Back to live",
		import: "Log “{file}”"
	}
}, et = {
	de: Qe,
	en: $e,
	fr: {
		label: {
			temperature_outside: "TA",
			ta2: "TA2",
			expansion_valve: "EEV",
			circulation_pump: "Circulateur",
			flow_rate: "Débit",
			return_flow: "Retour",
			spread: "Écart",
			flow: "Départ",
			flow_setpoint: "Consigne",
			pressure: "Pression",
			flow_bh: "Départ BH",
			fan: "Ventilateur",
			compressor: "Compresseur",
			storage: "Ballon",
			storage_setpoint: "Consigne",
			backup_heater: "Appoint"
		},
		info: {
			error_code: "Code d'erreur :",
			operating_mode: "Mode :",
			mode_of_operating: "Fonctionnement :",
			thermal_power: "Puiss. thermique :",
			electric_power: "Puiss. électrique :",
			cop: "COP :",
			room_temperature: "Pièce :",
			room_setpoint: "Consigne pièce :"
		},
		row: {
			liquid_temperature: "Liquide",
			subcooling: "Sous-refroid.",
			hot_gas_temperature: "Gaz chaud",
			discharge_superheat: "Surchauffe",
			hot_gas_condenser: "Gaz chaud",
			evaporator_temperature: "Échangeur",
			evaporating_temperature: "Évaporation",
			condensing_temperature: "Condensation",
			refrigerant_high_pressure: "Haute pression",
			refrigerant_low_pressure: "Basse pression"
		},
		state: {
			unavailable: "N/D",
			not_loaded: "Daikin Heat Pump Control n'est pas configuré ou pas chargé.",
			load_error: "Le tableau de bord n'a pas pu être chargé."
		},
		editor: {
			layout: "Disposition",
			layout_auto: "Automatique (mode sombre)",
			layout_light: "Verre, clair",
			layout_dark: "Verre, sombre",
			layout_petrol: "Verre, pétrole",
			animations: "Animations",
			background: "Arrière-plan",
			show: "Afficher l'arrière-plan",
			color: "Couleur",
			opacity: "Opacité",
			box: "Cadres",
			fill: "Remplissage",
			fill_opacity: "Opacité du remplissage",
			border: "Bordure",
			border_opacity: "Opacité de la bordure",
			text: "Texte",
			value_color: "Valeurs",
			label_color: "Libellés",
			reset: "Revenir à la disposition",
			hint: "Les valeurs, les entités externes et l'encadré d'informations se règlent dans les options de l'intégration (Tableau de bord)."
		},
		panel: {
			title: "Pompe à chaleur",
			settings: "Apparence",
			save: "Enregistrer",
			cancel: "Annuler",
			save_error: "L'apparence n'a pas pu être enregistrée.",
			all_users: "L'apparence du panneau s'applique à tous les utilisateurs."
		},
		card: {
			name: "Pompe à chaleur Daikin",
			description: "Schéma de la pompe à chaleur avec toutes les valeurs de l'intégration Daikin Heat Pump Control."
		},
		master: {
			claim: "Devenir maître",
			claim_error: "Cette instance n'a pas pu devenir maître."
		},
		debugger: {
			can_logs: "Activer les journaux CAN",
			uart_logs: "Activer les journaux UART",
			filter: "Filtre",
			pause: "Pause",
			resume: "Reprendre",
			clear: "Effacer",
			copy: "Copier",
			copied: "Copié",
			autoscroll: "Défilement automatique",
			lines: "{count} lignes",
			paused: "en pause, {count} nouvelles lignes",
			empty: "Aucune ligne pour l'instant. Activez les journaux CAN ou UART.",
			not_loaded: "Daikin Heat Pump Control n'est pas configuré ou pas chargé.",
			event_unknown: "aucune valeur interrogée",
			event_implausible: "valeur non plausible de {target}",
			event_no_answer: "pas de réponse : {target}",
			event_no_read_back: "pas de relecture après l'écriture : {target}",
			event_checksum: "somme de contrôle incorrecte, utilisée quand même",
			event_dropped: "octets rejetés",
			event_nak: "refusé (NAK) : {target}",
			event_short_payload: "trop peu d'octets pour {target}",
			event_overflow: "dépassement du tampon du bridge : {count} perdus",
			event_detection: "détection du protocole",
			newest_first: "Plus récentes en premier",
			export: "Exporter",
			import: "Importer",
			import_error: "Le fichier n'est pas un journal du Daikin Debugger.",
			imported: "fichier {file}, {count} nouvelles lignes en direct",
			names: "Valeurs :",
			names_name: "Nom",
			names_key: "Clé",
			device_indoor: "Unité intérieure",
			device_outdoor: "Unité extérieure",
			device_protocol: "Protocole",
			device_detected: "détecté",
			device_master: "Maître",
			device_integration: "Intégration",
			device_bridge: "Bridge",
			device_unknown: "–",
			device_survey: "Inventaire du {at} : {answer} réponses, {nak} NAK, {none} sans réponse",
			device_no_survey: "Pas encore d'inventaire des registres UART : il est fait au début de chaque enregistrement long.",
			yes: "oui",
			no: "non",
			event_survey_answer: "inventaire {target} : réponse",
			event_survey_nak: "inventaire {target} : NAK",
			event_survey_none: "inventaire {target} : pas de réponse",
			recording_title: "Enregistrement long",
			recording_start: "Démarrer l'enregistrement",
			recording_stop: "Arrêter l'enregistrement",
			recording_duration: "Durée :",
			recording_running: "en cours jusqu'à {end}",
			recording_survey: "Inventaire des registres UART {progress}/{total}",
			recording_not_master: "Non : cette instance n'était pas maître tout le temps ; les requêtes (TX) de l'autre instance manquent dans l'enregistrement.",
			recording_list: "Enregistrements ({count}/{max})",
			recording_empty: "Aucun enregistrement.",
			recording_col_start: "Début",
			recording_col_duration: "Durée",
			recording_col_lines: "Lignes",
			recording_col_size: "Taille",
			recording_col_end: "Fin",
			recording_reason_done: "complet",
			recording_reason_stopped: "annulé",
			recording_reason_restart: "interrompu",
			recording_reason_interrupted: "interrompu",
			recording_download: "Télécharger",
			recording_delete: "Supprimer",
			recording_delete_confirm: "Supprimer l'enregistrement du {start} ?",
			recording_error_active: "Un enregistrement est déjà en cours.",
			recording_error_too_many: "Trop d'enregistrements : supprimez-en d'abord un.",
			recording_error_not_found: "L'enregistrement n'existe plus.",
			recording_error_not_loaded: "Daikin Heat Pump Control n'est pas chargé.",
			recording_error_failed: "Cela n'a pas fonctionné.",
			recording_error_minutes: "Cette durée n'est pas possible.",
			recording_until_complete: "Chauffage + ECS + dégivrage (max. 24 h)",
			recording_goal_hot_water: "Production d'eau chaude",
			recording_goal_heating: "30 min de chauffage",
			recording_goal_heating_progress: "30 min de chauffage ({minutes} min)",
			recording_goal_defrost: "Dégivrage",
			recording_goal_defrost_not_needed: "Dégivrage (inutile, ≥ 7 °C)",
			recording_goal_complete: "complet – se termine dans 20 min",
			recording_reason_complete: "objectifs atteints",
			recording_reason_done_incomplete: "incomplet après 24 h",
			recording_col_contents: "Contenu",
			recording_contents_heating: "Chauffage {duration}",
			recording_contents_hot_water: "ECS {count}× ({duration})",
			recording_contents_defrost: "Dégivrage {count}× ({duration})",
			recording_col_master: "TX / maître",
			can_send_title: "Envoyer un message CAN",
			can_send_hint: "Uniquement dans une instance de développement. Seules les requêtes de lecture sont permises ; elles prennent place dans l'interrogation CAN.",
			can_send_label: "Requête de lecture (hex) :",
			can_send_send: "Envoyer",
			can_send_preview: "Envoie {frame}",
			can_send_fault_empty: "Saisis des octets hex, p. ex. 31 00 FA 01 99.",
			can_send_fault_character: "Seuls les chiffres hex (0–9, A–F), les espaces, les virgules et 0x sont permis.",
			can_send_fault_incomplete_byte: "Octet incomplet : chaque octet a deux chiffres hex.",
			can_send_fault_not_read: "Seules les requêtes de lecture sont permises : l'octet 0 doit finir par 1 (p. ex. 31).",
			can_send_fault_too_long: "Trop long : 7 octets au plus.",
			can_send_fault_too_short: "Trop court : 3 octets au moins.",
			can_send_fault_long_register_short: "Registre long (FA) : 5 octets au moins.",
			can_send_no_answer: "pas de réponse (3 s)",
			can_send_word: "16 bits : {unsigned} / signé {signed}",
			can_send_empty: "Rien envoyé pour l'instant.",
			can_send_col_time: "Heure",
			can_send_col_sent: "Envoyé",
			can_send_col_answer: "Réponse",
			can_send_reuse: "Clique pour reprendre le message dans le champ",
			can_send_error_not_master: "Cette instance n'est pas maître.",
			can_send_error_unavailable: "Le bus CAN n'est pas disponible.",
			can_send_error_not_sent: "Non envoyé.",
			can_send_error_not_dev: "Uniquement dans une instance de développement.",
			can_send_error_no_can: "Aucun bus CAN configuré.",
			can_send_error_not_loaded: "Daikin Heat Pump Control n'est pas chargé.",
			can_send_error_invalid: "Requête de lecture non valide.",
			can_send_error_failed: "Cela n'a pas fonctionné.",
			device_from_indoor: "selon l'unité intérieure",
			device_controller: "Régulateur",
			recording_extra: "+ {count} registres supplémentaires (1/min)",
			recording_load: "Charger",
			recording_load_title: "Charger dans les courbes (remplace les données en direct)",
			recording_load_error: "Échec du chargement",
			upload_error: "Le journal n'a pas pu être chargé dans les courbes ({reason})."
		},
		short: { hot_water: "Eau chaude" },
		action: {
			dhw_run: "Préparer l'eau chaude",
			dhw_run_started: "Eau chaude en préparation",
			dhw_run_failed: "Échec de la préparation de l'eau chaude"
		},
		charts: {
			title: "Courbes",
			loading: "Chargement …",
			unavailable: "Les graphiques de Home Assistant ne sont pas disponibles.",
			empty: "Pas encore de valeurs dans les données.",
			no_store: "Les données du débogueur ne sont pas disponibles.",
			error: "Les valeurs n'ont pas pu être chargées.",
			choose: "Choisir des valeurs pour voir leurs courbes.",
			filter: "Filtrer les valeurs",
			none: "Vider la sélection",
			count: "{chosen} sur {count} valeurs choisies",
			whole: "Tout",
			unknown: "Inconnu",
			live: "en direct",
			recording: "Enregistrement du {start}",
			back_to_live: "Retour au direct",
			import: "Journal « {file} »"
		}
	},
	it: {
		label: {
			temperature_outside: "TA",
			ta2: "TA2",
			expansion_valve: "EEV",
			circulation_pump: "Pompa circ.",
			flow_rate: "Portata",
			return_flow: "Ritorno",
			spread: "ΔT",
			flow: "Mandata",
			flow_setpoint: "Impostata",
			pressure: "Pressione",
			flow_bh: "Mandata BH",
			fan: "Ventilatore",
			compressor: "Compressore",
			storage: "Serbatoio",
			storage_setpoint: "Impostata",
			backup_heater: "Resistenza"
		},
		info: {
			error_code: "Codice errore:",
			operating_mode: "Modalità:",
			mode_of_operating: "Funzionamento:",
			thermal_power: "Potenza termica:",
			electric_power: "Potenza elettrica:",
			cop: "COP:",
			room_temperature: "Ambiente:",
			room_setpoint: "Ambiente impostata:"
		},
		row: {
			liquid_temperature: "Condensato",
			subcooling: "Sottoraffr.",
			hot_gas_temperature: "Gas caldo",
			discharge_superheat: "Surriscald.",
			hot_gas_condenser: "Gas caldo",
			evaporator_temperature: "Scambiatore",
			evaporating_temperature: "Evaporazione",
			condensing_temperature: "Condensazione",
			refrigerant_high_pressure: "Alta pressione",
			refrigerant_low_pressure: "Bassa pressione"
		},
		state: {
			unavailable: "N/D",
			not_loaded: "Daikin Heat Pump Control non è configurato o non è caricato.",
			load_error: "Impossibile caricare la dashboard."
		},
		editor: {
			layout: "Layout",
			layout_auto: "Automatico (modalità scura)",
			layout_light: "Vetro, chiaro",
			layout_dark: "Vetro, scuro",
			layout_petrol: "Vetro, petrolio",
			animations: "Animazioni",
			background: "Sfondo",
			show: "Mostra sfondo",
			color: "Colore",
			opacity: "Opacità",
			box: "Riquadri",
			fill: "Riempimento",
			fill_opacity: "Opacità riempimento",
			border: "Bordo",
			border_opacity: "Opacità bordo",
			text: "Testo",
			value_color: "Valori",
			label_color: "Etichette",
			reset: "Ripristina il layout",
			hint: "Valori, entità esterne e riquadro informazioni si impostano nelle opzioni dell'integrazione (Dashboard)."
		},
		panel: {
			title: "Pompa di calore",
			settings: "Aspetto",
			save: "Salva",
			cancel: "Annulla",
			save_error: "Impossibile salvare l'aspetto.",
			all_users: "L'aspetto del pannello vale per tutti gli utenti."
		},
		card: {
			name: "Pompa di calore Daikin",
			description: "Schema della pompa di calore con tutti i valori dell'integrazione Daikin Heat Pump Control."
		},
		master: {
			claim: "Diventa master",
			claim_error: "Questa istanza non è potuta diventare master."
		},
		debugger: {
			can_logs: "Attiva log CAN",
			uart_logs: "Attiva log UART",
			filter: "Filtro",
			pause: "Pausa",
			resume: "Riprendi",
			clear: "Svuota",
			copy: "Copia",
			copied: "Copiato",
			autoscroll: "Scorrimento automatico",
			lines: "{count} righe",
			paused: "in pausa, {count} nuove righe",
			empty: "Ancora nessuna riga. Attiva i log CAN o UART.",
			not_loaded: "Daikin Heat Pump Control non è configurato o non è caricato.",
			event_unknown: "nessun valore interrogato",
			event_implausible: "valore non plausibile di {target}",
			event_no_answer: "nessuna risposta: {target}",
			event_no_read_back: "nessuna rilettura dopo la scrittura: {target}",
			event_checksum: "checksum errato, usato comunque",
			event_dropped: "byte scartati",
			event_nak: "rifiutato (NAK): {target}",
			event_short_payload: "troppo pochi byte per {target}",
			event_overflow: "overflow del buffer del bridge: {count} persi",
			event_detection: "rilevamento del protocollo",
			newest_first: "Più recenti prima",
			export: "Esporta",
			import: "Importa",
			import_error: "Il file non è un log del Daikin Debugger.",
			imported: "file {file}, {count} nuove righe live",
			names: "Valori:",
			names_name: "Nome",
			names_key: "Chiave",
			device_indoor: "Unità interna",
			device_outdoor: "Unità esterna",
			device_protocol: "Protocollo",
			device_detected: "rilevato",
			device_master: "Master",
			device_integration: "Integrazione",
			device_bridge: "Bridge",
			device_unknown: "–",
			device_survey: "Rilevamento del {at}: {answer} risposte, {nak} NAK, {none} senza risposta",
			device_no_survey: "Nessun rilevamento dei registri UART: viene eseguito all'inizio di ogni registrazione lunga.",
			yes: "sì",
			no: "no",
			event_survey_answer: "rilevamento {target}: risposta",
			event_survey_nak: "rilevamento {target}: NAK",
			event_survey_none: "rilevamento {target}: nessuna risposta",
			recording_title: "Registrazione lunga",
			recording_start: "Avvia registrazione",
			recording_stop: "Termina registrazione",
			recording_duration: "Durata:",
			recording_running: "in corso fino a {end}",
			recording_survey: "Rilevamento dei registri UART {progress}/{total}",
			recording_not_master: "No: questa istanza non è stata master per tutto il tempo; le richieste (TX) dell'altra istanza mancano nella registrazione.",
			recording_list: "Registrazioni ({count}/{max})",
			recording_empty: "Ancora nessuna registrazione.",
			recording_col_start: "Inizio",
			recording_col_duration: "Durata",
			recording_col_lines: "Righe",
			recording_col_size: "Dimensione",
			recording_col_end: "Fine",
			recording_reason_done: "completa",
			recording_reason_stopped: "annullata",
			recording_reason_restart: "interrotta",
			recording_reason_interrupted: "interrotta",
			recording_download: "Scarica",
			recording_delete: "Elimina",
			recording_delete_confirm: "Eliminare la registrazione del {start}?",
			recording_error_active: "Una registrazione è già in corso.",
			recording_error_too_many: "Troppe registrazioni: eliminane prima una.",
			recording_error_not_found: "La registrazione non esiste più.",
			recording_error_not_loaded: "Daikin Heat Pump Control non è caricato.",
			recording_error_failed: "Non ha funzionato.",
			recording_error_minutes: "Questa durata non è possibile.",
			recording_until_complete: "Riscaldamento + ACS + sbrinamento (max. 24 h)",
			recording_goal_hot_water: "Produzione di acqua calda",
			recording_goal_heating: "30 min di riscaldamento",
			recording_goal_heating_progress: "30 min di riscaldamento ({minutes} min)",
			recording_goal_defrost: "Sbrinamento",
			recording_goal_defrost_not_needed: "Sbrinamento (non necessario, ≥ 7 °C)",
			recording_goal_complete: "completo – termina tra 20 min",
			recording_reason_complete: "obiettivi raggiunti",
			recording_reason_done_incomplete: "incompleta dopo 24 h",
			recording_col_contents: "Contenuto",
			recording_contents_heating: "Riscaldamento {duration}",
			recording_contents_hot_water: "ACS {count}× ({duration})",
			recording_contents_defrost: "Sbrinamento {count}× ({duration})",
			recording_col_master: "TX / master",
			can_send_title: "Invia messaggio CAN",
			can_send_hint: "Solo in un'istanza di sviluppo. Sono ammesse solo richieste di lettura; si mettono in coda con l'interrogazione CAN.",
			can_send_label: "Richiesta di lettura (hex):",
			can_send_send: "Invia",
			can_send_preview: "Invia {frame}",
			can_send_fault_empty: "Inserisci byte hex, p. es. 31 00 FA 01 99.",
			can_send_fault_character: "Sono ammesse solo cifre hex (0–9, A–F), spazi, virgole e 0x.",
			can_send_fault_incomplete_byte: "Byte incompleto: ogni byte ha due cifre hex.",
			can_send_fault_not_read: "Sono ammesse solo richieste di lettura: il byte 0 deve finire con 1 (p. es. 31).",
			can_send_fault_too_long: "Troppo lungo: al massimo 7 byte.",
			can_send_fault_too_short: "Troppo corto: almeno 3 byte.",
			can_send_fault_long_register_short: "Registro lungo (FA): almeno 5 byte.",
			can_send_no_answer: "nessuna risposta (3 s)",
			can_send_word: "16 bit: {unsigned} / con segno {signed}",
			can_send_empty: "Ancora niente inviato.",
			can_send_col_time: "Ora",
			can_send_col_sent: "Inviato",
			can_send_col_answer: "Risposta",
			can_send_reuse: "Clicca per riprendere il messaggio nel campo",
			can_send_error_not_master: "Questa istanza non è master.",
			can_send_error_unavailable: "Il bus CAN non è disponibile.",
			can_send_error_not_sent: "Non inviato.",
			can_send_error_not_dev: "Solo in un'istanza di sviluppo.",
			can_send_error_no_can: "Nessun bus CAN configurato.",
			can_send_error_not_loaded: "Daikin Heat Pump Control non è caricato.",
			can_send_error_invalid: "Richiesta di lettura non valida.",
			can_send_error_failed: "Non ha funzionato.",
			device_from_indoor: "secondo l'unità interna",
			device_controller: "Regolatore",
			recording_extra: "+ {count} registri aggiuntivi (1/min)",
			recording_load: "Carica",
			recording_load_title: "Carica nelle curve (sostituisce i dati live)",
			recording_load_error: "Caricamento non riuscito",
			upload_error: "Impossibile caricare il log nelle curve ({reason})."
		},
		short: { hot_water: "Acqua calda" },
		action: {
			dhw_run: "Prepara acqua calda",
			dhw_run_started: "Preparazione dell'acqua calda avviata",
			dhw_run_failed: "Preparazione dell'acqua calda non riuscita"
		},
		charts: {
			title: "Curve",
			loading: "Caricamento …",
			unavailable: "I grafici di Home Assistant non sono disponibili.",
			empty: "Ancora nessun valore nei dati.",
			no_store: "I dati del debugger non sono disponibili.",
			error: "Impossibile caricare i valori.",
			choose: "Scegliere i valori per vederne le curve.",
			filter: "Filtra valori",
			none: "Svuota selezione",
			count: "{chosen} di {count} valori scelti",
			whole: "Tutto",
			unknown: "Sconosciuto",
			live: "live",
			recording: "Registrazione del {start}",
			back_to_live: "Torna al live",
			import: "Log “{file}”"
		}
	}
};
function N(e) {
	let t = (e ?? "").split("-")[0]?.toLowerCase() ?? "";
	return t in et ? t : "en";
}
function P(e, t) {
	let [n, r] = t.split(".", 2), i = (e) => e[n]?.[r];
	return i(et[N(e)] ?? $e) ?? i($e) ?? t;
}
// src/editor.ts
var tt = { number: {
	min: 0,
	max: 100,
	step: 1,
	mode: "slider",
	unit_of_measurement: "%"
} }, F = { color_rgb: {} };
function nt(e) {
	let t = (t) => P(e, `editor.${t}`);
	return [
		{
			name: "layout",
			selector: { select: {
				mode: "dropdown",
				options: Be.map((e) => ({
					value: e,
					label: t(`layout_${e}`)
				}))
			} }
		},
		{
			name: "animations",
			selector: { boolean: {} }
		},
		{
			name: "background",
			type: "expandable",
			title: t("background"),
			schema: [
				{
					name: "show",
					selector: { boolean: {} }
				},
				{
					name: "color",
					selector: F
				},
				{
					name: "opacity",
					selector: tt
				}
			]
		},
		{
			name: "box",
			type: "expandable",
			title: t("box"),
			schema: [
				{
					name: "fill",
					selector: F
				},
				{
					name: "fill_opacity",
					selector: tt
				},
				{
					name: "border",
					selector: F
				},
				{
					name: "border_opacity",
					selector: tt
				}
			]
		},
		{
			name: "text",
			type: "expandable",
			title: t("text"),
			schema: [{
				name: "value_color",
				selector: F
			}, {
				name: "label_color",
				selector: F
			}]
		}
	];
}
function rt(e) {
	return {
		...e,
		layout: e.layout ?? "auto",
		animations: e.animations !== !1,
		background: {
			show: !0,
			...e.background
		}
	};
}
async function it() {
	customElements.get("ha-form") || await ((await window.loadCardHelpers?.())?.createCardElement({
		type: "entities",
		entities: []
	}))?.constructor.getConfigElement?.();
}
var at = class extends D {
	constructor(...e) {
		super(...e), this.config = {}, this.formReady = !1;
	}
	setConfig(e) {
		this.config = e;
	}
	connectedCallback() {
		super.connectedCallback(), it().then(() => this.formReady = !0);
	}
	get language() {
		return N(this.hass?.locale?.language ?? this.hass?.language);
	}
	render() {
		let e = this.language;
		return S`
      ${this.formReady ? S`<ha-form
              .hass=${this.hass}
              .data=${rt(this.config)}
              .schema=${nt(e)}
              .computeLabel=${(t) => P(e, `editor.${t.name}`)}
              @value-changed=${this.valueChanged}
            ></ha-form>` : ""}
      <div class="actions">
        <button type="button" @click=${this.reset}>
          ${P(e, "editor.reset")}
        </button>
      </div>
      <p class="hint">${P(e, "editor.hint")}</p>
    `;
	}
	valueChanged(e) {
		e.stopPropagation(), this.changed({
			...this.config,
			...e.detail.value
		});
	}
	reset() {
		let e = this.config.type;
		this.changed(e === void 0 ? {} : { type: e });
	}
	changed(e) {
		this.config = qe(e), this.dispatchEvent(new CustomEvent("config-changed", {
			detail: { config: this.config },
			bubbles: !0,
			composed: !0
		}));
	}
	static {
		this.styles = o`
    .actions {
      display: flex;
      justify-content: flex-end;
      margin-top: 12px;
    }
    button {
      font: inherit;
      color: var(--primary-color);
      background: none;
      border: 1px solid var(--divider-color);
      border-radius: 18px;
      padding: 6px 14px;
      cursor: pointer;
    }
    .hint {
      color: var(--secondary-text-color);
      font-size: 0.9em;
    }
  `;
	}
};
M([O({ attribute: !1 })], at.prototype, "hass", void 0), M([O({ attribute: !1 })], at.prototype, "config", void 0), M([k()], at.prototype, "formReady", void 0);
// src/format.ts
var ot = /* @__PURE__ */ new Set([
	"sensor",
	"number",
	"input_number"
]), st = (e) => e === "unknown" || e === "unavailable";
function ct(e) {
	if (!e || st(e.state) || e.state.trim() === "") return;
	let t = Number(e.state);
	return Number.isFinite(t) ? t : void 0;
}
function lt(e, t, n) {
	let r = e.locale?.language ?? e.language;
	if (st(t.state)) return n.dashUnknown ? {
		text: "---",
		state: "normal"
	} : {
		text: P(r, "state.unavailable"),
		state: "unavailable"
	};
	let i = t.entity_id.split(".")[0] ?? "", a = ct(t);
	if (a !== void 0 && ot.has(i)) {
		let e = new Intl.NumberFormat(r, {
			minimumFractionDigits: n.digits,
			maximumFractionDigits: n.digits
		}).format(a), i = t.attributes.unit_of_measurement;
		return {
			text: typeof i == "string" && i ? `${e} ${i}` : e,
			state: "normal"
		};
	}
	let o = n.short?.[t.state];
	return o ? {
		text: P(r, `short.${o}`),
		state: "normal"
	} : {
		text: e.formatEntityState?.(t) ?? t.state,
		state: "normal"
	};
}
function ut(e) {
	return e.search(/[,.]\d/);
}
// src/matrix.ts
var dt = [
	1,
	0,
	0,
	1,
	0,
	0
];
function I(e, t) {
	return [
		e[0] * t[0] + e[2] * t[1],
		e[1] * t[0] + e[3] * t[1],
		e[0] * t[2] + e[2] * t[3],
		e[1] * t[2] + e[3] * t[3],
		e[0] * t[4] + e[2] * t[5] + e[4],
		e[1] * t[4] + e[3] * t[5] + e[5]
	];
}
function ft(e) {
	let t = e[0] * e[3] - e[1] * e[2];
	return [
		e[3] / t,
		-e[1] / t,
		-e[2] / t,
		e[0] / t,
		(e[2] * e[5] - e[3] * e[4]) / t,
		(e[1] * e[4] - e[0] * e[5]) / t
	];
}
function pt(e, t, n) {
	return [e[0] * t + e[2] * n + e[4], e[1] * t + e[3] * n + e[5]];
}
function mt(e) {
	let t = dt;
	if (!e) return t;
	for (let [, n, r] of e.matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
		let e = (r ?? "").split(/[\s,]+/).filter((e) => e !== "").map(Number), i = dt;
		switch (n) {
			case "translate":
				i = [
					1,
					0,
					0,
					1,
					e[0] ?? 0,
					e[1] ?? 0
				];
				break;
			case "scale":
				i = [
					e[0] ?? 1,
					0,
					0,
					e[1] ?? e[0] ?? 1,
					0,
					0
				];
				break;
			case "rotate": {
				let t = (e[0] ?? 0) * Math.PI / 180, n = Math.cos(t), r = Math.sin(t), [a = 0, o = 0] = [e[1], e[2]];
				i = I(I([
					1,
					0,
					0,
					1,
					a,
					o
				], [
					n,
					r,
					-r,
					n,
					0,
					0
				]), [
					1,
					0,
					0,
					1,
					-a,
					-o
				]);
				break;
			}
			case "matrix": e.length === 6 && (i = e);
		}
		t = I(t, i);
	}
	return t;
}
function ht(e, t) {
	let n = [];
	for (let r = e; r && r !== t;) n.unshift(r), r = r.parentElement;
	return n.reduce((e, t) => I(e, mt(t.getAttribute("transform"))), dt);
}
// src/values.ts
var L = { framed: !0 }, gt = [
	{
		id: "TA",
		...L
	},
	{
		id: "TA2",
		...L
	},
	{
		id: "EEV",
		...L
	},
	{
		id: "Kondensat",
		...L
	},
	{
		id: "Umwaelzpumpe",
		...L
	},
	{
		id: "Durchfluss",
		...L
	},
	{
		id: "Ruecklauf",
		...L
	},
	{
		id: "Verdampfer",
		...L
	},
	{
		id: "hot_gas",
		...L
	},
	{
		id: "Kondensation",
		...L
	},
	{
		id: "hot_gas_condenser",
		...L
	},
	{
		id: "Spreizung",
		...L
	},
	{
		id: "Vorlauf",
		...L
	},
	{
		id: "Vorlauf-Soll",
		...L
	},
	{
		id: "Druck",
		...L
	},
	{
		id: "Vorlauf-BH",
		...L
	},
	{
		id: "Luefter",
		...L
	},
	{
		id: "Verdichter",
		...L
	},
	{
		id: "Speicher",
		...L
	},
	{
		id: "Speicher-Soll",
		...L
	},
	{
		id: "buh",
		...L
	},
	{
		id: "DHW-Valve",
		fontSize: 40
	},
	{
		id: "BPV-Valve",
		fontSize: 40
	},
	{
		id: "Info",
		...L,
		fontSize: 40,
		alignLeft: !0,
		info: !0
	}
], R = { digits: 1 }, z = { digits: 0 }, _t = {
	digits: 1,
	dashUnknown: !0
}, vt = {
	digits: 1,
	hideUnknown: !0
}, yt = {
	temperature_outside: R,
	ta2: R,
	expansion_valve: z,
	liquid_temperature: R,
	subcooling: _t,
	circulation_pump: z,
	flow_rate: z,
	tr: R,
	evaporator_temperature: R,
	hot_gas_temperature: R,
	discharge_superheat: _t,
	evaporating_temperature: vt,
	refrigerant_low_pressure: vt,
	hot_gas_condenser: R,
	condensing_temperature: vt,
	refrigerant_high_pressure: vt,
	temperature_spread: R,
	tv: R,
	target_supply_temperature: R,
	water_pressure: R,
	tvbh: R,
	tv_uart: R,
	tr_uart: R,
	tvbh_uart: R,
	fan_speed: z,
	compressor_speed: z,
	hot_water_temperature: R,
	hot_water_setpoint: R,
	backup_heater_power: z,
	dhw_mixer_position: z,
	bypass_valve: z,
	error_code: R,
	operating_mode: R,
	mode_of_operating: {
		...R,
		short: { hot_water: "hot_water" }
	},
	thermal_power: R,
	electric_power: R,
	cop: R,
	room_temperature: R,
	room_setpoint: R,
	dhw_run: {
		digits: 0,
		press: !0
	}
}, bt = "http://www.w3.org/2000/svg", B = (e, t) => parseFloat(e.getAttribute(t) ?? "0") || 0, xt = (e, t = {}) => {
	let n = document.createElementNS(bt, e);
	for (let [e, r] of Object.entries(t)) n.setAttribute(e, r);
	return n;
}, V = (e, t, n) => {
	e.getAttribute(t) !== n && e.setAttribute(t, n);
}, H = (e, t) => {
	e.hasAttribute(t) && e.removeAttribute(t);
}, St = (e, t, n) => {
	e.style.getPropertyValue(t) !== n && e.style.setProperty(t, n);
}, Ct = (e, t) => {
	e.style.getPropertyValue(t) !== "" && e.style.removeProperty(t);
}, U = (e, t) => {
	e && St(e, "display", t ? "" : "none");
}, wt = /* @__PURE__ */ new WeakMap(), Tt = (e, t) => {
	try {
		return JSON.parse(e.getAttribute(t) ?? "{}");
	} catch {
		return {};
	}
}, Et = (e, t) => {
	try {
		return JSON.parse(e.getAttribute(t) ?? "null") ?? void 0;
	} catch {
		return;
	}
}, Dt = (e, t) => {
	let n = t(e.id)?.state;
	if (n === void 0 || n === "unknown" || n === "unavailable") return "unknown";
	let r = Array.isArray(e.value) ? e.value : [e.value];
	return (e.mode === "gt0" ? parseFloat(n) > 0 : e.mode === "ge" ? parseFloat(n) >= parseFloat(String(r[0])) : e.mode === "eq" ? r.includes(n) : n === "on") ? "on" : "off";
}, Ot = (e) => (e.match(/-?[\d.]+/g) ?? []).map(Number), kt = class {
	constructor(e, t, n) {
		this.language = n, this.groups = [];
		let r = new DOMParser().parseFromString(e, "image/svg+xml").documentElement;
		if (r.tagName.toLowerCase() !== "svg") throw Error("Not an SVG layout");
		this.svg = document.importNode(r, !0), this.svg.setAttribute("preserveAspectRatio", "xMidYMid meet"), this.svg.setAttribute("data-animations", t.animations === !1 ? "off" : "on"), this.style = this.layoutStyle(t), this.runMap = Tt(this.svg, "data-run-map"), this.tempVars = Tt(this.svg, "data-temp-vars"), this.reverse = Et(this.svg, "data-reverse");
		for (let e of gt) {
			let t = this.find(e.id);
			t && this.groups.push(this.buildGroup(e, t));
		}
	}
	find(e) {
		return this.svg.querySelector(`[id="${e}"]`);
	}
	layoutStyle(e) {
		let t = (e) => this.svg.getAttribute(e) ?? void 0, n = {
			radius: t("data-box-radius"),
			fill: t("data-box-fill"),
			stroke: t("data-box-stroke"),
			strokeWidth: t("data-box-stroke-width"),
			text: t("data-text-color"),
			label: t("data-label-color"),
			ownStates: this.svg.hasAttribute("data-own-state-style")
		}, { box: r, text: i, background: a } = e;
		if (n.fill = A(r?.fill, r?.fill_opacity, n.fill) ?? n.fill, n.stroke = A(r?.border, r?.border_opacity, n.stroke) ?? n.stroke, n.text = A(i?.value_color, void 0, void 0) ?? n.text, n.label = A(i?.label_color, void 0, void 0) ?? n.label, a?.show === !1) this.svg.setAttribute("data-bg", "off");
		else {
			let e = A(a?.color, void 0, void 0);
			if (e && this.svg.style.setProperty("--bg-color", e), a?.opacity !== void 0) {
				let e = Math.min(100, Math.max(0, a.opacity)) / 100;
				this.svg.style.setProperty("--bg-opacity", String(e));
			}
		}
		return n;
	}
	boxStyle(e, t) {
		e.setAttribute("fill", t), e.setAttribute("stroke", this.style.stroke ?? "#000000"), e.setAttribute("stroke-width", this.style.strokeWidth ?? "2px"), this.style.radius !== void 0 && (e.setAttribute("rx", this.style.radius), e.setAttribute("ry", this.style.radius));
	}
	buildGroup(e, t) {
		let n = [...t.querySelectorAll("rect")], r = t.querySelector("rect[data-label]"), i = n.filter((e) => e.hasAttribute("data-value") || /_val(ue)?$/.test(e.id)).sort((e, t) => B(e, "y") - B(t, "y")), a = Math.min(...n.map((e) => B(e, "y"))), o = parseFloat(this.style.radius ?? "0") > 0, s = this.style.fill ?? "none", c = {
			spec: e,
			element: t,
			top: a,
			slots: i.map((e) => B(e, "y")),
			rows: [],
			hasLabel: r !== null,
			anchorRight: t.getAttribute("data-anchor") === "right",
			left: Math.min(...n.map((e) => B(e, "x"))),
			width: Math.max(...n.map((e) => B(e, "x") + B(e, "width"))) - Math.min(...n.map((e) => B(e, "x"))),
			leaders: [...this.svg.querySelectorAll(`path[data-box="${e.id}"]`)],
			bottomLeaders: []
		}, l = parseFloat(t.getAttribute("data-sep") ?? "");
		Number.isFinite(l) && (c.separator = l);
		let u = parseFloat(t.getAttribute("data-words") ?? "");
		Number.isFinite(u) && (c.words = u);
		let d = parseFloat(t.getAttribute("data-word-gap") ?? "");
		if (Number.isFinite(d) && (c.wordGap = d), e.framed && o) {
			let r = Math.min(...n.map((e) => B(e, "x"))), i = Math.max(...n.map((e) => B(e, "x") + B(e, "width"))), o = Math.max(...n.map((e) => B(e, "y") + B(e, "height"))), l = xt("rect", {
				id: `${e.id}_rect`,
				x: String(r),
				y: String(a),
				width: String(i - r),
				height: String(o - a)
			});
			this.boxStyle(l, s), t.insertBefore(l, t.firstChild), c.frame = l;
		}
		if (r) {
			let e = this.createText(r, 35);
			e.setAttribute("fill", this.style.label ?? "#808080"), e.setAttribute("x", String(B(r, "x") + B(r, "width") / 2)), e.setAttribute("y", String(B(r, "y") + B(r, "height") / 2 + 3)), e.setAttribute("text-anchor", "middle"), e.textContent = P(this.language, `label.${r.getAttribute("data-label") ?? ""}`), t.appendChild(e), c.frame ? r.remove() : this.boxStyle(r, s);
		}
		return i.forEach((n, i) => {
			let a = {
				value: n.getAttribute("data-value"),
				reversed: n.getAttribute("data-value-reversed"),
				rect: n,
				height: B(n, "height")
			};
			e.framed && (c.frame ? (n.setAttribute("fill", "none"), n.setAttribute("stroke", "none"), (r || e.info || i > 0) && (a.divider = xt("line", {
				x1: String(B(n, "x")),
				x2: String(B(n, "x") + B(n, "width")),
				stroke: this.style.stroke ?? "#000000",
				"stroke-width": "1.5",
				"stroke-opacity": "0.6"
			}), t.appendChild(a.divider))) : this.boxStyle(n, s)), a.value && (a.text = this.createText(n, e.fontSize ?? 56), a.text.id = `${n.id}_text`, t.appendChild(a.text), c.words !== void 0 && (a.word = this.createText(n, 35), a.word.id = `${n.id}_word`, a.word.setAttribute("fill", this.style.label ?? "#808080"), a.word.setAttribute("x", String(c.words)), t.appendChild(a.word))), c.rows.push(a);
		}), c.bottomLeaders = this.bottomLeaders(c), c;
	}
	bottomLeaders(e) {
		let t = [...e.element.querySelectorAll("path[data-edge=\"bottom\"]")], n = e.leaders.filter((e) => e.getAttribute("data-edge") === "bottom"), r = ht(e.element, this.svg);
		return [...t, ...n].map((e) => {
			let [n = 0, i = 0, a = 0, o = 0] = Ot(e.getAttribute("d") ?? ""), s = t.includes(e) ? [
				1,
				0,
				0,
				1,
				0,
				0
			] : I(ft(ht(e, this.svg)), r);
			return {
				path: e,
				start: pt(ft(s), n, i),
				end: `${a} ${o}`,
				toPath: s
			};
		});
	}
	createText(e, t) {
		let n = xt("text", {
			"dominant-baseline": "middle",
			"stroke-width": "1",
			"font-size": String(t)
		}), r = e.getAttribute("transform");
		return r && n.setAttribute("transform", r), n;
	}
	update(e, t) {
		let n = (e) => t.entities[e], r = (t) => {
			let r = n(t);
			return r ? e.states[r] : void 0;
		}, i = this.reverse !== void 0 && Dt(this.reverse, r) === "on";
		for (let n of this.groups) this.updateGroup(n, e, t, r, i);
		this.updateRunMap(r), this.updateTempVars(r), this.updateValves(r);
		for (let t of this.svg.querySelectorAll("[data-more-info]")) {
			let r = n(t.getAttribute("data-more-info") ?? "");
			r && e.states[r] ? (V(t, "data-entity", r), V(t, "cursor", "pointer")) : (H(t, "data-entity"), H(t, "cursor"));
		}
	}
	updateGroup(e, t, n, r, i) {
		let a = [];
		for (let t of e.rows) {
			let e = i && t.reversed ? t.reversed : t.value, n = e === null ? void 0 : r(e), o = n?.state === "unknown" && yt[e ?? ""]?.hideUnknown === !0;
			e !== null && n && !o && a.push({
				row: t,
				value: e,
				entity: n
			});
		}
		if (e.spec.info) {
			let e = n.info, t = (t) => yt[t]?.press ? e.length : e.indexOf(t);
			a = a.filter((e) => t(e.value) >= 0).sort((e, n) => t(e.value) - t(n.value));
		}
		U(e.element, a.length > 0);
		for (let t of e.leaders) U(t, a.length > 0);
		for (let t of e.rows) {
			let e = a.some((e) => e.row === t);
			U(t.rect, e), U(t.text, e), U(t.word, e), U(t.divider, e);
		}
		if (a.length === 0) return;
		let o = e.top;
		if (a.forEach(({ row: n, value: r, entity: i }, a) => {
			let s = e.slots[a] ?? B(n.rect, "y");
			if (V(n.rect, "y", String(s)), n.divider && (V(n.divider, "y1", String(s)), V(n.divider, "y2", String(s)), U(n.divider, a > 0 || e.hasLabel)), n.text && this.updateText(e, n, n.text, r, s, t, i), n.word) {
				let t = P(this.language, `row.${r}`);
				n.word.textContent !== t && (n.word.textContent = t), V(n.word, "y", String(s + n.height / 2 + (e.spec.offset ?? 6)));
			}
			o = s + n.height;
		}), this.fitWords(e, a), e.frame) {
			V(e.frame, "height", String(o - e.top));
			for (let t of e.bottomLeaders) {
				let [e, n] = pt(t.toPath, t.start[0], o);
				V(t.path, "d", `M${e.toFixed(2)} ${n.toFixed(2)} L${t.end}`);
			}
		}
	}
	fitWords(e, t) {
		if (e.words === void 0 || e.wordGap === void 0) return;
		let n = JSON.stringify(t.map(({ row: e }) => [e.word?.textContent, e.text?.textContent]));
		if (e.fitted === n) return;
		let r = (e) => {
			let t = e;
			return typeof t?.getComputedTextLength == "function" ? t.getComputedTextLength() : 0;
		}, i = 0, a = 0, o = 0;
		for (let { row: e } of t) {
			i = Math.max(i, r(e.word));
			let t = e.text?.children ?? [];
			t.length === 2 ? (a = Math.max(a, r(t[0])), o = Math.max(o, r(t[1]))) : o = Math.max(o, r(e.text));
		}
		if (i === 0) return;
		e.fitted = n;
		let s = e.words - e.left, c = Math.ceil(s + i + e.wordGap + a + o + s), l = e.left + (e.anchorRight ? e.width - c : 0), u = String(l + s + i + e.wordGap + a);
		e.frame && (V(e.frame, "x", String(l)), V(e.frame, "width", String(c)));
		for (let t of e.rows) {
			if (V(t.rect, "x", String(l)), V(t.rect, "width", String(c)), t.divider && (V(t.divider, "x1", String(l)), V(t.divider, "x2", String(l + c))), t.word && V(t.word, "x", String(l + s)), !t.text) continue;
			let e = [...t.text.children];
			if (e.length === 2) for (let t of e) V(t, "x", u);
			else V(t.text, "x", u);
		}
	}
	updateText(e, t, n, r, i, a, o) {
		let s = yt[r] ?? { digits: 1 }, c = lt(a, o, s), l = c.state;
		s.press && o.state !== "unavailable" && (c.text = P(this.language, `action.${r}`), l = "action"), r === At && l === "normal" && o.state !== "no_error" && (l = "error");
		let u = e.spec.info && !s.press ? `${P(this.language, `info.${r}`)} ${c.text}` : s.press && l !== "action" ? `${P(this.language, `action.${r}`)}: ${c.text}` : c.text, d = l === "normal" ? e.separator : void 0;
		this.setText(n, u, d);
		let ee = e.words !== void 0 && e.separator !== void 0 && (d === void 0 || ut(u) < 0), f = t.rect, te = e.spec.alignLeft || f.getAttribute("data-align") === "left";
		V(n, "x", String(ee ? e.separator : te ? B(f, "x") : B(f, "x") + B(f, "width") / 2)), V(n, "text-anchor", te || ee ? "start" : "middle"), V(n, "y", String(i + t.height / 2 + (e.spec.offset ?? 6))), s.press ? (H(n, "data-entity"), l === "action" ? (V(n, "data-press", o.entity_id), V(n, "data-action", r)) : H(n, "data-press")) : V(n, "data-entity", o.entity_id), V(n, "cursor", "pointer"), V(n, "data-state", l);
		let p = l === "normal" || l === "action";
		l === "normal" || !this.style.ownStates ? V(n, "fill", p ? this.style.text ?? "currentColor" : l === "error" ? "red" : "orange") : H(n, "fill");
	}
	setText(e, t, n) {
		let r = n === void 0 ? -1 : ut(t), i = JSON.stringify([
			t,
			r,
			n
		]);
		if (wt.get(e) === i) return;
		if (wt.set(e, i), e.textContent = "", r < 0) {
			e.textContent = t;
			return;
		}
		let a = (t, n) => {
			let r = xt("tspan", n);
			r.textContent = t, e.appendChild(r);
		};
		a(t.slice(0, r), {
			x: String(n),
			"text-anchor": "end"
		}), a(t.slice(r), {
			x: String(n),
			"text-anchor": "start"
		});
	}
	updateRunMap(e) {
		for (let [t, n] of Object.entries(this.runMap)) {
			let r = this.find(t);
			r && V(r, "data-state", Dt(n, e));
		}
	}
	updateTempVars(e) {
		for (let [t, n] of Object.entries(this.tempVars)) {
			let r = (Array.isArray(n.id) ? n.id : [n.id]).map((t) => ct(e(t))).find((e) => e !== void 0);
			if (r !== void 0 && n.max !== n.min) {
				let e = Math.min(1, Math.max(0, (r - n.min) / (n.max - n.min)));
				St(this.svg, t, e.toFixed(3));
			} else Ct(this.svg, t);
		}
	}
	updateValves(e) {
		let t = (t) => Math.min(1, Math.max(0, (ct(e(t)) ?? 0) / 100));
		for (let [e, n, r, i] of [[
			"dhw-flap",
			"dhw-open-arrows",
			"dhw-closed-arrows",
			"dhw_mixer_position"
		], [
			"bpv-flap",
			"bpv-open-arrows",
			"bpv-closed-arrows",
			"bypass_valve"
		]]) {
			let a = t(i), o = this.find(e);
			if (o) {
				let [e = "0", t = "0"] = (o.getAttribute("data-pivot") ?? "0 0").split(" "), n = B(o, "data-a0");
				V(o, "transform", `rotate(${n + (B(o, "data-a1") - n) * a} ${e} ${t})`);
			}
			let s = this.find(n), c = this.find(r);
			s && St(s, "opacity", String(a)), c && St(c, "opacity", String(1 - a));
		}
	}
}, At = "error_code", W = "daikin_heat_pump_control", jt = /* @__PURE__ */ new Map();
function Mt(e, t = import.meta.url) {
	let n = new URL(e, t);
	return n.search = new URL(t).search, n.href;
}
function Nt(e) {
	let t = jt.get(e);
	return t || (t = fetch(Mt(e)).then((t) => {
		if (!t.ok) throw Error(`${e}: ${t.status}`);
		return t.text();
	}), t.catch(() => jt.delete(e)), jt.set(e, t)), t;
}
var Pt = 500, G = class e extends D {
	constructor(...e) {
		super(...e), this.appearance = {}, this.claimError = !1;
	}
	connectedCallback() {
		super.connectedCallback(), this.hass && this.subscribe();
	}
	disconnectedCallback() {
		super.disconnectedCallback(), clearTimeout(this.refreshTimer), this.unsubscribe?.then((e) => e?.()), this.unsubscribe = void 0, this.unsubscribeMaster?.then((e) => e?.()), this.unsubscribeMaster = void 0;
	}
	get language() {
		return N(this.hass?.locale?.language ?? this.hass?.language);
	}
	get file() {
		return Ve(this.appearance.layout, this.hass?.themes?.darkMode ?? !1);
	}
	subscribe() {
		!this.unsubscribe && this.hass && (this.fetchData(), this.unsubscribe = this.hass.connection.subscribeEvents(() => {
			clearTimeout(this.refreshTimer), this.refreshTimer = setTimeout(() => void this.fetchData(), Pt);
		}, "entity_registry_updated").catch(() => void 0), this.unsubscribeMaster = this.hass.connection.subscribeMessage((e) => {
			this.master = e;
		}, { type: `${W}/master/subscribe` }).catch(() => void 0));
	}
	get listening() {
		return this.master !== void 0 && this.master.master === !1 && this.master.clients > 1;
	}
	async claim() {
		if (this.hass) try {
			await this.hass.callWS({ type: `${W}/master/claim` }), this.claimError = !1;
		} catch {
			this.claimError = !0;
		}
	}
	async fetchData() {
		if (this.hass) try {
			this.data = await this.hass.callWS({ type: `${W}/entities` }), this.error = void 0;
		} catch (e) {
			let t = e?.code;
			this.error = t === "not_loaded" ? "state.not_loaded" : "state.load_error";
		}
	}
	willUpdate(e) {
		e.has("hass") && this.hass && this.isConnected && this.subscribe();
		let t = this.file;
		this.source?.file !== t && this.loading !== t && (this.loading = t, Nt(t).then((e) => {
			this.loading === t && (this.source = {
				file: t,
				text: e
			});
		}, () => {
			this.loading === t && (this.error = "state.load_error");
		}));
	}
	render() {
		if (this.error) return S`<div class="message">
        ${P(this.language, this.error)}
      </div>`;
		let e = (e) => P(this.language, e);
		return S`${this.listening && this.hass?.user?.is_admin ? S`<div class="master">
              ${this.claimError ? S`<span class="error">${e("master.claim_error")}</span>` : ""}
              <button type="button" @click=${this.claim}>
                ${e("master.claim")}
              </button>
            </div>` : ""}
      <div class="schema" @click=${this.onClick}></div>`;
	}
	updated() {
		let e = this.renderRoot.querySelector(".schema");
		if (!e || !this.source || !this.hass || !this.data) return;
		let t = JSON.stringify([
			this.source.file,
			this.appearance,
			this.language
		]);
		this.schema && this.schemaKey === t || (this.schema = new kt(this.source.text, this.appearance, this.language), this.schemaKey = t, e.replaceChildren(this.schema.svg)), this.schema.update(this.hass, this.data);
	}
	onClick(e) {
		let t = e.target?.closest?.("[data-press]");
		if (t) {
			this.onPressClick(t.getAttribute("data-press") ?? "", t.getAttribute("data-action") ?? "");
			return;
		}
		let n = (e.target?.closest?.("[data-entity]"))?.getAttribute("data-entity");
		n && this.dispatchEvent(new CustomEvent("hass-more-info", {
			detail: { entityId: n },
			bubbles: !0,
			composed: !0
		}));
	}
	static {
		this.DOUBLE_CLICK_MS = 400;
	}
	onPressClick(t, n) {
		let r = Date.now(), i = this.lastPress;
		!i || i.entityId !== t || r - i.at > e.DOUBLE_CLICK_MS ? this.lastPress = {
			entityId: t,
			at: r
		} : (this.lastPress = void 0, this.press(t, n));
	}
	async press(e, t) {
		if (!this.hass) return;
		let n = (e) => P(this.language, e), r;
		try {
			await this.hass.callWS({
				type: "call_service",
				domain: "button",
				service: "press",
				target: { entity_id: e }
			}), r = n(`action.${t}_started`);
		} catch (e) {
			let i = await this.errorText(e), a = n(`action.${t}_failed`);
			r = i ? `${a}: ${i}` : a;
		}
		this.dispatchEvent(new CustomEvent("hass-notification", {
			detail: { message: r },
			bubbles: !0,
			composed: !0
		}));
	}
	async errorText(e) {
		let t = e, n = t?.translation_domain, r = t?.translation_key;
		if (n && r && this.hass?.loadBackendTranslation) try {
			let e = await this.hass.loadBackendTranslation("exceptions", n), i = (typeof e == "function" ? e : this.hass.localize?.bind(this.hass))?.(`component.${n}.exceptions.${r}.message`, t.translation_placeholders ?? {});
			if (i) return i;
		} catch {}
		return t?.message;
	}
	static {
		this.styles = o`
    :host {
      display: block;
      position: relative;
    }
    .schema {
      /* a double tap presses a button instead of zooming */
      touch-action: manipulation;
    }
    .schema svg {
      display: block;
      width: 100%;
      height: auto;
    }
    /* Panel and card in a panel view: on wide screens the full width, at most
       the page height (then centred); on narrow screens (phones in portrait)
       the full height, so every value stays readable without zooming, and the
       sides can be scrolled. */
    :host([fit]) .schema {
      max-height: var(--daikin-view-height, none);
      overflow: auto;
      overscroll-behavior: contain;
    }
    :host([fit]) .schema svg {
      max-height: var(--daikin-view-height, none);
    }
    @media (max-width: 767px) {
      :host([fit]) .schema svg {
        width: auto;
        max-width: none;
        height: var(--daikin-view-height, auto);
        max-height: none;
      }
    }
    .message {
      padding: 16px;
      color: var(--secondary-text-color);
    }
    /* Over the top right corner of the drawing (empty there), so that showing
       it does not move the schema; only the button takes clicks. */
    .master {
      position: absolute;
      top: 4px;
      right: 8px;
      z-index: 1;
      display: flex;
      justify-content: flex-end;
      align-items: center;
      gap: 8px;
      pointer-events: none;
    }
    .master > * {
      pointer-events: auto;
    }
    .master .error {
      color: var(--error-color, #db4437);
      font-size: 0.875em;
      padding: 2px 8px;
      border-radius: 12px;
      background: var(--card-background-color, #fff);
    }
    .master button {
      font: inherit;
      font-size: 0.875em;
      padding: 4px 12px;
      border-radius: 16px;
      border: none;
      background: var(--warning-color, #ffa600);
      color: var(--text-primary-color, #fff);
      cursor: pointer;
    }
    .master button:hover {
      filter: brightness(1.1);
    }
  `;
	}
};
M([O({ attribute: !1 })], G.prototype, "hass", void 0), M([O({ attribute: !1 })], G.prototype, "appearance", void 0), M([k()], G.prototype, "data", void 0), M([k()], G.prototype, "error", void 0), M([k()], G.prototype, "source", void 0), M([k()], G.prototype, "master", void 0), M([k()], G.prototype, "claimError", void 0);
// src/can-send.ts
var Ft = 7, It = 250, Lt = 1;
function Rt(e) {
	let t = e.replace(/,/g, " ").split(/\s+/).filter(Boolean);
	if (t.length === 0) return { fault: "empty" };
	let n = "";
	for (let e of t) {
		let t = e.slice(0, 2).toLowerCase() === "0x" ? e.slice(2) : e;
		if (!/^[0-9a-fA-F]*$/.test(t)) return { fault: "character" };
		if (t.length === 0 || t.length % 2) return { fault: "incomplete_byte" };
		n += t;
	}
	let r = [];
	for (let e = 0; e < n.length; e += 2) r.push(parseInt(n.slice(e, e + 2), 16));
	if (((r[0] ?? 0) & 15) !== Lt) return { fault: "not_read" };
	if (r.length > Ft) return { fault: "too_long" };
	if (r.length < 3) return { fault: "too_short" };
	if (r[2] === It && r.length < 5) return { fault: "long_register_short" };
	for (; r.length < Ft;) r.push(0);
	return { frame: r };
}
function zt(e) {
	return e.map((e) => e.toString(16).toUpperCase().padStart(2, "0")).join(" ");
}
function Bt(e) {
	let t = e.split(/\s+/).map((e) => parseInt(e, 16)), n = t[2] === It ? 5 : 3, r = t[n], i = t[n + 1];
	if (r === void 0 || i === void 0) return;
	let a = r << 8 | i;
	return {
		unsigned: a,
		signed: a & 32768 ? a - 65536 : a
	};
}
var Vt = "daikin_heat_pump_control.can_send";
function Ht(e = localStorage) {
	let t = {};
	try {
		let n = JSON.parse(e.getItem("daikin_heat_pump_control.can_send") ?? "{}");
		n && typeof n == "object" && (t = n);
	} catch {}
	return {
		open: t.open === !0,
		text: typeof t.text == "string" ? t.text : ""
	};
}
function Ut(e) {
	try {
		localStorage.setItem(Vt, JSON.stringify(e));
	} catch {}
}
var K = class extends D {
	constructor(...e) {
		super(...e), this.open = Ht().open, this.text = Ht().text, this.sending = !1, this.results = [];
	}
	get language() {
		return N(this.hass?.locale?.language ?? this.hass?.language);
	}
	t(e) {
		return P(this.language, `debugger.can_send_${e}`);
	}
	save() {
		Ut({
			open: this.open,
			text: this.text
		});
	}
	get parsed() {
		return Rt(this.text);
	}
	async send() {
		let e = this.parsed;
		if (!this.hass || this.sending || !("frame" in e)) return;
		this.sending = !0;
		let t = zt(e.frame), n;
		try {
			let e = await this.hass.callWS({
				type: `${W}/debug/can/send`,
				data: t
			});
			n = {
				time: Date.now(),
				...e
			};
		} catch (e) {
			let r = e.code ?? "failed";
			n = {
				time: Date.now(),
				sent: `680#${t}`,
				error: this.t(`error_${[
					"not_master",
					"unavailable",
					"not_sent",
					"not_dev",
					"no_can",
					"not_loaded",
					"invalid"
				].includes(r) ? r : "failed"}`)
			};
		}
		this.results = [n, ...this.results].slice(0, 50), this.sending = !1;
	}
	valueName(e) {
		return e.name && this.hass?.localize?.(e.name) || e.key;
	}
	renderAnswer(e) {
		if (e.error) return S`<span class="warning">${e.error}</span>`;
		let t = e.answer;
		if (!t) return S`<span class="muted">${this.t("no_answer")}</span>`;
		let n = Bt(t.data);
		return S`${t.can_id}#${t.data}
    ${n ? S`<br /><span class="muted"
              >${this.t("word").replace("{unsigned}", String(n.unsigned)).replace("{signed}", String(n.signed))}</span
            >` : w}
    ${t.values.map((e) => S`<br /><span class="value"
            >${this.valueName(e)}: ${e.value}</span
          >`)}`;
	}
	renderResults() {
		return this.results.length === 0 ? S`<p class="empty">${this.t("empty")}</p>` : S`<table>
      <thead>
        <tr>
          <th>${this.t("col_time")}</th>
          <th>${this.t("col_sent")}</th>
          <th>${this.t("col_answer")}</th>
        </tr>
      </thead>
      <tbody>
        ${this.results.map((e) => S`<tr
              class="result"
              title=${this.t("reuse")}
              @click=${() => {
			this.text = e.sent.replace(/^[0-9A-F]{3}#/, ""), this.save();
		}}
            >
              <td>
                ${new Date(e.time).toLocaleTimeString(this.language)}
              </td>
              <td class="frame">${e.sent}</td>
              <td class="frame">${this.renderAnswer(e)}</td>
            </tr>`)}
      </tbody>
    </table>`;
	}
	render() {
		let e = this.parsed, t = "fault" in e && this.text.trim() ? e.fault : void 0;
		return S`
      <button
        type="button"
        class="section"
        @click=${() => {
			this.open = !this.open, this.save();
		}}
      >
        ${this.open ? "▾" : "▸"} ${this.t("title")}
      </button>
      ${this.open ? S`<fieldset>
              <legend>${this.t("title")}</legend>
              <p class="hint">${this.t("hint")}</p>
              <div class="row">
                <label>
                  ${this.t("label")}
                  <input
                    class="frame-input ${t ? "invalid" : ""}"
                    type="text"
                    spellcheck="false"
                    autocomplete="off"
                    placeholder="31 00 FA 01 99"
                    .value=${this.text}
                    @input=${(e) => {
			this.text = e.target.value, this.save();
		}}
                    @keydown=${(e) => {
			e.key === "Enter" && this.send();
		}}
                  />
                </label>
                <button
                  type="button"
                  class="send"
                  ?disabled=${!("frame" in e) || this.sending}
                  @click=${this.send}
                >
                  ${this.t("send")}
                </button>
              </div>
              ${t ? S`<p class="warning fault">
                      ${this.t(`fault_${t}`)}
                    </p>` : "frame" in e ? S`<p class="preview">
                        ${this.t("preview").replace("{frame}", `680#${zt(e.frame)}`)}
                      </p>` : w}
              ${this.renderResults()}
            </fieldset>` : w}
    `;
	}
	static {
		this.styles = o`
    :host {
      display: block;
      padding: 0 16px 8px;
    }
    button {
      font: inherit;
      padding: 6px 14px;
      border-radius: 18px;
      border: 1px solid var(--divider-color);
      background: none;
      color: var(--primary-color);
      cursor: pointer;
    }
    button:disabled {
      color: var(--disabled-text-color, #9e9e9e);
      border-color: var(--disabled-text-color, #9e9e9e);
      opacity: 0.6;
      cursor: default;
    }
    fieldset {
      margin: 8px 0 0;
      padding: 8px 12px 12px;
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      background: var(--card-background-color);
    }
    legend {
      padding: 0 4px;
      color: var(--secondary-text-color);
    }
    .row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 16px;
    }
    label {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    input {
      font: inherit;
      font-family: var(--code-font-family, monospace);
      width: 18em;
      padding: 4px 8px;
      border: 1px solid var(--divider-color);
      border-radius: 4px;
      background: var(--card-background-color);
      color: var(--primary-text-color);
    }
    input.invalid {
      border-color: var(--error-color);
      outline-color: var(--error-color);
    }
    p {
      margin: 8px 0 0;
    }
    .hint,
    .empty,
    .muted,
    .preview {
      color: var(--secondary-text-color);
      font-size: 13px;
    }
    .warning {
      color: var(--error-color);
    }
    p.warning {
      font-size: 13px;
    }
    table {
      width: 100%;
      margin-top: 8px;
      border-collapse: collapse;
      font-size: 13px;
    }
    th,
    td {
      padding: 4px 8px 4px 0;
      text-align: left;
      vertical-align: top;
      border-bottom: 1px solid var(--divider-color);
    }
    td.frame {
      font-family: var(--code-font-family, monospace);
    }
    tr.result {
      cursor: pointer;
    }
    tr.result:hover {
      background: var(--secondary-background-color);
    }
  `;
	}
};
M([O({ attribute: !1 })], K.prototype, "hass", void 0), M([k()], K.prototype, "open", void 0), M([k()], K.prototype, "text", void 0), M([k()], K.prototype, "sending", void 0), M([k()], K.prototype, "results", void 0);
// src/charts.ts
var Wt = ["state-history-charts"];
async function Gt(e) {
	let t = document.createElement("partial-panel-resolver"), n = Object.fromEntries(e.map((e) => [e, {
		component_name: e,
		url_path: e
	}])), r = t?._getRoutes?.(n)?.routes ?? {};
	await Promise.all(e.map((e) => r[e]?.load?.()));
}
function Kt() {
	return Wt.filter((e) => !customElements.get(e));
}
async function qt(e = 1e4, t = window) {
	if (Kt().length === 0) return [];
	try {
		await Gt(["history"]), Kt().length > 0 && (await t.loadCardHelpers?.())?.createCardElement({
			type: "history-graph",
			entities: []
		});
		let n = Kt();
		await Promise.race([Promise.all(n.map((e) => customElements.whenDefined(e))), new Promise((t) => setTimeout(t, e))]);
	} catch (e) {
		console.warn("Daikin debugger: loading the charts failed", e);
	}
	return Kt();
}
var Jt = 1e4, q = 6e4, Yt = [
	void 0,
	5 * q,
	15 * q,
	30 * q,
	60 * q,
	120 * q,
	300 * q,
	720 * q,
	1440 * q
];
function Xt(e) {
	return e < 60 * q ? `${e / q} min` : `${e / (60 * q)} h`;
}
function Zt(e) {
	let t = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(e);
	if (!t) return;
	let [n = 0, r = 1, i = 1, a = 0, o = 0, s = 0] = t.slice(1).map(Number);
	return new Date(Date.UTC(n, r - 1, i, a, o, s));
}
function Qt(e) {
	return `${e.kind === "binary" ? "binary_sensor" : "sensor"}.daikin_log_${`${e.bus}_${e.key}`.toLowerCase().replace(/\W/g, "_")}`;
}
function $t(e, t, n) {
	let r = {
		line: [],
		timeline: []
	};
	for (let i of e) {
		let e = t[i.id];
		if (!e) continue;
		let a = Qt(i), o = n.label(i);
		if (i.kind === "number") {
			let t = i.unit ?? "", n = r.line.find((e) => e.identifier === t);
			n || (n = {
				unit: t,
				identifier: t,
				data: []
			}, r.line.push(n)), n.data.push({
				domain: "sensor",
				entity_id: a,
				name: o,
				states: e.map(([e, t]) => ({
					state: t === null ? "unknown" : String(t),
					last_changed: e
				}))
			});
		} else r.timeline.push({
			entity_id: a,
			name: o,
			data: e.map(([e, t]) => ({
				state: t === null ? "unknown" : String(t),
				state_localize: t === null ? n.unknown : n.state(i, String(t)),
				last_changed: e
			}))
		});
	}
	return r;
}
function en(e) {
	let t = {};
	for (let n of e.line) for (let e of n.data) t[e.entity_id] = {
		entity_id: e.entity_id,
		state: e.states.at(-1)?.state ?? "unknown",
		attributes: {
			friendly_name: e.name,
			unit_of_measurement: n.unit,
			state_class: "measurement"
		}
	};
	for (let n of e.timeline) {
		let e = [...new Set(n.data.map((e) => e.state))].filter((e) => e !== "unknown"), r = n.entity_id.startsWith("binary_sensor.");
		t[n.entity_id] = {
			entity_id: n.entity_id,
			state: n.data.at(-1)?.state ?? "unknown",
			attributes: r ? { friendly_name: n.name } : {
				friendly_name: n.name,
				device_class: "enum",
				options: e
			}
		};
	}
	return t;
}
var tn = "daikin_heat_pump_control.charts";
function nn(e = localStorage) {
	let t = {};
	try {
		let n = JSON.parse(e.getItem("daikin_heat_pump_control.charts") ?? "{}");
		n && typeof n == "object" && (t = n);
	} catch {}
	return {
		open: t.open === !0,
		selected: Array.isArray(t.selected) ? t.selected.filter((e) => typeof e == "string") : []
	};
}
function rn(e) {
	try {
		localStorage.setItem(tn, JSON.stringify(e));
	} catch {}
}
var J = class extends D {
	constructor(...e) {
		super(...e), this.names = "name", this.open = nn().open, this.selected = nn().selected, this.filter = "", this.request = 0, this.stateSubscribers = /* @__PURE__ */ new Set();
	}
	get language() {
		return N(this.hass?.locale?.language ?? this.hass?.language);
	}
	t(e) {
		return P(this.language, `charts.${e}`);
	}
	connectedCallback() {
		super.connectedCallback(), this.open && this.start();
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.stop();
	}
	updated(e) {
		e.has("hass") && this.open && !this.unsubscribeKeys && this.start(), e.has("names") && e.get("names") !== void 0 && this.rebuild();
	}
	save() {
		rn({
			open: this.open,
			selected: this.selected
		});
	}
	start() {
		this.hass && !this.unsubscribeKeys && (this.missing === void 0 && qt().then((e) => {
			this.missing = e;
		}), this.unsubscribeKeys = this.hass.connection.subscribeMessage((e) => this.onKeys(e), { type: `${W}/debug/series/keys` }).catch((e) => {
			this.error = e?.code ?? "error", this.unsubscribeKeys = void 0;
		}), this.timer = setInterval(() => {
			this.end === void 0 && this.refresh();
		}, Jt));
	}
	stop() {
		this.unsubscribeKeys?.then((e) => e?.()), this.unsubscribeKeys = void 0, clearInterval(this.timer), this.timer = void 0;
	}
	onKeys(e) {
		this.keys = e, this.error = void 0, this.refresh();
	}
	toggle() {
		this.open = !this.open, this.save(), this.open ? this.start() : this.stop();
	}
	get chosen() {
		return (this.keys?.values ?? []).filter((e) => this.selected.includes(e.id));
	}
	texts() {
		let e = (e) => e && this.hass?.localize?.(e) || "", t = (e) => e.toUpperCase();
		return {
			label: (n) => `${this.names === "name" && e(n.name) || n.key} (${t(n.bus)})`,
			state: (t, n) => {
				if (t.kind === "binary") return e(`component.binary_sensor.entity_component._.state.${n}`) || n;
				let r = t.name.endsWith(".name") ? `${t.name.slice(0, -5)}.state.${n}` : "";
				return e(r) || n;
			},
			unknown: e("state.default.unknown") || this.t("unknown")
		};
	}
	async refresh() {
		if (!this.hass || !this.open) return;
		let e = this.chosen;
		if (e.length === 0) {
			this.history = void 0;
			return;
		}
		let t = ++this.request;
		try {
			let n = await this.hass.callWS({
				type: `${W}/debug/series/get`,
				ids: e.map((e) => e.id),
				...this.spanRequest(),
				points: Math.max(200, Math.min(2e3, Math.round(this.clientWidth)))
			});
			if (t !== this.request) return;
			this.lastAnswer = n, this.rebuild();
		} catch (e) {
			t === this.request && (this.error = e?.code ?? "error");
		}
	}
	rebuild() {
		if (!this.lastAnswer) return;
		this.history = $t(this.chosen, this.lastAnswer.series, this.texts());
		let e = this.chartStates;
		for (let t of this.stateSubscribers) t(e);
	}
	toggleValue(e, t) {
		this.selected = t ? [...this.selected.filter((t) => t !== e), e] : this.selected.filter((t) => t !== e), this.save(), this.refresh();
	}
	get chartStates() {
		return {
			...this.hass?.states ?? {},
			...this.history ? en(this.history) : {}
		};
	}
	onContextRequest(e) {
		let t = e;
		if (t.context !== "states" || !t.callback) return;
		e.stopPropagation();
		let n = t.callback;
		t.subscribe ? (this.stateSubscribers.add(n), n(this.chartStates, () => this.stateSubscribers.delete(n))) : n(this.chartStates);
	}
	spanRequest() {
		return this.span === void 0 ? {} : this.end === void 0 ? { span: this.span } : {
			start: this.end - this.span,
			end: this.end
		};
	}
	chooseSpan(e) {
		this.span = e, this.end = void 0, this.refresh();
	}
	page(e) {
		let t = this.lastAnswer;
		if (this.span === void 0 || !t) return;
		let n = t.end + e * this.span;
		this.end = n >= t.last ? void 0 : n, this.refresh();
	}
	backToLive() {
		this.hass?.callWS({ type: `${W}/debug/store/clear` }).catch(() => void 0), this.dispatchEvent(new CustomEvent("store-live", {
			bubbles: !0,
			composed: !0
		}));
	}
	time(e) {
		return new Date(e).toLocaleString(this.language, {
			day: "2-digit",
			month: "2-digit",
			hour: "2-digit",
			minute: "2-digit",
			second: "2-digit"
		});
	}
	renderValues() {
		let e = this.texts(), t = this.filter.trim().toLowerCase(), n = (this.keys?.values ?? []).filter((n) => !t || e.label(n).toLowerCase().includes(t) || n.id.toLowerCase().includes(t));
		return S`<div class="row">
        <input
          class="filter"
          type="search"
          .value=${this.filter}
          placeholder=${this.t("filter")}
          @input=${(e) => {
			this.filter = e.target.value;
		}}
        />
        <button
          type="button"
          class="none"
          ?disabled=${this.chosen.length === 0}
          @click=${() => {
			this.selected = [], this.save(), this.refresh();
		}}
        >
          ${this.t("none")}
        </button>
        <span class="muted">
          ${this.t("count").replace("{chosen}", String(this.chosen.length)).replace("{count}", String(this.keys?.values.length ?? 0))}
        </span>
      </div>
      <div class="values">
        ${n.map((t) => S`<label class="value" title=${t.id}>
              <input
                type="checkbox"
                .checked=${this.selected.includes(t.id)}
                @change=${(e) => this.toggleValue(t.id, e.target.checked)}
              />
              ${e.label(t)}
            </label>`)}
      </div>`;
	}
	renderCharts() {
		if (this.missing === void 0) return S`<p class="note">${this.t("loading")}</p>`;
		if (this.missing.length > 0) return S`<p class="note">
        ${this.t("unavailable")} (${this.missing.join(", ")})
      </p>`;
		let e = this.lastAnswer, t = this.end === void 0;
		return S`<div class="row spans">
        ${Yt.map((e) => S`<button
              type="button"
              class="span ${e === this.span ? "chosen" : ""}"
              @click=${() => this.chooseSpan(e)}
            >
              ${e === void 0 ? this.t("whole") : Xt(e)}
            </button>`)}
      </div>
      <div class="row">
        <button
          type="button"
          class="previous"
          ?disabled=${this.span === void 0 || !e || e.start <= e.first}
          @click=${() => this.page(-1)}
        >
          ◀
        </button>
        <span class="range">
          ${e ? `${this.time(e.start)} – ${this.time(e.end)}` : "–"}
        </span>
        <button
          type="button"
          class="next"
          ?disabled=${this.span === void 0 || t}
          @click=${() => this.page(1)}
        >
          ▶
        </button>
        ${t && this.keys?.source === "live" ? S`<span class="live">● ${this.t("live")}</span>` : w}
      </div>
      ${this.history && e ? S`<div
              class="charts"
              @context-request=${(e) => this.onContextRequest(e)}
            >
              <state-history-charts
                .hass=${this.hass}
                .historyData=${this.history}
                .startTime=${new Date(e.start)}
                .endTime=${new Date(e.end)}
                .clickForMoreInfo=${!1}
                sync-charts
                @hass-more-info=${(e) => {
			e.stopPropagation();
		}}
              ></state-history-charts>
            </div>` : S`<p class="note">${this.t("choose")}</p>`}`;
	}
	renderBody() {
		return this.error ? S`<p class="note">
        ${this.error === "no_store" ? this.t("no_store") : this.t("error")}
      </p>` : this.keys ? S`${this.renderSource()}
    ${this.keys.values.length === 0 ? S`<p class="note">${this.t("empty")}</p>` : S`${this.renderValues()} ${this.renderCharts()}`}` : S`<p class="note">${this.t("loading")}</p>`;
	}
	renderSource() {
		let e = this.keys?.source;
		if (e !== "recording" && e !== "import") return w;
		let t = this.keys?.name ?? "", n = Zt(t);
		return S`<div class="row source">
      <span>${e === "import" ? this.t("import").replace("{file}", t) : this.t("recording").replace("{start}", n ? this.time(n.getTime()) : t)}</span>
      <button type="button" class="live-again" @click=${this.backToLive}>
        ${this.t("back_to_live")}
      </button>
    </div>`;
	}
	render() {
		return S`<button type="button" class="section" @click=${this.toggle}>
        ${this.open ? "▾" : "▸"} ${this.t("title")}
      </button>
      ${this.open ? S`<fieldset>
              <legend>${this.t("title")}</legend>
              ${this.renderBody()}
            </fieldset>` : w}`;
	}
	static {
		this.styles = o`
    :host {
      display: block;
      padding: 0 16px 8px;
    }
    button {
      font: inherit;
      padding: 6px 14px;
      border-radius: 18px;
      border: 1px solid var(--divider-color);
      background: none;
      color: var(--primary-color);
      cursor: pointer;
    }
    button:disabled {
      color: var(--disabled-text-color, #9e9e9e);
      cursor: default;
      opacity: 0.6;
    }
    fieldset {
      margin: 8px 0 0;
      padding: 8px 12px 12px;
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      background: var(--card-background-color);
    }
    legend {
      padding: 0 4px;
      color: var(--secondary-text-color);
    }
    .row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 16px;
      margin-bottom: 8px;
    }
    .span.chosen {
      background: var(--primary-color);
      color: var(--text-primary-color, #fff);
    }
    .spans button,
    .previous,
    .next {
      padding: 4px 10px;
    }
    .range {
      font-variant-numeric: tabular-nums;
    }
    .live {
      color: var(--error-color, #db4437);
    }
    .source {
      padding: 6px 10px;
      border-radius: 6px;
      background: var(--secondary-background-color);
    }
    .filter {
      font: inherit;
      padding: 4px 8px;
      min-width: 200px;
    }
    .values {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
      gap: 2px 16px;
      max-height: 220px;
      overflow: auto;
      margin-bottom: 12px;
      padding: 4px;
      border: 1px solid var(--divider-color);
      border-radius: 4px;
    }
    .value {
      display: flex;
      align-items: center;
      gap: 6px;
      cursor: pointer;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .note,
    .muted {
      color: var(--secondary-text-color);
    }
    state-history-charts {
      display: block;
      margin-top: 8px;
    }
  `;
	}
};
M([O({ attribute: !1 })], J.prototype, "hass", void 0), M([O()], J.prototype, "names", void 0), M([k()], J.prototype, "open", void 0), M([k()], J.prototype, "selected", void 0), M([k()], J.prototype, "filter", void 0), M([k()], J.prototype, "missing", void 0), M([k()], J.prototype, "keys", void 0), M([k()], J.prototype, "error", void 0), M([k()], J.prototype, "span", void 0), M([k()], J.prototype, "end", void 0), M([k()], J.prototype, "history", void 0), M([k()], J.prototype, "lastAnswer", void 0);
var Y = (e, t = 2) => String(e).padStart(t, "0");
function an(e) {
	let t = new Date(e);
	return `${Y(t.getHours())}:${Y(t.getMinutes())}:${Y(t.getSeconds())}.${Y(t.getMilliseconds(), 3)}`;
}
function on(e, t) {
	let n = t.key ?? (t.register === void 0 ? "" : `0x${t.register}`);
	return P(e, `debugger.event_${t.kind}`).replace("{target}", n).replace("{count}", String(t.count ?? "")).replace(/[:\s]+$/, "");
}
function sn(e, t, n = () => "") {
	let r = [
		an(e.time),
		`[${e.esp}]`,
		e.bus.toUpperCase().padEnd(4),
		e.dir === "event" ? "--" : e.dir.toUpperCase()
	];
	e.can_id !== void 0 && r.push(e.can_id), e.data !== void 0 && r.push(e.data);
	let i = r.join(" ");
	for (let t of e.values ?? []) {
		let e = t.name && n(t.name) || t.key;
		i += ` | ${e}: ${t.value}${t.unconfirmed ? " (?)" : ""}`;
	}
	return e.event && (i += ` | ${on(t, e.event)}`), i;
}
function cn(e) {
	let t = e.event?.kind;
	return t !== void 0 && t !== "detection" && t !== "unknown" && !t.startsWith("survey_");
}
function ln(e, t) {
	let n = (e) => P(t, `debugger.${e}`);
	if (!e) return [];
	let r = (e) => e || n("device_unknown"), i = (e) => n(e === !0 ? "yes" : e === !1 ? "no" : "device_unknown"), a = `${r(e.uart_protocol)}` + (e.uart_detected_protocol ? ` (${n("device_detected")} ${e.uart_detected_protocol})` : e.indoor_unit_protocol ? ` (${n("device_from_indoor")} ${e.indoor_unit_protocol})` : ""), o = [`${n("device_indoor")}: ${r(e.indoor_unit_name ?? e.indoor_unit)} · ${n("device_outdoor")}: ${r(e.outdoor_unit)} · ${n("device_protocol")}: ${a} · ${n("device_master")}: ${i(e.master)}`, [
		`${n("device_integration")} ${r(e.integration)}`,
		...e.rocon_software ? [`${n("device_controller")} ${e.rocon_software}`] : [],
		...(e.bridges ?? []).map((e) => `${e.name} (${e.buses.join("+").toUpperCase()}): ${n("device_bridge")} ${r(e.bridge)}, ESPHome ${r(e.esphome)}`)
	].join(" · ")], s = e.survey;
	if (s) {
		let e = Object.values(s.registers), t = (t) => e.filter((e) => e.result === t).length;
		o.push(n("device_survey").replace("{at}", new Date(s.at).toLocaleString()).replace("{answer}", String(t("answer"))).replace("{nak}", String(t("nak"))).replace("{none}", String(t("none"))));
	} else o.push(n("device_no_survey"));
	return o;
}
var un = "daikin_heat_pump_control.debug_log";
function dn(e, t, n = /* @__PURE__ */ new Date()) {
	return `${JSON.stringify({
		format: un,
		version: 1,
		exported: n.toISOString(),
		device: t ?? null
	}).slice(0, -1)},"lines":[\n${e.map((e) => JSON.stringify(e)).join(",\n")}\n]}\n`;
}
var fn = (e) => {
	if (!e || typeof e != "object") return !1;
	let t = e;
	return (t.bus === "can" || t.bus === "uart") && (t.dir === "rx" || t.dir === "tx" || t.dir === "event") && typeof t.time == "number" && typeof t.esp == "number";
};
function pn(e) {
	let t = JSON.parse(e) ?? {};
	if (t.format !== "daikin_heat_pump_control.debug_log" || typeof t.version != "number" || t.version > 1) throw Error("not a log file of the debugger");
	if (!Array.isArray(t.lines) || !t.lines.every(fn)) throw Error("invalid lines");
	let n = t.device && typeof t.device == "object" ? t.device : void 0;
	return n ? {
		device: n,
		lines: t.lines
	} : { lines: t.lines };
}
var mn = "daikin_heat_pump_control.debugger", hn = {
	can: !1,
	uart: !1,
	autoScroll: !0,
	newestFirst: !0,
	names: "name"
};
function gn(e = localStorage) {
	let t = {};
	try {
		let n = JSON.parse(e.getItem("daikin_heat_pump_control.debugger") ?? "{}");
		n && typeof n == "object" && (t = n);
	} catch {}
	let n = (e) => typeof t[e] == "boolean" ? t[e] : hn[e];
	return {
		can: n("can"),
		uart: n("uart"),
		autoScroll: n("autoScroll"),
		newestFirst: n("newestFirst"),
		names: t.names === "name" || t.names === "key" ? t.names : hn.names
	};
}
function _n(e, t = localStorage) {
	try {
		t.setItem(mn, JSON.stringify(e));
	} catch {}
}
async function vn(e) {
	if (!e.name.endsWith(".gz")) return e.text();
	let t = e.stream().pipeThrough(new DecompressionStream("gzip"));
	return new Response(t).text();
}
async function yn(e) {
	let t = new Uint8Array(await e.slice(0, 2).arrayBuffer());
	if (t[0] === 31 && t[1] === 139) return e;
	let n = e.stream().pipeThrough(new CompressionStream("gzip"));
	return new Response(n).blob();
}
function bn(e) {
	return `line ${e.dir}${cn(e) ? " warning" : ""}`;
}
var X = class extends D {
	constructor(...e) {
		super(...e), this.narrow = !1, this.settings = gn(), this.buses = [], this.dev = !1, this.enabled = {
			can: this.settings.can,
			uart: this.settings.uart
		}, this.lines = [], this.missed = 0, this.filter = "", this.autoScroll = this.settings.autoScroll, this.newestFirst = this.settings.newestFirst, this.names = this.settings.names, this.importError = !1, this.notLoaded = !1, this.copied = !1, this.loaded = !1, this.loadInfo = async () => {
			if (this.hass) try {
				let e = await this.hass.callWS({ type: `${W}/debug/info` });
				this.buses = e.buses, this.device = e.device, this.dev = e.dev === !0, this.notLoaded = !1;
			} catch {
				this.notLoaded = !0;
			}
		}, this.entityName = (e) => this.names === "name" ? this.hass?.localize?.(e) ?? "" : "";
	}
	get language() {
		return N(this.hass?.locale?.language ?? this.hass?.language);
	}
	t(e) {
		return P(this.language, `debugger.${e}`);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.stop();
	}
	connectedCallback() {
		super.connectedCallback(), this.loaded && this.restart();
	}
	willUpdate(e) {
		e.has("hass") && this.hass && !this.loaded && (this.loaded = !0, this.load());
	}
	updated() {
		this.autoScroll && !this.paused && this.list && (this.list.scrollTop = this.newestFirst ? 0 : this.list.scrollHeight);
	}
	async load() {
		this.hass && (this.hass.loadBackendTranslation?.("entity", W), await this.loadInfo(), this.restart());
	}
	save() {
		this.settings = {
			can: this.enabled.can,
			uart: this.enabled.uart,
			autoScroll: this.autoScroll,
			newestFirst: this.newestFirst,
			names: this.names
		}, _n(this.settings);
	}
	get paused() {
		return this.snapshot !== void 0 || this.imported !== void 0;
	}
	get source() {
		return this.imported?.lines ?? this.snapshot ?? this.lines;
	}
	get chosen() {
		return ["can", "uart"].filter((e) => this.enabled[e] && this.buses.includes(e));
	}
	stop() {
		this.unsubscribe?.then((e) => e?.()), this.unsubscribe = void 0;
	}
	restart() {
		this.stop();
		let e = this.chosen;
		this.hass && e.length !== 0 && (this.unsubscribe = this.hass.connection.subscribeMessage((e) => this.add(e.lines), {
			type: `${W}/debug/subscribe`,
			buses: e
		}).catch(() => void 0));
	}
	add(e) {
		let t = [...this.lines, ...e];
		this.lines = t.length > 5e3 ? t.slice(-5e3) : t, this.paused && (this.missed += e.length);
	}
	storeLoaded() {
		this.liveBuses ??= this.enabled, this.enabled = {
			can: !1,
			uart: !1
		}, this.save(), this.restart();
	}
	storeLive() {
		this.imported = void 0, this.snapshot = void 0, this.enabled = this.liveBuses ?? {
			can: !0,
			uart: !0
		}, this.liveBuses = void 0, this.save(), this.restart();
	}
	toggleBus(e, t) {
		let n = t.target.checked;
		this.enabled = {
			...this.enabled,
			[e]: n
		}, this.save(), this.restart();
	}
	get shown() {
		let e = this.filter.trim().toLowerCase(), t = this.source.map((e) => ({
			line: e,
			text: sn(e, this.language, this.entityName)
		})).filter(({ line: t, text: n }) => !e || n.toLowerCase().includes(e) || (t.values ?? []).some((t) => t.key.includes(e)));
		return this.newestFirst ? t.reverse() : t;
	}
	get head() {
		return ln(this.imported ? this.imported.device : this.device, this.language);
	}
	get text() {
		return [...this.head, ...this.shown.map(({ text: e }) => e)].join("\n");
	}
	togglePause() {
		this.imported !== void 0 && this.liveBuses !== void 0 && (this.hass?.callWS({ type: `${W}/debug/store/clear` }).catch(() => void 0), this.storeLive()), this.snapshot = this.paused ? void 0 : this.lines, this.imported = void 0, this.missed = 0;
	}
	clear() {
		this.imported === void 0 && this.hass?.callWS({ type: `${W}/debug/store/clear` }).catch(() => void 0), this.lines = [], this.snapshot !== void 0 && (this.snapshot = []), this.imported !== void 0 && (this.imported = {
			...this.imported,
			lines: []
		}), this.missed = 0;
	}
	async copy() {
		try {
			await navigator.clipboard.writeText(this.text), this.copied = !0, setTimeout(() => {
				this.copied = !1;
			}, 2e3);
		} catch {
			this.copied = !1;
		}
	}
	export() {
		let e = this.imported ? this.imported.device : this.device, t = new Blob([dn(this.source, e)], { type: "application/json" }), n = URL.createObjectURL(t), r = document.createElement("a"), i = (/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-").slice(0, 19);
		r.href = n, r.download = `daikin-debug-${i}.json`, r.click(), URL.revokeObjectURL(n);
	}
	chooseImport() {
		this.importFile?.click();
	}
	async import(e) {
		let t = e.target, n = t.files?.[0];
		if (t.value = "", n) {
			try {
				let e = pn(await vn(n));
				this.imported = {
					file: n.name,
					device: e.device,
					lines: e.lines.slice(-5e3)
				}, this.snapshot = void 0, this.missed = 0, this.importError = !1;
			} catch {
				this.importError = !0;
				return;
			}
			await this.upload(n);
		}
	}
	async upload(e) {
		if (this.uploadError = void 0, this.hass?.fetchWithAuth) {
			try {
				let t = await this.hass.fetchWithAuth(`/api/${W}/debug/import?name=${encodeURIComponent(e.name)}`, {
					method: "POST",
					body: await yn(e)
				});
				if (!t.ok) {
					this.uploadError = await t.text() || String(t.status);
					return;
				}
			} catch {
				this.uploadError = "failed";
				return;
			}
			this.storeLoaded();
		}
	}
	checkbox(e) {
		let t = this.buses.includes(e);
		return S`<label class=${t ? "" : "absent"}>
      <input
        type="checkbox"
        .checked=${this.enabled[e] && t}
        ?disabled=${!t}
        @change=${(t) => this.toggleBus(e, t)}
      />
      ${this.t(`${e}_logs`)}
    </label>`;
	}
	render() {
		let e = this.shown, t = this.paused;
		return S`
      <div class="toolbar">
        <ha-menu-button
          .hass=${this.hass}
          .narrow=${this.narrow}
        ></ha-menu-button>
        <div class="title">Daikin Debugger</div>
      </div>
      <div class="controls">
        ${this.checkbox("can")} ${this.checkbox("uart")}
        <input
          class="filter"
          type="search"
          .value=${this.filter}
          placeholder=${this.t("filter")}
          @input=${(e) => {
			this.filter = e.target.value;
		}}
        />
        <button type="button" class="pause" @click=${this.togglePause}>
          ${t ? this.t("resume") : this.t("pause")}
        </button>
        <button type="button" class="clear" @click=${this.clear}>
          ${this.t("clear")}
        </button>
        <button type="button" class="copy" @click=${this.copy}>
          ${this.copied ? this.t("copied") : this.t("copy")}
        </button>
        <button type="button" class="export" @click=${this.export}>
          ${this.t("export")}
        </button>
        <button type="button" class="import" @click=${this.chooseImport}>
          ${this.t("import")}
        </button>
        <input
          class="import-file"
          type="file"
          accept=".json,.gz,application/json,application/gzip"
          hidden
          @change=${this.import}
        />
        <label>
          ${this.t("names")}
          <select
            class="names"
            .value=${this.names}
            @change=${(e) => {
			this.names = e.target.value, this.save();
		}}
          >
            <option value="name" ?selected=${this.names === "name"}>
              ${this.t("names_name")}
            </option>
            <option value="key" ?selected=${this.names === "key"}>
              ${this.t("names_key")}
            </option>
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            class="autoscroll"
            .checked=${this.autoScroll}
            @change=${(e) => {
			this.autoScroll = e.target.checked, this.save();
		}}
          />
          ${this.t("autoscroll")}
        </label>
        <label>
          <input
            type="checkbox"
            class="newest-first"
            .checked=${this.newestFirst}
            @change=${(e) => {
			this.newestFirst = e.target.checked, this.save();
		}}
          />
          ${this.t("newest_first")}
        </label>
      </div>
      <daikin-debugger-recordings
        .hass=${this.hass}
        @recording-finished=${this.loadInfo}
        @store-loaded=${this.storeLoaded}
      ></daikin-debugger-recordings>
      <daikin-debugger-charts
        .hass=${this.hass}
        .names=${this.names}
        @store-live=${this.storeLive}
      ></daikin-debugger-charts>
      ${this.dev && this.buses.includes("can") ? S`<daikin-debugger-can-send
              .hass=${this.hass}
            ></daikin-debugger-can-send>` : ""}
      ${this.notLoaded ? S`<p class="note">${this.t("not_loaded")}</p>` : ""}
      ${this.importError ? S`<p class="note">${this.t("import_error")}</p>` : ""}
      ${this.uploadError ? S`<p class="note">
              ${this.t("upload_error").replace("{reason}", this.uploadError)}
            </p>` : ""}
      <div class="status">
        ${this.t("lines").replace("{count}", String(e.length))}
        ${this.imported ? S` ·
              ${this.t("imported").replace("{file}", this.imported.file).replace("{count}", String(this.missed))}` : t ? S` ·
                ${this.t("paused").replace("{count}", String(this.missed))}` : w}
      </div>
      <div class="list">
        ${e.length === 0 ? S`<div class="empty">${this.t("empty")}</div>` : e.map(({ line: e, text: t }) => S`<div class=${bn(e)}>${t}</div>`)}
      </div>
    `;
	}
	static {
		this.styles = o`
    /* The page scrolls when the open sections (charts) are high; the list
       keeps at least half the screen and scrolls inside. */
    :host {
      display: flex;
      flex-direction: column;
      height: 100vh;
      overflow-y: auto;
      background: var(--primary-background-color);
      color: var(--primary-text-color);
    }
    .toolbar {
      position: sticky;
      top: 0;
      z-index: 2;
      display: flex;
      align-items: center;
      height: var(--header-height, 56px);
      flex: none;
      padding: 0 12px;
      box-sizing: border-box;
      background: var(--app-header-background-color, var(--primary-color));
      color: var(--app-header-text-color, var(--text-primary-color));
      border-bottom: var(--app-header-border-bottom, none);
    }
    .title {
      flex: 1;
      margin-left: 12px;
      font-size: 20px;
    }
    .controls {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 16px;
      padding: 12px 16px 4px;
    }
    label {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      cursor: pointer;
    }
    label.absent {
      color: var(--disabled-text-color);
      cursor: default;
    }
    .filter {
      flex: 1;
      min-width: 160px;
      font: inherit;
      padding: 6px 10px;
      border-radius: 6px;
      border: 1px solid var(--divider-color);
      background: var(--card-background-color);
      color: var(--primary-text-color);
    }
    button {
      font: inherit;
      padding: 6px 14px;
      border-radius: 18px;
      border: 1px solid var(--divider-color);
      background: none;
      color: var(--primary-color);
      cursor: pointer;
    }
    .note {
      margin: 4px 16px;
      color: var(--error-color);
    }
    .status {
      padding: 0 16px 8px;
      color: var(--secondary-text-color);
      font-size: 13px;
    }
    .list {
      flex: 1 0 0;
      min-height: 50vh;
      overflow: auto;
      margin: 0 16px 16px;
      padding: 8px;
      border-radius: 8px;
      background: var(--card-background-color);
      font-family: var(--code-font-family, monospace);
      font-size: 12px;
      line-height: 1.35;
    }
    .line {
      white-space: pre;
    }
    .line.tx {
      color: var(--secondary-text-color);
    }
    .line.warning {
      color: var(--error-color);
    }
    .empty {
      color: var(--secondary-text-color);
    }
  `;
	}
};
M([O({ attribute: !1 })], X.prototype, "hass", void 0), M([O({ type: Boolean })], X.prototype, "narrow", void 0), M([k()], X.prototype, "buses", void 0), M([k()], X.prototype, "dev", void 0), M([k()], X.prototype, "enabled", void 0), M([k()], X.prototype, "lines", void 0), M([k()], X.prototype, "snapshot", void 0), M([k()], X.prototype, "missed", void 0), M([k()], X.prototype, "filter", void 0), M([k()], X.prototype, "autoScroll", void 0), M([k()], X.prototype, "newestFirst", void 0), M([k()], X.prototype, "names", void 0), M([k()], X.prototype, "imported", void 0), M([k()], X.prototype, "device", void 0), M([k()], X.prototype, "importError", void 0), M([k()], X.prototype, "uploadError", void 0), M([k()], X.prototype, "notLoaded", void 0), M([k()], X.prototype, "copied", void 0), M([ze(".list")], X.prototype, "list", void 0), M([ze(".import-file")], X.prototype, "importFile", void 0);
// src/recordings.ts
var xn = [
	1,
	10,
	30,
	60,
	120,
	300,
	"complete"
];
function Sn(e) {
	return e < 60 ? `${e} min` : `${e / 60} h`;
}
function Cn(e) {
	let t = Math.floor(e / 60), n = e % 60;
	return t === 0 ? `${n} min` : n === 0 ? `${t} h` : `${t} h ${n} min`;
}
var wn = "daikin_heat_pump_control.recordings";
function Tn(e = localStorage) {
	let t = {};
	try {
		let n = JSON.parse(e.getItem("daikin_heat_pump_control.recordings") ?? "{}");
		n && typeof n == "object" && (t = n);
	} catch {}
	return {
		open: t.open === !0,
		minutes: xn.includes(t.minutes) ? t.minutes : "complete"
	};
}
function En(e) {
	try {
		localStorage.setItem(wn, JSON.stringify(e));
	} catch {}
}
var Dn = (e) => String(e).padStart(2, "0");
function On(e, t) {
	let n = new Date(e);
	return n.toLocaleDateString(t, {
		day: "2-digit",
		month: "2-digit",
		year: "numeric"
	}) + " " + n.toLocaleTimeString(t, {
		hour: "2-digit",
		minute: "2-digit",
		second: "2-digit"
	});
}
function kn(e) {
	let t = Math.max(0, Math.floor(e / 1e3));
	return `${Dn(Math.floor(t / 3600))}:${Dn(Math.floor(t / 60) % 60)}:${Dn(t % 60)}`;
}
function An(e) {
	return e === null ? "–" : e < 1048576 ? `${(e / 1024).toFixed(0)} kB` : `${(e / 1024 / 1024).toFixed(1)} MB`;
}
var Z = class extends D {
	constructor(...e) {
		super(...e), this.open = Tn().open, this.minutes = Tn().minutes, this.now = Date.now();
	}
	get language() {
		return N(this.hass?.locale?.language ?? this.hass?.language);
	}
	t(e) {
		return P(this.language, `debugger.recording_${e}`);
	}
	connectedCallback() {
		super.connectedCallback(), this.subscribe(), this.timer = setInterval(() => {
			this.recordings?.active && (this.now = Date.now());
		}, 1e3);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), clearInterval(this.timer), this.unsubscribe?.then((e) => e?.()), this.unsubscribe = void 0;
	}
	willUpdate(e) {
		e.has("hass") && this.subscribe();
	}
	subscribe() {
		!this.unsubscribe && this.hass && this.isConnected && (this.unsubscribe = this.hass.connection.subscribeMessage((e) => {
			let t = !!this.recordings?.active && !e.active;
			this.recordings = e, this.now = Date.now(), t && this.dispatchEvent(new CustomEvent("recording-finished"));
		}, { type: `${W}/debug/recordings/subscribe` }).catch(() => void 0));
	}
	saveSection() {
		En({
			open: this.open,
			minutes: this.minutes
		});
	}
	toggleOpen() {
		this.open = !this.open, this.saveSection();
	}
	async call(e) {
		if (this.hass) {
			this.error = void 0;
			try {
				await this.hass.callWS({ ...e });
			} catch (e) {
				let t = e.code ?? "failed";
				this.error = this.t(`error_${t}`);
			}
		}
	}
	async start() {
		await this.call({
			type: `${W}/debug/recording/start`,
			minutes: this.minutes
		});
	}
	async stop() {
		await this.call({ type: `${W}/debug/recording/stop` });
	}
	master(e) {
		return e === void 0 ? "–" : P(this.language, e ? "debugger.yes" : "debugger.no");
	}
	async download(e) {
		if (this.hass) {
			this.error = void 0;
			try {
				let t = await this.hass.callWS({
					type: "auth/sign_path",
					path: `/api/${W}/recordings/${e.id}`
				}), n = document.createElement("a");
				n.href = t.path, n.download = `daikin-recording-${e.id}.json.gz`, n.click();
			} catch {
				this.error = this.t("error_failed");
			}
		}
	}
	async load(e) {
		if (this.hass) {
			this.error = void 0;
			try {
				await this.hass.callWS({
					type: `${W}/debug/store/load`,
					recording_id: e.id
				});
			} catch {
				this.error = this.t("load_error");
				return;
			}
			this.dispatchEvent(new CustomEvent("store-loaded", {
				bubbles: !0,
				composed: !0
			}));
		}
	}
	async delete(e) {
		window.confirm(this.t("delete_confirm").replace("{start}", this.time(e.started))) && await this.call({
			type: `${W}/debug/recording/delete`,
			recording_id: e.id
		});
	}
	time(e) {
		return On(e, this.language);
	}
	get elapsed() {
		let e = this.recordings?.active;
		return e ? kn(this.now - Date.parse(e.started)) : "";
	}
	renderActive(e) {
		return S`<tr class="active">
      <td>${this.time(e.started)}</td>
      <td>${this.elapsed}</td>
      <td>${e.lines.toLocaleString(this.language)}</td>
      <td>–</td>
      <td class="state">
        ${this.t("running").replace("{end}", this.time(e.ends))}
        ${e.survey ? S`<br />${this.t("survey").replace("{progress}", String(e.survey.progress)).replace("{total}", String(e.survey.total))}` : w}
        ${e.extra?.registers.length ? S`<br />${this.t("extra").replace("{count}", String(e.extra.registers.length))}` : w}
      </td>
      <td class="contents">
        ${e.goals ? this.renderGoals(e.goals) : this.contents(e.contents)}
      </td>
      <td class="master">${this.master(e.master)}</td>
      <td class="actions">
        <button type="button" class="stop" @click=${this.stop}>
          ${this.t("stop")}
        </button>
      </td>
    </tr>`;
	}
	renderGoals(e) {
		let t = (e) => e === "done" ? "✔" : e === "not_needed" ? "–" : e === "running" ? "●" : "◻", n = (e, n) => S`<li class="goal ${e}">${t(e)} ${n}</li>`, r = e.heating === "done" ? this.t("goal_heating") : this.t("goal_heating_progress").replace("{minutes}", String(e.heating_minutes));
		return S`<ul class="goals">
      ${n(e.hot_water, this.t("goal_hot_water"))}
      ${n(e.heating, r)}
      ${n(e.defrost, e.defrost === "not_needed" ? this.t("goal_defrost_not_needed") : this.t("goal_defrost"))}
      ${e.complete ? S`<li class="goal done">${this.t("goal_complete")}</li>` : w}
    </ul>`;
	}
	contents(e) {
		if (!e) return "–";
		let t = (e, t, n) => this.t(e).replace("{count}", String(t)).replace("{duration}", Cn(n));
		return [
			t("contents_heating", 0, e.heating_minutes),
			t("contents_hot_water", e.hot_water, e.hot_water_minutes),
			t("contents_defrost", e.defrost, e.defrost_minutes)
		].join(" · ");
	}
	reason(e) {
		let t = e.reason ?? "done";
		return this.t(t === "done" && e.until_complete ? "reason_done_incomplete" : `reason_${t}`);
	}
	renderList() {
		let e = this.recordings, t = e?.recordings ?? [], n = e?.active;
		return S`<div class="list-title">
        ${this.t("list").replace("{count}", String(t.length + +!!n)).replace("{max}", String(e?.max ?? 20))}
      </div>
      ${t.length === 0 && !n ? S`<p class="empty">${this.t("empty")}</p>` : S`<table>
              <thead>
                <tr>
                  <th>${this.t("col_start")}</th>
                  <th>${this.t("col_duration")}</th>
                  <th>${this.t("col_lines")}</th>
                  <th>${this.t("col_size")}</th>
                  <th>${this.t("col_end")}</th>
                  <th>${this.t("col_contents")}</th>
                  <th title=${this.t("not_master")}>${this.t("col_master")}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                ${n ? this.renderActive(n) : w}
                ${t.map((e) => S`<tr>
                      <td>${this.time(e.started)}</td>
                      <td>
                        ${e.ended ? kn(Date.parse(e.ended) - Date.parse(e.started)) : "–"}
                      </td>
                      <td>${e.lines.toLocaleString(this.language)}</td>
                      <td>${An(e.size)}</td>
                      <td>${this.reason(e)}</td>
                      <td class="contents">${this.contents(e.contents)}</td>
                      <td class="master">${this.master(e.master)}</td>
                      <td class="actions">
                        <button
                          type="button"
                          class="load"
                          title=${this.t("load_title")}
                          @click=${() => this.load(e)}
                        >
                          ${this.t("load")}
                        </button>
                        <button
                          type="button"
                          class="download"
                          @click=${() => this.download(e)}
                        >
                          ${this.t("download")}
                        </button>
                        <button
                          type="button"
                          class="delete"
                          @click=${() => this.delete(e)}
                        >
                          ${this.t("delete")}
                        </button>
                      </td>
                    </tr>`)}
              </tbody>
            </table>`}`;
	}
	render() {
		let e = this.recordings?.active;
		return S`
      <button
        type="button"
        class="section ${e ? "running" : ""}"
        @click=${this.toggleOpen}
      >
        ${this.open ? "▾" : "▸"} ${this.t("title")}
        ${e ? S` · ● ${this.elapsed}` : w}
      </button>
      ${this.open ? S`<fieldset>
              <legend>${this.t("title")}</legend>
              <div class="row">
                <label>
                  ${this.t("duration")}
                  <select
                    class="minutes"
                    ?disabled=${!!e}
                    @change=${(e) => {
			let t = e.target.value;
			this.minutes = t === "complete" ? t : Number(t), this.saveSection();
		}}
                  >
                    ${xn.map((e) => S`<option
                          value=${e}
                          ?selected=${e === this.minutes}
                        >
                          ${e === "complete" ? this.t("until_complete") : Sn(e)}
                        </option>`)}
                  </select>
                </label>
                <button
                  type="button"
                  class="start"
                  ?disabled=${!!e}
                  @click=${this.start}
                >
                  ${this.t("start")}
                </button>
              </div>
              ${this.error ? S`<p class="warning error">${this.error}</p>` : w}
              ${this.renderList()}
            </fieldset>` : w}
    `;
	}
	static {
		this.styles = o`
    :host {
      display: block;
      padding: 0 16px 8px;
    }
    button {
      font: inherit;
      padding: 6px 14px;
      border-radius: 18px;
      border: 1px solid var(--divider-color);
      background: none;
      color: var(--primary-color);
      cursor: pointer;
    }
    button.section.running,
    tr.active td.state {
      color: var(--error-color);
    }
    button:disabled {
      color: var(--disabled-text-color, #9e9e9e);
      border-color: var(--disabled-text-color, #9e9e9e);
      opacity: 0.6;
      cursor: default;
    }
    button.stop {
      border-color: var(--error-color);
      color: var(--error-color);
    }
    fieldset {
      margin: 8px 0 0;
      padding: 8px 12px 12px;
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      background: var(--card-background-color);
    }
    legend {
      padding: 0 4px;
      color: var(--secondary-text-color);
    }
    .row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 16px;
    }
    label {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    p {
      margin: 8px 0 0;
    }
    .empty,
    .list-title {
      color: var(--secondary-text-color);
      font-size: 13px;
    }
    .list-title {
      margin-top: 12px;
    }
    .warning {
      color: var(--error-color);
    }
    table {
      width: 100%;
      margin-top: 4px;
      border-collapse: collapse;
      font-size: 13px;
    }
    th,
    td {
      padding: 4px 8px 4px 0;
      text-align: left;
      border-bottom: 1px solid var(--divider-color);
      white-space: nowrap;
    }
    ul.goals {
      margin: 0;
      padding: 0;
      list-style: none;
      display: flex;
      flex-wrap: wrap;
      gap: 4px 16px;
      font-size: 13px;
    }
    .goal.done {
      color: var(--success-color, #2e7d32);
    }
    .goal.running {
      color: var(--warning-color, #e08000);
    }
    .goal.not_needed,
    .goal.open {
      color: var(--secondary-text-color);
    }
    td.actions {
      display: flex;
      gap: 8px;
    }
  `;
	}
};
M([O({ attribute: !1 })], Z.prototype, "hass", void 0), M([k()], Z.prototype, "open", void 0), M([k()], Z.prototype, "minutes", void 0), M([k()], Z.prototype, "recordings", void 0), M([k()], Z.prototype, "now", void 0), M([k()], Z.prototype, "error", void 0);
// src/panel.ts
var jn = "M12,15.5A3.5,3.5 0 0,1 8.5,12A3.5,3.5 0 0,1 12,8.5A3.5,3.5 0 0,1 15.5,12A3.5,3.5 0 0,1 12,15.5M19.43,12.97C19.47,12.65 19.5,12.33 19.5,12C19.5,11.67 19.47,11.34 19.43,11L21.54,9.37C21.73,9.22 21.78,8.95 21.66,8.73L19.66,5.27C19.54,5.05 19.27,4.96 19.05,5.05L16.56,6.05C16.04,5.66 15.5,5.32 14.87,5.07L14.5,2.42C14.46,2.18 14.25,2 14,2H10C9.75,2 9.54,2.18 9.5,2.42L9.13,5.07C8.5,5.32 7.96,5.66 7.44,6.05L4.95,5.05C4.73,4.96 4.46,5.05 4.34,5.27L2.34,8.73C2.21,8.95 2.27,9.22 2.46,9.37L4.57,11C4.53,11.34 4.5,11.67 4.5,12C4.5,12.33 4.53,12.65 4.57,12.97L2.46,14.63C2.27,14.78 2.21,15.05 2.34,15.27L4.34,18.73C4.46,18.95 4.73,19.03 4.95,18.95L7.44,17.94C7.96,18.34 8.5,18.68 9.13,18.93L9.5,21.58C9.54,21.82 9.75,22 10,22H14C14.25,22 14.46,21.82 14.5,21.58L14.87,18.93C15.5,18.67 16.04,18.34 16.56,17.94L19.05,18.95C19.27,19.03 19.54,18.95 19.66,18.73L21.66,15.27C21.78,15.05 21.73,14.78 21.54,14.63L19.43,12.97Z", Q = class extends D {
	constructor(...e) {
		super(...e), this.narrow = !1, this.appearance = {}, this.saveError = !1, this.loaded = !1;
	}
	get language() {
		return N(this.hass?.locale?.language ?? this.hass?.language);
	}
	willUpdate(e) {
		e.has("hass") && this.hass && !this.loaded && (this.loaded = !0, this.loadAppearance());
	}
	async loadAppearance() {
		if (this.hass) try {
			let e = await this.hass.callWS({ type: `${W}/panel_config` });
			this.appearance = e.config;
		} catch {}
	}
	render() {
		let e = (e) => P(this.language, e);
		return S`
      <div class="toolbar">
        <ha-menu-button
          .hass=${this.hass}
          .narrow=${this.narrow}
        ></ha-menu-button>
        <div class="title">${e("panel.title")}</div>
        ${this.hass?.user?.is_admin ? S`<ha-icon-button
                .path=${jn}
                .label=${e("panel.settings")}
                @click=${this.openSettings}
              ></ha-icon-button>` : ""}
      </div>
      <div class="content">
        <daikin-heat-pump-view
          fit
          .hass=${this.hass}
          .appearance=${this.draft ?? this.appearance}
        ></daikin-heat-pump-view>
      </div>
      <dialog @close=${this.closed}>
        <h2>${e("panel.settings")}</h2>
        <p class="note">${e("panel.all_users")}</p>
        ${this.draft === void 0 ? "" : S`<daikin-heat-pump-card-editor
                .hass=${this.hass}
                .config=${this.draft}
                @config-changed=${this.draftChanged}
              ></daikin-heat-pump-card-editor>`}
        ${this.saveError ? S`<p class="error">${e("panel.save_error")}</p>` : ""}
        <div class="buttons">
          <button type="button" @click=${this.cancel}>
            ${e("panel.cancel")}
          </button>
          <button type="button" class="primary" @click=${this.save}>
            ${e("panel.save")}
          </button>
        </div>
      </dialog>
    `;
	}
	async openSettings() {
		this.draft = { ...this.appearance }, this.saveError = !1, await this.updateComplete, this.dialog?.showModal();
	}
	draftChanged(e) {
		this.draft = e.detail.config;
	}
	cancel() {
		this.dialog?.close();
	}
	closed() {
		this.draft = void 0;
	}
	async save() {
		if (this.hass) try {
			let e = await this.hass.callWS({
				type: `${W}/panel_config/set`,
				config: this.draft ?? {}
			});
			this.appearance = e.config, this.dialog?.close();
		} catch {
			this.saveError = !0;
		}
	}
	static {
		this.styles = o`
    :host {
      display: block;
      min-height: 100vh;
      background: var(--primary-background-color);
      color: var(--primary-text-color);
      --daikin-view-height: calc(100vh - var(--header-height, 56px) - 32px);
    }
    .toolbar {
      display: flex;
      align-items: center;
      height: var(--header-height, 56px);
      padding: 0 12px;
      box-sizing: border-box;
      background: var(--app-header-background-color, var(--primary-color));
      color: var(--app-header-text-color, var(--text-primary-color));
      border-bottom: var(--app-header-border-bottom, none);
    }
    .title {
      flex: 1;
      margin-left: 12px;
      font-size: 20px;
    }
    .content {
      padding: 16px;
    }
    dialog {
      width: min(560px, calc(100vw - 32px));
      max-height: calc(100vh - 64px);
      border: none;
      border-radius: var(--ha-dialog-border-radius, 24px);
      background: var(--card-background-color, var(--primary-background-color));
      color: var(--primary-text-color);
      padding: 24px;
    }
    dialog::backdrop {
      background: rgba(0, 0, 0, 0.4);
    }
    h2 {
      margin: 0 0 8px;
      font-size: 22px;
      font-weight: 400;
    }
    .note {
      margin: 0 0 16px;
      color: var(--secondary-text-color);
    }
    .error {
      color: var(--error-color);
    }
    .buttons {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 16px;
    }
    button {
      font: inherit;
      padding: 8px 16px;
      border-radius: 18px;
      border: 1px solid var(--divider-color);
      background: none;
      color: var(--primary-color);
      cursor: pointer;
    }
    button.primary {
      background: var(--primary-color);
      color: var(--text-primary-color);
      border-color: var(--primary-color);
    }
    /* Phones in portrait: the schematic takes the whole height below the
       toolbar (see the view). */
    @media (max-width: 767px) {
      :host {
        --daikin-view-height: calc(100vh - var(--header-height, 56px));
      }
      .content {
        padding: 0;
      }
    }
  `;
	}
};
M([O({ attribute: !1 })], Q.prototype, "hass", void 0), M([O({ type: Boolean })], Q.prototype, "narrow", void 0), M([k()], Q.prototype, "appearance", void 0), M([k()], Q.prototype, "draft", void 0), M([k()], Q.prototype, "saveError", void 0), M([ze("dialog")], Q.prototype, "dialog", void 0);
// src/main.ts
var $ = (e, t) => {
	customElements.get(e) || customElements.define(e, t);
};
$("daikin-heat-pump-view", G), $(Je, Xe), $(Ye, at), $("daikin-heat-pump-panel", Q), $("daikin-debugger-panel", X), $("daikin-debugger-recordings", Z), $("daikin-debugger-can-send", K), $("daikin-debugger-charts", J);
var Mn = window;
if (Mn.customCards ??= [], !Mn.customCards.some((e) => e.type === "daikin-heat-pump-card")) {
	let e = N(document.documentElement.lang || navigator.language);
	Mn.customCards.push({
		type: Je,
		name: P(e, "card.name"),
		description: P(e, "card.description"),
		preview: !0,
		documentationURL: "https://github.com/wrfz/daikin-heat-pump-control"
	});
}
