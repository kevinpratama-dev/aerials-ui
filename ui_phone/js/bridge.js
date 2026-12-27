// jembatan Pawn <-> JS; satu-satunya tempat memakai objek cef
var Phone = {
  $: function (id) { return document.getElementById(id); },
  all: function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); },
  live: !!(window.cef && cef.on && cef.emit),
  emit: function (name, value) { if (Phone.live) cef.emit(name, value || 0); },
  on: function (name, fn) { if (Phone.live) cef.on(name, fn); },
  // kunci idempotensi satu pengiriman
  key: function () { return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
};
// helper UI bersama. Teks dari server selalu masuk lewat textContent.
Phone.el = function (tag, cls, parent, text) {
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
};
Phone.clean = function (s) { return String(s).replace(/\{[0-9a-fA-F]{6}\}/g, ''); };
Phone.avatar = function (parent, name) {
  var h = 0, s = String(name).replace(/^@/, '');
  for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
  var a = Phone.el('i', 'avatar', parent, (s.charAt(0) || '#').toUpperCase());
  a.style.background = 'linear-gradient(hsl(' + h + ',55%,58%),hsl(' + h + ',55%,38%))';
  return a;
};
// modal konfirmasi / peringatan. buttons: [{label, kind: 'bold'|'danger', run}]
Phone.alert = function (title, text, buttons, render) {
  Phone.closeAlert();
  var wrap = Phone.el('div', 'alertWrap', Phone.$('screen')), box = Phone.el('div', 'alert', wrap);
  wrap.id = 'alert';
  Phone.el('b', '', box, title);
  var body = Phone.el('div', 'alertText', box);
  if (render) render(body, text); else body.textContent = text;
  var row = Phone.el('nav', buttons.length > 2 ? 'stacked' : '', box);
  buttons.forEach(function (b) {
    Phone.el('button', b.kind || '', row, b.label).onclick = function () { Phone.closeAlert(); if (b.run) b.run(); };
  });
};
Phone.closeAlert = function () { if (Phone.closeActions) Phone.closeActions(); var a = Phone.$('alert'); if (a) a.parentNode.removeChild(a); };
Phone.toast = function (text) {
  var t = Phone.$('toast');
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(Phone.toast.timer);
  Phone.toast.timer = setTimeout(function () { t.classList.remove('show'); }, 2600);
};
