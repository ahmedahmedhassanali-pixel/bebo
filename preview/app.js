/* ===== بيبو — تطبيق الفواتير ===== */
(function () {
  'use strict';

  /* ---------- helpers ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function r2(n) { n = Number(n); if (!isFinite(n)) n = 0; return Math.round(n * 100) / 100; }
  function fmt(n) { var v = r2(n); return v.toLocaleString('en-US', { minimumFractionDigits: (v % 1 === 0 ? 0 : 2), maximumFractionDigits: 2 }); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function todayStr() { var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
  function dmy(iso) { if (!iso) return ''; var p = String(iso).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : String(iso); }
  function numOr(v, d) { var n = parseFloat(String(v == null ? '' : v).replace(/[^\d.\-]/g, '')); return isFinite(n) ? n : (d || 0); }

  /* ---------- tafqeet (رقم بالحروف) ---------- */
  var ONES = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة'];
  var TEENS = ['عشرة', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
  var TENS = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
  var HUND = ['', 'مائة', 'مئتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];
  function under100(x) {
    if (!x) return '';
    if (x < 10) return ONES[x];
    if (x < 20) return TEENS[x - 10];
    var t = Math.floor(x / 10), o = x % 10;
    return o ? ONES[o] + ' و' + TENS[t] : TENS[t];
  }
  function under1000(x) {
    var h = Math.floor(x / 100), rest = x % 100, p = [];
    if (h) p.push(HUND[h]);
    if (rest) p.push(under100(rest));
    return p.join(' و');
  }
  function groupWord(n, one, two, few, many) {
    if (n === 1) return one;
    if (n === 2) return two;
    if (n >= 3 && n <= 10) return under1000(n) + ' ' + few;
    return under1000(n) + ' ' + many;
  }
  function tafqeet(v) {
    var num = Math.abs(Number(v) || 0);
    var whole = Math.floor(num);
    var piasters = Math.round((num - whole) * 100);
    if (piasters === 100) { whole += 1; piasters = 0; }
    var parts = [];
    var millions = Math.floor(whole / 1000000);
    var thousands = Math.floor((whole % 1000000) / 1000);
    var units = whole % 1000;
    if (millions) parts.push(groupWord(millions, 'مليون', 'مليونان', 'ملايين', 'مليون'));
    if (thousands) parts.push(groupWord(thousands, 'ألف', 'ألفان', 'آلاف', 'ألف'));
    if (units) parts.push(under1000(units));
    var words = parts.length ? parts.join(' و') : 'صفر';
    var out = 'فقط ' + words + ' جنيه مصري';
    if (piasters) out += ' و' + under100(piasters) + ' قرشًا';
    return out + ' لا غير';
  }

  /* ---------- state ---------- */
  var KEY = 'bebo_v1', DKEY = 'bebo_draft_v1';
  var ui = { search: '', dataTab: 'items' };
  function defaults() { return { items: [], customers: [], invoices: [], settings: { bizName: 'بيبو للخامات', bizPhone: '01142608041', bizAddr: 'المرج - القاهرة', nextNo: 1, lastBackup: '', sound: true } }; }
  function load() {
    try {
      var raw = localStorage.getItem(KEY), base = defaults();
      if (!raw) return base;
      var d = JSON.parse(raw);
      base.items = d.items || []; base.customers = d.customers || []; base.invoices = d.invoices || [];
      base.settings = Object.assign(base.settings, d.settings || {});
      return base;
    } catch (e) { return defaults(); }
  }
  var S = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('المساحة اتملت — اعمل نسخة احتياطية'); } }

  function findItem(id) { return S.items.filter(function (x) { return x.id === id; })[0]; }
  function findCust(id) { return S.customers.filter(function (x) { return x.id === id; })[0]; }
  function findInv(id) { return S.invoices.filter(function (x) { return x.id === id; })[0]; }

  var VAT_RATE = 0.14; /* نسبة ضريبة القيمة المضافة — مكان واحد بس */
var UNITS = ['شيكارة', 'كيلو', 'كجم', 'علبة', 'جركن', 'كرتونة', 'برميل', 'صفيحة', 'لتر', 'متر'];
  /* الوزن الافتراضي المرتبط بالوحدة (كجم) — الوزن يفضل قابل للتعديل بعد كده */
  var UNIT_WEIGHT = { 'شيكارة': 10, 'كيلو': 1, 'كجم': 1 };
  var SHOW_PAID_BADGE = true; /* شارة «مدفوعة» الخضرا — خليها false تشيلها من كل الأبلكشن */
  function invTotals(inv) {
    var sub = 0;
    (inv.lines || []).forEach(function (l) { sub = r2(sub + r2(r2(l.qty) * r2(l.price))); });
    var disc = r2(inv.discount || 0), ship = r2(inv.shipping || 0);
    var base = r2(sub - disc);
    var vatOn = !!inv.vat;
    var vat = vatOn ? r2(base * VAT_RATE) : 0;
    var total = r2(base + vat + ship);
    var paid = (inv.paid == null || inv.paid === '') ? total : r2(inv.paid);
    return { sub: sub, disc: disc, ship: ship, base: base, vat: vat, vatOn: vatOn, rate: VAT_RATE, total: total, paid: paid, rem: r2(total - paid) };
  }

  /* ---------- phones ---------- */
  function normPhone(v) {
    var raw = String(v == null ? '' : v).trim();
    if (!raw) return '';
    raw = raw.replace(/[\u0660-\u0669]/g, function (ch) { return String(ch.charCodeAt(0) - 0x0660); })
             .replace(/[\u06F0-\u06F9]/g, function (ch) { return String(ch.charCodeAt(0) - 0x06F0); })
             .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, '');
    var d = raw.replace(/[^\d]/g, '');
    if (!d) return '';
    if (d.indexOf('00') === 0) d = d.slice(2);
    if (d.charAt(0) === '0') d = '20' + d.slice(1);
    else if (d.length === 10 && d.charAt(0) === '1') d = '20' + d;
    if (d.indexOf('20') === 0 && d.length >= 11 && d.length <= 12) return '+' + d;
    if (d.length >= 11) return '+' + d;
    return d;
  }
  function showPhone(v) {
    var p = String(v == null ? '' : v);
    if (p.indexOf('+20') === 0) return '0' + p.slice(3);
    return p;
  }

  window.Bebo = { fmt: fmt, r2: r2, esc: esc, dmy: dmy, todayStr: todayStr, invTotals: invTotals, tafqeet: tafqeet, normPhone: normPhone, showPhone: showPhone, VAT_RATE: VAT_RATE };


  /* ---------- icons ---------- */
  var ICONS = {
    receipt: '<path d="M6 3h12a1 1 0 0 1 1 1v17l-3-2-2 2-2-2-2 2-2-2-3 2V4a1 1 0 0 1 1-1z"/><path d="M9 8h6M9 12h6"/>',
    box: '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v9"/>',
    person: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/>',
    wa: '<path d="M12 2a10 10 0 0 0-8.5 15.2L2 22l4.9-1.4A10 10 0 1 0 12 2zm0 18a8 8 0 0 1-4.1-1.1l-.3-.2-2.9.8.8-2.8-.2-.3A8 8 0 1 1 12 20zm4.4-5.9c-.2-.1-1.4-.7-1.6-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.5 6.5 0 0 1-3.2-2.8c-.1-.2 0-.4.1-.5l.5-.6c.1-.2.2-.3.1-.5l-.7-1.7c-.2-.4-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.4-.3.3-.9.9-.9 2.1s.9 2.4 1 2.6c.1.2 1.8 2.8 4.4 3.8 1.6.6 2.3.7 3.1.6.5-.1 1.4-.6 1.6-1.2.2-.6.2-1.1.1-1.2z"/>',
    sheet: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>'
  };
  function ic(name, size, fill) {
    var p = ICONS[name] || '';
    return '<svg viewBox="0 0 24 24" width="' + (size || 18) + '" height="' + (size || 18) + '" fill="' + (fill ? 'currentColor' : 'none') + '" stroke="' + (fill ? 'none' : 'currentColor') + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="display:block">' + p + '</svg>';
  }

  /* ---------- toast ---------- */
  var toastT = null;
  function toast(msg) {
    var el = $('#toast'); if (!el) return;
    el.textContent = msg; el.hidden = false; el.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(function () { el.classList.remove('show'); el.hidden = true; }, 2400);
  }

  /* ---------- sound ---------- */
  function playSfx() {
    if (S.settings && S.settings.sound === false) return;
    var a = document.getElementById('sfx');
    if (!a) return;
    try {
      a.currentTime = 0;
      var p = a.play();
      if (p && p.catch) p.catch(function () { });
    } catch (e) { }
  }

  /* ---------- sheet ---------- */
  var sheetPushed = false;
  function sheetVisible() {
    var w = $('#sheetWrap');
    return !!(w && !w.hidden && w.classList.contains('open'));
  }
  function openSheet(html, noClose) {
    var tst = $('#toast');
    if (tst) { tst.classList.remove('show'); tst.hidden = true; }
    var w = $('#sheetWrap');
    w.hidden = false;
    var xr = noClose ? '' : '<div class="sheet-xrow"><button class="sheet-x" id="sheetX" aria-label="قفل">&times;</button></div>';
    w.innerHTML = '<div class="sheet-bg"></div><div class="sheet">' + xr + html + '</div>';
    w.querySelector('.sheet-bg').addEventListener('click', function () { closeSheet(); });
    var sx = w.querySelector('#sheetX'); if (sx) sx.addEventListener('click', function () { closeSheet(); });
    requestAnimationFrame(function () { w.classList.add('open'); });
    if (!sheetPushed) { try { history.pushState({ beboSheet: 1 }, ''); sheetPushed = true; } catch (e) { } }
    return w;
  }
  function closeSheet(skipHistory) {
    var w = $('#sheetWrap'); if (!w) return;
    var was = sheetVisible();
    w.classList.remove('open'); w.hidden = true; w.innerHTML = '';
    if (was && sheetPushed && !skipHistory) {
      sheetPushed = false;
      try { history.back(); } catch (e) { }
    } else if (skipHistory) {
      sheetPushed = false;
    }
  }
  window.addEventListener('popstate', function () {
    if (sheetVisible()) { sheetPushed = false; closeSheet(true); invSheetOpen = false; render(); }
  });
  function confirmSheet(text, onYes, onCancel) {
    openSheet('<div class="sheet-h">' + esc(text) + '</div>' +
      '<div class="sheet-actions"><button class="btn ghost" data-cancel>إلغاء</button><button class="btn danger" id="cfYes">أيوة</button></div>');
    $('#cfYes').onclick = function () { closeSheet(true); onYes(); };
    $('[data-cancel]').onclick = function () { closeSheet(true); if (onCancel) onCancel(); };
  }

  /* ---------- draft ---------- */
  function emptyDraft() {
    return {
      id: '', no: S.settings.nextNo || 1, date: todayStr(), customerId: '', cName: '', cPhone: '', cArea: '',
      lines: [{ itemId: '', name: '', unit: '', qty: 1, price: '' }], discount: '', shipping: '', paid: '', note: '', vat: false
    };
  }
  var draft = null;
  function saveDraft() { try { localStorage.setItem(DKEY, JSON.stringify(draft)); } catch (e) { } }
  function clearDraft() { draft = null; try { localStorage.removeItem(DKEY); } catch (e) { } }
  function ensureDraft() {
    if (draft) return draft;
    try { var raw = localStorage.getItem(DKEY); if (raw) { draft = JSON.parse(raw); if (draft && draft.lines && draft.lines.length) return draft; } } catch (e) { }
    draft = emptyDraft(); saveDraft(); return draft;
  }
  function draftFromInvoice(id) {
    var inv = findInv(id); if (!inv) return null;
    draft = {
      id: inv.id, no: inv.no, date: inv.date, customerId: inv.customerId || '', cName: inv.cName || '',
      cPhone: inv.cPhone || '', cArea: inv.cArea || '',
      vat: !!inv.vat,
      lines: (inv.lines || []).map(function (l) { var it = S.items.filter(function (x) { return x.name === l.name; })[0]; return { itemId: it ? it.id : '', name: l.name, unit: l.unit, qty: l.qty, price: l.price }; }),
      discount: inv.discount || '', shipping: inv.shipping || '', paid: inv.paid, note: inv.note || ''
    };
    saveDraft(); return draft;
  }
  function draftTotals(d) { return invTotals({ lines: d.lines, discount: d.discount, shipping: d.shipping, paid: d.paid, vat: d.vat }); }

  /* ---------- router ---------- */
  var route = { name: 'invoices', id: '' };
  function parseHash() {
    var h = (location.hash || '#/invoices').replace(/^#\/?/, '');
    var p = h.split('/').filter(Boolean);
    return { name: p[0] || 'invoices', id: p[1] || '' };
  }
  var TITLES = { invoices: 'الفواتير', new: 'فاتورة جديدة', edit: 'تعديل فاتورة', invoice: 'فاتورة', data: 'المخزون', more: 'المزيد' };

  function render() {
    route = parseHash();
    if (route.name === 'new' || route.name === 'edit') {
      var eid = route.name === 'edit' ? route.id : '';
      try { history.replaceState(null, '', '#/invoices'); } catch (e) { }
      route = { name: 'invoices', id: '' };
      renderBase();
      openInvoiceSheet(eid);
      return;
    }
    renderBase();
  }

  function renderBase() {
    var v = $('#view'); if (!v) return;
    if (route.name === 'invoice') { v.innerHTML = invoiceView(route.id); wireInvoice(); }
    else if (route.name === 'data') { v.innerHTML = dataView(); wireData(); }
    else if (route.name === 'more') { v.innerHTML = moreView(); wireMore(); }
    else { route = { name: 'invoices', id: '' }; v.innerHTML = invoicesView(); wireInvoices(); }
    v.classList.toggle('has-bar', INV_STYLE === 'b' && route.name === 'invoice');
    $('#barTitle').textContent = TITLES[route.name] || 'بيبو';
    setTabs();
    var fb = $('#fabNew'); if (fb) fb.classList.toggle('show', route.name !== 'invoice');
    window.scrollTo(0, 0);
  }

  /* ---------- invoice sheet ---------- */
  var invSheetOpen = false;
  function openInvoiceSheet(id, keep) {
    if (id) {
      draftFromInvoice(id);
      if (!draft) { toast('مش لاقي الفاتورة'); return; }
    } else if (!keep) { ensureDraft(); }
    if (!draft) ensureDraft();
    var w = openSheet('<div class="inv-sheet-h"><span class="sheet-h">' + (draft.id ? 'تعديل فاتورة رقم ' + esc(String(draft.no)) : 'فاتورة جديدة') + '</span>' +
      '<span class="inv-sheet-acts">' +
      (draft.id ? '<button class="inv-del" id="delInvTop" aria-label="حذف الفاتورة">&times;</button>' : '') +
      '<button class="inv-close" id="closeInvSheet" aria-label="قفل">&times;</button></span></div>' +
      '<div id="invSheetBody">' + newView() + '</div>', true);
    var sh = w.querySelector('.sheet'); if (sh) sh.classList.add('sheet-full');
    invSheetOpen = true;
    wireNew();
    var cx = $('#closeInvSheet'); if (cx) cx.onclick = function () { closeInvoiceSheet(); };
    var dt = $('#delInvTop'); if (dt) dt.onclick = function () { confirmDeleteInvoice(); };
    var fb = $('#fabNew'); if (fb) fb.classList.remove('show');
  }
  function refreshInvoiceSheet() {
    var w = $('#sheetWrap'); if (!w || !invSheetOpen) return false;
    var body = w.querySelector('#invSheetBody'); if (!body) return false;
    var sheet = w.querySelector('.sheet'); var st = sheet ? sheet.scrollTop : 0;
    body.innerHTML = newView();
    wireNew();
    if (sheet) sheet.scrollTop = st;
    return true;
  }
  function redrawForm() { if (!refreshInvoiceSheet()) render(); }
  function reopenInvoiceSheet() { openInvoiceSheet('', true); }
  function closeInvoiceSheet() { invSheetOpen = false; closeSheet(); render(); }
  function confirmDeleteInvoice() {
    if (!draft || !draft.id) return;
    var id = draft.id, no = draft.no;
    confirmSheet('تحذف الفاتورة رقم ' + no + '؟ مش هينفع ترجع تاني.', function () {
      S.invoices = S.invoices.filter(function (x) { return x.id !== id; });
      save(); clearDraft(); toast('اتحذفت');
      invSheetOpen = false;
      try { history.replaceState(null, '', '#/invoices'); } catch (e) { }
      route = { name: 'invoices', id: '' };
      renderBase();
    }, function () { reopenInvoiceSheet(); });
  }
  function setTabs() {
    var map = { invoices: 'invoices', invoice: 'invoices', data: 'data', more: 'more' };
    $$('.tab').forEach(function (t) { t.classList.toggle('on', t.getAttribute('data-r') === map[route.name]); });
  }
  window.addEventListener('hashchange', render);

  /* ---------- invoices list ---------- */
  function invoicesView() {
    var invs = S.invoices.slice().sort(function (a, b) { return (b.no || 0) - (a.no || 0) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')); });
    var q = ui.search.trim().toLowerCase();
    var list = q ? invs.filter(function (x) { return String(x.no).indexOf(q) >= 0 || String(x.cName || '').toLowerCase().indexOf(q) >= 0 || String(x.cPhone || '').indexOf(q) >= 0; }) : invs;
    var totalSales = 0, totalRem = 0;
    invs.forEach(function (x) { var t = invTotals(x); totalSales = r2(totalSales + t.total); totalRem = r2(totalRem + Math.max(0, t.rem)); });

    var rows = list.map(function (x) {
      var t = invTotals(x);
      var st = t.rem <= 0 ? '<span class="chip ok">مدفوعة</span>' : (t.paid > 0 ? '<span class="chip part">متبقي ' + fmt(t.rem) + '</span>' : '<span class="chip no">غير مدفوعة</span>');
      return '<a class="li" href="#/invoice/' + x.id + '">' +
        '<div class="li-main"><div class="li-t">' + esc(x.cName || 'بدون عميل') + '</div>' +
        '<div class="li-s">فاتورة رقم ' + x.no + ' · ' + (x.lines || []).length + ' صنف · ' + dmy(x.date) + '</div></div>' +
        '<div class="li-end"><div class="amt"><b class="num">' + fmt(t.total) + '</b><span class="egp">ج.م</span></div>' + st + '</div></a>';
    }).join('');

    return '' +
      '<div class="stats">' +
      '<div class="stat"><span>فواتير</span><b class="num">' + invs.length + '</b></div>' +
      '<div class="stat"><span>إجمالي المبيعات</span><b class="num">' + fmt(totalSales) + '</b></div>' +
      '<div class="stat"><span>متبقي على العملاء</span><b class="num ' + (totalRem > 0 ? 'red' : '') + '">' + fmt(totalRem) + '</b></div>' +
      '</div>' +
      '<div class="search"><input class="inp" id="q" placeholder="دوّر برقم الفاتورة أو اسم العميل" value="' + esc(ui.search) + '"></div>' +
      (invs.length === 0
        ? '<div class="empty"><div class="empty-ic">' + ic('receipt', 52) + '</div><div class="empty-t">لسه مفيش فواتير</div><div class="empty-s">ابدأ أول فاتورة لبيبو</div></div>'
        : (list.length === 0 ? '<div class="empty"><div class="empty-t">مفيش نتايج للبحث</div></div>' : '<div class="card list">' + rows + '</div>'));
  }
  function wireInvoices() {
    var q = $('#q');
    if (q) q.addEventListener('input', function () { ui.search = this.value; var v = $('#view'); v.innerHTML = invoicesView(); wireInvoices(); var n = $('#q'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } });
  }

  /* ---------- new / edit invoice ---------- */
  function lineHtml(l, i) {
    var opts = '';
    S.items.slice().sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ar'); }).forEach(function (x) {
      opts += '<option value="' + esc(x.id) + '"' + (l.itemId === x.id ? ' selected' : '') + '>' + esc(x.name) + '</option>';
    });
    if (!l.itemId) opts = '<option value="" selected>' + (l.name ? esc(l.name) : '— اختر الصنف —') + '</option>' + opts;
    var tot = r2(r2(l.qty) * r2(l.price));
    var uOpts = '<option value=""' + (!l.unit ? ' selected' : '') + '>وحدة</option>';
    UNITS.forEach(function (u) { uOpts += '<option value="' + esc(u) + '"' + (l.unit === u ? ' selected' : '') + '>' + esc(u) + '</option>'; });
    if (l.unit && UNITS.indexOf(l.unit) < 0) uOpts += '<option value="' + esc(l.unit) + '" selected>' + esc(l.unit) + '</option>';
    return '<div class="line" data-line="' + i + '">' +
      '<div class="line-row">' +
      '<button class="inp item-sel item-pick" data-pick="' + i + '" aria-label="الصنف">' + (l.name ? esc(l.name) : '— اختر الصنف —') + '</button>' +
      '</div>' +
      '<div class="line-3">' +
      '<label class="cell"><span>الوحدة</span><select class="inp unit-in" data-unit="' + i + '" aria-label="الوحدة">' + uOpts + '</select></label>' +
      '<label class="cell"><span>الوزن</span><input class="inp num qty-in" type="number" inputmode="decimal" min="0" step="any" aria-label="الوزن" data-qty="' + i + '" value="' + esc(l.qty) + '"></label>' +
      '<label class="cell"><span>السعر</span><input class="inp num price-in" type="number" inputmode="decimal" min="0" step="any" aria-label="السعر" data-price="' + i + '" value="' + esc(l.price) + '"></label>' +
      '</div>' +
      (!l.itemId && !S.items.length ? '<div class="tiny muted" style="margin:6px 2px">لسه مفيش أصناف — زوّد أصنافك من «المخزون» الأول.</div>' : '') +
      '<div class="line-foot">' +
      '<span class="line-sum"><span class="tiny muted">الإجمالي</span><b class="num" data-lt="' + i + '">' + fmt(tot) + '</b></span>' +
      '<button class="icon-x sm" data-rm="' + i + '" aria-label="مسح">&times;</button>' +
      '</div>' +
      '</div>';
  }

  function newView() {
    var d = draft, t = draftTotals(d);
    var custOpts = '<option value="">— اختر العميل —</option>';
    S.customers.slice().sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ar'); }).forEach(function (c) {
      custOpts += '<option value="' + esc(c.id) + '"' + (d.customerId === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>';
    });
    var paidVal = (d.paid === '' || d.paid == null) ? '' : d.paid;
    return '' +


      '<div class="card">' +
      '<div class="card-h"><div class="h-l"><span class="t">العميل</span></div><button class="ic-add cust-add" id="addCustMini" aria-label="إضافة عميل"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9.5" cy="8" r="3.3"/><path d="M4 19.4c0-3 2.5-5 5.5-5 1.4 0 2.6.4 3.6 1.2"/><path d="M18.5 7.5v6M15.5 10.5h6"/></svg></button></div>' +
      '<select class="inp" id="fCust">' + custOpts + '</select>' +
      ((d.cPhone || d.cArea) ? '<div class="cust-line tiny muted">' + [d.cPhone ? showPhone(d.cPhone) : '', d.cArea].filter(Boolean).map(esc).join(' · ') + '</div>' : '') +
      '</div>' +

      '<div class="card">' +
      '<div class="card-h"><div class="h-l"><span class="t">الأصناف</span></div><span class="tiny muted">' + d.lines.length + '</span></div>' +
      '<div id="lines">' + d.lines.map(lineHtml).join('') + '</div>' +
      '<button class="btn ghost wide" id="addLine">+ زوّد صنف</button>' +
      '</div>' +

      '<div class="card">' +
      '<div class="two">' +
      '<label class="fld"><span>الخصم</span><input class="inp num" id="fDisc" type="number" inputmode="decimal" min="0" step="any" value="' + esc(d.discount) + '" placeholder="0"></label>' +
      '<label class="fld"><span>الشحن / النقل</span><input class="inp num" id="fShip" type="number" inputmode="decimal" min="0" step="any" value="' + esc(d.shipping) + '" placeholder="0"></label>' +
      '</div></div>' +

      '<div class="card money">' +
      '<div class="between vat-row"><div class="t">ضريبة ' + Math.round(VAT_RATE * 100) + '٪</div>' +
      '<label class="sw"><input type="checkbox" id="fVat"' + (d.vat ? ' checked' : '') + '><span></span></label></div>' +
      '<div class="trow"><span>الإجمالي الفرعي</span><b class="num" id="tSub">' + fmt(t.sub) + '</b></div>' +
      '<div class="trow"><span>الخصم</span><b class="num" id="tDisc">' + fmt(t.disc) + '</b></div>' +
      '<div class="trow' + (t.vatOn ? '' : ' off') + '" id="tVatRow"><span>ضريبة القيمة المضافة ' + Math.round(VAT_RATE * 100) + '٪</span><b class="num" id="tVat">' + fmt(t.vat) + '</b></div>' +
      '<div class="trow"><span>الشحن</span><b class="num" id="tShip">' + fmt(t.ship) + '</b></div>' +
      '<div class="trow big"><span>الإجمالي</span><b class="num" id="tTotal">' + fmt(t.total) + '</b></div>' +
      '<label class="fld paid"><span>المدفوع <em class="tiny muted">(فاضي = مدفوعة)</em></span>' +
      '<input class="inp num" id="paidInp" type="number" inputmode="decimal" min="0" step="any" value="' + esc(paidVal) + '" placeholder="' + fmt(t.total) + '"></label>' +
      '<div class="rem-row"><span class="tiny muted">المتبقي</span><span class="rem-chip ' + (t.rem <= 0 ? 'ok' : (t.paid > 0 ? 'part' : 'no')) + '" id="remOut">' + (t.rem <= 0 ? 'مدفوعة بالكامل' : fmt(t.rem) + ' ج.م') + '</span></div>' +
      '</div>' +

      '<div class="card"><label class="fld"><span>ملاحظات (اختياري)</span><input class="inp" id="fNote" value="' + esc(d.note) + '" placeholder="مثال: التسليم بعد أسبوع"></label></div>' +

      '<div class="actions">' +
      '<button class="btn wide" id="saveBtn">حفظ الفاتورة</button>' +
      '<button class="btn ghost wide" id="savePdfBtn">حفظ واعمل PDF</button>' +
      '<button class="btn link" id="clearBtn">مسح الفاتورة والبدء من جديد</button>' +
      '</div>';
  }

  function syncTotals() {
    var t = draftTotals(draft);
    var el;
    if ((el = $('#tSub'))) el.textContent = fmt(t.sub);
    if ((el = $('#tDisc'))) el.textContent = fmt(t.disc);
    if ((el = $('#tShip'))) el.textContent = fmt(t.ship);
    if ((el = $('#tVat'))) el.textContent = fmt(t.vat);
    if ((el = $('#tVatRow'))) el.classList.toggle('off', !t.vatOn);
    if ((el = $('#tTotal'))) el.textContent = fmt(t.total);
    if ((el = $('#paidInp'))) el.placeholder = fmt(t.total);
    if ((el = $('#remOut'))) {
      el.textContent = t.rem <= 0 ? 'مدفوعة بالكامل' : fmt(t.rem) + ' ج.م';
      el.className = 'rem-chip ' + (t.rem <= 0 ? 'ok' : (t.paid > 0 ? 'part' : 'no'));
    }
    draft.lines.forEach(function (l, i) {
      var e = $('[data-lt="' + i + '"]');
      if (e) e.textContent = fmt(r2(r2(l.qty) * r2(l.price)));
    });
  }

  function wireNew() {
    var d = draft;

    var mto = $('#metaToggle');
    if (mto) mto.addEventListener('click', function () {
      S.settings.hideMeta = !S.settings.hideMeta; save();
      var bar = $('#metaBar'); if (bar) bar.classList.toggle('hidden', !!S.settings.hideMeta);
    });
    var fde = $('#fDate'); if (fde) fde.addEventListener('change', function () { d.date = this.value || todayStr(); saveDraft(); });
    var fno = $('#fNo'); if (fno) fno.addEventListener('input', function () { d.no = this.value; saveDraft(); });

    $('#fCust').addEventListener('change', function () {
      var c = findCust(this.value);
      d.customerId = this.value;
      if (c) { d.cName = c.name; d.cPhone = c.phone || ''; d.cArea = c.area || ''; }
      else { d.cName = ''; d.cPhone = ''; d.cArea = ''; }
      saveDraft(); redrawForm();
    });

    var acm = $('#addCustMini'); if (acm) acm.addEventListener('click', function () { customerSheet('', true); });
    var alm = $('#addLineMini'); if (alm) alm.addEventListener('click', function () {
      d.lines.push({ itemId: '', name: '', unit: '', qty: 1, price: '' }); saveDraft(); redrawForm();
    });
    $('#addLine').addEventListener('click', function () {
      d.lines.push({ itemId: '', name: '', unit: '', qty: 1, price: '' }); saveDraft(); redrawForm();
    });

    $('#saveBtn').addEventListener('click', function () { saveInvoice(false); });
    $('#savePdfBtn').addEventListener('click', function () { saveInvoice(true); });
    $('#clearBtn').addEventListener('click', function () {
      confirmSheet('تمسح الفاتورة اللي بتكتبها وتبدأ من جديد؟', function () { clearDraft(); toast('مسحناها'); openInvoiceSheet(''); }, function () { reopenInvoiceSheet(); });
    });
  }

  function saveInvoice(goPdf) {
    var d = draft;
    if (!d.cName && !d.customerId) { toast('اختار العميل الأول'); return; }
    var lines = d.lines.filter(function (l) { return String(l.name || '').trim() && r2(l.qty) > 0; });
    if (!lines.length) { toast('زوّد صنف واحد على الأقل'); return; }
    var t = draftTotals(d);
    var inv = {
      id: d.id || uid(),
      no: parseInt(d.no, 10) || (S.settings.nextNo || 1),
      vat: !!d.vat,
      date: d.date || todayStr(),
      customerId: d.customerId || '', cName: d.cName || '', cPhone: d.cPhone || '', cArea: d.cArea || '',
      lines: lines.map(function (l) { return { name: String(l.name).trim(), unit: l.unit || '', qty: r2(l.qty), price: r2(l.price) }; }),
      discount: r2(d.discount), shipping: r2(d.shipping),
      paid: (d.paid === '' || d.paid == null) ? t.total : r2(d.paid),
      note: String(d.note || '').trim(),
      createdAt: d.id && findInv(d.id) ? findInv(d.id).createdAt : new Date().toISOString()
    };
    var ex = findInv(inv.id);
    if (ex) Object.assign(ex, inv); else S.invoices.push(inv);
    if (inv.no >= (S.settings.nextNo || 1)) S.settings.nextNo = inv.no + 1;
    save(); clearDraft();
    playSfx();
    toast('اتحفظت ✓');
    invSheetOpen = false;
    closeSheet(true);
    try { history.replaceState(null, '', '#/invoice/' + inv.id); } catch (e) { }
    route = { name: 'invoice', id: inv.id };
    renderBase();
    if (goPdf) setTimeout(function () { doPdf(inv.id); }, 500);
  }

  /* ---------- single invoice ---------- */
  var INV_STYLE = (function () {
    var m = /[?&]style=([ab])/.exec(location.search || '');
    return m ? m[1] : 'a';
  })();

  function statusChip(t) {
    return t.rem <= 0 ? '<span class="chip ok">مدفوعة</span>'
      : (t.paid > 0 ? '<span class="chip part">متبقي ' + fmt(t.rem) + '</span>' : '<span class="chip no">غير مدفوعة</span>');
  }

  function custBlock(inv, cls) {
    var ph = waPhone(inv.cPhone);
    return '<div class="' + cls + '">' +
      '<div class="cb-name">' + esc(inv.cName || 'بدون عميل') + '</div>' +
      '<div class="cb-meta">' +
      (inv.cPhone ? '<span class="cb-ph num">' + esc(showPhone(inv.cPhone)) + '</span>' : '') +
      (inv.cArea ? '<span class="cb-area">' + esc(inv.cArea) + '</span>' : '') +
      (ph ? '<a class="wa-chip" href="https://wa.me/' + ph + '" target="_blank" rel="noopener" aria-label="واتساب العميل">' + ic('wa', 15, true) + '</a>' : '') +
      '</div></div>';
  }

  function itemsRows(inv, cls) {
    return (inv.lines || []).map(function (l) {
      return '<div class="' + cls + '">' +
        '<div class="ir-n"><b>' + esc(l.name) + '</b><span>' + esc(l.unit || '') + (l.unit ? ' · ' : '') + fmt(l.qty) + ' × ' + fmt(l.price) + '</span></div>' +
        '<div class="ir-v num">' + fmt(r2(r2(l.qty) * r2(l.price))) + '</div></div>';
    }).join('');
  }

  function totalsRows(t, cls) {
    return '<div class="' + cls + '">' +
      '<div class="tr"><span>الإجمالي الفرعي</span><b class="num">' + fmt(t.sub) + '</b></div>' +
      (t.disc ? '<div class="tr"><span>الخصم</span><b class="num">&minus; ' + fmt(t.disc) + '</b></div>' : '') +
      (t.vatOn ? '<div class="tr"><span>ضريبة القيمة المضافة ' + Math.round(t.rate * 100) + '٪</span><b class="num">' + fmt(t.vat) + '</b></div>' : '') +
      (t.ship ? '<div class="tr"><span>الشحن</span><b class="num">' + fmt(t.ship) + '</b></div>' : '') +
      '<div class="tr grand"><span>الإجمالي</span><b class="num">' + fmt(t.total) + ' <em>ج.م</em></b></div>' +
      '<div class="tr"><span>المدفوع</span><b class="num">' + fmt(t.paid) + '</b></div>' +
      '<div class="tr' + (t.rem > 0 ? ' rem' : '') + '"><span>المتبقي</span><b class="num">' + fmt(t.rem) + '</b></div>' +
      '</div>';
  }

  function invoiceViewA(inv) {
    var t = invTotals(inv);
    return '' +
      '<div class="inv-doc">' +
      '<div class="doc-head"><div><div class="doc-t">فاتورة رقم ' + inv.no + '</div><div class="doc-d">' + dmy(inv.date) + '</div></div>' +
      '<div class="dh-end"><button class="dh-edit" id="editBtn" aria-label="تعديل الفاتورة">' + ic('edit', 18) + '</button>' + statusChip(t) + '</div></div>' +
      '<div class="doc-body">' +
      custBlock(inv, 'doc-cust') +
      '<div class="doc-sec">الأصناف<em>' + (inv.lines || []).length + '</em></div>' +
      '<div class="doc-items">' + itemsRows(inv, 'doc-row') + '</div>' +
      totalsRows(t, 'doc-tr-wrap') +
      (inv.note ? '<div class="doc-note"><span>ملاحظات</span>' + esc(inv.note) + '</div>' : '') +
      '</div></div>' +
      '<div class="actions">' +
      '<button class="btn wa wide" id="waBtn">ابعت الفاتورة على واتساب</button>' +
      '<button class="btn ghost wide" id="pdfBtn">تنزيل PDF</button>' +
      '</div>';
  }

  function invoiceViewB(inv) {
    var t = invTotals(inv);
    return '' +
      '<div class="b-sum">' +
      '<div class="b-top"><div><div class="b-no">فاتورة رقم ' + inv.no + '</div><div class="b-d">' + dmy(inv.date) + ' · ' + (inv.lines || []).length + ' صنف</div></div>' +
      '<a class="icon-btn b-edit" href="#/edit/' + inv.id + '" aria-label="تعديل">' + ic('edit') + '</a></div>' +
      '<div class="b-amt"><span class="num">' + fmt(t.total) + '</span><em>ج.م</em></div>' +
      '<div class="b-chips">' + statusChip(t) + '<span class="chip soft">المدفوع ' + fmt(t.paid) + '</span></div>' +
      '<div class="b-acts">' +
      '<button class="b-act wa" id="waBtn">' + ic('wa', 16, true) + '<span>ابعت واتساب</span></button>' +
      '<button class="b-act pdf" id="pdfBtn">PDF</button>' +
      '</div>' +
      '</div>' +
      '<div class="card">' + custBlock(inv, 'cb') + '</div>' +
      '<div class="card"><div class="card-h"><span class="t">الأصناف</span><span class="tiny muted">' + (inv.lines || []).length + '</span></div>' + itemsRows(inv, 'b-row') + '</div>' +
      '<div class="card b-tot">' + totalsRows(t, 'doc-tr-wrap') + '</div>' +
      (inv.note ? '<div class="card"><div class="tiny muted">ملاحظات</div><div>' + esc(inv.note) + '</div></div>' : '');
  }

  function invoiceView(id) {
    var inv = findInv(id);
    if (!inv) return '<div class="empty"><div class="empty-t">الفاتورة مش موجودة</div><a class="btn" href="#/invoices">رجوع</a></div>';
    return INV_STYLE === 'b' ? invoiceViewB(inv) : invoiceViewA(inv);
  }

  function wireInvoice() {
    var id = route.id;
    var eb = $('#editBtn'); if (eb) eb.onclick = function () { openInvoiceSheet(id); };
    var p = $('#pdfBtn'); if (p) p.onclick = function () { doPdf(id); };
    var w = $('#waBtn'); if (w) w.onclick = function () { doWa(id); };
  }

  /* ---------- data (items + customers) ---------- */
  function dataView() {
    var body = '';
    if (ui.dataTab === 'items') {
      var items = S.items.slice().sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ar'); });
      body = items.length ? '<div class="card list">' + items.map(function (x) {
        return '<div class="li"><div class="li-main"><div class="li-t">' + esc(x.name) + '</div>' +
          '<div class="li-s">' + esc(x.unit || '') + (x.cost ? ' · تكلفة ' + fmt(x.cost) : '') + '</div></div>' +
          '<div class="li-end"><div class="amt"><b class="num">' + fmt(x.sale) + '</b><span class="egp">ج.م</span></div></div>' +
          '<button class="icon-btn sm" data-edit-item="' + x.id + '">' + ic('edit') + '</button></div>';
      }).join('') + '</div>'
        : '<div class="empty"><div class="empty-ic">' + ic('box', 52) + '</div><div class="empty-t">لسه مفيش أصناف</div><div class="empty-s">زوّد أصنافك وأسعارها مرة واحدة وهتظهر في كل فاتورة</div></div>';
      body += '<button class="btn wide" id="addItem">+ صنف جديد</button>';
    } else {
      var cs = S.customers.slice().sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ar'); });
      var impBar = '<div class="imp-bar">' +
        '<button class="btn ghost imp" id="impXls">' + ic('sheet', 18) + '<span>استيراد من Excel</span></button>' +
        '<button class="btn ghost imp" id="impVcf">' + ic('person', 18) + '<span>ملف جهات الاتصال</span></button>' +
        '<input type="file" id="impXlsFile" accept=".xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" hidden>' +
        '<input type="file" id="impVcfFile" accept=".vcf,text/vcard,text/x-vcard,text/directory" hidden>' +
        '</div>' +
        '<button class="btn ghost imp wide" id="impContacts">' + ic('person', 18) + '<span>من جهات الاتصال (أندرويد)</span></button>';
      body = impBar + (cs.length ? '<div class="card list">' + cs.map(function (c) {
        var ph = waPhone(c.phone);
        return '<div class="li"><div class="li-main"><div class="li-t">' + esc(c.name) + '</div>' +
          '<div class="li-s">' + esc(c.phone ? showPhone(c.phone) : 'بدون تليفون') + (c.area ? ' · ' + esc(c.area) : '') + '</div></div>' +
          (ph ? '<a class="icon-btn sm" href="https://wa.me/' + ph + '" target="_blank" rel="noopener">' + ic('wa', 18, true) + '</a>' : '') +
          '<button class="icon-btn sm" data-edit-cust="' + c.id + '">' + ic('edit') + '</button></div>';
      }).join('') + '</div>'
        : '<div class="empty"><div class="empty-ic">' + ic('person', 52) + '</div><div class="empty-t">لسه مفيش عملاء</div><div class="empty-s">زوّد عملاءك مرة واحدة، أو استوردهم كلهم من ملف أو من جهات الاتصال</div></div>');
      body += '<button class="btn wide" id="addCust2">+ عميل جديد</button>';
    }
    return '<div class="seg">' +
      '<button class="seg-b' + (ui.dataTab === 'items' ? ' on' : '') + '" data-tab="items">الأصناف</button>' +
      '<button class="seg-b' + (ui.dataTab === 'customers' ? ' on' : '') + '" data-tab="customers">العملاء</button>' +
      '</div>' + body;
  }
  function wireData() {
    $$('[data-tab]').forEach(function (b) { b.onclick = function () { ui.dataTab = b.getAttribute('data-tab'); render(); }; });
    var ai = $('#addItem'); if (ai) ai.onclick = function () { itemSheet(''); };
    var ac = $('#addCust2'); if (ac) ac.onclick = function () { customerSheet(''); };
    var ix = $('#impXls'); if (ix) ix.onclick = function () { $('#impXlsFile').click(); };
    var ixf = $('#impXlsFile'); if (ixf) ixf.onchange = function () {
      var f = this.files && this.files[0]; this.value = '';
      if (f && window.BeboImport) window.BeboImport.fromFile(f);
    };
    var ict = $('#impContacts'); if (ict) ict.onclick = function () { if (window.BeboImport) window.BeboImport.fromContacts(); };
    var iv = $('#impVcf'); if (iv) iv.onclick = function () { var f = $('#impVcfFile'); if (f) f.click(); };
    var ivf = $('#impVcfFile'); if (ivf) ivf.onchange = function () {
      var f = this.files && this.files[0]; this.value = '';
      if (f && window.BeboImport) window.BeboImport.fromFile(f);
    };
    $$('[data-edit-item]').forEach(function (b) { b.onclick = function () { itemSheet(b.getAttribute('data-edit-item')); }; });
    $$('[data-edit-cust]').forEach(function (b) { b.onclick = function () { customerSheet(b.getAttribute('data-edit-cust')); }; });
  }

  /* ---------- sheets: item / customer ---------- */
  function itemSheet(id) {
    var it = id ? findItem(id) : { id: '', name: '', unit: 'شيكارة', sale: '', cost: '' };
    if (!it) return;
    openSheet('<div class="sheet-h">' + (id ? 'تعديل صنف' : 'صنف جديد') + '</div>' +
      '<label class="fld"><span>اسم الصنف</span><input class="inp" id="fName" value="' + esc(it.name) + '" placeholder="فايبر جلاس HL-200"></label>' +
      '<label class="fld"><span>الوحدة</span><input class="inp" id="fUnit" list="unitList" value="' + esc(it.unit) + '"></label>' +
      '<datalist id="unitList">' + ['شيكارة', 'كيلو', 'كجم', 'علبة', 'جركن', 'كرتونة', 'برميل', 'صفيحة', 'لتر', 'متر'].map(function (u) { return '<option value="' + u + '">'; }).join('') + '</datalist>' +
      '<div class="two">' +
      '<label class="fld"><span>سعر البيع</span><input class="inp num" id="fSale" type="number" inputmode="decimal" min="0" step="any" value="' + esc(it.sale) + '"></label>' +
      '<label class="fld"><span>سعر التكلفة</span><input class="inp num" id="fCost" type="number" inputmode="decimal" min="0" step="any" value="' + esc(it.cost) + '" placeholder="اختياري"></label>' +
      '</div>' +
      '<div class="sheet-actions"><button class="btn ghost" data-cancel>إلغاء</button><button class="btn" id="fSave">حفظ</button></div>' +
      (id ? '<button class="btn link danger wide" id="fDel">حذف الصنف</button>' : ''));
    if (id) $('#fDel').onclick = function () {
      var nm = $('#fName').value.trim() || it.name;
      confirmSheet('تحذف الصنف «' + nm + '»؟', function () {
        S.items = S.items.filter(function (x) { return x.id !== id; });
        save(); render(); toast('اتحذف');
      }, function () { itemSheet(id); });
    };
    $('#fSave').onclick = function () {
      var name = $('#fName').value.trim();
      if (!name) { toast('اكتب اسم الصنف'); return; }
      var obj = { name: name, unit: $('#fUnit').value.trim() || 'وحدة', sale: numOr($('#fSale').value), cost: numOr($('#fCost').value) };
      if (id) Object.assign(findItem(id), obj); else S.items.push(Object.assign({ id: uid() }, obj));
      save(); closeSheet(); render(); toast('اتحفظ ✓');
    };
    $('[data-cancel]').onclick = closeSheet;
  }

  function itemPickerSheet(idx) {
    var l = draft && draft.lines[idx]; if (!l) return;
    var items = S.items.slice().sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ar'); });
    var body = items.length
      ? '<div class="pick-list">' + items.map(function (x) {
        return '<button class="pick-row" data-pick-id="' + esc(x.id) + '"><span class="pr-n">' + esc(x.name) + '</span>' +
          '<span class="pr-p num">' + fmt(x.sale) + ' <em>ج.م</em></span></button>';
      }).join('') + '</div>'
      : '<div class="empty-s" style="color:#1B3A5A">لسه مفيش أصناف — زوّد أصنافك من «المخزون» الأول.</div>';
    openSheet('<div class="sheet-h">اختر الصنف</div>' + body);
    Array.prototype.forEach.call(document.querySelectorAll('[data-pick-id]'), function (b) {
      b.onclick = function () {
        var it = findItem(b.getAttribute('data-pick-id'));
        if (it) {
          l.itemId = it.id; l.name = it.name; l.unit = it.unit || '';
          if (!l.price) l.price = it.sale || '';
          var w = UNIT_WEIGHT[l.unit]; if (w != null) l.qty = w;
          saveDraft();
        }
        openInvoiceSheet('', true);
      };
    });
  }

  function customerSheet(id, pickAfter) {
    var c = id ? findCust(id) : { id: '', name: '', phone: '', area: '', note: '' };
    if (!c) return;
    openSheet('<div class="sheet-h">' + (id ? 'تعديل عميل' : 'عميل جديد') + '</div>' +
      '<label class="fld"><span>الاسم</span><input class="inp" id="cName" value="' + esc(c.name) + '" placeholder="شركة النور للبوليستر"></label>' +
      '<label class="fld"><span>التليفون</span><input class="inp num" id="cPhone" type="tel" inputmode="tel" value="' + esc(showPhone(c.phone)) + '" placeholder="01xxxxxxxxx"></label>' +
      '<label class="fld"><span>المنطقة</span><input class="inp" id="cArea" value="' + esc(c.area) + '" placeholder="المرج - القاهرة"></label>' +
      '<label class="fld"><span>ملاحظات</span><input class="inp" id="cNote" value="' + esc(c.note) + '" placeholder="اختياري"></label>' +
      '<div class="sheet-actions"><button class="btn ghost" data-cancel>إلغاء</button><button class="btn" id="cSave">حفظ</button></div>' +
      (id ? '<button class="btn link danger wide" id="cDel">حذف العميل</button>' : ''));
    if (id) $('#cDel').onclick = function () {
      var nm = $('#cName').value.trim() || c.name;
      confirmSheet('تحذف العميل «' + nm + '»؟ الفواتير القديمة مش هتتأثر.', function () {
        S.customers = S.customers.filter(function (x) { return x.id !== id; });
        save(); render(); toast('اتحذف');
      }, function () { customerSheet(id, pickAfter); });
    };
    $('#cSave').onclick = function () {
      var name = $('#cName').value.trim();
      if (!name) { toast('اكتب اسم العميل'); return; }
      var obj = { name: name, phone: normPhone($('#cPhone').value), area: $('#cArea').value.trim(), note: $('#cNote').value.trim() };
      var saved;
      if (id) { saved = findCust(id); Object.assign(saved, obj); }
      else { saved = Object.assign({ id: uid() }, obj); S.customers.push(saved); }
      save();
      if (pickAfter && draft) {
        draft.customerId = saved.id; draft.cName = saved.name; draft.cPhone = saved.phone; draft.cArea = saved.area; saveDraft();
        openInvoiceSheet('', true); toast('اتحفظ ✓'); return;
      }
      closeSheet();
      render(); toast('اتحفظ ✓');
    };
    $('[data-cancel]').onclick = function () { if (pickAfter && draft) { openInvoiceSheet('', true); } else { closeSheet(); } };
  }

  /* ---------- more / settings / backup ---------- */
  function storageInfo() {
    var bytes = 0;
    try { for (var k in localStorage) { if (Object.prototype.hasOwnProperty.call(localStorage, k)) bytes += (localStorage[k].length + k.length) * 2; } } catch (e) { }
    var quota = 5 * 1024 * 1024;
    var pct = Math.min(100, Math.round(bytes / quota * 100));
    if (bytes > 0 && pct < 1) pct = 1;
    return { kb: Math.round(bytes / 1024), pct: pct };
  }
  function moreView() {
    var st = S.settings, si = storageInfo();
    var build = (document.querySelector('meta[name="build"]') || {}).content || 'v1';
    return '' +
      '<div class="card">' +
      '<div class="card-h"><span class="t">بيانات المحل</span></div>' +
      '<label class="fld"><span>الاسم على الفاتورة</span><input class="inp" id="sName" value="' + esc(st.bizName) + '"></label>' +
      '<label class="fld"><span>التليفون</span><input class="inp num" id="sPhone" type="tel" inputmode="tel" value="' + esc(st.bizPhone) + '"></label>' +
      '<label class="fld"><span>العنوان</span><input class="inp" id="sAddr" value="' + esc(st.bizAddr) + '"></label>' +
      '<button class="btn wide" id="sSave">حفظ البيانات</button>' +
      '</div>' +

      '<div class="card">' +
      '<div class="between"><div class="t">صوت التأكيد</div>' +
      '<label class="sw"><input type="checkbox" id="sndTgl"' + (st.sound !== false ? ' checked' : '') + '><span></span></label></div>' +
      '</div>' +

      '<div class="card">' +
      '<div class="card-h"><span class="t">نسخة احتياطية</span></div>' +
      '' +
      '<div class="two"><button class="btn ghost" id="expBtn">تصدير نسخة</button><button class="btn ghost" id="impBtn">استيراد نسخة</button></div>' +
      '<input type="file" id="impFile" accept="application/json,.json" hidden>' +
      (st.lastBackup ? '<div class="tiny muted" style="margin-top:10px">آخر نسخة: ' + dmy(st.lastBackup) + '</div>' : '') +
      '</div>' +

      '<div class="card">' +
      '<div class="card-h"><span class="t">التخزين</span><span class="tiny muted">' + si.pct + '%</span></div>' +
      '<div class="bar"><i style="width:' + si.pct + '%"></i></div>' +
      '</div>' +

      '<div class="card">' +
      '<div class="between"><span class="t">الإصدار</span><span class="tiny muted">' + build + '</span></div>' +
      '<button class="btn ghost wide" id="updBtn" style="margin-top:10px">اتأكد من التحديث</button>' +
      '</div>' +
      '<div class="tiny muted center" style="margin:6px 0 20px">بيبو للخامات · تطبيق الفواتير</div>';
  }
  function wireMore() {
    $('#sSave').onclick = function () {
      S.settings.bizName = $('#sName').value.trim() || 'بيبو للخامات';
      S.settings.bizPhone = $('#sPhone').value.trim();
      S.settings.bizAddr = $('#sAddr').value.trim();
      save(); toast('اتحفظ ✓');
    };
    var snd = $('#sndTgl');
    if (snd) snd.onchange = function () {
      S.settings.sound = this.checked; save();
      if (this.checked) playSfx();
    };
    $('#expBtn').onclick = exportBackup;
    $('#impBtn').onclick = function () { $('#impFile').click(); };
    $('#impFile').onchange = function () {
      var f = this.files && this.files[0]; if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        try {
          var j = JSON.parse(rd.result);
          var d = j.data || j;
          if (!d || !d.invoices) throw new Error('bad');
          confirmSheet('الاستيراد هيمسح البيانات الحالية ويحط نسخة ' + (j.exportedAt ? dmy(String(j.exportedAt).slice(0, 10)) : '') + '. نكمل؟', function () {
            S.items = d.items || []; S.customers = d.customers || []; S.invoices = d.invoices || [];
            S.settings = Object.assign(S.settings, d.settings || {});
            save(); render(); toast('تم الاستيراد ✓');
          });
        } catch (e) { toast('الملف مش نسخة بيبو'); }
      };
      rd.readAsText(f);
      this.value = '';
    };
    $('#updBtn').onclick = function () { if (window.beboCheckUpdate) window.beboCheckUpdate(true); };
  }

  function exportBackup() {
    var payload = { app: 'bebo', version: 1, exportedAt: new Date().toISOString(), data: S };
    var blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    var name = 'نسخة-بيبو-' + todayStr() + '.json';
    shareOrDownload(blob, name, 'نسخة احتياطية — بيبو');
    S.settings.lastBackup = todayStr(); save();
  }

  /* ---------- sharing ---------- */
  function download(blob, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  function shareOrDownload(blob, name, title) {
    var file = null;
    try { file = new File([blob], name, { type: blob.type || 'application/octet-stream' }); } catch (e) { }
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: title }).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        download(blob, name);
      });
    } else download(blob, name);
  }
  function waPhone(p) {
    var d = String(p || '').replace(/\D/g, '');
    if (!d) return '';
    if (d.indexOf('20') === 0 && d.length >= 12) return d;
    if (d.charAt(0) === '0' && d.length === 11) return '20' + d.slice(1);
    if (d.length === 10) return '20' + d;
    return d;
  }
  window.BeboWaPhone = waPhone;

  function buildPdf(id) {
    var inv = findInv(id);
    if (!inv) return Promise.reject(new Error('no invoice'));
    return window.BeboPDF.build(inv, S.settings);
  }
  function doPdf(id) {
    toast('بجهّز الـPDF…');
    buildPdf(id).then(function (r) {
      shareOrDownload(r.blob, r.name, 'فاتورة بيبو رقم ' + findInv(id).no);
    }).catch(function (e) { console.error(e); toast('مش عارف أعمل PDF — جرب تاني'); });
  }
  function doWa(id) {
    var inv = findInv(id);
    toast('بجهّز الـPDF…');
    buildPdf(id).then(function (r) {
      var t = invTotals(inv);
      var msg = 'فاتورة بيبو رقم ' + inv.no + ' — ' + fmt(t.total) + ' ج.م';
      var file = null;
      try { file = new File([r.blob], r.name, { type: 'application/pdf' }); } catch (e) { }
      var fallback = function () {
        download(r.blob, r.name);
        playSfx();
        var ph = waPhone(inv.cPhone);
        setTimeout(function () { window.open('https://wa.me/' + (ph || '') + '?text=' + encodeURIComponent(msg), '_blank'); }, 700);
      };
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: r.name, text: msg })
          .then(function () { playSfx(); })
          .catch(function (err) {
            if (err && err.name === 'AbortError') return;
            fallback();
          });
      } else fallback();
    }).catch(function (e) { console.error(e); toast('مش عارف أعمل PDF — جرب تاني'); });
  }

  /* ---------- delegation (installed once) ---------- */
  var delegationOn = false;
  function installDelegation() {
    if (delegationOn) return; delegationOn = true;
    var view = document.body;
    view.addEventListener('change', function (e) {
      if (!invSheetOpen || !draft) return;
      if (e.target && e.target.id === 'fVat') { if (draft) { draft.vat = !!e.target.checked; saveDraft(); syncTotals(); } return; }
      var usel = e.target.closest('[data-unit]');
      if (usel && draft) {
        var ul = draft.lines[+usel.getAttribute('data-unit')];
        if (ul) {
          ul.unit = usel.value;
          var uw = UNIT_WEIGHT[ul.unit];
          if (uw != null) { ul.qty = uw; saveDraft(); redrawForm(); return; }
          saveDraft();
        }
        return;
      }
      var sel = e.target.closest('[data-item]'); if (!sel || !draft) return;
      var i = +sel.getAttribute('data-item'), val = sel.value;
      var l = draft.lines[i]; if (!l) return;
      if (!val) { l.itemId = ''; l.name = ''; l.unit = ''; }
      else {
        var it = findItem(val);
        l.itemId = val;
        if (it) {
          l.name = it.name; l.unit = it.unit || '';
          if (!l.price) l.price = it.sale || '';
          var iw = UNIT_WEIGHT[l.unit]; if (iw != null) l.qty = iw;
        }
      }
      saveDraft(); redrawForm();
    }, true);

    view.addEventListener('input', function (e) {
      if (!invSheetOpen || !draft) return;
      var el = e.target, d = draft;
      if (el.hasAttribute('data-qty')) { d.lines[+el.getAttribute('data-qty')].qty = el.value; saveDraft(); syncTotals(); }
      else if (el.hasAttribute('data-price')) { d.lines[+el.getAttribute('data-price')].price = el.value; saveDraft(); syncTotals(); }
      else if (el.hasAttribute('data-name')) { d.lines[+el.getAttribute('data-name')].name = el.value; saveDraft(); }
      else if (el.id === 'fDisc') { d.discount = el.value; saveDraft(); syncTotals(); }
      else if (el.id === 'fShip') { d.shipping = el.value; saveDraft(); syncTotals(); }
      else if (el.id === 'paidInp') { d.paid = el.value; saveDraft(); syncTotals(); }
      else if (el.id === 'fVat') { d.vat = !!el.checked; saveDraft(); syncTotals(); }
      else if (el.id === 'fNote') { d.note = el.value; saveDraft(); }
    });

    view.addEventListener('click', function (e) {
      if (!invSheetOpen || !draft) return;
      var pk = e.target.closest('[data-pick]');
      if (pk) { itemPickerSheet(+pk.getAttribute('data-pick')); return; }
      var rm = e.target.closest('[data-rm]'); if (!rm) return;
      var i = +rm.getAttribute('data-rm');
      if (draft.lines.length <= 1) draft.lines[0] = { itemId: '', name: '', unit: '', qty: 1, price: '' };
      else draft.lines.splice(i, 1);
      saveDraft(); redrawForm();
    });
  }

  window.BeboApp = {
    openSheet: openSheet, closeSheet: closeSheet, toast: toast, save: save, render: render,
    state: function () { return S; }, uid: uid, findCust: findCust
  };
  window.__bebotoast = toast;

  /* ---------- init ---------- */
  if (!SHOW_PAID_BADGE) document.documentElement.classList.add('no-paid-badge');
  if (!location.hash) location.replace('#/invoices');
  document.addEventListener('DOMContentLoaded', function () {
    installDelegation(); render();
    var fb0 = $('#fabNew'); if (fb0) fb0.addEventListener('click', function () { openInvoiceSheet(''); });
    window.addEventListener('beforeunload', function () { if (draft) saveDraft(); });
  });
  if (document.readyState !== 'loading') { installDelegation(); render(); }
})();
