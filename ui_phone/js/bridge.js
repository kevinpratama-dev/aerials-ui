// jembatan Pawn <-> JS; satu-satunya tempat memakai objek cef
var Phone = {
  $: function (id) { return document.getElementById(id); },
  all: function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); },
  live: !!(window.cef && cef.on && cef.emit),
  emit: function (name, value) { if (Phone.live) cef.emit(name, value || 0); },
  on: function (name, fn) { if (Phone.live) cef.on(name, fn); }
};
