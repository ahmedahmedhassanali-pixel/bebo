/* ===== بيبو — توليد PDF الفاتورة ===== */
(function () {
  'use strict';
  var B = window.Bebo;

  var LOGO = '<svg viewBox="0 0 64 64" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">' +
    '<circle cx="32" cy="32" r="31" fill="#F4C542" stroke="#1B3A6B" stroke-width="3"/>' +
    '<path d="M21 46 V24 H43" fill="none" stroke="#1B3A6B" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M21 24 L14 31" fill="none" stroke="#1B3A6B" stroke-width="4.4" stroke-linecap="round"/>' +
    '<path d="M37 24 V33" fill="none" stroke="#1B3A6B" stroke-width="3" stroke-linecap="round"/>' +
    '<rect x="30.5" y="33" width="13" height="10" rx="2" fill="#1B3A6B"/>' +
    '<rect x="16" y="44" width="34" height="4" rx="2" fill="#1B3A6B"/>' +
    '</svg>';

  var CSS = '' +
    '#pdfHost{position:fixed;left:-12000px;top:0;width:794px;z-index:-1}' +
    '.pdf-page{width:794px;min-height:1123px;background:#fff;color:#12221C;font-family:Cairo,"Noto Kufi Arabic",Tahoma,sans-serif;display:flex;flex-direction:column;direction:rtl}' +
    '.p-head{background:#14304F;color:#fff;padding:22px 28px;display:flex;align-items:center;justify-content:space-between}' +
    '.p-brand{display:flex;align-items:center;gap:12px}' +
    '.p-logo{width:56px;height:56px;flex:0 0 auto}' +
    '.p-name{font-size:25px;font-weight:700;line-height:1.15}' +
    '.p-sub{font-size:12.5px;color:rgba(255,255,255,.85);margin-top:2px}' +
    '.p-meta{text-align:left;direction:rtl}' +
    '.p-doc{font-size:13px;color:rgba(255,255,255,.85)}' +
    '.p-no{font-size:22px;font-weight:700;margin-top:2px}' +
    '.p-date{font-size:13px;color:rgba(255,255,255,.9);margin-top:2px}' +
    '.p-body{padding:22px 28px 10px;flex:1 1 auto}' +
    '.p-cust{background:#F6F8FB;border:1px solid #E1E8ED;border-radius:12px;padding:12px 16px;margin-bottom:18px}' +
    '.p-cust-h{font-size:12px;color:#6B7C86}' +
    '.p-cust-n{font-size:18px;font-weight:700;margin-top:2px}' +
    '.p-cust-l{font-size:13px;color:#4A5A63;margin-top:3px}' +
    '.p-thead,.p-trow{display:flex;align-items:center}' + '.p-tbody{margin-bottom:16px}' +
    '.p-thead{background:#E8EEF5;color:#0F2A44;font-size:12.5px;font-weight:700;border-bottom:1px solid #D3DFEC}' +
    '.p-trow{font-size:13.5px;border-bottom:1px solid #EDF1F3}' +
    '.p-trow.alt{background:#FBFCFD}' +
    '.p-thead>div,.p-trow>div{padding:9px 8px}' +
    '.c1{width:34px;flex:0 0 auto;text-align:center}' +
    '.c2{flex:1 1 auto;min-width:0}' +
    '.c3{width:92px;flex:0 0 auto;text-align:center}' +
    '.c4{width:70px;flex:0 0 auto;text-align:center}' +
    '.c5{width:96px;flex:0 0 auto;text-align:center}' +
    '.c6{width:110px;flex:0 0 auto;text-align:center}' +
    '.p-trow .nm{font-weight:600}' +
    '.p-trow .b{font-weight:700}' +
    '.p-bottom-row{display:flex;justify-content:space-between;align-items:flex-start;gap:18px}' +
    '.p-left{flex:1 1 auto}' +
    '.p-taf{background:#FFF8E1;border:1px solid #F3E3AE;border-radius:10px;padding:10px 12px;font-size:12.5px;color:#6B5300;line-height:1.5}' +
    '.p-note{margin-top:10px;font-size:12.5px;color:#4A5A63;line-height:1.5}' +
    '.p-tot{width:300px;flex:0 0 auto;background:#F5F7FA;border:1px solid #E1E8ED;border-radius:12px;padding:12px 14px}' +
    '.p-tr{display:flex;justify-content:space-between;align-items:center;font-size:13.5px;padding:4px 0}' +
    '.p-tr.grand{font-size:17px;font-weight:700;color:#0F2A44;border-top:1px solid #D3DFEC;margin-top:6px;padding-top:8px}' +
    '.p-tr.rem{color:#D0342C;font-weight:700}' +
    '.p-foot{margin-top:auto;border-top:1px solid #E1E8ED;padding:12px 28px 16px;display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:#6B7C86}' +
    '.p-foot .g{color:#14304F;font-weight:700}' +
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

  function bodyHtml(inv, st) {
    var t = B.invTotals(inv);
    var rows = (inv.lines || []).map(function (l, i) {
      return '<div class="p-trow' + (i % 2 ? ' alt' : '') + '">' +
        '<div class="c1">' + (i + 1) + '</div>' +
        '<div class="c2 nm">' + esc(l.name) + '</div>' +
        '<div class="c3">' + esc(l.unit || '-') + '</div>' +
        '<div class="c4 num">' + B.fmt(l.qty) + '</div>' +
        '<div class="c5 num">' + B.fmt(l.price) + '</div>' +
        '<div class="c6 num b">' + B.fmt(B.r2(l.qty * l.price)) + '</div></div>';
    }).join('');

    var tot = '' +
      '<div class="p-tr"><span>الإجمالي الفرعي</span><span class="num">' + B.fmt(t.sub) + '</span></div>' +
      (t.disc ? '<div class="p-tr"><span>الخصم</span><span class="num">- ' + B.fmt(t.disc) + '</span></div>' : '') +
      (t.ship ? '<div class="p-tr"><span>الشحن / النقل</span><span class="num">' + B.fmt(t.ship) + '</span></div>' : '') +
      '<div class="p-tr grand"><span>الإجمالي</span><span class="num">' + B.fmt(t.total) + ' ج.م</span></div>' +
      '<div class="p-tr"><span>المدفوع</span><span class="num">' + B.fmt(t.paid) + ' ج.م</span></div>' +
      '<div class="p-tr ' + (t.rem > 0 ? 'rem' : '') + '"><span>المتبقي</span><span class="num">' + B.fmt(t.rem) + ' ج.م</span></div>';

    var contact = [];
    if (inv.cPhone) contact.push(esc(inv.cPhone));
    if (inv.cArea) contact.push(esc(inv.cArea));

    return '' +
      '<div class="p-head">' +
      '<div class="p-brand"><div class="p-logo">' + LOGO + '</div>' +
      '<div><div class="p-name">' + esc(st.bizName || 'بيبو للخامات') + '</div>' +
      '<div class="p-sub">خامات كيماوية ومواد أولية</div></div></div>' +
      '<div class="p-meta"><div class="p-doc">فاتورة</div><div class="p-no">#' + inv.no + '</div>' +
      '<div class="p-date">' + B.dmy(inv.date) + '</div></div>' +
      '</div>' +
      '<div class="p-body">' +
      '<div class="p-cust"><div class="p-cust-h">فاتورة إلى</div>' +
      '<div class="p-cust-n">' + esc(inv.cName || 'بدون عميل') + '</div>' +
      (contact.length ? '<div class="p-cust-l">' + contact.join(' · ') + '</div>' : '') +
      '</div>' +
      '<div class="p-thead"><div class="c1">#</div><div class="c2">الصنف</div>' +
      '<div class="c3">الوحدة</div><div class="c4">الكمية</div>' +
      '<div class="c5">السعر</div><div class="c6">الإجمالي</div></div>' +
      '<div class="p-tbody">' + rows + '</div>' +
      '<div class="p-bottom-row"><div class="p-left">' +
      '<div class="p-taf">' + esc(B.tafqeet(t.total)) + '</div>' +
      (inv.note ? '<div class="p-note"><b>ملاحظات:</b> ' + esc(inv.note) + '</div>' : '') +
      '</div><div class="p-tot">' + tot + '</div></div>' +
      '</div>' +
      '<div class="p-foot"><div>' +
      (st.bizPhone ? 'للتواصل: <span class="num">' + esc(st.bizPhone) + '</span>' : '') +
      (st.bizAddr ? ' · ' + esc(st.bizAddr) : '') +
      '</div><div class="g">شكرًا لتعاملكم مع ' + esc(st.bizName || 'بيبو للخامات') + '</div></div>';
  }

  function safeName(inv) {
    var base = 'فاتورة بيبو ' + inv.no + (inv.cName ? ' - ' + inv.cName : '');
    return base.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() + '.pdf';
  }

  function build(inv, st) {
    injectStyle();
    return new Promise(function (resolve, reject) {
      var host = document.getElementById('pdfHost');
      if (!host) { reject(new Error('no host')); return; }
      host.innerHTML = '<div class="pdf-page" id="pdfPage">' + bodyHtml(inv, st || {}) + '</div>';
      var page = document.getElementById('pdfPage');

      var start = function () {
        window.html2canvas(page, { scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false, width: 794, windowWidth: 794 })
          .then(function (canvas) {
            var jsPDF = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
            var pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
            var PW = 210, PH = 297;
            var imgH = canvas.height * PW / canvas.width;
            if (imgH <= PH + 1) {
              pdf.addImage(canvas.toDataURL('image/jpeg', 0.94), 'JPEG', 0, 0, PW, imgH);
            } else {
              var slicePx = Math.floor(canvas.width * PH / PW);
              var y = 0, first = true;
              while (y < canvas.height - 2) {
                var h = Math.min(slicePx, canvas.height - y);
                var c2 = document.createElement('canvas');
                c2.width = canvas.width; c2.height = h;
                c2.getContext('2d').drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
                if (!first) pdf.addPage();
                pdf.addImage(c2.toDataURL('image/jpeg', 0.94), 'JPEG', 0, 0, PW, h * PW / canvas.width);
                first = false; y += h;
              }
            }
            var blob = pdf.output('blob');
            host.innerHTML = '';
            resolve({ blob: blob, name: safeName(inv) });
          })
          .catch(function (e) { host.innerHTML = ''; reject(e); });
      };

      if (document.fonts && document.fonts.ready) { document.fonts.ready.then(function () { setTimeout(start, 60); }); }
      else setTimeout(start, 120);
    });
  }

  window.BeboPDF = { build: build, bodyHtml: bodyHtml };
})();
