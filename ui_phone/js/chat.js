// WhatsApp (gaya iOS). Hanya tampilan: data dan aksi tetap dari app_chat_cef.inc.
Phone.chat = (function () {
  var $ = Phone.$, el = Phone.el;
  var open = false, tab = 3, page = 'root', cur = 0, q = '', filter = 'all';
  var contacts = null, incoming = [], chats = [], chatsIn = [], history = [], batch = [], queued = [], queuedIn = [], oldest = 0, more = false, drafts = {};
  var found = [], sel = null, reply = null, find_ = '', typing = {}, typed = 0, clip = '';
  var EMOJI = '😀 grin,😂 joy,🤣 rofl,😊 blush,😍 love,😘 kiss,😎 cool,🤔 think,😅 sweat,😭 sob,😡 angry,😴 sleep,😱 scream,🥳 party,👍 like,👎 dislike,🙏 pray,👏 clap,👋 wave,💪 strong,❤ heart,💔 broken,🔥 fire,🎉 tada,✅ check,❌ cross,🚗 car,🏠 home,💰 money,📍 pin'
    .split(',').map(function (e) { return e.split(' '); });
  var TABS = [['Updates', 'status'], ['Calls', 'phone'], ['Communities', 'group'], ['Chats', 'chats'], ['Settings', 'gear']];
  var ICON = {
    status: '<circle cx="12" cy="12" r="9" stroke-dasharray="11 3"/><circle cx="12" cy="12" r="4"/>',
    phone: '<path d="M6 3l3 1 1.500 4-2 2c1.300 2.700 3 4.400 5.700 5.700l2-2 4 1.500 1 3c-1 2-3 3-5 2.500C9 19 5 15 3.500 8 3 6 4 4 6 3z"/>',
    group: '<circle cx="12" cy="8" r="3.500"/><path d="M6 20c0-8 12-8 12 0zM5.500 6.500a2.500 2.500 0 1 0 0 5M2 18c0-3 1-4.500 3.500-4.500M18.500 6.500a2.500 2.500 0 1 1 0 5M22 18c0-3-1-4.500-3.500-4.500"/>',
    chats: '<path d="M2 9c0-7 13-7 13 0 0 5-5 6-8 5l-4 2 1-4C2.500 11 2 10 2 9zM17 9c7 1 6 8 3 9l1 4-4-2c-3 1-6 0-7-2"/>',
    gear: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7.500"/><path d="M12 1.500v3M12 19.500v3M1.500 12h3M19.500 12h3M4.500 4.500l2 2M17.500 17.500l2 2M4.500 19.500l2-2M17.500 6.500l2-2"/>',
    camera: '<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', dots: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>',
    back: '<path d="M15 4l-8 8 8 8"/>', send: '<path d="M4 12l17-8-6 17-3-7z"/>', search: '<circle cx="11" cy="11" r="7"/><path d="M16 16l5 5"/>',
    video: '<path d="M3 7h12v10H3zM15 11l6-4v10l-6-4"/>',
    pin: '<path d="M12 22s7-6 7-12a7 7 0 0 0-14 0c0 6 7 12 7 12z"/><circle cx="12" cy="10" r="2.500"/>'
  };
  function icon(parent, name, label, run, cls) {
    var b = el(run ? 'button' : 'span', 'wa-ico ' + (cls || ''), parent);
    b.innerHTML = '<svg viewBox="0 0 24 24">' + ICON[name] + '</svg>';
    if (label) el('small', '', b, label);
    if (run) b.onclick = run;
    return b;
  }
  function send(name) { if (Phone.live) cef.emit.apply(cef, arguments); }
  function encode(t) { EMOJI.forEach(function (e) { t = t.split(e[0]).join(':' + e[1] + ':'); }); return t.replace(/\uFE0F/g, ''); }
  function decode(t) { EMOJI.forEach(function (e) { t = t.split(':' + e[1] + ':').join(e[0]); }); return Phone.clean(t); }
  function contact(n) { return (contacts || []).filter(function (c) { return c.number === n; })[0]; }
  function chat(n) { return chats.filter(function (c) { return c.number === n; })[0]; }
  function nameOf(n) { var c = contact(n), p = Phone.waset.peer(n); return c ? c.name : p && p.name ? '~' + p.name : n; }
  function act(c, action, value) { send('wa:act', c.id, action, value || '', Phone.key()); }
  function call(n) { send('wa:call', n); }
  function pref(n, field, value) { send('wa:pref', n, field, value ? 1 : 0); }
  function markRead(n) { if (Phone.net.online()) send('wa:read', n); }
  function camera() { Phone.open(15); }
  function byName(a, b) { return a.name.localeCompare(b.name); }
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function parse(t) {
    var d = /(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)/.exec(t);
    return d ? new Date(d[1], d[2] - 1, d[3], d[4], d[5]) : null;
  }
  function dayName(d) {
    var diff = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5);
    return diff === 0 ? 'Today' : diff === 1 ? 'Yesterday' : d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear();
  }
  function hhmm(d) { return two(d.getHours()) + ':' + two(d.getMinutes()); }
  function stamp(t) { var d = parse(t); return !d ? t : dayName(d) === 'Today' ? hhmm(d) : dayName(d); }
  // status: 0 antrean, 1 sent, 2 delivered, 3 read
  function ticks(parent, status) { el('span', 'wa-tick' + (status === 3 ? ' read' : ''), parent, status === 0 ? '🕓 ' : status === 1 ? '✓ ' : '✓✓ '); }
  function presence(n) {
    if (Date.now() - (typing[n] || 0) < 4000) return 'typing…';
    var p = Phone.waset.peer(n);
    if (!Phone.net.online() || !p || (!p.online && !p.seen)) return 'tap here for info';
    if (p.online) return 'online';
    var d = new Date(p.seen * 1000);
    return 'last seen ' + dayName(d).toLowerCase() + ' at ' + hhmm(d);
  }

  function screen(anim) { $('chat').textContent = ''; return el('div', 'wa-page' + (anim ? ' ' + anim : ''), $('chat')); }
  function go(p, anim) {
    page = p;
    if (p === 'root') { sel = null; send('wa:list', 0); send('wag:list', 0); send('wa:peers', ''); }
    if (p.indexOf('set:') === 0) Phone.waset.load();
    draw(anim || 'push');
  }
  function back() { if (page.indexOf('set:') === 0) return go(Phone.waset.parent(page.slice(4)), 'pop'); if (page.charAt(0) === 'g') return Phone.group.back(page); go(page === 'info' ? 'thread' : 'root', 'pop'); }
  function nav(s, title, onBack) {
    var h = el('header', 'wa-nav', s);
    icon(h, 'back', '', onBack || back);
    el('b', '', el('div', 'wa-title', h), title);
    return h;
  }
  // tekan lama atau klik kanan = menu konteks
  function hold(node, run) {
    var timer, fired, click = node.onclick;
    node.onclick = function () { if (fired) fired = false; else if (click) click(); };
    function stop() { clearTimeout(timer); }
    node.oncontextmenu = function (e) { e.preventDefault(); stop(); if (!fired) run(); fired = true; };
    node.onpointerdown = function () { fired = false; timer = setTimeout(function () { fired = true; run(); }, 450); };
    node.onpointerup = node.onpointerleave = node.onpointercancel = stop;
  }
  function row(box, name, sub, run, cls) {
    var b = el('button', 'wa-row ' + (cls || ''), box);
    if (name !== null) Phone.avatar(b, name);
    var m = el('div', 'wa-main', b);
    el('b', '', m, name === null ? sub : name);
    if (name !== null) el('small', '', m, sub);
    b.onclick = run;
    return b;
  }
  function group(box, items) {
    var g = el('div', 'wa-group', box);
    items.forEach(function (i) { row(g, null, i[0], i[1], i[2]); });
  }
  function searchField(s, ph) { var i = el('input', 'wa-search', s); i.placeholder = ph || 'Search'; return i; }
  function dim() { var w = el('div', 'wa-dim', $('chat')); w.close = function () { if (w.parentNode) w.parentNode.removeChild(w); }; return w; }
  function menu(items) {
    var w = dim(), sheet = el('div', 'wa-actions', w), g = el('div', 'wa-group', sheet);
    w.onclick = w.close;
    items.forEach(function (i) { el('button', i[2] || '', g, i[0]).onclick = function () { w.close(); i[1](); }; });
    el('button', 'wa-cancel', sheet, 'Cancel');
  }
  function modal(title, full) {
    var w = dim(), m = el('div', 'wa-modal' + (full ? ' full' : ''), w), h = el('header', 'wa-nav', m);
    el('button', 'wa-text', h, 'Cancel').onclick = w.close;
    el('b', 'wa-title', h, title);
    return { wrap: w, body: m, head: h };
  }
  // kontak baru (c kosong) atau edit nama
  function form(c, preName, preNumber) {
    var m = modal(c ? 'Edit name' : 'New contact'), ok = el('button', 'wa-text', m.head, 'Save');
    function field(ph, value, max) { var i = el('input', 'wa-field', m.body); i.placeholder = ph; i.value = value || ''; i.maxLength = max; return i; }
    var name = field('Name', c ? c.name : preName, 29), number = c ? null : field('WhatsApp number', preNumber, 15);
    ok.onclick = function () {
      if (!/^[^{}%]{1,29}$/.test(name.value.trim())) return Phone.toast('Nama 1-29 karakter, tanpa { } %');
      if (number && !/^\d{5,15}$/.test(number.value)) return Phone.toast('Nomor harus 5-15 angka');
      if (c) act(c, 4, name.value.trim()); else send('wa:add', name.value.trim(), number.value);
      m.wrap.close();
    };
  }
  // daftar pilih penerima: chat baru, cari kontak / pemain, dan forward
  function picker(title, pick, extra, groups) {
    var m = modal(title, true), input = searchField(m.body, 'Search name or number'), box = el('div', 'wa-scroll', m.body), timer;
    function fill() {
      var t = input.value.trim().toLowerCase();
      box.textContent = '';
      if (extra && !t) group(box, [['New contact', function () { form(); }], ['New group', function () { m.wrap.close(); Phone.group.create(0); }]]);
      if (groups) Phone.group.chats().filter(function (g) { return g.name.toLowerCase().indexOf(t) >= 0; })
        .forEach(function (g) { row(box, g.name, 'Group', function () { m.wrap.close(); pick(g.number); }); });
      el('h4', '', box, 'Contacts');
      (contacts || []).slice().sort(byName).filter(function (c) { return (c.name + ' ' + c.number).toLowerCase().indexOf(t) >= 0; })
        .forEach(function (c) { row(box, c.name, c.number, function () { m.wrap.close(); pick(c.number); }); });
      var others = found.filter(function (p) { return !contact(p.number); });
      if (t.length >= 3 && others.length) el('h4', '', box, 'Not in your contacts');
      if (t.length >= 3) others.forEach(function (p) {
        row(box, p.name, p.number, function () {
          menu([['Message', function () { m.wrap.close(); pick(p.number); }], ['Add to contacts', function () { form(null, p.name, p.number); }]]);
        });
      });
      if (/^\d{5,15}$/.test(t) && !contact(t)) row(box, t, 'Message this number', function () { m.wrap.close(); pick(t); });
    }
    input.oninput = function () {
      found = [];
      clearTimeout(timer);
      if (input.value.trim().length >= 3 && Phone.net.online()) timer = setTimeout(function () { send('wa:find', input.value.trim()); }, 500);
      fill();
    };
    found = [];
    picker.fill = fill;
    fill();
  }
  function newChat() { picker('New chat', thread, true); }

  function block(n, on) {
    if (!Phone.net.check()) return;
    menu([[(on ? 'Block ' : 'Unblock ') + nameOf(n), function () { send('wa:block', n, on ? 1 : 0); }, on ? 'danger' : '']]);
  }
  function chatMenu(c) {
    var n = c.number;
    menu([[c.pinned ? 'Unpin' : 'Pin', function () { pref(n, 0, !c.pinned); }],
      [c.muted ? 'Unmute' : 'Mute', function () { pref(n, 2, !c.muted); }],
      [c.archived ? 'Unarchive' : 'Archive', function () { pref(n, 1, !c.archived); }],
      [c.unread || c.mark ? 'Mark as read' : 'Mark as unread', function () {
        if (c.unread || c.mark) { if (c.group) Phone.group.read(c.gid); else markRead(n); pref(n, 3, false); } else pref(n, 3, true);
      }],
      [c.group ? 'Group info' : 'Chat info', function () { if (c.group) Phone.group.info(c.gid); else { thread(n); go('info'); } }]]);
  }
  function chatRow(box, c) {
    var t = !c.group && Date.now() - (typing[c.number] || 0) < 4000;
    var b = row(box, c.group ? c.name : nameOf(c.number), '', function () { if (c.group) Phone.group.open(c.gid); else thread(c.number); }, c.unread || c.mark ? 'unread' : '');
    var sub = b.querySelector('small');
    if (c.group) Phone.group.avatar(b.querySelector('.avatar'), 0, c.gid, c.photo);
    else Phone.waset.paint(b.querySelector('.avatar'), c.number);
    if (c.mine && !t) ticks(sub, c.status);
    sub.appendChild(document.createTextNode(t ? 'typing…' : c.text));
    var side = el('span', 'wa-side', b);
    el('small', '', side, stamp(c.time));
    var flags = el('span', '', side, (c.muted ? '🔕' : '') + (c.pinned ? '📌' : ''));
    if (c.mention) el('em', 'wa-badge', flags, '@');
    if (c.unread || c.mark) el('em', 'wa-badge', flags, c.unread ? String(c.unread) : '');
    hold(b, function () { chatMenu(c); });
  }
  function chatRows(box, archived) {
    box.textContent = '';
    if (!contacts) return el('p', 'wa-empty', box, 'Loading…');
    var hidden = chats.concat(Phone.group.chats()).filter(function (c) { return c.archived; });
    if (!archived && hidden.length) row(box, null, 'Archived (' + hidden.length + ')', function () { go('archived'); });
    var list = chats.concat(Phone.group.chats()).filter(function (c) { return c.archived === archived && (filter === 'all' || archived || c.unread || c.mark); })
      .sort(function (a, b) { return b.pinned - a.pinned || b.id - a.id; });
    if (!list.length) el('p', 'wa-empty', box, 'No chats');
    list.forEach(function (c) { chatRow(box, c); });
  }
  function totalUnread() { return chats.concat(Phone.group.chats()).reduce(function (n, c) { return n + (c.muted || c.archived ? 0 : c.unread || (c.mark ? 1 : 0)); }, 0); }
  function drawRoot(s) {
    var h = el('header', 'wa-nav', s);
    icon(h, 'dots', '', function () {
      menu([['New group', function () { Phone.group.create(0); }], ['New community', function () { Phone.group.newCommunity(); }], ['Status privacy', Phone.status.privacy], ['Settings', function () { tab = 4; draw('fade'); }], ['Mark all as read', function () {
        chats.concat(Phone.group.chats()).forEach(function (c) { if (c.unread || c.mark) { if (c.group) Phone.group.read(c.gid); else markRead(c.number); pref(c.number, 3, false); } });
      }], ['Exit WhatsApp', function () { Phone.emit('phone:home'); }]]);
    }, 'round');
    el('span', 'wa-space', h);
    if (tab === 3) icon(h, 'camera', '', camera, 'round');
    if (tab === 0) icon(h, 'camera', '', Phone.status.photo, 'round');
    if (tab !== 4) icon(h, 'plus', '', tab === 3 ? newChat : tab === 1 ? function () { picker('New call', call); } : tab === 0 ? Phone.status.create : function () { Phone.group.newCommunity(); }, 'round green');
    var box = el('div', 'wa-scroll', s);
    el('h1', '', box, TABS[tab][0]);
    if (tab === 3) {
      searchField(box).onfocus = function () { go('search'); };
      Phone.group.invites(box);
      var chips = el('div', 'wa-chips', box);
      [['all', 'All'], ['unread', 'Unread']].forEach(function (f) {
        el('button', filter === f[0] ? 'on' : '', chips, f[1]).onclick = function () { filter = f[0]; draw(); };
      });
      chatRows(el('div', '', box), false);
    } else if (tab === 0) {
      Phone.status.tab(box);
    } else if (tab === 1) {
      Phone.calls.tab(box);
    } else if (tab === 2) {
      Phone.group.tab(box);
    } else {
      Phone.waset.root(box);
      group(box, [['Exit WhatsApp', function () { Phone.emit('phone:home'); }, 'danger']]);
    }
    var bar = el('nav', 'wa-tabs', s), total = totalUnread();
    TABS.forEach(function (t, i) {
      var b = icon(bar, t[1], t[0], function () { tab = i; draw('fade'); if (!i) Phone.status.load(); if (i === 4) Phone.waset.load(); }, i === tab ? 'on' : '');
      if (i === 0 && Phone.status.unseen()) el('em', 'wa-dot', b);
      if (i === 3 && total) el('em', 'wa-badge', b, String(total));
    });
  }
  function drawArchived(s) { nav(s, 'Archived'); chatRows(el('div', 'wa-scroll', s), true); }
  function drawSearch(s) {
    var h = el('header', 'wa-nav', s), i = searchField(h);
    el('button', 'wa-text', h, 'Cancel').onclick = function () { find_ = ''; go('root', 'pop'); };
    var box = el('div', 'wa-scroll', s);
    function fill() {
      var t = i.value.toLowerCase();
      find_ = i.value;
      box.textContent = '';
      el('h4', '', box, 'Contacts');
      (contacts || []).filter(function (c) { return (c.name + ' ' + c.number).toLowerCase().indexOf(t) >= 0; }).sort(byName)
        .forEach(function (c) { row(box, c.name, c.number, function () { thread(c.number); }); });
      // pratinjau pesan terakhir; pencarian isi percakapan ada di dalam chat
      el('h4', '', box, 'Chats');
      chats.concat(Phone.group.chats()).filter(function (c) { return ((c.group ? c.name : nameOf(c.number)) + ' ' + c.text).toLowerCase().indexOf(t) >= 0; }).forEach(function (c) { chatRow(box, c); });
    }
    i.value = find_;
    i.oninput = fill;
    fill();
    setTimeout(function () { i.focus(); }, 50);
  }

  function thread(n) {
    cur = n; history = []; batch = []; queued = []; queuedIn = []; oldest = 0; more = false; sel = null; reply = null;
    go('thread');
    send('wa:thread', n, 0);
    send('wa:peers', n);
    var c = chat(n);
    if (c && c.mark) pref(n, 3, false);
  }
  function state() { var c = contact(cur); return c ? 1 + c.blocked : 0; }
  function selected() { return history.filter(function (m) { return sel && sel[m.id]; }); }
  function copy(list) {
    clip = list.map(function (m) { return m.text; }).join('\n');
    var t = el('textarea', '', $('chat'), clip);
    t.select();
    try { document.execCommand('copy'); } catch (e) { /* tersimpan di clip internal */ }
    t.parentNode.removeChild(t);
    Phone.toast('Copied');
  }
  function forward(list) {
    if (!Phone.net.check()) return;
    picker('Forward to', function (n) {
      list.slice(0, 5).forEach(function (m, i) {
        setTimeout(function () {
          if (n.charAt(0) === 'g') send('wag:send', Number(n.slice(1)), encode(m.text).slice(0, 127), 0, 1, '', Phone.key());
          else send('wa:send', n, encode(m.text).slice(0, 127), 0, 1, Phone.key());
        }, i * 450);
      });
      Phone.toast('Diteruskan ke ' + (n.charAt(0) === 'g' ? 'grup' : nameOf(n)));
    }, false, true);
  }
  function remove(list) {
    function del(everyone) {
      if (everyone && !Phone.net.check()) return;
      var ids = list.map(function (m) { return m.id; });
      send('wa:del', cur, ids.join(','), everyone);
      if (!everyone) history = history.filter(function (m) { return ids.indexOf(m.id) < 0; });
      sel = null;
      draw();
    }
    var items = [['Delete for me', function () { del(0); }, 'danger']];
    if (list.every(function (m) { return m.mine && !m.revoked; })) items.push(['Delete for everyone', function () { del(1); }, 'danger']);
    menu(items);
  }
  function msgMenu(m) {
    menu([['Reply', function () { reply = m; drawReply(); }], ['Forward', function () { forward([m]); }],
      ['Copy', function () { copy([m]); }], ['Select', function () { sel = {}; sel[m.id] = true; draw(); }],
      ['Delete', function () { remove([m]); }, 'danger']]);
  }
  function drawReply() {
    var box = $('waReply');
    if (!box) return;
    box.textContent = '';
    box.hidden = !reply;
    if (!reply) return;
    var q = el('div', 'wa-quote', box);
    el('b', '', q, reply.mine ? 'You' : nameOf(cur));
    el('span', '', q, reply.text);
    el('button', '', box, '✕').onclick = function () { reply = null; drawReply(); };
  }
  function bubbles(keep) {
    var box = $('bubbles');
    if (!box) return;
    var fromBottom = box.scrollHeight - box.scrollTop, day = '', term = (bubbles.term || '').toLowerCase(), hits = 0;
    box.textContent = '';
    if (more) el('button', 'wa-chip', box, 'Load earlier messages').onclick = function () { send('wa:thread', cur, oldest); };
    history.forEach(function (m) {
      if (term && m.text.toLowerCase().indexOf(term) < 0) return;
      hits++;
      var d = parse(m.time);
      if (d && dayName(d) !== day) el('span', 'wa-chip', box, day = dayName(d));
      var b = el('div', 'wa-bubble' + (m.mine ? ' out' : '') + (sel && sel[m.id] ? ' picked' : ''), box);
      if (m.fwd) el('i', 'wa-fwd', b, '↪ Forwarded');
      if (m.reply) el('div', 'wa-quote', b, m.quote);
      el('span', m.revoked ? 'wa-gone' : '', b, m.text);
      var meta = el('small', '', b, (d ? hhmm(d) : '') + ' ');
      if (m.mine) ticks(meta, m.status);
      if (sel) b.onclick = function () { if (sel[m.id]) delete sel[m.id]; else sel[m.id] = true; draw(); };
      else hold(b, function () { msgMenu(m); });
    });
    if (!term) queued.forEach(function (m) {
      var b = el('div', 'wa-bubble out', box);
      el('span', '', b, m.text);
      el('small', '', b, m.failed ? '⚠ failed, /antrean' : '🕓');
    });
    if (!hits && (term || !queued.length)) el('span', 'wa-chip', box, term ? 'No results' : 'No messages');
    box.scrollTop = keep ? box.scrollHeight - fromBottom : box.scrollHeight;
  }
  function searchInChat(s) {
    var bar = el('div', 'wa-nav'), i = searchField(bar, 'Search in chat');
    s.insertBefore(bar, s.children[1]);
    el('button', 'wa-text', bar, 'Done').onclick = function () { bubbles.term = ''; s.removeChild(bar); bubbles(); };
    i.oninput = function () { bubbles.term = i.value; bubbles(); };
    i.focus();
  }
  function drawThread(s) {
    var c = contact(cur), h = nav(s, nameOf(cur), function () { go('root', 'pop'); }), t = h.children[1];
    bubbles.term = '';
    var face = t.insertBefore(Phone.avatar(t, nameOf(cur)), t.firstChild);
    Phone.waset.paint(face, cur);
    el('small', '', t, presence(cur)).id = 'waSub';
    t.onclick = function () { go('info'); };
    icon(h, 'search', '', function () { searchInChat(s); });
    icon(h, 'phone', '', function () { call(cur); });
    if (!c) {
      var warn = el('div', 'wa-unknown', s, 'Not in your contacts ');
      el('button', 'wa-text', warn, 'Add contact').onclick = function () { form(null, '', cur); };
      el('button', 'wa-text danger', warn, 'Block').onclick = function () { block(cur, true); };
    }
    el('div', 'wa-scroll wa-wall', s).id = 'bubbles';
    if (sel) {
      var tools = el('div', 'wa-composer wa-tools', s), list = selected();
      [['Cancel', function () { sel = null; draw(); }], ['Copy', function () { copy(list); sel = null; draw(); }],
        ['Forward', function () { forward(list); }], ['Delete', function () { remove(list.slice(0, 20)); }]].forEach(function (a, i) {
        var b = el('button', 'wa-text', tools, a[0] + (i === 3 ? ' (' + list.length + ')' : ''));
        b.disabled = i > 0 && !list.length;
        b.onclick = a[1];
      });
      return bubbles(true);
    }
    if (c && c.blocked) {
      el('button', 'wa-unknown wa-locked', s, 'You blocked this contact. Tap to unblock.').onclick = function () { block(cur, false); };
      return bubbles();
    }
    el('div', 'wa-replybar', s).id = 'waReply';
    var emoji = el('div', 'wa-emoji', s), f = el('div', 'wa-composer', s);
    emoji.hidden = true;
    icon(f, 'plus', '', function () {
      var items = [['Camera', camera]], k = contact(cur);
      if (k) items.push(['Location', function () { act(k, 1); }]);
      if (clip) items.push(['Paste', function () { input.value = (input.value + clip).slice(0, 127); sync(); }]);
      menu(items);
    });
    var input = el('input', '', f);
    input.maxLength = 127;
    input.value = drafts[cur] || '';
    el('button', 'wa-smile', f, '☺').onclick = function () { emoji.hidden = !emoji.hidden; };
    var cam = icon(f, 'camera', '', camera), btn = icon(f, 'send', '', push, 'wa-send');
    EMOJI.forEach(function (e) { el('button', '', emoji, e[0]).onclick = function () { input.value += e[0]; sync(); }; });
    function sync() { drafts[cur] = input.value; btn.hidden = !input.value.trim(); cam.hidden = !btn.hidden; }
    function push() {
      var text = input.value.trim(), k = contact(cur);
      if (!text) return;
      if (k && k.blocked) return Phone.toast('Buka blokir untuk mengirim pesan');
      var wire = encode(text);
      if (wire.length > 127) return Phone.toast('Pesan terlalu panjang');
      send('wa:send', cur, wire, reply ? reply.id : 0, 0, Phone.key());
      queued.push({ text: text });
      input.value = '';
      reply = null;
      drawReply();
      sync();
      bubbles();
    }
    input.oninput = function () {
      sync();
      if (Phone.net.online() && Date.now() - typed > 2500) { typed = Date.now(); send('wa:typing', cur); }
    };
    input.onkeydown = function (e) { if (e.key === 'Enter' && Phone.waset.enterSends()) push(); };
    sync();
    drawReply();
    bubbles();
  }
  function drawInfo(s) {
    var c = contact(cur), k = chat(cur), h = nav(s, c ? 'Contact info' : 'Chat info');
    if (c) el('button', 'wa-text', h, 'Edit').onclick = function () { form(c); };
    var box = el('div', 'wa-scroll', s), top = el('div', 'wa-profile', box);
    var peer = Phone.waset.peer(cur);
    Phone.waset.paint(Phone.avatar(top, nameOf(cur)), cur);
    el('h2', '', top, nameOf(cur));
    el('small', '', top, c ? cur : 'Not in your contacts');
    el('small', '', el('div', '', top), presence(cur) === 'tap here for info' ? '' : presence(cur));
    if (peer && peer.about) el('div', 'wa-group wa-about', box, peer.about);
    var quick = el('div', 'wa-quick', box);
    icon(quick, 'phone', 'Audio', function () { call(cur); });
    icon(quick, 'chats', 'Message', function () { thread(cur); });
    if (c) icon(quick, 'pin', 'Location', function () { act(c, 1); });
    if (k) group(box, [[k.pinned ? 'Unpin chat' : 'Pin chat', function () { pref(cur, 0, !k.pinned); }],
      [k.muted ? 'Unmute' : 'Mute', function () { pref(cur, 2, !k.muted); }],
      [k.archived ? 'Unarchive chat' : 'Archive chat', function () { pref(cur, 1, !k.archived); }]]);
    if (!c) group(box, [['Add to contacts', function () { form(null, '', cur); }, 'accent'], ['Block', function () { block(cur, true); }, 'danger']]);
    else group(box, [[c.blocked ? 'Unblock contact' : 'Block contact', function () { block(cur, !c.blocked); }, 'danger'],
      ['Delete contact', function () { menu([['Delete ' + c.name, function () { act(c, 3); go('root', 'pop'); }, 'danger']]); }, 'danger']]);
  }

  function draw(anim) {
    var s = screen(anim);
    if (page.indexOf('set:') === 0) return Phone.waset.draw(page.slice(4), s);
    if (page.charAt(0) === 'g') return Phone.group.draw(page, s);
    ({ thread: drawThread, info: drawInfo, search: drawSearch, archived: drawArchived, root: drawRoot })[page](s);
  }
  // jangan menimpa modal atau percakapan yang sedang diketik
  function redraw() {
    clearTimeout(redraw.timer);
    redraw.timer = setTimeout(function () {
      if (!open) return;
      var sub = $('waSub');
      if (page === 'gthread') return;
      if (page === 'thread') { if (sub) sub.textContent = presence(cur); }
      else if (!$('chat').querySelector('.wa-dim')) {
        var list = $('chat').querySelector('.wa-scroll'), y = list ? list.scrollTop : 0;
        draw();
        list = $('chat').querySelector('.wa-scroll');
        if (list) list.scrollTop = y;
      }
    }, 60);
  }
  function toggle(on) {
    if (on === open) return;
    open = on;
    $('chat').hidden = !on;
    $('chat').textContent = '';
    if (!on) return;
    contacts = null; incoming = []; chats = []; chatsIn = []; page = 'root'; find_ = ''; cur = 0; filter = 'all'; sel = null;
    if (!Phone.live) contacts = [];
    Phone.group.reset();
    Phone.calls.reset();
    Phone.waset.reset();
    draw();
    send('ct:list', 0);
    Phone.waset.load();
  }

  Phone.on('wa:tab', function (t) { tab = 3; if (Number(t)) page = 'search'; if (open) draw(); });
  Phone.on('ct:contact', function (id, name, number, blocked) {
    incoming.push({ id: Number(id), name: Phone.clean(name), number: String(number), blocked: !!Number(blocked) });
  });
  Phone.on('ct:listend', function () {
    var had = state();
    contacts = incoming;
    incoming = [];
    send('wa:list', 0);
    send('wag:list', 0);
    send('wa:peers', '');
    Phone.status.load();
    if (page === 'thread' && had !== state() && !$('chat').querySelector('.wa-dim')) draw();
    redraw();
  });
  Phone.on('wa:chat', function (number, mine, text, time, id, status, unread, pinned, archived, muted, mark) {
    chatsIn.push({ number: String(number), mine: !!Number(mine), text: decode(text), time: time, id: Number(id), status: Number(status),
      unread: Number(unread), pinned: !!Number(pinned), archived: !!Number(archived), muted: !!Number(muted), mark: !!Number(mark) });
  });
  Phone.on('wa:chatend', function () { chats = chatsIn; chatsIn = []; redraw(); });
  Phone.on('wa:found', function (name, number) {
    found.push({ name: Phone.clean(name), number: String(number) });
    if ($('chat').querySelector('.wa-modal.full')) picker.fill();
  });
  Phone.on('wa:queued', function (number, text, failed) {
    if (String(number) === cur) queuedIn.push({ text: decode(text), failed: !!Number(failed) });
    Phone.group.queued(String(number), text, failed);
  });
  Phone.on('wa:msg', function (number, id, mine, text, time, status, fwd, revoked, rep, quote) {
    if (String(number) !== cur) return;
    batch.push({ id: Number(id), mine: !!Number(mine), text: decode(text), time: time, status: Number(status),
      fwd: !!Number(fwd), revoked: !!Number(revoked), reply: Number(rep), quote: decode(quote) });
  });
  Phone.on('wa:end', function (number, older, first, hasMore) {
    if (String(number) !== cur) { batch = []; return; }
    if (Number(older)) {
      history = batch.concat(history);
      oldest = Number(first) || oldest;
      more = !!Number(hasMore);
    } else {
      var kept = batch.length ? history.filter(function (m) { return m.id < batch[0].id; }) : [];
      if (!kept.length) { oldest = Number(first) || 0; more = !!Number(hasMore); }
      history = kept.concat(batch);
      queued = queuedIn;
      queuedIn = [];
      if (page === 'thread' && history.some(function (m) { return !m.mine && m.status < 3; })) markRead(cur);
    }
    batch = [];
    bubbles(!!Number(older));
  });
  Phone.on('wa:typing', function (number) {
    typing[number] = Date.now();
    redraw();
    setTimeout(redraw, 4100);
  });
  // dipakai saat server memberi tahu perubahan dan saat jaringan kembali
  function refresh() {
    if (!open) return;
    send('ct:list', 0);
    Phone.group.changed();
    if (page === 'thread') { batch = []; queuedIn = []; send('wa:thread', cur, 0); }
    if (page.indexOf('set:') === 0 || tab === 4) Phone.waset.load();
  }
  Phone.on('wa:changed', refresh);
  Phone.on('phone:netfail', function (online) { if (open && Number(online)) Phone.toast('Koneksi tidak stabil'); });
  function offline() { typing = {}; redraw(); }
  // dipakai js/group.js agar grup memakai komponen dan navigasi yang sama
  var ui = { send: send, icon: icon, nav: nav, row: row, group: group, menu: menu, modal: modal, hold: hold, ticks: ticks,
    searchField: searchField, go: go, picker: picker, redraw: function () { draw(); }, forward: forward, copy: copy, parse: parse, dayName: dayName, hhmm: hhmm, camera: camera,
    page: function () { return open ? page : ''; } };

  // message: chat pribadi dari daftar anggota grup
  return { ui: ui, message: thread, toggle: toggle, refresh: refresh, nameOf: nameOf, offline: offline, redraw: redraw, encode: encode, decode: decode, emoji: EMOJI,
    contacts: function () { return contacts || []; } };
})();
