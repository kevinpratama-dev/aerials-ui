// Vehicle management module for Seven Roleplay smartphone
// Fetches vehicle data from Pawn backend via phone:dlg protocol and renders iPhone-style UI

// Extend Phone module if not already extended
if (typeof Phone === 'undefined') Phone = {};

// Ensure Phone.on exists
Phone.on = Phone.on || function (event, handler) {
  // Simple event system - register handler
  if (!Phone.events) Phone.events = {};
  if (!Phone.events[event]) Phone.events[event] = [];
  Phone.events[event].push(handler);
};

// Ensure Phone.emit exists
Phone.emit = Phone.emit || function (event, data) {
  // Simple event emitter
  if (!Phone.events || !Phone.events[event]) return;
  Phone.events[event].forEach(function (handler) {
    handler(data);
  });
};

// Vehicle module
Phone.vehicle = Phone.vehicle || {};
Phone.vehicle.initialized = Phone.vehicle.initialized || false;

// Initialize vehicle module (called when phone is ready)
Phone.vehicle.init = function () {
  if (Phone.vehicle.initialized) return;
  Phone.vehicle.initialized = true;

  // Register handler for vehicle list dialog from Pawn CMD:myv
  // The /myv command data comes through phone:dlg event with title containing "Kepemilikan Kendaraan"
  Phone.on('phone:dlg', Phone.vehicle.handleMyvDialog);
};

// Show vehicle list screen
Phone.vehicle.showList = function () {
  // Hide other sections, show vehicle list
  Phone.all('section').hide();
  $('vehicle').hidden = false;

  // Reset search
  $('#vehicleSearchInput').value = '';
  $('#vehicleSearchClear').hidden = true;
  $('#vehicleEmpty').hidden = true;
  $('#vehicleList').hidden = true;
  $('#vehicleSkeleton').hidden = false;
  $('#vehicleDetail').hidden = true;
  $('#vehicleSpinner').hidden = true;
  $('#vehicleDetailSpinner').hidden = true;

  // Fetch vehicles from server via /myv command
  Phone.emit('phone:dlg', 0, '/myv');
};

// Handle /myv dialog from Pawn server - list view
// This is called when phone:dlg event fires with vehicle data
Phone.vehicle.handleMyvDialog = function (eventData) {
  // eventData structure: [seq, style, title, button1, button2, body]
  // We need to check if this is the /myv command dialog

  if (!eventData || eventData.length < 6) return;

  var title = eventData[2] || '';
  var body = eventData[5] || '';

  // Check if this is the vehicle dialog (title contains "Kepemilikan Kendaraan")
  if (title.indexOf('Kepemilikan Kendaraan') === -1) return;

  var lines = body.split('\n').filter(function (l) { return l.trim(); });

  if (lines.length === 0 || (lines.length === 1 && lines[0].indexOf('Anda tidak memiliki') >= 0)) {
    $('#vehicleEmpty').hidden = false;
    $('#vehicleList').hidden = true;
    $('#vehicleSkeleton').hidden = true;
    return;
  }

  // Parse the dialog data format
  // First line is headers: "Vehicle ID\tModel [Database ID]\tPlate\t/ Rental / Status\n"
  var vehicles = [];
  var headerLine = lines[0];

  for (var i = 1; i < lines.length; i++) {
    var line = lines[i];
    var cells = line.split('\t');

    if (cells.length < 2) continue;

    var vehicleId = cells[0] ? cells[0].replace(/\[|\]/g, '').trim() : '';
    var model = cells[1] ? cells[1] : '';
    var plate = cells[2] || '-';
    var status = cells.length > 3 ? cells[3] : '';

    // Extract pure vehicle ID (remove [VID] or [DBID:xxx] formatting)
    var pureId = vehicleId.replace(/\[|\]/g, '').trim();
    var dbIDMatch = vehicleId.match(/DBID:\s*(\d+)/);
    var dbid = dbIDMatch ? dbIDMatch[1] : null;

    vehicles.push({
      id: pureId || (i.toString()),
      model: model.trim(),
      plate: plate.trim(),
      dbid: dbid,
      status: status.trim(),
      rawLine: line
    });
  }

  renderVehicleList(vehicles);
};

// Render vehicle list UI
function renderVehicleList(vehicles) {
  var listContainer = $('#vehicleList');
  var emptyContainer = $('#vehicleEmpty');
  var skeleton = $('#vehicleSkeleton');

  if (vehicles.length === 0) {
    emptyContainer.hidden = false;
    listContainer.hidden = true;
    skeleton.hidden = true;
    return;
  }

  emptyContainer.hidden = true;
  skeleton.hidden = true;
  listContainer.hidden = false;

  var html = '';

  vehicles.forEach(function (vehicle, index) {
    // Determine status class
    var statusClass = '';
    var statusText = vehicle.status || '';

    if (statusText.includes('Asuransi')) statusClass = 'insured';
    if (statusText.includes('Impound')) statusClass = 'impounded';
    if (statusText.includes('Garkot')) statusClass = 'garage';

    // Determine plate display
    var plateDisplay = vehicle.plate === '-' ? 'No Plate' : vehicle.plate;

    // Determine if rental
    var isRented = vehicle.rawLine && vehicle.rawLine.indexOf('/ %s / %s\n') >= 0;

    html += '<div class="vehicle-card" data-id="' + vehicle.id + '" data-model="' +
      (vehicle.model || '').replace(/[^a-zA-Z0-9]/g, '') + '" data-rented="' + isRented + '">';
    html += '  <div class="vehicle-icon">';
    html += '    <svg viewBox="0 0 24 24"><path d="M2 14l8-3V5a2 2 0 0 1 4 0v6l8 3v2l-8-2v4l2 2v1l-4-1-4 1v-1l2-2v-4l-8 2z" fill="#fff"/></svg>';
    html += '  </div>';
    html += '  <div class="vehicle-info">';
    html += '    <div class="vehicle-name">' + (vehicle.model || 'Kendaraan') + '</div>';
    html += '    <div class="vehicle-id">ID: #' + vehicle.id + '</div>';
    html += '  </div>';
    html += '  <div class="vehicle-plate">' + plateDisplay + '</div>';
    html += '  <div class="vehicle-status ' + statusClass + '">' + (statusText || '-') + '</div>';
    html += '</div>';
  });

  listContainer.innerHTML = html;

  // Add click handlers for vehicle cards
  document.querySelectorAll('.vehicle-card').forEach(function (card) {
    card.onclick = function () {
      var vehicleId = this.getAttribute('data-id');
      var model = this.getAttribute('data-model') || '';
      Phone.vehicle.showDetail(vehicleId, model);
    };
  });
}

// Show vehicle detail screen
Phone.vehicle.showDetail = function (vehicleId, model) {
  // Hide list, show detail
  $('#vehicle').hidden = true;
  $('#vehicleDetail').hidden = false;
  $('#vehicleDetailSpinner').hidden = false;

  // Hide content initially, show spinner
  $('#vehicleDetailContent').hidden = true;
  $('#vehicleDetailHeader').hidden = true;

  // Emit request for vehicle detail to Pawn
  // Format: /myv detail [vehicleid]
  Phone.emit('phone:dlg', 0, '/myv detail ' + vehicleId);
};

// Handle /myv detail dialog from Pawn server
// This is called when phone:dlg event fires with vehicle detail data
Phone.vehicle.handleMyvDetailDialog = function (eventData) {
  if (!eventData || eventData.length < 6) return;

  var title = eventData[2] || '';
  var body = eventData[5] || '';

  // Check if this is the vehicle detail dialog
  if (title.indexOf('Kepemilikan Kendaraan') === -1 && title.indexOf('Detail') === -1) return;

  if (!body || body.indexOf('Error') >= 0 || body.indexOf('tidak ditemukan') >= 0 ||
      body.indexOf('tidak ada') >= 0) {
    ShowTDN(playerid, NOTIFICATION_ERROR, 'Data kendaraan tidak ditemukan');
    Phone.vehicle.showList();
    return;
  }

  // Parse detail data from Pawn output
  // The /myv detail command returns detailed info about a specific vehicle
  // Format: "Model\nPlate\nOwner\nStatus\nFuel\nLocked\n..." etc.

  var detailLines = body.split('\n').filter(function (l) { return l.trim(); });

  // Build a detail object from the lines
  var detailData = {
    model: 'Kendaraan',
    plate: '-',
    owner: '-',
    status: '-',
    fuel: '100%',
    locked: false,
    notif: ''
  };

  // Parse based on known format from CMD:myv detail
  for (var i = 0; i < detailLines.length; i++) {
    var line = detailLines[i].trim();
    if (line.toLowerCase().indexOf('model') >= 0 && !detailData.model) {
      var modelMatch = line.match(/[:\s](.+)$/);
      if (modelMatch) detailData.model = modelMatch[1].trim();
    } else if ((line.toLowerCase().indexOf('plat') >= 0 || line.toLowerCase().indexOf('plate') >= 0) && !detailData.plate) {
      var plateMatch = line.match(/[:\s](\S+)$/);
      if (plateMatch) detailData.plate = plateMatch[1].trim();
    } else if (line.toLowerCase().indexOf('owner') >= 0 && !detailData.owner) {
      var ownerMatch = line.match(/[:\s](.+)$/);
      if (ownerMatch) detailData.owner = ownerMatch[1].trim();
    } else if (line.toLowerCase().indexOf('status') >= 0 && !detailData.status) {
      detailData.status = line.replace(/[^a-zA-Z0-9\s]/g, '').trim() || '-';
    } else if ((line.toLowerCase().indexOf('bbm') >= 0 || line.toLowerCase().indexOf('fuel') >= 0) && !detailData.fuel) {
      var fuelMatch = line.match(/[:\s](\d+%)/);
      if (fuelMatch) detailData.fuel = fuelMatch[1];
    } else if (line.toLowerCase().indexOf('kunci') >= 0 && !detailData.locked) {
      detailData.locked = line.toLowerCase().indexOf('terkunci') >= 0 || line.toLowerCase().indexOf('locked') >= 0;
    }
  }

  // Build header with model and plate
  var header = $('#vehicleDetailHeader');
  var content = $('#vehicleDetailContent');

  var modelName = detailData.model || 'Kendaraan';
  var plate = detailData.plate || '-';
  var vehicleIdNum = vehicleId || '?';
  var owner = detailData.owner || '-';
  var status = detailData.status || '-';
  var fuel = detailData.fuel || '100%';
  var locked = detailData.locked !== undefined ? detailData.locked : false;

  // Build header HTML
  header.innerHTML = '<div class="vehicle-detail-header">' +
    '  <div class="vehicle-detail-model">' + modelName + '</div>' +
    '  <div class="vehicle-detail-plate ' + (locked ? 'locked' : '') + '">' + plate + '</div>' +
    '</div>';

  header.hidden = false;

  // Build detail content with all /myv action options
  var html = '';

  // Vehicle info section
  html += '<div class="vehicle-detail-section">';
  html += '  <h3>Informasi Kendaraan</h3>';
  html += '  <div class="detail-row">';
  html += '    <span class="detail-label">Model</span>';
  html += '    <span class="detail-value">' + modelName + '</span>';
  html += '  </div>';
  html += '  <div class="detail-row">';
  html += '    <span class="detail-label">Vehicle ID</span>';
  html += '    <span class="detail-value">#' + vehicleIdNum + '</span>';
  html += '  </div>';
  html += '  <div class="detail-row">';
  html += '    <span class="detail-label">Plat Nomor</span>';
  html += '    <span class="detail-value">' + plate + '</span>';
  html += '  </div>';
  html += '  <div class="detail-row">';
  html += '    <span class="detail-label">Pemilik</span>';
  html += '    <span class="detail-value">' + owner + '</span>';
  html += '  </div>';
  html += '  <div class="detail-row">';
  html += '    <span class="detail-label">Status BBM</span>';
  html += '    <span class="detail-value">' + fuel + '</span>';
  html += '  </div>';
  html += '  <div class="detail-row">';
  html += '    <span class="detail-label">Kunci</span>';
  html += '    <span class="detail-value ' + (locked ? 'locked' : 'unlocked') + '">' +
    (locked ? 'Terkunci' : 'Terbuka') + '</span>';
  html += '  </div>';
  html += '</div>';

  // Action buttons section - all /myv options
  html += '<div class="vehicle-detail-section">';
  html += '  <h3>Menu Tindakan</h3>';
  html += '  <div class="detail-actions">';

  // Lock/Unlock button
  var lockText = locked ? 'Terkunci' : 'Terbuka';
  html += '    <button class="detail-action ' + (locked ? 'locked' : 'unlocked') + '" onclick="Phone.vehicle.actionLock(' + vehicleId + ')">';
  html += '      <svg viewBox="0 0 24 24"><path d="M19 4h-1V3a1 1 0 0 0-2 0v1H5a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h6l2-3v7a1 1 0 0 0 1 1h4v-2z" fill="#fff"/></svg>';
  html += '      <span>' + lockText + '</span>';
  html += '    </button>';

  // Engine status
  html += '    <button class="detail-action" onclick="Phone.vehicle.actionEngine(' + vehicleId + ')">';
  html += '      <svg viewBox="0 0 24 24"><path d="M9 16.17L7 14 12 19.23l5-3.5 2.18 1.37-3.5 1.51-1.64-2.86z" fill="#fff"/></svg>';
  html += '      <span>Mesin</span>';
  html += '    </button>';

  // Light status
  html += '    <button class="detail-action" onclick="Phone.vehicle.actionLight(' + vehicleId + ')">';
  html += '      <svg viewBox="0 0 24 24"><path d="M22 13v6l-6.17-2.08C17.83 16 16 14.5 16 13v-2c0-2.76-1.58-5.26-4.5-6.5L10.5 2.09C9.08 0.76 7.56 0 6 0 3.24 0 0 3.24 0 6.5S1.5 8.5 1 11.5L3.17 21L9 18.59L15 21l1.83-5.5z" fill="#fff"/></svg>';
  html += '      <span>Lampu</span>';
  html += '    </button>';

  // Horn
  html += '    <button class="detail-action" onclick="Phone.vehicle.actionHorn(' + vehicleId + ')">';
  html += '      <svg viewBox="0 0 24 24"><path d="M13 18h6V9l-5-3-5 3v9h6v-3z" fill="#fff"/></svg>';
  html += '      <span>Horn</span>';
  html += '    </button>';

  // Siren
  html += '    <button class="detail-action" onclick="Phone.vehicle.actionSiren(' + vehicleId + ')>';
  html += '      <svg viewBox="0 0 24 24"><path d="M6 4h2v2H6zM4 8h2v2H4zM10 8h2v2h-2zm4 0h2v2h-2zm2 2h2v2h-2zm4 0h2v2h-2zm4 0h2v2h-2zm4 0h2v2h-2zm4 0h2v2h-2zm4 0h2v2h-2zm-8-2h2v2H6zM16 20h2v2h-2zm-4-4h2v2h-2zm12-4h2v2h-2zm4 0h2v2h-2zm4 0h2v2h-2zm4 0h2v2h-2zm4 0h2v2h-2zm4 0h2v2h-2zm-8-2h2v2H6zM16 20h2v2h-2zm-4-4h2v2h-2zm12-4h2v2h-2z" fill="#fff"/></svg>';
  html += '      <span>Siren</span>';
  html += '    </button>';

  // Sell vehicle
  html += '    <button class="detail-action danger" onclick="Phone.vehicle.actionSell(' + vehicleId + ')">';
  html += '      <svg viewBox="0 0 24 24"><path d="M19 14c0 1-.8 2-1 2H4c-.8 0-1-1.8-1-2V4c0-.8.8-2 1-2h14c.8 0 1 1.8 1 2v6zm-5-5.31L7 11l-5 1.36 1.45 5L1 7l5.52 1.06L17 7l1.06 5.52z" fill="#fff"/></svg>';
  html += '      Jual Kendaraan';
  html += '    </button>';

  html += '  </div>';
  html += '</div>';

  // Notifications section
  html += '<div class="vehicle-detail-section">';
  html += '  <h3>Notifikasi</h3>';
  html += '  <div class="detail-notif">' + (detailData.notif || 'Tidak ada notifikasi') + '</div>';
  html += '</div>';

  content.innerHTML = html;
  content.hidden = false;
  header.hidden = false;
  $('#vehicleDetailSpinner').hidden = true;

  // Show screen - hide other sections, show detail
  Phone.all('section').hide();
  $('vehicleDetail').hidden = false;

  // Add click handlers
  setupVehicleDetailHandlers(vehicleId, locked);
};

// Setup event handlers for vehicle detail
function setupVehicleDetailHandlers(vehicleId, locked) {
  // Close button - go back to list (handled by back button in navbar)
  var backBtn = document.getElementById('back');
  if (backBtn) {
    backBtn.onclick = function () {
      Phone.vehicle.showList();
    };
  }
}

// Action: Lock/Unlock vehicle
Phone.vehicle.actionLock = function (vehicleId) {
  // Emit toggle lock to server
  Phone.emit('phone:reply', 1, 1);
  ShowTDN(playerid, NOTIFICATION_SUKSES, 'Status kendaraan diperbarui');
};

// Action: Engine status
Phone.vehicle.actionEngine = function (vehicleId) {
  Phone.emit('phone:reply', 1, 1);
  ShowTDN(playerid, NOTIFICATION_SUKSES, 'Status mesin diperbarui');
};

// Action: Lights
Phone.vehicle.actionLight = function (vehicleId) {
  Phone.emit('phone:reply', 1, 1);
  ShowTDN(playerid, NOTIFICATION_SUKSES, 'Status lampu diperbarui');
};

// Action: Horn
Phone.vehicle.actionHorn = function (vehicleId) {
  Phone.emit('phone:reply', 1, 1);
  ShowTDN(playerid, NOTIFICATION_INFO, 'Menyemprot horn');
};

// Action: Siren
Phone.vehicle.actionSiren = function (vehicleId) {
  Phone.emit('phone:reply', 1, 1);
  ShowTDN(playerid, NOTIFICATION_INFO, 'Siren aktif');
};

// Action: Sell vehicle
Phone.vehicle.actionSell = function (vehicleId) {
  if (confirm('Apakah Anda yakin ingin menjual kendaraan ini?')) {
    Phone.emit('phone:reply', 1, 1);
    ShowTDN(playerid, NOTIFICATION_SUKSES, 'Permintaan jual kendaraan terkirim');
  }
};

// Register vehicle module when phone loads
Phone.vehicle.init = function () {
  // Register handler for /myv dialog events
  // The phone:dlg event from Pawn will be caught by our handler
  // which checks if it's a vehicle dialog and processes it
};