// Grup & Komunitas WhatsApp. Hanya tampilan: data, hak akses, dan aksi tetap dari app_group_cef.inc.
Phone.group = (function () {
  var $ = Phone.$, el = Phone.el, ui = Phone.chat.ui, decode = Phone.chat.decode, encode = Phone.chat.encode;
  // sama dengan enum GOP_ di server
  var OP = { create: 1, add: 2, invite: 3, remove: 4, promote: 5, demote: 6, edit: 7, photo: 8, leave: 9, del: 10, accept: 11,
    decline: 12, settings: 13, comCreate: 20, comEdit: 21, comPhoto: 22, link: 23, unlink: 24, join: 25, comDelete: 26, comLeave: 27 };
  var list = [], listIn = [], invites = [], invitesIn = [], info = {}, membersIn = {}, members = {}, com = null, comGroups = [];
  var cur = 0, curCom = 0, from = 'root', history = [], batch = [], queued = [], queuedIn = [], oldest = 0, more = false;
  var reply = null, drafts = {}, pending = null, waiting = {}, term = '', composerState = '';

  function send() { ui.send.apply(null, arguments); }
  function act(op, id, arg, a, b) {
    if (!Phone.net.check()) return false;
    send('wag:do', op, Number(id) || 0, Number(arg) || 0, a || '', b || '');
    return true;
  }
  function find(gid) { return list.filter(function (g) { return g.gid === gid; })[0]; }
  function announce(cid) { return list.filter(function (g) { return g.kind === 1 && g.community === cid; })[0]; }
  function mine(gid) { return (info[gid] && info[gid].role) || (find(gid) || {}).role || 0; }
  function color(name) {
    var h = 0;
    for (var i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360;
    return 'hsl(' + h + ',70%,68%)';
  }

  // thumbnail foto grup (type 0) / komunitas (type 1), dipasang di atas avatar huruf
  function avatar(node, type, id, photo) {
    if (!node || !photo) return node;
    var key = 'wag' + type + '_' + id + '_' + photo;
    function paint(url) {
      if (!url) return;
      node.textContent = '';
      node.style.background = 'center/cover url(' + url + ')';
    }
    if (waiting[key]) { waiting[key].push(paint); return node; }
    waiting[key] = [paint];
    Phone.gallery.load({ remote: { key: key, send: function (r, kind, offset) { send('wag:photo', r, type, id, offset); } } }, 0, function (url) {
      var all = waiting[key] || [];
      delete waiting[key];
      all.forEach(function (f) { f(url); });
    });
    return node;
  }
  function rowAvatar(box, name, sub, run, type, id, photo) {
    var b = ui.row(box, name, sub, run);
    avatar(b.querySelector('.avatar'), type, id, photo);
    return b;
  }
  function tag(row, text) { if (text) el('span', 'wa-tag', row, text); }

  // ---------------------------------------------------------------- daftar di tab Chats / Communities
  function invitesRows(box) {
    invites.forEach(function (i) {
      ui.row(box, i.name, i.by + ' invited you. Tap to respond', function () {
        ui.menu([['Join group', function () { act(OP.accept, i.gid); }], ['Decline', function () { act(OP.decline, i.gid); }, 'danger']]);
      }, 'unread');
    });
  }
  function communityTab(box) {
    ui.group(box, [['New community', newCommunity, 'accent']]);
    var all = list.filter(function (g) { return g.kind === 1; });
    if (!all.length) el('p', 'wa-empty', box, 'Stay connected with a community');
    all.forEach(function (a) {
      var card = el('div', 'wa-com', box);
      rowAvatar(card, a.comName, 'Community', function () { openCommunity(a.community); }, 1, a.community, a.comPhoto).classList.add('wa-comhead');
      ui.row(card, 'Announcements', a.text || 'No messages yet', function () { open(a.gid); });
      var subs = list.filter(function (g) { return g.kind === 0 && g.community === a.community; });
      subs.slice(0, 3).forEach(function (g) { rowAvatar(card, g.name, g.text || 'No messages yet', function () { open(g.gid); }, 0, g.gid, g.photo); });
      ui.row(card, null, 'View all ›', function () { openCommunity(a.community); });
    });
  }

  // ---------------------------------------------------------------- pemilih anggota
  function pickPeople(title, button, skip, done) {
    var m = ui.modal(title, true), ok = el('button', 'wa-text', m.head, button), chosen = {};
    var input = ui.searchField(m.body, 'Search name or number'), box = el('div', 'wa-scroll', m.body);
    function fill() {
      var t = input.value.trim().toLowerCase(), people = Phone.chat.contacts().slice();
      box.textContent = '';
      Object.keys(chosen).forEach(function (n) {
        if (!people.some(function (c) { return c.number === n; })) people.push({ name: n, number: n });
      });
      if (/^\d{5,15}$/.test(t) && !people.some(function (c) { return c.number === t; })) people.push({ name: t, number: t });
      people.filter(function (c) { return skip.indexOf(c.number) < 0 && (c.name + ' ' + c.number).toLowerCase().indexOf(t) >= 0; })
        .sort(function (a, b) { return a.name.localeCompare(b.name); }).forEach(function (c) {
          var b = ui.row(box, c.name, c.number, function () {
            if (chosen[c.number]) delete chosen[c.number];
            else if (Object.keys(chosen).length >= 20) return Phone.toast('Maksimal 20 sekaligus');
            else chosen[c.number] = true;
            fill();
          });
          el('span', 'wa-check' + (chosen[c.number] ? ' on' : ''), b, chosen[c.number] ? '✓' : '');
        });
    }
    input.oninput = fill;
    ok.onclick = function () {
      var picked = Object.keys(chosen);
      if (done(picked) !== false) m.wrap.close();
    };
    fill();
  }

  function textForm(title, button, name, desc, done) {
    var m = ui.modal(title), ok = el('button', 'wa-text', m.head, button);
    var n = el('input', 'wa-field', m.body), d = el('input', 'wa-field', m.body);
    n.placeholder = 'Name'; n.maxLength = 29; n.value = name || '';
    d.placeholder = 'Description (optional)'; d.maxLength = 120; d.value = desc || '';
    ok.onclick = function () {
      var a = encode(n.value.trim()), b = encode(d.value.trim());
      if (!a || a.length > 29 || b.length > 120 || /[{}%~]/.test(a + b)) return Phone.toast('Nama / deskripsi tidak valid');
      if (done(a, b) !== false) m.wrap.close();
    };
  }

  function photoForm(op, id) {
    var m = ui.modal('Choose photo', true), box = el('div', 'wa-scroll', m.body), grid = el('div', 'wa-grid', box);
    ui.group(box, [['Remove photo', function () { if (act(op, id, 0)) m.wrap.close(); }, 'danger']]);
    var note = el('p', 'wa-empty', box, 'Loading…');
    Phone.gallery.list(function (ids) {
      note.textContent = ids.length ? '' : 'Belum ada foto. Ambil foto lewat Kamera.';
      ids.forEach(function (photo) {
        var b = el('button', '', grid);
        b.onclick = function () { if (act(op, id, photo)) m.wrap.close(); };
        Phone.gallery.load({ id: photo }, 0, function (url) { if (url) b.style.backgroundImage = 'url(' + url + ')'; });
      });
    });
  }

  // grup baru: anggota dulu, lalu nama dan deskripsi (seperti WhatsApp)
  function create(cid) {
    pickPeople('Add members', 'Next', [], function (numbers) {
      setTimeout(function () {
        textForm('New group', 'Create', '', '', function (name, desc) {
          if (!act(OP.create, 0, cid, name, desc)) return false;
          pending = numbers;
        });
      }, 50);
    });
  }
  function newCommunity() {
    textForm('New community', 'Create', '', '', function (name, desc) { return act(OP.comCreate, 0, 0, name, desc); });
  }

  // ---------------------------------------------------------------- percakapan
  function loadThread() { batch = []; queuedIn = []; send('wag:thread', cur, 0); }
  function open(gid) {
    cur = gid; history = []; batch = []; queued = []; queuedIn = []; oldest = 0; more = false; reply = null; term = '';
    from = ui.page() === 'gcom' ? 'gcom' : 'root';
    var g = find(gid);
    if (g) { g.unread = 0; g.mention = false; g.mark = false; }
    ui.go('gthread');
    loadThread();
    send('wag:info', gid);
  }
  function canSend() {
    var i = info[cur] || find(cur);
    return !i || !(i.flags & 1) || mine(cur) > 0;
  }
  function memberNames() {
    var m = members[cur] || [];
    return m.length ? m.map(function (p) { return p.me ? 'You' : p.name; }).join(', ') : 'tap here for group info';
  }
  // teks dengan @mention diberi warna, tetap lewat textContent
  function richText(node, text) {
    var names = (members[cur] || []).map(function (p) { return '@' + p.name; }).sort(function (a, b) { return b.length - a.length; });
    var i = 0, plain = '';
    function flush() { if (plain) node.appendChild(document.createTextNode(plain)); plain = ''; }
    while (i < text.length) {
      var hit = text.charAt(i) === '@' && names.filter(function (n) { return text.substr(i, n.length) === n; })[0];
      if (hit) { flush(); el('span', 'wa-at', node, hit); i += hit.length; } else plain += text.charAt(i++);
    }
    flush();
  }
  function msgMenu(m) {
    var items = [];
    if (!m.revoked) {
      if (canSend()) items.push(['Reply', function () { reply = m; drawReply(); }]);
      items.push(['Forward', function () { ui.forward([m]); }], ['Copy', function () { ui.copy([m]); }]);
    }
    function del(everyone) {
      if (everyone && !Phone.net.check()) return;
      send('wag:del', cur, String(m.id), everyone);
      if (!everyone) { history = history.filter(function (x) { return x.id !== m.id; }); bubbles(true); }
    }
    items.push(['Delete for me', function () { del(0); }, 'danger']);
    if (!m.revoked && (m.mine || mine(cur) > 0)) items.push(['Delete for everyone', function () { del(1); }, 'danger']);
    ui.menu(items);
  }
  function bubbles(keep) {
    var box = $('gbubbles');
    if (!box) return;
    var fromBottom = box.scrollHeight - box.scrollTop, day = '', t = term.toLowerCase(), hits = 0;
    box.textContent = '';
    if (more) el('button', 'wa-chip', box, 'Load earlier messages').onclick = function () { batch = []; send('wag:thread', cur, oldest); };
    history.forEach(function (m) {
      if (t && m.text.toLowerCase().indexOf(t) < 0) return;
      hits++;
      var d = ui.parse(m.time);
      if (d && ui.dayName(d) !== day) el('span', 'wa-chip', box, day = ui.dayName(d));
      if (m.system) return el('span', 'wa-chip wa-sys', box, (m.mine ? 'You' : m.sender) + ' ' + m.text);
      var b = el('div', 'wa-bubble' + (m.mine ? ' out' : '') + (m.mention ? ' mentioned' : ''), box);
      if (!m.mine) el('b', 'wa-sender', b, m.sender).style.color = color(m.sender);
      if (m.fwd) el('i', 'wa-fwd', b, '↪ Forwarded');
      if (m.reply) {
        var q = el('div', 'wa-quote', b);
        el('b', '', q, m.quoter || 'You');
        el('span', '', q, m.quote);
      }
      richText(el('span', m.revoked ? 'wa-gone' : '', b), m.text);
      var meta = el('small', '', b, (d ? ui.hhmm(d) : '') + ' ');
      if (m.mine) ui.ticks(meta, m.status);
      ui.hold(b, function () { msgMenu(m); });
    });
    if (!t) queued.forEach(function (m) {
      var b = el('div', 'wa-bubble out', box);
      el('span', '', b, m.text);
      el('small', '', b, m.failed ? '⚠ failed, /antrean' : '🕓');
    });
    if (!hits && (t || !queued.length)) el('span', 'wa-chip', box, t ? 'No results' : 'No messages');
    box.scrollTop = keep ? box.scrollHeight - fromBottom : box.scrollHeight;
  }
  function drawReply() {
    var box = $('gReply');
    if (!box) return;
    box.textContent = '';
    box.hidden = !reply;
    if (!reply) return;
    var q = el('div', 'wa-quote', box);
    el('b', '', q, reply.mine ? 'You' : reply.sender);
    el('span', '', q, reply.text);
    el('button', '', box, '✕').onclick = function () { reply = null; drawReply(); };
  }
  function drawThread(s) {
    var g = find(cur) || info[cur] || { name: 'Group' }, title = g.kind === 1 ? g.comName || g.name : g.name;
    var h = ui.nav(s, title, function () { back('gthread'); }), t = h.children[1];
    var face = Phone.avatar(t, title);
    t.insertBefore(face, t.firstChild);
    avatar(face, 0, cur, g.photo);
    el('small', 'wa-names', t, g.kind === 1 ? 'Announcements' : memberNames()).id = 'gSub';
    t.onclick = function () { if (g.kind === 1) openCommunity(g.community); else openInfo(cur); };
    ui.icon(h, 'search', '', function () {
      if ($('gSearch')) return;
      var bar = el('div', 'wa-nav'), i = ui.searchField(bar, 'Search in chat');
      bar.id = 'gSearch';
      s.insertBefore(bar, s.children[1]);
      el('button', 'wa-text', bar, 'Done').onclick = function () { term = ''; s.removeChild(bar); bubbles(); };
      i.oninput = function () { term = i.value; bubbles(); };
      i.focus();
    });
    el('div', 'wa-scroll wa-wall', s).id = 'gbubbles';
    composerState = canSend() ? 'on' : 'off';
    if (composerState === 'off') {
      el('div', 'wa-unknown wa-locked', s, 'Only admins can send messages');
      return bubbles();
    }
    var suggest = el('div', 'wa-suggest', s);
    el('div', 'wa-replybar', s).id = 'gReply';
    var emoji = el('div', 'wa-emoji', s), f = el('div', 'wa-composer', s);
    emoji.hidden = suggest.hidden = true;
    ui.icon(f, 'plus', '', function () { ui.menu([['Camera', ui.camera]]); });
    var input = el('input', '', f);
    input.maxLength = 127;
    input.value = drafts[cur] || '';
    el('button', 'wa-smile', f, '☺').onclick = function () { emoji.hidden = !emoji.hidden; };
    var cam = ui.icon(f, 'camera', '', ui.camera), btn = ui.icon(f, 'send', '', push, 'wa-send');
    Phone.chat.emoji.forEach(function (e) { el('button', '', emoji, e[0]).onclick = function () { input.value += e[0]; sync(); }; });
    function mentions() {
      suggest.textContent = '';
      var at = /@([^@]*)$/.exec(input.value);
      var found = !at ? [] : (members[cur] || []).filter(function (p) { return !p.me && p.name.toLowerCase().indexOf(at[1].toLowerCase()) === 0; });
      suggest.hidden = !found.length;
      found.slice(0, 20).forEach(function (p) {
        ui.row(suggest, p.name, p.number, function () {
          input.value = (input.value.slice(0, at.index) + '@' + p.name + ' ').slice(0, 127);
          suggest.hidden = true;
          sync();
          input.focus();
        });
      });
    }
    function sync() { drafts[cur] = input.value; btn.hidden = !input.value.trim(); cam.hidden = !btn.hidden; }
    function push() {
      var text = input.value.trim();
      if (!text) return;
      var wire = encode(text);
      if (wire.length > 127) return Phone.toast('Pesan terlalu panjang');
      var ids = (members[cur] || []).filter(function (p) { return !p.me && text.indexOf('@' + p.name) >= 0; }).map(function (p) { return p.id; });
      send('wag:send', cur, wire, reply ? reply.id : 0, 0, ids.slice(0, 20).join(','), Phone.key());
      queued.push({ text: text });
      input.value = '';
      reply = null;
      suggest.hidden = true;
      drawReply();
      sync();
      bubbles();
    }
    input.oninput = function () { sync(); mentions(); };
    input.onkeydown = function (e) { if (e.key === 'Enter') push(); };
    sync();
    drawReply();
    bubbles();
  }

  // ---------------------------------------------------------------- info grup dan komunitas
  function openInfo(gid) {
    from = ui.page() === 'gthread' ? 'gthread' : ui.page() === 'gcom' ? 'gcom' : 'root';
    cur = gid;
    ui.go('ginfo');
    send('wag:info', gid);
  }
  function openCommunity(cid) {
    if (curCom !== cid) { com = null; comGroups = []; }
    curCom = cid; from = 'root';
    ui.go('gcom');
    send('wag:com', cid);
    var a = announce(cid);
    if (a) send('wag:info', a.gid);
  }
  function memberMenu(gid, p) {
    var items = [], role = mine(gid);
    if (p.number) items.push(['Message ' + p.name, function () { Phone.chat.message(p.number); }]);
    if (role > 0 && p.role < 2) {
      items.push([p.role ? 'Dismiss as admin' : 'Make group admin', function () { act(p.role ? OP.demote : OP.promote, gid, p.id); }]);
      items.push(['Remove ' + p.name, function () { act(OP.remove, gid, p.id); }, 'danger']);
    }
    if (items.length) ui.menu(items);
  }
  function memberSection(box, gid, community) {
    var people = members[gid] || [], role = mine(gid);
    el('h4', '', box, people.length + (community && !role ? ' admins and you' : ' members'));
    if (role > 0) {
      var numbers = people.map(function (p) { return p.number; });
      ui.group(box, [['Add members', function () {
        pickPeople('Add members', 'Add', numbers, function (n) { return !n.length ? false : act(OP.add, gid, 0, n.join(',')); });
      }, 'accent'], ['Invite via WhatsApp', function () {
        pickPeople('Invite', 'Send', numbers, function (n) { return !n.length ? false : act(OP.invite, gid, 0, n.join(',')); });
      }, 'accent']]);
    }
    people.forEach(function (p) {
      var b = ui.row(box, p.me ? 'You' : p.name, p.online ? 'online' : p.number, function () { if (!p.me) memberMenu(gid, p); });
      tag(b, p.role === 2 ? (community ? 'Community owner' : 'Group owner') : p.role ? 'Admin' : '');
    });
  }
  function profile(box, name, sub, type, id, photo) {
    var top = el('div', 'wa-profile', box);
    avatar(Phone.avatar(top, name), type, id, photo);
    el('h2', '', top, name);
    el('small', '', top, sub);
  }
  function about(box, desc) { el('div', 'wa-group wa-about', box, desc || 'No description'); }
  function drawInfo(s) {
    var i = info[cur], h = ui.nav(s, 'Group info', function () { back('ginfo'); });
    var box = el('div', 'wa-scroll', s);
    if (!i) return el('p', 'wa-empty', box, 'Loading…');
    var role = i.role, canEdit = i.kind === 0 && (role > 0 || !(i.flags & 2));
    if (canEdit) el('button', 'wa-text', h, 'Edit').onclick = function () {
      ui.menu([['Edit name and description', function () {
        textForm('Edit group', 'Save', i.name, i.desc, function (n, d) { return act(OP.edit, i.gid, 0, n, d); });
      }], ['Change group photo', function () { photoForm(OP.photo, i.gid); }]]);
    };
    profile(box, i.name, 'Group · ' + (members[i.gid] || []).length + ' members', 0, i.gid, i.photo);
    about(box, i.desc);
    el('p', 'wa-note', box, 'Created by ' + i.creator);
    if (i.community) ui.group(box, [['Community info', function () { openCommunity(i.community); }, 'accent']]);
    if (role > 0 && i.kind === 0) ui.group(box, [
      ['Send messages: ' + (i.flags & 1 ? 'Only admins' : 'All members'), function () { act(OP.settings, i.gid, i.flags ^ 1); }],
      ['Edit group info: ' + (i.flags & 2 ? 'Only admins' : 'All members'), function () { act(OP.settings, i.gid, i.flags ^ 2); }]]);
    memberSection(box, i.gid, i.kind === 1);
    if (i.kind === 0) {
      var items = [['Exit group', function () { ui.menu([['Exit "' + i.name + '"', function () { act(OP.leave, i.gid); }, 'danger']]); }, 'danger']];
      if (role === 2) items.push(['Delete group', function () {
        ui.menu([['Delete group for everyone', function () { act(OP.del, i.gid); }, 'danger']]);
      }, 'danger']);
      ui.group(box, items);
    }
  }
  function addGroup(cid) {
    ui.menu([['Create new group', function () { create(cid); }], ['Add existing group', function () {
      var m = ui.modal('Add existing group', true), box = el('div', 'wa-scroll', m.body);
      var free = list.filter(function (g) { return g.kind === 0 && !g.community && g.role > 0; });
      if (!free.length) el('p', 'wa-empty', box, 'Tidak ada grup yang kamu kelola di luar komunitas');
      free.forEach(function (g) { rowAvatar(box, g.name, 'Group', function () { if (act(OP.link, cid, g.gid)) m.wrap.close(); }, 0, g.gid, g.photo); });
    }]]);
  }
  function drawCommunity(s) {
    var h = ui.nav(s, 'Community info', function () { back('gcom'); }), box = el('div', 'wa-scroll', s);
    if (!com || com.id !== curCom) return el('p', 'wa-empty', box, 'Loading…');
    var c = com, admin = c.role > 0;
    if (admin) el('button', 'wa-text', h, 'Edit').onclick = function () {
      ui.menu([['Edit name and description', function () {
        textForm('Edit community', 'Save', c.name, c.desc, function (n, d) { return act(OP.comEdit, c.id, 0, n, d); });
      }], ['Change community photo', function () { photoForm(OP.comPhoto, c.id); }]]);
    };
    profile(box, c.name, 'Community · ' + comGroups.length + ' groups', 1, c.id, c.photo);
    about(box, c.desc);
    ui.row(box, 'Announcements', 'Only community admins can send', function () { open(c.announce); });
    el('h4', '', box, 'Groups');
    if (admin) ui.group(box, [['Add group', function () { addGroup(c.id); }, 'accent']]);
    comGroups.forEach(function (g) {
      var b = rowAvatar(box, g.name, g.count + ' members', function () {
        var items = [];
        if (g.joined) items.push(['Open chat', function () { open(g.gid); }]);
        else items.push(['Join group', function () { act(OP.join, c.id, g.gid); }]);
        if (admin) items.push(['Remove from community', function () { act(OP.unlink, c.id, g.gid); }, 'danger']);
        if (items.length === 1) items[0][1](); else ui.menu(items);
      }, 0, g.gid, g.photo);
      tag(b, g.joined ? '' : 'Join');
    });
    memberSection(box, c.announce, true);
    var out = [['Exit community', function () { ui.menu([['Exit "' + c.name + '" and its groups', function () { act(OP.comLeave, c.id); }, 'danger']]); }, 'danger']];
    if (c.role === 2) out.push(['Deactivate community', function () {
      ui.menu([['Deactivate "' + c.name + '"', function () { act(OP.comDelete, c.id); }, 'danger']]);
    }, 'danger']);
    ui.group(box, out);
  }

  function draw(page, s) { ({ gthread: drawThread, ginfo: drawInfo, gcom: drawCommunity })[page](s); }
  function back(page) {
    if (page === 'ginfo' && from === 'gthread') { ui.go('gthread', 'pop'); return bubbles(); }
    if ((page === 'ginfo' || page === 'gthread') && from === 'gcom' && curCom) { from = 'root'; return openCommunity(curCom); }
    from = 'root';
    ui.go('root', 'pop');
  }
  // data baru untuk halaman info: gambar ulang tanpa animasi, jangan menimpa modal
  function repaint(page) {
    if (ui.page() !== page || $('chat').querySelector('.wa-dim')) return;
    var old = $('chat').querySelector('.wa-scroll'), top = old ? old.scrollTop : 0;
    ui.go(page, 'still');
    var now = $('chat').querySelector('.wa-scroll');
    if (now) now.scrollTop = top;
  }
  function threadHeader() {
    if (ui.page() !== 'gthread') return;
    if (composerState !== (canSend() ? 'on' : 'off')) { ui.go('gthread', 'still'); return; }
    var sub = $('gSub'), g = find(cur);
    if (sub && g && g.kind === 0) sub.textContent = memberNames();
  }

  // ---------------------------------------------------------------- data dari server
  Phone.on('wag:row', function (gid, kind, community, name, role, flags, photo, comName, comPhoto, sender, text, time, id, system,
    unread, mention, pinned, archived, muted, mark) {
    sender = Phone.clean(sender);
    text = decode(text);
    listIn.push({ group: true, gid: Number(gid), number: 'g' + gid, kind: Number(kind), community: Number(community),
      name: Number(kind) ? decode(comName) + ' · Announcements' : decode(name), role: Number(role), flags: Number(flags), photo: Number(photo),
      comName: decode(comName), comPhoto: Number(comPhoto), time: String(time), id: Number(id), mine: false, status: 0,
      text: !Number(id) ? '' : Number(system) ? (sender || 'You') + ' ' + text : (sender || 'You') + ': ' + text,
      unread: Number(unread), mention: !!Number(mention), pinned: !!Number(pinned), archived: !!Number(archived),
      muted: !!Number(muted), mark: !!Number(mark) });
  });
  Phone.on('wag:invite', function (gid, name, by) { invitesIn.push({ gid: Number(gid), name: decode(name), by: Phone.clean(by) }); });
  Phone.on('wag:listend', function () {
    list = listIn; listIn = [];
    invites = invitesIn; invitesIn = [];
    Phone.chat.redraw();
    threadHeader();
  });
  Phone.on('wag:msg', function (gid, id, isMine, sender, text, time, status, fwd, revoked, rep, quote, quoter, system, mention) {
    if (Number(gid) !== cur) return;
    batch.push({ id: Number(id), mine: !!Number(isMine), sender: Phone.clean(sender), text: decode(text), time: String(time),
      status: Number(status), fwd: !!Number(fwd), revoked: !!Number(revoked), reply: Number(rep), quote: decode(quote),
      quoter: Phone.clean(quoter), system: !!Number(system), mention: !!Number(mention) });
  });
  Phone.on('wag:end', function (gid, older, first, hasMore) {
    if (Number(gid) !== cur) { batch = []; return; }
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
    }
    batch = [];
    bubbles(!!Number(older));
  });
  Phone.on('wag:info', function (gid, name, desc, kind, community, role, flags, photo, creator) {
    gid = Number(gid);
    info[gid] = { gid: gid, name: decode(name), desc: decode(desc), kind: Number(kind), community: Number(community), role: Number(role),
      flags: Number(flags), photo: Number(photo), creator: Phone.clean(creator) };
    membersIn[gid] = [];
  });
  Phone.on('wag:member', function (gid, id, role, name, number, online, me) {
    (membersIn[gid] || (membersIn[gid] = [])).push({ id: Number(id), role: Number(role), name: Phone.clean(name), number: String(number),
      online: !!Number(online), me: !!Number(me) });
  });
  Phone.on('wag:infoend', function (gid) {
    gid = Number(gid);
    members[gid] = membersIn[gid] || [];
    delete membersIn[gid];
    repaint('ginfo');
    repaint('gcom');
    if (gid === cur) { threadHeader(); bubbles(true); }
  });
  Phone.on('wag:com', function (id, name, desc, photo, role, ann) {
    com = { id: Number(id), name: decode(name), desc: decode(desc), photo: Number(photo), role: Number(role), announce: Number(ann) };
    comGroups = [];
    if (!members[com.announce]) send('wag:info', com.announce);
  });
  Phone.on('wag:comgroup', function (cid, gid, name, count, joined, photo) {
    if (com && com.id === Number(cid))
      comGroups.push({ gid: Number(gid), name: decode(name), count: Number(count), joined: !!Number(joined), photo: Number(photo) });
  });
  Phone.on('wag:comend', function () { repaint('gcom'); });
  // dikeluarkan atau dihapus saat halamannya terbuka
  function gone() { Phone.toast('Kamu sudah tidak ada di sana'); ui.go('root', 'pop'); }
  Phone.on('wag:gone', function (gid) {
    delete info[gid]; delete members[gid];
    if (Number(gid) === cur && (ui.page() === 'ginfo' || ui.page() === 'gthread')) gone();
  });
  Phone.on('wag:comgone', function (cid) { if (Number(cid) === curCom && ui.page() === 'gcom') gone(); });
  Phone.on('wag:done', function (op, id) {
    op = Number(op); id = Number(id);
    if (op === OP.create) {
      var numbers = pending || [];
      pending = null;
      // jeda mengikuti pembatas aksi di server
      if (numbers.length) setTimeout(function () { act(OP.add, id, 0, numbers.join(',')); }, 700);
      open(id);
    } else if (op === OP.comCreate) openCommunity(id);
    else if (op === OP.leave || op === OP.del || op === OP.comLeave || op === OP.comDelete) ui.go('root', 'pop');
  });

  return {
    chats: function () { return list; }, avatar: avatar, open: open, info: openInfo, create: create, newCommunity: newCommunity,
    invites: invitesRows, tab: communityTab, draw: draw, back: back,
    read: function (gid) { send('wag:thread', gid, 0); },
    queued: function (number, text, failed) {
      if (number === 'g' + cur) queuedIn.push({ text: decode(text), failed: !!Number(failed) });
    },
    // server memberi tahu ada perubahan (pesan baru, anggota, hak akses)
    changed: function () {
      var page = ui.page();
      if (page === 'gthread') { loadThread(); send('wag:info', cur); }
      else if (page === 'ginfo') send('wag:info', cur);
      else if (page === 'gcom') {
        send('wag:com', curCom);
        var a = announce(curCom);
        if (a) send('wag:info', a.gid);
      }
    },
    reset: function () {
      list = []; listIn = []; invites = []; invitesIn = []; info = {}; members = {}; membersIn = {}; com = null; comGroups = [];
      cur = curCom = 0; from = 'root'; pending = null; waiting = {};
    }
  };
})();
