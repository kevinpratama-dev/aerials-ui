// jam, tanggal, baterai (status bar, lock screen, widget)
Phone.setState = function (battery, charging, time, date, number) {
  var level = Math.max(0, Math.min(100, Number(battery) || 0)), el = Phone.$('battery');
  Phone.all('.clock').forEach(function (c) { c.textContent = time; });
  Phone.all('.date').forEach(function (d) { d.textContent = date; });
  el.firstChild.style.width = level + '%';
  el.className = Number(charging) ? 'charging' : level <= 20 ? 'low' : '';
  Phone.$('batteryText').textContent = level;
  Phone.$('number').textContent = number || '';
  // widget kalender mengikuti tanggal dari server
  var d = String(date).match(/(\d+)\s+(\S+)/);
  if (d) { Phone.$('calNum').textContent = d[1]; Phone.$('calDay').textContent = d[2]; }
};
