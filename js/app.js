/* Sổ hạnh kiểm 11A3 – giao diện và cách tính điểm */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n, d = 1) => (Math.round(n * 10 ** d) / 10 ** d).toLocaleString('vi-VN');
  const signed = n => n > 0 ? '+' + fmt(n) : n < 0 ? '−' + fmt(-n) : '0';
  const pad = n => String(n).padStart(2, '0');
  const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const dmy = iso => iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '';
  const dm = iso => iso.slice(8, 10) + '/' + iso.slice(5, 7);
  const TEAM_COLORS = ['var(--t1)', 'var(--t2)', 'var(--t3)', 'var(--t4)', '#8b5cf6', '#64748b'];
  const tc = t => TEAM_COLORS[(t - 1) % TEAM_COLORS.length];
  const ROLE = { admin: 'Quản trị (GVCN)', editor: 'Nhập liệu (cán bộ lớp)', viewer: 'Chỉ xem' };

  const S = { meta: null, logs: [], view: 'dashboard', month: null, picked: new Set(), entryType: 'v', setTab: 'params',
    sort: { key: 'stt', dir: 1 }, f: { team: '', q: '', type: '' } };

  /* ================================================== TÍNH ĐIỂM */
  const set = () => S.meta.settings;
  const cat = () => Object.fromEntries(S.meta.catalog.map(c => [c.code, c]));
  const students = () => S.meta.students.filter(s => s.active !== false);
  const stuMap = () => Object.fromEntries(S.meta.students.map(s => [s.id, s]));
  const teams = () => Array.from({ length: set().teams || 4 }, (_, i) => i + 1);
  const ym = iso => iso.slice(0, 7);
  const curYM = () => todayISO().slice(0, 7);
  const schoolMonths = () => {
    const y = +set().startYear || 2026, out = [];
    for (let m = 9; m <= 12; m++) out.push(`${y}-${pad(m)}`);
    for (let m = 1; m <= 5; m++) out.push(`${y + 1}-${pad(m)}`);
    return out;
  };
  const monthName = k => `Tháng ${+k.slice(5)}/${k.slice(0, 4)}`;
  const monthShort = k => 'T' + +k.slice(5);
  const elapsedMonths = () => schoolMonths().filter(k => k <= curYM());

  function logPts(l, C = cat()) {
    if (l.kind === 'team') return +l.pts || 0;
    return ((C[l.code] && C[l.code].points) || 0) * (+l.count || 1);
  }
  function rankOf(score) {
    const st = set();
    if (score >= st.good) return { key: 'good', label: 'Tốt' };
    if (score >= st.fair) return { key: 'fair', label: 'Khá' };
    if (score >= st.pass) return { key: 'pass', label: 'Đạt' };
    return { key: 'fail', label: 'Chưa đạt' };
  }
  const badge = score => { const r = rankOf(score); return `<span class="badge b-${r.key}">${r.label}</span>`; };

  function monthStats(k) {
    const st = set(), C = cat(), res = {};
    students().forEach((s, i) => res[s.id] = { s, stt: i + 1, minus: 0, plus: 0, nV: 0, nG: 0, logs: [] });
    S.logs.forEach(l => {
      if (l.kind === 'team' || ym(l.date) !== k || !res[l.sid]) return;
      const r = res[l.sid], p = logPts(l, C), n = +l.count || 1;
      if (p < 0) { r.minus -= p; r.nV += n; } else if (p > 0) { r.plus += p; r.nG += n; }
      r.logs.push(l);
    });
    Object.values(res).forEach(r => {
      r.plusUsed = Math.min(r.plus, +st.bonusCap);
      r.score = Math.max(+st.minScore, Math.min(+st.base + +st.bonusCap, +st.base + r.plusUsed - r.minus));
      r.rank = rankOf(r.score);
    });
    return res;
  }

  function teamStats(k, ms = monthStats(k)) {
    const st = set(), out = teams().map(t => ({ t, members: [], minus: 0, plus: 0, adj: 0, nV: 0, adjLogs: [] }));
    Object.values(ms).forEach(r => {
      const T = out[r.s.team - 1]; if (!T) return;
      T.members.push(r); T.minus += r.minus; T.plus += r.plus; T.nV += r.nV;
    });
    S.logs.forEach(l => {
      if (l.kind !== 'team' || ym(l.date) !== k) return;
      const T = out[l.team - 1]; if (T) { T.adj += +l.pts || 0; T.adjLogs.push(l); }
    });
    out.forEach(T => {
      T.score = +st.teamBase - T.minus + (st.teamBonus ? T.plus : 0) + T.adj;
      T.avg = T.members.length ? T.members.reduce((a, r) => a + r.score, 0) / T.members.length : 0;
    });
    const sorted = [...out].sort((a, b) => b.score - a.score);
    out.forEach(T => T.rank = 1 + sorted.filter(x => x.score > T.score).length);
    return out;
  }

  const RANK_NAME = ['Nhất', 'Nhì', 'Ba', 'Tư', 'Năm', 'Sáu'];
  // xếp hạng theo điểm (bằng điểm thì đồng hạng)
  const ranksOf = vals => vals.map(v => 1 + vals.filter(x => x > v).length);
  const rankTag = r => `<span class="rk rk${r}">${RANK_NAME[r - 1] || r}</span>`;
  const weekOf = iso => Math.floor((new Date(iso) - new Date(set().week1)) / 864e5 / 7) + 1;
  const weekMonday = w => { const d = new Date(set().week1); d.setDate(d.getDate() + (w - 1) * 7); return d.toISOString().slice(0, 10); };
  // Thi đua tổ theo tuần: điểm tuần = tổng điểm bị trừ (và cộng nếu bật) của tổ trong tuần
  function weekTeamStats(w) {
    const C = cat(), SM = stuMap(), st = set();
    const out = teams().map(t => ({ t, pts: 0, minus: 0, plus: 0, adj: 0, nV: 0 }));
    S.logs.forEach(l => {
      if (weekOf(l.date) !== w) return;
      if (l.kind === 'team') { const T = out[l.team - 1]; if (T) { T.adj += +l.pts || 0; T.pts += +l.pts || 0; } return; }
      const s = SM[l.sid]; if (!s || s.active === false) return;
      const T = out[s.team - 1]; if (!T) return;
      const p = logPts(l, C);
      if (p < 0) { T.minus -= p; T.pts += p; T.nV += +l.count || 1; }
      else if (p > 0) { T.plus += p; if (st.teamBonus) T.pts += p; }
    });
    const rk = ranksOf(out.map(T => T.pts));
    out.forEach((T, i) => T.rank = rk[i]);
    // tổ thấp điểm nhất phải trực nhật tuần sau; bằng điểm thì tổ nhiều lượt vi phạm hơn trực
    const low = Math.min(...out.map(T => T.pts));
    let duty = out.filter(T => T.pts === low);
    if (duty.length > 1) { const mx = Math.max(...duty.map(T => T.nV)); duty = duty.filter(T => T.nV === mx); }
    const allZero = out.every(T => T.pts === out[0].pts && T.nV === out[0].nV);
    return { w, teams: out, duty: allZero ? [] : duty, tie: !allZero && duty.length > 1 };
  }
  const weekRange = w => { const a = weekMonday(w), d = new Date(a); d.setDate(d.getDate() + 6); return dm(a) + ' – ' + dm(d.toISOString().slice(0, 10)); };
  function weeksOfMonth(k) {
    const [y, m] = k.split('-').map(Number), last = new Date(y, m, 0).getDate(), ws = new Set();
    for (let d = 1; d <= last; d++) { const w = weekOf(`${k}-${pad(d)}`); if (w >= 1) ws.add(w); }
    return [...ws];
  }

  /* ================================================== TIỆN ÍCH UI */
  function toast(msg, err) {
    const t = $('#toast'); t.textContent = msg; t.className = 'toast show' + (err ? ' err' : '');
    clearTimeout(t._h); t._h = setTimeout(() => t.className = 'toast', 2600);
  }
  function modal(html) { $('#modal-body').innerHTML = html; $('#modal').classList.remove('hidden'); }
  function closeModal() { $('#modal').classList.add('hidden'); }
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal' || e.target.closest('[data-close]')) closeModal(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
  const canEdit = () => ['admin', 'editor'].includes(Store.user?.role);
  const isAdmin = () => Store.user?.role === 'admin';
  async function run(fn, okMsg) {
    try { await fn(); if (okMsg) toast(okMsg); } catch (e) { console.error(e); toast(e.message || 'Có lỗi xảy ra', true); }
  }
  function monthSelect(id = 'month-sel') {
    return `<select id="${id}">${schoolMonths().map(k => `<option value="${k}" ${k === S.month ? 'selected' : ''}>${monthName(k)}</option>`).join('')}</select>`;
  }
  function teamSelect(id, val, all = 'Tất cả tổ') {
    return `<select id="${id}">${all ? `<option value="">${all}</option>` : ''}${teams().map(t => `<option value="${t}" ${+val === t ? 'selected' : ''}>Tổ ${t}</option>`).join('')}</select>`;
  }
  const teamTag = t => `<span class="team-dot" style="--tc:${tc(t)}">Tổ ${t}</span>`;
  function typeChip(p, code) {
    if (code === 'N00' || p === 0) return '<span class="chip-type chip-n">Ghi chú</span>';
    return p < 0 ? '<span class="chip-type chip-v">Vi phạm</span>' : '<span class="chip-type chip-t">Việc tốt</span>';
  }
  function downloadCSV(name, rows) {
    const csv = '﻿' + rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function bindMonth() {
    const el = $('#month-sel'); if (el) el.onchange = () => { S.month = el.value; render(); };
  }

  /* ================================================== TỔNG QUAN */
  function viewDashboard() {
    const k = S.month, ms = monthStats(k), rows = Object.values(ms), ts = teamStats(k, ms);
    const prevK = schoolMonths()[schoolMonths().indexOf(k) - 1];
    const prevV = prevK ? Object.values(monthStats(prevK)).reduce((a, r) => a + r.nV, 0) : null;
    const n = rows.length, avg = n ? rows.reduce((a, r) => a + r.score, 0) / n : 0;
    const nV = rows.reduce((a, r) => a + r.nV, 0), nG = rows.reduce((a, r) => a + r.nG, 0);
    const cnt = { good: 0, fair: 0, pass: 0, fail: 0 }; rows.forEach(r => cnt[r.rank.key]++);
    const C = cat(), byCode = {};
    S.logs.forEach(l => { if (l.kind !== 'team' && ym(l.date) === k && logPts(l, C) < 0) byCode[l.code] = (byCode[l.code] || 0) + (+l.count || 1); });
    const topCodes = Object.entries(byCode).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const maxCode = topCodes[0]?.[1] || 1;
    const low = [...rows].filter(r => r.minus > 0).sort((a, b) => a.score - b.score).slice(0, 8);
    const SM = stuMap();
    const recent = S.logs.filter(l => ym(l.date) === k).sort((a, b) => (b.date + (b.at || 0)).localeCompare(a.date + (a.at || 0))).slice(0, 8);
    const sortedT = [...ts].sort((a, b) => a.rank - b.rank);
    const tb = +set().teamBase;
    const delta = prevV === null ? '' : nV - prevV;
    const curW = Math.max(1, weekOf(todayISO()));
    if (!S.week || S.week > curW) S.week = Math.max(1, curW - 1); // mặc định: tuần vừa xong, quyết định tổ trực tuần này
    const W = weekTeamStats(S.week), wSorted = [...W.teams].sort((a, b) => a.rank - b.rank || a.t - b.t);
    const live = S.week === curW;
    const dutyNames = W.duty.map(T => 'Tổ ' + T.t).join(' và ');
    const histW = Array.from({ length: Math.min(curW, 8) }, (_, i) => curW - i).filter(w => w >= 1).map(weekTeamStats);
    return `
    <div class="page-head">
      <div><h2>Tổng quan ${monthName(k).toLowerCase()}</h2><p>Lớp ${esc(S.meta.cls)} · ${n} học sinh · ${teams().length} tổ</p></div>
      <div class="toolbar">${monthSelect()}</div>
    </div>
    <div class="grid g4">
      <div class="card kpi"><div class="lbl">Điểm trung bình lớp</div><div class="val">${fmt(avg)}</div><div class="sub">trên ${set().base} điểm nền</div></div>
      <div class="card kpi"><div class="lbl">Lượt vi phạm</div><div class="val" style="color:var(--danger)">${nV}</div>
        <div class="sub">${delta === '' ? '&nbsp;' : (delta > 0 ? `tăng ${delta}` : delta < 0 ? `giảm ${-delta}` : 'bằng') + ' so với tháng trước'}</div></div>
      <div class="card kpi"><div class="lbl">Lượt việc tốt</div><div class="val" style="color:var(--ok)">${nG}</div><div class="sub">được ghi nhận</div></div>
      <div class="card kpi"><div class="lbl">Hạnh kiểm Tốt</div><div class="val">${cnt.good}<span class="muted" style="font-size:16px">/${n}</span></div><div class="sub">${cnt.fail ? cnt.fail + ' em chưa đạt' : 'không em nào chưa đạt'}</div></div>
    </div>
    <div class="card mt">
        <div class="card-head"><h3>Thi đua tổ theo tuần · tổ thấp điểm nhất trực nhật tuần sau</h3>
          <select id="week-sel" style="width:auto">${Array.from({ length: curW }, (_, i) => curW - i).map(w => `<option value="${w}" ${w === S.week ? 'selected' : ''}>Tuần ${w} (${weekRange(w)})${w === curW ? ' · tuần này' : ''}</option>`).join('')}</select></div>
        <div class="grid g2"><div>
        <div class="duty ${W.duty.length ? '' : 'none'}">
          ${W.duty.length ? `<div class="duty-ic">🧹</div><div><div class="duty-t">${dutyNames} ${live ? 'đang thấp điểm nhất' : 'thấp điểm nhất'} → ${live ? 'dự kiến ' : ''}trực nhật tuần ${S.week + 1}</div>
            <div class="duty-s">Tuần ${S.week + 1} bắt đầu ${dmy(weekMonday(S.week + 1))}.${W.tie ? ' Các tổ bằng điểm và bằng lượt vi phạm, GVCN chọn tổ trực.' : ''}${live ? ' Kết quả chốt khi hết tuần.' : ''}</div></div>`
          : `<div class="duty-ic">✨</div><div><div class="duty-t">Các tổ đang bằng điểm</div><div class="duty-s">Chưa xác định tổ trực nhật tuần ${S.week + 1}.</div></div>`}
        </div>
        <div class="table-wrap mt"><table><thead><tr><th>Hạng</th><th>Tổ</th><th class="num">Bị trừ</th>${set().teamBonus ? '<th class="num">Cộng</th>' : ''}<th class="num">Điểm tổ</th><th class="num">Lượt VP</th><th class="num">Điểm tuần</th><th></th></tr></thead>
        <tbody>${wSorted.map(T => `<tr><td>${rankTag(T.rank)}</td><td>${teamTag(T.t)}</td><td class="num neg">${T.minus ? '−' + fmt(T.minus) : '0'}</td>
          ${set().teamBonus ? `<td class="num pos">${T.plus ? '+' + fmt(T.plus) : '0'}</td>` : ''}<td class="num">${T.adj ? signed(T.adj) : '0'}</td><td class="num">${T.nV}</td>
          <td class="num score ${T.pts < 0 ? 'neg' : ''}">${signed(T.pts)}</td><td>${W.duty.includes(T) ? '<span class="badge b-fail">Trực nhật</span>' : ''}</td></tr>`).join('')}</tbody></table></div>
        </div><div>
        <h3>Lịch trực nhật</h3>
        <div class="table-wrap"><table><thead><tr><th>Tuần thi đua</th><th>Tổ thấp nhất</th><th>Trực nhật</th></tr></thead><tbody>
          ${histW.map(x => `<tr ${x.w === curW ? 'style="background:var(--primary-soft)"' : ''}><td>Tuần ${x.w} <span class="muted">(${weekRange(x.w)})</span></td>
            <td>${x.duty.length ? x.duty.map(T => teamTag(T.t) + ` <span class="muted">${signed(T.pts)}</span>`).join(', ') : '<span class="muted">—</span>'}</td>
            <td>Tuần ${x.w + 1} <span class="muted">từ ${dm(weekMonday(x.w + 1))}</span>${x.w === curW ? ' <span class="muted">(dự kiến)</span>' : ''}</td></tr>`).join('')}
        </tbody></table></div>
      </div></div>
    </div>
    <div class="grid g2 mt">
      <div class="card">
        <div class="card-head"><h3>Thi đua tổ ${monthName(k).toLowerCase()}</h3><button class="btn sm" data-go="teams">Xem chi tiết →</button></div>
        ${sortedT.map(T => `
          <div class="hbar-row"><span class="nm">${T.rank}. ${teamTag(T.t)}</span>
          <div class="bar"><span style="width:${Math.max(2, Math.min(100, T.score / tb * 100))}%;background:${tc(T.t)}"></span></div>
          <span class="v">${fmt(T.score)}</span></div>`).join('')}
        <p class="note mt">Mỗi tổ bắt đầu tháng với ${fmt(tb)} điểm, bị trừ khi thành viên vi phạm${set().teamBonus ? ', được cộng khi thành viên có việc tốt' : ''}.</p>
      </div>
      <div class="card">
        <h3>Xếp loại hạnh kiểm</h3>
        <div class="dist mt">${['good', 'fair', 'pass', 'fail'].map(x => cnt[x] ? `<span style="width:${cnt[x] / n * 100}%;background:var(--${x})"></span>` : '').join('')}</div>
        <div class="legend">
          <span><i style="background:var(--good)"></i>Tốt (từ ${set().good}): <b>${cnt.good}</b></span>
          <span><i style="background:var(--fair)"></i>Khá (${set().fair}–dưới ${set().good}): <b>${cnt.fair}</b></span>
          <span><i style="background:var(--pass)"></i>Đạt (${set().pass}–dưới ${set().fair}): <b>${cnt.pass}</b></span>
          <span><i style="background:var(--fail)"></i>Chưa đạt (dưới ${set().pass}): <b>${cnt.fail}</b></span>
        </div>
        <h3 class="mt">Lỗi hay gặp nhất</h3>
        <div class="mt">${topCodes.length ? topCodes.map(([c, v]) => `
          <div class="hbar-row"><span class="nm" title="${esc(C[c]?.name)}">${esc(C[c]?.name || c)}</span>
          <div class="bar"><span style="width:${v / maxCode * 100}%;background:var(--danger)"></span></div><span class="v">${v}</span></div>`).join('')
          : '<p class="muted">Chưa có vi phạm nào trong tháng.</p>'}</div>
      </div>
    </div>
    <div class="grid g2 mt">
      <div class="card">
        <div class="card-head"><h3>Học sinh cần nhắc nhở</h3><button class="btn sm" data-go="students">Cả lớp →</button></div>
        ${low.length ? `<div class="table-wrap"><table><thead><tr><th>Họ và tên</th><th>Tổ</th><th class="num">Vi phạm</th><th class="num">Điểm</th><th></th></tr></thead><tbody>
          ${low.map(r => `<tr class="click" data-stu="${r.s.id}"><td>${esc(r.s.name)}</td><td>${teamTag(r.s.team)}</td><td class="num">${r.nV}</td><td class="num score">${fmt(r.score)}</td><td>${badge(r.score)}</td></tr>`).join('')}
        </tbody></table></div>` : '<p class="muted">Tháng này chưa có học sinh nào bị trừ điểm.</p>'}
      </div>
      <div class="card">
        <div class="card-head"><h3>Ghi nhận gần đây</h3>${canEdit() ? '<button class="btn sm primary" data-go="entry">+ Ghi nhận</button>' : ''}</div>
        ${recent.length ? `<div class="table-wrap"><table><tbody>${recent.map(l => {
          const p = logPts(l, C);
          return `<tr><td class="muted">${dm(l.date)}</td><td>${l.kind === 'team' ? teamTag(l.team) : esc(SM[l.sid]?.name || '?')}</td>
          <td>${esc(l.kind === 'team' ? (l.note || 'Điều chỉnh điểm tổ') : C[l.code]?.name || l.code)}${(+l.count || 1) > 1 ? ` ×${l.count}` : ''}</td>
          <td class="num ${p < 0 ? 'neg' : p > 0 ? 'pos' : ''}">${signed(p)}</td></tr>`;
        }).join('')}</tbody></table></div>` : '<p class="muted">Chưa có ghi nhận nào trong tháng.</p>'}
      </div>
    </div>`;
  }
  function bindDashboard() {
    bindMonth();
    const ws = $('#week-sel'); if (ws) ws.onchange = () => { S.week = +ws.value; render(); };
    $$('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
    $$('[data-stu]').forEach(r => r.onclick = () => studentModal(r.dataset.stu));
  }

  /* ================================================== GHI NHẬN */
  function catOptions(type, selected) {
    const items = S.meta.catalog.filter(c => type === 'v' ? c.points < 0 : type === 't' ? c.points > 0 : c.points === 0);
    const groups = [...new Set(items.map(c => c.group || 'Khác'))];
    return groups.map(g => `<optgroup label="${esc(g)}">${items.filter(c => (c.group || 'Khác') === g).map(c =>
      `<option value="${esc(c.code)}" ${c.code === selected ? 'selected' : ''}>${esc(c.code)} · ${esc(c.name)} (${signed(c.points)})</option>`).join('')}</optgroup>`).join('');
  }
  function viewEntry() {
    const list = students();
    return `
    <div class="page-head"><div><h2>Ghi nhận vi phạm và việc tốt</h2><p>Chọn nội dung, bấm tên các học sinh, rồi bấm Ghi nhận. Có thể chọn nhiều em cùng lúc.</p></div></div>
    <div class="card">
      <div class="card-head">
        <div class="type-switch" id="type-switch">
          <button data-t="v" class="v ${S.entryType === 'v' ? 'on' : ''}">Vi phạm</button>
          <button data-t="t" class="t ${S.entryType === 't' ? 'on' : ''}">Việc tốt</button>
          <button data-t="n" class="${S.entryType === 'n' ? 'on' : ''}">Ghi chú</button>
        </div>
        <span class="sel-summary" id="sel-summary"></span>
      </div>
      <div class="form-row">
        <label>Ngày<input type="date" id="e-date" value="${todayISO()}"></label>
        <label>Nội dung<select id="e-code">${catOptions(S.entryType)}</select></label>
        <label>Số lần<input type="number" id="e-count" min="1" max="20" value="1"></label>
      </div>
      <label class="mt">Ghi chú (không bắt buộc)<input id="e-note" placeholder="vd: trễ 10 phút tiết 1"></label>
      <div class="pick-grid mt">
        ${teams().map(t => `<div class="pick-team" style="--tc:${tc(t)}">
          <h4>Tổ ${t}<button data-all="${t}">chọn cả tổ</button></h4>
          <div class="pick">${list.filter(s => s.team === t).map(s => `<button data-pick="${s.id}" class="${S.picked.has(s.id) ? 'on' : ''}">${esc(s.name)}</button>`).join('')}</div>
        </div>`).join('')}
      </div>
      <div class="toolbar mt" style="justify-content:flex-end">
        <button class="btn" id="e-clear">Bỏ chọn</button>
        <button class="btn primary" id="e-save">Ghi nhận</button>
      </div>
    </div>
    <div class="card" id="log-card">${logTable()}</div>`;
  }
  function logTable() {
    const k = S.month, C = cat(), SM = stuMap(), f = S.f;
    const q = f.q.trim().toLowerCase();
    let L = S.logs.filter(l => ym(l.date) === k);
    if (f.team) L = L.filter(l => (l.kind === 'team' ? l.team : SM[l.sid]?.team) === +f.team);
    if (f.type) L = L.filter(l => { const p = logPts(l, C); return f.type === 'v' ? p < 0 : f.type === 't' ? p > 0 : p === 0; });
    if (q) L = L.filter(l => (SM[l.sid]?.name || '').toLowerCase().includes(q) || (C[l.code]?.name || '').toLowerCase().includes(q) || (l.note || '').toLowerCase().includes(q));
    L.sort((a, b) => (b.date + String(b.at || 0).padStart(15, '0')).localeCompare(a.date + String(a.at || 0).padStart(15, '0')));
    return `
      <div class="card-head"><h3>Nhật ký ${monthName(k).toLowerCase()} <span class="muted" style="font-weight:500">(${L.length} dòng)</span></h3>
        <div class="toolbar">${monthSelect()}${teamSelect('f-team', f.team)}
          <select id="f-type"><option value="">Mọi loại</option><option value="v" ${f.type === 'v' ? 'selected' : ''}>Vi phạm</option><option value="t" ${f.type === 't' ? 'selected' : ''}>Việc tốt</option><option value="n" ${f.type === 'n' ? 'selected' : ''}>Ghi chú</option></select>
          <input id="f-q" placeholder="Tìm tên, nội dung…" value="${esc(f.q)}">
        </div></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Ngày</th><th>Tuần</th><th>Học sinh / Tổ</th><th>Nội dung</th><th class="num">Số lần</th><th class="num">Điểm</th><th>Ghi chú</th><th>Người ghi</th>${canEdit() ? '<th></th>' : ''}</tr></thead>
        <tbody>${L.length ? L.map(l => {
          const p = logPts(l, C), team = l.kind === 'team';
          return `<tr>
            <td>${dmy(l.date)}</td><td class="muted">${weekOf(l.date)}</td>
            <td>${team ? teamTag(l.team) + ' <span class="muted">(cả tổ)</span>' : esc(SM[l.sid]?.name || '(đã xóa)') + ' <span class="muted">· T' + (SM[l.sid]?.team || '?') + '</span>'}</td>
            <td>${team ? '<span class="chip-type chip-n">Điểm tổ</span>' : typeChip(p, l.code) + ' ' + esc(C[l.code]?.name || l.code + ' (đã xóa khỏi danh mục)')}</td>
            <td class="num">${team ? '' : (+l.count || 1)}</td>
            <td class="num ${p < 0 ? 'neg' : p > 0 ? 'pos' : ''}">${signed(p)}</td>
            <td class="muted">${esc(l.note)}</td><td class="muted" style="font-size:13px">${esc(l.by || '')}</td>
            ${canEdit() ? `<td style="white-space:nowrap"><button class="icon-btn" data-edit="${l.id}" title="Sửa">✎</button><button class="icon-btn del" data-del="${l.id}" title="Xóa">🗑</button></td>` : ''}
          </tr>`;
        }).join('') : `<tr><td colspan="9" class="empty">Không có dòng nào.</td></tr>`}</tbody>
      </table></div>`;
  }
  function bindLogTable() {
    bindMonth();
    const re = () => { $('#log-card').innerHTML = logTable(); bindLogTable(); };
    $('#f-team').onchange = e => { S.f.team = e.target.value; re(); };
    $('#f-type').onchange = e => { S.f.type = e.target.value; re(); };
    $('#f-q').oninput = e => { S.f.q = e.target.value; clearTimeout(S._qh); S._qh = setTimeout(() => { re(); const i = $('#f-q'); i.focus(); i.setSelectionRange(99, 99); }, 250); };
    $$('[data-del]').forEach(b => b.onclick = () => {
      if (confirm('Xóa dòng ghi nhận này?')) run(() => Store.deleteLog(b.dataset.del), 'Đã xóa');
    });
    $$('[data-edit]').forEach(b => b.onclick = () => editLogModal(b.dataset.edit));
  }
  function bindEntry() {
    const summary = () => {
      const n = S.picked.size, c = cat()[$('#e-code').value], cnt = +$('#e-count').value || 1;
      $('#sel-summary').innerHTML = n ? `Đã chọn <b>${n}</b> học sinh${c ? ` · mỗi em ${signed(c.points * cnt)} điểm` : ''}` : 'Chưa chọn học sinh nào';
      $('#e-save').textContent = n ? `Ghi nhận cho ${n} học sinh` : 'Ghi nhận';
    };
    $$('#type-switch button').forEach(b => b.onclick = () => {
      S.entryType = b.dataset.t; $$('#type-switch button').forEach(x => x.classList.toggle('on', x === b));
      $('#e-code').innerHTML = catOptions(S.entryType); summary();
    });
    $$('[data-pick]').forEach(b => b.onclick = () => {
      const id = b.dataset.pick; S.picked.has(id) ? S.picked.delete(id) : S.picked.add(id);
      b.classList.toggle('on', S.picked.has(id)); summary();
    });
    $$('[data-all]').forEach(b => b.onclick = () => {
      const ids = students().filter(s => s.team === +b.dataset.all).map(s => s.id);
      const allOn = ids.every(id => S.picked.has(id));
      ids.forEach(id => allOn ? S.picked.delete(id) : S.picked.add(id));
      ids.forEach(id => $(`[data-pick="${id}"]`).classList.toggle('on', S.picked.has(id))); summary();
    });
    $('#e-code').onchange = summary; $('#e-count').oninput = summary;
    $('#e-clear').onclick = () => { S.picked.clear(); $$('[data-pick]').forEach(b => b.classList.remove('on')); summary(); };
    $('#e-save').onclick = () => {
      const date = $('#e-date').value, code = $('#e-code').value, count = Math.max(1, +$('#e-count').value || 1), note = $('#e-note').value.trim();
      if (!date) return toast('Chọn ngày', true);
      if (!code) return toast('Chọn nội dung', true);
      if (!S.picked.size) return toast('Bấm chọn ít nhất một học sinh', true);
      const arr = [...S.picked].map(sid => ({ kind: 'student', date, sid, code, count, note }));
      run(async () => {
        await Store.addLogs(arr);
        S.picked.clear(); S.month = ym(date);
        render(); $('#e-note') && ($('#e-note').value = '');
      }, `Đã ghi nhận ${arr.length} lượt`);
    };
    summary(); bindLogTable();
  }
  function editLogModal(id) {
    const l = S.logs.find(x => x.id === id); if (!l) return;
    const team = l.kind === 'team', p = logPts(l);
    modal(`<h2>Sửa ghi nhận</h2>
      <p class="muted">${team ? 'Điểm cộng/trừ trực tiếp cho tổ' : esc(stuMap()[l.sid]?.name)}</p>
      <div class="grid g2 mt">
        <label>Ngày<input type="date" id="m-date" value="${l.date}"></label>
        ${team ? `<label>Tổ${teamSelect('m-team', l.team, '')}</label>
          <label>Điểm (âm là trừ)<input type="number" id="m-pts" value="${l.pts}"></label>`
        : `<label>Số lần<input type="number" id="m-count" min="1" value="${l.count || 1}"></label>
          <label class="span2">Nội dung<select id="m-code">${catOptions(p < 0 ? 'v' : p > 0 ? 't' : 'n', l.code)}${catOptions(p < 0 ? 't' : 'v')}</select></label>`}
        <label class="span2">Ghi chú<input id="m-note" value="${esc(l.note)}"></label>
      </div>
      <div class="toolbar mt" style="justify-content:flex-end"><button class="btn" data-close>Hủy</button><button class="btn primary" id="m-save">Lưu</button></div>`);
    $('#m-save').onclick = () => {
      const patch = { date: $('#m-date').value, note: $('#m-note').value.trim() };
      if (team) { patch.team = +$('#m-team').value; patch.pts = +$('#m-pts').value || 0; }
      else { patch.count = Math.max(1, +$('#m-count').value || 1); patch.code = $('#m-code').value; }
      run(async () => { await Store.updateLog(id, patch); closeModal(); }, 'Đã lưu');
    };
  }

  /* ================================================== HỌC SINH */
  function viewStudents() {
    const k = S.month, f = S.f;
    let rows = Object.values(monthStats(k));
    if (f.team) rows = rows.filter(r => r.s.team === +f.team);
    const q = f.q.trim().toLowerCase(); if (q) rows = rows.filter(r => r.s.name.toLowerCase().includes(q));
    const { key, dir } = S.sort;
    const val = r => key === 'name' ? r.s.name.split(' ').pop() + r.s.name : key === 'team' ? r.s.team * 100 + r.stt : r[key];
    rows.sort((a, b) => { const x = val(a), y = val(b); return (x > y ? 1 : x < y ? -1 : 0) * dir; });
    const th = (k2, label, cls = '') => `<th class="sortable ${cls}" data-sort="${k2}">${label}${key === k2 ? (dir > 0 ? ' ▲' : ' ▼') : ''}</th>`;
    S._stuRows = rows;
    return `
    <div class="page-head">
      <div><h2>Điểm hạnh kiểm ${monthName(k).toLowerCase()}</h2><p>Điểm tháng = ${set().base} + điểm cộng (tính tối đa ${set().bonusCap}) − điểm trừ. Bấm vào tên để xem chi tiết.</p></div>
      <div class="toolbar">${monthSelect()}${teamSelect('f-team', f.team)}<input id="f-q" placeholder="Tìm tên…" value="${esc(f.q)}"><button class="btn" id="csv">Tải Excel (CSV)</button><button class="btn" onclick="print()">In</button></div>
    </div>
    <div class="card"><div class="table-wrap"><table>
      <thead><tr>${th('stt', 'STT')}${th('name', 'Họ và tên')}${th('team', 'Tổ')}${th('nV', 'Lượt vi phạm', 'num')}${th('minus', 'Điểm trừ', 'num')}${th('plus', 'Điểm cộng', 'num')}${th('score', 'Điểm tháng', 'num')}<th>Xếp loại</th><th style="width:140px"></th></tr></thead>
      <tbody>${rows.map(r => `<tr class="click" data-stu="${r.s.id}">
        <td class="muted">${r.stt}</td><td><b>${esc(r.s.name)}</b></td><td>${teamTag(r.s.team)}</td>
        <td class="num">${r.nV || ''}</td><td class="num ${r.minus ? 'neg' : ''}">${r.minus ? '−' + fmt(r.minus) : ''}</td>
        <td class="num ${r.plus ? 'pos' : ''}">${r.plus ? '+' + fmt(r.plus) + (r.plus > r.plusUsed ? ` <span class="muted" title="Chỉ tính tối đa ${set().bonusCap}">(tính ${r.plusUsed})</span>` : '') : ''}</td>
        <td class="num score">${fmt(r.score)}</td><td>${badge(r.score)}</td>
        <td><div class="bar"><span style="width:${Math.min(100, r.score)}%;background:var(--${r.rank.key})"></span></div></td>
      </tr>`).join('') || '<tr><td colspan="9" class="empty">Không có học sinh.</td></tr>'}</tbody>
    </table></div></div>`;
  }
  function bindStudents() {
    bindMonth();
    $('#f-team').onchange = e => { S.f.team = e.target.value; render(); };
    $('#f-q').oninput = e => { S.f.q = e.target.value; clearTimeout(S._qh); S._qh = setTimeout(() => { render(); const i = $('#f-q'); i.focus(); i.setSelectionRange(99, 99); }, 250); };
    $$('[data-sort]').forEach(t => t.onclick = () => {
      const k = t.dataset.sort; S.sort = { key: k, dir: S.sort.key === k ? -S.sort.dir : (['score', 'stt', 'name', 'team'].includes(k) ? 1 : -1) }; render();
    });
    $$('[data-stu]').forEach(r => r.onclick = () => studentModal(r.dataset.stu));
    $('#csv').onclick = () => downloadCSV(`hanh-kiem-11A3-${S.month}.csv`, [
      ['STT', 'Họ và tên', 'Tổ', 'Lượt vi phạm', 'Điểm trừ', 'Điểm cộng', 'Điểm tháng', 'Xếp loại'],
      ...S._stuRows.map(r => [r.stt, r.s.name, r.s.team, r.nV, r.minus, r.plus, r.score, r.rank.label])]);
  }
  function studentModal(sid) {
    const s = stuMap()[sid], C = cat(), months = schoolMonths();
    const scores = months.map(k => k <= curYM() ? monthStats(k)[sid] : null);
    const logs = S.logs.filter(l => l.sid === sid && l.kind !== 'team').sort((a, b) => b.date.localeCompare(a.date));
    modal(`<h2>${esc(s.name)}</h2><p class="muted">${teamTag(s.team)} · Lớp ${esc(S.meta.cls)}</p>
      <div class="table-wrap mt"><table><thead><tr>${months.map(k => `<th class="c">${monthShort(k)}</th>`).join('')}</tr></thead>
      <tbody><tr>${scores.map(r => `<td class="c">${r ? `<b>${fmt(r.score)}</b><br>${badge(r.score)}` : '<span class="muted">·</span>'}</td>`).join('')}</tr></tbody></table></div>
      <h3 class="mt">Các lần ghi nhận (${logs.length})</h3>
      <div class="table-wrap"><table><tbody>${logs.map(l => {
        const p = logPts(l, C);
        return `<tr><td class="muted">${dmy(l.date)}</td><td>${typeChip(p, l.code)} ${esc(C[l.code]?.name || l.code)}${(+l.count || 1) > 1 ? ' ×' + l.count : ''}</td><td class="muted">${esc(l.note)}</td><td class="num ${p < 0 ? 'neg' : p > 0 ? 'pos' : ''}">${signed(p)}</td></tr>`;
      }).join('') || '<tr><td class="empty">Chưa có ghi nhận nào. Rất tốt!</td></tr>'}</tbody></table></div>`);
  }

  /* ================================================== THI ĐUA TỔ */
  function viewTeams() {
    const k = S.month, ms = monthStats(k), ts = teamStats(k, ms), tb = +set().teamBase;
    const sorted = [...ts].sort((a, b) => a.rank - b.rank);
    const podiumOrder = [sorted[1], sorted[0], sorted[2], sorted[3]].filter(Boolean);
    const heights = { 1: 120, 2: 90, 3: 65, 4: 42 };
    const topScore = sorted[0].score;
    const weeks = weeksOfMonth(k), C = cat(), SM = stuMap();
    const weekly = weeks.map(w => {
      const per = teams().map(() => 0);
      S.logs.forEach(l => {
        if (ym(l.date) !== k || weekOf(l.date) !== w) return;
        if (l.kind === 'team') { per[l.team - 1] += +l.pts || 0; return; }
        const s = SM[l.sid]; if (!s || s.active === false) return;
        const p = logPts(l, C); if (p < 0 || set().teamBonus) per[s.team - 1] += p;
      });
      return { w, per, rk: ranksOf(per) };
    });
    const mList = elapsedMonths().length ? elapsedMonths() : [schoolMonths()[0]];
    const hist = mList.map(m => ({ m, ts: teamStats(m) }));
    const totals = teams().map(t => hist.reduce((a, h) => a + h.ts[t - 1].score, 0));
    const totalRk = ranksOf(totals);
    const wins = teams().map(t => hist.filter(h => h.ts[t - 1].rank === 1 && h.ts.some(T => T.rank !== 1)).length);
    const adj = ts.flatMap(T => T.adjLogs).sort((a, b) => b.date.localeCompare(a.date));
    return `
    <div class="page-head">
      <div><h2>Thi đua 4 tổ · ${monthName(k).toLowerCase()}</h2><p>Mỗi tổ có ${fmt(tb)} điểm đầu tháng; điểm được làm mới vào ngày 1 hằng tháng.</p></div>
      <div class="toolbar">${monthSelect()}<button class="btn" onclick="print()">In</button></div>
    </div>
    <div class="grid g2">
      <div class="card"><h3>Bục xếp hạng ${monthName(k).toLowerCase()}</h3><div class="podium">${podiumOrder.map(T => `
        <div class="p"><div class="nm" style="color:${tc(T.t)}">Tổ ${T.t}</div><div class="sc">${fmt(T.score)} điểm</div>
        <div class="blk" style="height:${heights[T.rank] || 42}px;background:${tc(T.t)}">${T.rank}</div>
        <div class="pl">Hạng ${RANK_NAME[T.rank - 1]}</div></div>`).join('')}
      </div></div>
      <div class="card"><h3>Bảng xếp hạng ${monthName(k).toLowerCase()}</h3>
        <div class="table-wrap mt"><table><thead><tr><th>Hạng</th><th>Tổ</th><th class="num">Điểm</th><th class="num">Bị trừ</th>${set().teamBonus ? '<th class="num">Cộng</th>' : ''}<th class="num">Điểm tổ</th><th class="num">Lượt VP</th><th class="num">Kém tổ nhất</th></tr></thead>
        <tbody>${sorted.map(T => `<tr class="click" data-team="${T.t}"><td>${rankTag(T.rank)}</td><td>${teamTag(T.t)}</td><td class="num score">${fmt(T.score)}</td>
          <td class="num neg">${T.minus ? '−' + fmt(T.minus) : '0'}</td>${set().teamBonus ? `<td class="num pos">${T.plus ? '+' + fmt(T.plus) : '0'}</td>` : ''}
          <td class="num ${T.adj < 0 ? 'neg' : T.adj > 0 ? 'pos' : ''}">${T.adj ? signed(T.adj) : '0'}</td><td class="num">${T.nV}</td>
          <td class="num muted">${T.score === topScore ? '—' : '−' + fmt(topScore - T.score)}</td></tr>`).join('')}</tbody></table></div>
        ${new Set(sorted.map(T => T.rank)).size < sorted.length ? '<p class="note mt">Các tổ bằng điểm nhau được xếp đồng hạng.</p>' : ''}
      </div>
    </div>
    <div class="grid g4 teams4 mt">${ts.map(T => {
      const worst = [...T.members].filter(r => r.minus).sort((a, b) => b.minus - a.minus).slice(0, 3);
      return `<div class="card team-card" style="--tc:${tc(T.t)}">
        <div class="rank r${T.rank}">${T.rank}</div>
        <h3>Tổ ${T.t}</h3>
        <div class="big">${fmt(T.score)}<small> / ${fmt(tb)}</small></div>
        <div class="bar"><span style="width:${Math.max(0, Math.min(100, T.score / tb * 100))}%;background:${tc(T.t)}"></span></div>
        <div class="meta"><span>Sĩ số <b>${T.members.length}</b></span><span>Lượt vi phạm <b>${T.nV}</b></span></div>
        <div class="meta"><span>Bị trừ <b class="neg">−${fmt(T.minus)}</b></span>${set().teamBonus ? `<span>Cộng <b class="pos">+${fmt(T.plus)}</b></span>` : ''}${T.adj ? `<span>Điểm tổ <b class="${T.adj < 0 ? 'neg' : 'pos'}">${signed(T.adj)}</b></span>` : ''}</div>
        <div class="meta"><span>TB hạnh kiểm thành viên <b>${fmt(T.avg)}</b></span></div>
        ${worst.length ? `<p class="muted" style="font-size:12.5px;margin:10px 0 0">Trừ nhiều nhất: ${worst.map(r => `${esc(r.s.name.split(' ').slice(-2).join(' '))} (−${fmt(r.minus)})`).join(', ')}</p>` : ''}
        <button class="btn sm mt" data-team="${T.t}">Xem thành viên</button>
      </div>`;
    }).join('')}</div>
    <div class="grid g2 mt">
      <div class="card">
        <h3>Diễn biến theo tuần</h3><p class="muted" style="font-size:13px;margin:4px 0 12px">Số điểm mỗi tổ bị trừ${set().teamBonus ? ' / được cộng' : ''} trong từng tuần của tháng.</p>
        <div class="table-wrap"><table><thead><tr><th>Tuần</th><th>Từ ngày</th>${teams().map(t => `<th class="num">${teamTag(t)}</th>`).join('')}</tr></thead>
        <tbody>${weekly.map(r => `<tr><td>Tuần ${r.w}</td><td class="muted">${dm(weekMonday(r.w))}</td>${r.per.map((v, i) =>
          `<td class="num"><span class="${v < 0 ? 'neg' : v > 0 ? 'pos' : ''}">${v ? signed(v) : '0'}</span> ${rankTag(r.rk[i])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      </div>
      <div class="card">
        <h3>Xếp hạng các tháng</h3><p class="muted" style="font-size:13px;margin:4px 0 12px">Điểm và hạng của từng tổ mỗi tháng (trên ${fmt(tb)}). Xếp hạng chung tính theo tổng điểm các tháng.</p>
        <div class="table-wrap"><table><thead><tr><th>Tháng</th>${teams().map(t => `<th class="num">${teamTag(t)}</th>`).join('')}</tr></thead>
        <tbody>${hist.map(h => `<tr ${h.m === k ? 'style="background:var(--primary-soft)"' : ''}><td>${monthName(h.m)}</td>${h.ts.map(T =>
          `<td class="num" ${T.rank === 1 ? 'style="font-weight:800"' : ''}>${fmt(T.score)} ${rankTag(T.rank)}</td>`).join('')}</tr>`).join('')}
        <tr class="sum"><td><b>Tổng điểm</b></td>${totals.map(v => `<td class="num"><b>${fmt(v)}</b></td>`).join('')}</tr>
        <tr class="sum"><td><b>Số lần nhất</b></td>${wins.map(v => `<td class="num"><b>${v}</b></td>`).join('')}</tr>
        <tr class="sum"><td><b>Xếp hạng chung</b></td>${totalRk.map(r => `<td class="num">${rankTag(r)}</td>`).join('')}</tr>
        </tbody></table></div>
      </div>
    </div>
    <div class="card mt">
      <div class="card-head"><h3>Cộng / trừ điểm trực tiếp cho tổ</h3><span class="muted" style="font-size:13px">vd: tổ trực nhật bẩn, tổ làm tốt phong trào</span></div>
      ${canEdit() ? `<div class="inline-form">
        <label>Ngày<input type="date" id="a-date" value="${todayISO()}"></label>
        <label>Tổ${teamSelect('a-team', 1, '')}</label>
        <label>Điểm (âm là trừ)<input type="number" id="a-pts" placeholder="vd: -10 hoặc 20"></label>
        <label style="grid-column:span 2">Lý do<input id="a-note" placeholder="vd: Trực nhật không sạch"></label>
        <button class="btn primary" id="a-save">Lưu</button>
      </div>` : ''}
      <div class="table-wrap mt"><table><tbody>${adj.map(l => `<tr><td class="muted">${dmy(l.date)}</td><td>${teamTag(l.team)}</td><td>${esc(l.note)}</td>
        <td class="num ${l.pts < 0 ? 'neg' : 'pos'}">${signed(+l.pts)}</td><td class="muted" style="font-size:13px">${esc(l.by || '')}</td>
        ${canEdit() ? `<td style="white-space:nowrap"><button class="icon-btn" data-edit="${l.id}">✎</button><button class="icon-btn del" data-del="${l.id}">🗑</button></td>` : ''}</tr>`).join('')
        || '<tr><td class="empty">Tháng này chưa có điều chỉnh điểm tổ.</td></tr>'}</tbody></table></div>
    </div>`;
  }
  function bindTeams() {
    bindMonth();
    $$('[data-team]').forEach(b => b.onclick = () => teamModal(+b.dataset.team));
    $$('[data-del]').forEach(b => b.onclick = () => { if (confirm('Xóa điều chỉnh này?')) run(() => Store.deleteLog(b.dataset.del), 'Đã xóa'); });
    $$('[data-edit]').forEach(b => b.onclick = () => editLogModal(b.dataset.edit));
    const s = $('#a-save'); if (s) s.onclick = () => {
      const date = $('#a-date').value, team = +$('#a-team').value, pts = +$('#a-pts').value, note = $('#a-note').value.trim();
      if (!date || !pts) return toast('Nhập ngày và số điểm (khác 0)', true);
      if (!note) return toast('Ghi lý do', true);
      run(async () => { await Store.addLogs([{ kind: 'team', date, team, pts, note }]); S.month = ym(date); render(); }, 'Đã lưu điểm tổ');
    };
  }
  function teamModal(t) {
    const ts = teamStats(S.month)[t - 1];
    const rows = [...ts.members].sort((a, b) => b.minus - a.minus || a.stt - b.stt);
    modal(`<h2 style="color:${tc(t)}">Tổ ${t} · ${monthName(S.month)}</h2>
      <p class="muted">${fmt(set().teamBase)} − ${fmt(ts.minus)} (vi phạm)${set().teamBonus ? ` + ${fmt(ts.plus)} (việc tốt)` : ''}${ts.adj ? ` ${ts.adj < 0 ? '−' : '+'} ${fmt(Math.abs(ts.adj))} (điểm tổ)` : ''} = <b>${fmt(ts.score)}</b></p>
      <div class="table-wrap mt"><table><thead><tr><th>Họ và tên</th><th class="num">Vi phạm</th><th class="num">Trừ</th><th class="num">Cộng</th><th class="num">Điểm HS</th><th></th></tr></thead>
      <tbody>${rows.map(r => `<tr class="click" data-stu="${r.s.id}"><td>${esc(r.s.name)}</td><td class="num">${r.nV || ''}</td><td class="num neg">${r.minus ? '−' + fmt(r.minus) : ''}</td><td class="num pos">${r.plus ? '+' + fmt(r.plus) : ''}</td><td class="num score">${fmt(r.score)}</td><td>${badge(r.score)}</td></tr>`).join('')}</tbody></table></div>`);
    $$('#modal [data-stu]').forEach(r => r.onclick = () => studentModal(r.dataset.stu));
  }

  /* ================================================== VIỆC TỐT & NỘI QUY */
  function viewRules() {
    const st = set(), k = S.month, C = cat(), SM = stuMap();
    const good = S.meta.catalog.filter(c => c.points > 0).sort((a, b) => b.points - a.points || a.code.localeCompare(b.code));
    const bad = S.meta.catalog.filter(c => c.points < 0).sort((a, b) => a.points - b.points || a.code.localeCompare(b.code));
    const byGroup = list => [...new Set(list.map(c => c.group || 'Khác'))].map(g => ({ g, items: list.filter(c => (c.group || 'Khác') === g) }));
    // vinh danh: học sinh có nhiều điểm việc tốt nhất trong tháng
    const ms = Object.values(monthStats(k)).filter(r => r.plus > 0).sort((a, b) => b.plus - a.plus || b.nG - a.nG).slice(0, 10);
    const used = {}; S.logs.forEach(l => { if (l.kind !== 'team' && ym(l.date) === k && logPts(l, C) > 0) used[l.code] = (used[l.code] || 0) + (+l.count || 1); });
    const recentGood = S.logs.filter(l => l.kind !== 'team' && ym(l.date) === k && logPts(l, C) > 0).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
    const list = (groups, cls) => groups.map(({ g, items }) => `
      <tr class="sum"><td colspan="3"><b>${esc(g)}</b></td></tr>
      ${items.map(c => `<tr><td class="muted" style="width:60px">${esc(c.code)}</td><td>${esc(c.name)}${used[c.code] ? ` <span class="muted" style="font-size:12.5px">· ${used[c.code]} lượt tháng này</span>` : ''}</td>
        <td class="num ${cls}" style="width:90px;font-weight:800">${signed(c.points)}</td></tr>`).join('')}`).join('');
    return `
    <div class="page-head">
      <div><h2>Việc tốt được cộng điểm &amp; nội quy</h2><p>Bảng điểm áp dụng cho lớp ${esc(S.meta.cls)}. Làm việc tốt để được cộng điểm hạnh kiểm và giúp tổ thi đua.</p></div>
      <div class="toolbar">${monthSelect()}${isAdmin() ? '<button class="btn" id="edit-cat">Sửa danh mục</button>' : ''}<button class="btn" onclick="print()">In</button></div>
    </div>
    <div class="grid g3">
      <div class="card kpi"><div class="lbl">Điểm mỗi tháng</div><div class="val">${st.base}</div><div class="sub">mỗi học sinh, làm mới ngày 1 hằng tháng</div></div>
      <div class="card kpi"><div class="lbl">Cộng tối đa mỗi tháng</div><div class="val" style="color:var(--ok)">+${st.bonusCap}</div><div class="sub">điểm tháng cao nhất ${+st.base + +st.bonusCap}</div></div>
      <div class="card kpi"><div class="lbl">Xếp loại</div><div class="val" style="font-size:17px;line-height:1.7">Tốt ≥ ${st.good} · Khá ≥ ${st.fair}<br>Đạt ≥ ${st.pass} · Chưa đạt &lt; ${st.pass}</div></div>
    </div>
    <div class="grid g2 mt">
      <div class="card">
        <div class="card-head"><h3 style="color:var(--ok)">🌟 Việc tốt được cộng điểm</h3><span class="muted">${good.length} mục</span></div>
        <div class="table-wrap"><table><tbody>${list(byGroup(good), 'pos') || '<tr><td class="empty">Chưa có mục việc tốt.</td></tr>'}</tbody></table></div>
        <p class="note mt">Việc tốt do giáo viên hoặc cán bộ lớp ghi nhận.${st.teamBonus ? ' Điểm việc tốt cũng được cộng vào điểm thi đua của tổ.' : ''}</p>
      </div>
      <div>
        <div class="card">
          <div class="card-head"><h3>🏅 Gương tốt ${monthName(k).toLowerCase()}</h3></div>
          ${ms.length ? `<div class="table-wrap"><table><thead><tr><th>#</th><th>Họ và tên</th><th>Tổ</th><th class="num">Lượt</th><th class="num">Điểm cộng</th></tr></thead><tbody>
            ${ms.map((r, i) => `<tr class="click" data-stu="${r.s.id}"><td>${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</td><td><b>${esc(r.s.name)}</b></td><td>${teamTag(r.s.team)}</td><td class="num">${r.nG}</td><td class="num pos">+${fmt(r.plus)}</td></tr>`).join('')}
          </tbody></table></div>` : '<p class="muted">Tháng này chưa có việc tốt nào được ghi nhận.</p>'}
        </div>
        <div class="card">
          <div class="card-head"><h3>Việc tốt mới ghi nhận</h3>${canEdit() ? '<button class="btn sm primary" id="add-good">+ Ghi nhận việc tốt</button>' : ''}</div>
          ${recentGood.length ? `<div class="table-wrap"><table><tbody>${recentGood.map(l => `<tr><td class="muted">${dm(l.date)}</td><td>${esc(SM[l.sid]?.name || '?')}</td><td>${esc(C[l.code]?.name || l.code)}${(+l.count || 1) > 1 ? ' ×' + l.count : ''}</td><td class="num pos">${signed(logPts(l, C))}</td></tr>`).join('')}</tbody></table></div>`
            : '<p class="muted">Chưa có.</p>'}
        </div>
      </div>
    </div>
    <div class="card mt">
      <div class="card-head"><h3 style="color:var(--danger)">Vi phạm bị trừ điểm</h3><span class="muted">${bad.length} mục · tổ cũng bị trừ số điểm tương ứng</span></div>
      <div class="table-wrap"><table><tbody>${list(byGroup(bad), 'neg')}</tbody></table></div>
    </div>`;
  }
  function bindRules() {
    bindMonth();
    $$('[data-stu]').forEach(r => r.onclick = () => studentModal(r.dataset.stu));
    const e = $('#edit-cat'); if (e) e.onclick = () => { S.setTab = 'catalog'; S._cat = null; go('settings'); };
    const a = $('#add-good'); if (a) a.onclick = () => { S.entryType = 't'; go('entry'); };
  }

  /* ================================================== HỌC KỲ */
  function viewTerms() {
    const months = schoolMonths(), hk1 = months.slice(0, 4), hk2 = months.slice(4), done = new Set(elapsedMonths());
    const stats = Object.fromEntries(months.filter(k => done.has(k)).map(k => [k, monthStats(k)]));
    const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
    const rows = students().map((s, i) => {
      const m = Object.fromEntries(months.map(k => [k, stats[k] ? stats[k][s.id].score : null]));
      const a1 = avg(hk1.filter(k => m[k] !== null).map(k => m[k])), a2 = avg(hk2.filter(k => m[k] !== null).map(k => m[k]));
      const yr = a2 === null ? null : avg([a1, a2]);
      return { s, stt: i + 1, m, a1, a2, yr };
    });
    S._termRows = rows;
    const cell = v => v === null ? '<td class="c muted">·</td>' : `<td class="num">${fmt(v)}</td>`;
    const res = v => v === null ? '<td class="c muted">·</td><td></td>' : `<td class="num score">${fmt(v)}</td><td>${badge(v)}</td>`;
    return `
    <div class="page-head">
      <div><h2>Tổng kết học kỳ và cả năm</h2><p>Điểm học kỳ = trung bình các tháng đã qua trong học kỳ. Cả năm = trung bình HK1 và HK2. Tháng chưa tới hiện dấu “·”.</p></div>
      <div class="toolbar"><button class="btn" id="csv">Tải Excel (CSV)</button><button class="btn" onclick="print()">In</button></div>
    </div>
    <div class="card"><div class="table-wrap"><table>
      <thead><tr><th>STT</th><th>Họ và tên</th><th>Tổ</th>${hk1.map(k => `<th class="num">${monthShort(k)}</th>`).join('')}<th class="num">HK1</th><th></th>
      ${hk2.map(k => `<th class="num">${monthShort(k)}</th>`).join('')}<th class="num">HK2</th><th></th><th class="num">Cả năm</th><th></th></tr></thead>
      <tbody>${rows.map(r => `<tr class="click" data-stu="${r.s.id}"><td class="muted">${r.stt}</td><td><b>${esc(r.s.name)}</b></td><td>${teamTag(r.s.team)}</td>
        ${hk1.map(k => cell(r.m[k])).join('')}${res(r.a1)}${hk2.map(k => cell(r.m[k])).join('')}${res(r.a2)}${res(r.yr)}</tr>`).join('')}</tbody>
    </table></div></div>`;
  }
  function bindTerms() {
    $$('[data-stu]').forEach(r => r.onclick = () => studentModal(r.dataset.stu));
    const months = schoolMonths(), r1 = v => v === null ? '' : Math.round(v * 10) / 10, lb = v => v === null ? '' : rankOf(v).label;
    $('#csv').onclick = () => downloadCSV('hanh-kiem-11A3-hoc-ky.csv', [
      ['STT', 'Họ và tên', 'Tổ', ...months.slice(0, 4).map(monthShort), 'Điểm HK1', 'Xếp loại HK1', ...months.slice(4).map(monthShort), 'Điểm HK2', 'Xếp loại HK2', 'Cả năm', 'Xếp loại cả năm'],
      ...S._termRows.map(r => [r.stt, r.s.name, r.s.team, ...months.slice(0, 4).map(k => r1(r.m[k])), r1(r.a1), lb(r.a1), ...months.slice(4).map(k => r1(r.m[k])), r1(r.a2), lb(r.a2), r1(r.yr), lb(r.yr)])]);
  }

  /* ================================================== CÀI ĐẶT */
  function viewSettings() {
    const tabs = { params: 'Cách tính điểm', catalog: 'Danh mục lỗi & việc tốt', class: 'Danh sách lớp', users: 'Tài khoản', data: 'Sao lưu dữ liệu' };
    return `<div class="page-head"><div><h2>Cài đặt</h2><p>Chỉ giáo viên chủ nhiệm (quản trị) thấy trang này.</p></div></div>
      <div class="settings-nav">${Object.entries(tabs).map(([k, v]) => `<button data-st="${k}" class="${S.setTab === k ? 'on' : ''}">${v}</button>`).join('')}</div>
      <div id="set-body">${({ params: setParams, catalog: setCatalog, class: setClass, users: () => '<div class="card">Đang tải…</div>', data: setData })[S.setTab]()}</div>`;
  }
  function setParams() {
    const st = set();
    const f = (id, label, v, type = 'number', extra = '') => `<label>${label}<input id="p-${id}" type="${type}" value="${esc(v)}" ${extra}></label>`;
    return `<div class="card"><h3>Điểm học sinh</h3>
      <div class="inline-form mt">${f('base', 'Điểm nền mỗi tháng', st.base)}${f('bonusCap', 'Điểm cộng tối đa / tháng', st.bonusCap)}${f('minScore', 'Điểm thấp nhất', st.minScore)}</div>
      <h3 class="mt">Mốc xếp loại</h3>
      <div class="inline-form mt">${f('good', 'Tốt: từ', st.good)}${f('fair', 'Khá: từ', st.fair)}${f('pass', 'Đạt: từ', st.pass)}<div class="note">Dưới mốc Đạt là <b>Chưa đạt</b>.</div></div>
      <h3 class="mt">Thi đua tổ</h3>
      <div class="inline-form mt">${f('teamBase', 'Điểm mỗi tổ / tháng', st.teamBase)}${f('teams', 'Số tổ', st.teams, 'number', 'min="1" max="6"')}
        <label style="display:flex;gap:8px;align-items:center;padding-bottom:10px"><input type="checkbox" id="p-teamBonus" ${st.teamBonus ? 'checked' : ''}> Cộng điểm việc tốt của thành viên vào tổ</label></div>
      <h3 class="mt">Năm học</h3>
      <div class="inline-form mt">${f('startYear', 'Năm bắt đầu (tháng 9)', st.startYear)}${f('week1', 'Thứ Hai của tuần 1', st.week1, 'date')}
        <label>Tên lớp<input id="p-cls" value="${esc(S.meta.cls)}"></label><label>GVCN<input id="p-teacher" value="${esc(S.meta.teacher)}"></label></div>
      <div class="toolbar mt" style="justify-content:flex-end"><button class="btn primary" id="p-save">Lưu cài đặt</button></div></div>`;
  }
  function setCatalog() {
    const used = {}; S.logs.forEach(l => { if (l.code) used[l.code] = (used[l.code] || 0) + 1; });
    S._cat = S._cat || JSON.parse(JSON.stringify(S.meta.catalog));
    return `<div class="card"><div class="card-head"><h3>Danh mục lỗi vi phạm và việc tốt</h3>
      <div class="toolbar"><button class="btn" id="c-add">+ Thêm mục</button><button class="btn primary" id="c-save">Lưu danh mục</button></div></div>
      <p class="note">Điểm <b>âm</b> là vi phạm (bị trừ), điểm <b>dương</b> là việc tốt (được cộng), <b>0</b> là ghi chú. Đổi mức điểm sẽ tính lại cho mọi lượt đã ghi.</p>
      <div class="table-wrap mt"><table><thead><tr><th style="width:90px">Mã</th><th>Nội dung</th><th style="width:170px">Nhóm</th><th style="width:110px" class="num">Điểm mỗi lần</th><th class="num">Đã dùng</th><th></th></tr></thead>
      <tbody>${S._cat.map((c, i) => `<tr>
        <td><input data-ci="${i}" data-cf="code" value="${esc(c.code)}" ${used[c.code] ? 'readonly title="Mã đã được dùng, không đổi được"' : ''}></td>
        <td><input data-ci="${i}" data-cf="name" value="${esc(c.name)}"></td>
        <td><input data-ci="${i}" data-cf="group" value="${esc(c.group)}" list="groups"></td>
        <td><input data-ci="${i}" data-cf="points" type="number" value="${c.points}" style="text-align:right;color:${c.points < 0 ? 'var(--danger)' : c.points > 0 ? 'var(--ok)' : 'inherit'}"></td>
        <td class="num muted">${used[c.code] || ''}</td>
        <td><button class="icon-btn del" data-cdel="${i}">🗑</button></td></tr>`).join('')}</tbody></table></div>
      <datalist id="groups">${[...new Set(S._cat.map(c => c.group))].map(g => `<option value="${esc(g)}">`).join('')}</datalist></div>`;
  }
  function setClass() {
    S._cls = S._cls || JSON.parse(JSON.stringify(S.meta.students));
    const used = {}; S.logs.forEach(l => { if (l.sid) used[l.sid] = (used[l.sid] || 0) + 1; });
    const sizes = teams().map(t => S._cls.filter(s => s.team === t && s.active !== false).length);
    return `<div class="card"><div class="card-head"><h3>Danh sách lớp và phân tổ (${S._cls.filter(s => s.active !== false).length} học sinh)</h3>
      <div class="toolbar"><button class="btn" id="s-add">+ Thêm học sinh</button><button class="btn primary" id="s-save">Lưu danh sách</button></div></div>
      <p class="note">Sĩ số: ${teams().map((t, i) => `${teamTag(t)} ${sizes[i]}`).join(' · ')}. Học sinh chuyển đi: bỏ dấu “Đang học” để giữ lại lịch sử.</p>
      <div class="table-wrap mt"><table><thead><tr><th>STT</th><th>Họ và tên</th><th style="width:130px">Tổ</th><th class="c">Đang học</th><th class="num">Lượt ghi</th><th></th></tr></thead>
      <tbody>${S._cls.map((s, i) => `<tr>
        <td class="muted">${i + 1}</td><td><input data-si="${i}" data-sf="name" value="${esc(s.name)}"></td>
        <td><select data-si="${i}" data-sf="team">${teams().map(t => `<option value="${t}" ${s.team === t ? 'selected' : ''}>Tổ ${t}</option>`).join('')}</select></td>
        <td class="c"><input type="checkbox" data-si="${i}" data-sf="active" ${s.active !== false ? 'checked' : ''}></td>
        <td class="num muted">${used[s.id] || ''}</td>
        <td>${used[s.id] ? '' : `<button class="icon-btn del" data-sdel="${i}">🗑</button>`}</td></tr>`).join('')}</tbody></table></div></div>`;
  }
  async function setUsers() {
    const users = await Store.listUsers(), fb = Store.mode === 'firebase';
    return `<div class="card"><h3>Tài khoản đăng nhập</h3>
      <p class="note mt">${fb ? `Tài khoản được lưu trên Firebase. Tên đăng nhập không có “@” sẽ tự thành <b>ten@${esc(window.USERNAME_DOMAIN)}</b>. Xóa tài khoản ở đây là thu hồi quyền; tài khoản vẫn còn trong Firebase Console.`
        : 'Chế độ thử: tài khoản chỉ lưu trên trình duyệt này. Khi đưa lên GitHub và kết nối Firebase, tài khoản sẽ dùng chung mọi máy.'}</p>
      <div class="table-wrap mt"><table><thead><tr><th>Tên đăng nhập</th><th>Tên hiển thị</th><th>Quyền</th><th></th></tr></thead>
      <tbody>${users.map(u => `<tr><td><b>${esc(u.id)}</b></td><td>${esc(u.name)}</td>
        <td><select data-role="${esc(u.id)}" ${u.id === Store.user.id ? 'disabled' : ''}>${Object.entries(ROLE).map(([k, v]) => `<option value="${k}" ${u.role === k ? 'selected' : ''}>${v}</option>`).join('')}</select></td>
        <td>${u.id === Store.user.id ? '<span class="muted">(bạn)</span>' : `<button class="icon-btn del" data-udel="${esc(u.id)}">🗑</button>`}</td></tr>`).join('')}</tbody></table></div>
      <h3 class="mt">Tạo tài khoản mới</h3>
      <div class="inline-form mt">
        <label>Tên đăng nhập<input id="u-id" placeholder="vd: loppho"></label>
        <label>Tên hiển thị<input id="u-name" placeholder="vd: Lớp phó nề nếp"></label>
        <label>Mật khẩu<input id="u-pass" type="text" placeholder="ít nhất 6 ký tự"></label>
        <label>Quyền<select id="u-role">${Object.entries(ROLE).map(([k, v]) => `<option value="${k}" ${k === 'editor' ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <button class="btn primary" id="u-add">Tạo tài khoản</button>
      </div></div>`;
  }
  function setData() {
    return `<div class="card"><h3>Sao lưu và khôi phục</h3>
      <p class="note mt">Nên tải bản sao lưu mỗi tháng. File sao lưu (.json) chứa toàn bộ danh sách, danh mục và nhật ký.</p>
      <div class="toolbar mt">
        <button class="btn" id="d-backup">Tải bản sao lưu (.json)</button>
        <label class="btn" style="color:var(--ink);font-size:15px">Khôi phục từ file…<input type="file" id="d-restore" accept=".json" hidden></label>
        <button class="btn" id="d-csv">Tải toàn bộ nhật ký (CSV)</button>
        <button class="btn danger" id="d-reset">Nạp lại dữ liệu gốc từ Excel</button>
      </div></div>`;
  }
  function bindSettings() {
    $$('[data-st]').forEach(b => b.onclick = () => { S.setTab = b.dataset.st; S._cat = S._cls = null; render(); });
    const tab = S.setTab;
    if (tab === 'params') $('#p-save').onclick = () => {
      const n = id => +$('#p-' + id).value;
      const st = { ...set(), base: n('base'), bonusCap: n('bonusCap'), minScore: n('minScore'), good: n('good'), fair: n('fair'), pass: n('pass'),
        teamBase: n('teamBase'), teams: Math.min(6, Math.max(1, n('teams'))), teamBonus: $('#p-teamBonus').checked, startYear: n('startYear'), week1: $('#p-week1').value };
      if (!(st.good > st.fair && st.fair > st.pass)) return toast('Mốc phải giảm dần: Tốt > Khá > Đạt', true);
      run(() => Store.saveMeta({ settings: st, cls: $('#p-cls').value.trim() || S.meta.cls, teacher: $('#p-teacher').value.trim() }), 'Đã lưu cài đặt');
    };
    if (tab === 'catalog') {
      $$('[data-ci]').forEach(i => i.oninput = () => { const c = S._cat[+i.dataset.ci]; c[i.dataset.cf] = i.dataset.cf === 'points' ? +i.value : i.value; });
      $('#c-add').onclick = () => {
        const nums = S._cat.map(c => +(c.code.match(/\d+/) || [0])[0]); S._cat.push({ code: 'M' + pad(Math.max(0, ...nums) + 1), name: '', group: 'Nề nếp', points: -2 }); render();
      };
      $$('[data-cdel]').forEach(b => b.onclick = () => {
        const c = S._cat[+b.dataset.cdel], n = S.logs.filter(l => l.code === c.code).length;
        if (n && !confirm(`Mục "${c.name}" đã được ghi ${n} lần. Xóa thì các lượt đó không còn tính điểm. Vẫn xóa?`)) return;
        S._cat.splice(+b.dataset.cdel, 1); render();
      });
      $('#c-save').onclick = () => {
        const codes = S._cat.map(c => c.code.trim());
        if (codes.some(c => !c) || S._cat.some(c => !c.name.trim())) return toast('Mã và nội dung không được để trống', true);
        if (new Set(codes).size !== codes.length) return toast('Có mã bị trùng', true);
        run(async () => { await Store.saveMeta({ catalog: S._cat.map(c => ({ ...c, code: c.code.trim(), name: c.name.trim(), points: +c.points || 0 })) }); S._cat = null; render(); }, 'Đã lưu danh mục');
      };
    }
    if (tab === 'class') {
      $$('[data-si]').forEach(i => i.onchange = i.oninput = () => {
        const s = S._cls[+i.dataset.si], f = i.dataset.sf;
        s[f] = f === 'team' ? +i.value : f === 'active' ? i.checked : i.value;
        if (f !== 'name') render();
      });
      $('#s-add').onclick = () => { S._cls.push({ id: 's' + uid(), name: '', team: 1, active: true }); render(); };
      $$('[data-sdel]').forEach(b => b.onclick = () => { S._cls.splice(+b.dataset.sdel, 1); render(); });
      $('#s-save').onclick = () => {
        if (S._cls.some(s => !s.name.trim())) return toast('Tên học sinh không được để trống', true);
        run(async () => { await Store.saveMeta({ students: S._cls.map(s => ({ ...s, name: s.name.trim() })) }); S._cls = null; render(); }, 'Đã lưu danh sách lớp');
      };
    }
    if (tab === 'users') setUsers().then(html => {
      if (S.view !== 'settings' || S.setTab !== 'users') return;
      $('#set-body').innerHTML = html;
      $$('[data-role]').forEach(s => s.onchange = () => run(() => Store.setRole(s.dataset.role, s.value), 'Đã đổi quyền'));
      $$('[data-udel]').forEach(b => b.onclick = () => { if (confirm(`Xóa tài khoản ${b.dataset.udel}?`)) run(async () => { await Store.removeUser(b.dataset.udel); render(); }, 'Đã xóa tài khoản'); });
      $('#u-add').onclick = () => run(async () => {
        const id = $('#u-id').value.trim(); if (!id) throw new Error('Nhập tên đăng nhập');
        await Store.createUser(id, $('#u-pass').value, $('#u-role').value, $('#u-name').value.trim()); render();
      }, 'Đã tạo tài khoản');
    });
    if (tab === 'data') {
      $('#d-backup').onclick = () => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([JSON.stringify({ meta: { ...S.meta, roles: undefined, names: undefined }, logs: S.logs }, null, 1)], { type: 'application/json' }));
        a.download = `sao-luu-hanh-kiem-11A3-${todayISO()}.json`; a.click();
      };
      $('#d-restore').onchange = async e => {
        const file = e.target.files[0]; if (!file) return;
        try {
          const data = JSON.parse(await file.text());
          if (!data.meta || !Array.isArray(data.logs)) throw new Error('File không đúng định dạng sao lưu');
          if (!confirm(`Khôi phục sẽ THAY THẾ toàn bộ dữ liệu hiện tại bằng ${data.logs.length} dòng trong file. Tiếp tục?`)) return;
          await run(() => Store.replaceAll({ meta: { ...S.meta, ...data.meta, roles: S.meta.roles, names: S.meta.names }, logs: data.logs }), 'Đã khôi phục');
        } catch (err) { toast(err.message, true); }
      };
      $('#d-csv').onclick = () => {
        const C = cat(), SM = stuMap();
        downloadCSV('nhat-ky-hanh-kiem-11A3.csv', [['Ngày', 'Tuần', 'Học sinh', 'Tổ', 'Mã', 'Nội dung', 'Số lần', 'Điểm', 'Ghi chú', 'Người ghi'],
          ...[...S.logs].sort((a, b) => a.date.localeCompare(b.date)).map(l => l.kind === 'team'
            ? [dmy(l.date), weekOf(l.date), '(cả tổ)', l.team, '', 'Điểm tổ', '', l.pts, l.note, l.by]
            : [dmy(l.date), weekOf(l.date), SM[l.sid]?.name, SM[l.sid]?.team, l.code, C[l.code]?.name, l.count || 1, logPts(l, C), l.note, l.by])]);
      };
      $('#d-reset').onclick = () => {
        if (confirm('Xóa toàn bộ dữ liệu hiện tại và nạp lại dữ liệu gốc từ file Excel (tháng 9–11)? Không hoàn tác được.')) run(() => Store.resetToSeed(), 'Đã nạp lại dữ liệu gốc');
      };
    }
  }

  /* ================================================== KHUNG */
  const VIEWS = {
    dashboard: [viewDashboard, bindDashboard], entry: [viewEntry, bindEntry], students: [viewStudents, bindStudents],
    teams: [viewTeams, bindTeams], terms: [viewTerms, bindTerms], rules: [viewRules, bindRules], settings: [viewSettings, bindSettings]
  };
  function go(v) { S.view = v; S.f = { team: '', q: '', type: '' }; render(); window.scrollTo(0, 0); }
  function render() {
    if (!S.meta) return;
    if (S.view === 'settings' && !isAdmin()) S.view = 'dashboard';
    if (S.view === 'entry' && !canEdit()) S.view = 'dashboard';
    $$('#tabs button').forEach(b => {
      const need = b.dataset.need;
      b.classList.toggle('hidden', need === 'admin' ? !isAdmin() : need === 'editor' ? !canEdit() : false);
      b.classList.toggle('active', b.dataset.view === S.view);
    });
    $('#brand-sub').textContent = `Năm học ${set().startYear}–${+set().startYear + 1} · GVCN ${S.meta.teacher || ''}`;
    const [view, bind] = VIEWS[S.view];
    $('#main').innerHTML = view(); bind();
  }
  // Thanh trên cùng: khách thấy nút Đăng nhập; người đã đăng nhập thấy tên + Đăng xuất
  function updateTop() {
    const u = Store.user;
    $('#login-btn').classList.toggle('hidden', !!u);
    $('#logout-btn').classList.toggle('hidden', !u);
    $('#user-name').classList.toggle('hidden', !u);
    $('#user-name').textContent = u ? u.name : '';
    const mb = $('#mode-badge');
    mb.textContent = !u ? 'Chế độ xem' : Store.mode === 'local' ? 'Chế độ thử' : 'Đã đăng nhập';
    mb.classList.toggle('online', !!u && Store.mode !== 'local');
  }
  $$('#tabs button').forEach(b => b.onclick = () => go(b.dataset.view));
  $('#logout-btn').onclick = () => run(() => Store.logout(), 'Đã đăng xuất, bạn vẫn xem được');
  $('#login-btn').onclick = () => showLogin();
  $('#login-close').onclick = () => hideLogin();
  $('#user-name').onclick = () => {
    modal(`<h2>Đổi mật khẩu</h2><p class="muted">${esc(Store.user.name)} · ${ROLE[Store.user.role]}</p>
      <div class="grid mt"><label>Mật khẩu cũ<input type="password" id="pw-old"></label><label>Mật khẩu mới<input type="password" id="pw-new"></label></div>
      <div class="toolbar mt" style="justify-content:flex-end"><button class="btn" data-close>Hủy</button><button class="btn primary" id="pw-save">Đổi mật khẩu</button></div>`);
    $('#pw-save').onclick = () => run(async () => { await Store.changePassword($('#pw-old').value, $('#pw-new').value); closeModal(); }, 'Đã đổi mật khẩu');
  };
  $('#user-name').style.cursor = 'pointer'; $('#user-name').title = 'Đổi mật khẩu';

  function showLogin(msg) {
    $('#login-view').classList.remove('hidden');
    $('#login-error').textContent = msg || '';
    $('#login-hint').innerHTML = Store.mode === 'local'
      ? '<b>Chế độ thử</b> (chưa kết nối Firebase): dữ liệu chỉ lưu trên trình duyệt này.<br>Mật khẩu do giáo viên chủ nhiệm giữ.' : '';
    setTimeout(() => $('#login-user').focus(), 50);
  }
  function hideLogin() { $('#login-view').classList.add('hidden'); }
  $('#login-view').addEventListener('click', e => { if (e.target.id === 'login-view') hideLogin(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hideLogin(); });
  $('#login-form').onsubmit = async e => {
    e.preventDefault();
    const btn = e.submitter; btn.disabled = true; $('#login-error').textContent = '';
    try { await Store.login($('#login-user').value, $('#login-pass').value); $('#login-pass').value = ''; }
    catch (err) { $('#login-error').textContent = err.message; }
    finally { btn.disabled = false; }
  };

  Store.onAuth((user, msg) => {
    updateTop();
    if (user) { hideLogin(); toast('Xin chào ' + user.name); }
    else if (msg) showLogin(msg);
    render();
  });
  Store.subscribe(d => {
    S.meta = d.meta; S.logs = d.logs || [];
    $('#loading').classList.add('hidden');
    $('#app-view').classList.remove('hidden'); updateTop();
    if (!S.meta) {
      $('#main').innerHTML = '<div class="card empty">Chưa có dữ liệu. Giáo viên chủ nhiệm đăng nhập lần đầu để khởi tạo.</div>';
      return;
    }
    if (!S.month) {
      const ms = schoolMonths(); S.month = ms.includes(curYM()) ? curYM() : (ms.filter(k => S.logs.some(l => ym(l.date) === k)).pop() || ms[0]);
    }
    const typing = document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName) && $('#main').contains(document.activeElement);
    if (!typing || S.view !== 'settings') render();
  });
  Store.init().catch(e => {
    console.error(e); $('#loading').textContent = 'Không kết nối được máy chủ dữ liệu. Kiểm tra mạng và cấu hình Firebase.';
  });
})();
