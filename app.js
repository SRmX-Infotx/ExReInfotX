/*
  Expenses Report app - main script. It runs entirely in the browser: there is no server.

  Sections, top to bottom:
    1. Basic helpers            9. Downloads, PDF preview, ZIP, PDF export
    2. State (S, ITEMS)        10. Language (English / Spanish)
    3. Current report          11. Settings tab, tabs, updates
    4. Storage                 12. Currency lists
    5. Files and dialogs       13. Hotel and flight dates
    6. Report list and fields  14. PDF header and logo
    7. Archiving               15. Colors
    8. Expense form and list   16. Startup

  Things worth knowing:
    - $('some-id') is a shortcut for document.getElementById('some-id').
    - S holds the settings and the list of reports (saved in localStorage).
    - ITEMS[reportId] holds the expenses of each report, with their ticket and invoice files
      (saved in IndexedDB, key 'items:' + reportId).
    - Every text shown to the user is written in English here; translations.js translates it.
    - The PDF header comes from config.js (owner-only); the logo is the one the user chose in Settings → PDF logo.
    - Release notes are in releases.js (RELEASES).
    - Publishing a new version: add the notes to releases.js, change BUILD below, the ?v= date of the files in index.html and its marker comment,
      and V in sw.js.
*/

// Date and time of this version. It is shown in the footer and compared by Check for updates.
const BUILD = '2026-12-26T14:35Z';

// Release notes live in releases.js (loaded before this file). The first entry is the installed version.
const VERSION = RELEASES[0].v;

// ---------------------------------------------------------------------------
// 1. BASIC HELPERS
// ---------------------------------------------------------------------------
const $ = (id) => document.getElementById(id),
  KEY = 'expense-report-v2',
  OLD = 'expense-report-v1';
const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const mon = () => new Date().toISOString().slice(0, 7),
  pad = (n, l = 3) => String(n).padStart(l, '0');
let S = null,
  ITEMS = {},
  DB = null,
  LEG = null,
  tks = [],
  invs = [];
try {
  S = JSON.parse(localStorage.getItem(KEY));
} catch (e) {}
if (!S) {
  S = { p: { name: '', id: '', approver: '', cur: 'USD' }, seq: 1, cur: null, reports: [] };
  try {
    const o = JSON.parse(localStorage.getItem(OLD));
    if (o && o.hdr) {
      const h = o.hdr,
        r = {
          id: 'r' + Date.now(),
          no: o.seq || 1,
          period: h.period || mon(),
          reason: h.reason || '',
        };
      S.p = { name: h.name || '', id: h.id || '', approver: h.approver || '', cur: h.cur || 'USD' };
      S.reports.push(r);
      S.cur = r.id;
      S.seq = r.no + 1;
      ITEMS[r.id] = o.items || [];
      LEG = r.id;
    }
  } catch (e) {}
}
// ---------------------------------------------------------------------------
// 3. CURRENT REPORT, LANGUAGE AND DEFAULTS
// VIEW lets the Archived tab show an archived report without selecting it.
// ---------------------------------------------------------------------------
let LANG = S.lang || (/^es/i.test(navigator.language || '') ? 'es' : 'en');
S.lang = LANG;
let VIEW = null,
  ARCHV = null;
const R = () => S.reports.find((r) => r.id === (VIEW || S.cur)),
  IT = () => {
    const k = VIEW || S.cur;
    return ITEMS[k] || (ITEMS[k] = []);
  };
const pre = () => (S.p.id || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase() || 'XX';
const rno = (r) => pre() + '-' + pad(r.no),
  rname = (r) => (LANG === 'es' ? 'Reporte de Gastos ' : 'Expenses Report ') + rno(r);
// Creates the next numbered report (SR3-001, SR3-002, ...) and selects it.
function newReport() {
  while (S.reports.some((r) => r.no === S.seq)) S.seq++;
  const r = {
    id: 'r' + Date.now(),
    no: S.seq,
    period: mon(),
    reason: '',
    rev: 1,
    updated: new Date().toISOString(),
  };
  S.seq++;
  S.reports.push(r);
  S.cur = r.id;
  ITEMS[r.id] = [];
  saveMeta();
}
if (!S.reports.length) newReport();
if (!R() || R().arch) {
  const a = S.reports.find((r) => !r.arch);
  if (a) S.cur = a.id;
  else newReport();
}
// ---------------------------------------------------------------------------
// 3b. DEFAULT EXPENSE TYPES AND CURRENCIES
// The defaults cannot be edited; users can add their own types and currencies.
// ---------------------------------------------------------------------------
const DEFTYPES = [
    'Breakfast',
    'Lunch',
    'Dinner',
    'Flight',
    'Hotel',
    'Gasoline',
    'Transport',
    'Others',
  ],
  DEFES = ['Desayuno', 'Comida', 'Cena', 'Vuelo', 'Hotel', 'Gasolina', 'Transporte', 'Otros'],
  OLDT = [
    ['Breakfast', 'Lunch', 'Dinner', 'Snack'],
    ['Desayuno', 'Comida', 'Cena', 'Snack'],
  ],
  defT = () => [...(LANG === 'es' ? DEFES : DEFTYPES)],
  isDef = (t) => DEFTYPES.includes(t) || DEFES.includes(t);
if (
  !Array.isArray(S.types) ||
  !S.types.length ||
  OLDT.some((o) => o.length === S.types.length && o.every((x, i) => x === S.types[i]))
)
  S.types = defT();
else {
  const idx = (t) => {
      const k = DEFTYPES.indexOf(t);
      return k >= 0 ? k : DEFES.indexOf(t);
    },
    have = new Set(S.types.map(idx).filter((k) => k >= 0));
  defT().forEach((t, k) => {
    if (!have.has(k)) S.types.push(t);
  });
}
if (S.v !== 2) {
  S.base = 'MXN';
  S.v = 2;
}
const DEFCURS = ['MXN', 'CHF', 'USD', 'EUR'];
if (!Array.isArray(S.currs)) S.currs = [];
if (S.base && !DEFCURS.includes(S.base) && !S.currs.includes(S.base)) S.currs.push(S.base);
const allCurs = () => [...DEFCURS, ...S.currs.filter((c) => !DEFCURS.includes(c))];
S.reports.forEach((r) => {});
// ---------------------------------------------------------------------------
// 4. STORAGE
// Settings and the report list go to localStorage; tickets and invoices (big files) go to IndexedDB.
// ---------------------------------------------------------------------------
// Opens the IndexedDB database where tickets and invoices are stored.
function idb() {
  return new Promise((r) => {
    try {
      const q = indexedDB.open('exp-rep', 1);
      q.onupgradeneeded = () => q.result.createObjectStore('s');
      q.onsuccess = () => r(q.result);
      q.onerror = () => r(null);
    } catch (e) {
      r(null);
    }
  });
}
const rq = (m, mode, ...a) =>
  new Promise((r) => {
    try {
      const q = DB.transaction('s', mode)
        .objectStore('s')
        [m](...a);
      q.onsuccess = () => r(q.result);
      q.onerror = () => r();
    } catch (e) {
      r();
    }
  });
async function getI(k) {
  if (DB) return rq('get', 'readonly', k);
  try {
    return JSON.parse(localStorage.getItem('i:' + k));
  } catch (e) {}
}
function putI(k, v) {
  if (DB) return rq('put', 'readwrite', v, k);
  try {
    localStorage.setItem('i:' + k, JSON.stringify(v));
  } catch (e) {
    $('x-msg').textContent = 'Storage is full: export a report and delete it.';
  }
}
function delI(k) {
  if (DB) return rq('delete', 'readwrite', k);
  try {
    localStorage.removeItem('i:' + k);
  } catch (e) {}
}
// Saves settings and the report list (small data) to localStorage.
function saveMeta() {
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
  } catch (e) {}
}
// Saves the expenses of the selected report, with their files, to IndexedDB.
function save() {
  const r = R();
  if (r) r.exp = false;
  touch(r);
  saveMeta();
  putI('items:' + S.cur, IT());
}
// ---------------------------------------------------------------------------
// 5. FILES AND DIALOGS
// Reading ticket/invoice files, and the in-page confirmation box and picture viewer.
// ---------------------------------------------------------------------------
// Reads a photo, shrinks it to 1100 px and compresses it as JPEG to save space.
function img(file) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onerror = rej;
    fr.onload = () => {
      const im = new Image();
      im.onerror = rej;
      im.onload = () => {
        const m = 1100,
          k = Math.min(1, m / Math.max(im.width, im.height)),
          w = Math.round(im.width * k),
          h = Math.round(im.height * k),
          c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        c.getContext('2d').drawImage(im, 0, 0, w, h);
        res({ d: c.toDataURL('image/jpeg', 0.6), w, h });
      };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
const fdata = (f) =>
  new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(fr.result);
    fr.onerror = rej;
    fr.readAsDataURL(f);
  });
// Opens a PDF file attached to an expense (ticket or invoice) in the full-screen preview.
function previewFile(f) {
  if (!f || !f.b) return;
  try {
    const [head, data] = f.b.split(','),
      bin = atob(data),
      u = new Uint8Array(bin.length);
    for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
    // Always opened as a PDF: a file disguised as a web page must never run inside the app.
    preview(new Blob([u], { type: 'application/pdf' }), f.name);
  } catch (e) {
    toast('Could not open the file.');
  }
}
const PDFTHUMB =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="56" height="72"><rect width="56" height="72" fill="#ccc"/><text x="28" y="42" font-size="14" text-anchor="middle" fill="#444">PDF</text></svg>',
  );
// ---------------------------------------------------------------------------
// SECURITY: files from outside (opened reports, backups) are checked before they are used.
// Only real image data goes into <img src>; anything else is dropped. Text is always escaped with esc().
// ---------------------------------------------------------------------------
const IMG_HEAD = /^data:image\/(png|jpe?g|gif|webp|heic|heif|bmp|avif);base64,/i,
  B64_BODY = /^[A-Za-z0-9+/=\s]*$/,
  FILE_HEAD = /^data:([\w.+-]+\/[\w.+-]+)?(;[\w.+=-]+)*;base64,/i;
// Value for an <img src>: a base64 image data URL (or the built-in PDF icon), otherwise ''.
function imgSrc(d) {
  if (d === PDFTHUMB) return d;
  return typeof d === 'string' && IMG_HEAD.test(d) && d.indexOf('"') < 0 && d.indexOf('<') < 0
    ? d
    : '';
}
const okData = (v, head) => {
  if (typeof v !== 'string') return false;
  const m = v.match(head);
  return !!m && B64_BODY.test(v.slice(m[0].length));
};
// Keeps only well-formed attached files: { name, d: image } or { name, b: file, pdf, xml }.
function cleanFiles(list) {
  return (Array.isArray(list) ? list : [])
    .filter((f) => f && typeof f === 'object')
    .map((f) => {
      const o = { name: String(f.name == null ? 'file' : f.name).slice(0, 200) };
      if (okData(f.d, IMG_HEAD)) o.d = f.d;
      if (o.d && f.w > 0 && f.h > 0) {
        o.w = +f.w;
        o.h = +f.h;
      }
      if (okData(f.b, FILE_HEAD)) {
        o.b = f.b;
        o.pdf = !!f.pdf;
        o.xml = !!f.xml;
      }
      return o;
    })
    .filter((o) => o.d || o.b);
}
// Cleans a report read from a file: right types for every field the app uses, safe ids, safe files.
function cleanReportData(d) {
  const str = (v, n = 1000) => (v == null ? '' : String(v).slice(0, n)),
    num = (v) => {
      const x = parseFloat(v);
      return isFinite(x) ? x : 0;
    },
    int = (v, min) => {
      const x = parseInt(v, 10);
      return isFinite(x) && x >= min ? x : min;
    },
    isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const r = {};
  Object.keys(d.report || {}).forEach((k) => {
    const v = d.report[k];
    if (v == null || ['string', 'number', 'boolean'].includes(typeof v)) r[k] = v;
  });
  r.id = /^[\w-]{1,64}$/.test(String(r.id))
    ? String(r.id)
    : 'r' + Date.now() + Math.floor(Math.random() * 1000);
  r.no = int(r.no, 1);
  r.rev = int(r.rev, 1);
  if (r.base != null) r.base = int(r.base, 0);
  ['reason', 'period', 'advForm', 'updated'].forEach((k) => {
    if (r[k] != null) r[k] = str(r[k]);
  });
  const seen = new Set();
  const items = (Array.isArray(d.items) ? d.items : [])
    .filter((i) => i && typeof i === 'object')
    .map((i, k) => {
      const x = Object.assign({}, i);
      let id = Number(x.id);
      if (!isFinite(id) || seen.has(id)) id = Date.now() + k;
      seen.add(id);
      x.id = id;
      x.date = isDate(x.date) ? x.date : '';
      ['sd', 'ed'].forEach((k2) => {
        if (x[k2] != null) x[k2] = isDate(x[k2]) ? x[k2] : '';
      });
      x.description = str(x.description);
      x.meal = str(x.meal, 80);
      x.amt = num(x.amt);
      if (x.tipAmt != null) x.tipAmt = num(x.tipAmt);
      if (x.famt != null) x.famt = num(x.famt);
      if (x.fcur != null)
        x.fcur = str(x.fcur, 8)
          .toUpperCase()
          .replace(/[^A-Z]/g, '');
      if (x.cur != null)
        x.cur = str(x.cur, 8)
          .toUpperCase()
          .replace(/[^A-Z]/g, '');
      if (x.tip != null) x.tip = !!x.tip;
      if (x.dc != null) x.dc = !!x.dc;
      x.tickets = cleanFiles(x.tickets || (x.ticket ? [x.ticket] : []));
      x.invs = cleanFiles(x.invs || (x.inv ? [x.inv] : []));
      delete x.ticket;
      delete x.inv;
      return x;
    });
  const p = d.profile || {};
  return Object.assign({}, d, {
    report: r,
    items,
    profile: { name: str(p.name, 200), id: str(p.id, 20), approver: str(p.approver, 200) },
  });
}
// Cleans the settings part of a backup.
function cleanSettings(st) {
  const o = {};
  const code = (c) => typeof c === 'string' && /^[A-Z]{3,4}$/.test(c);
  if (Array.isArray(st.types))
    o.types = st.types.filter((t) => typeof t === 'string' && t.trim()).map((t) => t.slice(0, 60));
  if (Array.isArray(st.currs)) o.currs = st.currs.filter(code);
  if (code(st.base)) o.base = st.base;
  if (st.accent === '' || st.accent == null || /^#[0-9a-f]{6}$/i.test(st.accent))
    o.accent = st.accent;
  if (['auto', 'light', 'dark'].includes(st.theme)) o.theme = st.theme;
  const lg = st.logo;
  if (lg && okData(lg.d, IMG_HEAD) && lg.w > 0 && lg.h > 0 && lg.w <= 4000 && lg.h <= 4000)
    o.logo = { d: lg.d, w: +lg.w, h: +lg.h, t: 'PNG' };
  const p = st.p || {};
  o.p = {};
  ['name', 'id', 'approver'].forEach((k) => {
    if (typeof p[k] === 'string') o.p[k] = p[k].slice(0, 200);
  });
  o.seq = parseInt(st.seq, 10) > 0 ? parseInt(st.seq, 10) : 1;
  return o;
}
const hasPdf = (i) => i.invs.some((f) => f.pdf || f.d),
  hasXml = (i) => i.invs.some((f) => f.xml);
// Reads an invoice file (PDF or XML) so it can be attached to an expense.
async function readInv(file, xml) {
  const isX = /\.xml$/i.test(file.name) || /xml/.test(file.type),
    isP = file.type === 'application/pdf' || /\.pdf$/i.test(file.name),
    isI = file.type.startsWith('image/');
  if (!isI && !isP && !(xml && isX)) throw new Error('type');
  if (isI) {
    const o = await img(file);
    return { name: file.name, ...o };
  }
  return { name: file.name, pdf: isP, xml: isX, b: await fdata(file) };
}
// Shows the in-page confirmation box (window.confirm is blocked on published pages).
// alt = { label, fn } (or a list of them) adds more buttons (for example "Update without backup").
function ask(msg, label, fn, alt) {
  $('dlg-t').textContent = msg;
  $('dlg').style.display = 'flex';
  setButtons(label, fn, alt ? [].concat(alt) : []);
}
// Sets the dialog buttons: Cancel, the extra ones, and the main one (last). Each closes the dialog.
function setButtons(label, fn, alts, onCancel) {
  const close = () => ($('dlg').style.display = 'none');
  document.querySelectorAll('#dlg .dlg-x').forEach((b) => b.remove());
  alts.forEach((a, k) => {
    const b = document.createElement('button');
    b.className = 'dlg-x';
    if (k === 0) b.id = 'dlg-alt';
    b.textContent = a.label;
    b.onclick = () => {
      close();
      a.fn();
    };
    $('dlg-ok').before(b);
  });
  $('dlg-ok').textContent = label;
  $('dlg-ok').onclick = () => {
    close();
    fn();
  };
  $('dlg-no').onclick = () => {
    close();
    if (onCancel) onCancel();
  };
}
// Photo and PDF viewers always on top (v1.36.4): the viewer is moved to the end of the page and,
// while it is open, the New expense sheet is hidden (body.viewing). On iPhone the sheet could cover
// a viewer even with a higher z-index. The sheet and what was typed in it come back when it closes.
function viewOn(el, on) {
  if (on && el.parentNode === document.body && document.body.lastElementChild !== el)
    document.body.appendChild(el);
  document.body.classList.toggle(
    'viewing',
    on || $('view').style.display === 'flex' || !$('pv').hidden,
  );
}
function open(src) {
  $('view').firstElementChild.src = src;
  $('view').style.display = 'flex';
  viewOn($('view'), true);
}
$('view').onclick = () => {
  $('view').style.display = 'none';
  viewOn($('view'), false);
};
// ---------------------------------------------------------------------------
// 6. REPORT LIST AND REPORT FIELDS
// The report selector, new/delete report, and the fields of the selected report.
// ---------------------------------------------------------------------------
// Short line shown on the collapsed Employee details card: name · user ID · approver.
function empSum() {
  const p = S.p,
    e = $('emp-sum');
  if (!e) return;
  const parts = [p.name, p.id, p.approver ? L('Approver: ', 'Aprobador: ') + p.approver : '']
    .map((x) => (x || '').trim())
    .filter(Boolean);
  e.textContent = parts.length ? parts.join(' · ') : L('Not filled in yet', 'Sin llenar todavía');
  e.classList.toggle('miss', !(p.name || '').trim() || !(p.id || '').trim());
}
function refTitle() {
  const t = rname(R());
  $('title').textContent = t;
  document.title = t;
}
function renderSel() {
  empSum();
  const cur = S.reports.find((r) => r.id === S.cur);
  if ($('rep-ver')) $('rep-ver').textContent = cur ? L('Report ', 'Reporte ') + verText(cur) : '';
  const o = S.reports.filter((r) => !r.arch).sort((a, b) => a.no - b.no);
  $('sel').innerHTML = o
    .map(
      (r) =>
        `<option value="${esc(r.id)}"${r.id === S.cur ? ' selected' : ''}>${esc(rname(r))} · ${esc(r.period)} · ${(ITEMS[r.id] || []).length} exp. · v${revOf(r)}${r.exp ? ' · exported' : ''}</option>`,
    )
    .join('');
}
function showAdv() {
  $('adv-wrap').hidden = !$('h-adv').checked;
}
function fillRep() {
  $('h-period').value = R().period || '';
  $('h-reason').value = R().reason || '';
  $('h-adv').checked = !!R().adv;
  $('h-advform').value = R().advForm || '';
  showAdv();
}
$('h-adv').onchange = () => {
  const r = R();
  r.adv = $('h-adv').checked;
  r.exp = false;
  touch(r);
  saveMeta();
  showAdv();
  renderSel();
  gate();
};
// Enables or disables the export buttons and shows what is still missing.
function gate() {
  const it = IT(),
    r = R(),
    need = [];
  if (!S.p.id.trim()) need.push('user ID');
  if (!(r.reason || '').trim()) need.push('reason');
  if (r.adv && !(r.advForm || '').trim()) need.push('advance payment form');
  const noTk = missingTickets(it);
  $('export').disabled = !it.length || need.length > 0 || noTk.length > 0;
  $('zip').disabled = !it.length || noTk.length > 0;
  $('all').disabled = $('export').disabled;
  $('x-hint').textContent =
    (need.length ? 'Also required before export: ' + need.join(' and ') + '.' : '') +
    (noTk.length
      ? (need.length ? ' ' : '') +
        L(
          `Expense(s) without a ticket: #${noTk.join(', #')}.`,
          `Gasto(s) sin ticket: #${noTk.join(', #')}.`,
        )
      : '');
}
// Numbers (01, 02...) of the expenses that have no ticket file. Export is blocked while any exist.
function missingTickets(it) {
  return it.map((i, k) => (i.tickets && i.tickets.length ? null : pad(k + 1, 2))).filter(Boolean);
}
[
  ['h-name', 'name'],
  ['h-id', 'id'],
  ['h-approver', 'approver'],
].forEach(([i, k]) => {
  $(i).value = S.p[k] || '';
  $(i).oninput = () => {
    S.p[k] = $(i).value;
    saveMeta();
    refTitle();
    renderSel();
    gate();
  };
});
[
  ['h-period', 'period'],
  ['h-reason', 'reason'],
  ['h-advform', 'advForm'],
].forEach(([i, k]) => {
  $(i).oninput = () => {
    R()[k] = $(i).value;
    R().exp = false;
    touch(R());
    saveMeta();
    renderSel();
    gate();
  };
});
// Employee details start collapsed once name and user ID are filled in, to save space on screen.
$('emp-card').open = !((S.p.name || '').trim() && (S.p.id || '').trim());
$('h-seq').value = S.seq;
$('h-seq').oninput = () => {
  S.seq = Math.max(1, parseInt($('h-seq').value) || 1);
  saveMeta();
};
// Clears the New expense form.
function resetForm() {
  tks = [];
  invs = [];
  drawPrev();
  drawInv();
  $('f-dc').checked = false;
  $('f-cur').selectedIndex = 0;
  $('f-famt').value = '';
  syncFx();
  $('f-sd').value = '';
  $('f-ed').value = '';
  $('f-tip').checked = false;
  $('tip-wrap').hidden = true;
  $('f-tipamt').value = '';
  $('f-desc').value = '';
  $('f-amt').value = '';
  ['f-ticket', 'f-ticket2', 'f-ticket3', 'f-inv'].forEach((i) => ($(i).value = ''));
  $('f-err').textContent = '';
}
$('sel').onchange = () => {
  S.cur = $('sel').value;
  saveMeta();
  askDraft();
  fillRep();
  $('x-msg').textContent = '';
  render();
};
$('newr').onclick = () => {
  newReport();
  $('h-seq').value = S.seq;
  askDraft();
  fillRep();
  $('x-msg').textContent = '';
  render();
};
$('delr').onclick = () => {
  const r = R(),
    n = IT().length;
  ask(
    `Delete ${rname(r)} with its ${n} expense(s) and all their ticket and invoice files? This cannot be undone. Export the PDF and ZIP first if you still need them.`,
    'Delete report',
    () => {
      S.reports = S.reports.filter((x) => x.id !== r.id);
      delete ITEMS[r.id];
      delI('items:' + r.id);
      {
        const a = S.reports.filter((x) => !x.arch).sort((x, y) => x.no - y.no);
        if (!a.length) newReport();
        else S.cur = a[0].id;
      }
      saveMeta();
      $('h-seq').value = S.seq;
      askDraft();
      fillRep();
      render();
    },
  );
};
// ---------------------------------------------------------------------------
// 6b. REPORT VERSIONS, SAVE TO FILE AND OPEN FROM FILE
// Every report has a version number (rev) and the date of its last change (updated).
// The version goes up once each time the report is changed after it was opened, saved to a file
// or imported, so the version in a file can be compared with the one on the device.
// ---------------------------------------------------------------------------
const BUMPED = new Set(); // reports whose version already went up in this editing session
// Text in the current language (for messages built from several parts).
function L(en, es) {
  return LANG === 'es' ? es : en;
}
// Same as L(), for code where a local variable is already called L (render()).
function tl(en, es) {
  return L(en, es);
}
function revOf(r) {
  return r.rev || 1;
}
function fmtWhen(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString(LANG === 'es' ? 'es-MX' : 'en-US', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch (e) {
    return '';
  }
}
// "version 3 · 2 Dec 2026, 21:10"
function verText(r) {
  const w = fmtWhen(r.updated);
  return L('version ', 'versión ') + revOf(r) + (w ? ' · ' + w : '');
}
// Call whenever a report changes: raises its version (once per editing session) and its date.
function touch(r) {
  if (!r) return;
  if (!BUMPED.has(r.id)) {
    r.rev = revOf(r) + 1;
    BUMPED.add(r.id);
  }
  r.updated = new Date().toISOString();
  showBackupReminder(); // a change may make the backup notice appear
  autoSoon(); // automatic backup to a folder (PC), if it is on
}
// The saved-file contents of one report.
// sync = true when the file is meant for another device: both copies are then "in sync" (base),
// so later changes on either side can be detected. A security backup does not count as a sync.
function reportData(r, sync = true) {
  BUMPED.delete(r.id); // the next change after saving makes a new version
  if (sync) r.base = revOf(r);
  return {
    app: 'expenses-report',
    format: 2,
    appVersion: VERSION,
    saved: new Date().toISOString(),
    profile: S.p,
    report: Object.assign({}, r, { rev: revOf(r) }),
    items: ITEMS[r.id] || [],
  };
}
// Report number as the file names it (SR3-004), using the user ID saved in the file.
function fileNo(d) {
  const id = ((d.profile && d.profile.id) || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return (id || pre()) + '-' + pad(d.report.no || 0);
}
function fileName(d) {
  return (LANG === 'es' ? 'Reporte de Gastos ' : 'Expenses Report ') + fileNo(d);
}
function reportFileName(r) {
  return `${rname(r)} (v${revOf(r)}).json`;
}
// Save the selected report (fields, expenses, tickets and invoices) to a file, so the same
// report can be opened and continued on another device.
$('saver').onclick = () => {
  const r = R();
  if (!r) return;
  const blob = new Blob([JSON.stringify(reportData(r))], { type: 'application/json' });
  saveMeta();
  fileReady(blob, reportFileName(r));
};
// Export every archived report as its own .json file, all inside one ZIP.
$('arch-all').onclick = async () => {
  const a = S.reports.filter((r) => r.arch).sort((x, y) => x.no - y.no);
  if (!a.length) return toast(L('There are no archived reports.', 'No hay reportes archivados.'));
  if (!(await needLib('zip'))) return;
  const btn = $('arch-all'),
    lbl = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Preparing ZIP...';
  try {
    const blob = await zipReports(a);
    const day = new Date().toISOString().slice(0, 10);
    fileReady(blob, `${L('Archived reports', 'Reportes archivados')} ${pre()} ${day}.zip`);
  } catch (e) {
    toast('Could not create the file: ' + ((e && e.message) || e), 9000);
  } finally {
    btn.textContent = lbl;
    btn.disabled = false;
  }
};
// One ZIP with a .json file per report (+ settings.json when withSettings is true).
async function zipReports(list, withSettings) {
  const z = new JSZip();
  list.forEach((r) => z.file(reportFileName(r), JSON.stringify(reportData(r, !withSettings))));
  saveMeta();
  if (withSettings)
    z.file(
      'settings.json',
      JSON.stringify({
        app: 'expenses-report-settings',
        appVersion: VERSION,
        saved: new Date().toISOString(),
        p: S.p,
        seq: S.seq,
        types: S.types,
        currs: S.currs,
        base: S.base,
        accent: S.accent,
        theme: S.theme,
        logo: S.logo || null,
      }),
    );
  return z.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}
// SECURITY BACKUP: every report (open and archived) with its tickets and invoices, plus the
// settings, in one ZIP. It is restored with "Restore from backup" / "Open reports from file".
// onClose (optional) runs when the user closes the Share / Download box.
async function createBackup(onClose) {
  if (!(await needLib('zip'))) return false;
  const btn = $('bk-make'),
    lbl = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Preparing ZIP...';
  try {
    const list = [...S.reports].sort((x, y) => x.no - y.no);
    const blob = await zipReports(list, true);
    const now = new Date(),
      stamp = `${localDay(now)} ${pad(now.getHours(), 2)}${pad(now.getMinutes(), 2)}`;
    S.lastBackup = now.toISOString();
    saveMeta();
    showBackupInfo();
    fileReady(blob, `${L('Backup', 'Respaldo')} ${pre()} ${stamp}.zip`, onClose);
    return true;
  } catch (e) {
    toast('Could not create the file: ' + ((e && e.message) || e), 9000);
    return false;
  } finally {
    btn.textContent = lbl;
    btn.disabled = false;
  }
}
function showBackupInfo() {
  $('bk-last').textContent =
    (S.lastBackup
      ? L('Last backup on this device: ', 'Último respaldo en este dispositivo: ') +
        fmtWhen(S.lastBackup)
      : L(
          'No backup has been created on this device yet.',
          'Aún no se ha creado un respaldo en este dispositivo.',
        )) +
    (STORE_OK === true
      ? L(
          ' · Storage protected on this device.',
          ' · Almacenamiento protegido en este dispositivo.',
        )
      : STORE_OK === false
        ? L(
            ' · The browser may delete data if the device runs out of space: keep backups.',
            ' · El navegador podría borrar datos si el dispositivo se queda sin espacio: mantén respaldos.',
          )
        : '');
  showBackupReminder();
  showAutoInfo();
}
// ---- Backup reminder ------------------------------------------------------
// A notice on the Reports tab (no buttons: backups are made in Settings → Security backup).
// Shown only when reports were changed after the last backup AND that backup is 7+ days old,
// or when there are expenses and no backup was ever made.
var REMIND_DAYS = 7; // var (not const): save() may run before this line at startup
function backupDue() {
  const hasData = S.reports.some((r) => (ITEMS[r.id] || []).length);
  if (!hasData) return false;
  if (!S.lastBackup) return true;
  const old = Date.now() - new Date(S.lastBackup).getTime() >= REMIND_DAYS * 864e5;
  const changed = S.reports.some((r) => (r.updated || '') > S.lastBackup);
  return old && changed;
}
function showBackupReminder() {
  const b = $('bk-remind');
  if (!b) return;
  if (!backupDue()) return (b.hidden = true);
  b.textContent = S.lastBackup
    ? L(
        `Your reports changed and the last security backup is more than ${REMIND_DAYS} days old (${fmtWhen(S.lastBackup)}). Create a new one in Settings → Security backup.`,
        `Tus reportes cambiaron y el último respaldo de seguridad tiene más de ${REMIND_DAYS} días (${fmtWhen(S.lastBackup)}). Crea uno nuevo en Ajustes → Respaldo de seguridad.`,
      )
    : L(
        'You have not made a security backup yet. Your reports are only saved on this device. Create one in Settings → Security backup.',
        'Aún no has hecho un respaldo de seguridad. Tus reportes solo están guardados en este dispositivo. Créalo en Ajustes → Respaldo de seguridad.',
      );
  b.hidden = false;
}
// ---- Automatic backup to a folder (PC: Chrome / Edge) ---------------------
// The user picks a folder once (for example a OneDrive folder). After that, every change is
// backed up there automatically (30 s after the last change, and when the app is hidden/closed):
//   "Backup <USERID> <YYYY-MM-DD>.zip"  one file per day (overwritten during the day);
//   files of this kind older than AUTO_KEEP days are deleted.
// The folder handle is kept in IndexedDB (key 'bkdir'). Browsers may ask again for permission
// after a restart; then the "Resume" button appears.
var AUTO_KEEP = 14;
// Local date as YYYY-MM-DD (toISOString() would give the UTC date, a day ahead in the evening).
function localDay(t = new Date()) {
  return `${t.getFullYear()}-${pad(t.getMonth() + 1, 2)}-${pad(t.getDate(), 2)}`;
}
var AUTO_DIR = null; // FileSystemDirectoryHandle
var AUTO_TIMER = null;
var AUTO_BUSY = false;
var AUTO_OK = typeof window.showDirectoryPicker === 'function';
async function autoPerm(ask) {
  if (!AUTO_DIR) return false;
  try {
    const o = { mode: 'readwrite' };
    if ((await AUTO_DIR.queryPermission(o)) === 'granted') return true;
    return ask ? (await AUTO_DIR.requestPermission(o)) === 'granted' : false;
  } catch (e) {
    return false;
  }
}
async function autoBackup() {
  clearTimeout(AUTO_TIMER);
  AUTO_TIMER = null;
  if (AUTO_BUSY || !AUTO_DIR || !window.JSZip) return;
  if (!(await autoPerm(false))) return showAutoInfo();
  AUTO_BUSY = true;
  try {
    const list = [...S.reports].sort((x, y) => x.no - y.no);
    const blob = await zipReports(list, true);
    const name = `${L('Backup', 'Respaldo')} ${pre()} ${localDay()}.zip`;
    const fh = await AUTO_DIR.getFileHandle(name, { create: true });
    const w = await fh.createWritable();
    await w.write(blob);
    await w.close();
    S.lastBackup = S.lastAutoBackup = new Date().toISOString();
    S.autoErr = '';
    saveMeta();
    await autoPrune();
  } catch (e) {
    S.autoErr = (e && e.message) || String(e);
    saveMeta();
  } finally {
    AUTO_BUSY = false;
    showBackupInfo();
  }
}
// Deletes this app's daily backup files older than AUTO_KEEP days (other files are never touched).
async function autoPrune() {
  const limit = localDay(new Date(Date.now() - AUTO_KEEP * 864e5));
  const re = /^(Backup|Respaldo) \S+ (\d{4}-\d{2}-\d{2})\.zip$/;
  try {
    for await (const [n, h] of AUTO_DIR.entries()) {
      const m = n.match(re);
      if (h.kind === 'file' && m && m[2] < limit) await AUTO_DIR.removeEntry(n);
    }
  } catch (e) {}
}
// Called after every change (from touch()): backs up 30 s after the last change.
function autoSoon() {
  if (!AUTO_DIR) return;
  clearTimeout(AUTO_TIMER);
  AUTO_TIMER = setTimeout(autoBackup, 30000);
}
// A change is pending and the app is being hidden or closed: back up right away.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && AUTO_TIMER) autoBackup();
});
async function showAutoInfo() {
  const box = $('auto-box');
  if (!box) return;
  if (!AUTO_OK) {
    $('auto-info').textContent = L(
      'Automatic backup is available on a PC with Chrome or Edge. On this device, use Create backup.',
      'El respaldo automático está disponible en una PC con Chrome o Edge. En este dispositivo, usa Crear respaldo.',
    );
    $('auto-pick').hidden =
      $('auto-resume').hidden =
      $('auto-now').hidden =
      $('auto-stop').hidden =
        true;
    return;
  }
  const on = !!AUTO_DIR,
    ok = on && (await autoPerm(false));
  $('auto-pick').hidden = on;
  $('auto-now').hidden = $('auto-stop').hidden = !on;
  $('auto-resume').hidden = !on || ok;
  $('auto-info').textContent = !on
    ? L(
        'Off. Choose a folder (for example a OneDrive folder) and every change will be backed up there automatically.',
        'Desactivado. Elige una carpeta (por ejemplo una carpeta de OneDrive) y cada cambio se respaldará ahí automáticamente.',
      )
    : (ok
        ? L('On · folder: ', 'Activado · carpeta: ')
        : L(
            'Paused: the browser needs your permission again for the folder ',
            'En pausa: el navegador necesita de nuevo tu permiso para la carpeta ',
          )) +
      `"${AUTO_DIR.name}"` +
      (S.lastAutoBackup
        ? L(' · last automatic backup: ', ' · último respaldo automático: ') +
          fmtWhen(S.lastAutoBackup)
        : '') +
      (S.autoErr ? L(' · last error: ', ' · último error: ') + S.autoErr : '');
}
$('auto-pick').onclick = async () => {
  try {
    const dir = await window.showDirectoryPicker({ id: 'expenses-backup', mode: 'readwrite' });
    AUTO_DIR = dir;
    await putI('bkdir', dir);
    await autoBackup();
    toast(L('Automatic backup is on.', 'El respaldo automático está activado.'));
  } catch (e) {
    if (e && e.name !== 'AbortError')
      toast(L('Could not use that folder.', 'No se pudo usar esa carpeta.'));
  }
  showAutoInfo();
};
$('auto-resume').onclick = async () => {
  if (await autoPerm(true)) await autoBackup();
  showAutoInfo();
};
$('auto-now').onclick = async () => {
  if (await autoPerm(true)) {
    await autoBackup();
    toast(
      S.autoErr
        ? L('The automatic backup failed: ', 'Falló el respaldo automático: ') + S.autoErr
        : L('Backup saved in the folder.', 'Respaldo guardado en la carpeta.'),
    );
  }
  showAutoInfo();
};
$('auto-stop').onclick = () =>
  ask(
    L(
      'Stop the automatic backup? The backups already in the folder are kept.',
      '¿Desactivar el respaldo automático? Los respaldos que ya están en la carpeta se conservan.',
    ),
    L('Stop', 'Desactivar'),
    async () => {
      AUTO_DIR = null;
      clearTimeout(AUTO_TIMER);
      await delI('bkdir');
      showAutoInfo();
    },
  );
// At startup: load the saved folder and, if changes were made since the last backup, back up.
async function autoStart() {
  if (!AUTO_OK) return showAutoInfo();
  try {
    AUTO_DIR = (await getI('bkdir')) || null;
  } catch (e) {
    AUTO_DIR = null;
  }
  await showAutoInfo();
  if (AUTO_DIR && S.reports.some((r) => (r.updated || '') > (S.lastAutoBackup || ''))) autoSoon();
}
// ---- Persistent storage ---------------------------------------------------
// Asks the browser not to delete this app's data when the device is low on space.
// STORE_OK: true = granted, false = not granted, null = not supported.
let STORE_OK = null;
async function askPersist() {
  try {
    if (!navigator.storage || !navigator.storage.persist) return;
    STORE_OK = (await navigator.storage.persisted()) || (await navigator.storage.persist());
  } catch (e) {
    STORE_OK = null;
  }
  showBackupInfo();
}
$('bk-make').onclick = () => createBackup();
// Restores the settings saved in a backup (types, currencies, colors; employee data only if empty).
function applySettings(st) {
  ['types', 'currs', 'base', 'accent', 'theme'].forEach((k) => {
    if (st[k] !== undefined) S[k] = st[k];
  });
  if (st.logo) S.logo = st.logo;
  if (typeof renderLogo === 'function') renderLogo();
  const p = st.p || {};
  ['name', 'id', 'approver'].forEach((k) => {
    if (!(S.p[k] || '').trim() && p[k]) S.p[k] = p[k];
  });
  S.seq = Math.max(S.seq, st.seq || 1);
  $('h-name').value = S.p.name;
  $('h-id').value = S.p.id;
  $('h-approver').value = S.p.approver;
  $('h-seq').value = S.seq;
  if (typeof applyColors === 'function') applyColors();
  if (typeof renderTypes === 'function') renderTypes();
  if (typeof fillTypes === 'function') fillTypes();
  if (typeof renderCurs === 'function') renderCurs();
}
// Reads a .json report file or a .zip with several of them. Returns the valid reports found.
// Makes sure a library from lib/ is loaded ('zip' = JSZip, 'pdf' = jsPDF). If it is missing it tries
// to load it again; if that fails it says why: no internet, or the file is not on the server.
const LIBFILE = { zip: ['JSZip', 'lib/jszip.min.js'], pdf: ['jspdf', 'lib/jspdf.umd.min.js'] };
async function needLib(kind) {
  const [g, src] = LIBFILE[kind];
  if (window[g]) return true;
  await new Promise((res) => {
    const sc = document.createElement('script');
    sc.src = src;
    sc.onload = sc.onerror = res;
    document.head.appendChild(sc);
  });
  if (window[g]) return true;
  let why;
  try {
    const r = await fetch(src, { cache: 'no-store' });
    why = r.ok
      ? L(
          `The file ${src} could not be started. Reload the page.`,
          `El archivo ${src} no se pudo iniciar. Recarga la página.`,
        )
      : L(
          `The file ${src} is not on the server (error ${r.status}). The lib folder must be uploaded to the repository.`,
          `El archivo ${src} no está en el servidor (error ${r.status}). Hay que subir la carpeta lib al repositorio.`,
        );
  } catch (e) {
    why = L(
      `No internet and ${src} is not saved on this device yet. Open the app once with internet.`,
      `No hay internet y ${src} aún no está guardado en este dispositivo. Abre la app una vez con internet.`,
    );
  }
  const name =
    kind === 'zip'
      ? L('The ZIP tool', 'La herramienta de ZIP')
      : L('The PDF tool', 'La herramienta de PDF');
  toast('⚠ ' + name + L(' did not load. ', ' no se cargó. ') + why, 12000);
  return false;
}
async function readReportFiles(file) {
  const ok = (d) =>
    d && d.app === 'expenses-report' && d.report && d.report.id && Array.isArray(d.items);
  const out = [];
  if (/\.zip$/i.test(file.name) || /zip/.test(file.type)) {
    if (!(await needLib('zip'))) throw new Error('lib');
    const z = await JSZip.loadAsync(file);
    for (const n of Object.keys(z.files)) {
      if (z.files[n].dir || !/\.json$/i.test(n) || /(^|\/)\._/.test(n)) continue;
      try {
        const d = JSON.parse(await z.files[n].async('string'));
        if (ok(d)) out.push(cleanReportData(d));
        else if (d && d.app === 'expenses-report-settings') out.settings = cleanSettings(d);
      } catch (e) {}
    }
  } else {
    try {
      const d = JSON.parse(await file.text());
      if (ok(d)) out.push(cleanReportData(d));
    } catch (e) {}
  }
  return out;
}
// An empty report (no expenses and no reason), like the blank report a new device starts with.
function isBlank(x) {
  return !(ITEMS[x.id] || []).length && !(x.reason || '').trim();
}
// The next report number nobody uses on this device.
function nextFreeNo() {
  return Math.max(S.seq, ...S.reports.map((x) => (x.no || 0) + 1));
}
// Compares the report in a file with the one on this device. kind is:
//   'new'      not on this device ('dup' = a DIFFERENT report on this device has the same number)
//   'newer'    only the file changed since the two copies were last in sync
//   'older'    only this device changed (the file is out of date)
//   'same'     nothing changed
//   'conflict' BOTH copies changed since they were last in sync (edited on two devices)
// "In sync" = report.base: the version the copy had when it was last saved to a file or imported.
function compareReport(d) {
  const f = d.report,
    dev = S.reports.find((x) => x.id === f.id);
  if (!dev) {
    const dup = S.reports.find((x) => x.no === f.no && !isBlank(x));
    return { kind: 'new', f, dev, dup };
  }
  const fr = revOf(f),
    dr = revOf(dev),
    fu = f.updated || '',
    du = dev.updated || '';
  let kind;
  if (fr === dr && fu === du) kind = 'same';
  else if (dev.base != null) {
    const devChanged = dr > dev.base,
      fileChanged = fr > dev.base;
    if (devChanged && fileChanged) kind = 'conflict';
    else if (fileChanged) kind = 'newer';
    else if (devChanged) kind = 'older';
    else kind = fu > du ? 'newer' : 'older';
  } else {
    // reports saved before v1.10.0 have no base: compare versions and dates only
    kind = fr > dr || (fr === dr && fu > du) ? 'newer' : 'older';
  }
  return { kind, f, dev };
}
// Puts one report from a file on this device. opts.no gives it another number; opts.copy adds it
// as a separate report (new internal id) instead of replacing the one with the same id.
async function applyReport(d, keepArch, opts = {}) {
  const r = Object.assign({}, d.report);
  if (opts.copy) r.id = 'r' + Date.now() + Math.floor(Math.random() * 1000);
  if (!keepArch) r.arch = false;
  r.rev = revOf(r);
  r.base = r.rev; // both copies are now in sync
  const i = S.reports.findIndex((x) => x.id === r.id);
  if (i >= 0) r.no = S.reports[i].no; // a report keeps its number on this device
  if (opts.no) r.no = opts.no;
  if (i >= 0) S.reports[i] = r;
  else S.reports.push(r);
  BUMPED.delete(r.id);
  // An empty report with the same number (for example the blank report a new install starts
  // with) is removed, so the number is not shown twice.
  S.reports
    .filter((x) => x.id !== r.id && x.no === r.no && isBlank(x))
    .forEach((x) => {
      S.reports = S.reports.filter((y) => y !== x);
      delete ITEMS[x.id];
      delI('items:' + x.id);
    });
  const p = d.profile || {};
  if (!S.p.id.trim() && p.id) {
    S.p.name = p.name || S.p.name;
    S.p.id = p.id;
    S.p.approver = p.approver || S.p.approver;
    $('h-name').value = S.p.name;
    $('h-id').value = S.p.id;
    $('h-approver').value = S.p.approver;
  }
  S.seq = Math.max(S.seq, (r.no || 0) + 1);
  $('h-seq').value = S.seq;
  const items = JSON.parse(JSON.stringify(d.items));
  items.forEach(normItem);
  byDate(items);
  ITEMS[r.id] = items;
  await putI('items:' + r.id, items);
  if (!r.arch) S.cur = r.id;
  return r;
}
function refreshAll() {
  if (!S.reports.some((x) => x.id === S.cur && !x.arch)) {
    const a = S.reports.find((x) => !x.arch);
    if (a) S.cur = a.id;
    else newReport(); // every device always has one open report
  }
  saveMeta();
  fillRep();
  renderSel();
  askDraft();
  render();
  renderArch();
}
// "SR3-006" for a report from a file, with another number
function noAs(d, no) {
  return fileNo({ profile: d.profile, report: { no } });
}
// Open a report file (.json) or several reports (.zip). Each report is checked first.
async function openReports(e) {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  let list = [];
  try {
    list = await readReportFiles(file);
  } catch (err) {
    if (err && err.message === 'lib') return; // needLib() already explained it
    return toast(
      L('Could not read this file: ', 'No se pudo leer este archivo: ') +
        ((err && err.message) || err),
      9000,
    );
  }
  if (!list.length && !list.settings)
    return toast('This file is not a saved report from this app.');
  const fromZip = list.length > 1 || /\.zip$/i.test(file.name);
  if (!fromZip) return openOne(list[0]);
  return openMany(list, list.settings);
}
// One report: explain how it compares and ask whenever something would be replaced or duplicated.
function openOne(d) {
  const c = compareReport(d),
    name = c.dev ? rname(c.dev) : fileName(d), // the name it has on this device
    fv = verText(c.f);
  const done = (r) => {
    refreshAll();
    toast(L('Report opened: ', 'Reporte abierto: ') + rname(r) + ' (' + verText(r) + ')');
  };
  const apply = async (opts) => done(await applyReport(d, false, opts));
  if (c.kind === 'new' && !c.dup) return apply();
  if (c.kind === 'new') {
    const nn = nextFreeNo();
    return ask(
      L(
        `⚠ A DIFFERENT report with the number ${fileNo(d)} already exists on this device (created separately).\nGive the report from the file the number ${noAs(d, nn)}, or keep both with the same number?`,
        `⚠ En este dispositivo ya existe un reporte DIFERENTE con el número ${fileNo(d)} (creado por separado).\n¿Asignar al reporte del archivo el número ${noAs(d, nn)}, o conservar ambos con el mismo número?`,
      ),
      L(`Use number ${noAs(d, nn)}`, `Usar número ${noAs(d, nn)}`),
      () => apply({ no: nn }),
      { label: L('Keep the same number', 'Conservar el mismo número'), fn: () => apply() },
    );
  }
  const dv = verText(c.dev);
  if (c.kind === 'same')
    return ask(
      L(
        `${name} on this device is already up to date (${dv}). Open the file anyway?`,
        `${name} en este dispositivo ya está actualizado (${dv}). ¿Abrir el archivo de todos modos?`,
      ),
      L('Open', 'Abrir'),
      () => apply(),
    );
  if (c.kind === 'newer')
    return ask(
      L(
        `The file has a newer version of ${name}.\nFile: ${fv}\nThis device: ${dv}\nReplace it with the newer version?`,
        `El archivo tiene una versión más reciente de ${name}.\nArchivo: ${fv}\nEste dispositivo: ${dv}\n¿Reemplazarlo con la versión más reciente?`,
      ),
      L('Replace', 'Reemplazar'),
      () => apply(),
    );
  if (c.kind === 'conflict') {
    const nn = nextFreeNo();
    return ask(
      L(
        `⚠ ${name} was CHANGED ON BOTH DEVICES since they were last in sync.\nFile: ${fv}\nThis device: ${dv}\nYou can merge the expenses and files from the file that this device does not have, use the file's version, or keep both reports (the file's copy gets the number ${noAs(d, nn)}). Cancel keeps this device's version.`,
        `⚠ ${name} se MODIFICÓ EN AMBOS DISPOSITIVOS desde la última vez que estuvieron sincronizados.\nArchivo: ${fv}\nEste dispositivo: ${dv}\nPuedes combinar los gastos y archivos del archivo que este dispositivo no tiene, usar la versión del archivo o conservar ambos reportes (la copia del archivo recibe el número ${noAs(d, nn)}). Cancelar conserva la versión de este dispositivo.`,
      ),
      L('Merge expenses…', 'Combinar gastos…'),
      async () => {
        if (await resolveConflict(d, c, nn, false)) refreshAll();
      },
      [
        { label: L("Use the file's version", 'Usar la versión del archivo'), fn: () => apply() },
        { label: L('Keep both', 'Conservar ambos'), fn: () => apply({ copy: true, no: nn }) },
      ],
    );
  }

  return ask(
    L(
      `⚠ The file is OUT OF DATE.\n${name}\nFile: ${fv}\nThis device: ${dv}\nIf you replace it, the newer changes on this device are lost.`,
      `⚠ El archivo está DESACTUALIZADO.\n${name}\nArchivo: ${fv}\nEste dispositivo: ${dv}\nSi lo reemplazas, se pierden los cambios más recientes de este dispositivo.`,
    ),
    L('Replace anyway', 'Reemplazar de todos modos'),
    () => apply(),
  );
}
// Several reports (ZIP or backup): show a summary, then import. Nothing is replaced when both
// copies changed: those come in as a separate copy with a new number.
function openMany(list, st) {
  const res = list
    .map((d) => ({ d, c: compareReport(d) }))
    .sort((a, b) => (a.d.report.no || 0) - (b.d.report.no || 0));
  const take = res.filter((x) => ['new', 'newer', 'conflict'].includes(x.c.kind));
  // numbers for duplicates and for the copies of conflicting reports
  let next = nextFreeNo();
  take.forEach((x) => {
    if ((x.c.kind === 'new' && x.c.dup) || x.c.kind === 'conflict') x.no = next++;
  });
  const hasDup = take.some((x) => x.c.kind === 'new' && x.c.dup);
  const line = (x, keepNos) => {
    const { d, c } = x,
      n = c.dev ? rno(c.dev) : fileNo(d),
      fv = 'v' + revOf(c.f);
    if (c.kind === 'new' && c.dup && !keepNos)
      return `• ${n} (${fv}): ⚠ ${L('a different report has this number here → added as', 'aquí hay otro reporte con este número → se agrega como')} ${noAs(d, x.no)}`;
    if (c.kind === 'new' && c.dup)
      return `• ${n} (${fv}): ⚠ ${L('a different report has this number here → both kept with the same number', 'aquí hay otro reporte con este número → se conservan ambos con el mismo número')}`;
    if (c.kind === 'new') return `• ${n} (${fv}): ${L('new, will be added', 'nuevo, se agrega')}`;
    const dv = 'v' + revOf(c.dev);
    if (c.kind === 'newer')
      return `• ${n}: ${L('newer', 'más reciente')} (${dv} → ${fv}), ${L('will be updated', 'se actualiza')}`;
    if (c.kind === 'conflict')
      return `• ${n}: ⚠ ${L('changed on both devices', 'modificado en ambos dispositivos')} (${L('file', 'archivo')} ${fv}, ${L('device', 'dispositivo')} ${dv}) → ${L("you will be asked to merge its new expenses, or to keep the file's copy as", 'se te preguntará si combinar sus gastos nuevos, o conservar la copia del archivo como')} ${noAs(d, x.no)}`;
    if (c.kind === 'same')
      return `• ${n} (${fv}): ${L('already up to date', 'ya está actualizado')}`;
    return `• ${n}: ⚠ ${L('file out of date', 'archivo desactualizado')} (${fv}, ${L('device', 'dispositivo')} ${dv}), ${L('skipped', 'se omite')}`;
  };
  const summary = (keepNos) =>
    L(`${list.length} report(s) in the file:`, `${list.length} reporte(s) en el archivo:`) +
    '\n' +
    res.map((x) => line(x, keepNos)).join('\n') +
    (st
      ? '\n• ' +
        L(
          'Settings (expense types, currencies, colors): will be restored',
          'Ajustes (tipos de gasto, monedas, colores): se restauran',
        )
      : '');
  if (!take.length && !st)
    return ask(
      summary() + '\n\n' + L('Nothing to import.', 'No hay nada que importar.'),
      'OK',
      () => {},
    );
  const run = async (keepNos) => {
    let n = 0;
    for (const x of take) {
      if (x.c.kind === 'conflict') {
        if (await resolveConflict(x.d, x.c, x.no, true)) n++;
      } else {
        await applyReport(x.d, true, x.c.kind === 'new' && x.c.dup && !keepNos ? { no: x.no } : {});
        n++;
      }
    }
    if (st) applySettings(st);
    refreshAll();
    toast(L(`${n} report(s) imported or merged.`, `${n} reporte(s) importado(s) o combinado(s).`));
  };
  ask(
    summary(false) +
      '\n\n' +
      (take.length
        ? L(`Import ${take.length} report(s)?`, `¿Importar ${take.length} reporte(s)?`)
        : L('Restore the settings?', '¿Restaurar los ajustes?')),
    take.length ? L('Import', 'Importar') : L('Restore', 'Restaurar'),
    () => run(false),
    hasDup
      ? {
          label: L('Import, keep the same numbers', 'Importar con los mismos números'),
          fn: () => run(true),
        }
      : undefined,
  );
}
$('openr').onchange = openReports;
$('openr2').onchange = openReports;
$('openr3').onchange = openReports;

// ---------------------------------------------------------------------------
// 6c. MERGING A REPORT CHANGED ON TWO DEVICES
// Expenses are matched by their internal id (an expense keeps its id on every device).
// The file can bring: expenses this device does not have, and ticket/invoice files that an
// expense here does not have. The user picks which ones to merge. Everything else on this device
// stays as it is (report fields, and expenses whose values differ keep this device's values).
// ---------------------------------------------------------------------------
const fileKey = (f) => (f.name || '') + '|' + ((f.b || f.d || '').length || 0);
function mergePlan(devItems, fileItems) {
  const byId = new Map(devItems.map((i) => [String(i.id), i]));
  const added = [],
    files = [],
    differs = [];
  const F = [
    'date',
    'description',
    'sd',
    'ed',
    'amt',
    'tip',
    'tipAmt',
    'dc',
    'fcur',
    'famt',
    'meal',
  ];
  fileItems.forEach((fi) => {
    const di = byId.get(String(fi.id));
    if (!di) return added.push(fi);
    ['tickets', 'invs'].forEach((kind) => {
      const have = new Set((di[kind] || []).map(fileKey));
      (fi[kind] || []).forEach((f) => {
        if (!have.has(fileKey(f))) files.push({ item: di, kind, f });
      });
    });
    if (F.some((k) => String(fi[k] ?? '') !== String(di[k] ?? ''))) differs.push(di);
  });
  const fileIds = new Set(fileItems.map((i) => String(i.id)));
  const onlyHere = devItems.filter((i) => !fileIds.has(String(i.id)));
  return { added, files, differs, onlyHere };
}
const itemText = (i) =>
  `${i.date || ''} · ${descFull(i)} · ${(i.amt + (i.tipAmt || 0)).toFixed(2)} ${base()}`;
// Shows the merge choices. Resolves with 'merge', 'copy' or 'cancel'; with 'merge' the plan keeps
// only the checked expenses and files.
function mergeDialog(name, plan, nn) {
  return new Promise((resolve) => {
    const T = $('dlg-t'),
      nothing = !plan.added.length && !plan.files.length;
    let h = `<b>${esc(L('Merge', 'Combinar'))} ${esc(name)}</b><br>`;
    if (nothing)
      h += esc(
        L(
          'The file has no expenses or files that this device does not have.',
          'El archivo no tiene gastos ni archivos que este dispositivo no tenga.',
        ),
      );
    if (plan.added.length)
      h +=
        `<br>${esc(L('New expenses in the file (not on this device):', 'Gastos nuevos en el archivo (no están en este dispositivo):'))}<br>` +
        plan.added
          .map(
            (i, k) =>
              `<label class="mrg"><input type="checkbox" data-ma="${k}" checked> ${esc(itemText(i))}</label>`,
          )
          .join('');
    if (plan.files.length)
      h +=
        `<br>${esc(L('Files in the file that these expenses do not have:', 'Archivos del archivo que estos gastos no tienen:'))}<br>` +
        plan.files
          .map(
            (x, k) =>
              `<label class="mrg"><input type="checkbox" data-mf="${k}" checked> ${esc(x.kind === 'tickets' ? L('Ticket', 'Ticket') : L('Invoice', 'Factura'))} “${esc(x.f.name)}” → ${esc(descFull(x.item))}</label>`,
          )
          .join('');
    if (plan.differs.length)
      h += `<br>ℹ ${esc(L(`${plan.differs.length} expense(s) have different values in the file; this device's values are kept.`, `${plan.differs.length} gasto(s) tienen valores distintos en el archivo; se conservan los de este dispositivo.`))}`;
    if (plan.onlyHere.length)
      h += `<br>ℹ ${esc(L(`${plan.onlyHere.length} expense(s) exist only on this device; they are kept.`, `${plan.onlyHere.length} gasto(s) solo existen en este dispositivo; se conservan.`))}`;
    h += `<br>ℹ ${esc(L("The report fields (reason, period) of this device are kept. Or keep the file's copy as a separate report", 'Se conservan los campos del reporte (motivo, periodo) de este dispositivo. O conserva la copia del archivo como reporte aparte'))} (${esc(nn)}).`;
    T.innerHTML = h;
    $('dlg').style.display = 'flex';
    setButtons(
      nothing
        ? L("Keep this device's version", 'Conservar la de este dispositivo')
        : L('Merge selected', 'Combinar lo seleccionado'),
      () => {
        if (nothing) return resolve('cancel');
        plan.added = plan.added.filter((_, k) => T.querySelector(`[data-ma="${k}"]`).checked);
        plan.files = plan.files.filter((_, k) => T.querySelector(`[data-mf="${k}"]`).checked);
        resolve('merge');
      },
      [{ label: L('Keep both reports', 'Conservar ambos reportes'), fn: () => resolve('copy') }],
      () => resolve('cancel'),
    );
  });
}
// Applies a merge plan to the report on this device and makes it a new version.
async function doMerge(dev, d, plan) {
  const items = ITEMS[dev.id] || (ITEMS[dev.id] = []);
  plan.added.forEach((i) => {
    const c = JSON.parse(JSON.stringify(i));
    normItem(c);
    items.push(c);
  });
  plan.files.forEach((x) => (x.item[x.kind] = x.item[x.kind] || []).push(x.f));
  byDate(items);
  const top = Math.max(revOf(dev), revOf(d.report));
  dev.base = top; // includes everything the other device had
  dev.rev = top + 1; // ...plus this device's own changes
  dev.updated = new Date().toISOString();
  dev.exp = false;
  BUMPED.add(dev.id);
  await putI('items:' + dev.id, items);
  saveMeta();
  return plan.added.length + plan.files.length;
}
// Conflict on one report: shows the merge dialog and does what the user chose.
// Returns false when nothing was imported.
async function resolveConflict(d, c, nn, keepArch) {
  const plan = mergePlan(ITEMS[c.dev.id] || [], d.items);
  const choice = await mergeDialog(rname(c.dev), plan, noAs(d, nn));
  if (choice === 'merge') {
    const n = await doMerge(c.dev, d, plan);
    toast(
      L(`${rname(c.dev)}: ${n} item(s) merged.`, `${rname(c.dev)}: ${n} elemento(s) combinado(s).`),
    );
    return true;
  }
  if (choice === 'copy') {
    await applyReport(d, keepArch, { copy: true, no: nn });
    return true;
  }
  return false;
}
// ---------------------------------------------------------------------------
// 7. ARCHIVING
// Archive/restore reports and the Archived tab (read-only detail view).
// ---------------------------------------------------------------------------
$('archr').onclick = () => {
  const r = R(),
    go = () => {
      r.arch = true;
      const a = S.reports.filter((x) => !x.arch).sort((x, y) => x.no - y.no);
      if (!a.length) newReport();
      else S.cur = a[0].id;
      saveMeta();
      $('h-seq').value = S.seq;
      askDraft();
      fillRep();
      render();
      // Short message that disappears by itself after a few seconds.
      toast(rname(r) + ' archived. Find it in the Archived tab.');
    };
  r.exp
    ? go()
    : ask(
        rname(r) + ' has not been exported yet. Archive it anyway? You can restore it later.',
        'Archive',
        go,
      );
};
// Adds up the amounts in other currencies, one total for each currency.
const fxTotals = (its) => {
  const o = {};
  its.forEach((i) => {
    if (i.dc && i.fcur && i.famt > 0) o[i.fcur] = (o[i.fcur] || 0) + i.famt;
  });
  return o;
};
// Totals by category (amount + tip, report currency), largest first. Breakfast, lunch and dinner
// (also Desayuno / Comida / Almuerzo / Cena) are added together as "Meals", with their split below.
// Default types written in English or Spanish (Transport / Transporte, …) count as one category.
const CAT_SAME = {
  transport: ['Transport', 'Transporte'],
  transporte: ['Transport', 'Transporte'],
  flight: ['Flight', 'Vuelo'],
  vuelo: ['Flight', 'Vuelo'],
  gasoline: ['Gasoline', 'Gasolina'],
  gasolina: ['Gasoline', 'Gasolina'],
  others: ['Others', 'Otros'],
  otros: ['Others', 'Otros'],
  hotel: ['Hotel', 'Hotel'],
};
function catTotals(items) {
  const g = new Map(),
    plain = (t) =>
      String(t || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();
  items.forEach((i) => {
    const meal = mealKind(i.meal),
      p = plain(i.meal) || 'others',
      same = CAT_SAME[p],
      key = meal ? '\u0000meals' : same ? same[0].toLowerCase() : p;
    if (!g.has(key))
      g.set(key, {
        name: meal ? '\u0000meals' : same ? tl(same[0], same[1]) : String(i.meal).trim(),
        n: 0,
        total: 0,
        sub: { B: 0, L: 0, D: 0 },
      });
    const c = g.get(key);
    c.n++;
    c.total += tv(i);
    if (meal) c.sub[meal]++;
  });
  return [...g.values()].sort((a, b) => b.total - a.total);
}
// HTML of the "By category" block (title, one row per category with a bar).
function catBlock(items) {
  const cs = catTotals(items),
    all = cs.reduce((s, c) => s + c.total, 0) || 1;
  if (!cs.length) return '';
  const MN = { B: tl('Breakfast', 'Desayuno'), L: tl('Lunch', 'Comida'), D: tl('Dinner', 'Cena') };
  return (
    `<div class="cats-h">${esc(tl('By category', 'Por categoría'))}</div>` +
    cs
      .map((c) => {
        const isMeal = c.name === '\u0000meals',
          nm = isMeal ? tl('Meals', 'Comidas') : c.name,
          sub = isMeal
            ? `<small>${['B', 'L', 'D']
                .filter((k) => c.sub[k])
                .map((k) => `${esc(MN[k])} ${c.sub[k]}`)
                .join(' · ')}</small>`
            : `<small>${c.n} ${esc(c.n === 1 ? tl('expense', 'gasto') : tl('expenses', 'gastos'))}</small>`,
          pc = Math.round((c.total / all) * 100);
        return `<div class="cat"><div class="cat-l"><b>${esc(nm)}</b>${sub}</div><div class="cat-v"><b>${c.total.toFixed(2)}</b><small>${pc}%</small></div><i style="width:${Math.max(pc, 1)}%"></i></div>`;
      })
      .join('')
  );
}
// Turns the totals from fxTotals() into one line per currency (HTML), for example 120.00 CHF<br>45.00 EUR.
const fxLines = (o) =>
  Object.keys(o)
    .sort()
    .map((k) => `<span>${o[k].toFixed(2)} ${esc(k)}</span>`)
    .join('');
// Turns the totals from fxTotals() into text, for example CHF 120.00 · EUR 45.00.
const fxText = (o) =>
  Object.entries(o)
    .map(([k, v]) => k + ' ' + v.toFixed(2))
    .join(' · ');
// Upgrades an expense saved by an older version of the app to the current format.
const normItem = (i) => {
  if (!i.tickets) {
    i.tickets = i.ticket ? [i.ticket] : [];
    delete i.ticket;
  }
  if (!i.invs) {
    i.invs = i.inv ? [i.inv] : [];
    delete i.inv;
  }
  if (i.dc == null) {
    i.dc = !!(i.cur && i.cur !== base());
    i.fcur = i.dc ? i.cur : '';
    i.famt = null;
  }
  delete i.cur;
  if (i.tipAmt == null) i.tipAmt = 0;
  if (i.tip == null) i.tip = i.tipAmt > 0;
  delete i.fx;
};
// Keeps the expenses in date order (oldest first). Same date: the one entered first stays first.
// The expense numbers (01, 02, ...) follow this order.
const byDate = (it) => it.sort((x, y) => (x.date || '').localeCompare(y.date || '') || x.id - y.id);
// Total of a report: amounts plus tips, in the report currency.
const rtot = (id) => (ITEMS[id] || []).reduce((a, i) => a + i.amt + (i.tipAmt || 0), 0);
function closeDetail() {
  ARCHV = null;
  $('arch-detail').hidden = true;
  $('arch-detail').innerHTML = '';
  $('arch-main').hidden = false;
}
function renderArch() {
  const a = S.reports.filter((r) => r.arch).sort((x, y) => y.no - x.no),
    L = $('arch-list');
  $('t-arch').textContent = `Archived (${a.length})`;
  $('arch-empty').hidden = !!a.length;
  L.innerHTML = a
    .map(
      (r) =>
        `<div class="row"><div class="grow"><b>${esc(rname(r))}</b><div class="sub" style="margin:0">${esc(r.period)} · ${(ITEMS[r.id] || []).length} expense(s) · ${rtot(r.id).toFixed(2)} ${esc(base())} · v${revOf(r)}${r.exp ? ' · exported' : ' · not exported'}</div></div><button data-av="${esc(r.id)}" class="pri" style="min-height:40px;padding:6px 14px">View</button></div>`,
    )
    .join('');
  L.querySelectorAll('[data-av]').forEach((e) => (e.onclick = () => archDetail(e.dataset.av)));
  if (ARCHV && !S.reports.some((r) => r.id === ARCHV && r.arch)) closeDetail();
}
// Shows one archived report (read-only) with its export, restore and delete buttons.
function archDetail(id) {
  const r = S.reports.find((x) => x.id === id);
  if (!r) return;
  const it = ITEMS[id] || [];
  it.forEach(normItem);
  byDate(it);
  ARCHV = id;
  const tips = it.reduce((a, i) => a + i.tipAmt, 0),
    fxt = fxText(fxTotals(it)),
    D = $('arch-detail');
  D.innerHTML = `<button id="ad-back" style="margin-bottom:12px">← Archived reports</button>
<section class="card"><h2>${esc(rname(r))}</h2>
<div class="sub" style="margin:0 0 6px">Period: ${esc(r.period)} · ${r.exp ? 'exported' : 'not exported'}</div>
<div class="sub" style="margin:0 0 6px">${esc(L('Report ', 'Reporte ') + verText(r))}</div>
<div style="margin-bottom:4px"><b>Reason:</b> ${esc(r.reason || '-')}</div>${r.adv ? `<div style="margin-bottom:4px"><b>Advance payment form:</b> ${esc(r.advForm || '-')}</div>` : ''}
<div class="sum" style="margin-top:12px"><div><b>${it.length}</b>expenses</div><div><b>${rtot(id).toFixed(2)}</b>total (${esc(base())})</div><div><b>${tips.toFixed(2)}</b>tips included</div>${fxt ? `<div><b class="fxl">${fxLines(fxTotals(it))}</b>other currencies (not in total)</div>` : ''}</div>
${it.length ? `<div class="cats">${catBlock(it)}</div>` : ''}
<div class="bar"><button class="pri" id="ad-pdf">Export PDF</button><button id="ad-zip">Download tickets &amp; invoices (ZIP)</button></div>
<div class="bar" style="margin-top:8px"><button class="pri" id="ad-all">Export all (PDF + files) and share</button></div>
<div class="bar" style="margin-top:8px"><button id="ad-res">Restore report</button><button id="ad-del">Delete report</button></div></section>
<section class="card"><h2>Expenses</h2>${
    it.length
      ? it
          .map(
            (
              i,
              k,
            ) => `<div class="row" style="align-items:flex-start"><span class="num">#${pad(k + 1, 2)}</span><div class="grow"><div><b>${esc(descFull(i))}</b> · ${esc(i.meal || '')}</div><div class="sub" style="margin:0">${esc(i.date)}${i.dc && i.fcur ? ' · ' + esc(i.fcur) + (i.famt ? ' ' + i.famt.toFixed(2) : '') : ''}${i.tipAmt ? ' · tip ' + i.tipAmt.toFixed(2) : ''}</div>
<div class="acts">${i.tickets.map((t, j) => (t.d ? `<img class="thumb" data-avi="${k}:${j}" src="${imgSrc(t.d)}" alt="Ticket ${k + 1}-${j + 1}">` : `<span class="chip" style="color:var(--ink)"><span class="cn"><a data-avp="${k}:${j}" class="pdfname" aria-label="Preview ${esc(t.name)}">${esc(t.name)}</a></span></span>`)).join('')}</div>
<div class="acts">${i.invs.length ? i.invs.map((f, j) => `<span class="chip"><span class="cn">${f.pdf ? `<a data-avip="${k}:${j}" class="pdfname" aria-label="Preview ${esc(f.name)}">${esc(f.name)}</a>` : esc(f.name)}</span></span>`).join('') : '<span class="tag warn">No invoice</span>'}</div></div><div class="amt">${(i.amt + i.tipAmt).toFixed(2)} ${esc(base())}</div></div>`,
          )
          .join('')
      : '<p class="sub">This report has no expenses.</p>'
  }</section>`;
  $('arch-main').hidden = true;
  D.hidden = false;
  scrTop(0);
  $('ad-back').onclick = closeDetail;
  $('ad-pdf').onclick = () => {
    VIEW = id;
    try {
      $('export').onclick();
    } finally {
      VIEW = null;
    }
  };
  $('ad-zip').onclick = () => {
    VIEW = id;
    try {
      $('zip').onclick();
    } finally {
      VIEW = null;
    }
  };
  $('ad-all').onclick = () => {
    VIEW = id;
    try {
      $('all').onclick();
    } finally {
      VIEW = null;
    }
  };
  $('ad-res').onclick = () => {
    r.arch = false;
    S.cur = id;
    saveMeta();
    closeDetail();
    askDraft();
    fillRep();
    render();
    tab('main');
  };
  $('ad-del').onclick = () =>
    ask(
      `Delete ${rname(r)} with its ${it.length} expense(s) and all their files? This cannot be undone.`,
      'Delete report',
      () => {
        S.reports = S.reports.filter((x) => x.id !== id);
        delete ITEMS[id];
        delI('items:' + id);
        saveMeta();
        closeDetail();
        renderArch();
      },
    );
  D.querySelectorAll('[data-avi]').forEach(
    (m) =>
      (m.onclick = () => {
        const [k, j] = m.dataset.avi.split(':'),
          t = it[+k].tickets[+j];
        if (t.d) open(t.d);
      }),
  );
  D.querySelectorAll('[data-avp]').forEach(
    (a) =>
      (a.onclick = () => {
        const [k, j] = a.dataset.avp.split(':');
        previewFile(it[+k].tickets[+j]);
      }),
  );
  D.querySelectorAll('[data-avip]').forEach(
    (a) =>
      (a.onclick = () => {
        const [k, j] = a.dataset.avip.split(':');
        previewFile(it[+k].invs[+j]);
      }),
  );
}
// ---------------------------------------------------------------------------
// 8. EXPENSE FORM AND EXPENSE LIST
// Adding an expense, and render() which redraws the whole expense list.
// ---------------------------------------------------------------------------
$('f-date').value = new Date().toISOString().slice(0, 10);
function drawPrev() {
  const P = $('f-prev');
  P.innerHTML = tks
    .map((t, k) =>
      t.d
        ? `<span style="position:relative"><img class="thumb" src="${imgSrc(t.d)}" alt="Ticket file ${k + 1}" data-pv="${k}"><button data-px="${k}" aria-label="Remove file" class="x">✕</button></span>`
        : `<span class="chip" style="color:var(--ink)"><span class="cn"><a data-pp="${k}" class="pdfname" aria-label="Preview ${esc(t.name)}">${esc(t.name)}</a></span><a data-px="${k}" aria-label="Remove file">✕</a></span>`,
    )
    .join('');
  $('f-hint').textContent = tks.length
    ? tks.length + ' ticket file(s) added. Add more if the expense has several tickets or vouchers.'
    : 'Add one or more ticket files (photos or PDFs)';
  P.querySelectorAll('[data-px]').forEach(
    (b) =>
      (b.onclick = () => {
        tks.splice(+b.dataset.px, 1);
        drawPrev();
      }),
  );
  P.querySelectorAll('[data-pv]').forEach(
    (m) =>
      (m.onclick = () => {
        const t = tks[+m.dataset.pv];
        if (t.d) open(t.d);
      }),
  );
  // PDF tickets: tap the name to preview the file
  P.querySelectorAll('[data-pp]').forEach(
    (a) => (a.onclick = () => previewFile(tks[+a.dataset.pp])),
  );
}
const gotT = async (e) => {
  const fs = [...e.target.files];
  e.target.value = '';
  let bad = 0;
  for (const f of fs) {
    try {
      tks.push(await readInv(f));
    } catch {
      bad++;
    }
  }
  drawPrev();
  $('f-err').textContent = bad ? 'Some files were skipped: choose PDFs or photos.' : '';
};
$('f-ticket').onchange = gotT;
$('f-ticket2').onchange = gotT;
$('f-ticket3').onchange = gotT;
function drawInv() {
  const P = $('f-invname');
  P.innerHTML = invs
    .map(
      (f, k) =>
        `<span class="chip"><span class="cn">${f.pdf ? `<a data-ip="${k}" class="pdfname" aria-label="Preview ${esc(f.name)}">${esc(f.name)}</a>` : esc(f.name)}</span><a data-ix="${k}" aria-label="Remove">✕</a></span>`,
    )
    .join('');
  P.querySelectorAll('[data-ix]').forEach(
    (b) =>
      (b.onclick = () => {
        invs.splice(+b.dataset.ix, 1);
        drawInv();
      }),
  );
  // PDF invoices: tap the name to preview the file
  P.querySelectorAll('[data-ip]').forEach(
    (a) => (a.onclick = () => previewFile(invs[+a.dataset.ip])),
  );
  invFormCheck();
}
$('f-inv').onchange = async (e) => {
  const fs = [...e.target.files];
  e.target.value = '';
  let bad = 0;
  for (const f of fs) {
    try {
      invs.push(await readInv(f, true));
    } catch {
      bad++;
    }
  }
  drawInv();
  $('f-err').textContent = bad ? 'Some files were skipped: choose PDF, XML or photo.' : '';
};
$('add').onclick = () => {
  const m = $('f-desc').value.trim(),
    a = parseFloat($('f-amt').value),
    d = $('f-date').value;
  if (!tks.length) return ($('f-err').textContent = 'Add at least one ticket file first.');
  if (!m || !(a >= 0) || !d)
    return ($('f-err').textContent = 'Date, description and amount are required.');
  const hf = isHF($('f-meal').value),
    sd = hf ? $('f-sd').value : '',
    ed = hf ? $('f-ed').value : '';
  if (hf && (!sd || !ed)) return ($('f-err').textContent = 'Enter the start and end dates.');
  if (hf && ed < sd)
    return ($('f-err').textContent = 'The end date cannot be before the start date.');
  const dcOn = $('f-dc').checked,
    fcur = dcOn ? $('f-cur').value.trim().toUpperCase() : '',
    famt = dcOn ? parseFloat($('f-famt').value) || 0 : 0;
  if (dcOn && (!fcur || !(famt > 0)))
    return ($('f-err').textContent = 'Enter the currency and the amount in that currency.');
  const tipOn = $('f-tip').checked,
    tipv = tipOn ? Math.max(0, parseFloat($('f-tipamt').value) || 0) : 0;
  if (tipOn && !(tipv > 0)) return ($('f-err').textContent = 'Enter the tip amount.');
  const it = IT();
  const x = {
    id: Date.now(),
    date: d,
    description: m,
    sd,
    ed,
    amt: a,
    dc: dcOn,
    fcur,
    famt: dcOn ? famt : null,
    meal: $('f-meal').value,
    tip: tipOn,
    tipAmt: tipv,
    tickets: tks,
    invs,
  };
  confirmIfDup(
    x,
    R(),
    L('⚠ This expense may be a duplicate of:', '⚠ Este gasto podría estar duplicado con:'),
    L('Add anyway', 'Agregar de todos modos'),
    () => {
      it.push(x);
      byDate(it);
      save();
      resetForm();
      draftSave();
      render();
      ndSheet(false);
      // stay on the current screen: back to where the list was if the form was opened from a draft
      if (!ndOn() && DRAFT_BACK != null) scrTop(DRAFT_BACK);
      DRAFT_BACK = null;
      const reps = mealRepeats(x, it);
      if (reps.length)
        toast(
          '⚠ ' +
            L(
              `Added. There is already a ${MEALNAME[mealKind(x.meal)].en} on ${x.date}: check that it is not repeated.`,
              `Agregado. Ya hay ${MEALNAME[mealKind(x.meal)].un} ${MEALNAME[mealKind(x.meal)].es} el ${x.date}: revisa que no se repita.`,
            ),
          7000,
        );
    },
  );
};
// ---------------------------------------------------------------------------
// 8c. DUPLICATE WARNING
// An expense looks like a duplicate of another one (in any report, open or archived) when:
//   - it has the same date and the same amount, or
//   - it has the same invoice (same CFDI UUID in the XML, or the same file), or
//   - it has the same ticket file.
// It is only a warning: the user can still add or keep it.
// ---------------------------------------------------------------------------
var SIGS = new WeakMap(); // file object -> signature (cached, not saved)
function hashStr(t) {
  let h = 5381;
  const n = t.length,
    step = n > 400000 ? Math.floor(n / 200000) : 1; // big photos/PDFs: sample, still unique enough
  for (let k = 0; k < n; k += step) h = ((h * 33) ^ t.charCodeAt(k)) >>> 0;
  return h.toString(36) + ':' + n;
}
// UUID of a Mexican CFDI invoice (TimbreFiscalDigital), read from the XML file.
function xmlUuid(f) {
  try {
    const t = atob((f.b || '').split(',')[1] || '');
    const m = t.match(/UUID\s*=\s*["']([0-9A-Fa-f-]{36})["']/);
    return m ? m[1].toUpperCase() : '';
  } catch (e) {
    return '';
  }
}
function fileSig(f) {
  if (!f || typeof f !== 'object') return '';
  if (SIGS.has(f)) return SIGS.get(f);
  const u = f.xml ? xmlUuid(f) : '',
    sig = u ? 'uuid:' + u : 'file:' + hashStr(f.b || f.d || '');
  SIGS.set(f, sig);
  return sig;
}

// ---------------------------------------------------------------------------
// 8d. INVOICE AMOUNT CHECK (XML total vs. amount entered) — only a warning, never blocks anything
// ---------------------------------------------------------------------------
var XINFO = new WeakMap();
// Reads Total and Moneda from the CFDI <Comprobante> of an XML invoice. Returns { total, cur } or null.
function xmlInfo(f) {
  if (!f || !f.xml) return null;
  if (XINFO.has(f)) return XINFO.get(f);
  let r = null;
  try {
    const t = atob((f.b || '').split(',')[1] || ''),
      tag = (t.match(/<(?:[\w-]+:)?Comprobante\b[^>]*>/) || [''])[0],
      tot = tag.match(/\s[Tt]otal\s*=\s*["']\s*([\d.]+)\s*["']/),
      cur = tag.match(/\sMoneda\s*=\s*["']\s*([A-Za-z]{3})\s*["']/);
    if (tot) r = { total: parseFloat(tot[1]), cur: cur ? cur[1].toUpperCase() : '' };
  } catch (e) {}
  XINFO.set(f, r);
  return r;
}
// Compares the XML invoice total(s) of an expense with its amount.
// Returns null when there is no readable XML, otherwise { ok, inv, cur, exp, tip }.
// Tips are never invoiced, so the invoice total is compared with the amount WITHOUT tip.
// An invoice in the expense's other currency is compared with the other-currency amount.
function invCheck(x, baseCur) {
  const infos = (x.invs || []).map(xmlInfo).filter(Boolean);
  if (!infos.length) return null;
  const B = baseCur || S.base || 'MXN',
    cur = infos[0].cur && infos[0].cur !== 'XXX' ? infos[0].cur : B,
    inv = Math.round(infos.reduce((s, i) => s + (i.total || 0), 0) * 100) / 100;
  const same = (a, b) => Math.abs(a - b) < 0.01;
  if (cur === B) {
    const a = +x.amt || 0,
      tip = +x.tipAmt || 0;
    return {
      ok: same(inv, a),
      inv,
      cur,
      exp: a,
      tip,
      expCur: B,
    };
  }
  if (x.dc && x.fcur && cur === x.fcur.toUpperCase())
    return { ok: same(inv, +x.famt || 0), inv, cur, exp: +x.famt || 0, tip: 0, expCur: cur };
  return { ok: false, inv, cur, exp: +x.amt || 0, tip: +x.tipAmt || 0, expCur: B, otherCur: true };
}
// Text that explains an invoice amount difference.
function invDiffText(c, n) {
  const f = (v) => v.toFixed(2);
  let t =
    L(
      `Expense #${n}: the invoice amount is different.`,
      `Gasto #${n}: el importe de la factura es diferente.`,
    ) + '\n\n';
  t += L('Invoice total (XML): ', 'Total de la factura (XML): ') + f(c.inv) + ' ' + c.cur + '\n';
  t +=
    L('Amount entered (without tip): ', 'Importe capturado (sin propina): ') +
    f(c.exp) +
    ' ' +
    c.expCur;
  if (c.tip)
    t += L(
      `\n(The tip of ${f(c.tip)} is not compared: tips are not invoiced.)`,
      `\n(La propina de ${f(c.tip)} no se compara: las propinas no se facturan.)`,
    );
  if (c.otherCur)
    t +=
      '\n\n' +
      L(
        `The invoice is in ${c.cur} and this expense has no amount in ${c.cur}, so they cannot be compared.`,
        `La factura está en ${c.cur} y este gasto no tiene importe en ${c.cur}, así que no se pueden comparar.`,
      );
  else t += '\n' + L('Difference: ', 'Diferencia: ') + f(Math.abs(c.inv - c.exp)) + ' ' + c.cur;
  t +=
    '\n\n' +
    L(
      'Check the amount or the invoice. This is only a warning: you can still save and export.',
      'Revisa el importe o la factura. Es solo un aviso: puedes guardar y exportar igual.',
    );
  return t;
}
// New expense form: shows the XML total and warns if the amount entered is different.
function invFormCheck() {
  const box = $('f-invchk');
  if (!box) return;
  const tipOn = $('f-tip').checked,
    probe = {
      invs,
      amt: parseFloat($('f-amt').value),
      tipAmt: tipOn ? parseFloat($('f-tipamt').value) || 0 : 0,
      dc: $('f-dc').checked,
      fcur: $('f-cur').value,
      famt: parseFloat($('f-famt').value) || 0,
    };
  const c = invCheck(probe);
  if (!c) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  const tot =
    L('Invoice total (XML): ', 'Total de la factura (XML): ') + c.inv.toFixed(2) + ' ' + c.cur;
  if (!(probe.amt >= 0) || c.ok) {
    box.textContent = tot + (c.ok ? ' ✓' : '');
    box.style.color = '';
    return;
  }
  box.textContent =
    '⚠ ' +
    tot +
    ' · ' +
    (c.otherCur
      ? L(`no amount in ${c.cur} to compare`, `sin importe en ${c.cur} para comparar`)
      : L('different from the amount entered (', 'distinto del importe capturado (') +
        c.exp.toFixed(2) +
        ' ' +
        c.expCur +
        ')') +
    '. ' +
    L('You can still add it.', 'Puedes agregarlo igual.');
  box.style.color = 'var(--warn)';
}
['f-amt', 'f-tipamt', 'f-famt'].forEach((id) =>
  $(id).addEventListener('input', () => invFormCheck()),
);
['f-tip', 'f-dc', 'f-cur'].forEach((id) => $(id).addEventListener('change', () => invFormCheck()));

// ---------------------------------------------------------------------------
// 8e. REPEATED MEAL WARNING: more than one breakfast, lunch or dinner on the same day (same report).
// Only a warning on the expense added later; nothing is blocked.
// ---------------------------------------------------------------------------
// Meal kind of an expense type: 'B' breakfast, 'L' lunch, 'D' dinner, or '' (other types).
// Also recognizes Spanish type names that users add themselves (Desayuno, Comida, Almuerzo, Cena).
function mealKind(t) {
  const s = String(t || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  if (/^(breakfast|desayuno)\b/.test(s)) return 'B';
  if (/^(lunch|comida|almuerzo)\b/.test(s)) return 'L';
  if (/^(dinner|cena)\b/.test(s)) return 'D';
  return '';
}
// Names for the messages. Spanish: desayuno is masculine, comida and cena feminine.
const MEALNAME = {
  B: {
    en: 'breakfast',
    ens: 'breakfasts',
    es: 'desayuno',
    un: 'un',
    el: 'el',
    o: '.º',
    mismo: 'el mismo desayuno capturado',
    dos: 'dos desayunos distintos',
  },
  L: {
    en: 'lunch',
    ens: 'lunches',
    es: 'comida',
    un: 'una',
    el: 'la',
    o: '.ª',
    mismo: 'la misma comida capturada',
    dos: 'dos comidas distintas',
  },
  D: {
    en: 'dinner',
    ens: 'dinners',
    es: 'cena',
    un: 'una',
    el: 'la',
    o: '.ª',
    mismo: 'la misma cena capturada',
    dos: 'dos cenas distintas',
  },
};
// Expenses of the same report added BEFORE x with the same date and the same meal kind.
function mealRepeats(x, list) {
  const k = mealKind(x.meal);
  if (!k || !x.date) return [];
  return (list || []).filter(
    (y) => y !== x && y.id !== x.id && y.date === x.date && mealKind(y.meal) === k && y.id < x.id,
  );
}
// Short label for the tag, e.g. "2nd lunch this day" / "2.ª comida del día".
// Red dot on Expenses (bottom bar) / Reports tab (original) while the open report has a repeated
// breakfast, lunch or dinner on the same day (the warning tag in the list).
function mealDot() {
  const it = ITEMS[S.cur] || [];
  document.body.classList.toggle(
    'meal-warn',
    it.some((x) => mealRepeats(x, it).length > 0),
  );
}
function mealTag(x, reps) {
  const n = reps.length + 1,
    m = MEALNAME[mealKind(x.meal)],
    ord = n === 2 ? '2nd' : n === 3 ? '3rd' : n + 'th';
  return L(`${ord} ${m.en} this day`, `${n}${m.o} ${m.es} del día`);
}
// Text of the dialog that explains the warning.
function mealText(x, reps, list) {
  const n = reps.length + 1,
    m = MEALNAME[mealKind(x.meal)],
    ord = n === 2 ? '2nd' : n === 3 ? '3rd' : n + 'th',
    num = (y) => '#' + pad(list.indexOf(y) + 1, 2);
  return (
    L(
      `Expense ${num(x)} is the ${ord} ${m.en} on ${x.date}. Already on this day:`,
      `El gasto ${num(x)} es ${m.el} ${n}${m.o} ${m.es} del ${x.date}. Ya hay en este día:`,
    ) +
    '\n' +
    reps
      .map((y) => `• ${num(y)}: ${descFull(y)} · ${y.meal} · ${tv(y).toFixed(2)} ${base()}`)
      .join('\n') +
    '\n\n' +
    L(
      `Check that it is not the same ${m.en} entered twice. If it is correct (for example, two different ${m.ens}), you can ignore this warning.`,
      `Revisa que no sea ${m.mismo} dos veces. Si es correcto (por ejemplo, ${m.dos}), puedes ignorar este aviso.`,
    )
  );
}

// Returns the possible duplicates of expense x (skips x itself in report `own`):
// [{ r: report, n: number in its report, why: ['date-amount' | 'invoice' | 'ticket'] }]
function findDups(x, own) {
  const out = [],
    inv = new Set((x.invs || []).map(fileSig).filter(Boolean)),
    tik = new Set((x.tickets || []).map(fileSig).filter(Boolean));
  S.reports.forEach((r) => {
    (ITEMS[r.id] || []).forEach((y, k) => {
      if (y === x || (own && r.id === own.id && y.id === x.id)) return;
      const why = [];
      if (y.date === x.date && Math.abs((+y.amt || 0) - (+x.amt || 0)) < 0.005)
        why.push('date-amount');
      if ((y.invs || []).some((f) => inv.has(fileSig(f)))) why.push('invoice');
      if ((y.tickets || []).some((f) => tik.has(fileSig(f)))) why.push('ticket');
      if (why.length) out.push({ r, n: k + 1, y, why });
    });
  });
  return out;
}
// One line per possible duplicate, for the warning messages.
function dupLines(dups) {
  const cur = R();
  return dups
    .map((m) => {
      const where =
        m.r === cur
          ? L('expense', 'gasto') + ' #' + pad(m.n, 2)
          : `${rno(m.r)} #${pad(m.n, 2)}` + (m.r.arch ? L(' (archived)', ' (archivado)') : '');
      const why = m.why
        .map((w) =>
          w === 'invoice'
            ? L('same invoice', 'misma factura')
            : w === 'ticket'
              ? L('same ticket file', 'mismo archivo de ticket')
              : L('same date and amount', 'misma fecha e importe'),
        )
        .join(', ');
      return `• ${where}: ${m.y.date} · ${descFull(m.y)} · ${(+m.y.amt).toFixed(2)} ${base()} (${why})`;
    })
    .join('\n');
}
// Asks before continuing when x looks like a duplicate; otherwise continues right away.
function confirmIfDup(x, own, intro, okLabel, go) {
  const d = findDups(x, own);
  if (!d.length) return go();
  ask(intro + '\n' + dupLines(d), okLabel, go);
}
// ---------------------------------------------------------------------------
// 8b. EDITING AN EXPENSE THAT WAS ALREADY ADDED
// "Edit" opens a box with the expense fields. Changes go to a draft (EDIT); the "Save" button
// appears as soon as something is different; "Cancel" asks before discarding the changes.
// ---------------------------------------------------------------------------
var EDIT = null; // (var: render() may run before this line) draft of the expense being edited: { id, description, date, meal, sd, ed, amt, tip, tipAmt, dc, fcur, famt }
var EDIT_KEYS = [
  'description',
  'date',
  'meal',
  'sd',
  'ed',
  'amt',
  'tip',
  'tipAmt',
  'dc',
  'fcur',
  'famt',
];
function draftOf(x) {
  const d = { id: x.id };
  EDIT_KEYS.forEach((k) => (d[k] = x[k] == null ? '' : x[k]));
  d.tip = !!x.tip;
  d.dc = !!x.dc;
  return d;
}
// True when the draft is different from the saved expense.
function editDirty() {
  if (!EDIT) return false;
  const x = IT().find((y) => y.id === EDIT.id);
  if (!x) return false;
  const o = draftOf(x);
  return EDIT_KEYS.some((k) => String(EDIT[k]) !== String(o[k]));
}
function editBox(i) {
  const d = EDIT,
    lab = (t) => `<label style="margin:0 0 4px;font-size:13px">${t}</label>`,
    inp = 'min-height:40px;padding:6px 8px;font-size:16px;width:100%',
    hf = isHF(d.meal),
    types = S.types.includes(d.meal) ? S.types : [d.meal, ...S.types];
  return `<div class="editbox">
<div class="ef wide">${lab('Description')}<input type="text" data-ed="description" maxlength="120" value="${esc(d.description)}" style="${inp}"></div>
<div class="ef">${lab('Date')}<input type="date" data-ed="date" value="${esc(d.date)}" style="${inp}"></div>
<div class="ef">${lab('Type')}<select data-ed="meal" style="${inp}">${types.map((t) => `<option${t === d.meal ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
${hf ? `<div class="ef">${lab('Start date')}<input type="date" data-ed="sd" value="${esc(d.sd)}" style="${inp}"></div><div class="ef">${lab('End date')}<input type="date" data-ed="ed" value="${esc(d.ed)}" style="${inp}"></div>` : ''}
<div class="ef">${lab(esc(tl('Amount', 'Importe')) + ' (' + esc(base()) + ')')}<input type="number" step="0.01" min="0.01" inputmode="decimal" data-ed="amt" value="${esc(d.amt)}" style="${inp}"></div>
<div class="ef"><label class="chk" style="margin:0 0 4px;font-size:13px;display:flex;gap:6px;align-items:center"><input type="checkbox" data-ed="tip"${d.tip ? ' checked' : ''} style="width:18px;height:18px;min-height:0;padding:0">Tip</label>${d.tip ? `<input type="number" step="0.01" min="0" inputmode="decimal" data-ed="tipAmt" value="${esc(d.tipAmt)}" placeholder="0.00" style="${inp}">` : ''}</div>
<div class="ef"><label class="chk" style="margin:0 0 4px;font-size:13px;display:flex;gap:6px;align-items:center"><input type="checkbox" data-ed="dc"${d.dc ? ' checked' : ''} style="width:18px;height:18px;min-height:0;padding:0">Different currency</label>${d.dc ? `<div style="display:flex;gap:6px"><select data-ed="fcur" style="${inp};flex:0 0 96px">${curOpts(d.fcur)}</select><input type="number" step="0.01" min="0" inputmode="decimal" data-ed="famt" value="${esc(d.famt)}" placeholder="0.00" style="${inp}"></div>` : ''}</div>
<div class="ef wide acts" style="justify-content:flex-end;margin:0"><button data-ecancel>Cancel</button><button class="pri" data-esave${editDirty() ? '' : ' hidden'}>Save</button></div>
</div>`;
}
function bindEditBox(it) {
  const B = document.querySelector('.editbox');
  if (!B) return;
  const showSave = () => (B.querySelector('[data-esave]').hidden = !editDirty());
  B.querySelectorAll('[data-ed]').forEach((e) => {
    const k = e.dataset.ed;
    if (e.type === 'checkbox')
      e.onchange = () => {
        EDIT[k] = e.checked;
        if (k === 'dc' && e.checked && !EDIT.fcur)
          EDIT.fcur = allCurs().filter((c) => c !== base())[0] || '';
        render(); // shows or hides the tip / currency fields
      };
    else {
      e.oninput = () => {
        EDIT[k] = e.value;
        showSave();
      };
      if (k === 'meal')
        e.onchange = () => {
          EDIT.meal = e.value;
          render(); // Hotel / Flight show the start and end dates
        };
    }
  });
  B.querySelector('[data-ecancel]').onclick = () => {
    if (!editDirty()) {
      EDIT = null;
      return render();
    }
    const x = it.find((y) => y.id === EDIT.id);
    ask(
      tl(
        `Discard the changes to expense #${pad(it.indexOf(x) + 1, 2)}? The expense stays as it was.`,
        `¿Descartar los cambios del gasto #${pad(it.indexOf(x) + 1, 2)}? El gasto queda como estaba.`,
      ),
      tl('Discard changes', 'Descartar cambios'),
      () => {
        EDIT = null;
        render();
      },
    );
  };
  B.querySelector('[data-esave]').onclick = () => {
    const x = it.find((y) => y.id === EDIT.id),
      probe = Object.assign({}, x, { date: EDIT.date, amt: parseFloat(EDIT.amt) });
    confirmIfDup(
      probe,
      R(),
      tl(
        '⚠ With these changes the expense may be a duplicate of:',
        '⚠ Con estos cambios el gasto podría estar duplicado con:',
      ),
      tl('Save anyway', 'Guardar de todos modos'),
      () => saveEdit(it),
    );
  };
}
function saveEdit(it) {
  const d = EDIT,
    x = it.find((y) => y.id === d.id);
  const desc = String(d.description).replace(/\s+/g, ' ').trim(),
    amt = parseFloat(d.amt),
    hf = isHF(d.meal),
    dateOk = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || '');
  if (!desc) return toast('The description cannot be empty.');
  if (!dateOk(d.date)) return toast('Choose a date.');
  if (!(amt > 0)) return toast('Enter an amount greater than 0.');
  if (hf && (!dateOk(d.sd) || !dateOk(d.ed))) return toast('Enter the start and end dates.');
  if (hf && d.ed < d.sd) return toast('The end date cannot be before the start date.');
  if (d.dc && !d.fcur) return toast(tl('Choose the other currency.', 'Elige la otra moneda.'));
  const before = it.indexOf(x);
  x.description = desc;
  x.date = d.date;
  x.meal = d.meal;
  if (hf) {
    x.sd = d.sd;
    x.ed = d.ed;
  } else {
    delete x.sd;
    delete x.ed;
  }
  x.amt = Math.round(amt * 100) / 100;
  x.tip = !!d.tip;
  x.tipAmt = x.tip ? Math.max(0, Math.round((parseFloat(d.tipAmt) || 0) * 100) / 100) : 0;
  x.dc = !!d.dc;
  x.fcur = x.dc ? String(d.fcur).trim().toUpperCase() : '';
  const fa = parseFloat(d.famt);
  x.famt = x.dc && fa > 0 ? fa : null;
  EDIT = null;
  byDate(it);
  save();
  render();
  const after = it.indexOf(x);
  toast(
    after !== before
      ? tl(
          `Changes saved. Expenses re-ordered by date: this expense is now #${pad(after + 1, 2)}.`,
          `Cambios guardados. Gastos reordenados por fecha: este gasto ahora es el #${pad(after + 1, 2)}.`,
        )
      : tl('Changes saved.', 'Cambios guardados.'),
  );
}
// Redraws the summary, the warnings and the expense list of the selected report.
function render() {
  const it = IT();
  byDate(it);
  if (EDIT && !it.some((x) => x.id === EDIT.id)) EDIT = null;
  it.forEach((i) => {
    if (!i.tickets) {
      i.tickets = i.ticket ? [i.ticket] : [];
      delete i.ticket;
    }
    if (!i.invs) {
      i.invs = i.inv ? [i.inv] : [];
      delete i.inv;
    }
    if (i.dc == null) {
      i.dc = !!(i.cur && i.cur !== base());
      i.fcur = i.dc ? i.cur : '';
      i.famt = null;
    }
    delete i.cur;
    delete i.fx;
    if (i.tipAmt == null) i.tipAmt = 0;
    if (i.tip == null) i.tip = i.tipAmt > 0;
  });
  const t = it.reduce((a, i) => a + i.tickets.length, 0),
    n = it.filter((i) => i.invs.length).length,
    tot = it.reduce((s, i) => s + tv(i), 0);
  $('s-n').textContent = it.length;
  $('s-t').textContent = t;
  $('s-i').textContent = n;
  $('s-tot').textContent = tot.toFixed(2);
  $('s-tips').textContent = it.reduce((a, i) => a + (i.tipAmt || 0), 0).toFixed(2);
  const miss = it.filter((i) => !i.invs.length),
    part = it.filter((i) => i.invs.length && !(hasPdf(i) && hasXml(i)));
  const noTk = it.filter((i) => !i.tickets.length);
  $('alert').innerHTML =
    (noTk.length
      ? `<div class="msg bad">${esc(tl(`${noTk.length} expense(s) have no ticket (#${noTk.map((i) => pad(it.indexOf(i) + 1, 2)).join(', #')}). Add the ticket with "+ Ticket files" before exporting the PDF or the ZIP.`, `${noTk.length} gasto(s) no tienen ticket (#${noTk.map((i) => pad(it.indexOf(i) + 1, 2)).join(', #')}). Agrega el ticket con "+ Archivos de ticket" antes de exportar el PDF o el ZIP.`))}</div>`
      : '') +
    (miss.length
      ? `<div class="msg">${miss.length} expense(s) have no invoice (#${miss.map((i) => pad(it.indexOf(i) + 1, 2)).join(', #')}). You can still export the PDF; these will be marked "No invoice".</div>`
      : '') +
    (part.length
      ? `<div class="msg">${part.length} expense(s) have an incomplete invoice (PDF and XML expected): #${part.map((i) => pad(it.indexOf(i) + 1, 2)).join(', #')}.</div>`
      : '');
  refTitle();
  renderSel();
  renderArch();
  gate();
  $('s-base').textContent = base();
  $('f-base2').textContent = $('f-base3').textContent = base();
  {
    // Other currencies: one line per currency in the summary tile (never added to the total)
    const fx = fxTotals(it);
    $('s-fx-w').hidden = !Object.keys(fx).length;
    $('s-fx').innerHTML = fxLines(fx);
    $('cats').innerHTML = catBlock(it);
    $('cats').hidden = !it.length;
  }
  $('list').innerHTML = it.length
    ? it
        .map(
          (
            i,
            k,
          ) => `<div class="row" data-date="${esc(i.date)}" data-tv="${tv(i)}" data-noinv="${i.invs.length ? 0 : 1}"><span class="num">#${pad(k + 1, 2)}</span>
 ${i.tickets.some((t) => t.d) ? `<div class="thumbs">${i.tickets.map((t, j) => (t.d ? `<span style="position:relative"><img class="thumb" data-v="${i.id}:${j}" src="${imgSrc(t.d)}" alt="Ticket ${k + 1}-${j + 1}"><button data-rt="${i.id}:${j}" aria-label="Remove file" class="x">✕</button></span>` : '')).join('')}</div>` : ''}
 <div class="grow"><div><b>${esc(descFull(i))}</b> · ${esc(i.meal)}</div><div class="sub" style="margin:0">${esc(i.date)}</div>
 ${i.tickets.some((t) => !t.d) ? `<div class="acts">${i.tickets.map((t, j) => (t.d ? '' : `<span class="chip" style="color:var(--ink)"><span class="cn"><a data-vp="${i.id}:${j}" class="pdfname" aria-label="Preview ${esc(t.name)}">${esc(t.name)}</a></span><a data-rt="${i.id}:${j}" aria-label="Remove file">✕</a></span>`)).join('')}</div>` : ''}${
   EDIT && EDIT.id === i.id
     ? editBox(i)
     : `<div class="acts">${findDups(i, R()).length ? `<button class="tag warn dup" data-dup="${i.id}" type="button">⚠ ${esc(tl('Possible duplicate', 'Posible duplicado'))}</button>` : ''}${(() => {
         const c = invCheck(i);
         return c && !c.ok
           ? `<button class="tag warn dup" data-invd="${i.id}" type="button">⚠ ${esc(tl('Invoice amount differs', 'Importe de factura distinto'))}</button>`
           : '';
       })()}${(() => {
         const reps = mealRepeats(i, it);
         return reps.length
           ? `<button class="tag warn dup" data-meal="${i.id}" type="button">⚠ ${esc(mealTag(i, reps))}</button>`
           : '';
       })()}${i.tickets.length ? `<span class="tag ok">Tickets ✓ ${i.tickets.length}</span>` : '<span class="tag bad">No ticket</span>'}${i.invs.length ? `<span class="tag ${hasPdf(i) ? 'ok' : 'warn'}">Invoice PDF ${hasPdf(i) ? '✓' : 'missing'}</span><span class="tag ${hasXml(i) ? 'ok' : 'warn'}">XML ${hasXml(i) ? '✓' : 'missing'}</span>` : '<span class="tag warn">No invoice</span>'}</div>`
 }${i.invs.length ? `<div class="acts">${i.invs.map((f, j) => `<span class="chip"><span class="cn">${f.d ? `<a data-vi="${i.id}:${j}" style="text-decoration:underline;padding:0;margin:0;font-size:inherit">${esc(f.name)}</a>` : f.pdf ? `<a data-vip="${i.id}:${j}" class="pdfname" aria-label="Preview ${esc(f.name)}">${esc(f.name)}</a>` : esc(f.name)}</span><a data-ri="${i.id}:${j}" aria-label="Remove">✕</a></span>`).join('')}</div>` : ''}
 ${EDIT && EDIT.id === i.id ? '' : `<div class="acts"><label class="btn">+ Ticket files<input type="file" multiple hidden data-at="${i.id}"></label><label class="btn">+ Invoice files (PDF + XML)<input type="file" multiple hidden data-a="${i.id}"></label><button data-edit="${i.id}"${EDIT ? ' disabled' : ''}>Edit</button><button data-del="${i.id}"${EDIT ? ' disabled' : ''}>Delete</button></div>`}</div>
 <div class="amt" style="text-align:right">${tv(i).toFixed(2)} ${esc(base())}${i.tipAmt ? `<div class="sub" style="margin:0;font-weight:400;font-size:13px">incl. tip ${i.tipAmt.toFixed(2)}</div>` : ''}${i.dc && i.fcur ? `<div class="sub" style="margin:0;font-weight:400;font-size:13px">Different currency: ${esc(i.fcur)}${i.famt ? ' ' + i.famt.toFixed(2) : ''}</div>` : ''}</div></div>`,
        )
        .join('')
    : '<p class="sub">No expenses in this report yet. Scan your first ticket above.</p>';
  const L = $('list');
  L.querySelectorAll('[data-v]').forEach(
    (e) =>
      (e.onclick = () => {
        const [id, j] = e.dataset.v.split(':'),
          t = it.find((x) => x.id == id).tickets[+j];
        if (t.d) open(t.d);
      }),
  );
  // PDF tickets in the list: tap the name to preview the file
  L.querySelectorAll('[data-vp]').forEach(
    (a) =>
      (a.onclick = () => {
        const [id, j] = a.dataset.vp.split(':');
        previewFile(it.find((x) => x.id == id).tickets[+j]);
      }),
  );
  // PDF invoices in the list: tap the name to preview the file
  L.querySelectorAll('[data-vip]').forEach(
    (a) =>
      (a.onclick = () => {
        const [id, j] = a.dataset.vip.split(':');
        previewFile(it.find((x) => x.id == id).invs[+j]);
      }),
  );
  L.querySelectorAll('[data-rt]').forEach(
    (e) =>
      (e.onclick = () => {
        const [id, j] = e.dataset.rt.split(':'),
          x = it.find((y) => y.id == id);
        const n = pad(it.indexOf(x) + 1, 2);
        ask(
          x.tickets.length === 1
            ? tl(
                `Remove the only ticket file of expense #${n}? It will be deleted. This cannot be undone.\nThe PDF and the ZIP cannot be exported until you add a ticket again.`,
                `¿Quitar el único archivo de ticket del gasto #${n}? Se eliminará. Esto no se puede deshacer.\nNo se podrán exportar el PDF ni el ZIP hasta que agregues un ticket de nuevo.`,
              )
            : `Remove this ticket file from expense #${n}? It will be deleted. This cannot be undone.`,
          'Remove file',
          () => {
            x.tickets.splice(+j, 1);
            save();
            render();
          },
        );
      }),
  );
  L.querySelectorAll('[data-at]').forEach(
    (e) =>
      (e.onchange = async () => {
        const x = it.find((y) => y.id == e.dataset.at);
        let bad = 0;
        const add = [];
        for (const f of [...e.files]) {
          try {
            add.push(await readInv(f));
          } catch {
            bad++;
          }
        }
        e.value = '';
        const go = () => {
          x.tickets.push(...add);
          save();
          render();
        };
        if (!add.length) go();
        else
          confirmIfDup(
            { id: x.id, date: '', amt: NaN, tickets: add, invs: [] },
            R(),
            tl(
              '⚠ This ticket file is already attached to:',
              '⚠ Este archivo de ticket ya está adjunto en:',
            ),
            tl('Attach anyway', 'Adjuntar de todos modos'),
            go,
          );
        if (bad) $('x-msg').textContent = 'Some files were skipped: choose PDFs or photos.';
      }),
  );
  // Edit button: opens the edit box of that expense (one at a time)
  L.querySelectorAll('[data-edit]').forEach(
    (e) =>
      (e.onclick = () => {
        const x = it.find((y) => y.id == e.dataset.edit);
        EDIT = draftOf(x);
        render();
        const f = L.querySelector('[data-ed="description"]');
        if (f) f.focus();
      }),
  );
  if (EDIT) bindEditBox(it);
  // "Possible duplicate" tag: shows which expenses it looks like
  L.querySelectorAll('[data-meal]').forEach(
    (e) =>
      (e.onclick = () => {
        const x = it.find((y) => y.id == e.dataset.meal);
        ask(mealText(x, mealRepeats(x, it), it), 'OK', () => {});
      }),
  );
  L.querySelectorAll('[data-invd]').forEach(
    (e) =>
      (e.onclick = () => {
        const x = it.find((y) => y.id == e.dataset.invd);
        ask(invDiffText(invCheck(x), pad(it.indexOf(x) + 1, 2)), 'OK', () => {});
      }),
  );
  L.querySelectorAll('[data-dup]').forEach(
    (e) =>
      (e.onclick = () => {
        const x = it.find((y) => y.id == e.dataset.dup);
        ask(
          tl(
            `Expense #${pad(it.indexOf(x) + 1, 2)} may be a duplicate of:`,
            `El gasto #${pad(it.indexOf(x) + 1, 2)} podría estar duplicado con:`,
          ) +
            '\n' +
            dupLines(findDups(x, R())) +
            '\n\n' +
            tl(
              'If it is a real separate expense, you can ignore this warning.',
              'Si es un gasto distinto de verdad, puedes ignorar este aviso.',
            ),
          'OK',
          () => {},
        );
      }),
  );
  L.querySelectorAll('[data-vi]').forEach(
    (e) =>
      (e.onclick = () => {
        const [id, j] = e.dataset.vi.split(':');
        open(it.find((x) => x.id == id).invs[+j].d);
      }),
  );
  L.querySelectorAll('[data-a]').forEach(
    (e) =>
      (e.onchange = async () => {
        const x = it.find((y) => y.id == e.dataset.a);
        let bad = 0;
        const add = [];
        for (const f of [...e.files]) {
          try {
            add.push(await readInv(f, true));
          } catch {
            bad++;
          }
        }
        e.value = '';
        const go = () => {
          x.invs.push(...add);
          save();
          render();
        };
        if (!add.length) go();
        else
          confirmIfDup(
            { id: x.id, date: '', amt: NaN, tickets: [], invs: add },
            R(),
            tl('⚠ This invoice is already attached to:', '⚠ Esta factura ya está adjunta en:'),
            tl('Attach anyway', 'Adjuntar de todos modos'),
            go,
          );
        if (bad) $('x-msg').textContent = 'Some files were skipped: choose PDF, XML or photo.';
      }),
  );
  L.querySelectorAll('[data-ri]').forEach(
    (e) =>
      (e.onclick = () => {
        const [id, j] = e.dataset.ri.split(':'),
          x = it.find((y) => y.id == id);
        ask(
          `Remove invoice file "${x.invs[+j].name}" from expense #${pad(it.indexOf(x) + 1, 2)}?`,
          'Remove file',
          () => {
            x.invs.splice(+j, 1);
            save();
            render();
          },
        );
      }),
  );
  L.querySelectorAll('[data-del]').forEach(
    (e) =>
      (e.onclick = () => {
        const k = it.findIndex((x) => x.id == e.dataset.del),
          x = it[k];
        ask(
          `Delete expense #${pad(k + 1, 2)} "${descFull(x)}" (${x.amt.toFixed(2)})? Its ticket and invoice files will be deleted too, and the remaining expenses will be renumbered. This cannot be undone.`,
          'Delete',
          () => {
            ITEMS[S.cur] = IT().filter((y) => y.id !== x.id);
            save();
            render();
          },
        );
      }),
  );
}
// ---------------------------------------------------------------------------
// 9. DOWNLOADS, PDF PREVIEW, ZIP AND PDF EXPORT
// Saving or sharing files, the full-screen PDF preview, the ZIP of tickets and invoices, and the PDF.
// ---------------------------------------------------------------------------
// Downloads a file by clicking a temporary link.
async function dl(blob, fn) {
  try {
    const u = URL.createObjectURL(blob),
      a = document.createElement('a');
    a.href = u;
    a.download = fn;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(u);
    }, 300000);
    toast('Download started: ' + fn);
  } catch (e) {
    toast('Could not download the file.');
  }
}
// Opens the phone's share menu, or downloads the file when sharing is not supported.
async function shareOrSave(blob, fn) {
  const file = new File([blob], fn, { type: blob.type || 'application/octet-stream' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: fn });
      $('x-msg').textContent = 'Shared: ' + fn;
      return true;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return false;
  }
  await dl(blob, fn);
  return true;
}
let PV = null;
function closePv() {
  $('pv').hidden = true;
  viewOn($('pv'), false);
  $('pv-body').innerHTML = '';
  document.body.style.overflow = '';
  if (PV && PV.url) URL.revokeObjectURL(PV.url);
  PV = null;
}
$('pv-close').onclick = closePv;
$('pv-save').onclick = async () => {
  if (!PV) return;
  const ok = await shareOrSave(PV.blob, PV.fn);
  if (ok && PV.done) PV.done();
};
// PDF.js (lib/pdf.min.mjs, an ES module) is loaded the first time a PDF is previewed.
async function getPdfjs() {
  if (!window.pdfjsLib) {
    const m = await import('./lib/pdf.min.mjs');
    m.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.mjs';
    window.pdfjsLib = m;
  }
  return window.pdfjsLib;
}
// Shows the PDF full screen (drawn with pdf.js) with a Save / Share button.
async function preview(blob, fn, done) {
  PV = { blob, fn, done };
  $('pv-t').textContent = fn;
  const B = $('pv-body');
  B.innerHTML = '<p style="color:#fff">Preparing preview...</p>';
  $('pv').hidden = false;
  viewOn($('pv'), true);
  document.body.style.overflow = 'hidden';
  try {
    const pdfjsLib = await getPdfjs();
    // isEvalSupported: false closes CVE-2024-4367 (a malicious PDF could run code with eval).
    const doc = await pdfjsLib.getDocument({
      data: new Uint8Array(await blob.arrayBuffer()),
      isEvalSupported: false,
    }).promise;
    B.innerHTML = '';
    const w = Math.max(200, Math.min(B.clientWidth - 24, 820)),
      dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    for (let n = 1; n <= doc.numPages; n++) {
      const pg = await doc.getPage(n),
        v0 = pg.getViewport({ scale: 1 }),
        v = pg.getViewport({ scale: (w / v0.width) * dpr }),
        c = document.createElement('canvas');
      c.width = v.width;
      c.height = v.height;
      B.appendChild(c);
      await pg.render({ canvasContext: c.getContext('2d'), viewport: v }).promise;
    }
  } catch (e) {
    if (!PV) return;
    B.innerHTML = '';
    const f = document.createElement('iframe');
    f.src = PV.url = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
    f.style.cssText = 'width:100%;height:100%;border:0;background:#fff';
    B.appendChild(f);
  }
}
let TT;
function toast(m, ms = 5000) {
  const t = $('toast');
  t.textContent = m;
  t.hidden = false;
  clearTimeout(TT);
  TT = setTimeout(() => {
    t.hidden = true;
  }, ms);
}
// Shows the box with Share and Download buttons when the ZIP is ready.
// onClose (optional) runs when the user closes the box.
function fileReady(blob, fn, onClose) {
  const file = new File([blob], fn, { type: blob.type || 'application/octet-stream' }),
    can = !!(navigator.canShare && navigator.canShare({ files: [file] }));
  $('fr-t').textContent = `${fn} is ready (${(blob.size / 1048576).toFixed(1)} MB).`;
  $('fr-share').hidden = !can;
  $('fr').style.display = 'flex';
  $('fr-share').onclick = async () => {
    try {
      await navigator.share({ files: [file], title: fn });
    } catch (e) {
      if (!e || e.name !== 'AbortError')
        toast('The share menu could not open. Use Download instead.');
    }
  };
  $('fr-dl').onclick = () => dl(blob, fn);
  $('fr-close').onclick = () => {
    $('fr').style.display = 'none';
    if (onClose) onClose();
  };
}
// Builds the ZIP of tickets and invoices of the selected report. When pdf = {blob, fn} is given,
// the report PDF is also placed inside the ZIP. Returns {blob, fn}.
async function buildZip(pdf) {
  const noTk = missingTickets(IT());
  if (noTk.length)
    throw new Error(
      L(
        `expense(s) without a ticket: #${noTk.join(', #')}`,
        `gasto(s) sin ticket: #${noTk.join(', #')}`,
      ),
    );
  const r = R(),
    z = new JSZip(),
    f = z.folder(rname(r)),
    clean = (s) => s.replace(/[\\/:*?"<>|]/g, '_');
  IT().forEach((i, k) => {
    const n = pad(k + 1, 2),
      put = (o, nm, ext) => {
        const s = o.b || o.d;
        if (s) f.file(clean(nm) + '.' + ext, s.split(',')[1], { base64: true });
      };
    // Names: tickets  <number>-<description> <type>.ext   (e.g. 01-Walmart Lunch.jpg)
    //        invoices <number>-<description> invoice.pdf  and  <number>-<description> xml.xml
    const desc = clean(i.description || i.merchant || '')
        .trim()
        .slice(0, 60),
      typ = clean(i.meal || '').trim(),
      T = i.tickets || [];
    T.forEach((t, j) =>
      put(
        t,
        `${n}-${[desc, typ].filter(Boolean).join(' ')}` + (T.length > 1 ? ' ' + (j + 1) : ''),
        t.pdf ? 'pdf' : 'jpg',
      ),
    );
    const V = i.invs || [],
      same = (v) => V.filter((o) => !!o.xml === !!v.xml);
    V.forEach((v) => {
      const sfx = v.xml ? 'xml' : 'invoice',
        num = same(v).length > 1 ? ' ' + (same(v).indexOf(v) + 1) : '';
      put(v, `${n}-${desc} ${sfx}${num}`, v.xml ? 'xml' : v.pdf ? 'pdf' : 'jpg');
    });
  });
  if (pdf) f.file(pdf.fn, pdf.blob);
  const blob = await z.generateAsync({ type: 'blob', compression: 'STORE' });
  return { blob, fn: rname(r) + (pdf ? ' - PDF + files' : '') + '.zip' };
}
$('zip').onclick = async () => {
  if (!(await needLib('zip'))) return;
  const btn = $('zip'),
    lbl = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Preparing ZIP...';
  try {
    const o = await buildZip();
    fileReady(o.blob, o.fn);
  } catch (e) {
    toast('Could not create the ZIP: ' + ((e && e.message) || e), 9000);
  } finally {
    btn.textContent = lbl;
    gate();
  }
};
// Export all: one ZIP with the report PDF + tickets and invoices, ready to share.
$('all').onclick = async () => {
  if (!(await needLib('zip'))) return;
  const btn = $('all'),
    lbl = btn.textContent;
  let pdf = null;
  if (!(await needLib('pdf'))) return;
  if (!makePdf((blob, fn, r) => (pdf = { blob, fn, r }))) return;
  btn.disabled = true;
  btn.textContent = 'Preparing ZIP...';
  try {
    const o = await buildZip(pdf);
    pdf.r.exp = true;
    saveMeta();
    renderSel();
    fileReady(o.blob, o.fn);
  } catch (e) {
    toast('Could not create the file: ' + ((e && e.message) || e), 9000);
  } finally {
    btn.textContent = lbl;
    gate();
  }
};
// PDF export: header box, report fields, expenses table, totals and signatures, then the preview.
// Adds empty digital-signature fields to a finished PDF (as an incremental update, so the PDF
// itself is not rewritten). In Adobe Acrobat / Reader each person clicks their field and signs
// with their certificate. bin = the PDF as a binary string (one char per byte).
// fields = [{ name, tip, x1, y1, x2, y2 }] in mm, measured from the top-left corner of the LAST page.
// Throws if the PDF has an unexpected structure (the caller then keeps the PDF without fields).
function addSignFields(bin, fields) {
  const objText = (n) => {
    const m = new RegExp('(^|[\\r\\n])' + n + ' 0 obj').exec(bin);
    if (!m) throw new Error('object ' + n + ' not found');
    const s = m.index + m[0].length,
      e = bin.indexOf('endobj', s);
    return bin.slice(s, e);
  };
  const tStart = bin.lastIndexOf('trailer');
  const sx = /startxref\s+(\d+)\s+%%EOF\s*$/.exec(bin);
  if (tStart < 0 || !sx) throw new Error('no classic trailer');
  const trailer = bin.slice(tStart, sx.index);
  const size = +(/\/Size\s+(\d+)/.exec(trailer) || [])[1];
  const root = +(/\/Root\s+(\d+)\s+0\s+R/.exec(trailer) || [])[1];
  if (!size || !root) throw new Error('bad trailer');
  const info = /\/Info\s+(\d+\s+\d+\s+R)/.exec(trailer);
  const id = /\/ID\s*\[([^\]]*)\]/.exec(trailer);
  const cat = objText(root);
  if (/\/AcroForm/.test(cat)) throw new Error('already has a form');
  const pagesN = +(/\/Pages\s+(\d+)\s+0\s+R/.exec(cat) || [])[1];
  const kids = (/\/Kids\s*\[([^\]]*)\]/.exec(objText(pagesN)) || [])[1] || '';
  const refs = kids.match(/\d+\s+0\s+R/g);
  if (!refs) throw new Error('no pages');
  const pageN = +refs[refs.length - 1].split(/\s+/)[0];
  let page = objText(pageN);
  const mb = /\/MediaBox\s*\[\s*[\d.]+\s+[\d.]+\s+([\d.]+)\s+([\d.]+)\s*\]/.exec(page);
  const H = mb ? +mb[2] : 841.89;
  const K = 72 / 25.4,
    f2 = (v) => (Math.round(v * 100) / 100).toString();
  const out = [],
    nums = fields.map((_, k) => size + k),
    refList = nums.map((n) => n + ' 0 R').join(' ');
  // 1) the signature fields (each one is also its own widget annotation)
  fields.forEach((f, k) => {
    out.push([
      nums[k],
      `<< /Type /Annot /Subtype /Widget /FT /Sig /T (${f.name}) /TU (${f.tip}) /F 4 /P ${pageN} 0 R /Rect [${f2(f.x1 * K)} ${f2(H - f.y2 * K)} ${f2(f.x2 * K)} ${f2(H - f.y1 * K)}] /MK << /BC [0.6 0.6 0.6] >> >>`,
    ]);
  });
  // 2) the last page, now listing the fields as annotations
  const end = page.lastIndexOf('>>');
  if (/\/Annots\s*\[/.test(page)) page = page.replace(/\/Annots\s*\[/, (a) => a + refList + ' ');
  else page = page.slice(0, end) + `/Annots [${refList}]\n` + page.slice(end);
  out.push([pageN, page.trim()]);
  // 3) the catalog, now with the form that holds the fields
  const ce = cat.lastIndexOf('>>');
  out.push([
    root,
    (cat.slice(0, ce) + `/AcroForm << /Fields [${refList}] >>\n` + cat.slice(ce)).trim(),
  ]);
  // write the update: objects, cross-reference table and trailer
  let add = bin.endsWith('\n') ? '' : '\n';
  const offs = {};
  out.forEach(([n, body]) => {
    offs[n] = bin.length + add.length;
    add += `${n} 0 obj\n${body}\nendobj\n`;
  });
  const xrefAt = bin.length + add.length;
  add += 'xref\n';
  Object.keys(offs)
    .map(Number)
    .sort((a, b) => a - b)
    .forEach((n) => (add += `${n} 1\n${String(offs[n]).padStart(10, '0')} 00000 n \n`));
  add += `trailer\n<< /Size ${size + fields.length} /Root ${root} 0 R${info ? ' /Info ' + info[1] : ''}${id ? ' /ID [' + id[1] + ']' : ''} /Prev ${sx[1]} >>\nstartxref\n${xrefAt}\n%%EOF\n`;
  return bin + add;
}
// Text for a PDF string: escapes ( ) \ and writes accented letters as octal codes.
function pdfStr(t) {
  return String(t)
    .replace(/[\\()]/g, '\\$&')
    .replace(/[^\x20-\x7e]/g, (c) =>
      c.charCodeAt(0) < 256 ? '\\' + c.charCodeAt(0).toString(8).padStart(3, '0') : '?',
    );
}
// Builds the PDF of the selected report and hands it to after(blob, fileName).
// Returns false when the PDF library is missing.
const makePdf = (after) => {
  const noTk = missingTickets(IT());
  if (noTk.length) {
    toast(
      L(
        `Cannot export: expense(s) without a ticket: #${noTk.join(', #')}.`,
        `No se puede exportar: gasto(s) sin ticket: #${noTk.join(', #')}.`,
      ),
      7000,
    );
    return false;
  }
  if (!window.jspdf) {
    $('x-msg').textContent = 'PDF library did not load. Check your connection.';
    return false;
  }
  const { jsPDF } = window.jspdf,
    d = new jsPDF({ unit: 'mm', format: 'a4' }),
    r = R(),
    H = S.p,
    it = IT(),
    c = base(),
    HD = hdrOf();
  let y = 18;
  const hxc = /^#[0-9a-f]{6}$/i.test(HD.color || '') ? HD.color : '#2B4BA0',
    AC = [1, 3, 5].map((i) => parseInt(hxc.slice(i, i + 2), 16)),
    TINT = AC.map((v) => Math.round(v + (255 - v) * 0.9)),
    setAC = () => d.setTextColor(AC[0], AC[1], AC[2]);
  {
    const X0 = 14,
      Y0 = 12,
      Hh = 16, // header height in mm (two rows of 8 mm on the right side)
      half = Hh / 2;
    d.setFillColor(TINT[0], TINT[1], TINT[2]);
    d.rect(94, Y0, 54, Hh, 'F');
    d.setDrawColor(AC[0], AC[1], AC[2]);
    d.setLineWidth(0.5);
    d.roundedRect(X0, Y0, 182, Hh, 2, 2, 'S');
    d.setLineWidth(0.25);
    d.line(94, Y0, 94, Y0 + Hh);
    d.line(148, Y0, 148, Y0 + Hh);
    d.line(94, Y0 + half, 148, Y0 + half);
    d.line(118, Y0, 118, Y0 + Hh); // divider between Area and Department, and above the date
    d.line(133, Y0 + half, 133, Y0 + Hh); // divider between Version and Code
    setAC(); // title: accent-colored text on a white box (no filled background)
    d.setFont(undefined, 'bold');
    d.setFontSize(12.5);
    const tl = d.splitTextToSize(HD.title || '', 72).slice(0, 3);
    d.text(tl, 18, Y0 + Hh / 2 + 1.7 - (tl.length - 1) * 2.7);
    setAC();
    d.setFont(undefined, 'bold');
    d.setFontSize(8.5);
    // text baseline = middle of each row + half the letter height (about 1.2 mm)
    d.text(HD.area || '', 106, Y0 + half / 2 + 1.2, { align: 'center' });
    d.text(HD.dept || '', 133, Y0 + half / 2 + 1.2, { align: 'center' });
    d.setFont(undefined, 'normal');
    d.setTextColor(60, 60, 60);
    d.text(HD.date || '', 106, Y0 + half * 1.5 + 1.2, { align: 'center' });
    d.text(HD.ver || '', 125.5, Y0 + half * 1.5 + 1.2, { align: 'center' });
    d.text(HD.code || '', 140.5, Y0 + half * 1.5 + 1.2, { align: 'center' });
    const LG = S.logo && S.logo.d && S.logo.w ? S.logo : null;
    if (LG) {
      try {
        const l = LG,
          k = Math.min(44 / l.w, (Hh - 4) / l.h),
          lw = l.w * k,
          lh = l.h * k;
        d.addImage(l.d, l.t, 148 + (48 - lw) / 2, Y0 + (Hh - lh) / 2, lw, lh);
      } catch (e) {}
    }
    d.setFillColor(AC[0], AC[1], AC[2]);
    d.rect(X0, Y0 + Hh + 1.8, 182, 0.8, 'F'); // accent bar under the header
    y = Y0 + Hh + 14;
  }
  const fld = (label, val, x, x2, w2) => {
    setAC();
    d.setFont(undefined, 'bold');
    d.setFontSize(8.5);
    d.text(label, x, y);
    const vx = Math.max(x2, x + d.getTextWidth(label) + 2),
      ve = x2 + w2;
    d.setTextColor(25, 25, 25);
    d.setFont(undefined, 'normal');
    d.setFontSize(10);
    const L = d.splitTextToSize(String(val || ''), ve - vx).slice(0, 3);
    d.text(L, vx, y);
    d.setDrawColor(AC[0], AC[1], AC[2]);
    d.setLineWidth(0.3);
    const uy = y + 4.6 * (L.length - 1) + 1.8;
    d.line(vx, uy, ve, uy);
    return uy - y + 5;
  };
  const rowF = (a, b) => {
    const h1 = a ? fld(a[0], a[1], 14, 38, 72) : 0,
      h2 = b ? fld(b[0], b[1], 118, 140, 56) : 0;
    y += Math.max(h1, h2) + 3;
  };
  rowF([tr('Name:'), H.name], [tr('Report:'), rno(r)]);
  rowF([tr('Reason:'), r.reason], [tr('Period:'), r.period]);
  rowF([tr('User ID:'), H.id], [tr('Currency:'), c]);
  rowF([tr('Approver:'), H.approver], null);
  if (r.adv) y += fld(tr('Advance payment form:'), r.advForm, 14, 14, 182) + 3;
  y += 2;
  d.setTextColor(0, 0, 0);
  d.setDrawColor(0, 0, 0);
  d.setLineWidth(0.4);
  const hdr = () => {
    d.setFontSize(8);
    d.setFont(undefined, 'bold');
    d.text('#', 14, y);
    d.text(tr('Date'), 22, y);
    d.text(tr('Description'), 42, y);
    d.text(tr('Type'), 82, y);
    d.text(tr('Amount'), 114, y, { align: 'right' });
    d.text(tr('Tip'), 130, y, { align: 'right' });
    d.text(tr('Total ') + c, 148, y, { align: 'right' });
    d.text(tr('Other curr.'), 151, y);
    d.text(tr('Invoice'), 170, y);
    y += 2.5;
    d.line(14, y, 196, y);
    y += 4.5;
  };
  hdr();
  it.forEach((i, k) => {
    const L = d.splitTextToSize(descFull(i), 38),
      h = Math.max(6, L.length * 3.8 + 2.2),
      tp = i.tipAmt || 0;
    if (y + h > 272) {
      d.addPage();
      y = 18;
      hdr();
    }
    d.setFont(undefined, 'normal');
    d.setFontSize(8);
    d.text(pad(k + 1, 2), 14, y);
    d.text(i.date, 22, y);
    d.text(L, 42, y);
    d.text((i.meal || '').slice(0, 11), 82, y);
    d.text(i.amt.toFixed(2), 114, y, { align: 'right' });
    d.text(tp ? tp.toFixed(2) : '-', 130, y, { align: 'right' });
    d.text((i.amt + tp).toFixed(2), 148, y, { align: 'right' });
    d.text(i.dc && i.fcur ? i.fcur + (i.famt ? ' ' + i.famt.toFixed(2) : '') : '-', 151, y);
    {
      const ni = !i.invs.length;
      if (ni) d.setTextColor(200, 0, 0);
      d.text(
        ni
          ? tr('No invoice')
          : hasPdf(i) && hasXml(i)
            ? 'PDF+XML'
            : hasXml(i)
              ? tr('XML only')
              : tr('PDF only'),
        170,
        y,
      );
      if (ni) d.setTextColor(0, 0, 0);
    }
    y += h;
  });
  const sA = it.reduce((q, i) => q + i.amt, 0),
    sT = it.reduce((q, i) => q + (i.tipAmt || 0), 0);
  d.setFont(undefined, 'bold');
  d.setFontSize(9);
  d.line(14, y - 2, 196, y - 2);
  d.text(tr('TOTAL ') + c, 42, y + 4);
  d.text(sA.toFixed(2), 114, y + 4, { align: 'right' });
  d.text(sT.toFixed(2), 130, y + 4, { align: 'right' });
  d.text((sA + sT).toFixed(2), 148, y + 4, { align: 'right' });
  // Total to pay (amount + tips) on its own line, centered on the page, so it is easy to find.
  d.setFontSize(10);
  d.text(tr('Total (amount + tips): ') + (sA + sT).toFixed(2) + ' ' + c, 105, y + 11, {
    align: 'center',
  });
  y += 7;
  d.setFont(undefined, 'normal');
  d.setFontSize(8);
  d.text(
    tr('Amounts are in ') +
      c +
      tr(', as charged by the bank. Total = amount + tip. Tips total: ') +
      sT.toFixed(2) +
      ' ' +
      c +
      '.',
    14,
    y + 11,
  );
  {
    const fxl = fxText(fxTotals(it));
    if (fxl) {
      const fl = d.splitTextToSize(
        tr('Other currencies (reference, not included in the total): ') + fxl,
        182,
      );
      d.text(fl, 14, y + 16);
      y += 4 * fl.length;
    }
  }
  y += 26;
  if (y > 260) {
    d.addPage();
    y = 30;
  }
  d.setFont(undefined, 'normal');
  d.setFontSize(9);
  d.line(14, y, 70, y);
  d.line(77, y, 133, y);
  d.line(140, y, 196, y);
  d.text(tr('Employee signature'), 14, y + 5);
  d.text(d.splitTextToSize(tr('Approved by: ') + (H.approver || ''), 56), 77, y + 5);
  d.text(tr('Accounting personnel'), 140, y + 5);
  // Digital-signature fields over the three lines (Employee, Approver, Accounting), so in Adobe
  // each person clicks their field and signs with their certificate. If anything goes wrong,
  // the PDF is kept without the fields.
  let blob;
  try {
    const sig = (n, tip, x1, x2) => ({ name: n, tip: pdfStr(tip), x1, y1: y - 13, x2, y2: y });
    const s = addSignFields(d.output(), [
      sig('Employee', tr('Employee signature'), 14, 70),
      sig('Approver', tr('Approver signature'), 77, 133),
      sig('Accounting', tr('Accounting signature'), 140, 196),
    ]);
    const u = new Uint8Array(s.length);
    for (let k = 0; k < s.length; k++) u[k] = s.charCodeAt(k) & 255;
    blob = new Blob([u], { type: 'application/pdf' });
  } catch (e) {
    blob = d.output('blob');
  }
  after(blob, rname(r) + '.pdf', r);
  return true;
};
$('export').onclick = async () =>
  (await needLib('pdf')) &&
  makePdf((blob, fn, r) =>
    preview(blob, fn, () => {
      r.exp = true;
      saveMeta();
      renderSel();
    }),
  );
// ---------------------------------------------------------------------------
// 10. LANGUAGE (English / Spanish)
// The app is written in English. In Spanish, tr() translates texts using translations.js and a
// MutationObserver translates anything the app draws on screen.
// ---------------------------------------------------------------------------
// Returns the Spanish text when the language is Spanish (translations.js), otherwise the text as is.
function tr(s) {
  if (LANG !== 'es' || typeof s !== 'string') return s;
  if (Object.prototype.hasOwnProperty.call(ES, s)) return ES[s];
  for (const [re, f] of RULES) {
    const m = s.match(re);
    if (m) return typeof f === 'function' ? f(m) : s.replace(re, f);
  }
  return s;
}
const ORIG = new WeakMap(),
  AT = ['placeholder', 'aria-label', 'title', 'alt'];
let OBS = null;
function trS(raw) {
  const m = raw.match(/^(\s*)([\s\S]*?)(\s*)$/),
    k = m[2];
  if (!k) return raw;
  const v = tr(k);
  return v === k ? raw : m[1] + v + m[3];
}
function trText(n) {
  const raw = n.nodeValue,
    v = trS(raw);
  if (v !== raw) {
    ORIG.set(n, raw);
    n.nodeValue = v;
  }
}
function trAttr(el, a) {
  const raw = el.getAttribute(a);
  if (!raw) return;
  const v = trS(raw);
  if (v !== raw) {
    if (!el.hasAttribute('data-o-' + a)) el.setAttribute('data-o-' + a, raw);
    el.setAttribute(a, v);
  }
}
function walk(r) {
  if (r.nodeType === 3) {
    trText(r);
    return;
  }
  if (r.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(r.tagName)) return;
  for (const a of AT) if (r.hasAttribute(a)) trAttr(r, a);
  r.childNodes.forEach(walk);
}
function restoreAll() {
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT),
    arr = [];
  let n;
  while ((n = w.nextNode())) arr.push(n);
  arr.forEach((n) => {
    if (ORIG.has(n)) {
      n.nodeValue = ORIG.get(n);
      ORIG.delete(n);
    }
  });
  document.querySelectorAll('*').forEach((el) => {
    for (const a of AT) {
      const o = el.getAttribute('data-o-' + a);
      if (o !== null) {
        el.setAttribute(a, o);
        el.removeAttribute('data-o-' + a);
      }
    }
  });
}
function startObs() {
  const cfg = {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: AT,
  };
  OBS = new MutationObserver((ms) => {
    if (LANG !== 'es') return;
    OBS.disconnect();
    try {
      ms.forEach((m) => {
        if (m.type === 'childList') m.addedNodes.forEach(walk);
        else if (m.type === 'characterData') trText(m.target);
        else if (m.type === 'attributes') trAttr(m.target, m.attributeName);
      });
    } finally {
      OBS.observe(document.body, cfg);
    }
  });
  OBS.observe(document.body, cfg);
}
// Switches the app between English and Spanish.
function setLang(l) {
  S.types = S.types.map((t) => {
    if (l === 'es') {
      const k = DEFTYPES.indexOf(t);
      return k >= 0 ? DEFES[k] : t;
    }
    const k = DEFES.indexOf(t);
    return k >= 0 ? DEFTYPES[k] : t;
  });
  LANG = S.lang = l;
  saveMeta();
  document.documentElement.lang = l;
  if (l === 'en') restoreAll();
  ['x-msg', 'arch-msg', 'upd-msg'].forEach((i) => ($(i).textContent = ''));
  $('upd-go').hidden = true;
  setFoot();
  fillTypes();
  renderTypes();
  fillRep();
  drawPrev();
  drawInv();
  render();
  if (ARCHV && !$('arch-detail').hidden) archDetail(ARCHV);
  renderLogo();
  renderNdSet();
  if (l === 'es') walk(document.body);
}
$('set-lang').value = LANG;
$('set-lang').onchange = () => setLang($('set-lang').value);

// ---------------------------------------------------------------------------
// 11. SETTINGS TAB, TABS AND UPDATES
// Expense types, tab switching, report currency, version label and the Check for updates button.
// ---------------------------------------------------------------------------
// Fills the Type drop-down of the New expense form.
function fillTypes() {
  const sel = $('f-meal'),
    cur = sel.value;
  sel.innerHTML = S.types.map((t) => `<option>${esc(t)}</option>`).join('');
  if (S.types.includes(cur)) sel.value = cur;
  else if (S.types.includes('Lunch')) sel.value = 'Lunch';
  syncHF();
}
// Draws the list of expense types in Settings (default types are locked).
function renderTypes() {
  const L = $('type-list'),
    n = S.types.length;
  L.innerHTML = S.types
    .map(
      (t, k) =>
        `<div class="trow">${isDef(t) ? `<div class="tname">${esc(t)}</div>` : `<input value="${esc(t)}" data-tn="${k}" aria-label="Type name">`}<button data-tu="${k}" aria-label="Move up"${k ? '' : ' disabled'}>▲</button><button data-td="${k}" aria-label="Move down"${k < n - 1 ? '' : ' disabled'}>▼</button>${isDef(t) ? '<span style="flex:0 0 46px"></span>' : `<button data-tx="${k}" aria-label="Remove type">✕</button>`}</div>`,
    )
    .join('');
  L.querySelectorAll('[data-tn]').forEach(
    (e) =>
      (e.onchange = () => {
        const k = +e.dataset.tn,
          v = e.value.trim();
        if (!v || S.types.some((x, j) => j !== k && x.toLowerCase() === v.toLowerCase())) {
          $('type-err').textContent = 'Type names must be unique and not empty.';
          e.value = S.types[k];
          return;
        }
        S.types[k] = v;
        $('type-err').textContent = '';
        saveMeta();
        fillTypes();
      }),
  );
  L.querySelectorAll('[data-tu]').forEach(
    (e) =>
      (e.onclick = () => {
        const k = +e.dataset.tu;
        [S.types[k - 1], S.types[k]] = [S.types[k], S.types[k - 1]];
        saveMeta();
        fillTypes();
        renderTypes();
      }),
  );
  L.querySelectorAll('[data-td]').forEach(
    (e) =>
      (e.onclick = () => {
        const k = +e.dataset.td;
        [S.types[k + 1], S.types[k]] = [S.types[k], S.types[k + 1]];
        saveMeta();
        fillTypes();
        renderTypes();
      }),
  );
  L.querySelectorAll('[data-tx]').forEach(
    (e) =>
      (e.onclick = () => {
        const k = +e.dataset.tx;
        ask(
          `Remove the type "${S.types[k]}"? Expenses already saved with this type keep it.`,
          'Remove type',
          () => {
            S.types.splice(k, 1);
            saveMeta();
            fillTypes();
            renderTypes();
          },
        );
      }),
  );
}
$('type-add').onclick = () => {
  const v = $('type-new').value.trim();
  if (!v) return;
  if (S.types.some((x) => x.toLowerCase() === v.toLowerCase()))
    return ($('type-err').textContent = 'That type already exists.');
  S.types.push(v);
  $('type-new').value = '';
  $('type-err').textContent = '';
  saveMeta();
  fillTypes();
  renderTypes();
};
$('type-new').onkeydown = (e) => {
  if (e.key === 'Enter') $('type-add').click();
};
$('type-reset').onclick = () =>
  ask(
    'Restore the default types and their order? Types you added are kept. Expenses already saved keep their type.',
    'Restore',
    () => {
      S.types = [...defT(), ...S.types.filter((t) => !isDef(t))];
      saveMeta();
      fillTypes();
      renderTypes();
    },
  );
// Switches between the Reports, Archived and Settings tabs.
function tab(n) {
  $('v-main').hidden = n !== 'main';
  $('v-arch').hidden = n !== 'arch';
  $('v-set').hidden = n !== 'set';
  ['main', 'arch', 'set'].forEach((k) => $('t-' + k).classList.toggle('on', k === n));
  if (n === 'set') {
    renderTypes();
    renderCurs();
  }
  if (n === 'arch') {
    closeDetail();
    renderArch();
  }
  scrTop(0);
  if (window.jumpUpd) jumpUpd();
}
$('t-main').onclick = () => tab('main');
$('t-arch').onclick = () => tab('arch');
$('t-set').onclick = () => tab('set');
const base = () => S.base || 'MXN',
  tv = (i) => i.amt + (i.tipAmt || 0);
$('f-tip').onchange = () => {
  $('tip-wrap').hidden = !$('f-tip').checked;
  if (!$('f-tip').checked) $('f-tipamt').value = '';
  else $('f-tipamt').focus();
};
function syncFx() {
  const on = $('f-dc').checked;
  $('dc-wrap').hidden = !on;
  $('f-conv').textContent = on ? 'Enter the amount in ' + base() + ' as charged by the bank.' : '';
}
// Only shows the currency fields: the currency list is not opened by itself (on a phone that opened
// the picker and moved the screen; v1.35.5).
$('f-dc').onchange = () => syncFx();
$('set-base').onchange = () => {
  S.base = $('set-base').value || 'MXN';
  saveMeta();
  fillCurs();
  syncFx();
  render();
};
const fmtB = (iso) =>
  new Date(iso).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
// Writes the Last updated label in the footer.
function setFoot() {
  $('foot').textContent = 'v' + VERSION + ' · ' + tr('Last updated: ') + fmtB(BUILD);
  $('upd-cur').textContent = tr('Installed version: ') + 'v' + VERSION + ' · ' + fmtB(BUILD);
  renderReleases();
  showAutoUpdInfo();
  showBackupInfo();
}
// Draws the release notes list in Settings, in the current language.
function renderReleases() {
  $('rel-list').innerHTML = RELEASES.map(
    (r, k) =>
      `<details><summary><b>v${r.v}</b>${k === 0 ? ' · ' + tr('Installed') : ''}</summary><ul>${(LANG === 'es' ? r.es : r.en).map((n) => `<li>${esc(n)}</li>`).join('')}</ul></details>`,
  ).join('');
}
setFoot();
// Reads the BUILD date and version number published on the server. Returns null when offline.
async function remoteBuild() {
  try {
    // ?chk= : the service worker never answers these from the offline copy, so offline = null
    const r = await fetch('app.js?chk=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return null;
    const x = (await r.text()).match(/const BUILD\s*=\s*'([^']+)'/);
    if (!x) return null;
    let v = '';
    try {
      const rr = await fetch('releases.js?chk=' + Date.now(), { cache: 'no-store' });
      // Search only after "const RELEASES": the comment at the top of releases.js has an example
      // entry (v: '1.8.0') that must not be taken as the version.
      const t = (await rr.text()).split('const RELEASES')[1] || '';
      v = (t.match(/v:\s*['"]([\d.]+)['"]/) || [])[1] || '';
    } catch (e) {}
    return { build: x[1], version: v };
  } catch (e) {
    return null;
  }
}
// ---- Automatic update check -----------------------------------------------
// When the app opens, comes back to the screen, and every 15 minutes while it stays open, it
// checks the server by itself (at most once every 15 minutes). "Later" pauses these automatic
// checks for 24 hours. If there is a new version, a bar in the accent color appears at the top; tapping it updates
// (with the same checks as Update now: unsaved expense and security backup).
var AUTO_UPD_EVERY = 15 * 60 * 1000; // 15 minutes
function lastUpdCheck(set) {
  try {
    if (set) localStorage.setItem('exp-last-upd-check', String(Date.now()));
    return +localStorage.getItem('exp-last-upd-check') || 0;
  } catch (e) {
    return 0;
  }
}
// A new version found earlier is remembered, so the bar stays until the app is updated.
function knownUpdate(r) {
  try {
    if (r !== undefined) localStorage.setItem('exp-upd-found', r ? JSON.stringify(r) : '');
    const k = JSON.parse(localStorage.getItem('exp-upd-found') || 'null');
    return k && k.build !== BUILD ? k : null;
  } catch (e) {
    return null;
  }
}
// Orange dot on Settings (bottom bar / tab) and on App updates while a new version is known and the
// user tapped "Later" (body.upd-wait). It goes away when the app is updated or no update is pending.
function updDot() {
  const on = !!knownUpdate() && updSnoozed();
  document.body.classList.toggle('upd-wait', on);
  if (typeof renderNdSet === 'function' && ndOn()) renderNdSet();
  return on;
}
// timer = true for the 15-minute timer (it does not need to wait for the 15-minute gap again).
async function autoUpdateCheck(timer) {
  showAutoUpdInfo();
  updDot();
  if (updSnoozed()) return; // "Later" was tapped: no automatic check for 24 hours
  const k = knownUpdate();
  if (k) showUpdateBar(k);
  if (!navigator.onLine || (!timer && Date.now() - lastUpdCheck() < AUTO_UPD_EVERY)) return;
  const r = await remoteBuild();
  if (!r) return; // no connection: try again next time (not counted as a check)
  lastUpdCheck(true);
  if (r.build !== BUILD) {
    knownUpdate(r);
    showUpdateBar(r);
  } else {
    knownUpdate(null);
    $('upd-bar').hidden = true;
  }
  updDot();
}
function updSnoozed(set) {
  try {
    if (set) localStorage.setItem('exp-upd-snooze', String(Date.now() + 24 * 3600e3));
    return Date.now() < (+localStorage.getItem('exp-upd-snooze') || 0);
  } catch (e) {
    return false;
  }
}
function showUpdateBar(r, force) {
  const b = $('upd-bar');
  if (updSnoozed() && !force) return (b.hidden = true);
  $('upd-bar-t').textContent = tl(
    `A new version${r.version ? ' (v' + r.version + ')' : ''} is available. Tap here to update.`,
    `Hay una nueva versión${r.version ? ' (v' + r.version + ')' : ''} disponible. Toca aquí para actualizar.`,
  );
  b.hidden = false;
}
$('upd-bar').onclick = (e) => {
  if (e.target.id === 'upd-later') return;
  $('upd-go').onclick();
};
// "Later": the user does not want to update now; the bar comes back in 24 hours
// (Settings → App updates still offers Update now at any time).
$('upd-later').onclick = () => {
  updSnoozed(true);
  $('upd-bar').hidden = true;
  showAutoUpdInfo();
  updDot();
  toast(
    tl(
      'OK. The automatic update check is skipped for 24 hours. You can update any time in Settings → App updates.',
      'De acuerdo. La búsqueda automática de actualizaciones se omite durante 24 horas. Puedes actualizar cuando quieras en Ajustes → Actualizaciones de la app.',
    ),
    7000,
  );
};
// Line in Settings → App updates that explains the automatic check and whether it is paused.
function showAutoUpdInfo() {
  const e = $('upd-auto');
  if (!e) return;
  let until = 0;
  try {
    until = +localStorage.getItem('exp-upd-snooze') || 0;
  } catch (x) {}
  e.textContent =
    until > Date.now()
      ? tl(
          `Automatic check paused until ${fmtWhen(new Date(until).toISOString())} ("Later" skips it for 24 hours). Check for updates still works.`,
          `Búsqueda automática en pausa hasta ${fmtWhen(new Date(until).toISOString())} ("Más tarde" la omite durante 24 horas). Buscar actualizaciones sigue funcionando.`,
        )
      : tl(
          'The app checks for updates by itself every 15 minutes while it is open. Tapping "Later" on the update bar skips the automatic check for 24 hours.',
          'La app busca actualizaciones por sí sola cada 15 minutos mientras está abierta. Tocar "Más tarde" en la barra de actualización omite la búsqueda automática durante 24 horas.',
        );
}
// Every 15 minutes while the app is open and on screen.
setInterval(() => {
  if (document.visibilityState === 'visible') autoUpdateCheck(true);
}, AUTO_UPD_EVERY);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') autoUpdateCheck();
});
$('upd-btn').onclick = async () => {
  const m = $('upd-msg'),
    b = $('upd-btn');
  b.disabled = true;
  $('upd-go').hidden = true;
  m.textContent = 'Checking...';
  try {
    const r = await remoteBuild();
    if (!r) throw new Error('offline');
    lastUpdCheck(true);
    try {
      localStorage.removeItem('exp-upd-snooze'); // a manual check resumes the automatic checks
    } catch (x) {}
    showAutoUpdInfo();
    if (r.build !== BUILD) {
      const vv = r.version ? ' v' + r.version : '';
      m.textContent = L(
        `A new version${vv} is available (updated ${fmtB(r.build)}). Your reports and files are kept.`,
        `Hay una nueva versión${vv} disponible (actualizada ${fmtB(r.build)}). Tus reportes y archivos se conservan.`,
      );
      $('upd-go').hidden = false;
      knownUpdate(r);
      showUpdateBar(r, true);
    } else {
      knownUpdate(null);
      $('upd-bar').hidden = true;
      m.textContent = 'You have the latest version.';
    }
    updDot();
  } catch (e) {
    m.textContent = 'Could not check for updates. Connect to the internet and try again.';
  }
  b.disabled = false;
};
// True when the New expense form has data that was not added yet (tickets, invoices, text, amount).
function formHasData() {
  return (
    editDirty() ||
    !!(
      tks.length ||
      invs.length ||
      $('f-desc').value.trim() ||
      $('f-amt').value ||
      $('f-tipamt').value ||
      $('f-famt').value
    )
  );
}
// Update now: 1) the New expense form must be empty, 2) offer a security backup, 3) update.
$('upd-go').onclick = () => {
  if (formHasData())
    return ask(
      L(
        'The New expense form has a ticket or data that has not been added yet.\nAdd the expense (or clear the form) before updating, so nothing is lost.',
        'El formulario Nuevo gasto tiene un ticket o datos que aún no se han agregado.\nAgrega el gasto (o limpia el formulario) antes de actualizar, para no perder nada.',
      ),
      L('Go to the form', 'Ir al formulario'),
      () => {
        tab('main');
        $('f-desc').scrollIntoView({ behavior: 'smooth', block: 'center' });
      },
    );
  if (!navigator.onLine)
    return toast(
      tl(
        'You are offline. Connect to the internet to update; the app keeps working meanwhile.',
        'Estás sin conexión. Conéctate a internet para actualizar; mientras tanto la app sigue funcionando.',
      ),
      7000,
    );
  const thenUpdate = () =>
    createBackup(() =>
      ask(
        L('Backup created. Update now?', 'Respaldo creado. ¿Actualizar ahora?'),
        L('Update now', 'Actualizar ahora'),
        doUpdate,
      ),
    );
  // Backup out of date (reports changed and the last backup is 7+ days old, or there is none):
  // a backup is required before updating.
  if (backupDue())
    return ask(
      S.lastBackup
        ? tl(
            `A security backup is required before updating.\nYour reports changed and your last backup is from ${fmtWhen(S.lastBackup)}. Create a new backup and save it outside the device; then the app updates.`,
            `Se requiere un respaldo de seguridad antes de actualizar.\nTus reportes cambiaron y tu último respaldo es del ${fmtWhen(S.lastBackup)}. Crea un respaldo nuevo y guárdalo fuera del dispositivo; después la app se actualiza.`,
          )
        : tl(
            'A security backup is required before updating.\nYou have never made a backup of your reports. Create one and save it outside the device; then the app updates.',
            'Se requiere un respaldo de seguridad antes de actualizar.\nNunca has hecho un respaldo de tus reportes. Crea uno y guárdalo fuera del dispositivo; después la app se actualiza.',
          ),
      L('Create backup', 'Crear respaldo'),
      thenUpdate,
    );
  ask(
    L(
      'Create a security backup before updating?\nYour reports are kept during the update. The backup protects them in case something goes wrong. Save the file in Files, iCloud Drive or OneDrive.',
      '¿Crear un respaldo de seguridad antes de actualizar?\nTus reportes se conservan durante la actualización. El respaldo los protege por si algo sale mal. Guarda el archivo en Archivos, iCloud Drive o OneDrive.',
    ),
    L('Create backup', 'Crear respaldo'),
    thenUpdate,
    { label: L('Update without backup', 'Actualizar sin respaldo'), fn: doUpdate },
  );
};
async function doUpdate() {
  $('upd-go').disabled = true;
  $('upd-msg').textContent = 'Updating...';
  // First make sure the new version can really be downloaded. If not, nothing is touched and the
  // app keeps working offline.
  const r = await remoteBuild();
  if (!r || r.build === BUILD) {
    $('upd-go').disabled = false;
    $('upd-msg').textContent = '';
    return ask(
      tl(
        'The new version could not be downloaded. Check your internet connection and try again.\nNothing was changed: the app keeps working.',
        'No se pudo descargar la nueva versión. Revisa tu conexión a internet e inténtalo de nuevo.\nNo se cambió nada: la app sigue funcionando.',
      ),
      'OK',
      () => {},
    );
  }
  try {
    if ('serviceWorker' in navigator) {
      const rs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(rs.map((r) => r.unregister()));
    }
    if (window.caches) {
      const ks = await caches.keys();
      await Promise.all(ks.map((k) => caches.delete(k)));
    }
  } catch (e) {}
  // Also refresh the browser's own HTTP cache (GitHub Pages lets browsers keep files for ~10 min),
  // otherwise the page could reload with the old app.js / styles.css.
  const files = [
    'index.html',
    'app.js',
    'styles.css',
    'releases.js',
    'translations.js',
    'config.js',
    'manifest.webmanifest',
    'sw.js',
  ];
  await Promise.all(files.map((f) => fetch(f, { cache: 'reload' }).catch(() => null)));
  location.replace(location.pathname + '?u=' + Date.now());
}
fillTypes();
fillCurs();
renderCurs();
fillRep();
resetForm();
render();
// ---------------------------------------------------------------------------
// 12. CURRENCY LISTS
// Report currency list (Settings) and the Different currency drop-downs.
// ---------------------------------------------------------------------------
function curOpts(sel) {
  const l = allCurs().filter((c) => c !== base());
  if (sel && sel !== base() && !l.includes(sel)) l.push(sel);
  return l.map((c) => `<option${c === sel ? ' selected' : ''}>${esc(c)}</option>`).join('');
}
function fillCurs() {
  const f = $('f-cur'),
    cur = f.value;
  f.innerHTML = curOpts('');
  if (cur && [...f.options].some((o) => o.value === cur)) f.value = cur;
  $('set-base').innerHTML = allCurs()
    .map((c) => `<option${c === base() ? ' selected' : ''}>${esc(c)}</option>`)
    .join('');
}
// Draws the list of currencies in Settings (default currencies are locked).
function renderCurs() {
  const L = $('curr-list');
  L.innerHTML = allCurs()
    .map((c) =>
      DEFCURS.includes(c)
        ? `<div class="trow"><div class="tname">${esc(c)}</div></div>`
        : `<div class="trow"><div class="tname" style="color:var(--ink)">${esc(c)}</div><button data-cx="${esc(c)}" aria-label="Remove currency">✕</button></div>`,
    )
    .join('');
  L.querySelectorAll('[data-cx]').forEach(
    (e) =>
      (e.onclick = () => {
        const c = e.dataset.cx;
        if (c === base()) {
          $('curr-err').textContent = 'The report currency cannot be removed.';
          return;
        }
        ask(
          `Remove the currency "${c}"? Expenses already saved with this currency keep it.`,
          'Remove currency',
          () => {
            S.currs = S.currs.filter((x) => x !== c);
            saveMeta();
            fillCurs();
            renderCurs();
          },
        );
      }),
  );
}
$('curr-add').onclick = () => {
  const v = $('curr-new').value.trim().toUpperCase();
  if (!/^[A-Z]{3,4}$/.test(v))
    return ($('curr-err').textContent = 'Enter a 3-letter currency code.');
  if (allCurs().includes(v)) return ($('curr-err').textContent = 'That currency already exists.');
  S.currs.push(v);
  $('curr-new').value = '';
  $('curr-err').textContent = '';
  saveMeta();
  fillCurs();
  renderCurs();
};
$('curr-new').onkeydown = (e) => {
  if (e.key === 'Enter') $('curr-add').click();
};
// ---------------------------------------------------------------------------
// 13. HOTEL AND FLIGHT DATES
// Start/end dates are added to the end of the description in DD/MM/YYYY.
// ---------------------------------------------------------------------------
// True when the expense type is Hotel or Flight (Vuelo in Spanish).
function isHF(t) {
  return /^(hotel|flight|vuelo)$/i.test((t || '').trim());
}
function fmtD(x) {
  return /^\d{4}-\d{2}-\d{2}$/.test(x || '') ? x.split('-').reverse().join('/') : x || '';
}
// Description plus the start and end dates for Hotel and Flight expenses.
function descFull(i) {
  return (
    (i.description || i.merchant || '') +
    (i.sd && i.ed ? ` (${fmtD(i.sd)} ${LANG === 'es' ? 'al' : 'to'} ${fmtD(i.ed)})` : '')
  );
}
function syncHF() {
  const on = isHF($('f-meal').value);
  $('hf-wrap').hidden = !on;
  if (!on) {
    $('f-sd').value = '';
    $('f-ed').value = '';
  }
}
$('f-meal').onchange = syncHF;
// ---------------------------------------------------------------------------
// 14. PDF HEADER AND LOGO
// Header values come from config.js (owner-only). Logo: Settings → PDF logo (S.logo); without it the PDF has no logo.
// They are used by the PDF export in section 9.
// ---------------------------------------------------------------------------
const HDDEF = {
    title: 'U4 VL 007 Expenses Report',
    area: 'U4',
    dept: 'Administration',
    date: '01.20.2024',
    ver: 'V1.1',
    code: 'PG',
    color: '#2B4BA0',
  },
  hdrOf = () => Object.assign({}, HDDEF, (window.APP_CONFIG && window.APP_CONFIG.pdfHeader) || {});
delete S.hdrDoc;
delete S.logoNoteSeen; // from v1.28.1 (notice removed)
// The repository has no logo file (removed for information security): the logo is chosen in Settings.
renderLogo();
// Own PDF logo (Settings → PDF logo), saved on this device and in backups.
// The picture is always redrawn as a PNG of at most 600 × 300 px: small to store, and a clean image for jsPDF.
function renderLogo() {
  const box = $('logo-box');
  if (!box) return;
  const own = S.logo && S.logo.d,
    LG = own ? S.logo : null;
  box.innerHTML = LG
    ? `<img src="${imgSrc(LG.d)}" alt=""><span class="sub">${esc(L('Your logo', 'Tu logo'))}</span>`
    : `<span class="sub">${esc(L('No logo yet: the PDF has no logo. Tap "Choose logo".', 'Sin logo todavía: el PDF no lleva logo. Toca "Elegir logo".'))}</span>`;
  $('logo-reset').hidden = !own;
}
function logoFromFile(file) {
  return new Promise((res, rej) => {
    const u = URL.createObjectURL(file),
      im = new Image();
    im.onload = () => {
      const k = Math.min(1, 600 / im.width, 300 / im.height),
        w = Math.max(1, Math.round(im.width * k)),
        h = Math.max(1, Math.round(im.height * k)),
        c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      c.getContext('2d').drawImage(im, 0, 0, w, h);
      URL.revokeObjectURL(u);
      res({ d: c.toDataURL('image/png'), w, h, t: 'PNG' });
    };
    im.onerror = () => {
      URL.revokeObjectURL(u);
      rej(new Error('image'));
    };
    im.src = u;
  });
}
$('logo-file').onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    S.logo = await logoFromFile(f);
    save();
    renderLogo();
    toast(
      L(
        'Logo saved. It will be used in the next PDF.',
        'Logo guardado. Se usará en el siguiente PDF.',
      ),
    );
  } catch (err) {
    toast(
      L('This file could not be read as an image.', 'Este archivo no se pudo leer como imagen.'),
    );
  }
};
$('logo-reset').onclick = () =>
  ask(
    L(
      'Remove your logo? The PDF will have no logo until you choose one again.',
      '¿Quitar tu logo? El PDF no llevará logo hasta que elijas uno otra vez.',
    ),
    L('Remove logo', 'Quitar logo'),
    () => {
      delete S.logo;
      save();
      renderLogo();
    },
  );
// ---------------------------------------------------------------------------
// 15. COLORS
// Accent color and light/dark appearance (saved on each device).
// ---------------------------------------------------------------------------
const SWS = ['#0f6b57', '#1d6fd1', '#6d3fc0', '#d9622b', '#c2334d', '#0f7c8a', '#444444'];
const lumOf = (h) => {
  const c = [1, 3, 5]
    .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
// Applies the saved accent color and light/dark appearance.
function applyColors() {
  const r = document.documentElement,
    a = S.accent,
    th = S.theme || 'auto';
  if (a) {
    r.style.setProperty('--acc', a);
    r.style.setProperty('--accink', lumOf(a) > 0.4 ? '#10201c' : '#ffffff');
  } else {
    r.style.removeProperty('--acc');
    r.style.removeProperty('--accink');
  }
  if (th === 'auto') r.removeAttribute('data-theme');
  else r.setAttribute('data-theme', th);
  $('set-acc').value = a || '#0f6b57';
  $('set-theme').value = th;
  document.querySelector('meta[name=theme-color]').setAttribute('content', a || '#0f6b57');
}
$('swatches').innerHTML = SWS.map(
  (c) =>
    `<button data-sw="${c}" aria-label="${c}" style="background:${c};width:40px;height:40px;min-height:0;padding:0;border-radius:99px"></button>`,
).join('');
$('swatches')
  .querySelectorAll('[data-sw]')
  .forEach(
    (b) =>
      (b.onclick = () => {
        S.accent = b.dataset.sw;
        saveMeta();
        applyColors();
      }),
  );
$('set-acc').oninput = () => {
  S.accent = $('set-acc').value;
  saveMeta();
  applyColors();
};
$('set-theme').onchange = () => {
  S.theme = $('set-theme').value;
  saveMeta();
  applyColors();
};
$('col-reset').onclick = () => {
  delete S.accent;
  S.theme = 'auto';
  saveMeta();
  applyColors();
};
applyColors();
document.documentElement.lang = LANG;
if (LANG === 'es') walk(document.body);
startObs();
// Where the page scrolls. In the new design the page scrolls inside <body> (html.ndr): the elastic
// bounce then moves only the content, never the bottom bar or the buttons. In the original design
// the window scrolls as usual.
const SCR = () =>
  document.documentElement.classList.contains('ndr') ? document.body : document.scrollingElement;
const scrTop = (y, smooth) => SCR().scrollTo({ top: y, behavior: smooth ? 'smooth' : 'auto' });

// ---------------------------------------------------------------------------
// 15b. JUMP BUTTON (bottom right): near the top it goes to the end, further down it goes back to the top.
// Shown only when the page is long enough to need it, and hidden while the keyboard is open
// (body.kb, set in 15b2). Just having a field focused does not hide it: on iPhone a field or a
// select can stay focused after the form closes, and the button then never came back (v1.35.2).
// ---------------------------------------------------------------------------
(() => {
  const b = $('jump');
  let queued = false;
  function upd() {
    queued = false;
    const sc = SCR(),
      max = sc.scrollHeight - sc.clientHeight;
    b.hidden = document.body.classList.contains('kb') || max < innerHeight * 0.6;
    if (b.hidden) return;
    const down = sc.scrollTop < max / 2;
    b.classList.toggle('up', !down);
    const t = down ? L('Go to the end', 'Ir al final') : L('Go to the top', 'Ir al inicio');
    b.setAttribute('aria-label', t);
    b.title = t;
  }
  const later = () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(upd);
    }
  };
  b.onclick = () => {
    const up = b.classList.contains('up');
    scrTop(up ? 0 : SCR().scrollHeight, true);
  };
  document.addEventListener('scroll', later, { passive: true, capture: true });
  addEventListener('resize', later);
  document.addEventListener('focusin', () => setTimeout(later, 350));
  document.addEventListener('focusout', () => setTimeout(later, 350));
  if (window.visualViewport) visualViewport.addEventListener('resize', () => setTimeout(later, 50));
  // main, not body: in the new design body has a fixed height (it is the scroller), so only main
  // changes size when the content changes
  if (window.ResizeObserver) new ResizeObserver(later).observe(document.querySelector('main'));
  window.jumpUpd = later;
  later();
})();

// iPhone only shows the pressed look (:active) of buttons if the page listens to touches.
document.addEventListener('touchstart', () => {}, { passive: true });

// ---------------------------------------------------------------------------
// 15b2. KEYBOARD AND THE BOTTOM BAR (iPhone)
// While the keyboard is open, the bottom bar, the + button and the jump button are hidden
// (body.kb), so they do not float over the form. When the keyboard closes, iOS sometimes leaves
// fixed elements lifted in the middle of the screen until the page scrolls: the page is nudged
// so iOS lays them out again, and only then --vvfix moves them back to the bottom of what is
// visible. --vvfix is never set by ordinary scrolling (the bounce at the top or bottom of the page
// must not move the bar) and is cleared as soon as the page scrolls.
// ---------------------------------------------------------------------------
(() => {
  const vv = window.visualViewport,
    root = document.documentElement,
    field = (e) =>
      e &&
      e.matches &&
      e.matches('input:not([type=checkbox]):not([type=radio]):not([type=file]),select,textarea');
  let t = 0,
    kbWas = false,
    fullH = 0; // screen height without keyboard (Android makes the whole window shorter)
  const setFix = (px) => root.style.setProperty('--vvfix', px + 'px');
  const kbState = () => {
    const a = document.activeElement,
      // a field only counts if it can be seen (iPhone can leave a closed form's field focused)
      typing = field(a) && !!(a.offsetParent || a.getClientRects().length),
      h = vv ? vv.height : innerHeight;
    if (!typing)
      fullH = h; // the last height seen with no field in use
    else if (!fullH) fullH = innerHeight;
    const kb = typing && (fullH - h > 120 || (!!vv && innerHeight - vv.height > 120));
    document.body.classList.toggle(
      'kb',
      kb || (typing && !vv && /iP(hone|ad|od)/.test(navigator.userAgent)),
    );
    if (kb) kbWas = true;
    return kb;
  };
  // after the keyboard closed: put the bar back at the bottom if iOS left it lifted
  const afterKb = () => {
    clearTimeout(t);
    t = setTimeout(() => {
      if (kbState() || field(document.activeElement)) return;
      const sc = SCR(),
        y = sc.scrollTop;
      sc.scrollTop = y + 1;
      sc.scrollTop = y;
      requestAnimationFrame(() => {
        if (!vv || !kbWas) return;
        kbWas = false;
        const gap = Math.round(vv.offsetTop + vv.height - root.clientHeight);
        // only a clear, keyboard-sized lift is corrected; small offsets (page bounce) are ignored
        setFix(gap > 80 && gap < 500 ? gap : 0);
      });
    }, 250);
  };
  if (vv)
    vv.addEventListener('resize', () => {
      kbState();
      afterKb();
    });
  document.addEventListener('scroll', () => setFix(0), { passive: true, capture: true });
  document.addEventListener('focusin', kbState);
  document.addEventListener('focusout', () => {
    kbState();
    afterKb();
  });
  addEventListener('orientationchange', () => {
    fullH = 0;
    setFix(0);
  });
  kbState();
})();

// ---------------------------------------------------------------------------
// 15c. NEW DESIGN (optional, Settings → Design). The same screens and buttons as the original design,
// rearranged: a bottom tab bar (Report / Expenses / Archived / Settings), a summary card, the expense
// list grouped by day with filters, the New expense form as a sheet opened with the + button, and the
// report actions behind the ⋯ button. Elements are MOVED (never copied), so every handler keeps working;
// switching back to Original puts each one back where it was.
// ---------------------------------------------------------------------------
var ND = { tab: 'rep', filter: 'all' };
const ndOn = () => S.ui === 'new';
// [element, where it goes in the new design]
function ndMoves() {
  return [
    [$('alert'), $('nd-rep')],
    [$('cats'), $('nd-rep')],
    [$('c-xp'), $('nd-rep')],
    [document.querySelector('.c-rep'), $('nd-rep')],
    [document.querySelector('.c-emp'), $('nd-set-slot')],
  ];
}
var ND_MARK = new Map();
function ndPlace(on) {
  ndMoves().forEach(([el, to]) => {
    if (!el || !to) return;
    if (!ND_MARK.has(el)) {
      const m = document.createComment('nd');
      el.parentNode.insertBefore(m, el);
      ND_MARK.set(el, m);
    }
    const m = ND_MARK.get(el);
    if (on) to.appendChild(el);
    else m.parentNode.insertBefore(el, m.nextSibling);
  });
}
function ndApply() {
  const on = ndOn();
  document.body.classList.toggle('nd', on);
  document.documentElement.classList.toggle('ndr', on);
  ndPlace(on);
  if (!on) ndSheet(false);
  $('ui-orig').checked = !on;
  $('ui-new').checked = on;
  ndNav();
  renderNd();
  ndSetOpen(on && ND.set ? ND.set : '');
}
// Which part of the app is shown: the bottom bar's buttons and the Report / Expenses split.
function ndNav() {
  document.body.dataset.nt = ND.tab;
  const view = !$('v-arch').hidden ? 'arch' : !$('v-set').hidden ? 'set' : ND.tab;
  document.body.classList.toggle('nd-offmain', view === 'arch' || view === 'set');
  document.querySelectorAll('#nd-nav [data-nd]').forEach((b) => {
    const on = b.dataset.nd === view;
    b.classList.toggle('on', on);
    if (on) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  ndTitle();
}
// Big title at the very top of the Report, Expenses and Archived screens, like Settings (Settings
// draws its own in its list). In Expenses the old title next to the total is hidden.
function ndTitle() {
  const t = $('nd-ptitle');
  if (!t) return;
  const view = !$('v-arch').hidden ? 'arch' : !$('v-set').hidden ? 'set' : ND.tab,
    txt = {
      rep: L('Report', 'Reporte'),
      gastos: L('Expenses', 'Gastos'),
      arch: L('Archived', 'Archivados'),
    }[view];
  t.hidden = !txt;
  t.textContent = txt || '';
}
function ndGo(t) {
  if (t === 'rep' || t === 'gastos') {
    ND.tab = t;
    tab('main');
  } else tab(t);
  ndNav();
  if (window.jumpUpd) jumpUpd();
}
document
  .querySelectorAll('#nd-nav [data-nd]')
  .forEach((b) => (b.onclick = () => ndGo(b.dataset.nd)));
// New expense as a sheet
function ndSheet(open) {
  // closing: no field of the form stays focused (iPhone keeps the focus otherwise)
  if (!open && document.activeElement && $('c-new').contains(document.activeElement))
    document.activeElement.blur();
  document.body.classList.toggle('nd-sheet', !!open);
  $('nd-back').hidden = !open;
  if (open) {
    $('c-new').scrollTop = 0;
    setTimeout(() => $('f-desc') && $('f-desc').blur(), 0);
  }
}
$('nd-fab').onclick = () => ndSheet(true);
$('nd-close').onclick = $('nd-back').onclick = () => ndSheet(false);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.body.classList.contains('nd-sheet')) ndSheet(false);
});
// ⋯ shows or hides the My reports card (new report, archive, delete, save/open file, next number)
$('nd-more').onclick = () => {
  const open = !document.body.classList.contains('nd-more');
  document.body.classList.toggle('nd-more', open);
  $('nd-more').setAttribute('aria-expanded', open ? 'true' : 'false');
  if (open) ndArrow();
};
// Puts the panel's arrow exactly under the centre of the ⋯ button (--arrow-x, measured from the
// panel's left edge), on open and whenever the screen size changes.
function ndArrow() {
  const p = document.querySelector('.c-reps');
  if (!p || !document.body.classList.contains('nd-more')) return;
  const b = $('nd-more').getBoundingClientRect(),
    r = p.getBoundingClientRect();
  if (!r.width || !b.width) return;
  const x = b.left + b.width / 2 - r.left - p.clientLeft;
  p.style.setProperty(
    '--arrow-x',
    Math.round(Math.min(Math.max(x, 20), r.width - 20) * 10) / 10 + 'px',
  );
}
addEventListener('resize', ndArrow);
addEventListener('orientationchange', () => setTimeout(ndArrow, 300));
// tapping the report label in the Expenses tab goes to the Report tab
$('nd-gh-rep').onclick = () => {
  ndGo('rep');
  scrTop(0);
};
$('nd-sel').onchange = (e) => {
  $('sel').value = e.target.value;
  $('sel').dispatchEvent(new Event('change'));
};
document.querySelectorAll('[data-ndf]').forEach(
  (b) =>
    (b.onclick = () => {
      ND.filter = b.dataset.ndf;
      renderNd();
    }),
);
// Draws the parts that only the new design has.
function renderNd() {
  if (!ndOn() || !$('nd-hero')) return;
  const r = R(),
    it = IT(),
    n = it.length,
    tot = it.reduce((s, i) => s + tv(i), 0),
    tips = it.reduce((s, i) => s + (i.tipAmt || 0), 0),
    withTk = it.filter((i) => i.tickets.length).length,
    withInv = it.filter((i) => i.invs.length).length,
    fx = fxTotals(it),
    fxs = Object.keys(fx)
      .sort()
      .map((k) => `${fx[k].toFixed(2)} ${esc(k)}`)
      .join(' · ');
  // report chip: same options as the original list
  $('nd-sel').innerHTML = S.reports
    .filter((x) => !x.arch)
    .sort((a, b) => a.no - b.no)
    .map((x) => `<option value="${esc(x.id)}">${esc(rno(x))} · ${esc(x.period || '')}</option>`)
    .join('');
  $('nd-sel').value = $('sel').value;
  // the Expenses tab says which report these expenses belong to (the report is changed in the Report tab)
  $('nd-gh-rep').innerHTML =
    `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><path d="M14 2v6h6"/></svg><span>${esc(rname(r))}${r.period ? ' · ' + esc(r.period) : ''}</span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>`;
  $('nd-hero').innerHTML = `<div class="nd-hero">
<div class="nd-hero-top"><div class="nd-hero-t"><span class="nd-hero-r">${esc(r.reason || L('No reason yet', 'Sin motivo todavía'))}</span><span class="nd-hero-tot">${tot.toFixed(2)}</span><span class="nd-hero-s">${esc(base())} · ${n} ${esc(n === 1 ? L('expense', 'gasto') : L('expenses', 'gastos'))} · ${esc(L('tips', 'propinas'))} ${tips.toFixed(2)}</span></div><span class="nd-pill">${esc(L('Version ', 'Versión ') + revOf(r))}</span></div>
<div class="nd-stats"><div><b>${withTk}/${n}</b><span>${esc(L('With ticket', 'Con ticket'))}</span></div><div><b>${withInv}/${n}</b><span>${esc(L('With invoice', 'Con factura'))}</span></div></div>${fxs ? `<div class="nd-hero-s">${esc(L('Other currencies (not in total): ', 'Otras monedas (fuera del total): '))}${fxs}</div>` : ''}</div>`;
  // Expenses tab: header, filters, day headers with subtotals
  $('nd-gh-sum').textContent = `${n} · ${tot.toFixed(2)} ${base()}`;
  const rows = [...document.querySelectorAll('#list > .row')];
  document.querySelectorAll('#list > .nd-day').forEach((d) => d.remove());
  let noinv = 0,
    warn = 0,
    last = null;
  const dayTot = {};
  rows.forEach((rw) => (dayTot[rw.dataset.date] = (dayTot[rw.dataset.date] || 0) + +rw.dataset.tv));
  rows.forEach((rw) => {
    const isNo = rw.dataset.noinv === '1',
      isWarn = !!rw.querySelector('[data-dup],[data-meal],[data-invd],.tag.bad');
    if (isNo) noinv++;
    if (isWarn) warn++;
    const show =
      ND.filter === 'all' || (ND.filter === 'noinv' && isNo) || (ND.filter === 'warn' && isWarn);
    rw.classList.toggle('nd-hide', !show);
    if (show && rw.dataset.date !== last) {
      last = rw.dataset.date;
      const d = document.createElement('div');
      d.className = 'nd-day';
      const dt = new Date(last + 'T12:00:00');
      const loc = LANG === 'es' ? 'es-MX' : 'en-GB',
        cap = (t) => t.charAt(0).toUpperCase() + t.slice(1).replace('.', ''),
        lbl = isNaN(dt)
          ? last
          : `${cap(dt.toLocaleDateString(loc, { weekday: 'short' }))} ${dt.toLocaleDateString(loc, { day: '2-digit' })} ${dt.toLocaleDateString(loc, { month: 'short' }).replace('.', '')}`;
      d.innerHTML = `<span>${esc(lbl)}</span><span>${dayTot[last].toFixed(2)}</span>`;
      rw.parentNode.insertBefore(d, rw);
    }
  });
  $('nd-f-noinv').textContent = L('Without invoice', 'Sin factura') + ' · ' + noinv;
  $('nd-f-warn').textContent = L('Warnings', 'Avisos') + ' · ' + warn;
  document
    .querySelectorAll('[data-ndf]')
    .forEach((b) => b.classList.toggle('on', b.dataset.ndf === ND.filter));
  document.querySelector('[data-ndf="all"]').textContent = L('All', 'Todos');
}
// Settings in the new design: a grouped list; a row opens just that settings card, "← Settings" goes back.
ND.set = '';
function ndSetOpen(sc) {
  ND.set = sc || '';
  document.body.dataset.ns = ND.set;
  if (!ND.set) renderNdSet();
  else {
    const c = document.querySelector(`#v-set [data-sc="${ND.set}"]`);
    if (c && c.querySelector('details')) c.querySelector('details').open = true;
  }
  scrTop(0);
  if (window.jumpUpd) jumpUpd();
}
$('nd-setback').onclick = () => ndSetOpen('');
function renderNdSet() {
  if (!ndOn() || !$('nd-setlist')) return;
  const p = S.p || {},
    chev =
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    row = (sc, label, val, cls) =>
      `<button type="button" class="nd-srow" data-go="${sc}"><span>${esc(label)}</span><span class="nd-sval${cls ? ' ' + cls : ''}">${val}${chev}</span></button>`,
    group = (title, rows) =>
      `<div class="nd-sgroup"><div class="nd-sgh">${esc(title)}</div><div class="nd-sbox">${rows.join('')}</div></div>`,
    due = typeof backupDue === 'function' && backupDue(),
    ini = (p.name || '?')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('');
  $('nd-setlist').innerHTML =
    `<h2 class="nd-stitle">${esc(L('Settings', 'Ajustes'))}</h2>` +
    `<button type="button" class="nd-sprof" data-go="emp"><span class="nd-av">${esc(ini || '?')}</span><span class="nd-sprof-t"><b>${esc(p.name || L('Employee details', 'Datos del empleado'))}</b><span>${esc(
      [p.id, p.approver ? L('Approver: ', 'Aprobador: ') + p.approver : '']
        .filter(Boolean)
        .join(' · ') || L('Not filled in yet', 'Sin llenar todavía'),
    )}</span></span>${chev}</button>` +
    group(L('Report and PDF', 'Reporte y PDF'), [
      row(
        'logo',
        L('PDF logo', 'Logo del PDF'),
        esc(S.logo && S.logo.d ? L('Chosen', 'Elegido') : L('None', 'Ninguno')),
        S.logo && S.logo.d ? '' : 'warn',
      ),
      row('base', L('Report currency', 'Moneda del reporte'), esc(base())),
      row(
        'currs',
        L('Currencies', 'Monedas'),
        esc([...DEFCURS, ...(S.currs || [])].filter((c, i, a) => a.indexOf(c) === i).join(', ')),
      ),
      row('types', L('Expense types', 'Tipos de gasto'), String((S.types || []).length)),
    ]) +
    group(L('Data and security', 'Datos y seguridad'), [
      row(
        'backup',
        L('Security backup', 'Respaldo de seguridad'),
        esc(S.lastBackup ? fmtWhen(S.lastBackup) : L('Never', 'Nunca')),
        due || !S.lastBackup ? 'warn' : 'ok',
      ),
      row(
        'upd',
        L('App updates', 'Actualizaciones de la app'),
        (document.body.classList.contains('upd-wait')
          ? `<i class="dot-o" title="${esc(L('New version available', 'Nueva versión disponible'))}"></i>`
          : '') +
          'v' +
          esc(VERSION),
      ),
      row('rel', L('Version and release notes', 'Versión y notas de la versión'), ''),
    ]) +
    group(L('Appearance', 'Apariencia'), [
      row('design', L('Design', 'Diseño'), esc(L('New design', 'Nuevo diseño'))),
      row('lang', L('Language', 'Idioma'), esc(LANG === 'es' ? 'Español' : 'English')),
      row('colors', L('Colors', 'Colores'), '<span class="nd-dot"></span>'),
    ]);
  $('nd-setlist')
    .querySelectorAll('[data-go]')
    .forEach((b) => (b.onclick = () => ndSetOpen(b.dataset.go)));
}

// ---------------------------------------------------------------------------
// 15d. UNFINISHED EXPENSES (drafts). Several can exist. While the New expense form is filled in it is
// saved on the device as a draft (IndexedDB key 'drafts', with its ticket and invoice files), so nothing
// is lost if the app is closed. "Save draft" (sheet) / "Save as draft" (original form) leaves it in the
// expense list and empties the form for the next one. Each draft belongs to the report where it was
// started and is shown at the top of that report's list. Switching report keeps the form as a draft.
// ---------------------------------------------------------------------------
var DRAFT_ON = false,
  DRAFT_T = null,
  DRAFTS = [], // [{ id, at, rep, f, tks, invs }] — every unfinished expense, saved in IndexedDB 'drafts'
  CUR_DID = null, // id of the draft that is in the form right now (null = empty form)
  DRAFT_MUTE = false; // true while the app itself fills or clears the form
const DRAFT_F = [
    'f-date',
    'f-desc',
    'f-amt',
    'f-meal',
    'f-sd',
    'f-ed',
    'f-tipamt',
    'f-cur',
    'f-famt',
  ],
  DRAFT_C = ['f-tip', 'f-dc'];
// The form has something (not counting the Edit box of an expense in the list).
const draftHas = () =>
  !!(
    tks.length ||
    invs.length ||
    $('f-desc').value.trim() ||
    $('f-amt').value ||
    $('f-tipamt').value ||
    $('f-famt').value
  );
const draftsOf = (rep) => DRAFTS.filter((d) => d.rep === rep && d.id !== CUR_DID);
const draftStore = () => putI('drafts', DRAFTS);
// Runs fn with autosave off (the app fills or clears the form itself).
function draftMute(fn) {
  DRAFT_MUTE = true;
  try {
    fn();
  } finally {
    DRAFT_MUTE = false;
  }
}
function draftSoon() {
  if (!DRAFT_ON || DRAFT_MUTE) return;
  // the draft belongs to the report that is open when the form gets its first data
  if (!CUR_DID && draftHas()) {
    CUR_DID = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    DRAFTS.push({
      id: CUR_DID,
      at: new Date().toISOString(),
      rep: S.cur,
      f: {},
      tks: [],
      invs: [],
    });
  }
  clearTimeout(DRAFT_T);
  DRAFT_T = setTimeout(draftSave, 400);
  draftUI();
}
// Copies the form into its draft (or removes the draft when the form was emptied).
function draftSave() {
  if (!DRAFT_ON || DRAFT_MUTE) return;
  clearTimeout(DRAFT_T);
  if (CUR_DID) {
    const d = DRAFTS.find((x) => x.id === CUR_DID);
    if (!draftHas()) {
      DRAFTS = DRAFTS.filter((x) => x.id !== CUR_DID);
      CUR_DID = null;
    } else if (d) {
      const f = {};
      DRAFT_F.forEach((k) => (f[k] = $(k).value));
      DRAFT_C.forEach((k) => (f[k] = $(k).checked));
      Object.assign(d, { at: new Date().toISOString(), f, tks: [...tks], invs: [...invs] });
    }
    draftStore();
  }
  draftUI();
}
// Short text: "Lunch · 547.97 MXN"
function draftText(d) {
  const f = d.f || {},
    a = f['f-amt'];
  return (
    [(f['f-desc'] || '').trim(), a ? (+a).toFixed(2) + ' ' + base() : '']
      .filter(Boolean)
      .join(' · ') ||
    L(
      `${(d.tks || []).length + (d.invs || []).length} file(s), no data yet`,
      `${(d.tks || []).length + (d.invs || []).length} archivo(s), sin datos todavía`,
    )
  );
}
// Puts a saved draft into the form.
function draftRestore(d) {
  draftMute(() => {
    DRAFT_F.forEach((k) => {
      if (d.f && typeof d.f[k] === 'string' && $(k)) $(k).value = d.f[k];
    });
    DRAFT_C.forEach((k) => {
      if (d.f && typeof d.f[k] === 'boolean') $(k).checked = d.f[k];
    });
    ['f-meal', 'f-tip', 'f-dc', 'f-cur'].forEach((k) => $(k).dispatchEvent(new Event('change')));
    DRAFT_F.forEach((k) => {
      if (d.f && typeof d.f[k] === 'string' && $(k)) $(k).value = d.f[k];
    });
    tks = cleanFiles(d.tks);
    invs = cleanFiles(d.invs);
    drawPrev();
    drawInv();
  });
}
// Leaves the form empty; what was in it stays as a draft in the list.
function draftPark() {
  draftSave();
  CUR_DID = null;
  draftMute(resetForm);
  draftUI();
}
// Shows the form: in the new design the sheet opens over the current screen (the screen does not
// change, so after adding you are still where you were); in the original design the page scrolls to
// the form and, after adding, back to where you were (DRAFT_BACK).
var DRAFT_BACK = null;
function draftGo() {
  if (ndOn()) {
    ndSheet(true);
  } else {
    DRAFT_BACK = SCR().scrollTop;
    tab('main');
    $('c-new').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
// Opens a draft from the list. If another one is in the form, it is kept as a draft first.
function draftOpen(id) {
  const d = DRAFTS.find((x) => x.id === id);
  if (!d) return;
  if (CUR_DID !== id) {
    draftPark();
    draftRestore(d);
    CUR_DID = id;
  }
  draftUI();
  draftGo();
}
// Deletes a draft (the one in the form when no id is given).
function draftDiscard(id) {
  const did = typeof id === 'string' ? id : CUR_DID;
  DRAFTS = DRAFTS.filter((x) => x.id !== did);
  if (did && did === CUR_DID) {
    CUR_DID = null;
    draftMute(resetForm);
    if (ndOn()) ndSheet(false);
  }
  draftStore();
  draftUI();
  toast(L('Unfinished expense discarded.', 'Gasto sin terminar descartado.'));
}
// Goes to the expense list, where the drafts are.
function draftList() {
  if (ndOn()) ndGo('gastos');
  else {
    tab('main');
    const r = $('draft-rows') || $('list');
    r.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
async function draftLoad() {
  let ds = null,
    old = null;
  try {
    ds = await getI('drafts');
    old = await getI('draft'); // single draft of v1.32–1.34
  } catch (e) {}
  DRAFTS = (Array.isArray(ds) ? ds : [])
    .filter((d) => d && typeof d === 'object' && typeof d.id === 'string' && d.f)
    .map((d) => ({ ...d, tks: cleanFiles(d.tks), invs: cleanFiles(d.invs) }));
  if (old && typeof old === 'object' && old.f) {
    DRAFTS.push({
      id: 'd' + Date.now().toString(36),
      at: old.at || new Date().toISOString(),
      rep: typeof old.rep === 'string' ? old.rep : S.cur,
      f: old.f,
      tks: cleanFiles(old.tks),
      invs: cleanFiles(old.invs),
    });
    putI('draft', null);
  }
  // drafts of reports that no longer exist are removed
  DRAFTS = DRAFTS.filter((d) => S.reports.some((r) => r.id === d.rep));
  draftStore();
  DRAFT_ON = true;
  const n = draftsOf(S.cur).length;
  if (n)
    ask(
      n === 1
        ? L(
            'You have an unfinished expense in this report:\n',
            'Tienes un gasto sin terminar en este reporte:\n',
          ) + draftText(draftsOf(S.cur)[0])
        : L(
            `You have ${n} unfinished expenses in this report. They are at the top of the expense list.`,
            `Tienes ${n} gastos sin terminar en este reporte. Están al inicio de la lista de gastos.`,
          ),
      L('See drafts', 'Ver borradores'),
      draftList,
      { label: L('Later', 'Después'), fn: () => {} },
    );
  draftUI();
}
// Where the app used to clear the form (switching, creating, deleting or opening a report):
// what is in the form stays as a draft of its own report, and the form is left empty.
function askDraft() {
  if (!DRAFT_ON || !draftHas()) {
    CUR_DID = null;
    return draftMute(resetForm);
  }
  const d = DRAFTS.find((x) => x.id === CUR_DID),
    r = d && S.reports.find((x) => x.id === d.rep);
  draftPark();
  if (r && r.id !== S.cur)
    toast(
      L(
        `Your unfinished expense was kept as a draft in ${rname(r)}.`,
        `Tu gasto sin terminar quedó como borrador en ${rname(r)}.`,
      ),
    );
}
// Indicators: orange dot on Expenses (new design) or Reports (original), notice on the Reports tab (original), sheet and form buttons.
function draftUI() {
  if (!DRAFT_ON) return;
  const form = draftHas(),
    n = draftsOf(S.cur).length;
  document.body.classList.toggle('has-draft', n > 0);
  const note = $('draft-note');
  if (note) {
    note.hidden = !n;
    if (n) {
      note.innerHTML = `<span><b>${esc(n === 1 ? L('1 unfinished expense', '1 gasto sin terminar') : L(`${n} unfinished expenses`, `${n} gastos sin terminar`))}</b> · ${esc(L('drafts at the top of the expense list', 'borradores al inicio de la lista de gastos'))}</span><span class="draft-acts"><button type="button" id="draft-go">${esc(L('See drafts', 'Ver borradores'))}</button></span>`;
      $('draft-go').onclick = draftList;
    }
  }
  if ($('nd-close'))
    $('nd-close').textContent = form
      ? L('Save draft', 'Guardar borrador')
      : L('Cancel', 'Cancelar');
  if ($('nd-discard')) $('nd-discard').hidden = !form;
  if ($('f-draft')) {
    $('f-draft').hidden = !form || ndOn();
    $('f-draft').textContent = L('Save as draft', 'Guardar como borrador');
  }
  draftRow();
}
// The drafts of the open report, as the first rows of the expense list: their own colour, marked
// DRAFT. They are not expenses yet: not in the totals, the PDF or the ZIP until they are added.
function draftRow() {
  const l = $('list');
  if (!l) return;
  const ds = DRAFT_ON ? draftsOf(S.cur) : [];
  let box = $('draft-rows');
  if (!ds.length) {
    if (box) box.remove();
    return;
  }
  if (!box) {
    box = document.createElement('div');
    box.id = 'draft-rows';
    box.onclick = (e) => {
      const row = e.target.closest('[data-did]');
      if (!row) return;
      const b = e.target.closest('[data-dr]'),
        id = row.dataset.did;
      if (b && b.dataset.dr === 'del')
        return ask(
          L('Discard this unfinished expense?', '¿Descartar este gasto sin terminar?') +
            '\n' +
            draftText(DRAFTS.find((x) => x.id === id) || {}),
          L('Discard', 'Descartar'),
          () => draftDiscard(id),
        );
      draftOpen(id);
    };
  }
  if (l.firstChild !== box) l.insertBefore(box, l.firstChild);
  box.innerHTML = ds
    .slice()
    .sort((a, b) => (a.at < b.at ? 1 : -1))
    .map((d) => {
      const f = d.f || {},
        de = (f['f-desc'] || '').trim(),
        a = f['f-amt'],
        tip = f['f-tip'] ? +f['f-tipamt'] || 0 : 0,
        t = d.tks || [],
        v = d.invs || [],
        img = t.find((x) => x.d && /^data:image\//.test(x.d)),
        files = [
          t.length
            ? `${t.length} ticket${t.length === 1 ? '' : 's'}`
            : L('no ticket', 'sin ticket'),
          v.length
            ? `${v.length} ${L(v.length === 1 ? 'invoice file' : 'invoice files', v.length === 1 ? 'archivo de factura' : 'archivos de factura')}`
            : L('no invoice', 'sin factura'),
        ].join(' · ');
      return `<div class="draft-row" data-did="${esc(d.id)}" role="group" aria-label="${esc(L('Unfinished expense (draft)', 'Gasto sin terminar (borrador)'))}"><span class="draft-tag">✎ ${esc(L('DRAFT', 'BORRADOR'))}</span>
<div class="draft-top">${img ? `<img class="thumb" src="${imgSrc(img.d)}" alt="">` : ''}<div class="grow">
<div class="draft-h"><b>${esc(de || L('(no description yet)', '(sin descripción todavía)'))}</b><span class="amt">${a ? (+a + tip).toFixed(2) + ' ' + esc(base()) : '—'}</span></div>
<div class="sub" style="margin:0">${[f['f-meal'], f['f-date'] || '—', files].filter(Boolean).map(esc).join(' · ')}</div></div></div>
<div class="draft-why">${esc(L('Unfinished: not in the total or the PDF until you add it.', 'Sin terminar: no cuenta en el total ni en el PDF hasta que lo agregues.'))}</div>
<div class="acts"><button type="button" class="draft-btn" data-dr="go">${esc(L('Continue', 'Continuar'))}</button><button type="button" data-dr="del">${esc(L('Discard', 'Descartar'))}</button></div></div>`;
    })
    .join('');
}
$('c-new').addEventListener('input', draftSoon);
$('c-new').addEventListener('change', draftSoon);
{
  const p0 = drawPrev,
    i0 = drawInv;
  drawPrev = function () {
    p0.apply(this, arguments);
    draftSoon();
  };
  drawInv = function () {
    i0.apply(this, arguments);
    draftSoon();
  };
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && DRAFT_ON) draftSave();
});
// New design: closing the sheet with data keeps it as a draft and leaves the form empty for the next one.
$('nd-close').onclick = $('nd-back').onclick = () => {
  const has = DRAFT_ON && draftHas();
  if (has) draftPark();
  ndSheet(false);
  if (has)
    toast(
      L(
        'Draft saved. It is at the top of the expense list; tap it to continue.',
        'Borrador guardado. Está al inicio de la lista de gastos; tócalo para continuar.',
      ),
    );
};
$('nd-discard').onclick = () =>
  ask(
    L('Discard the unfinished expense?', '¿Descartar el gasto sin terminar?'),
    L('Discard', 'Descartar'),
    draftDiscard,
  );
// Original design: "Save as draft" next to "Add expense".
$('f-draft').onclick = () => {
  if (!draftHas()) return;
  draftPark();
  toast(
    L(
      'Draft saved. It is at the top of the expense list; tap it to continue.',
      'Borrador guardado. Está al inicio de la lista de gastos; tócalo para continuar.',
    ),
  );
};

// Hooks: redraw the new-design parts after the app redraws, keep the bottom bar in step with tab().
{
  const r0 = render,
    s0 = renderSel,
    t0 = tab;
  render = function () {
    r0.apply(this, arguments);
    renderNd();
    draftUI();
    if (ndOn()) ndTitle();
    mealDot();
  };
  renderSel = function () {
    s0.apply(this, arguments);
    renderNd();
  };
  tab = function (n) {
    t0(n);
    if (ndOn()) {
      ndNav();
      if (n === 'set') ndSetOpen('');
    }
  };
}
document.querySelectorAll('input[name="ui"]').forEach(
  (x) =>
    (x.onchange = () => {
      S.ui = x.value;
      save();
      ND.tab = 'rep';
      ndApply();
      if (ndOn()) tab('set');
      toast(
        ndOn()
          ? L(
              'New design on. You can go back to the original here.',
              'Nuevo diseño activado. Puedes volver al original aquí.',
            )
          : L('Original design on.', 'Diseño original activado.'),
      );
    }),
);

// ---------------------------------------------------------------------------
// 15e. FIRST START (welcome + initial setup)
// When the app opens with no data at all (no employee data and no expenses), it asks:
// restore a security backup, do the initial setup step by step, or continue without data.
// S.welcomed = true once one of them is chosen, so it is asked only once.
// ---------------------------------------------------------------------------
const WZ = { step: -1, el: null };
const wzEmpty = () =>
  !S.welcomed &&
  !(S.p.name || '').trim() &&
  !(S.p.id || '').trim() &&
  S.reports.every((r) => !(ITEMS[r.id] || []).length);
const WZSTEPS = ['lang', 'emp', 'appr', 'cur', 'rep', 'logo', 'ui', 'done'];
function wzOpen() {
  if (!WZ.el) {
    WZ.el = document.createElement('div');
    WZ.el.id = 'wz';
    WZ.el.setAttribute('role', 'dialog');
    WZ.el.setAttribute('aria-modal', 'true');
    document.body.appendChild(WZ.el);
  }
  WZ.el.hidden = false;
  document.body.classList.add('wz-on');
  wzDraw();
}
function wzClose() {
  S.welcomed = true;
  save();
  if (WZ.el) WZ.el.hidden = true;
  document.body.classList.remove('wz-on');
}
// Copies what the setup changed into the screen (inputs, lists, totals).
function wzSync() {
  $('h-name').value = S.p.name;
  $('h-id').value = S.p.id;
  $('h-approver').value = S.p.approver;
  $('h-seq').value = S.seq;
  $('emp-card').open = !((S.p.name || '').trim() && (S.p.id || '').trim());
  fillCurs();
  syncFx();
  refTitle();
  renderSel();
  render();
  renderLogo();
  gate();
}
function wzDraw() {
  const st = WZSTEPS[WZ.step],
    n = WZSTEPS.length - 1,
    r = R();
  let h = '';
  if (WZ.step < 0) {
    h = `<div class="wz-ico">👋</div><h2>${L('Welcome to Expenses Report', 'Bienvenido a Reporte de Gastos')}</h2>
<p class="sub">${L('There is no data in the app on this device yet. How do you want to start?', 'Todavía no hay datos en la app en este dispositivo. ¿Cómo quieres empezar?')}</p>
<div class="wz-opts">
<label class="wz-opt"><span class="wz-oi">🗂</span><span><b>${L('Restore a security backup', 'Restaurar un respaldo de seguridad')}</b><small>${L('You already used the app on another device and have a backup ZIP.', 'Ya usaste la app en otro dispositivo y tienes un ZIP de respaldo.')}</small></span><input id="wz-rest" type="file" accept=".zip,.json,application/zip,application/json" hidden></label>
<button type="button" class="wz-opt" data-wz="setup"><span class="wz-oi">🧭</span><span><b>${L('Initial setup', 'Configuración inicial')}</b><small>${L('Step by step through the details you need before using the app.', 'Paso a paso por los datos que necesitas antes de usar la app.')}</small></span></button>
<button type="button" class="wz-opt" data-wz="skip"><span class="wz-oi">➜</span><span><b>${L('Continue without data', 'Continuar sin datos')}</b><small>${L('You can fill in everything later in Settings.', 'Puedes llenar todo después en Ajustes.')}</small></span></button>
</div>`;
  } else {
    const dots = WZSTEPS.slice(0, n)
      .map((s, k) => `<i class="${k < WZ.step ? 'ok' : k === WZ.step ? 'on' : ''}"></i>`)
      .join('');
    let body = '';
    if (st === 'lang')
      body = `<h2>${L('Language', 'Idioma')}</h2><p class="sub">${L('Language of the app and of your reports.', 'Idioma de la app y de tus reportes.')}</p>
<div class="seg wz-seg"><label><input type="radio" name="wz-lang" value="en"${LANG === 'en' ? ' checked' : ''}>English</label><label><input type="radio" name="wz-lang" value="es"${LANG === 'es' ? ' checked' : ''}>Español</label></div>`;
    else if (st === 'emp')
      body = `<h2>${L('Your details', 'Tus datos')}</h2><p class="sub">${L('They appear in the header of every report.', 'Aparecen en el encabezado de cada reporte.')}</p>
<label for="wz-name">${L('Employee name', 'Nombre del empleado')}</label><input id="wz-name" autocomplete="name" value="${esc(S.p.name || '')}">
<label for="wz-id" style="margin-top:12px">${L('User ID (e.g. SR3)', 'ID de usuario (ej. SR3)')}</label><input id="wz-id" autocapitalize="characters" value="${esc(S.p.id || '')}">
<p class="sub" style="margin-top:6px">${L('Your report numbers start with it, for example', 'Tus números de reporte empiezan con él, por ejemplo')} <b id="wz-ex">${esc(rno(r))}</b>.</p>
<p id="wz-err" class="bad"></p>`;
    else if (st === 'appr')
      body = `<h2>${L('Approver', 'Aprobador')}</h2><p class="sub">${L('The person who approves your expense reports. You can leave it empty.', 'La persona que aprueba tus reportes de gastos. Puedes dejarlo vacío.')}</p>
<label for="wz-appr">${L('Approver', 'Aprobador')}</label><input id="wz-appr" value="${esc(S.p.approver || '')}">`;
    else if (st === 'cur')
      body = `<h2>${L('Report currency', 'Moneda del reporte')}</h2><p class="sub">${L('Your reports and their totals are in this currency. Enter every amount as charged by the bank.', 'Tus reportes y sus totales van en esta moneda. Captura cada monto como lo cobró el banco.')}</p>
<label for="wz-cur">${L('Currency', 'Moneda')}</label><select id="wz-cur">${allCurs()
        .map((c) => `<option${c === base() ? ' selected' : ''}>${esc(c)}</option>`)
        .join('')}</select>`;
    else if (st === 'rep')
      body = `<h2>${L('Your first report', 'Tu primer reporte')}</h2><p class="sub">${L('If you already made reports before, start with the next number.', 'Si ya hiciste reportes antes, empieza con el número siguiente.')}</p>
<label for="wz-no">${L('Report number', 'Número de reporte')}</label><input id="wz-no" type="number" min="1" step="1" inputmode="numeric" value="${r.no}">
<p class="sub" style="margin-top:6px">${L('It will be', 'Será')} <b id="wz-ex">${esc(rname(r))}</b></p>
<label for="wz-per" style="margin-top:12px">${L('Period', 'Periodo')}</label><input id="wz-per" type="month" value="${esc(r.period || mon())}">
<label for="wz-rea" style="margin-top:12px">${L('Reason / trip (optional)', 'Motivo / viaje (opcional)')}</label><input id="wz-rea" value="${esc(r.reason || '')}">`;
    else if (st === 'logo')
      body = `<h2>${L('PDF logo (optional)', 'Logo del PDF (opcional)')}</h2><p class="sub">${L('Logo in the top-right corner of the exported PDF. You can skip this step.', 'Logo en la esquina superior derecha del PDF exportado. Puedes saltar este paso.')}</p>
<div class="logobox wz-logo">${S.logo ? `<img src="${imgSrc(S.logo.d)}" alt="">` : `<span class="sub">${L('No logo', 'Sin logo')}</span>`}</div>
<label class="btn" style="margin:10px 0 0">🖼 ${S.logo ? L('Change logo', 'Cambiar logo') : L('Choose logo', 'Elegir logo')}<input id="wz-logo" type="file" accept="image/png,image/jpeg,image/webp" hidden></label>`;
    else if (st === 'ui')
      body = `<h2>${L('Design', 'Diseño')}</h2><p class="sub">${L('Choose how the app looks. You can change it any time in Settings.', 'Elige cómo se ve la app. Puedes cambiarlo cuando quieras en Ajustes.')}</p>
<div class="seg wz-seg"><label><input type="radio" name="wz-ui" value="orig"${!ndOn() ? ' checked' : ''}>Original</label><label><input type="radio" name="wz-ui" value="new"${ndOn() ? ' checked' : ''}>${L('New design', 'Nuevo diseño')}</label></div>`;
    else
      body = `<div class="wz-ico">✅</div><h2>${L('All set', '¡Listo!')}</h2>
<ul class="wz-sum"><li><span>${L('Employee', 'Empleado')}</span><b>${esc(S.p.name || '—')}</b></li><li><span>${L('User ID', 'ID de usuario')}</span><b>${esc(S.p.id || '—')}</b></li><li><span>${L('Approver', 'Aprobador')}</span><b>${esc(S.p.approver || '—')}</b></li><li><span>${L('Currency', 'Moneda')}</span><b>${esc(base())}</b></li><li><span>${L('First report', 'Primer reporte')}</span><b>${esc(rno(r))} · ${esc(r.period || '')}</b></li></ul>
<p class="sub">${L('Tip: make a security backup now and then (Settings → Security backup) and keep it outside the phone.', 'Consejo: haz de vez en cuando un respaldo de seguridad (Ajustes → Respaldo de seguridad) y guárdalo fuera del teléfono.')}</p>`;
    h = `${st !== 'done' ? `<div class="wz-top"><span class="sub">${L('Step', 'Paso')} ${WZ.step + 1} ${L('of', 'de')} ${n}</span><div class="wz-dots">${dots}</div></div>` : ''}${body}
<div class="wz-nav">${WZ.step > 0 && st !== 'done' ? `<button type="button" data-wz="back">← ${L('Back', 'Atrás')}</button>` : '<span></span>'}${
      st === 'logo' && !S.logo
        ? `<button type="button" data-wz="next" class="wz-skip">${L('Skip', 'Saltar')}</button>`
        : ''
    }<button type="button" class="pri" data-wz="${st === 'done' ? 'end' : 'next'}">${
      st === 'done'
        ? L('Start using the app', 'Empezar a usar la app')
        : L('Next', 'Siguiente') + ' →'
    }</button></div>`;
  }
  WZ.el.innerHTML = `<div class="card wz-card">${h}</div>`;
  wzWire();
}
// Saves what the current step asks for. Returns false (and says why) if something required is missing.
function wzTake() {
  const st = WZSTEPS[WZ.step],
    r = R();
  if (st === 'emp') {
    const nm = $('wz-name').value.trim(),
      id = $('wz-id').value.trim();
    if (!nm || !id) {
      $('wz-err').textContent = L(
        'Enter your name and your user ID to continue.',
        'Escribe tu nombre y tu ID de usuario para continuar.',
      );
      $(nm ? 'wz-id' : 'wz-name').focus();
      return false;
    }
    S.p.name = nm;
    S.p.id = id;
  } else if (st === 'appr') S.p.approver = $('wz-appr').value.trim();
  else if (st === 'cur') S.base = $('wz-cur').value || 'MXN';
  else if (st === 'rep') {
    const no = Math.max(1, parseInt($('wz-no').value) || 1);
    if (!(ITEMS[r.id] || []).length && !S.reports.some((x) => x !== r && x.no === no)) {
      r.no = no;
      S.seq = Math.max(S.seq, no + 1);
    }
    r.period = $('wz-per').value || r.period;
    r.reason = $('wz-rea').value.trim();
    touch(r);
  }
  saveMeta();
  return true;
}
function wzWire() {
  const q = (s) => WZ.el.querySelector(s);
  WZ.el.querySelectorAll('[data-wz]').forEach(
    (b) =>
      (b.onclick = () => {
        const a = b.dataset.wz;
        if (a === 'skip') return wzClose();
        if (a === 'setup') WZ.step = 0;
        else if (a === 'back') WZ.step--;
        else if (a === 'next') {
          if (!wzTake()) return;
          WZ.step++;
        } else if (a === 'end') {
          wzClose();
          wzSync();
          toast(
            L(
              'Setup saved. You can change it any time in Settings.',
              'Configuración guardada. Puedes cambiarla cuando quieras en Ajustes.',
            ),
          );
          return;
        }
        wzSync();
        wzDraw();
        const f = WZ.el.querySelector('input:not([type=radio]):not([type=file]), select');
        if (f && WZSTEPS[WZ.step] !== 'done') f.focus();
      }),
  );
  const rest = q('#wz-rest');
  if (rest)
    rest.onchange = (e) => {
      if (!e.target.files[0]) return;
      // not marked as welcomed: if the restore is cancelled, the question comes back next time
      WZ.el.hidden = true;
      document.body.classList.remove('wz-on');
      openReports(e);
    };
  WZ.el.querySelectorAll('[name=wz-lang]').forEach(
    (x) =>
      (x.onchange = () => {
        setLang(x.value);
        $('set-lang').value = x.value;
        wzDraw();
      }),
  );
  WZ.el.querySelectorAll('[name=wz-ui]').forEach(
    (x) =>
      (x.onchange = () => {
        S.ui = x.value;
        save();
        ND.tab = 'rep';
        ndApply();
        $('ui-' + x.value).checked = true;
      }),
  );
  const ex = () => {
    const e = q('#wz-ex'),
      er = q('#wz-err');
    if (er) er.textContent = '';
    if (!e) return;
    const id = q('#wz-id'),
      no = q('#wz-no'),
      p = ((id ? id.value : S.p.id) || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase() || 'XX',
      k = no ? Math.max(1, parseInt(no.value) || 1) : R().no;
    e.textContent =
      (no ? (LANG === 'es' ? 'Reporte de Gastos ' : 'Expenses Report ') : '') + p + '-' + pad(k);
  };
  ['#wz-name', '#wz-id', '#wz-no'].forEach((s) => q(s) && (q(s).oninput = ex));
  ['#wz-name', '#wz-id'].forEach(
    (s) =>
      q(s) &&
      q(s).addEventListener('keydown', (e) => e.key === 'Enter' && q('[data-wz=next]').click()),
  );
  const lf = q('#wz-logo');
  if (lf)
    lf.onchange = async (e) => {
      const f = e.target.files[0];
      e.target.value = '';
      if (!f) return;
      try {
        S.logo = await logoFromFile(f);
        save();
        renderLogo();
        wzDraw();
      } catch (err) {
        toast(
          L(
            'This file could not be read as an image.',
            'Este archivo no se pudo leer como imagen.',
          ),
        );
      }
    };
}

// ---------------------------------------------------------------------------
// 16. STARTUP
// Loads saved expenses from IndexedDB, then draws the screen for the first time.
// ---------------------------------------------------------------------------
(async () => {
  DB = await idb();
  await Promise.all(
    S.reports.map(async (r) => {
      let v = await getI('items:' + r.id);
      if (!v && r.id === LEG) v = await getI('items');
      if (v) ITEMS[r.id] = v;
      else if (!ITEMS[r.id]) ITEMS[r.id] = [];
    }),
  );
  if (LEG) {
    saveMeta();
    S.reports.forEach((r) => putI('items:' + r.id, ITEMS[r.id]));
  }
  render();
  ndApply();
  await draftLoad();
  if (wzEmpty()) wzOpen();
  showBackupReminder();
  askPersist();
  autoStart();
  autoUpdateCheck();
})();
if ('serviceWorker' in navigator)
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
