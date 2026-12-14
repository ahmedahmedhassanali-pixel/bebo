/* ===== بيبو — استيراد العملاء بالجملة ===== */
(function () {
  'use strict';
  var B = window.Bebo, A = window.BeboApp;

  /* ---------- CSV ---------- */
  function detectSep(text) {
    var line = String(text).split(/\r?\n/)[0] || '';
    var cands = [',', ';', '\t'], best = ',', bestN = -1;
    cands.forEach(function (s) {
      var n = line.split(s).length - 1;
      if (n > bestN) { bestN = n; best = s; }
    });
    return best;
  }
  function parseCsv(text) {
    text = String(text || '').replace(/^\uFEFF/, '');
    var sep = detectSep(text);
    var rows = [], row = [], cell = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += ch;
      } else if (ch === '"') q = true;
      else if (ch === sep) { row.push(cell); cell = ''; }
      else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else if (ch === '\r') { }
      else cell += ch;
    }
    if (cell.length || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return String(c).trim(); }); });
  }

  /* ---------- rows -> pairs ---------- */
  var NAME_H = ['name', 'الاسم', 'اسم', 'اسم العميل', 'العميل', 'customer', 'client', 'الاسم بالكامل'];
  var PHONE_H = ['phone', 'mobile', 'tel', 'telephone', 'رقم', 'الرقم', 'التليفون', 'تليفون', 'الهاتف', 'هاتف', 'الموبايل', 'موبايل', 'واتساب', 'whatsapp', 'number', 'رقم الموبايل'];

  function looksPhone(v) { var d = String(v == null ? '' : v).replace(/[^\d]/g, ''); return d.length >= 8 && d.length <= 15; }

  function rowsToPairs(rows) {
    if (!rows.length) return { pairs: [] };
    var width = Math.max.apply(null, rows.slice(0, 30).map(function (r) { return r.length; }));
    if (width < 2) return { pairs: [], error: 'الملف محتاج عمودين: الاسم والرقم' };

    var first = rows[0].map(function (c) { return String(c == null ? '' : c).trim().toLowerCase(); });
    var ni = -1, pi = -1;
    for (var i = 0; i < first.length; i++) {
      if (pi < 0 && PHONE_H.indexOf(first[i]) >= 0) { pi = i; continue; }
      if (ni < 0 && NAME_H.indexOf(first[i]) >= 0) { ni = i; continue; }
    }
    var hasHeader = (ni >= 0 || pi >= 0);
    var start = hasHeader ? 1 : 0;

    if (ni < 0 && pi < 0) {
      var sample = rows.slice(0, Math.min(rows.length, 30)), score = [];
      for (var c = 0; c < width; c++) {
        var n = 0;
        sample.forEach(function (r) { if (looksPhone(r[c])) n++; });
        score.push(n);
      }
      pi = score.indexOf(Math.max.apply(null, score));
      ni = pi === 0 ? 1 : 0;
    }
    if (ni < 0) ni = (pi === 0 ? 1 : 0);
    if (pi < 0) pi = (ni === 0 ? 1 : 0);
    if (ni === pi) ni = pi === 0 ? 1 : 0;

    var pairs = [];
    for (var r2 = start; r2 < rows.length; r2++) {
      var nm = String(rows[r2][ni] == null ? '' : rows[r2][ni]).trim();
      var ph = String(rows[r2][pi] == null ? '' : rows[r2][pi]).trim();
      if (!nm && !ph) continue;
      pairs.push({ name: nm, phone: ph });
    }
    return { pairs: pairs, hasHeader: hasHeader, nameIdx: ni, phoneIdx: pi };
  }

  /* ---------- prepare (dedupe) ---------- */
  function prepare(pairs) {
    var S = A.state(), seen = {};
    S.customers.forEach(function (c) { var k = B.normPhone(c.phone); if (k) seen[k] = 1; });
    var add = [], dup = 0, noPhone = 0;
    pairs.forEach(function (p) {
      var phone = B.normPhone(p.phone);
      var name = String(p.name || '').trim().slice(0, 60);
      if (!phone) { noPhone++; return; }
      if (!name) name = B.showPhone(phone);
      if (seen[phone]) { dup++; return; }
      seen[phone] = 1;
      add.push({ name: name, phone: phone });
    });
    return { add: add, dup: dup, noPhone: noPhone };
  }

  /* ---------- preview ---------- */
  function showPreview(res, source) {
    var rows = res.add.slice(0, 6).map(function (c) {
      return '<div class="pv-row"><span class="pv-n">' + B.esc(c.name) + '</span><span class="pv-p num">' + B.esc(B.showPhone(c.phone)) + '</span></div>';
    }).join('');
    var html = '<div class="sheet-h">استيراد عملاء — ' + B.esc(source) + '</div>' +
      '<div class="pv-stats">' +
      '<div class="pv-s ok"><b>' + res.add.length + '</b><span>هيتضاف</span></div>' +
      '<div class="pv-s dup"><b>' + res.dup + '</b><span>موجود قبل كده</span></div>' +
      '<div class="pv-s bad"><b>' + res.noPhone + '</b><span>من غير رقم</span></div>' +
      '</div>' +
      (res.add.length ? '<div class="pv-list">' + rows + (res.add.length > 6 ? '<div class="pv-more tiny muted">و' + (res.add.length - 6) + ' كمان…</div>' : '') + '</div>' : '') +
      (res.add.length ? '<div class="tiny muted center" style="margin:10px 0 4px">المكرر بيتشال لوحده، والرقم بيتحفظ بالكود الدولي <span dir="ltr">+20</span></div>'
        : '<div class="tiny muted center" style="margin:16px 0">مفيش عميل جديد يتضاف من الملف ده.</div>') +
      '<div class="sheet-actions">' +
      '<button class="btn ghost" data-cancel>إلغاء</button>' +
      (res.add.length ? '<button class="btn" id="pvAdd">أضف ' + res.add.length + ' عميل</button>' : '') +
      '</div>';
    A.openSheet(html);
    var cn = document.querySelector('#sheetWrap [data-cancel]');
    if (cn) cn.onclick = A.closeSheet;
    var ok = document.getElementById('pvAdd');
    if (ok) ok.onclick = function () { commit(res.add); };
  }

  function commit(add) {
    var S = A.state();
    add.forEach(function (c) {
      S.customers.push({ id: A.uid(), name: c.name, phone: c.phone, area: '', note: '' });
    });
    A.save(); A.closeSheet(); A.render();
    A.toast('اتضاف ' + add.length + ' عميل ✓');
  }

  /* ---------- Excel ---------- */
  var xlsxPromise = null;
  function loadXlsx() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    if (xlsxPromise) return xlsxPromise;
    xlsxPromise = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = 'libs/xlsx.full.min.js';
      s.onload = function () { window.XLSX ? res(window.XLSX) : rej(new Error('no xlsx')); };
      s.onerror = function () { rej(new Error('load fail')); };
      document.head.appendChild(s);
    });
    return xlsxPromise;
  }

  /* CSV from Excel on Arabic Windows is often windows-1256 */
  function readTextSmart(file, cb) {
    var fr = new FileReader();
    fr.onload = function () {
      var buf = fr.result, txt = '';
      try { txt = new TextDecoder('utf-8').decode(buf); } catch (e) { txt = ''; }
      if (txt.indexOf('\uFFFD') >= 0) {
        try {
          var alt = new TextDecoder('windows-1256').decode(buf);
          if (alt.indexOf('\uFFFD') < 0) txt = alt;
        } catch (e2) { }
      }
      cb(txt);
    };
    fr.readAsArrayBuffer(file);
  }

  function fromFile(file) {
    var fname = String(file.name || '').toLowerCase();
    var isCsv = /\.csv$/.test(fname) || /text\/csv/.test(file.type || '');
    if (isCsv) {
      readTextSmart(file, function (txt) {
        try {
          var parsed = rowsToPairs(parseCsv(txt));
          if (parsed.error) { A.toast(parsed.error); return; }
          if (!parsed.pairs.length) { A.toast('الملف فاضي'); return; }
          showPreview(prepare(parsed.pairs), 'ملف CSV');
        } catch (e) { A.toast('مقدرتش أقرا الملف'); }
      });
      return;
    }
    A.toast('بقرا الملف…');
    loadXlsx().then(function (XLSX) {
      var fr = new FileReader();
      fr.onload = function () {
        try {
          var wb = XLSX.read(new Uint8Array(fr.result), { type: 'array' });
          var sh = wb.Sheets[wb.SheetNames[0]];
          var raw = XLSX.utils.sheet_to_json(sh, { header: 1, raw: false, defval: '' });
          var rows = raw.map(function (r) { return r.map(function (c) { return String(c == null ? '' : c); }); });
          var parsed = rowsToPairs(rows);
          if (parsed.error) { A.toast(parsed.error); return; }
          if (!parsed.pairs.length) { A.toast('الملف فاضي'); return; }
          showPreview(prepare(parsed.pairs), 'Excel');
        } catch (e) { A.toast('الملف مش مقروء — جرّب تحفظه CSV'); }
      };
      fr.readAsArrayBuffer(file);
    }).catch(function () { A.toast('مش عارف أحمّل قارئ Excel — جرّب CSV'); });
  }

  /* ---------- contacts ---------- */
  function supported() {
    return ('contacts' in navigator) && ('ContactsManager' in window) && typeof navigator.contacts.select === 'function';
  }
  function unsupportedSheet() {
    A.openSheet('<div class="sheet-h">اختيار من جهات الاتصال</div>' +
      '<div class="small" style="line-height:1.7">المتصفح اللي فاتح بيه مش بيدعم اختيار جهات الاتصال مباشرة. عندك بديلين في نفس الشاشة:</div>' +
      '<div class="pv-list" style="margin-top:12px">' +
      '<div class="pv-row"><span class="pv-n">1) استيراد من Excel</span></div>' +
      '<div class="pv-row"><span class="pv-n">2) إضافة عميل واحد بإيدك</span></div>' +
      '</div>' +
      '<div class="tiny muted" style="margin:10px 0 4px">الاختيار المباشر بيشتغل على كروم في الأندرويد. لو فاتح من سفاري أو من داخل واتساب، افتح اللينك في كروم.</div>' +
      '<div class="sheet-actions"><button class="btn ghost" data-cancel>تمام</button></div>');
    var cn = document.querySelector('#sheetWrap [data-cancel]');
    if (cn) cn.onclick = A.closeSheet;
  }
  function fromContacts() {
    if (!supported()) { unsupportedSheet(); return; }
    navigator.contacts.select(['name', 'tel'], { multiple: true }).then(function (list) {
      if (!list || !list.length) return;
      var pairs = list.map(function (c) {
        return {
          name: (c.name && c.name[0]) || '',
          phone: (c.tel && c.tel[0]) || ''
        };
      });
      showPreview(prepare(pairs), 'جهات الاتصال');
    }).catch(function (e) {
      if (e && e.name === 'AbortError') return;
      A.toast('مقدرتش أفتح جهات الاتصال');
    });
  }

  window.BeboImport = { fromFile: fromFile, fromContacts: fromContacts, _csv: parseCsv, _pairs: rowsToPairs, _prepare: prepare };
})();
