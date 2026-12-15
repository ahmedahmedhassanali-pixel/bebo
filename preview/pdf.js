/* ===== بيبو — توليد PDF الفاتورة (A4، متعدد الصفحات) ===== */
(function () {
  'use strict';
  var B = window.Bebo;

  var LOGO = '<svg viewBox="0 0 64 64" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">' +
    '<circle cx="32" cy="32" r="31" fill="#F4C542"/>' +
    '<path d="M21 46 V24 H43" fill="none" stroke="#0F2A44" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M21 24 L14 31" fill="none" stroke="#0F2A44" stroke-width="4.6" stroke-linecap="round"/>' +
    '<path d="M37 24 V33" fill="none" stroke="#0F2A44" stroke-width="3" stroke-linecap="round"/>' +
    '<rect x="30.5" y="33" width="13" height="10" rx="2" fill="#0F2A44"/>' +
    '<rect x="16" y="44" width="34" height="4" rx="2" fill="#0F2A44"/>' +
    '</svg>';

  var CSS = '' +
    '#pdfHost{position:fixed;left:-12000px;top:0;width:794px;z-index:-1}' +
    '.pdf-meas{font-family:Cairo,"Noto Kufi Arabic",Tahoma,sans-serif;direction:rtl;color:#12202E;background:#fff}' +
    '.pdf-meas.w794{width:794px}' +
    '.pdf-meas.w738{width:738px}' +
    '.pdf-page{width:794px;height:1123px;overflow:hidden;background:#fff;color:#12202E;' +
    'font-family:Cairo,"Noto Kufi Arabic",Tahoma,sans-serif;direction:rtl;display:flex;flex-direction:column;position:relative}' +

    /* ---- header ---- */
    '.pg-head{background:#14304F;color:#fff;padding:24px 30px 22px;display:flex;align-items:center;justify-content:space-between;position:relative}' +
    '.pg-head:after{content:"";position:absolute;left:0;right:0;bottom:0;height:4px;background:#C9A227}' +
    '.pg-brand{display:flex;align-items:center;gap:16px;flex:0 0 auto}' +
    '.pg-logo{width:54px;height:54px;flex:0 0 auto}' +
    '.pg-btxt{flex:0 0 auto;padding-right:2px}' +
    '.pg-name{font-size:25px;font-weight:700;line-height:1.25;white-space:nowrap}' +
    '.pg-tag{font-size:12px;color:rgba(255,255,255,.8);margin-top:4px;white-space:nowrap}' +
    '.pg-meta{text-align:left;min-width:200px;flex:0 0 auto;padding-left:2px}' +
    '.pg-kicker{font-size:12px;font-weight:600;color:rgba(255,255,255,.78)}' +
    '.pg-no{font-size:25px;font-weight:700;margin-top:3px;font-variant-numeric:tabular-nums;direction:ltr;text-align:left}' +
    '.pg-date{font-size:12.5px;color:rgba(255,255,255,.9);margin-top:5px}' +
    '.pg-chip{display:inline-block;margin-top:9px;font-size:11.5px;font-weight:700;padding:4px 12px;border-radius:999px;color:#fff}' +
    '.pg-chip.ok{background:#1E7B4F}.pg-chip.part{background:#B9871F}.pg-chip.no{background:#B23A32}' +

    /* slim header for pages 2+ */
    '.pg-slim{background:#14304F;color:#fff;padding:14px 30px 13px;display:flex;align-items:center;justify-content:space-between;position:relative}' +
    '.pg-slim:after{content:"";position:absolute;left:0;right:0;bottom:0;height:3px;background:#C9A227}' +
    '.pg-slim .s1{display:flex;align-items:center;gap:12px;font-size:15px;font-weight:700;flex:0 0 auto}' +
    '.pg-slim .slogo{width:30px;height:30px;flex:0 0 auto}' +
    '.pg-slim .s2{font-size:12px;color:rgba(255,255,255,.85);font-variant-numeric:tabular-nums}' +

    /* ---- body ---- */
    '.pg-body{padding:22px 30px 4px;flex:1 1 auto;display:flex;flex-direction:column;min-height:0}' +
    '.p-cust{border:1px solid #E3E9F0;border-right:4px solid #14304F;border-radius:8px;padding:13px 16px;background:#F7F9FC;margin-bottom:16px;display:flex;justify-content:space-between;align-items:center;gap:18px}' +
    '.p-cust-l2{text-align:left;font-size:12.5px;color:#4A5A63;line-height:1.7}' +
    '.p-cust-l2 b{display:block;font-size:11px;color:#1C3A5A;font-weight:700;margin-bottom:3px}' +
    '.p-cust-h{font-size:11.5px;color:#14304F}' +
    '.p-cust-n{font-size:19px;font-weight:700;margin-top:3px;color:#0F2A44}' +
    '.p-cust-l{font-size:12.5px;color:#4A5A63;margin-top:4px}' +

    /* table */
    '.p-thead{display:flex;align-items:center;background:#EDF2F8;color:#0F2A44;font-size:12px;font-weight:700;' +
    'border-bottom:1.5px solid #14304F;border-radius:7px 7px 0 0}' +
    '.p-trow{display:flex;align-items:center;font-size:13px;border-bottom:1px solid #E9EEF3;page-break-inside:avoid}' +
    '.p-trow.alt{background:#FAFBFD}' +
    '.p-thead>div,.p-trow>div{padding:10px 7px}' +
    '.c1{width:34px;flex:0 0 auto;text-align:center}' +
    '.c2{flex:1 1 auto;min-width:0;padding-right:10px!important}' +
    '.c3{width:100px;flex:0 0 auto;text-align:center}' +
    '.c4{width:68px;flex:0 0 auto;text-align:center}' +
    '.c5{width:92px;flex:0 0 auto;text-align:center}' +
    '.c6{width:106px;flex:0 0 auto;text-align:center}' +
    '.p-trow .nm{font-weight:600;line-height:1.35}' +
    '.p-trow .b{font-weight:700;color:#0F2A44}' +

    /* bottom: tafqeet + notes + totals */
    '.p-bottom-row{display:flex;justify-content:space-between;align-items:flex-start;gap:20px;margin-top:18px}' +
    '.p-left{flex:1 1 auto;min-width:0}' +
    '.p-taf{background:#FFF9E6;border:1px solid #F0E2B4;border-radius:8px;padding:10px 13px;font-size:12.5px;color:#6B5300;line-height:1.6}' +
    '.p-taf b{display:block;font-size:11.5px;color:#8A6D1F;font-weight:700;margin-bottom:3px}' +
    '.p-note{margin-top:12px;font-size:12.5px;color:#4A5A63;line-height:1.6}' +
    '.p-note b{color:#0F2A44}' +
    '.p-sign{margin-top:26px;display:flex;align-items:flex-end;gap:10px;font-size:11.5px;color:#14304F}' +
    '.p-sign i{display:block;flex:1 1 auto;border-bottom:1px dotted #9FB0BE;height:14px}' +
    '.p-tot{width:330px;flex:0 0 auto;border:1px solid #E3E9F0;border-radius:10px;overflow:hidden;background:#fff}' +
    '.p-tot-h{background:#14304F;color:#fff;font-size:12.5px;font-weight:700;padding:9px 14px}' +
    '.p-tot-b{padding:6px 14px 10px}' +
    '.p-tr{display:flex;justify-content:space-between;align-items:center;font-size:13px;padding:5px 0;color:#31414F}' +
    '.p-tr span:first-child{color:#5A6B78}' +
    '.p-tr.grand{font-size:18px;font-weight:700;color:#0F2A44;border-top:1.5px solid #14304F;margin-top:7px;padding-top:9px}' +
    '.p-tr.grand span:first-child{color:#0F2A44;font-weight:700}' +
    '.p-tr.paid{font-size:13px;padding-top:8px;border-top:1px solid #EDF1F5;margin-top:7px}' +
    '.p-tr.rem{font-weight:700;color:#B23A32}' +
    '.p-tr.rem span:first-child{color:#B23A32;font-weight:700}' +
    '.p-tr.rem.done{color:#1E7B4F}.p-tr.rem.done span:first-child{color:#1E7B4F}' +

    /* footer */
    '.pg-foot{margin-top:auto;border-top:1px solid #E3E9F0;padding:11px 30px 13px;display:flex;justify-content:space-between;align-items:center;font-size:11px;color:#14304F}' +
    '.pg-foot .fr{display:flex;flex-direction:column;gap:2px}' +
    '.pg-foot .fb{color:#0F2A44;font-weight:700;font-size:11.5px}' +
    '.pg-foot .fl{font-variant-numeric:tabular-nums}' +
    '.num{font-variant-numeric:tabular-nums;direction:ltr;unicode-bidi:isolate;display:inline-block}';

  var styleInjected = false;
  function injectStyle() {
    if (styleInjected) return;
    var s = document.createElement('style');
    s.textContent = CSS;
    document.head.appendChild(s);
    styleInjected = true;
  }

  function esc(s) { return B.esc(s); }
  function n(v) { return '<span class="num">' + B.fmt(v) + '</span>'; }

  /* ---------- pieces ---------- */
  function statusOf(t) {
    if (t.rem <= 0) return { cls: 'ok', txt: 'مدفوعة' };
    if (t.paid > 0) return { cls: 'part', txt: 'مدفوعة جزئيًا' };
    return { cls: 'no', txt: 'غير مدفوعة' };
  }

  function headHtml(inv, st) {
    var t = B.invTotals(inv), s = statusOf(t);
    return '<div class="pg-head">' +
      '<div class="pg-brand"><div class="pg-logo">' + LOGO + '</div>' +
      '<div class="pg-btxt"><div class="pg-name">' + esc(st.bizName || 'بيبو للخامات') + '</div>' +
      '<div class="pg-tag">خامات كيماوية ومواد أولية</div></div></div>' +
      '<div class="pg-meta"><div class="pg-kicker">فاتورة</div>' +
      '<div class="pg-no">#' + esc(String(inv.no || '')) + '</div>' +
      '<div class="pg-date">' + esc(B.dmy(inv.date)) + '</div>' +
      '<div class="pg-chip ' + s.cls + '">' + s.txt + '</div></div>' +
      '</div>';
  }

  function slimHeadHtml(inv, st) {
    return '<div class="pg-slim">' +
      '<div class="s1"><div class="slogo">' + LOGO + '</div><span>' + esc(st.bizName || 'بيبو للخامات') + '</span></div>' +
      '<div class="s2">فاتورة رقم <span class="num">' + esc(String(inv.no || '')) + '</span> · ' + esc(B.dmy(inv.date)) + ' · تابع</div>' +
      '</div>';
  }

  function custHtml(inv, st) {
    var c = [];
    if (inv.cPhone) c.push('<span class="num">' + esc(B.showPhone ? B.showPhone(inv.cPhone) : inv.cPhone) + '</span>');
    if (inv.cArea) c.push(esc(inv.cArea));
    var nm = String(inv.cName || '').trim();
    var right = '<div><div class="p-cust-h">فاتورة إلى</div>' +
      (nm ? '<div class="p-cust-n">' + esc(nm) + '</div>' : '') + '</div>';
    var left = c.length
      ? '<div class="p-cust-l2"><b>بيانات العميل</b>' + c.join('<br>') + '</div>'
      : '<div class="p-cust-l2"><b>بيانات العميل</b>—</div>';
    return '<div class="p-cust">' + right + left + '</div>';
  }

  function theadHtml() {
    return '<div class="p-thead"><div class="c1">#</div><div class="c2">الصنف</div>' +
      '<div class="c3">الوحدة</div><div class="c4">الكمية</div>' +
      '<div class="c5">سعر الوحدة</div><div class="c6">الإجمالي</div></div>';
  }

  function rowHtml(l, i) {
    return '<div class="p-trow' + (i % 2 ? ' alt' : '') + '">' +
      '<div class="c1 num">' + (i + 1) + '</div>' +
      '<div class="c2 nm">' + esc(l.name || '') + '</div>' +
      '<div class="c3">' + esc(l.unit || '') + '</div>' +
      '<div class="c4 num">' + B.fmt(l.qty) + '</div>' +
      '<div class="c5 num">' + B.fmt(l.price) + '</div>' +
      '<div class="c6 num b">' + B.fmt(B.r2(l.qty * l.price)) + '</div></div>';
  }

  function bottomHtml(inv, st) {
    var t = B.invTotals(inv);
    var tot = '<div class="p-tot"><div class="p-tot-h">ملخص الحساب</div><div class="p-tot-b">' +
      '<div class="p-tr"><span>الإجمالي الفرعي</span>' + n(t.sub) + '</div>' +
      (t.disc ? '<div class="p-tr"><span>الخصم</span><span class="num">- ' + B.fmt(t.disc) + '</span></div>' : '') +
      (t.vatOn ? '<div class="p-tr"><span>ضريبة القيمة المضافة ' + Math.round(t.rate * 100) + '٪</span>' + n(t.vat) + '</div>' : '') +
      (t.ship ? '<div class="p-tr"><span>الشحن / النقل</span>' + n(t.ship) + '</div>' : '') +
      '<div class="p-tr grand"><span>الإجمالي</span><span class="num">' + B.fmt(t.total) + ' ج.م</span></div>' +
      '<div class="p-tr paid"><span>المدفوع</span><span class="num">' + B.fmt(t.paid) + ' ج.م</span></div>' +
      '<div class="p-tr rem' + (t.rem <= 0 ? ' done' : '') + '"><span>' + (t.rem <= 0 ? 'الحالة' : 'المتبقي') + '</span>' +
      '<span class="num">' + (t.rem <= 0 ? 'مدفوعة بالكامل' : B.fmt(t.rem) + ' ج.م') + '</span></div>' +
      '</div></div>';

    var left = '<div class="p-left">' +
      '<div class="p-taf"><b>المبلغ بالحروف</b>' + esc(B.tafqeet(t.total)) + '</div>' +
      (inv.note ? '<div class="p-note"><b>ملاحظات:</b> ' + esc(inv.note) + '</div>' : '') +
      '<div class="p-sign"><span>توقيع المستلم</span><i></i></div>' +
      '</div>';

    return left + tot;
  }

  function footHtml(st, page, total) {
    var l1 = [];
    if (st.bizPhone) l1.push('<span class="num">' + esc(st.bizPhone) + '</span>');
    if (st.bizAddr) l1.push(esc(st.bizAddr));
    return '<div class="pg-foot">' +
      '<div class="fr"><span class="fb">' + esc(st.bizName || 'بيبو للخامات') + '</span>' +
      (l1.length ? '<span>' + l1.join(' · ') + '</span>' : '') + '</div>' +
      '<div class="fl">صفحة ' + page + ' من ' + total + '</div>' +
      '</div>';
  }

  /* ---------- layout ---------- */
  var H = 1123, W = 794, PAD_TOP = 22, GAP_FOOT = 14, GAP_TOTALS = 16;

  function heightOf(el) {
    if (!el) return 0;
    var cs = window.getComputedStyle(el);
    return el.getBoundingClientRect().height + (parseFloat(cs.marginTop) || 0) + (parseFloat(cs.marginBottom) || 0);
  }

  function paginate(inv, st, host) {
    host.innerHTML =
      '<div class="pdf-meas w794" id="measA"></div>' +
      '<div class="pdf-meas w738" id="measB"></div>';
    var A = document.getElementById('measA'), C = document.getElementById('measB');
    A.innerHTML = '<div id="mHeadFull">' + headHtml(inv, st) + '</div>' +
      '<div id="mHeadSlim">' + slimHeadHtml(inv, st) + '</div>' +
      '<div id="mFoot">' + footHtml(st, 1, 1) + '</div>';
    var lines = inv.lines || [];
    C.innerHTML = '<div id="mCust">' + custHtml(inv, st) + '</div>' +
      '<div id="mThead">' + theadHtml() + '</div>' +
      '<div id="mRows">' + lines.map(function (l, i) { return '<div class="mrow">' + rowHtml(l, i) + '</div>'; }).join('') + '</div>' +
      '<div id="mBot">' + bottomHtml(inv, st) + '</div>';

    var hHead = heightOf(A.querySelector('#mHeadFull .pg-head'));
    var hSlim = heightOf(A.querySelector('#mHeadSlim .pg-slim'));
    var hFoot = heightOf(A.querySelector('#mFoot .pg-foot'));
    var hCust = heightOf(C.querySelector('#mCust .p-cust'));
    var hThead = heightOf(C.querySelector('#mThead .p-thead'));
    var hBot = heightOf(C.querySelector('#mBot .p-bottom-row'));
    var rowH = Array.prototype.map.call(C.querySelectorAll('#mRows .mrow'), function (e) {
      return heightOf(e.querySelector('.p-trow'));
    });

    var avail1 = H - hHead - hFoot - PAD_TOP - GAP_FOOT;
    var availN = H - hSlim - hFoot - PAD_TOP - GAP_FOOT;

    var pages = [], i = 0, first = true;
    while (i < rowH.length) {
      var avail = (first ? avail1 - hCust - hThead : availN - hThead);
      var take = [], used = 0;
      while (i < rowH.length && used + rowH[i] <= avail) { used += rowH[i]; take.push(i); i++; }
      if (!take.length) { take.push(i); used += rowH[i]; i++; }
      pages.push({ rows: take, used: used, avail: avail });
      first = false;
    }
    if (!pages.length) pages.push({ rows: [], used: 0, avail: avail1 - hCust - hThead });

    var last = pages[pages.length - 1];
    if (last.avail - last.used < hBot + GAP_TOTALS) pages.push({ rows: [], used: 0, avail: availN - hThead });
    pages[pages.length - 1].totals = true;

    return { pages: pages, rowH: rowH, lines: lines };
  }

  function pagesHtml(inv, st, plan) {
    var n = plan.pages.length;
    return plan.pages.map(function (p, idx) {
      var isFirst = idx === 0;
      var rows = p.rows.map(function (k) { return rowHtml(plan.lines[k], k); }).join('');
      return '<div class="pdf-page">' +
        (isFirst ? headHtml(inv, st) : slimHeadHtml(inv, st)) +
        '<div class="pg-body">' +
        (isFirst ? custHtml(inv, st) : '') +
        (p.rows.length ? theadHtml() + '<div class="p-tbody">' + rows + '</div>' : '') +
        (p.totals ? '<div class="p-bottom-row">' + bottomHtml(inv, st) + '</div>' : '') +
        '</div>' +
        footHtml(st, idx + 1, n) +
        '</div>';
    }).join('');
  }

  function safeName(inv) {
    var base = 'فاتورة بيبو ' + inv.no + (inv.cName ? ' - ' + inv.cName : '');
    return base.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() + '.pdf';
  }

  function render(inv, st, host) {
    var plan = paginate(inv, st, host);
    host.innerHTML = pagesHtml(inv, st, plan);
    var pageEls = Array.prototype.slice.call(host.querySelectorAll('.pdf-page'));
    var jsPDF = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
    var pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });

    return pageEls.reduce(function (chain, el, idx) {
      return chain.then(function () {
        return window.html2canvas(el, {
          scale: 3, backgroundColor: '#ffffff', useCORS: true, logging: false,
          width: W, height: H, windowWidth: W, windowHeight: H
        }).then(function (canvas) {
          if (idx > 0) pdf.addPage();
          pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, 210, 297, undefined, 'FAST');
        });
      });
    }, Promise.resolve()).then(function () {
      var blob = pdf.output('blob');
      host.innerHTML = '';
      return { blob: blob, name: safeName(inv), pages: pageEls.length };
    }).catch(function (e) { host.innerHTML = ''; throw e; });
  }

  function build(inv, st) {
    injectStyle();
    return new Promise(function (resolve, reject) {
      var host = document.getElementById('pdfHost');
      if (!host) { reject(new Error('no host')); return; }
      var start = function () {
        try { render(inv, st || {}, host).then(resolve, reject); } catch (e) { reject(e); }
      };
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { setTimeout(start, 80); });
      else setTimeout(start, 150);
    });
  }

  window.BeboPDF = { build: build };
})();
