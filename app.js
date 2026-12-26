(() => {
'use strict';
const CAO = 1000, THAP = 300;
const $ = (id) => document.getElementById(id);
const num = new Intl.NumberFormat('vi-VN', {maximumFractionDigits: 0});
const pct = new Intl.NumberFormat('vi-VN', {style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1});
const fNum = (v) => v === null || v === undefined ? '—' : num.format(v);
const fPct = (v) => v === null || v === undefined ? '—' : pct.format(v);
const fDate = (s) => s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : '—';
const fDay = (s) => s ? s.slice(8, 10) + '/' + s.slice(5, 7) : '—';
const mkey = (s) => s.slice(3) + s.slice(0, 2);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const link = (href, text) => { const a = el('a', '', text); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
const set = (id, text) => { const e = $(id); if (e) e.textContent = text; };
const row = (cells) => { const tr = el('tr'); for (const [v, cls, lab] of cells) { const td = el('td', cls || ''); if (lab) td.dataset.l = lab; if (v instanceof Node) td.append(v); else td.textContent = v; tr.append(td); } return tr; };

let D = null;                                  // tất cả số đã tính
const S = {month: '', sale: '', sort: 'views', dir: -1, q: ''};
try { S.sale = localStorage.getItem('tk_sale') || ''; } catch (e) {}

/* ---------- tính toán ---------- */
function build(channels, videos, meta) {
  const at = (channels[0] && channels[0].captured_at) || '';
  const today = Date.parse(at.slice(0, 10));
  // Từ tháng áp luật mới (12/2026): Tổng quan chỉ tính video hợp lệ; vẫn giữ số đã đăng để so
  const TU = ((meta && meta.hop_le_tu) || '2026-12').replace('-', ''), moi = (m) => mkey(m) >= TU;
  const dang = {}; for (const v of videos) dang[v.month] = (dang[v.month] || 0) + 1;
  videos = videos.filter((v) => !moi(v.month) || v.hop_le);
  const months = [...new Set(videos.map((v) => v.month))].sort((a, b) => mkey(a).localeCompare(mkey(b)));
  if (!months.length) months.push(at.slice(5, 7) + '/' + at.slice(0, 4));
  // từng video
  const mid = {};
  for (const m of months) { const s = videos.filter((v) => v.month === m).map((v) => v.views).sort((a, b) => a - b); mid[m] = s.length ? s[Math.floor(s.length / 2)] : 0; }
  const rated = videos.map((v) => {
    const age = Math.round((today - Date.parse(v.date)) / 864e5);
    const inter = v.likes + v.comments + v.shares, er = v.views ? inter / v.views : 0, m = mid[v.month];
    const group = v.views > CAO ? 'cao' : v.views < THAP && age >= 2 ? 'thap' : 'giua';
    const a = [];
    if (v.views > CAO) a.push('Video mẫu: xem câu mở và chủ đề để cả team làm theo');
    else if (v.views >= THAP) a.push('Đạt chuẩn 300 view');
    if (m && v.views >= m * 2 && v.views >= 100 && v.views <= CAO) a.push('gấp ' + Math.round(v.views / m) + ' lần mức chung');
    if (age >= 2 && v.views < 100) a.push('Ít view: 3 giây đầu chưa nêu được vấn đề, thử mở bằng câu khách hay hỏi');
    else if (age < 2 && v.views < THAP) a.push('Mới đăng, đợi thêm 1–2 ngày');
    if (v.views >= 100 && er < 0.02) a.push('Ít tương tác: thêm câu hỏi cuối video');
    else if (v.views >= 100 && er >= 0.05) a.push('Tương tác tốt');
    if (v.comments) a.push(v.comments + ' bình luận: trả lời trong 2 giờ');
    if (!v.oppo_tag) a.push('Chưa gắn hashtag OPPO');
    return {...v, inter, er, group, oppo: !!v.oppo_tag, comment: a.join(' · ') || 'Mức trung bình'};
  });
  // từng kênh theo tháng
  const byCh = [];
  for (const month of months) for (const c of channels) {
    const own = rated.filter((v) => v.month === month && v.handle === c.handle);
    const sum = (k) => own.reduce((n, v) => n + (v[k] || 0), 0);
    const found = c.found === true, n = own.length, views = sum('views'), inter = sum('inter');
    const g = {cao: 0, giua: 0, thap: 0}; for (const v of own) g[v.group] += 1;
    const idle = c.last_post ? Math.round((today - Date.parse(c.last_post)) / 864e5) : null;
    const state = c.no_channel ? 'Chưa có kênh' : !found ? 'Không tìm thấy' : n ? 'Có đăng' : 'Không đăng';
    let status, tone = '';
    if (state === 'Chưa có kênh') { status = 'Chưa khai báo kênh TikTok'; tone = 'bad'; }
    else if (state === 'Không tìm thấy') { status = 'TikTok không tìm thấy kênh, kiểm tra lại tên kênh'; tone = 'bad'; }
    else if (!n) { status = moi(month) ? 'Chưa có video hợp lệ tháng này' : 'Chưa đăng video tháng này'; tone = 'bad'; }
    else if (idle !== null && idle >= 5) { status = 'Đã ' + idle + ' ngày chưa đăng'; tone = 'bad'; }
    else if (g.cao) { status = 'Có video trên 1.000 view, giữ cách làm'; tone = 'good'; }
    else if (n >= 3 && g.thap > g.cao + g.giua) status = 'Đa số video dưới 300 view, cần sửa 3 giây đầu';
    else status = 'Đăng đều';
    byCh.push({month, handle: c.handle || '', name: c.name || c.handle, sale: c.sale || 'Chưa gán Sale', state,
      videos: found ? n : null, views: found ? views : null, likes: found ? sum('likes') : null, comments: found ? sum('comments') : null,
      shares: found ? sum('shares') : null, inter: found ? inter : null, er: found && views ? inter / views : null,
      followers: c.followers, last_post: c.last_post, note: c.note, ...g, status, tone});
  }
  return {channels, rated, byCh, months, at, meta, dang, moi};
}

const inMonth = (arr) => arr.filter((r) => r.month === S.month);
const inSale = (arr) => S.sale ? arr.filter((r) => r.sale === S.sale) : arr;

function summary(rows) {          // rows = byCh của tháng (đã lọc team hoặc chưa)
  const live = rows.filter((r) => r.state !== 'Không tìm thấy' && r.state !== 'Chưa có kênh');
  const sum = (k) => live.reduce((n, r) => n + (r[k] || 0), 0);
  const views = sum('views'), videos = sum('videos'), inter = sum('inter');
  return {readable: live.length, active: live.filter((r) => r.videos > 0).length, silent: live.filter((r) => !r.videos).length,
    missing: rows.filter((r) => r.state === 'Không tìm thấy').length, nochan: rows.filter((r) => r.state === 'Chưa có kênh').length,
    videos, views, er: views ? inter / views : null, avg: videos ? views / videos : null, total: rows.filter((r) => r.state !== 'Chưa có kênh').length};
}

/* ---------- vẽ ---------- */
let render = function () {
  const all = inMonth(D.byCh), mine = inSale(all);
  const vids = inMonth(D.rated), vmine = inSale(vids);
  const A = summary(all), T = summary(mine);
  const countG = (arr) => { const g = {cao: 0, giua: 0, thap: 0}; for (const v of arr) g[v.group] += 1; return g; };
  const gAll = countG(vids), gMine = countG(vmine);
  const [mm, yy] = S.month.split('/').map(Number);
  const daysTotal = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
  const capM = Number(D.at.slice(5, 7)), capY = Number(D.at.slice(0, 4)), capD = Number(D.at.slice(8, 10));

  set('s-month', S.month); set('s-active', fNum(A.active)); set('s-readable', fNum(A.readable));
  const luatMoi = D.moi(S.month);
  set('s-videos', fNum(A.videos)); set('s-videos-lb', luatMoi ? ' video hợp lệ' : ' video'); set('s-dang', luatMoi ? ' (trên ' + fNum(D.dang[S.month] || 0) + ' video đã đăng)' : '');
  set('s-kenh-lb', luatMoi ? 'kênh có video hợp lệ' : 'kênh có đăng'); set('k-active-lb', luatMoi ? 'Kênh có video hợp lệ' : 'Kênh có đăng'); set('k-videos-lb', luatMoi ? 'Video hợp lệ' : 'Video đã đăng'); set('s-views', fNum(A.views)); set('s-hot', fNum(gAll.cao));
  set('captured', D.at ? D.at.slice(11, 16) + ' ngày ' + fDate(D.at) : '—');
  $('partial').hidden = !(capY === yy && capM === mm && capD < daysTotal);

  // khung team
  $('ket-qua-team').hidden = !S.sale;
  if (S.sale) {
    set('team-name', S.sale); set('t-active', fNum(T.active)); set('t-total', fNum(T.total)); set('t-videos', fNum(T.videos));
    set('t-views', fNum(T.views)); set('t-hot', fNum(gMine.cao)); set('t-nochan', fNum(T.nochan)); set('t-count', fNum(mine.length));
    const order = {bad: 0, '': 1, good: 2};
    const tb = $('team-table'); tb.replaceChildren();
    for (const r of [...mine].sort((a, b) => (order[a.tone] - order[b.tone]) || ((b.views || 0) - (a.views || 0)))) {
      tb.append(row([[r.name, '', 'PG'], [r.handle ? link('https://www.tiktok.com/' + r.handle, r.handle) : '', '', 'Kênh'], [fNum(r.videos), 'n', 'Video'],
        [fNum(r.views), 'n', 'View'], [fPct(r.er), 'n', 'Tương tác'], [fNum(r.cao), 'n', '🔥'], [fNum(r.giua), 'n', '✅'], [fNum(r.thap), 'n', '🧊'],
        [fDate(r.last_post), '', 'Đăng gần nhất'], [r.status, 'st' + (r.tone ? ' ' + r.tone : ''), 'Tình hình']]));
    }
  }

  // 4 ô số
  set('k-views', fNum(T.views)); set('k-avg', fNum(T.avg)); set('k-videos', fNum(T.videos)); set('k-er', fPct(T.er));
  set('k-active', fNum(T.active)); set('k-total', fNum(T.readable));

  // xếp hạng team
  const teams = {};
  for (const r of all) { const t = teams[r.sale] || (teams[r.sale] = []); t.push(r); }
  const trows = Object.entries(teams).map(([sale, rs]) => {
    const s = summary(rs); const untag = vids.filter((v) => v.sale === sale && !v.oppo).length;
    return {sale, ...s, untag};
  }).sort((a, b) => b.views - a.views);
  const max = trows.length ? Math.max(1, trows[0].views) : 1;
  const sb = $('sale-bars'); sb.replaceChildren();
  for (const t of trows) {
    const r = el('div', 'tk-trow' + (t.sale === S.sale ? ' on' : ''));
    const b = el('button', 'tk-pick', t.sale); b.type = 'button'; b.onclick = () => pickSale(t.sale === S.sale ? '' : t.sale, true);
    const track = el('div', 'tk-track'); const bar = el('div', 'tk-bar'); bar.style.width = Math.max(2, t.views / max * 100) + '%'; track.append(bar);
    const sub = el('div', 'tk-tsub');
    sub.append(el('span', '', t.active + '/' + t.total + ' kênh có đăng'), el('span', '', fNum(t.videos) + ' video'), el('span', '', 'tương tác ' + fPct(t.er)));
    if (t.untag) sub.append(el('span', 'bad', t.untag + ' video chưa tag OPPO'));
    r.append(b, track, el('span', 'tk-tval', fNum(t.views) + ' view'), sub); sb.append(r);
  }

  // top 10 view
  const pr = $('pg-rank'); pr.replaceChildren();
  const top = mine.filter((r) => r.views > 0).sort((a, b) => b.views - a.views).slice(0, 10);
  top.forEach((r, i) => {
    const x = el('div', 'tk-prow'); const pn = el('div', 'tk-pn'); pn.append(el('b', '', r.name));
    const sub = el('span'); sub.append(link('https://www.tiktok.com/' + r.handle, r.handle), document.createTextNode(' · ' + r.sale)); pn.append(sub);
    const pv = el('div', 'tk-pv'); pv.append(el('span', '', fNum(r.views)), el('small', '', r.videos + ' video · ' + fPct(r.er)));
    x.append(el('span', 'tk-no', String(i + 1)), pn, pv); pr.append(x);
  });
  if (!top.length) pr.append(el('p', 'tk-note', 'Chưa có video trong tháng này.'));

  // điểm truyền thông, chỉ video OPPO
  const sc = [];
  for (const r of all.filter((x) => x.videos > 0)) {
    const own = vids.filter((v) => v.handle === r.handle && v.oppo);
    if (own.length < 3) continue;
    const views = own.reduce((n, v) => n + v.views, 0), inter = own.reduce((n, v) => n + v.inter, 0);
    sc.push({r, n: own.length, views, avg: views / own.length, er: views ? inter / views : 0});
  }
  const avgs = sc.map((x) => x.avg).sort((a, b) => a - b), midA = avgs.length ? avgs[Math.floor(avgs.length / 2)] : 0;
  for (const x of sc) x.score = Math.round(Math.min(x.n / 15, 1) * 30 + (midA ? Math.min(x.avg / (2 * midA), 1) * 40 : 0) + Math.min(x.er / 0.08, 1) * 30);
  const srk = $('score-rank'); srk.replaceChildren();
  const best = sc.filter((x) => !S.sale || x.r.sale === S.sale).sort((a, b) => b.score - a.score || b.avg - a.avg).slice(0, 10);
  best.forEach((x, i) => {
    const r = el('div', 'tk-srow'); const pn = el('div', 'tk-pn'); pn.append(el('b', '', x.r.name));
    const sub = el('span'); sub.append(link('https://www.tiktok.com/' + x.r.handle, x.r.handle), document.createTextNode(' · ' + x.r.sale)); pn.append(sub);
    const ch = el('div', 'tk-schips');
    ch.append(el('span', '', x.n + ' video OPPO'), el('span', '', fNum(x.views) + ' view'), el('span', '', 'TB ' + fNum(x.avg) + ' view/video'), el('span', '', 'tương tác ' + fPct(x.er)));
    pn.append(ch);
    const s = el('div', 'tk-score'); const meter = el('div', 'tk-meter'); const fill = el('div'); fill.style.width = x.score + '%'; meter.append(fill);
    s.append(el('b', '', String(x.score)), el('small', '', '/100'), meter);
    r.append(el('span', 'tk-no', String(i + 1)), pn, s); srk.append(r);
  });
  if (!best.length) srk.append(el('p', 'tk-note', 'Chưa có PG nào đủ 3 video OPPO trong tháng này.'));

  // video OPPO
  const op = vmine.filter((v) => v.oppo), ot = vmine.filter((v) => !v.oppo);
  const sumv = (a, k) => a.reduce((n, v) => n + v[k], 0);
  set('o-videos', fNum(op.length)); set('o-share', fPct(vmine.length ? op.length / vmine.length : null));
  set('o-avg', fNum(op.length ? sumv(op, 'views') / op.length : null)); set('o-avg-other', fNum(ot.length ? sumv(ot, 'views') / ot.length : null));
  set('o-er', fPct(sumv(op, 'views') ? sumv(op, 'inter') / sumv(op, 'views') : null));
  const gO = countG(op); set('o-cao', fNum(gO.cao)); set('o-giua', fNum(gO.giua)); set('o-thap', fNum(gO.thap));
  const gName = {cao: '🔥 Trên 1.000', giua: '✅ 300–1.000', thap: '🧊 Dưới 300'};
  const ob = $('oppo-table'); ob.replaceChildren();
  for (const v of [...op].sort((a, b) => b.views - a.views)) {
    ob.append(row([[fDay(v.date), '', 'Ngày'], [v.name, '', 'PG'], [v.sale, '', 'Team'], [fNum(v.views), 'n', 'View'], [fNum(v.likes), 'n', 'Tim'],
      [fNum(v.comments), 'n', 'Bình luận'], [fPct(v.er), 'n', 'Tương tác'], [gName[v.group], '', 'Nhóm'], [v.tags, 'w', 'Hashtag'],
      [v.comment, 'w', 'Nhận xét'], [link(v.link, 'Xem ▶'), '', '']]));
  }

  // chất lượng tất cả video
  set('g-cao', fNum(gMine.cao)); set('g-giua', fNum(gMine.giua)); set('g-thap', fNum(gMine.thap));
  for (const k of ['cao', 'giua', 'thap']) {
    const tb = $('list-' + k); tb.replaceChildren();
    for (const v of vmine.filter((x) => x.group === k).sort((a, b) => k === 'thap' ? a.views - b.views : b.views - a.views)) {
      tb.append(row([[fDay(v.date), '', 'Ngày'], [v.name, '', 'PG'], [fNum(v.views), 'n', 'View'], [fPct(v.er), 'n', 'Tương tác'], [v.comment, 'w', 'Nhận xét'], [link(v.link, 'Xem ▶'), '', '']]));
    }
  }

  // theo tuần
  const wk = (d) => Math.min(4, Math.ceil(Number(d.slice(8, 10)) / 7));
  const W = [1, 2, 3, 4].map((w) => ({w, v: vmine.filter((v) => wk(v.date) === w)}));
  const wMax = Math.max(1, ...W.map((x) => sumv(x.v, 'views')));
  const nowW = capY === yy && capM === mm ? wk(D.at) : 0;
  const range = ['1–7', '8–14', '15–21', '22–' + daysTotal];
  const wc = $('week-cards'); wc.replaceChildren();
  for (const x of W) {
    const views = sumv(x.v, 'views'), inter = sumv(x.v, 'inter'), op = x.v.filter((v) => v.oppo).length;
    const c = el('div', 'tk-wk' + (x.w === nowW ? ' now' : ''));
    const h3 = el('h3', '', 'Tuần ' + x.w + ' · ' + range[x.w - 1] + '/' + String(mm).padStart(2, '0') + ' ');
    if (x.w === nowW) h3.append(el('span', '', '· đang chạy'));
    else if (nowW && x.w > nowW) h3.append(el('span', '', '· chưa tới'));
    const bar = el('div', 'tk-wbar'); const f = el('div'); f.style.width = (views / wMax * 100) + '%'; bar.append(f);
    c.append(h3, el('span', 'tk-big', fNum(views)), el('small', '', 'view'), bar,
      el('small', '', fNum(x.v.length) + ' video · ' + fNum(op) + ' video OPPO'), el('small', '', 'tương tác ' + fPct(views ? inter / views : null)));
    wc.append(c);
  }
  const wtb = $('week-table'); wtb.replaceChildren();
  const pgW = mine.filter((r) => r.state !== 'Chưa có kênh').map((r) => {
    const own = vmine.filter((v) => v.handle === r.handle);
    return {r, ws: [1, 2, 3, 4].map((w) => { const a = own.filter((v) => wk(v.date) === w); return {n: a.length, views: sumv(a, 'views')}; }), tot: sumv(own, 'views'), n: own.length};
  }).sort((a, b) => b.tot - a.tot);
  const wcell = (o) => { const s = el('span'); s.append(document.createTextNode(fNum(o.views))); s.append(el('small', '', o.n + ' video')); return s; };
  for (const x of pgW) {
    wtb.append(row([[x.r.name, '', 'PG'], [x.r.sale, '', 'Team Sale'], ...x.ws.map((o, i) => [wcell(o), 'n', 'Tuần ' + (i + 1)]), [wcell({views: x.tot, n: x.n}), 'n', 'Cả tháng']]));
  }

  drawDaily(vmine, daysTotal);

  // cần xử lý
  set('n-silent', fNum(T.silent)); set('n-missing', fNum(T.missing)); set('n-nochannel', fNum(T.nochan));
  const chips = (id, state) => {
    const ul = $(id); ul.replaceChildren();
    for (const r of mine.filter((x) => x.state === state)) {
      const li = el('li'); li.append(document.createTextNode(r.name + ' '));
      if (r.handle) li.append(link('https://www.tiktok.com/' + r.handle, r.handle)); else li.append(document.createTextNode('· ' + r.sale));
      ul.append(li);
    }
  };
  chips('list-silent', 'Không đăng'); chips('list-missing', 'Không tìm thấy'); chips('list-nochannel', 'Chưa có kênh');

  renderChannels(mine);

  const vb = $('videos-table'); vb.replaceChildren();
  for (const v of [...vmine].sort((a, b) => b.views - a.views)) {
    vb.append(row([[fDay(v.date), '', 'Ngày'], [v.name, '', 'PG'], [v.kind, '', 'Loại'], [fNum(v.views), 'n', 'View'], [fNum(v.likes), 'n', 'Tim'],
      [fNum(v.comments), 'n', 'Bình luận'], [fNum(v.shares), 'n', 'Chia sẻ'], [fNum(v.saves), 'n', 'Lưu'], [link(v.link, 'Xem ▶'), '', '']]));
  }
}

;
function renderChannels(mine) {
  const q = S.q.trim().toLowerCase();
  const rows = mine.filter((r) => !q || (r.name + ' ' + r.handle).toLowerCase().includes(q));
  rows.sort((a, b) => {
    const x = a[S.sort], y = b[S.sort];
    if (x === null || x === undefined || x === '') return y === null || y === undefined || y === '' ? 0 : 1;
    if (y === null || y === undefined || y === '') return -1;
    return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'vi')) * S.dir;
  });
  const pill = {'Có đăng': 'ok', 'Không đăng': 'warn', 'Không tìm thấy': 'bad', 'Chưa có kênh': 'bad'};
  const tb = $('channels-table'); tb.replaceChildren();
  for (const r of rows) {
    tb.append(row([[r.name, '', 'PG'], [r.handle ? link('https://www.tiktok.com/' + r.handle, r.handle) : '', '', 'Kênh'], [r.sale, '', 'Team Sale'],
      [el('span', 'tk-pill ' + pill[r.state], r.state), '', 'Trạng thái'], [fNum(r.videos), 'n', 'Video'], [fNum(r.views), 'n', 'View'], [fNum(r.likes), 'n', 'Tim'],
      [fNum(r.comments), 'n', 'Bình luận'], [fNum(r.shares), 'n', 'Chia sẻ'], [fPct(r.er), 'n', 'Tương tác'], [fNum(r.followers), 'n', 'Follower'],
      [fDate(r.last_post), '', 'Đăng gần nhất'], [r.note || '', 'w', 'Ghi chú']]));
  }
}

function drawDaily(vmine, total) {
  const box = $('daily-chart'); box.replaceChildren();
  const by = new Map(); for (const v of vmine) { const d = Number(v.date.slice(8, 10)); const o = by.get(d) || {n: 0, views: 0}; o.n += 1; o.views += v.views; by.set(d, o); }
  const W = Math.max(box.clientWidth, 280), H = 220, L = 28, R = 4, T = 14, B = 22;
  const mx = Math.max(1, ...[...by.values()].map((o) => o.n)), step = Math.max(1, Math.ceil(mx / 4));
  const yMax = Math.ceil(mx / step) * step, bw = (W - L - R) / total;
  const y = (v) => H - B - v / yMax * (H - T - B);
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('width', '100%'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Số video đăng mỗi ngày');
  const mk = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; svg.append(e); return e; };
  for (let v = 0; v <= yMax; v += step) { mk('line', {x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: '#2a2a2a'}); mk('text', {x: L - 6, y: y(v) + 4, 'text-anchor': 'end', fill: '#a1a1aa', 'font-size': 11}, v); }
  const lab = W < 420 ? 7 : W < 700 ? 5 : 2;
  const tip = el('div', 'tk-tip'); tip.hidden = true; const t1 = el('span'), t2 = el('div'); tip.append(t1, t2);
  for (let d = 1; d <= total; d++) {
    const o = by.get(d) || {n: 0, views: 0}, x = L + (d - 1) * bw;
    const r = mk('rect', {x: x + bw * 0.15, width: bw * 0.7, y: y(o.n), height: Math.max(0, H - B - y(o.n)), rx: 3, fill: o.n >= yMax * 0.6 ? '#fe2c55' : '#25f4ee'});
    const hit = mk('rect', {x, width: bw, y: T, height: H - T - B, fill: 'transparent'});
    const show = (ev) => {
      t1.textContent = String(d).padStart(2, '0') + '/' + S.month; t2.textContent = o.n + ' video · ' + fNum(o.views) + ' view'; tip.hidden = false;
      const b = box.getBoundingClientRect(), cx = (ev.touches ? ev.touches[0].clientX : ev.clientX) - b.left;
      tip.style.left = Math.min(Math.max(0, cx + 10), Math.max(0, b.width - tip.offsetWidth)) + 'px'; tip.style.top = '0px';
    };
    hit.addEventListener('pointerenter', show); hit.addEventListener('pointermove', show); hit.addEventListener('pointerdown', show);
    hit.addEventListener('pointerleave', () => { tip.hidden = true; });
    if (d === 1 || (d - 1) % lab === 0) mk('text', {x: x + bw / 2, y: H - 6, 'text-anchor': 'middle', fill: '#a1a1aa', 'font-size': 11}, d);
    void r;
  }
  box.append(svg, tip);
}

/* ---------- điều khiển ---------- */
function pickSale(s, scroll) {
  S.sale = s; try { localStorage.setItem('tk_sale', s); } catch (e) {}
  $('chon-sale').value = s; if (s && !['target', 'ocs', 'nd', 'vor'].includes(TAB)) TAB = 'tong'; render();
  if (scroll && s) $('ket-qua-team').scrollIntoView({behavior: 'smooth', block: 'start'});
}
function fillControls() {
  const ms = $('chon-thang'); ms.replaceChildren(...D.months.map((m) => new Option('Tháng ' + m, m))); ms.value = S.month;
  const names = [...new Set(D.channels.map((c) => c.sale || 'Chưa gán Sale'))].sort((a, b) => a.localeCompare(b, 'vi'));
  if (S.sale && !names.includes(S.sale)) S.sale = '';
  $('chon-sale').replaceChildren(new Option('Cả khu vực', ''), ...names.map((n) => new Option(n, n))); $('chon-sale').value = S.sale;
}
async function load(again) {
  const t = '?t=' + Date.now();
  const [c, v, m] = await Promise.all(['data/channels.json', 'data/videos.json', 'data/meta.json'].map((p) => fetch(p + t, {cache: 'no-store'}).then((r) => r.ok ? r.json() : null).catch(() => null)));
  if (!c || !v) { set('captured', 'chưa tải được số, thử bấm tải lại'); return; }
  const keep = S.month;
  D = build(c, v, m);
  S.month = keep && D.months.includes(keep) ? keep : D.months[D.months.length - 1];
  fillControls(); render();
  if (m && m.khu_vuc) { for (const e of document.querySelectorAll('.kv')) e.textContent = m.khu_vuc; document.title = 'TikTok PGs ' + m.khu_vuc; }
  const dt = $('do-tin-cay');
  if (m) dt.textContent = 'Độ tin cậy lần đọc ' + fDate(D.at) + ': tính ' + m.tong_kenh + ' kênh của PG đang làm, đọc được ' + m.kenh_doc_duoc + '/' + m.tong_kenh + ' kênh (' + String(m.ti_le_kenh).replace('.', ',') + '%). '
    + (m.video_view_giam ? 'Có ' + m.video_view_giam + ' video bị giảm view so với lần đọc trước.' : 'Không video nào bị giảm view so với lần đọc trước.');
  if (again) { $('reload-msg').hidden = false; setTimeout(() => { $('reload-msg').hidden = true; }, 3000); }
}

$('chon-thang').addEventListener('change', (e) => { S.month = e.target.value; render(); });
$('chon-sale').addEventListener('change', (e) => pickSale(e.target.value, true));
$('nut-tai-lai').addEventListener('click', async (e) => { e.target.disabled = true; await load(true); e.target.disabled = false; });
$('tim-kenh').addEventListener('input', (e) => { S.q = e.target.value; renderChannels(inSale(inMonth(D.byCh))); });
for (const th of document.querySelectorAll('.tk-channels th[data-sort]')) th.querySelector('button').addEventListener('click', () => {
  const k = th.dataset.sort;
  if (S.sort === k) S.dir = -S.dir; else { S.sort = k; S.dir = ['name', 'handle', 'state', 'sale'].includes(k) ? 1 : -1; }
  for (const o of document.querySelectorAll('.tk-channels th[data-sort]')) o.removeAttribute('aria-sort');
  th.setAttribute('aria-sort', S.dir > 0 ? 'ascending' : 'descending');
  renderChannels(inSale(inMonth(D.byCh)));
});
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => D && drawDaily(inSale(inMonth(D.rated)), new Date(Date.UTC(+S.month.slice(3), +S.month.slice(0, 2), 0)).getUTCDate()), 200); });
/* thẻ (tab): mỗi lần chỉ hiện một phần trang */
let TAB = (location.hash || '').slice(1);
function showTab(t, push) {
  const ok = ['tong', 'top', 'oppo', 'nd', 'chat', 'ds', 'ocs', 'target', 'vor'];
  if (!ok.includes(t)) t = 'tong';
  TAB = t;
  for (const s of document.querySelectorAll('[data-tab]')) s.hidden = s.dataset.tab !== t || (s.id === 'ket-qua-team' && !S.sale);
  for (const b of document.querySelectorAll('.tk-nav button')) { b.classList.toggle('on', b.dataset.go === t); if (push && b.dataset.go === t) b.parentNode.scrollLeft = b.offsetLeft - b.parentNode.offsetLeft - 12; }
  if (push) { history.replaceState(null, '', '#' + t); $('the-trang').scrollIntoView({block: 'start'}); }
  if (t === 'chat' && D) drawDaily(inSale(inMonth(D.rated)), new Date(Date.UTC(+S.month.slice(3), +S.month.slice(0, 2), 0)).getUTCDate());
}
for (const b of document.querySelectorAll('.tk-nav button')) b.addEventListener('click', () => showTab(b.dataset.go, true));
/* Nội dung kênh: giữ, dọn nội dung, lộn xộn hay chưa đánh giá, theo team Sale */
let NDD = null;
const ND = [['giu', 'Giữ kênh'], ['don', 'Giữ, dọn nội dung'], ['lon', 'Nội dung lộn xộn'], ['chua', 'Chưa đánh giá']];
const ND_ORDER = {lon: 0, don: 1, chua: 2, giu: 3};
const ND_PILL = {giu: 'ok', don: 'warn', lon: 'bad', chua: 'mute'};
const ND_MIX = [['oppo', 'Nội dung OPPO'], ['canhan', 'Cá nhân, trend'], ['trong', 'Không có chữ'], ['cuahang', 'Cửa hàng chung'], ['doithu', 'Hãng khác']];
const ndCount = (rows) => { const g = {total: rows.length, giu: 0, don: 0, lon: 0, chua: 0}; for (const r of rows) g[r.group] += 1; return g; };
function renderND() {
  const list = $('nd-list'), sales = $('nd-sales');
  if (!list || !sales) return;
  list.replaceChildren(); sales.replaceChildren();
  if (!NDD) { list.append(el('p', 'tk-note', 'Chưa tải được dữ liệu nội dung kênh, thử bấm tải lại.')); return; }
  const all = NDD.kenh, mine = S.sale ? all.filter((r) => r.sale === S.sale) : all;
  const c = ndCount(mine);
  set('nd-scope', S.sale ? 'Team ' + S.sale : 'Cả khu vực');
  for (const k of ['total', 'giu', 'don', 'lon', 'chua']) set('nd-' + k, fNum(c[k]));
  set('nd-tu', fDate(NDD.tu)); set('nd-den', fDate(NDD.den));
  if (!S.sale) {
    const by = new Map();
    for (const r of all) { const a = by.get(r.sale) || []; a.push(r); by.set(r.sale, a); }
    const rows = [...by.entries()].map(([s, a]) => ({sale: s, ...ndCount(a)})).sort((a, b) => b.total - a.total);
    const max = Math.max(1, ...rows.map((r) => r.total));
    for (const r of rows) {
      const line = el('div', 'tk-ndsale');
      const b = el('button', 'tk-pick', r.sale); b.type = 'button'; b.onclick = () => pickSale(r.sale, false);
      const wrap = el('div'); const bar = el('div', 'tk-ndbar'); bar.style.width = (r.total / max * 100) + '%';
      for (const [k, lab] of ND) if (r[k]) { const s = el('span', 'k-' + k, String(r[k])); s.style.flexGrow = r[k]; s.setAttribute('aria-label', lab + ': ' + r[k]); bar.append(s); }
      wrap.append(bar);
      line.append(b, wrap, el('span', 'tk-tval', r.total + ' kênh')); sales.append(line);
    }
  }
  const rows = [...mine].sort((a, b) => ND_ORDER[a.group] - ND_ORDER[b.group] || (a.oppo_share ?? 2) - (b.oppo_share ?? 2));
  for (const r of rows) {
    const line = el('div', 'tk-ndrow');
    const pn = el('div', 'tk-pn'); pn.append(el('b', '', r.name));
    const sub = el('span'); sub.append(link('https://www.tiktok.com/' + r.handle, r.handle), document.createTextNode(' · ' + r.sale + (r.followers ? ' · ' + fNum(r.followers) + ' follower' : '')));
    pn.append(sub);
    const mid = el('div');
    if (r.videos) {
      const mix = el('div', 'tk-ndmix'); mix.setAttribute('role', 'img');
      mix.setAttribute('aria-label', ND_MIX.filter(([k]) => r[k]).map(([k, lab]) => lab + ' ' + r[k]).join(', '));
      for (const [k] of ND_MIX) if (r[k]) { const sp = el('span', 'k-' + k); sp.style.flexGrow = r[k]; mix.append(sp); }
      mid.append(mix, el('div', 'tk-ndcap', r.oppo + '/' + r.captioned + ' video có chữ là OPPO' + (r.oppo_share !== null ? ' (' + Math.round(r.oppo_share * 100) + '%)' : '')
        + (r.canhan ? ', ' + r.canhan + ' cá nhân, trend' : '') + (r.trong ? ', ' + r.trong + ' không có chữ' : '')));
    } else mid.append(el('div', 'tk-ndcap', r.read_error ? 'Robot chưa đọc được kênh này' : 'Chưa có video trong khoảng này'));
    const go = el('div', 'tk-ndgo'); go.append(el('span', 'tk-pill ' + ND_PILL[r.group], r.decision), el('span', '', r.proposal));
    line.append(pn, mid, go); list.append(line);
  }
  if (!rows.length) list.append(el('p', 'tk-note', 'Team này chưa có kênh trong phần đánh giá nội dung.'));
}
async function loadND() {
  NDD = await fetch('data/noi_dung.json?t=' + Date.now(), {cache: 'no-store'}).then((r) => r.ok ? r.json() : null).catch(() => null);
  renderND();
}
/* Tiến độ OCS: mốc thưởng theo follower, video hợp lệ, tương tác */
let OCS = null;
const vnd = (n) => fNum(n) + 'đ';
const pc1 = (x) => (x * 100).toFixed(1).replace('.', ',') + '%';
function ocsBar(lab, val, goal, txt) {
  const w = el('div', 'tk-ocsbar');
  const top = el('div', 'tk-ocslab'); top.append(el('span', '', lab), el('b', val >= goal ? 'g' : '', txt)); w.append(top);
  const t = el('div', 'tk-ocstrack'); const f = el('span', val >= goal ? 'ok' : ''); f.style.width = Math.min(100, goal ? val / goal * 100 : 0) + '%'; t.append(f); w.append(t);
  return w;
}
function renderOCS() {
  const list = $('ocs-list'), sales = $('ocs-sales'), mocs = $('ocs-moc');
  if (!list) return;
  list.replaceChildren(); sales.replaceChildren(); mocs.replaceChildren();
  if (!OCS) { list.append(el('p', 'tk-note', 'Chưa tải được dữ liệu OCS, thử bấm tải lại.')); return; }
  const M = OCS.moc, all = OCS.pg, mine = S.sale ? all.filter((r) => r.sale === S.sale) : all;
  set('ocs-thang', OCS.thang); set('ocs-scope', S.sale ? 'Team ' + S.sale : 'Cả khu vực'); set('ocs-tong', fNum(mine.length));
  for (let i = 0; i <= 3; i++) set('ocs-m' + i, fNum(mine.filter((r) => r.moc === i).length));
  set('ocs-thuong', vnd(mine.reduce((a, r) => a + (r.thuong || 0), 0))); set('ocs-con', fNum(OCS.ngay_con_lai));
  M.forEach((m, i) => { const c = el('div', 'tk-ocsm m' + (i + 1)); c.append(el('b', '', m.ten + ' · ' + vnd(m.thuong) + '/tháng'),
    el('span', '', 'Follower ≥ ' + fNum(m.follower) + ' · ≥ ' + m.video + ' video hợp lệ · tương tác ≥ ' + Math.round(m.tuong_tac * 100) + '%')); mocs.append(c); });
  if (!S.sale) {
    const by = new Map();
    for (const r of all) { const a = by.get(r.sale) || []; a.push(r); by.set(r.sale, a); }
    const max = Math.max(1, ...[...by.values()].map((a) => a.length));
    for (const [s, a] of [...by.entries()].sort((x, y) => y[1].length - x[1].length)) {
      const line = el('div', 'tk-ndsale');
      const b = el('button', 'tk-pick', s); b.type = 'button'; b.onclick = () => pickSale(s, false);
      const wrap = el('div'); const bar = el('div', 'tk-ndbar'); bar.style.width = (a.length / max * 100) + '%';
      for (const i of [3, 2, 1, 0]) { const n = a.filter((r) => r.moc === i).length; if (n) { const sp = el('span', 'k-m' + i, String(n)); sp.style.flexGrow = n; sp.setAttribute('aria-label', (i ? 'Mốc ' + i : 'Chưa đạt') + ': ' + n); bar.append(sp); } }
      wrap.append(bar);
      line.append(b, wrap, el('span', 'tk-tval', a.filter((r) => r.moc).length + '/' + a.length + ' đạt')); sales.append(line);
    }
    const leg = el('div', 'tk-ndleg'); for (const [k, t] of [['m3', 'Mốc 3'], ['m2', 'Mốc 2'], ['m1', 'Mốc 1'], ['m0', 'Chưa đạt']]) { const s = el('span'); s.append(el('i', 'k-' + k), document.createTextNode(t)); leg.append(s); }
    sales.append(leg);
  }
  const rows = [...mine].sort((a, b) => b.moc - a.moc || b.tien_do - a.tien_do || a.name.localeCompare(b.name));
  for (const r of rows) {
    const line = el('div', 'tk-ndrow tk-ocsrow');
    const pn = el('div', 'tk-pn'); pn.append(el('b', '', r.name));
    const sub = el('span');
    if (r.handle) sub.append(link('https://www.tiktok.com/' + r.handle, r.handle));
    sub.append(document.createTextNode((r.handle ? ' · ' : '') + r.sale + (r.so_kenh > 1 ? ' · +' + (r.so_kenh - 1) + ' kênh khác' : '')));
    pn.append(sub);
    const mid = el('div', 'tk-ocsbars');
    const go = el('div', 'tk-ndgo');
    if (r.no_channel) {
      mid.append(el('div', 'tk-ndcap', 'Chưa khai báo kênh TikTok'));
      go.append(el('span', 'tk-pill mute', 'Chưa có kênh'), el('span', '', 'Khai báo kênh TikTok để được tính OCS'));
    } else {
      const g = r.muc_tieu || {follower: M[2].follower, video: M[2].video, tuong_tac: M[2].tuong_tac};
      mid.append(
        ocsBar('Follower', r.follower || 0, g.follower, r.follower == null ? 'chưa lấy được' : fNum(r.follower) + ' / ' + fNum(g.follower)),
        ocsBar('Video hợp lệ', r.video_hop_le, g.video, r.video_hop_le + ' / ' + g.video + (r.video ? ' (' + Math.round(r.pct_oppo * 100) + '% OPPO)' : '')),
        ocsBar('Tương tác', r.tuong_tac || 0, g.tuong_tac, r.tuong_tac == null ? 'chưa có' : pc1(r.tuong_tac) + ' / ' + Math.round(g.tuong_tac * 100) + '%'));
      go.append(el('span', 'tk-pill ' + (r.moc ? 'ok' : 'bad'), r.moc ? 'Đạt Mốc ' + r.moc + ' · ' + vnd(r.thuong) : 'Chưa đạt mốc'));
      const can = [];
      if (r.muc_tieu) {
        const t = r.muc_tieu;
        if (t.thieu_follower) can.push(fNum(t.thieu_follower) + ' follower');
        if (t.thieu_video) can.push(t.thieu_video + ' video hợp lệ');
        if ((r.tuong_tac || 0) < t.tuong_tac) can.push('tương tác lên ' + Math.round(t.tuong_tac * 100) + '%');
        if (r.thieu_tag) can.push('gắn hashtag, ' + r.thieu_tag + ' video OPPO đang thiếu');
        if (r.video && r.pct_oppo < OCS.ti_le_oppo) can.push('80% video là OPPO');
        go.append(el('span', '', can.length ? 'Lên Mốc ' + t.moc + ' cần thêm: ' + can.join(', ') : 'Đủ số Mốc ' + t.moc + ', chờ chốt'));
      } else go.append(el('span', '', 'Mốc cao nhất, giữ phong độ tới cuối tháng'));
      if (r.follower_giam) go.append(el('span', 'tk-warn', 'Follower đang thấp hơn đầu tháng (' + fNum(r.follower_dau) + ')'));
      if (r.loi_doc) go.append(el('span', 'tk-warn', 'Lần này robot chưa đọc được video'));
    }
    line.append(pn, mid, go); list.append(line);
  }
}
async function loadOCS() {
  OCS = await fetch('data/ocs.json?t=' + Date.now(), {cache: 'no-store'}).then((r) => r.ok ? r.json() : null).catch(() => null);
  renderOCS();
}
/* Target video OPPO mỗi PG trong tháng, theo team Sale */
let TG = null;
function renderTG() {
  const list = $('tg-list'), sales = $('tg-sales');
  if (!list || !sales) return;
  list.replaceChildren(); sales.replaceChildren();
  if (!TG) { list.append(el('p', 'tk-note', 'Chưa có dữ liệu target, thử bấm tải lại.')); return; }
  const all = TG.pg, mine = S.sale ? all.filter((r) => r.sale === S.sale) : all, M = TG.muc;
  const sum = (a) => a.reduce((t, r) => t + r.oppo, 0);
  const pct = (a) => a.length ? (sum(a) / (a.length * M) * 100).toFixed(1).replace('.', ',') + '%' : '—';
  const st = (r) => r.oppo >= M ? 'xong' : !r.oppo ? 'khong' : r.oppo >= TG.can_co ? 'kip' : 'cham';
  const PILL = {xong: ['ok', 'Đạt mục tiêu'], kip: ['ok', 'Kịp tiến độ'], cham: ['warn', 'Đang chậm'], khong: ['bad', 'Chưa có video hợp lệ']};
  set('tg-thang', TG.thang); set('tg-scope', S.sale ? 'Team ' + S.sale : 'Cả khu vực');
  set('tg-dat', fNum(sum(mine)) + '/' + fNum(mine.length * M)); set('tg-pct', pct(mine));
  for (const k of ['xong', 'kip', 'cham', 'khong']) set('tg-' + k, fNum(mine.filter((r) => st(r) === k).length));
  set('tg-muc', fNum(M)); set('tg-muc2', fNum(M)); set('nut-target', 'MỤC TIÊU ' + fNum(M) + ' VIDEO'); set('tg-can', fNum(Math.ceil(TG.can_co))); set('tg-con', fNum(TG.ngay_con));
  if (!S.sale) {
    const by = new Map();
    for (const r of all) { const a = by.get(r.sale) || []; a.push(r); by.set(r.sale, a); }
    for (const [s, a] of [...by.entries()].sort((x, y) => sum(y[1]) / y[1].length - sum(x[1]) / x[1].length)) {
      const line = el('div', 'tk-ndsale');
      const b = el('button', 'tk-pick', s); b.type = 'button'; b.onclick = () => pickSale(s, false);
      const n0 = a.filter((r) => !r.oppo).length;
      line.append(b, ocsBar(a.length + ' PG' + (n0 ? ', ' + n0 + ' chưa có video hợp lệ' : ''), sum(a), a.length * M, sum(a) + '/' + a.length * M), el('span', 'tk-tval', pct(a)));
      sales.append(line);
    }
  }
  const rows = [...mine].sort((a, b) => b.oppo - a.oppo || b.truoc - a.truoc || a.name.localeCompare(b.name, 'vi'));
  for (const r of rows) {
    const line = el('div', 'tk-ndrow');
    const pn = el('div', 'tk-pn'); pn.append(el('b', '', r.name));
    const sub = el('span');
    r.handles.forEach((h, i) => { if (i) sub.append(document.createTextNode(', ')); sub.append(link('https://www.tiktok.com/' + h, h)); });
    sub.append(document.createTextNode((r.handles.length ? ' · ' : '') + r.sale)); pn.append(sub);
    const mid = el('div'); mid.append(ocsBar('Video hợp lệ', r.oppo, M, r.oppo + ' / ' + M));
    mid.append(el('div', 'tk-ndcap', 'Tháng ' + TG.thang_truoc.slice(0, 2) + ': ' + r.truoc + ' video OPPO' + (r.cuoi ? ' · gần nhất ' + fDate(r.cuoi).slice(0, 5) : '')));
    const go = el('div', 'tk-ndgo'), p = PILL[st(r)], thieu = M - r.oppo;
    go.append(el('span', 'tk-pill ' + p[0], p[1]));
    if (thieu > 0) go.append(el('span', '', 'Còn thiếu ' + thieu + ' video' + (TG.ngay_con ? ', khoảng ' + Math.min(thieu, Math.ceil(thieu / TG.ngay_con * 7)) + ' video mỗi tuần' : '')));
    if (r.khong_oppo) go.append(el('span', 'tk-warn', r.khong_oppo + ' video có #oppodanang nhưng không thấy OPPO, bị loại'));
    if (r.dang_lai) go.append(el('span', 'tk-warn', r.dang_lai + ' clip đăng lại của người khác, bị loại'));
    if (r.trung) go.append(el('span', 'tk-warn', r.trung + ' video đăng trùng, chỉ tính bài đăng gần nhất'));
    if (r.thieu_tag) go.append(el('span', 'tk-warn', r.thieu_tag + ' video OPPO thiếu #oppodanang, bị loại'));
    if (r.khong_chu) go.append(el('span', 'tk-warn', r.khong_chu + ' video không có chữ, chưa được tính'));
    line.append(pn, mid, go); list.append(line);
  }
}
async function loadTG() {
  TG = await fetch('data/target.json?t=' + Date.now(), {cache: 'no-store'}).then((r) => r.ok ? r.json() : null).catch(() => null);
  renderTG();
}
$('nut-tai-lai').addEventListener('click', () => { banMoi(); loadND(); loadOCS(); loadTG(); loadCD(); loadKhoa(); });
/* Bảng hashtag chiến dịch (#VOR17): mỗi PG mỗi ngày đủ số video hợp lệ (đủ hashtag trong CD.can) */
let CD = null, CDN = '';
const cdTong = (r) => r.video.filter((x) => !x.thieu.length).length;
const cdNgay = (r, d) => { const v = r.video.filter((x) => x.ngay === d), n = v.filter((x) => !x.thieu.length).length; return {v, n, sai: v.length - n, dat: n >= CD.muc}; };
function renderCD() {
  const list = $('cd-list'), sales = $('cd-sales');
  if (!list || !sales || !CD) return;
  list.replaceChildren(); sales.replaceChildren();
  const M = CD.muc, homNay = CD.doc_luc.slice(0, 10), all = CD.pg, mine = S.sale ? all.filter((r) => r.sale === S.sale) : all;
  if (!CD.ngay.includes(CDN)) CDN = CD.ngay[CD.ngay.length - (CD.ngay[CD.ngay.length - 1] === homNay && +CD.doc_luc.slice(11, 13) < 20 && CD.ngay.length > 1 ? 2 : 1)];   // robot đọc buổi sáng: mặc định xem trọn ngày hôm qua
  const o = $('cd-ngay'); o.replaceChildren(...[...CD.ngay].reverse().map((d) => new Option(fDate(d) + (d === homNay ? ' (hôm nay)' : ''), d))); o.value = CDN;
  const nut = $('nut-vor'); nut.hidden = false; nut.textContent = CD.tag.slice(1);
  set('cd-tag', CD.tag); set('cd-can', CD.can.join(' ')); set('cd-tu', fDay(CD.tu)); set('cd-den', fDay(CD.den)); set('cd-ca-dot', CD.so_ngay * M); set('cd-muc2', M); set('cd-muc', M); set('cd-muc2', M); set('cd-ngay2', fDay(CDN)); set('cd-scope', S.sale ? 'Team ' + S.sale : 'Cả khu vực');
  const N = new Map(all.map((r) => [r, cdNgay(r, CDN)])), sum = (a) => a.reduce((t, r) => t + N.get(r).n, 0), dat = (a) => a.filter((r) => N.get(r).dat).length;
  set('cd-video', fNum(sum(mine)) + '/' + fNum(mine.length * M)); set('cd-dat', fNum(dat(mine)));
  set('cd-dang', fNum(mine.filter((r) => N.get(r).n && !N.get(r).dat).length)); set('cd-khong', fNum(mine.filter((r) => !N.get(r).n).length));
  $('cd-chua-het').hidden = CDN !== homNay;
  if (!S.sale) {
    const by = new Map();
    for (const r of all) { const a = by.get(r.sale) || []; a.push(r); by.set(r.sale, a); }
    for (const [s, a] of [...by.entries()].sort((x, y) => sum(y[1]) / y[1].length - sum(x[1]) / x[1].length)) {
      const line = el('div', 'tk-ndsale'), b = el('button', 'tk-pick', s); b.type = 'button'; b.onclick = () => pickSale(s, false);
      line.append(b, ocsBar(a.length + ' PG, ' + a.filter((r) => N.get(r).n).length + ' có video hợp lệ', sum(a), a.length * M, sum(a) + '/' + a.length * M), el('span', 'tk-tval', dat(a) + ' đạt'));
      sales.append(line);
    }
  }
  const ngay7 = CD.ngay.slice(-7);
  const rows = [...mine].sort((a, b) => N.get(b).dat - N.get(a).dat || N.get(b).n - N.get(a).n || cdTong(b) - cdTong(a) || N.get(b).sai - N.get(a).sai || b.video.length - a.video.length || a.name.localeCompare(b.name, 'vi'));
  for (const r of rows) {
    const x = N.get(r), line = el('div', 'tk-ndrow'), pn = el('div', 'tk-pn'), sub = el('span');
    pn.append(el('b', '', r.name));
    if (r.handle) sub.append(link('https://www.tiktok.com/' + r.handle, r.handle), document.createTextNode(' · '));
    sub.append(document.createTextNode(r.sale)); pn.append(sub);
    const mid = el('div'), hang = el('div', 'tk-cdngay');
    for (const d of ngay7) {
      const y = cdNgay(r, d), b = el('button', (y.dat ? 'ok' : y.n ? 'co' : '') + (d === CDN ? ' on' : '')); b.type = 'button';
      b.append(el('small', '', fDay(d)), el('b', '', y.n + '/' + M)); b.setAttribute('aria-label', 'Ngày ' + fDay(d) + ': ' + y.n + ' video hợp lệ' + (y.sai ? ', ' + y.sai + ' video thiếu hashtag' : ''));
      b.onclick = () => { CDN = d; renderCD(); }; hang.append(b);
    }
    const nDat = CD.ngay.filter((d) => cdNgay(r, d).dat).length;
    mid.append(hang, el('div', 'tk-ndcap', 'Cả đợt: ' + cdTong(r) + '/' + CD.so_ngay * M + ' video hợp lệ, ' + nDat + '/' + CD.so_ngay + ' ngày đạt'));
    const go = el('div', 'tk-ndgo');
    go.append(el('span', 'tk-pill ' + (x.dat ? 'ok' : x.n ? 'warn' : 'bad'), x.dat ? 'Đạt' : x.n ? 'Còn thiếu ' + (M - x.n) + ' video' : x.sai ? 'Chưa có video hợp lệ' : r.handle ? 'Chưa đăng' : 'Chưa có kênh'));
    x.v.forEach((v, i) => {
      go.append(link(v.link, 'Video ' + (i + 1) + (v.chu_de ? ': ' + v.chu_de : '') + ' · ' + fNum(v.view) + ' view'));
      if (v.thieu.length) go.append(el('span', 'tk-warn', 'Video ' + (i + 1) + ' không tính, thiếu ' + v.thieu.join(' ')));
    });
    line.append(pn, mid, go); list.append(line);
  }
}
async function loadCD() {
  CD = await fetch('data/chien_dich.json?t=' + Date.now(), {cache: 'no-store'}).then((r) => r.ok ? r.json() : null).catch(() => null);
  $('nut-vor').hidden = !CD;
  renderCD();
}
$('cd-ngay').addEventListener('change', (e) => { CDN = e.target.value; renderCD(); });
/* Xuất Excel: công cụ nằm trong gói đã mã hóa, có mật khẩu mới mở được */
let KHOA = null, XUAT = null, NV = {};
const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function moKhoa(mk) {               // sai mật khẩu -> false
  const g = KHOA, c = crypto.subtle, iv = b64(g.iv), goi = b64(g.goi);
  const goc = await c.importKey('raw', new TextEncoder().encode(mk.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
  const k = new Uint8Array(await c.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: b64(g.salt), iterations: g.vong}, goc, 512));
  const du = new Uint8Array(iv.length + goi.length); du.set(iv); du.set(goi, iv.length);
  const km = await c.importKey('raw', k.slice(32), {name: 'HMAC', hash: 'SHA-256'}, false, ['verify']);
  if (!await c.verify('HMAC', km, b64(g.mac), du)) return false;
  const ke = await c.importKey('raw', k.slice(0, 32), 'AES-CBC', false, ['decrypt']);
  const p = JSON.parse(new TextDecoder().decode(await c.decrypt({name: 'AES-CBC', iv}, ke, goi)));
  NV = p.nv; eval(p.ma);                  // mã đã kiểm chữ ký bằng khóa của quản lý ở trên
  return true;
}
/* Trang mở sẵn từ lâu: nếu web đã có bản app.js mới thì tự tải lại trang, tránh xuất Excel bằng công cụ cũ */
const BAN = ((document.querySelector('script[src*="app.js?v="]') || {}).src || '').split('?v=')[1] || '';
async function banMoi() {
  const t = await fetch('index.html?t=' + Date.now(), {cache: 'no-store'}).then((r) => r.ok ? r.text() : '').catch(() => '');
  const m = (t.match(/app\.js\?v=(\d+)/) || [])[1];
  if (!m || !BAN || m === BAN || new URLSearchParams(location.search).get('ban') === m) return false;
  location.replace(location.pathname + '?ban=' + m + location.hash);
  return true;
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && $('o-khoa').hidden) banMoi(); });
async function loadKhoa() {
  KHOA = await fetch('data/xuat_excel.json?t=' + Date.now(), {cache: 'no-store'}).then((r) => r.ok ? r.json() : null).catch(() => null);
  $('nut-excel').hidden = !KHOA;
}
$('nut-excel').addEventListener('click', async () => {
  set('excel-msg', 'Đang lấy bản mới nhất…');
  if (await banMoi()) return;
  await Promise.all([loadKhoa(), loadCD()]);
  if (!KHOA || !CD) { set('excel-msg', 'Mạng chập chờn, chưa lấy đủ số VOR17. Anh bấm lại giúp em.'); $('nut-excel').hidden = false; return; }
  set('excel-msg', ''); $('o-khoa').hidden = false; $('mk-excel').focus();
});
$('huy-khoa').addEventListener('click', () => { $('mk-excel').value = ''; $('o-khoa').hidden = true; set('excel-msg', ''); });
$('o-khoa').addEventListener('submit', async (e) => {
  e.preventDefault();
  const o = $('mk-excel'), n = $('mo-khoa');
  if (!o.value) return;
  n.disabled = true; set('excel-msg', 'Đang kiểm tra mật khẩu…');
  let ok = false, loi = false;
  try { ok = await moKhoa(o.value); } catch (err) { loi = true; console.error(err); }
  n.disabled = false; o.value = '';
  if (ok) { $('o-khoa').hidden = true; try { XUAT(); } finally { XUAT = null; NV = {}; for (const ds of [D && D.channels, TG && TG.pg, OCS && OCS.pg, NDD && NDD.kenh]) for (const r of ds || []) { delete r.ma; delete r.shop; } } }   // xuất xong khóa lại, lần sau hỏi lại mật khẩu
  else { set('excel-msg', loi ? 'Trình duyệt này chưa mở được, thử Chrome hoặc Safari mới.' : 'Mật khẩu chưa đúng.'); o.focus(); }
});
loadKhoa();
const _render = render;
render = function () { _render(); renderND(); renderOCS(); renderTG(); renderCD(); showTab(TAB, false); };
loadND(); loadOCS(); loadTG(); loadCD();
showTab(TAB, false);
load(false);
})();
