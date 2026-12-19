// 旧版 Chromium（80 起）缺少的接口。必须最先导入。
const def = (o, k, f) => { if (!(k in o)) Object.defineProperty(o, k, { value: f, writable: true, configurable: true }); };
function rc(...n) { while (this.firstChild) this.removeChild(this.firstChild); this.append(...n); }
def(Element.prototype, 'replaceChildren', rc);
def(DocumentFragment.prototype, 'replaceChildren', rc);
function at(i) { i = Math.trunc(i) || 0; if (i < 0) i += this.length; return this[i]; }
def(Array.prototype, 'at', at); def(String.prototype, 'at', at);
def(Object.getPrototypeOf(Int8Array.prototype), 'at', at);
def(Object, 'hasOwn', (o, k) => Object.prototype.hasOwnProperty.call(o, k));
def(String.prototype, 'replaceAll', function (a, b) { return a instanceof RegExp ? this.replace(a, b) : this.split(a).join(typeof b === 'function' ? b(a) : b); });
if (!self.structuredClone) self.structuredClone = (v) => JSON.parse(JSON.stringify(v));
// three 用这两个接口清理显存记录（Chrome 84 起才有）。退化成普通引用，只影响长期占用的少量内存
if (!self.WeakRef) self.WeakRef = class { constructor(o) { this.o = o; } deref() { return this.o; } };
if (!self.FinalizationRegistry) self.FinalizationRegistry = class { register() {} unregister() {} };
