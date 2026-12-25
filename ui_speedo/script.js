var $ = function (id) { return document.getElementById(id); };

function gauge(id, v) {
  $(id + 'Row').hidden = v < 0; // -1 = kendaraan tanpa mesin
  v = Math.max(0, Math.min(100, v));
  $(id).style.width = v + '%';
  $(id + 'N').textContent = v;
  $(id + 'Row').classList.toggle('low', v <= 20);
}

// format: "tampil,kecepatan,bensin,kondisi,lokasi" (lokasi boleh mengandung koma)
function update(data) {
  var d = String(data).split(',');
  $('speedo').hidden = d[0] !== '1';
  if (d[0] !== '1') return;
  var s = Number(d[1]) || 0;
  $('speed').textContent = s;
  $('arc').style.strokeDasharray = Math.min(100, s / 2.4) + ' 100'; // penuh di 240 km/h
  gauge('fuel', Number(d[2]));
  gauge('body', Number(d[3]));
  $('loc').textContent = d.slice(4).join(',');
}
if (window.cef && cef.on) cef.on('speedo:data', update);
else update('1,86,64,92,Market, Los Santos'); // pratinjau di browser biasa
