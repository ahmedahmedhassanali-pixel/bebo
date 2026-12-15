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
      (res.add.length ? '' : '<div class="tiny muted center" style="margin:16px 0">مفيش عميل جديد في الملف.</div>') +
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
    var isVcf = /\.vcf$/.test(fname) || /vcard|text\/directory/.test(file.type || '');
    if (isVcf) {
      var fr0 = new FileReader();
      fr0.onload = function () {
        try {
          var pairs0 = parseVcf(fr0.result);
          if (!pairs0.length) { A.toast('الملف مش فيه أرقام'); return; }
          var res0 = prepare(pairs0);
          if (!res0.add.length) { nothingSheet(res0.dup ? ('كل الأرقام اللي في الملف موجودة قبل كده (' + res0.dup + ').') : 'مفيش أرقام صالحة في الملف.', 'ملف جهات الاتصال'); return; }
          showPreview(res0, 'ملف جهات الاتصال');
        } catch (e) { A.toast('مقدرتش أقرا الملف'); }
      };
      fr0.readAsText(file, 'utf-8');
      return;
    }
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


  /* ---------- vCard (.vcf) ---------- */
  function qpDecode(v) {
    var out = '', i = 0;
    v = String(v).replace(/=\r?\n/g, '');
    while (i < v.length) {
      var ch = v[i];
      if (ch === '=' && /^[0-9A-Fa-f]{2}$/.test(v.substr(i + 1, 2))) {
        out += String.fromCharCode(parseInt(v.substr(i + 1, 2), 16));
        i += 3;
      } else { out += ch; i++; }
    }
    try { return decodeURIComponent(escape(out)); } catch (e) { return out; }
  }
  function parseVcf(text) {
    var raw = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    var lines = raw.split('\n'), unfolded = [];
    for (var i = 0; i < lines.length; i++) {
      if (/^[ \t]/.test(lines[i]) && unfolded.length) unfolded[unfolded.length - 1] += lines[i].slice(1);
      else unfolded.push(lines[i]);
    }
    var cards = [], cur = null;
    unfolded.forEach(function (line) {
      if (/^BEGIN:VCARD/i.test(line)) { cur = { fn: '', n: '', tels: [] }; return; }
      if (/^END:VCARD/i.test(line)) { if (cur) cards.push(cur); cur = null; return; }
      if (!cur) return;
      var idx = line.indexOf(':');
      if (idx < 0) return;
      var head = line.slice(0, idx), val = line.slice(idx + 1);
      var key = head.split(';')[0].toUpperCase();
      if (/ENCODING=QUOTED-PRINTABLE/i.test(head) || /=\?UTF-8\?/i.test(val)) {
        if (/=\?UTF-8\?[BQ]\?/i.test(val)) {
          var m = /=\?UTF-8\?([BQ])\?([^?]*)\?=/i.exec(val);
          if (m) {
            try {
              val = m[1].toUpperCase() === 'B'
                ? decodeURIComponent(escape(atob(m[2])))
                : qpDecode(m[2].replace(/_/g, ' '));
            } catch (e) { }
          }
        } else val = qpDecode(val);
      }
      if (key === 'FN') cur.fn = cur.fn || val.trim();
      else if (key === 'N' && !cur.n) {
        var parts = val.split(';');
        cur.n = [parts[1] || '', parts[0] || ''].join(' ').trim();
      } else if (key === 'TEL') cur.tels.push(val.trim());
    });
    var pairs = [];
    cards.forEach(function (c) {
      var name = String(c.fn || c.n || '').trim();
      c.tels.forEach(function (t) { pairs.push({ name: name, phone: String(t || '').trim() }); });
    });
    return pairs;
  }

  /* ---------- contacts ---------- */
  function supported() {
    return ('contacts' in navigator) && ('ContactsManager' in window) && typeof navigator.contacts.select === 'function';
  }
  function unsupportedSheet() {
    A.openSheet('<div class="sheet-h">اختيار من جهات الاتصال</div>' +
      '<div class="small" style="line-height:1.7">المتصفح ده مش بيدعم الاختيار المباشر.</div>' +
      '<div class="pv-list" style="margin-top:12px">' +
      '<div class="pv-row"><span class="pv-n">صدّر جهات الاتصال من التليفون كملف .vcf، وبعدها اضغط «ملف جهات الاتصال»</span></div>' +
      '</div>' +
      '<div class="sheet-actions"><button class="btn ghost" data-cancel>تمام</button></div>');
    var cn = document.querySelector('#sheetWrap [data-cancel]');
    if (cn) cn.onclick = A.closeSheet;
  }
  function contactPairs(list) {
    var pairs = [];
    (list || []).forEach(function (c) {
      if (!c) return;
      var nm = c.name;
      nm = Array.isArray(nm) ? String(nm[0] || '') : String(nm || '');
      var tels = c.tel;
      if (!Array.isArray(tels)) tels = tels ? [tels] : [];
      tels.forEach(function (t) {
        var ph = String(t == null ? '' : t).trim();
        if (ph) pairs.push({ name: nm.trim(), phone: ph });
      });
    });
    return pairs;
  }
  function nothingSheet(msg, source) {
    A.openSheet('<div class="sheet-h">استيراد عملاء — ' + B.esc(source) + '</div>' +
      '<div class="small" style="line-height:1.7">' + B.esc(msg) + '</div>' +
      '<div class="tiny muted" style="margin:12px 0 4px">البديل: «ملف جهات الاتصال».</div>' +
      '<div class="sheet-actions"><button class="btn ghost" data-cancel>تمام</button></div>');
    var cn = document.querySelector('#sheetWrap [data-cancel]');
    if (cn) cn.onclick = A.closeSheet;
  }
  function fromContacts() {
    if (!supported()) { unsupportedSheet(); return; }
    var p;
    try { p = navigator.contacts.select(['name', 'tel'], { multiple: true }); }
    catch (e) { nothingSheet('المتصفح رفض فتح جهات الاتصال.', 'جهات الاتصال'); return; }
    Promise.resolve(p).then(function (list) {
      var pairs = contactPairs(list);
      if (!pairs.length) { nothingSheet('مختارتش أي رقم من الشاشة اللي فتحت.', 'جهات الاتصال'); return; }
      var res = prepare(pairs);
      if (!res.add.length) {
        nothingSheet(res.dup ? ('كل الأرقام اللي اخترتها موجودة عندك قبل كده (' + res.dup + ' رقم).')
          : 'الأرقام اللي اخترتها مش بصيغة تليفون صحيحة.', 'جهات الاتصال');
        return;
      }
      showPreview(res, 'جهات الاتصال');
    }).catch(function (e) {
      var n = (e && e.name) || '';
      if (n === 'AbortError') return;
      if (n === 'NotAllowedError' || n === 'SecurityError') { nothingSheet('المتصفح رفض الإذن بقراءة جهات الاتصال.', 'جهات الاتصال'); return; }
      if (n === 'TypeError') { unsupportedSheet(); return; }
      nothingSheet('حصلت مشكلة وانا بقرا جهات الاتصال.', 'جهات الاتصال');
    });
  }

  window.BeboImport = { fromFile: fromFile, fromContacts: fromContacts, _csv: parseCsv, _pairs: rowsToPairs, _prepare: prepare, _vcf: parseVcf, _contactPairs: contactPairs };
})();
