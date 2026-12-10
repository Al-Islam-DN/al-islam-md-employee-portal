/* ============================================================
   Al-Islam MD — Employee Portal
   Plain HTML/CSS/JS, no libraries, no build step.

   Login checks the department email + password against
   portal-config.js. Stock, deals, and announcements are kept
   in this browser's localStorage (seeded from the config the
   first time). See README.md for the honest security notes.
   ============================================================ */
(function () {
  'use strict';

  var config = window.PORTAL_CONFIG || {};
  var departments = config.departments || [];
  var seedStock = config.seedStock || {};
  var seedDeals = config.seedDeals || [];
  var seedAnnouncements = config.seedAnnouncements || [];
  var seedOrders = config.seedOrders || [];
  var serviceCatalog = config.services || [];

  var LS_PREFIX = 'alislammd_portal_';
  var SESSION_KEY = 'alislammd_portal_session';

  var state = {
    dept: null,            // logged-in department object
    tab: 'overview',
    stockFilter: 'all',    // all | in | out
    stockSearch: '',
    editingStockId: null,
    editingDealId: null,
    orderSearch: '',
    orderStatusFilter: 'all',
    orderDeptFilter: 'all', // all | mine | department email
    editingOrderId: null,
    expandedOrders: {},     // order id -> true when details open
    confirmDelete: {},     // "stock:<id>" / "deal:<id>" / "ann:<id>" / "order:<id>" -> true
    preview: {
      site: 'business',     // business | quran
      device: 'desktop',    // desktop | phone
      bust: 1,              // screenshot cache-buster, bumped on refresh
      shotKey: '',          // last screenshot src key actually loaded
      frameKey: ''          // last iframe src key actually loaded
    }
  };

  /* ---------------- Helpers ---------------- */

  function $(id) { return document.getElementById(id); }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function uid() {
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
  }

  function clone(obj) { return JSON.parse(JSON.stringify(obj)); }

  function loadJSON(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      if (raw == null) return clone(fallback);
      var parsed = JSON.parse(raw);
      return parsed == null ? clone(fallback) : parsed;
    } catch (e) {
      return clone(fallback);
    }
  }

  function saveJSON(key, value) {
    try { window.localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage full/blocked */ }
  }

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function formatDate(iso) {
    if (!iso) return '';
    var parts = String(iso).split('-');
    if (parts.length !== 3) return String(iso);
    var month = MONTHS[parseInt(parts[1], 10) - 1] || parts[1];
    return month + ' ' + parseInt(parts[2], 10) + ', ' + parts[0];
  }

  function todayISO() {
    var d = new Date();
    var m = String(d.getMonth() + 1); if (m.length < 2) m = '0' + m;
    var day = String(d.getDate()); if (day.length < 2) day = '0' + day;
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function fmtMoney(amount) {
    var n = parseFloat(amount);
    if (isNaN(n)) return '';
    return '$' + n.toLocaleString('en-US', { maximumFractionDigits: 2 });
  }

  function servicePriceLabel(service) {
    return (service.startingAt ? 'from ' : '') + fmtMoney(service.price);
  }

  function findDept(email) {
    var needle = String(email || '').trim().toLowerCase();
    for (var i = 0; i < departments.length; i++) {
      if (departments[i].email.toLowerCase() === needle) return departments[i];
    }
    return null;
  }

  function isOwner() { return !!(state.dept && state.dept.role === 'owner'); }

  /* ---------------- Data (localStorage + seeds) ---------------- */

  function stockKey(email) { return LS_PREFIX + 'stock_' + email.toLowerCase(); }

  function getStock(email) {
    var items = loadJSON(stockKey(email), seedStock[email] || []);
    // Make sure every item has an id and sane fields.
    var changed = false;
    items.forEach(function (item) {
      if (!item.id) { item.id = uid(); changed = true; }
      item.quantity = Math.max(0, parseInt(item.quantity, 10) || 0);
      if (item.status !== 'out') item.status = 'in';
      if (item.quantity === 0) item.status = 'out';
      if (typeof item.note !== 'string') item.note = '';
    });
    if (changed) saveStock(email, items);
    return items;
  }

  function saveStock(email, items) { saveJSON(stockKey(email), items); }

  function effectiveStatus(item) {
    return item.quantity <= 0 || item.status === 'out' ? 'out' : 'in';
  }

  function getDeals() {
    var deals = loadJSON(LS_PREFIX + 'deals', seedDeals);
    var changed = false;
    deals.forEach(function (deal) {
      if (!deal.id) { deal.id = uid(); changed = true; }
    });
    if (changed) saveDeals(deals);
    return deals;
  }

  function saveDeals(deals) { saveJSON(LS_PREFIX + 'deals', deals); }

  function getAnnouncements() {
    var list = loadJSON(LS_PREFIX + 'announcements', seedAnnouncements);
    var changed = false;
    list.forEach(function (ann) {
      if (!ann.id) { ann.id = uid(); changed = true; }
    });
    if (changed) saveAnnouncements(list);
    list.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    return list;
  }

  function saveAnnouncements(list) { saveJSON(LS_PREFIX + 'announcements', list); }

  /* ---------------- Orders data ---------------- */

  var ORDER_STATUSES = ['New', 'In Progress', 'In Review', 'Delivered', 'Cancelled'];
  var CHECKLIST_ITEMS = [
    { key: 'home', label: 'Home page' },
    { key: 'about', label: 'About' },
    { key: 'services', label: 'Services' },
    { key: 'contact', label: 'Contact form' },
    { key: 'payments', label: 'Online payments' },
    { key: 'booking', label: 'Booking' },
    { key: 'arabic', label: 'Arabic / RTL' },
    { key: 'darkMode', label: 'Dark mode' }
  ];

  function emptyChecklist() {
    var checklist = {};
    CHECKLIST_ITEMS.forEach(function (item) { checklist[item.key] = false; });
    return checklist;
  }

  function getOrders() {
    var orders = loadJSON(LS_PREFIX + 'orders', seedOrders);
    var changed = false;
    orders.forEach(function (order) {
      if (!order.id) { order.id = uid(); changed = true; }
      if (!order.checklist || typeof order.checklist !== 'object') {
        order.checklist = emptyChecklist();
        changed = true;
      }
      if (typeof order.notes !== 'string') order.notes = '';
      if (typeof order.designBrief !== 'string') order.designBrief = '';
      if (!Array.isArray(order.services)) order.services = [];
      if (typeof order.soldBy !== 'string') order.soldBy = '';
      if (typeof order.customerSignature !== 'string') order.customerSignature = '';
      if (typeof order.sellerSignature !== 'string') order.sellerSignature = '';
      if (ORDER_STATUSES.indexOf(order.status) === -1) order.status = 'New';
    });
    if (changed) saveOrders(orders);
    return orders;
  }

  function saveOrders(orders) { saveJSON(LS_PREFIX + 'orders', orders); }

  function nextOrderCode() {
    var counter = null;
    try {
      var raw = window.localStorage.getItem(LS_PREFIX + 'order_counter');
      if (raw != null) counter = parseInt(raw, 10);
    } catch (e) { /* ignore */ }
    if (counter == null || isNaN(counter)) {
      counter = 1000;
      getOrders().forEach(function (order) {
        var match = /(\d+)\s*$/.exec(order.code || '');
        if (match) counter = Math.max(counter, parseInt(match[1], 10));
      });
    }
    counter += 1;
    try { window.localStorage.setItem(LS_PREFIX + 'order_counter', String(counter)); } catch (e) { /* ignore */ }
    return 'AMD-' + counter;
  }

  function sortOrdersNewestFirst(orders) {
    return orders.slice().sort(function (a, b) {
      var byDate = String(b.createdDate || '').localeCompare(String(a.createdDate || ''));
      if (byDate !== 0) return byDate;
      return String(b.code || '').localeCompare(String(a.code || ''));
    });
  }

  function getCustomers() {
    var byEmail = {};
    sortOrdersNewestFirst(getOrders()).forEach(function (order) {
      var key = String(order.customerEmail || '').trim().toLowerCase();
      if (!key) return;
      if (!byEmail[key]) {
        byEmail[key] = {
          name: order.customerName || '',
          email: order.customerEmail,
          phone: order.customerPhone || '',
          orderCount: 0,
          lastOrderDate: order.createdDate || '',
          lastOrderCode: order.code || ''
        };
      }
      byEmail[key].orderCount += 1;
      if (!byEmail[key].phone && order.customerPhone) byEmail[key].phone = order.customerPhone;
    });
    return Object.keys(byEmail).map(function (key) { return byEmail[key]; })
      .sort(function (a, b) { return String(b.lastOrderDate).localeCompare(String(a.lastOrderDate)); });
  }

  /* ---------------- Session ---------------- */

  function setSession(email) {
    try { window.sessionStorage.setItem(SESSION_KEY, email); } catch (e) { /* ignore */ }
  }

  function getSession() {
    try { return window.sessionStorage.getItem(SESSION_KEY); } catch (e) { return null; }
  }

  function clearSession() {
    try { window.sessionStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ }
  }

  /* ---------------- View switching ---------------- */

  function showLogin() {
    state.dept = null;
    $('appView').hidden = true;
    $('loginView').hidden = false;
  }

  function showApp(dept) {
    state.dept = dept;
    $('loginView').hidden = true;
    $('appView').hidden = false;
    $('headerDept').textContent = dept.label + ' · ' + dept.email;
    $('stockSub').textContent = 'Stock for ' + dept.label + ' (' + dept.email + '). Only your department sees this list.';
    $('orderDept').value = dept.email;
    if ($('orderSoldBy') && !state.editingOrderId) $('orderSoldBy').value = dept.label;
    switchTab(state.tab || 'overview');
  }

  function switchTab(tab) {
    state.tab = tab;
    var tabs = document.querySelectorAll('.tab');
    tabs.forEach(function (btn) {
      btn.setAttribute('aria-selected', btn.getAttribute('data-tab') === tab ? 'true' : 'false');
    });
    ['overview', 'preview', 'stock', 'orders', 'deals', 'announcements', 'customers', 'directory'].forEach(function (name) {
      $('view-' + name).hidden = name !== tab;
    });
    if (tab === 'overview') renderOverview();
    if (tab === 'preview') renderPreview();
    if (tab === 'stock') renderStock();
    if (tab === 'orders') renderOrders();
    if (tab === 'deals') renderDeals();
    if (tab === 'announcements') renderAnnouncements();
    if (tab === 'customers') renderCustomers();
    if (tab === 'directory') renderDirectory();
  }

  /* ---------------- Overview ---------------- */

  function statusBadge(status) {
    return status === 'in'
      ? '<span class="badge badge-in">In Stock</span>'
      : '<span class="badge badge-out">Out of Stock</span>';
  }

  function dealBadge(status) {
    if (status === 'Live') return '<span class="badge badge-live">Live</span>';
    if (status === 'Coming soon') return '<span class="badge badge-soon">Coming soon</span>';
    return '<span class="badge badge-ended">Ended</span>';
  }

  function renderOverview() {
    if (!state.dept) return;
    var items = getStock(state.dept.email);
    var inCount = items.filter(function (i) { return effectiveStatus(i) === 'in'; }).length;
    var outCount = items.length - inCount;
    var totalUnits = items.reduce(function (sum, i) { return sum + i.quantity; }, 0);

    var deals = getDeals().filter(function (d) { return d.status !== 'Ended'; });
    var announcements = getAnnouncements().slice(0, 3);

    var orders = getOrders();
    var newOrders = orders.filter(function (o) { return o.status === 'New'; }).length;
    var inProgressOrders = orders.filter(function (o) { return o.status === 'In Progress'; }).length;
    var deliveredOrders = orders.filter(function (o) { return o.status === 'Delivered'; }).length;
    var weekLimit = new Date();
    weekLimit.setDate(weekLimit.getDate() + 7);
    var weekLimitISO = weekLimit.getFullYear() + '-' +
      String(weekLimit.getMonth() + 1).padStart(2, '0') + '-' +
      String(weekLimit.getDate()).padStart(2, '0');
    var deadlinesSoon = orders.filter(function (o) {
      return o.deadline && o.deadline <= weekLimitISO &&
        o.status !== 'Delivered' && o.status !== 'Cancelled';
    }).length;
    var recentOrders = sortOrdersNewestFirst(orders).slice(0, 5);

    var dealsHtml = deals.length
      ? '<ul class="mini-list">' + deals.slice(0, 3).map(function (d) {
          return '<li><span class="mini-title">' + esc(d.title) + '</span>' + dealBadge(d.status) +
            (d.date ? '<div class="mini-meta">' + esc(formatDate(d.date)) + '</div>' : '') + '</li>';
        }).join('') + '</ul>'
      : '<p class="empty-note">No deals right now.</p>';

    var annHtml = announcements.length
      ? '<ul class="mini-list">' + announcements.map(function (a) {
          return '<li><div class="mini-meta">' + esc(formatDate(a.date)) + '</div>' + esc(a.text) + '</li>';
        }).join('') + '</ul>'
      : '<p class="empty-note">No announcements yet.</p>';

    var recentOrdersHtml = recentOrders.length
      ? '<ul class="mini-list">' + recentOrders.map(function (o) {
          return '<li><span class="mono">' + esc(o.code) + '</span> <span class="mini-title">' + esc(o.customerName) + '</span>' +
            orderBadge(o.status) +
            '<div class="mini-meta">' + esc(o.serviceType) +
            (o.deadline ? ' · deadline ' + esc(formatDate(o.deadline)) : '') + '</div></li>';
        }).join('') + '</ul>'
      : '<p class="empty-note">No orders yet — take the first one in the Orders tab.</p>';

    $('overviewContent').innerHTML =
      '<div class="welcome">' +
        '<h2>Assalamu alaikum, ' + esc(state.dept.label) + '</h2>' +
        '<p>Here is your department at a glance. Signed in as <span class="mono">' + esc(state.dept.email) + '</span>.</p>' +
      '</div>' +

      '<div class="stat-grid">' +
        '<div class="card stat-card stat-in"><div class="stat-number">' + inCount + '</div><div class="stat-label">Items in stock</div></div>' +
        '<div class="card stat-card stat-out"><div class="stat-number">' + outCount + '</div><div class="stat-label">Items out of stock</div></div>' +
        '<div class="card stat-card"><div class="stat-number">' + totalUnits + '</div><div class="stat-label">Total units available</div></div>' +
        '<div class="card stat-card stat-deals"><div class="stat-number">' + deals.length + '</div><div class="stat-label">Deals live / coming up</div></div>' +
      '</div>' +

      '<div class="stat-grid">' +
        '<div class="card stat-card stat-deals"><div class="stat-number">' + newOrders + '</div><div class="stat-label">New orders</div></div>' +
        '<div class="card stat-card stat-in"><div class="stat-number">' + inProgressOrders + '</div><div class="stat-label">Orders in progress</div></div>' +
        '<div class="card stat-card"><div class="stat-number">' + deliveredOrders + '</div><div class="stat-label">Orders delivered</div></div>' +
        '<div class="card stat-card stat-out"><div class="stat-number">' + deadlinesSoon + '</div><div class="stat-label">Deadlines within 7 days</div></div>' +
      '</div>' +

      '<div class="overview-grid">' +
        '<div class="card"><h3>Recent orders</h3>' + recentOrdersHtml + '</div>' +
        '<div class="card"><h3>Deals coming up</h3>' + dealsHtml + '</div>' +
        '<div class="card"><h3>Latest announcements</h3>' + annHtml + '</div>' +
        '<div class="card"><h3>Quick links</h3><div class="quick-links">' +
          '<a href="https://al-islam-md.netlify.app" target="_blank" rel="noopener">Main website <span class="ql-host">al-islam-md.netlify.app</span></a>' +
          '<a href="https://al-quran-al-ghani.vercel.app" target="_blank" rel="noopener">Al-Quran Al Ghani <span class="ql-host">al-quran-al-ghani.vercel.app</span></a>' +
          '<a href="https://www.muslimcareer.com/sponsors/al-islam-md" target="_blank" rel="noopener">MuslimCareer profile <span class="ql-host">muslimcareer.com</span></a>' +
          '<a href="https://business.google.com" target="_blank" rel="noopener">Google Business Profile <span class="ql-host">business.google.com</span></a>' +
        '</div></div>' +
      '</div>';
  }

  /* ---------------- Website Preview ---------------- */

  /* The business website sends X-Frame-Options: SAMEORIGIN, so it
     cannot be embedded in an iframe — it is shown as a fresh
     screenshot (thum.io) instead. Al-Quran Al Ghani has no frame
     block, so it gets a real live iframe you can click around in. */
  var PREVIEW_SITES = {
    business: {
      label: 'Business Website',
      url: 'https://al-islam-md.netlify.app',
      kind: 'screenshot',
      note: 'The business website blocks embedding, so this is a fresh screenshot preview. Open the live website to click around and accept things there.'
    },
    quran: {
      label: 'Al-Quran Al Ghani',
      url: 'https://al-quran-al-ghani.vercel.app',
      kind: 'iframe',
      note: 'This is the real live website embedded — you can scroll and click around inside it. Use “Open live website” for the full-screen version.'
    }
  };

  function previewScreenshotUrl() {
    var width = state.preview.device === 'phone' ? 400 : 1200;
    return 'https://image.thum.io/get/width/' + width + '/' +
      PREVIEW_SITES.business.url + '?fresh=' + state.preview.bust;
  }

  function setPreviewLoading(loading) {
    $('previewLoading').hidden = !loading;
    if (loading) $('previewError').hidden = true;
  }

  function renderPreview() {
    var site = PREVIEW_SITES[state.preview.site];
    var isPhone = state.preview.device === 'phone';

    document.querySelectorAll('[data-preview-site]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-preview-site') === state.preview.site);
    });
    document.querySelectorAll('[data-preview-device]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-preview-device') === state.preview.device);
    });

    $('previewUrl').textContent = site.url.replace('https://', '');
    $('previewOpenLive').href = site.url;
    $('previewNote').textContent = site.note;
    $('previewStage').classList.toggle('is-phone', isPhone);

    var shot = $('previewShot');
    var frame = $('previewFrame');

    if (site.kind === 'screenshot') {
      frame.hidden = true;
      shot.hidden = false;
      var shotKey = state.preview.device + ':' + state.preview.bust;
      if (state.preview.shotKey !== shotKey) {
        state.preview.shotKey = shotKey;
        setPreviewLoading(true);
        shot.src = previewScreenshotUrl();
      }
    } else {
      shot.hidden = true;
      frame.hidden = false;
      if (state.preview.frameKey !== site.url) {
        state.preview.frameKey = site.url;
        setPreviewLoading(true);
        frame.src = site.url;
      } else {
        setPreviewLoading(false);
      }
    }
  }

  function refreshPreview() {
    if (state.preview.site === 'business') {
      state.preview.bust += 1; // new cache-buster -> thum.io re-captures
    } else {
      state.preview.frameKey = ''; // force iframe reload
    }
    renderPreview();
  }

  /* ---------------- Stock ---------------- */

  function renderStock() {
    if (!state.dept) return;
    var items = getStock(state.dept.email);
    var search = state.stockSearch.trim().toLowerCase();

    var visible = items.filter(function (item) {
      if (state.stockFilter !== 'all' && effectiveStatus(item) !== state.stockFilter) return false;
      if (search && (item.name + ' ' + item.note).toLowerCase().indexOf(search) === -1) return false;
      return true;
    });

    if (!visible.length) {
      $('stockList').innerHTML = '<div class="card"><p class="empty-note">' +
        (items.length ? 'No items match your search/filter.' : 'No stock items yet — add your first one above.') +
        '</p></div>';
    } else {
      $('stockList').innerHTML = visible.map(function (item) {
        var status = effectiveStatus(item);
        var confirmKey = 'stock:' + item.id;
        var confirming = !!state.confirmDelete[confirmKey];
        return '<div class="card stock-item" data-id="' + esc(item.id) + '">' +
          '<div class="stock-main">' +
            '<span class="stock-name">' + esc(item.name) + '</span>' + statusBadge(status) +
            (item.note ? '<div class="stock-note">' + esc(item.note) + '</div>' : '') +
          '</div>' +
          '<div>' +
            '<div class="qty-controls">' +
              '<button type="button" class="btn btn-ghost qty-btn" data-action="dec" aria-label="Decrease quantity of ' + esc(item.name) + '">−</button>' +
              '<span class="qty-value">' + item.quantity + '</span>' +
              '<button type="button" class="btn btn-ghost qty-btn" data-action="inc" aria-label="Increase quantity of ' + esc(item.name) + '">+</button>' +
            '</div>' +
            '<div class="qty-label">quantity</div>' +
          '</div>' +
          '<div class="stock-actions">' +
            '<button type="button" class="btn btn-ghost btn-small" data-action="toggle">' +
              (status === 'in' ? 'Mark out of stock' : 'Mark in stock') + '</button>' +
            '<button type="button" class="btn btn-ghost btn-small" data-action="edit">Edit</button>' +
            '<button type="button" class="btn btn-danger btn-small' + (confirming ? ' is-confirming' : '') + '" data-action="delete">' +
              (confirming ? 'Sure? Delete' : 'Delete') + '</button>' +
          '</div>' +
        '</div>';
      }).join('');
    }

    renderAllDepartments();
  }

  function renderAllDepartments() {
    var wrap = $('allDepartmentsWrap');
    if (!isOwner()) { wrap.hidden = true; return; }
    wrap.hidden = false;

    $('allDepartmentsList').innerHTML = departments.map(function (dept) {
      var items = getStock(dept.email);
      var inCount = items.filter(function (i) { return effectiveStatus(i) === 'in'; }).length;
      var outCount = items.length - inCount;
      var rows = items.length
        ? '<ul>' + items.map(function (item) {
            return '<li><span>' + esc(item.name) + statusBadge(effectiveStatus(item)) + '</span>' +
              '<span class="sum-qty">× ' + item.quantity + '</span></li>';
          }).join('') + '</ul>'
        : '<p class="empty-note">No stock items.</p>';
      return '<div class="card dept-summary">' +
        '<div class="dept-summary-head"><h4>' + esc(dept.label) + '</h4>' +
        '<span class="dept-summary-counts">' + inCount + ' in stock · ' + outCount + ' out of stock</span></div>' +
        rows + '</div>';
    }).join('');
  }

  function resetStockForm() {
    state.editingStockId = null;
    $('stockForm').reset();
    $('stockQty').value = '1';
    $('stockStatus').value = 'in';
    $('stockFormTitle').textContent = 'Add an item';
    $('stockSubmitBtn').textContent = 'Add item';
    $('stockCancelEdit').hidden = true;
    $('stockError').hidden = true;
  }

  function onStockSubmit(event) {
    event.preventDefault();
    if (!state.dept) return;
    var name = $('stockName').value.trim();
    var qty = parseInt($('stockQty').value, 10);
    var status = $('stockStatus').value === 'out' ? 'out' : 'in';
    var note = $('stockNote').value.trim();

    if (!name) {
      $('stockError').textContent = 'Please give the item a name.';
      $('stockError').hidden = false;
      return;
    }
    if (isNaN(qty) || qty < 0) qty = 0;
    if (qty === 0) status = 'out';

    var items = getStock(state.dept.email);
    if (state.editingStockId) {
      items.forEach(function (item) {
        if (item.id === state.editingStockId) {
          item.name = name; item.quantity = qty; item.status = status; item.note = note;
        }
      });
    } else {
      items.push({ id: uid(), name: name, quantity: qty, status: status, note: note });
    }
    saveStock(state.dept.email, items);
    resetStockForm();
    renderStock();
  }

  function onStockListClick(event) {
    var button = event.target.closest ? event.target.closest('button[data-action]') : null;
    if (!button || !state.dept) return;
    var row = button.closest('.stock-item');
    if (!row) return;
    var id = row.getAttribute('data-id');
    var action = button.getAttribute('data-action');
    var items = getStock(state.dept.email);
    var item = null;
    items.forEach(function (i) { if (i.id === id) item = i; });
    if (!item) return;

    if (action === 'inc') {
      item.quantity += 1;
      if (item.quantity > 0 && item.status === 'out' && item.quantity === 1) item.status = 'in';
      saveStock(state.dept.email, items);
      renderStock();
    } else if (action === 'dec') {
      item.quantity = Math.max(0, item.quantity - 1);
      if (item.quantity === 0) item.status = 'out';
      saveStock(state.dept.email, items);
      renderStock();
    } else if (action === 'toggle') {
      if (effectiveStatus(item) === 'in') {
        item.status = 'out';
      } else {
        item.status = 'in';
        if (item.quantity === 0) item.quantity = 1;
      }
      saveStock(state.dept.email, items);
      renderStock();
    } else if (action === 'edit') {
      state.editingStockId = item.id;
      $('stockName').value = item.name;
      $('stockQty').value = String(item.quantity);
      $('stockStatus').value = effectiveStatus(item);
      $('stockNote').value = item.note || '';
      $('stockFormTitle').textContent = 'Edit item';
      $('stockSubmitBtn').textContent = 'Save changes';
      $('stockCancelEdit').hidden = false;
      $('stockName').focus();
    } else if (action === 'delete') {
      var key = 'stock:' + item.id;
      if (!state.confirmDelete[key]) {
        state.confirmDelete[key] = true;
        renderStock();
        return;
      }
      delete state.confirmDelete[key];
      items = items.filter(function (i) { return i.id !== item.id; });
      saveStock(state.dept.email, items);
      if (state.editingStockId === item.id) resetStockForm();
      renderStock();
    }
  }

  /* ---------------- Deals ---------------- */

  function renderDeals() {
    $('dealFormWrap').hidden = !isOwner();
    var deals = getDeals();
    if (!deals.length) {
      $('dealsList').innerHTML = '<div class="card"><p class="empty-note">No deals yet.</p></div>';
      return;
    }
    $('dealsList').innerHTML = deals.map(function (deal) {
      var confirmKey = 'deal:' + deal.id;
      var confirming = !!state.confirmDelete[confirmKey];
      var ownerButtons = isOwner()
        ? '<button type="button" class="btn btn-ghost btn-small" data-action="edit-deal">Edit</button>' +
          '<button type="button" class="btn btn-danger btn-small' + (confirming ? ' is-confirming' : '') + '" data-action="delete-deal">' +
          (confirming ? 'Sure? Delete' : 'Delete') + '</button>'
        : '';
      var linkButton = deal.link
        ? '<a class="btn btn-primary btn-small" href="' + esc(deal.link) + '" target="_blank" rel="noopener">' +
          esc(deal.buttonLabel || 'Learn more') + '</a>'
        : '';
      return '<article class="card deal-card" data-id="' + esc(deal.id) + '">' +
        '<h3>' + esc(deal.title) + dealBadge(deal.status) + '</h3>' +
        (deal.date ? '<p class="deal-date">' + esc(formatDate(deal.date)) + '</p>' : '') +
        '<p class="deal-desc">' + esc(deal.description) + '</p>' +
        '<div class="deal-actions">' + linkButton + ownerButtons + '</div>' +
      '</article>';
    }).join('');
  }

  function resetDealForm() {
    state.editingDealId = null;
    $('dealForm').reset();
    $('dealStatus').value = 'Live';
    $('dealFormTitle').textContent = 'Add a deal';
    $('dealSubmitBtn').textContent = 'Add deal';
    $('dealCancelEdit').hidden = true;
    $('dealError').hidden = true;
  }

  function onDealSubmit(event) {
    event.preventDefault();
    if (!isOwner()) return;
    var title = $('dealTitle').value.trim();
    if (!title) {
      $('dealError').textContent = 'Please give the deal a title.';
      $('dealError').hidden = false;
      return;
    }
    var data = {
      title: title,
      description: $('dealDesc').value.trim(),
      status: $('dealStatus').value,
      date: $('dealDate').value || '',
      link: $('dealLink').value.trim(),
      buttonLabel: $('dealButton').value.trim() || 'Learn more'
    };
    var deals = getDeals();
    if (state.editingDealId) {
      deals.forEach(function (deal) {
        if (deal.id === state.editingDealId) {
          Object.keys(data).forEach(function (k) { deal[k] = data[k]; });
        }
      });
    } else {
      data.id = uid();
      deals.unshift(data);
    }
    saveDeals(deals);
    resetDealForm();
    renderDeals();
  }

  function onDealsClick(event) {
    var button = event.target.closest ? event.target.closest('button[data-action]') : null;
    if (!button || !isOwner()) return;
    var card = button.closest('.deal-card');
    if (!card) return;
    var id = card.getAttribute('data-id');
    var action = button.getAttribute('data-action');
    var deals = getDeals();
    var deal = null;
    deals.forEach(function (d) { if (d.id === id) deal = d; });
    if (!deal) return;

    if (action === 'edit-deal') {
      state.editingDealId = deal.id;
      $('dealTitle').value = deal.title || '';
      $('dealDesc').value = deal.description || '';
      $('dealStatus').value = deal.status || 'Live';
      $('dealDate').value = deal.date || '';
      $('dealLink').value = deal.link || '';
      $('dealButton').value = deal.buttonLabel || '';
      $('dealFormTitle').textContent = 'Edit deal';
      $('dealSubmitBtn').textContent = 'Save changes';
      $('dealCancelEdit').hidden = false;
      $('dealTitle').focus();
    } else if (action === 'delete-deal') {
      var key = 'deal:' + deal.id;
      if (!state.confirmDelete[key]) {
        state.confirmDelete[key] = true;
        renderDeals();
        return;
      }
      delete state.confirmDelete[key];
      deals = deals.filter(function (d) { return d.id !== deal.id; });
      saveDeals(deals);
      if (state.editingDealId === deal.id) resetDealForm();
      renderDeals();
    }
  }

  /* ---------------- Announcements ---------------- */

  function renderAnnouncements() {
    $('announceFormWrap').hidden = !isOwner();
    var list = getAnnouncements();
    if (!list.length) {
      $('announcementsList').innerHTML = '<div class="card"><p class="empty-note">No announcements yet.</p></div>';
      return;
    }
    $('announcementsList').innerHTML = list.map(function (ann) {
      var confirmKey = 'ann:' + ann.id;
      var confirming = !!state.confirmDelete[confirmKey];
      var deleteBtn = isOwner()
        ? '<button type="button" class="btn btn-danger btn-small' + (confirming ? ' is-confirming' : '') + '" data-action="delete-ann">' +
          (confirming ? 'Sure? Delete' : 'Delete') + '</button>'
        : '';
      return '<article class="card announcement" data-id="' + esc(ann.id) + '">' +
        '<div class="announcement-head"><span class="announcement-date">' + esc(formatDate(ann.date)) + '</span>' + deleteBtn + '</div>' +
        '<p>' + esc(ann.text) + '</p>' +
      '</article>';
    }).join('');
  }

  function onAnnounceSubmit(event) {
    event.preventDefault();
    if (!isOwner()) return;
    var text = $('announceText').value.trim();
    if (!text) {
      $('announceError').textContent = 'Please write the announcement first.';
      $('announceError').hidden = false;
      return;
    }
    var list = getAnnouncements();
    list.unshift({ id: uid(), date: todayISO(), text: text });
    saveAnnouncements(list);
    $('announceForm').reset();
    $('announceError').hidden = true;
    renderAnnouncements();
  }

  function onAnnouncementsClick(event) {
    var button = event.target.closest ? event.target.closest('button[data-action="delete-ann"]') : null;
    if (!button || !isOwner()) return;
    var card = button.closest('.announcement');
    if (!card) return;
    var id = card.getAttribute('data-id');
    var key = 'ann:' + id;
    if (!state.confirmDelete[key]) {
      state.confirmDelete[key] = true;
      renderAnnouncements();
      return;
    }
    delete state.confirmDelete[key];
    var list = getAnnouncements().filter(function (a) { return a.id !== id; });
    saveAnnouncements(list);
    renderAnnouncements();
  }

  /* ---------------- Orders ---------------- */

  function orderBadge(status) {
    var cls = {
      'New': 'badge-order-new',
      'In Progress': 'badge-order-progress',
      'In Review': 'badge-order-review',
      'Delivered': 'badge-order-delivered',
      'Cancelled': 'badge-order-cancelled'
    }[status] || 'badge-order-new';
    return '<span class="badge ' + cls + '">' + esc(status) + '</span>';
  }

  function deptLabel(email) {
    var dept = findDept(email);
    return dept ? dept.label : email;
  }

  /* ---------------- Service chooser ---------------- */

  function renderServiceChooser() {
    var wrap = $('orderServices');
    if (!wrap) return;
    wrap.innerHTML = serviceCatalog.map(function (service, i) {
      return '<label class="service-option">' +
        '<input type="checkbox" data-service-index="' + i + '">' +
        '<span class="service-option-main">' +
          '<span class="service-option-name">' + esc(service.name) + '</span>' +
          (service.description ? '<span class="service-option-desc">' + esc(service.description) + '</span>' : '') +
        '</span>' +
        '<span class="service-option-price">' + esc(servicePriceLabel(service)) + '</span>' +
      '</label>';
    }).join('');
    updateServiceTotal(false);
  }

  function selectedServices() {
    var chosen = [];
    document.querySelectorAll('#orderServices input[data-service-index]').forEach(function (box) {
      if (!box.checked) return;
      var service = serviceCatalog[parseInt(box.getAttribute('data-service-index'), 10)];
      if (service) chosen.push({ name: service.name, price: parseFloat(service.price) || 0 });
    });
    return chosen;
  }

  function servicesTotal(services) {
    return (services || []).reduce(function (sum, s) { return sum + (parseFloat(s.price) || 0); }, 0);
  }

  // Refresh the total line; when fillAmount is true (employee ticked a
  // service), also auto-fill the Total/Budget field. The field stays
  // editable by hand afterwards.
  function updateServiceTotal(fillAmount) {
    var chosen = selectedServices();
    var total = servicesTotal(chosen);
    var el = $('orderServicesTotal');
    if (el) {
      el.textContent = chosen.length
        ? chosen.length + (chosen.length === 1 ? ' service' : ' services') + ' chosen · Total ' + fmtMoney(total)
        : 'No services chosen yet — tick what the customer needs and the total fills in below.';
    }
    if (fillAmount && chosen.length) $('orderAmount').value = String(total);
    return chosen;
  }

  function setSelectedServices(services) {
    var names = (services || []).map(function (s) { return s.name; });
    document.querySelectorAll('#orderServices input[data-service-index]').forEach(function (box) {
      var service = serviceCatalog[parseInt(box.getAttribute('data-service-index'), 10)];
      box.checked = !!service && names.indexOf(service.name) !== -1;
    });
    updateServiceTotal(false);
  }

  /* ---------------- Signature pads ----------------
     Canvas pads signed with finger/mouse (pointer events).
     Stored on the order as PNG data URLs in localStorage.
     padState tracks: ink = drawn since load, existing = the
     signature already saved on the order being edited. */

  var padState = {
    customer: { ink: false, existing: '', drawing: false, lastX: 0, lastY: 0 },
    seller: { ink: false, existing: '', drawing: false, lastX: 0, lastY: 0 }
  };

  function padCanvas(key) { return $(key + 'SignaturePad'); }

  function padContext(key) {
    var canvas = padCanvas(key);
    if (!canvas || !canvas.getContext) return null;
    try { return canvas.getContext('2d'); } catch (e) { return null; }
  }

  function clearPadCanvas(key) {
    var canvas = padCanvas(key);
    var ctx = padContext(key);
    if (canvas && ctx && ctx.clearRect) {
      try { ctx.clearRect(0, 0, canvas.width, canvas.height); } catch (e) { /* ignore */ }
    }
  }

  function clearSignature(key) {
    padState[key].ink = false;
    padState[key].existing = '';
    padState[key].drawing = false;
    clearPadCanvas(key);
  }

  // Load a saved signature into the pad (when editing an order).
  // It stays as "existing" so saving without touching the pad
  // keeps it; drawing on top replaces it with the new canvas.
  function loadSignature(key, dataUrl) {
    clearPadCanvas(key);
    padState[key].ink = false;
    padState[key].drawing = false;
    padState[key].existing = (typeof dataUrl === 'string' && dataUrl.indexOf('data:image/') === 0) ? dataUrl : '';
    if (!padState[key].existing) return;
    var canvas = padCanvas(key);
    var ctx = padContext(key);
    if (!canvas || !ctx || typeof window.Image !== 'function') return;
    var img = new window.Image();
    img.onload = function () {
      try { ctx.drawImage(img, 0, 0, canvas.width, canvas.height); } catch (e) { /* ignore */ }
    };
    img.src = padState[key].existing;
  }

  function getSignatureData(key) {
    if (!padState[key].ink) return padState[key].existing || '';
    var canvas = padCanvas(key);
    if (canvas && canvas.toDataURL) {
      try {
        var url = canvas.toDataURL('image/png');
        if (typeof url === 'string' && url.indexOf('data:image/') === 0) return url;
      } catch (e) { /* canvas unsupported (tests) — fall through */ }
    }
    return padState[key].existing || '';
  }

  function padPoint(canvas, event) {
    var rect = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : { left: 0, top: 0, width: canvas.width, height: canvas.height };
    var scaleX = rect.width ? canvas.width / rect.width : 1;
    var scaleY = rect.height ? canvas.height / rect.height : 1;
    return {
      x: ((event.clientX || 0) - rect.left) * scaleX,
      y: ((event.clientY || 0) - rect.top) * scaleY
    };
  }

  function initSignaturePad(key) {
    var canvas = padCanvas(key);
    if (!canvas || !canvas.addEventListener) return;
    canvas.addEventListener('pointerdown', function (event) {
      var point = padPoint(canvas, event);
      padState[key].drawing = true;
      padState[key].ink = true;
      padState[key].lastX = point.x;
      padState[key].lastY = point.y;
      var ctx = padContext(key);
      if (ctx) {
        ctx.strokeStyle = '#10231a';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(point.x, point.y);
        ctx.lineTo(point.x + 0.1, point.y + 0.1);
        ctx.stroke();
      }
      if (event.preventDefault) event.preventDefault();
    });
    canvas.addEventListener('pointermove', function (event) {
      if (!padState[key].drawing) return;
      var point = padPoint(canvas, event);
      var ctx = padContext(key);
      if (ctx) {
        ctx.strokeStyle = '#10231a';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(padState[key].lastX, padState[key].lastY);
        ctx.lineTo(point.x, point.y);
        ctx.stroke();
      }
      padState[key].lastX = point.x;
      padState[key].lastY = point.y;
      if (event.preventDefault) event.preventDefault();
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (type) {
      canvas.addEventListener(type, function () { padState[key].drawing = false; });
    });
  }

  function renderOrders() {
    if (!state.dept) return;
    var orders = sortOrdersNewestFirst(getOrders());
    var search = state.orderSearch.trim().toLowerCase();

    var visible = orders.filter(function (order) {
      if (state.orderStatusFilter !== 'all' && order.status !== state.orderStatusFilter) return false;
      if (state.orderDeptFilter === 'mine' && order.department !== state.dept.email) return false;
      if (state.orderDeptFilter !== 'all' && state.orderDeptFilter !== 'mine' &&
          order.department !== state.orderDeptFilter) return false;
      if (search) {
        var haystack = [order.code, order.customerName, order.customerEmail,
          order.serviceType, order.packageText, order.soldBy,
          (order.services || []).map(function (s) { return s.name; }).join(' ')
        ].join(' ').toLowerCase();
        if (haystack.indexOf(search) === -1) return false;
      }
      return true;
    });

    if (!visible.length) {
      $('ordersList').innerHTML = '<div class="card"><p class="empty-note">' +
        (orders.length ? 'No orders match your search/filters.' : 'No orders yet — take the first one above.') +
        '</p></div>';
      return;
    }

    $('ordersList').innerHTML = visible.map(function (order) {
      var confirmKey = 'order:' + order.id;
      var confirming = !!state.confirmDelete[confirmKey];
      var expanded = !!state.expandedOrders[order.id];

      var statusOptions = ORDER_STATUSES.map(function (status) {
        return '<option value="' + esc(status) + '"' +
          (status === order.status ? ' selected' : '') + '>' + esc(status) + '</option>';
      }).join('');

      var metaBits = [esc(order.serviceType)];
      if (order.packageText) metaBits.push(esc(order.packageText));
      if (order.amount !== '' && order.amount != null) metaBits.push('$' + esc(order.amount));
      if (order.soldBy) metaBits.push('Sold by ' + esc(order.soldBy));
      if (order.deadline) metaBits.push('Deadline ' + esc(formatDate(order.deadline)));
      metaBits.push('Assigned: ' + esc(deptLabel(order.department)));
      if (order.createdDate) metaBits.push('Created ' + esc(formatDate(order.createdDate)));

      var checklistHtml = CHECKLIST_ITEMS.map(function (item) {
        return '<label><input type="checkbox" data-checklist="' + item.key + '"' +
          (order.checklist[item.key] ? ' checked' : '') + '> ' + esc(item.label) + '</label>';
      }).join('');

      return '<article class="card order-card" data-id="' + esc(order.id) + '">' +
        '<div class="order-head">' +
          '<div>' +
            '<span class="order-code">' + esc(order.code) + '</span>' + orderBadge(order.status) +
            '<div class="order-customer">' + esc(order.customerName) + '</div>' +
            '<div class="order-meta">' + metaBits.join(' · ') + '</div>' +
            '<div class="order-meta"><span class="mono">' + esc(order.customerEmail) + '</span>' +
              (order.customerPhone ? ' · ' + esc(order.customerPhone) : '') + '</div>' +
            ((order.services && order.services.length)
              ? '<div class="order-services">🧾 ' + order.services.map(function (s) {
                  return esc(s.name) + ' (' + esc(fmtMoney(s.price)) + ')';
                }).join(' · ') + '</div>'
              : '') +
            ((order.customerSignature || order.sellerSignature)
              ? '<div class="order-meta">✍️ Signed' +
                (order.customerSignature ? ' by customer' : '') +
                (order.customerSignature && order.sellerSignature ? ' + seller' : (order.sellerSignature ? ' by seller' : '')) +
                '</div>'
              : '') +
          '</div>' +
          '<div class="order-actions">' +
            '<label class="sr-only" for="order-status-' + esc(order.id) + '">Order status</label>' +
            '<select id="order-status-' + esc(order.id) + '" class="status-select" data-action="status">' + statusOptions + '</select>' +
            '<button type="button" class="btn btn-ghost btn-small" data-action="details" aria-expanded="' + (expanded ? 'true' : 'false') + '">' +
              (expanded ? 'Hide details' : 'Details') + '</button>' +
            '<button type="button" class="btn btn-ghost btn-small" data-action="deal-sheet">🖨 Preview / Print deal</button>' +
            '<button type="button" class="btn btn-ghost btn-small" data-action="edit-order">Edit</button>' +
            '<button type="button" class="btn btn-danger btn-small' + (confirming ? ' is-confirming' : '') + '" data-action="delete-order">' +
              (confirming ? 'Sure? Delete' : 'Delete') + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="order-detail"' + (expanded ? '' : ' hidden') + '>' +
          '<h4>Extra Notes — what the customer wants</h4>' +
          '<p class="detail-hint">Everything the customer asked for, in their words where possible.</p>' +
          '<textarea class="order-notes" rows="4" placeholder="e.g. Customer wants prayer times on the home page and a donations page…">' +
            esc(order.notes) + '</textarea>' +
          '<h4>Exact Website Design</h4>' +
          '<p class="detail-hint">Colors, pages needed, features, reference/example websites, logo &amp; branding notes, exact layout wishes.</p>' +
          '<textarea class="order-design" rows="5" placeholder="e.g. Colors: emerald + gold. Pages: Home, About, Services, Contact. Reference: al-quran-al-ghani.vercel.app. Logo: gold crescent, they will send the file…">' +
            esc(order.designBrief) + '</textarea>' +
          '<h4>Design checklist</h4>' +
          '<div class="checklist">' + checklistHtml + '</div>' +
          '<div class="form-actions">' +
            '<button type="button" class="btn btn-primary btn-small" data-action="save-notes">Save notes &amp; design</button>' +
            '<span class="saved-note" hidden>Saved ✓</span>' +
          '</div>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  /* Copy any unsaved notes/design text from open detail panels into
     the data before a re-render, so typing is never lost. */
  function syncOrderNotesFromDom(orders) {
    document.querySelectorAll('.order-card').forEach(function (card) {
      var id = card.getAttribute('data-id');
      var notesEl = card.querySelector('.order-notes');
      var designEl = card.querySelector('.order-design');
      orders.forEach(function (order) {
        if (order.id === id) {
          if (notesEl) order.notes = notesEl.value;
          if (designEl) order.designBrief = designEl.value;
          card.querySelectorAll('[data-checklist]').forEach(function (box) {
            order.checklist[box.getAttribute('data-checklist')] = box.checked;
          });
        }
      });
    });
  }

  function resetOrderForm() {
    state.editingOrderId = null;
    var form = $('orderForm');
    if (form) form.reset();
    $('orderStatus').value = 'New';
    if (state.dept) $('orderDept').value = state.dept.email;
    setSelectedServices([]);
    clearSignature('customer');
    clearSignature('seller');
    if (state.dept && $('orderSoldBy')) $('orderSoldBy').value = state.dept.label;
    $('orderFormTitle').textContent = 'Take a new order';
    $('orderSubmitBtn').textContent = 'Add order';
    $('orderCancelEdit').hidden = true;
    $('orderError').hidden = true;
  }

  function onOrderSubmit(event) {
    event.preventDefault();
    if (!state.dept) return;
    var name = $('orderCustomerName').value.trim();
    var email = $('orderCustomerEmail').value.trim();
    if (!name || !email) {
      $('orderError').textContent = 'Please add the customer’s name and email.';
      $('orderError').hidden = false;
      return;
    }
    var amountRaw = $('orderAmount').value.trim();
    var data = {
      customerName: name,
      customerEmail: email,
      customerPhone: $('orderCustomerPhone').value.trim(),
      serviceType: $('orderService').value,
      services: selectedServices(),
      packageText: $('orderPackage').value.trim(),
      amount: amountRaw === '' ? '' : Math.max(0, parseFloat(amountRaw) || 0),
      deadline: $('orderDeadline').value || '',
      status: $('orderStatus').value,
      department: $('orderDept').value || state.dept.email,
      soldBy: $('orderSoldBy') ? $('orderSoldBy').value.trim() : '',
      customerSignature: getSignatureData('customer'),
      sellerSignature: getSignatureData('seller')
    };

    var orders = getOrders();
    syncOrderNotesFromDom(orders);
    if (state.editingOrderId) {
      orders.forEach(function (order) {
        if (order.id === state.editingOrderId) {
          Object.keys(data).forEach(function (k) { order[k] = data[k]; });
        }
      });
    } else {
      data.id = uid();
      data.code = nextOrderCode();
      data.createdDate = todayISO();
      data.notes = '';
      data.designBrief = '';
      data.checklist = emptyChecklist();
      orders.push(data);
      state.expandedOrders[data.id] = true; // open details so notes can be written right away
    }
    saveOrders(orders);
    resetOrderForm();
    renderOrders();
  }

  function onOrdersClick(event) {
    var button = event.target.closest ? event.target.closest('button[data-action]') : null;
    if (!button || !state.dept) return;
    var card = button.closest('.order-card');
    if (!card) return;
    var id = card.getAttribute('data-id');
    var action = button.getAttribute('data-action');
    var orders = getOrders();
    var order = null;
    orders.forEach(function (o) { if (o.id === id) order = o; });
    if (!order) return;

    if (action === 'deal-sheet') {
      syncOrderNotesFromDom(orders);
      saveOrders(orders);
      openDealSheet(order);
    } else if (action === 'details') {
      syncOrderNotesFromDom(orders);
      saveOrders(orders);
      state.expandedOrders[id] = !state.expandedOrders[id];
      renderOrders();
    } else if (action === 'save-notes') {
      syncOrderNotesFromDom(orders);
      saveOrders(orders);
      var saved = card.querySelector('.saved-note');
      if (saved) saved.hidden = false;
    } else if (action === 'edit-order') {
      state.editingOrderId = order.id;
      $('orderCustomerName').value = order.customerName || '';
      $('orderCustomerEmail').value = order.customerEmail || '';
      $('orderCustomerPhone').value = order.customerPhone || '';
      $('orderService').value = order.serviceType || 'Custom Website';
      $('orderPackage').value = order.packageText || '';
      $('orderAmount').value = order.amount === '' || order.amount == null ? '' : String(order.amount);
      $('orderDeadline').value = order.deadline || '';
      $('orderStatus').value = order.status || 'New';
      $('orderDept').value = order.department || state.dept.email;
      setSelectedServices(order.services || []);
      if ($('orderSoldBy')) $('orderSoldBy').value = order.soldBy || '';
      loadSignature('customer', order.customerSignature || '');
      loadSignature('seller', order.sellerSignature || '');
      $('orderFormTitle').textContent = 'Edit order ' + order.code;
      $('orderSubmitBtn').textContent = 'Save changes';
      $('orderCancelEdit').hidden = false;
      $('orderCustomerName').focus();
    } else if (action === 'delete-order') {
      var key = 'order:' + order.id;
      if (!state.confirmDelete[key]) {
        syncOrderNotesFromDom(orders);
        saveOrders(orders);
        state.confirmDelete[key] = true;
        renderOrders();
        return;
      }
      delete state.confirmDelete[key];
      delete state.expandedOrders[order.id];
      orders = orders.filter(function (o) { return o.id !== order.id; });
      saveOrders(orders);
      if (state.editingOrderId === order.id) resetOrderForm();
      renderOrders();
    }
  }

  function onOrdersChange(event) {
    if (!state.dept) return;
    var card = event.target.closest ? event.target.closest('.order-card') : null;
    if (!card) return;
    var id = card.getAttribute('data-id');
    var orders = getOrders();
    var order = null;
    orders.forEach(function (o) { if (o.id === id) order = o; });
    if (!order) return;

    if (event.target.getAttribute('data-action') === 'status') {
      syncOrderNotesFromDom(orders);
      order.status = event.target.value;
      saveOrders(orders);
      renderOrders();
    } else if (event.target.hasAttribute('data-checklist')) {
      // Checklist saves immediately, without re-rendering (keeps typed notes).
      order.checklist[event.target.getAttribute('data-checklist')] = event.target.checked;
      saveOrders(orders);
    }
  }

  /* ---------------- Printable deal sheet ---------------- */

  function signatureBlockHtml(title, name, dataUrl) {
    var hasSig = typeof dataUrl === 'string' && dataUrl.indexOf('data:image/') === 0;
    return '<div class="deal-sign">' +
      '<h3>' + esc(title) + '</h3>' +
      (hasSig
        ? '<img class="deal-sign-img" alt="' + esc(title) + '" src="' + esc(dataUrl) + '">'
        : '<div class="deal-sign-blank"></div>') +
      '<div class="deal-sign-line"></div>' +
      '<p class="deal-sign-name">' + esc(name || '') + '</p>' +
      '<p class="deal-sign-date">Date: ____________________</p>' +
    '</div>';
  }

  function buildDealSheet(order) {
    var services = Array.isArray(order.services) ? order.services : [];
    var servicesRows;
    if (services.length) {
      servicesRows = services.map(function (s) {
        return '<tr><td>' + esc(s.name) + '</td><td class="deal-num">' + esc(fmtMoney(s.price)) + '</td></tr>';
      }).join('');
    } else {
      // Older orders taken before the service chooser existed.
      servicesRows = '<tr><td>' + esc(order.serviceType || 'Service') +
        (order.packageText ? ' — ' + esc(order.packageText) : '') + '</td>' +
        '<td class="deal-num">' + esc(order.amount === '' || order.amount == null ? '' : fmtMoney(order.amount)) + '</td></tr>';
    }
    var total = (order.amount === '' || order.amount == null)
      ? servicesTotal(services)
      : parseFloat(order.amount) || 0;

    var checklistRows = CHECKLIST_ITEMS.map(function (item) {
      var ticked = !!(order.checklist && order.checklist[item.key]);
      return '<li>' + (ticked ? '☑' : '☐') + ' ' + esc(item.label) + '</li>';
    }).join('');

    return '' +
      '<div class="deal-head">' +
        '<div class="deal-brand"><span class="deal-mark">MD</span>' +
          '<div><p class="deal-company">Al-Islam MD Developing Company</p>' +
          '<p class="deal-tagline">Quran websites · Islamic digital tools · Business websites</p></div>' +
        '</div>' +
        '<div class="deal-head-meta">' +
          '<h2>Order / Deal Sheet</h2>' +
          '<p><strong>' + esc(order.code || '') + '</strong></p>' +
          '<p>' + esc(order.createdDate ? formatDate(order.createdDate) : '') + '</p>' +
          '<p>Status: ' + esc(order.status || 'New') + '</p>' +
        '</div>' +
      '</div>' +

      '<div class="deal-cols">' +
        '<div class="deal-box"><h3>Customer</h3>' +
          '<p><strong>Name:</strong> ' + esc(order.customerName || '') + '</p>' +
          '<p><strong>Email:</strong> ' + esc(order.customerEmail || '') + '</p>' +
          '<p><strong>Phone:</strong> ' + esc(order.customerPhone || '—') + '</p>' +
        '</div>' +
        '<div class="deal-box"><h3>Order details</h3>' +
          '<p><strong>Service type:</strong> ' + esc(order.serviceType || '') + '</p>' +
          (order.packageText ? '<p><strong>Package:</strong> ' + esc(order.packageText) + '</p>' : '') +
          '<p><strong>Deadline:</strong> ' + esc(order.deadline ? formatDate(order.deadline) : '—') + '</p>' +
          '<p><strong>Department:</strong> ' + esc(deptLabel(order.department)) + '</p>' +
          '<p><strong>Sold by:</strong> ' + esc(order.soldBy || '—') + '</p>' +
        '</div>' +
      '</div>' +

      '<h3 class="deal-section">Services</h3>' +
      '<table class="deal-table"><thead><tr><th>Service</th><th class="deal-num">Price</th></tr></thead>' +
      '<tbody>' + servicesRows +
      '<tr class="deal-total-row"><td>Total</td><td class="deal-num">' + esc(fmtMoney(total)) + '</td></tr>' +
      '</tbody></table>' +

      (order.notes ? '<h3 class="deal-section">What the customer wants</h3><p class="deal-text">' + esc(order.notes) + '</p>' : '') +
      (order.designBrief ? '<h3 class="deal-section">Exact website design</h3><p class="deal-text">' + esc(order.designBrief) + '</p>' : '') +

      '<h3 class="deal-section">Design checklist</h3>' +
      '<ul class="deal-checklist">' + checklistRows + '</ul>' +

      '<div class="deal-ai-preview">' +
        '<p class="deal-ai-title">🤖 AI preview — coming soon</p>' +
        '<p>An AI-generated preview of this deal will appear here in a future update.</p>' +
      '</div>' +

      '<div class="deal-signs">' +
        signatureBlockHtml('Customer signature', order.customerName, order.customerSignature) +
        signatureBlockHtml('Seller signature', order.soldBy, order.sellerSignature) +
      '</div>' +

      '<p class="deal-footer">Al-Islam MD Developing Company · al-islam-md.netlify.app · JazakAllah khair for your order!</p>';
  }

  function openDealSheet(order) {
    $('dealSheet').innerHTML = buildDealSheet(order);
    $('dealSheetOverlay').hidden = false;
  }

  function closeDealSheet() {
    $('dealSheetOverlay').hidden = true;
  }

  /* ---------------- Customers ---------------- */

  function renderCustomers() {
    var customers = getCustomers();
    if (!customers.length) {
      $('customersGrid').innerHTML = '<div class="card"><p class="empty-note">No customers yet — they appear here automatically when orders are taken.</p></div>';
      return;
    }
    $('customersGrid').innerHTML = customers.map(function (customer) {
      return '<article class="card dept-card">' +
        '<h3>' + esc(customer.name) + '</h3>' +
        '<p class="dept-email">' + esc(customer.email) + '</p>' +
        (customer.phone ? '<p class="customer-meta">📞 ' + esc(customer.phone) + '</p>' : '') +
        '<p class="customer-meta">' + customer.orderCount + (customer.orderCount === 1 ? ' order' : ' orders') +
          ' · last order <span class="mono">' + esc(customer.lastOrderCode) + '</span>' +
          (customer.lastOrderDate ? ' (' + esc(formatDate(customer.lastOrderDate)) + ')' : '') + '</p>' +
        '<a class="btn btn-ghost btn-small" href="mailto:' + esc(customer.email) + '">✉ Email customer</a>' +
      '</article>';
    }).join('');
  }

  /* ---------------- Team Directory ---------------- */

  function renderDirectory() {
    $('directoryGrid').innerHTML = departments.map(function (dept) {
      var isYou = state.dept && dept.email === state.dept.email;
      var badges = '';
      if (dept.role === 'owner') badges += '<span class="badge owner-badge">Owner</span>';
      if (isYou) badges += '<span class="badge you-badge">You</span>';
      return '<article class="card dept-card">' +
        '<h3>' + esc(dept.label) + badges + '</h3>' +
        '<p class="dept-email">' + esc(dept.email) + '</p>' +
        '<p class="dept-desc">' + esc(dept.description || '') + '</p>' +
        '<a class="btn btn-ghost btn-small" href="mailto:' + esc(dept.email) + '">✉ Email department</a>' +
      '</article>';
    }).join('');
  }

  /* ---------------- Login / logout ---------------- */

  // Pure-JS SHA-256 fallback so login never depends on crypto.subtle.
  function sha256Fallback(ascii) {
    function rr(v, a) { return (v >>> a) | (v << (32 - a)); }
    var mathPow = Math.pow, maxWord = mathPow(2, 32);
    var result = '';
    var words = [], asciiBitLength = ascii.length * 8;
    var hash = sha256Fallback.h = sha256Fallback.h || [];
    var k = sha256Fallback.k = sha256Fallback.k || [];
    var primeCounter = k.length, isComposite = {};
    for (var candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (var i = 0; i < 313; i += candidate) isComposite[i] = candidate;
        hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      }
    }
    ascii += '\x80';
    while (ascii.length % 64 - 56) ascii += '\x00';
    for (var i = 0; i < ascii.length; i++) {
      var j = ascii.charCodeAt(i);
      if (j >> 8) return null; // ASCII only; passwords here are ASCII
      words[i >> 2] |= j << ((3 - i) % 4) * 8;
    }
    words[words.length] = (asciiBitLength / maxWord) | 0;
    words[words.length] = asciiBitLength;
    for (var j = 0; j < words.length;) {
      var w = words.slice(j, j += 16), oldHash = hash;
      hash = hash.slice(0, 8);
      for (var i = 0; i < 64; i++) {
        var w15 = w[i - 15], w2 = w[i - 2];
        var a = hash[0], e = hash[4];
        var temp1 = hash[7]
          + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25))
          + ((e & hash[5]) ^ ((~e) & hash[6]))
          + k[i]
          + (w[i] = (i < 16) ? w[i] : (
              w[i - 16]
              + (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3))
              + w[i - 7]
              + (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))
            ) | 0);
        var temp2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22))
          + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(temp1 + temp2) | 0].concat(hash);
        hash[4] = (hash[4] + temp1) | 0;
      }
      for (var i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    for (var i = 0; i < 8; i++) {
      for (var j = 3; j + 1; j--) {
        var b = (hash[i] >> (j * 8)) & 255;
        result += (b < 16 ? '0' : '') + b.toString(16);
      }
    }
    return result;
  }

  function sha256Hex(text) {
    if (window.crypto && crypto.subtle && window.TextEncoder) {
      return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(function (buf) {
        return Array.from(new Uint8Array(buf)).map(function (b) {
          return b.toString(16).padStart(2, '0');
        }).join('');
      }).catch(function () { return sha256Fallback(text); });
    }
    return Promise.resolve(sha256Fallback(text));
  }

  function onLoginSubmit(event) {
    event.preventDefault();
    var email = $('loginEmail').value.trim();
    var password = $('loginPassword').value.trim();
    var dept = findDept(email);

    function fail() {
      $('loginError').textContent = 'That password doesn’t match this department. Check the password and try again.';
      $('loginError').hidden = false;
    }
    function succeed() {
      $('loginError').hidden = true;
      $('loginPassword').value = '';
      setSession(dept.email);
      state.tab = 'overview';
      showApp(dept);
    }

    if (!dept) { fail(); return; }
    if (dept.passwordHash) {
      sha256Hex(password).then(function (hash) {
        if (hash && hash === dept.passwordHash) succeed(); else fail();
      });
    } else if (dept.password === password) {
      succeed();
    } else {
      fail();
    }
  }

  function onLogout() {
    clearSession();
    state.confirmDelete = {};
    state.expandedOrders = {};
    resetStockForm();
    resetOrderForm();
    resetDealForm();
    showLogin();
  }

  /* ---------------- Init ---------------- */

  function init() {
    // Department dropdown (short labels; email shown as a hint below).
    $('loginEmail').innerHTML = departments.map(function (dept) {
      return '<option value="' + esc(dept.email) + '">' + esc(dept.label) + '</option>';
    }).join('');
    function updateLoginHint() {
      $('loginEmailHint').textContent = $('loginEmail').value;
    }
    $('loginEmail').addEventListener('change', updateLoginHint);
    updateLoginHint();

    // Assigned-department dropdown + orders department filter.
    $('orderDept').innerHTML = departments.map(function (dept) {
      return '<option value="' + esc(dept.email) + '">' + esc(dept.label) + '</option>';
    }).join('');
    $('orderDeptFilter').innerHTML =
      '<option value="all">All departments</option><option value="mine">My department</option>' +
      departments.map(function (dept) {
        return '<option value="' + esc(dept.email) + '">' + esc(dept.label) + '</option>';
      }).join('');

    $('loginForm').addEventListener('submit', onLoginSubmit);
    $('togglePassword').addEventListener('click', function () {
      var input = $('loginPassword');
      var showing = input.type === 'text';
      input.type = showing ? 'password' : 'text';
      this.textContent = showing ? 'Show' : 'Hide';
      this.setAttribute('aria-pressed', showing ? 'false' : 'true');
      this.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
    });
    $('logoutBtn').addEventListener('click', onLogout);

    document.querySelectorAll('.tab').forEach(function (btn) {
      btn.addEventListener('click', function () { switchTab(btn.getAttribute('data-tab')); });
    });

    document.querySelectorAll('[data-preview-site]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.preview.site = btn.getAttribute('data-preview-site');
        renderPreview();
      });
    });
    document.querySelectorAll('[data-preview-device]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.preview.device = btn.getAttribute('data-preview-device');
        renderPreview();
      });
    });
    $('previewRefresh').addEventListener('click', refreshPreview);
    $('previewRetry').addEventListener('click', refreshPreview);
    $('previewShot').addEventListener('load', function () { setPreviewLoading(false); });
    $('previewShot').addEventListener('error', function () {
      $('previewLoading').hidden = true;
      $('previewError').hidden = false;
    });
    $('previewFrame').addEventListener('load', function () {
      if (state.preview.site === 'quran') setPreviewLoading(false);
    });

    $('stockForm').addEventListener('submit', onStockSubmit);
    $('stockCancelEdit').addEventListener('click', resetStockForm);
    $('stockList').addEventListener('click', onStockListClick);
    $('stockSearch').addEventListener('input', function () {
      state.stockSearch = this.value;
      renderStock();
    });
    document.querySelectorAll('[data-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.stockFilter = btn.getAttribute('data-filter');
        document.querySelectorAll('[data-filter]').forEach(function (b) {
          b.classList.toggle('is-active', b === btn);
        });
        renderStock();
      });
    });

    $('orderForm').addEventListener('submit', onOrderSubmit);
    $('orderCancelEdit').addEventListener('click', resetOrderForm);
    $('ordersList').addEventListener('click', onOrdersClick);
    $('ordersList').addEventListener('change', onOrdersChange);
    $('orderSearch').addEventListener('input', function () {
      state.orderSearch = this.value;
      renderOrders();
    });
    $('orderStatusFilter').addEventListener('change', function () {
      state.orderStatusFilter = this.value;
      renderOrders();
    });
    $('orderDeptFilter').addEventListener('change', function () {
      state.orderDeptFilter = this.value;
      renderOrders();
    });

    // Service chooser + signature pads + deal sheet.
    renderServiceChooser();
    $('orderServices').addEventListener('change', function () { updateServiceTotal(true); });
    initSignaturePad('customer');
    initSignaturePad('seller');
    document.querySelectorAll('[data-clear-signature]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        clearSignature(btn.getAttribute('data-clear-signature'));
      });
    });
    $('dealPrintBtn').addEventListener('click', function () { window.print(); });
    $('dealCloseBtn').addEventListener('click', closeDealSheet);
    $('dealSheetOverlay').addEventListener('click', function (event) {
      if (event.target === this) closeDealSheet();
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !$('dealSheetOverlay').hidden) closeDealSheet();
    });

    $('dealForm').addEventListener('submit', onDealSubmit);
    $('dealCancelEdit').addEventListener('click', resetDealForm);
    $('dealsList').addEventListener('click', onDealsClick);

    $('announceForm').addEventListener('submit', onAnnounceSubmit);
    $('announcementsList').addEventListener('click', onAnnouncementsClick);

    // Restore session if this tab already signed in.
    var sessionEmail = getSession();
    var dept = sessionEmail ? findDept(sessionEmail) : null;
    if (dept) {
      showApp(dept);
    } else {
      showLogin();
    }
  }

  // Small handle for tests / debugging.
  window.PortalApp = {
    config: config,
    state: state,
    getStock: getStock,
    getDeals: getDeals,
    getAnnouncements: getAnnouncements,
    getOrders: getOrders,
    getCustomers: getCustomers,
    findDept: findDept,
    effectiveStatus: effectiveStatus,
    previewScreenshotUrl: previewScreenshotUrl,
    serviceCatalog: serviceCatalog,
    selectedServices: selectedServices,
    buildDealSheet: buildDealSheet,
    openDealSheet: openDealSheet,
    padState: padState,
    getSignatureData: getSignatureData
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
