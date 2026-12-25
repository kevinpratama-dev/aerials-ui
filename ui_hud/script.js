var hud = document.getElementById('hud');
// urutan sama dengan data dari server: hp, armor, lapar, haus, stres
var stats = [
  ['#ff5263', 'M12 21C5 15 2 12 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 4-3 7-10 13z'],
  ['#5aa9ff', 'M12 2l8 3v6c0 5-3 9-8 11-5-2-8-6-8-11V5z'],
  ['#f5b50a', 'M6 2h2v7h1V2h2v7a3 3 0 0 1-2 3v10H7V12a3 3 0 0 1-2-3V2h1zM18 2v20h-2v-8h-2V8c0-3 2-6 4-6z'],
  ['#3fd8e8', 'M12 2c4 6 7 9 7 13a7 7 0 0 1-14 0c0-4 3-7 7-13z'],
  ['#b58cff', 'M13 2L4 14h6l-1 8 10-13h-6z']
].map(function (s) {
  var el = document.createElement('div');
  el.className = 'stat';
  el.style.setProperty('--c', s[0]);
  el.innerHTML = '<div class="box"><div class="fill"></div><svg viewBox="0 0 24 24"><path d="' + s[1] + '"/></svg><div class="bar"></div></div><b></b>';
  hud.appendChild(el);
  return el;
});

// format: "tampil,mode,hp,armor,lapar,haus,stres"
function update(data) {
  var d = String(data).split(',').map(Number);
  hud.hidden = !d[0];
  hud.className = d[1] === 2 ? 'center' : '';
  stats.forEach(function (el, i) {
    var v = Math.max(0, Math.min(100, Math.round(d[i + 2]) || 0));
    el.querySelector('.fill').style.height = v + '%';
    el.querySelector('.bar').style.width = v + '%';
    el.querySelector('b').textContent = v;
    el.hidden = (i === 1 || i === 4) && v === 0; // armor & stres disembunyikan saat kosong
    el.classList.toggle('low', i === 4 ? v > 85 : i !== 1 && v <= 20);
  });
}
if (window.cef && cef.on) cef.on('hud:data', update);
else update('1,2,86,40,62,15,30'); // pratinjau di browser biasa
