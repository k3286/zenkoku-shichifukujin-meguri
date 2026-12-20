'use strict';
const APP_VERSION = '1.7';
const APP_VERSION_CODE = 8;
// フィードバックフォーム（他アプリと共通。フォーム側で対象アプリを選ぶ）
const FEEDBACK_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSdjpb5M2tBvlSvaW4_9JNNCQXbIRAhSEvvzs9u5tfqqeKmGqQ/viewform';
const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=jp.k3286.shichifukujinmeguri';
const LS_VISITS = 'shichifukujin-visits-v1';
const LS_GUIDE = 'shichifukujin-guide-seen-v1';
const LS_BADGES = 'shichifukujin-badges-v1';

const GODS = [
  { name: '恵比寿', benefit: '商売繁盛・大漁豊作', desc: '七福神の中で唯一、日本生まれの神様。釣り竿と鯛を持ち、商売繁盛や大漁のご利益で知られます。' },
  { name: '大黒天', benefit: '五穀豊穣・財福', desc: '大きな袋と打ち出の小槌を持つ福の神。五穀豊穣や財福、縁結びのご利益があるとされます。' },
  { name: '毘沙門天', benefit: '勝運・金運', desc: '甲冑を着けて宝塔と槍を持つ武神。勝運や金運、厄除けのご利益で知られます。' },
  { name: '弁財天', benefit: '芸能・学芸・財運', desc: '七福神で唯一の女神。琵琶を持ち、音楽や芸能、学問、財運のご利益があるとされます。' },
  { name: '福禄寿', benefit: '福徳・人望・長寿', desc: '長い頭と白い髭が特徴。福徳・人望・長寿の三徳を授ける神様とされます。' },
  { name: '寿老人', benefit: '長寿・健康', desc: '杖と桃、鹿を連れた長寿の神様。健康で長生きできるご利益で知られます。' },
  { name: '布袋尊', benefit: '家庭円満・笑門来福', desc: '大きな袋と笑顔が特徴で、実在した禅僧がもとになったとされます。家庭円満や笑門来福のご利益があります。' },
];
const BENEFIT = {};
for (const g of GODS) BENEFIT[g.name] = g.benefit;
// 表記ゆれを寄せる
BENEFIT['恵比須'] = BENEFIT['恵比寿'];
BENEFIT['大国神'] = BENEFIT['大黒天'];
BENEFIT['寿老神'] = BENEFIT['寿老人'];
BENEFIT['弁才天'] = BENEFIT['弁財天'];
BENEFIT['布袋'] = BENEFIT['布袋尊'];

const $ = (s) => document.querySelector(s);
let visits = loadVisits();
let badges = loadBadges();
let currentCourse = null;
let selectedPref = '';
let startStation = '';
let routeMode = 'official'; // official | reverse | unvisited

function loadVisits() {
  try { return JSON.parse(localStorage.getItem(LS_VISITS) || '{}'); }
  catch (e) { return {}; }
}
function saveVisits() { localStorage.setItem(LS_VISITS, JSON.stringify(visits)); }
function visitKey(courseName, stationName) { return courseName + '|' + stationName; }
function todayStr() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '/' + p(d.getMonth() + 1) + '/' + p(d.getDate());
}
function toInputDate(s) { return s ? s.replaceAll('/', '-') : ''; }
function fromInputDate(s) { return s ? s.replaceAll('-', '/') : ''; }
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function courseProgress(course) {
  const done = course.stations.filter(([name]) => visits[visitKey(course.name, name)]).length;
  return { done, total: course.stations.length };
}
function openExternal(url) {
  if (window.AndroidLink && window.AndroidLink.open) window.AndroidLink.open(url);
  else window.open(url, '_blank');
}
function mapUrl(course, stationName) {
  const q = encodeURIComponent(stationName + ' ' + course.area);
  return 'https://www.google.com/maps/search/?api=1&query=' + q;
}



const PREF_POS = {"北海道": [1573.5, 427.5], "青森県": [1392.5, 897.0], "岩手県": [1512.0, 1044.0], "宮城県": [1470.5, 1237.5], "秋田県": [1385.0, 1030.5], "山形県": [1380.0, 1235.0], "福島県": [1427.5, 1419.5], "茨城県": [1470.5, 1611.0], "栃木県": [1392.5, 1558.5], "群馬県": [1265.0, 1597.5], "埼玉県": [1330.5, 1660.5], "千葉県": [1551.5, 1772.5], "東京都": [1462.0, 1915.5], "神奈川県": [1352.0, 1908.5], "新潟県": [1226.5, 1476.5], "富山県": [1034.5, 1603.0], "石川県": [900.5, 1561.0], "福井県": [930.0, 1716.0], "山梨県": [1240.0, 1733.0], "長野県": [1160.5, 1667.0], "岐阜県": [1032.5, 1751.0], "静岡県": [1179.5, 1851.0], "愛知県": [1064.0, 1851.0], "三重県": [966.0, 1957.0], "滋賀県": [916.5, 1843.5], "京都府": [796.0, 1683.5], "大阪府": [802.5, 2157.5], "兵庫県": [754.0, 1886.5], "奈良県": [995.5, 2096.5], "和歌山県": [903.0, 2217.5], "鳥取県": [613.5, 1761.5], "島根県": [361.0, 1851.5], "岡山県": [614.5, 1919.0], "広島県": [482.5, 1986.5], "山口県": [318.5, 2045.0], "徳島県": [689.5, 2066.5], "香川県": [709.5, 1976.0], "愛媛県": [439.0, 2324.5], "高知県": [615.5, 2234.0], "福岡県": [219.0, 2146.5], "佐賀県": [99.0, 2097.0], "長崎県": [82.5, 2380.0], "熊本県": [242.0, 2268.0], "大分県": [332.5, 2233.0], "宮崎県": [309.5, 2318.5], "鹿児島県": [196.0, 2427.5], "沖縄県": [1732.0, 2323.5]};
function coursePrefs(course) {
  return Object.keys(PREF_POS).filter((p) => course.area.includes(p));
}
function renderMap() {
  const counts = {};
  const badgeCounts = {};
  for (const c of COURSES) for (const p of coursePrefs(c)) {
    counts[p] = (counts[p] || 0) + 1;
    if (hasBadge(c)) badgeCounts[p] = (badgeCounts[p] || 0) + 1;
  }
  $('#prefPins').innerHTML = Object.entries(PREF_POS).map(([pref, [x, y]]) => {
    const n = counts[pref] || 0;
    const bn = badgeCounts[pref] || 0;
    const ratio = n ? bn / n : 0;
    const complete = n > 0 && bn === n;
    // 県の色: 未制覇=薄赤、一部制覇=制覇割合に応じて濃いオレンジ、全制覇=金色
    const fill = complete ? 'rgba(245,158,11,.92)'
      : bn ? 'rgba(245,158,11,' + (0.35 + 0.45 * ratio).toFixed(2) + ')'
      : '';
    return '<g class="pref' + (n ? ' has-course' : '') + (bn ? ' has-badge' : '') +
      (complete ? ' pref-complete' : '') +
      (selectedPref === pref ? ' selected' : '') + '" data-pref="' + pref +
      '" data-ratio="' + ratio.toFixed(2) + '">' +
      '<circle cx="' + x + '" cy="' + y + '" r="72"' +
      (fill ? ' style="fill:' + fill + '"' : '') + '></circle>' +
      (bn ? '<text x="' + x + '" y="' + (y + 22) + '">🏅</text>'
          : (n ? '<text x="' + x + '" y="' + (y + 22) + '">📍</text>' : '')) + '</g>';
  }).join('');
  for (const g of document.querySelectorAll('#prefPins .pref'))
    g.addEventListener('click', () => selectPref(g.dataset.pref));
  $('#regionLabel').textContent = selectedPref ? selectedPref + 'のコースを表示中' : '全国を表示中';
  const selBadges = selectedPref ? (badgeCounts[selectedPref] || 0) : 0;
  $('#mapBadgeInfo').textContent = '🏅 制覇バッジ ' + badgeCount() + ' / ' + COURSES.length + ' 個' +
    (selectedPref ? '（' + selectedPref + 'では ' + selBadges + ' / ' + (counts[selectedPref] || 0) + ' コース制覇' +
      (counts[selectedPref] && selBadges === counts[selectedPref] ? '・県内すべて制覇🏅' : '') + '）' : '');
}
const MAP_FULL = [0, 0, 2090, 2600];
let mapView = MAP_FULL.slice();
function zoomMapTo(target) {
  const svg = $('#japanMap');
  const from = mapView.slice();
  const t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / 450);
    const e = 1 - Math.pow(1 - k, 3);
    mapView = from.map((v, i) => v + (target[i] - v) * e);
    svg.setAttribute('viewBox', mapView.map((v) => Math.round(v)).join(' '));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function zoomToPref(pref) {
  if (!pref || !PREF_POS[pref]) { zoomMapTo(MAP_FULL); return; }
  const [x, y] = PREF_POS[pref];
  const w = 760, h = 760;
  const vx = Math.max(0, Math.min(MAP_FULL[2] - w, x - w / 2));
  const vy = Math.max(0, Math.min(MAP_FULL[3] - h, y - h / 2));
  zoomMapTo([vx, vy, w, h]);
}
function selectPref(pref) {
  selectedPref = selectedPref === pref ? '' : pref;
  renderMap();
  renderCourseList();
  zoomToPref(selectedPref);
}

// ---- コース一覧 ----
function renderCourseList() {
  const kw = $('#search').value.trim();
  const list = COURSES.filter((c) =>
    (!selectedPref || coursePrefs(c).includes(selectedPref)) &&
    (!kw || c.name.includes(kw) || c.area.includes(kw) ||
    c.stations.some(([n]) => n.includes(kw)) || (c.note || '').includes(kw)));
  $('#courseCount').textContent =
    '収録コース ' + COURSES.length + ' 件' + (kw ? '（検索結果 ' + list.length + ' 件）' : '');
  $('#listEmpty').hidden = list.length > 0;
  $('#courseList').innerHTML = list.map((c) => {
    const p = courseProgress(c);
    const pct = Math.round((p.done / p.total) * 100);
    return '<button type="button" class="course-item" data-course="' + esc(c.name) + '">' +
      '<span class="meta"><span class="name">' + (hasBadge(c) ? '🏅 ' : '') + esc(c.name) + '</span>' +
      '<span class="area" style="display:block">' + esc(c.area) + '・札所' + p.total + 'か所</span></span>' +
      '<span class="prog">' + (hasBadge(c) ? '制覇' : (p.done ? p.done + '/' + p.total + '（' + pct + '%）' : '')) + '</span>' +
      '<span class="chev">›</span></button>';
  }).join('');
  for (const btn of document.querySelectorAll('.course-item')) {
    btn.addEventListener('click', () => openCourse(btn.dataset.course));
  }
}

// ---- コース詳細 ----
function openCourse(name) {
  currentCourse = COURSES.find((c) => c.name === name);
  if (!currentCourse) return;
  startStation = currentCourse.stations.length ? currentCourse.stations[0][0] : '';
  routeMode = 'official';
  $('#courseListView').hidden = true;
  $('#courseDetailView').hidden = false;
  renderDetail();
  window.scrollTo(0, 0);
}
function closeCourse() {
  currentCourse = null;
  $('#courseDetailView').hidden = true;
  $('#courseListView').hidden = false;
  renderCourseList();
  window.scrollTo(0, 0);
}


// ---- 制覇バッジ ----
function loadBadges() {
  try { return JSON.parse(localStorage.getItem(LS_BADGES) || '{}'); }
  catch (e) { return {}; }
}
function saveBadges() { localStorage.setItem(LS_BADGES, JSON.stringify(badges)); }
function hasBadge(course) { return !!badges[course.name]; }
function badgeCount() { return COURSES.filter((c) => hasBadge(c)).length; }
// 全札所チェック済みならバッジを授与する（一度獲得したら保持）。新規獲得なら true
function awardBadgeIfComplete(course) {
  const p = courseProgress(course);
  if (!p.total || p.done < p.total || hasBadge(course)) return false;
  const dates = course.stations.map(([n]) => visits[visitKey(course.name, n)]).filter(Boolean).sort();
  badges[course.name] = dates.length ? dates[dates.length - 1] : todayStr();
  saveBadges();
  return true;
}
// 既に満願のコースには、初回起動時にバッジを補完する
function backfillBadges() {
  let changed = false;
  for (const c of COURSES) if (awardBadgeIfComplete(c)) changed = true;
  if (changed) saveBadges();
}
const BADGE_COLORS = ['#b45309', '#dc2626', '#2563eb', '#059669', '#7c3aed', '#db2777', '#0891b2', '#65a30d'];
function badgeColor(name) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return BADGE_COLORS[h % BADGE_COLORS.length];
}
function badgeMedalHtml(course, earned) {
  const color = earned ? badgeColor(course.name) : '#9ca3af';
  return '<div class="medal' + (earned ? ' earned' : ' unearned') + '" style="--medal:' + color + '">' +
    '<span class="medal-inner">福</span></div>';
}
function renderBadges() {
  const earned = COURSES.filter((c) => hasBadge(c));
  const rest = COURSES.filter((c) => !hasBadge(c));
  $('#badgeCount').textContent = '獲得バッジ ' + earned.length + ' / ' + COURSES.length + ' 個';
  $('#badgeGrid').innerHTML = earned.concat(rest).map((c) => {
    const got = hasBadge(c);
    return '<button type="button" class="badge-card' + (got ? ' earned' : ' unearned') +
      '" data-course="' + esc(c.name) + '">' + badgeMedalHtml(c, got) +
      '<span class="badge-name">' + esc(c.name) + '</span>' +
      '<span class="badge-area">' + esc(c.area) + '</span>' +
      '<span class="badge-date">' + (got ? '🏅 ' + esc(badges[c.name]) + ' 制覇' : 'まだです') + '</span>' +
      '</button>';
  }).join('');
  for (const card of document.querySelectorAll('.badge-card')) {
    card.addEventListener('click', () => {
      switchTab('courses');
      openCourse(card.dataset.course);
    });
  }
}
function showCelebrate(course) {
  $('#celebrateBadge').innerHTML = badgeMedalHtml(course, true);
  $('#celebrateText').textContent =
    course.name + 'を制覇しました。バッジを獲得しました！（' + badges[course.name] + '）';
  $('#celebrate').hidden = false;
}
function hideCelebrate() { $('#celebrate').hidden = true; }
// チェック変更後に呼ぶ: 新規満願ならお祝い、地図・一覧・バッジ表示を更新
function afterVisitChange(course) {
  const isNew = awardBadgeIfComplete(course);
  renderDetail();
  renderMap();
  renderBadges();
  if (isNew) showCelebrate(course);
}

// ---- 順路（スタート札所から回る順番の候補） ----
const ROUTES = [
  ['official', '公式順で回る'],
  ['reverse', '逆回り'],
  ['unvisited', 'まだ行ってない所を先に'],
];
function orderedStations(c) {
  const list = c.stations.slice();
  if (!list.length) return list;
  const idx = Math.max(0, list.findIndex(([n]) => n === startStation));
  if (routeMode === 'reverse') {
    const rev = list.slice().reverse();
    const ri = rev.findIndex(([n]) => n === list[idx][0]);
    return rev.slice(ri).concat(rev.slice(0, ri));
  }
  const rotated = list.slice(idx).concat(list.slice(0, idx));
  if (routeMode === 'unvisited') {
    const [first, ...rest] = rotated;
    return [first,
      ...rest.filter(([n]) => !visits[visitKey(c.name, n)]),
      ...rest.filter(([n]) => visits[visitKey(c.name, n)])];
  }
  return rotated;
}

function naviUrl(c) {
  const names = orderedStations(c).map(([n]) => n + ' ' + c.area);
  if (names.length < 2) return '';
  const enc = encodeURIComponent;
  const waypoints = names.slice(1, -1).map(enc).join('|');
  return 'https://www.google.com/maps/dir/?api=1' +
    '&origin=' + enc(names[0]) +
    '&destination=' + enc(names[names.length - 1]) +
    (waypoints ? '&waypoints=' + waypoints : '') +
    '&travelmode=walking';
}
function renderRouteBox(c) {
  const box = $('#routeBox');
  box.hidden = !c.stations.length;
  if (!c.stations.length) return;
  if (!c.stations.some(([n]) => n === startStation)) startStation = c.stations[0][0];
  $('#startSelect').innerHTML = c.stations.map(([n, g]) =>
    '<option value="' + esc(n) + '"' + (n === startStation ? ' selected' : '') + '>' +
    esc(n) + '（' + esc(g) + '）</option>').join('');
  $('#routeBtns').innerHTML = ROUTES.map(([mode, label]) =>
    '<button type="button" data-route="' + mode + '"' +
    (mode === routeMode ? ' class="active"' : '') + '>' + label + '</button>').join('');
  for (const b of document.querySelectorAll('#routeBtns button'))
    b.addEventListener('click', () => { routeMode = b.dataset.route; renderDetail(); });
  const order = orderedStations(c).map(([n]) => n);
  $('#routeHint').textContent = '順路：' + order.join(' → ');
}
function renderDetail() {
  const c = currentCourse;
  $('#detailTitle').textContent = c.name;
  $('#detailMeta').textContent = c.area +
    (c.stations.length ? '・札所' + c.stations.length + 'か所' : '・札所は確認中');
  $('#detailNote').textContent = c.note || '';
  $('#detailNote').hidden = !c.note;
  const p = courseProgress(c);
  const pct = p.total ? Math.round((p.done / p.total) * 100) : 0;
  $('#progressBar').style.width = pct + '%';
  $('#progressText').textContent = p.total ?
    '達成率 ' + pct + '%（' + p.done + ' / ' + p.total + ' か所）' +
    (pct === 100 ? '　🎉 満願です！' : '') :
    '札所の詳細は確認中です。分かり次第、追加します。';
  const db = $('#detailBadge');
  db.hidden = !hasBadge(c);
  if (hasBadge(c)) db.innerHTML = badgeMedalHtml(c, true) +
    '<span>🏅 制覇バッジ獲得済み（' + esc(badges[c.name]) + '）</span>';
  renderRouteBox(c);
  $('#stationList').innerHTML = orderedStations(c).map(([name, god], i) => {
    const v = visits[visitKey(c.name, name)];
    const benefit = BENEFIT[god] || '';
    return '<div class="station-item' + (v ? ' done' : '') + '">' +
      '<span class="order">' + (i + 1) + '</span>' +
      '<input type="checkbox" class="visit-check" data-station="' + esc(name) + '"' +
      (v ? ' checked' : '') + ' aria-label="' + esc(name) + 'に行った">' +
      '<div class="meta"><div class="name">' + esc(name) + '</div>' +
      '<div class="god">' + esc(god) + '</div>' +
      (benefit ? '<div class="benefit">ご利益：' + esc(benefit) + '</div>' : '') + '</div>' +
      '<input type="date" class="date visit-date" data-station="' + esc(name) + '" value="' +
      toInputDate(v || '') + '" aria-label="' + esc(name) + 'に行った日付">' +
      '<button type="button" class="map" data-station="' + esc(name) + '">地図</button>' +
      '</div>';
  }).join('');
  for (const chk of document.querySelectorAll('.visit-check')) {
    chk.addEventListener('change', () => {
      const key = visitKey(c.name, chk.dataset.station);
      if (chk.checked) visits[key] = visits[key] || todayStr();
      else delete visits[key];
      saveVisits();
      afterVisitChange(c);
    });
  }
  for (const inp of document.querySelectorAll('.visit-date')) {
    inp.addEventListener('change', () => {
      const key = visitKey(c.name, inp.dataset.station);
      const val = fromInputDate(inp.value);
      if (val) visits[key] = val; else delete visits[key];
      saveVisits();
      afterVisitChange(c);
    });
  }
  for (const btn of document.querySelectorAll('.station-item .map')) {
    btn.addEventListener('click', () => openExternal(mapUrl(c, btn.dataset.station)));
  }
}

// ---- 七福神紹介 ----
function renderGods() {
  $('#godList').innerHTML = GODS.map((g) =>
    '<div class="god-item"><div class="name">' + esc(g.name) + '</div>' +
    '<div class="benefit">ご利益：' + esc(g.benefit) + '</div>' +
    '<div class="desc">' + esc(g.desc) + '</div></div>').join('');
}

// ---- タブ・設定・案内 ----
/* バナー広告は「バッジ」と「設定」の下だけに出し、地図・順路（コース）と
   七福神紹介の画面では隠す（ネイティブ側 AndroidAd へ通知）。
   ブラウザ確認時などブリッジが無い環境では何もしない。 */
const AD_TABS = ['badges', 'settings'];
let curTab = 'courses';
function updateBannerVisibility() {
  if (window.AndroidAd) {
    try { window.AndroidAd.setBannerVisible(AD_TABS.includes(curTab)); }
    catch (e) { /* 広告の失敗で本体を止めない */ }
  }
}
function switchTab(tab) {
  curTab = tab;
  updateBannerVisibility();
  for (const b of document.querySelectorAll('#tabs button'))
    b.classList.toggle('active', b.dataset.tab === tab);
  for (const s of document.querySelectorAll('.tab'))
    s.classList.toggle('active', s.id === 'tab-' + tab);
  window.scrollTo(0, 0);
}
function showGuide() { $('#guide').hidden = false; }
function hideGuide() {
  $('#guide').hidden = true;
  localStorage.setItem(LS_GUIDE, '1');
}

function init() {
  for (const b of document.querySelectorAll('#tabs button'))
    b.addEventListener('click', () => switchTab(b.dataset.tab));
  $('#search').addEventListener('input', renderCourseList);
  $('#btnAllRegions').addEventListener('click', () => { selectedPref=''; renderMap(); renderCourseList(); zoomToPref(''); });
  $('#btnBack').addEventListener('click', closeCourse);
  $('#startSelect').addEventListener('change', (e) => { startStation = e.target.value; renderDetail(); });
  $('#btnNavi').addEventListener('click', () => {
    if (currentCourse) { const u = naviUrl(currentCourse); if (u) openExternal(u); }
  });
  $('#btnCelebrateClose').addEventListener('click', hideCelebrate);
  $('#btnCelebrateBadges').addEventListener('click', () => { hideCelebrate(); switchTab('badges'); });
  $('#btnGuide').addEventListener('click', showGuide);
  $('#btnGuideClose').addEventListener('click', hideGuide);
  $('#btnHelp').addEventListener('click', () => {
    const box = $('#helpBox');
    box.hidden = !box.hidden;
  });
  $('#linkFeedback').addEventListener('click', () =>
    openExternal(FEEDBACK_URL));
  $('#versionLine').textContent = 'バージョン ' + APP_VERSION;
  backfillBadges();
  renderMap();
  renderCourseList();
  renderBadges();
  renderGods();
  updateBannerVisibility();
  if (!localStorage.getItem(LS_GUIDE)) showGuide();
}
document.addEventListener('DOMContentLoaded', init);


/* ---------- 更新のお知らせ ----------
   公開中のバージョン情報ファイル（GitHub Pages の docs/version.json）を取得し、
   自分より新しい版があればバナーを出す。取得はこの確認だけに使い、
   個人情報は送らない。取得できないとき（オフライン等）は静かに何もしない。
   version.json は Play で公開されてから上げる運用（先に上げない）。 */
const UPDATE_INFO_URL = 'https://k3286.github.io/zenkoku-shichifukujin-meguri/version.json';
const UPDATE_DISMISS_KEY = 'zenkoku-shichifukujin-meguri-update-dismissed';

function checkForUpdate() {
  if (!window.fetch) return Promise.resolve();
  return fetch(UPDATE_INFO_URL + '?t=' + Date.now(), { cache: 'no-store' })
    .then(r => r.json())
    .then(info => {
      if (!info || typeof info.versionCode !== 'number') return;
      if (info.versionCode <= APP_VERSION_CODE) return;
      let dismissed = 0;
      try { dismissed = parseInt(localStorage.getItem(UPDATE_DISMISS_KEY) || '0', 10) || 0; } catch (e) { /* ignore */ }
      if (dismissed >= info.versionCode) return;
      showUpdateBanner(info);
    })
    .catch(() => { /* 取得できないときは何もしない（通常どおり起動する） */ });
}

function showUpdateBanner(info) {
  if (document.getElementById('updateBanner')) return;
  const bar = document.createElement('div');
  bar.id = 'updateBanner';
  bar.className = 'update-banner';
  const msg = document.createElement('span');
  msg.className = 'update-banner-msg';
  msg.textContent = '新しいバージョン ' + (info.versionName || '') + ' があります。更新しますか？';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'update-banner-btn';
  btn.textContent = 'Playで更新';
  btn.addEventListener('click', () => {
    if (window.AndroidUpdate && AndroidUpdate.openStorePage) AndroidUpdate.openStorePage();
    else openExternal(PLAY_STORE_URL);
  });
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'update-banner-close';
  close.setAttribute('aria-label', '閉じる');
  close.textContent = '×';
  close.addEventListener('click', () => {
    try { localStorage.setItem(UPDATE_DISMISS_KEY, String(info.versionCode)); } catch (e) { /* ignore */ }
    bar.remove();
  });
  bar.appendChild(msg);
  bar.appendChild(btn);
  bar.appendChild(close);
  if (document.body) document.body.insertBefore(bar, document.body.firstChild);
}
window.__update = { checkForUpdate, showUpdateBanner, UPDATE_INFO_URL, UPDATE_DISMISS_KEY };
window.addEventListener('load', () => { setTimeout(checkForUpdate, 1500); });

// レンダーテスト用
window.__shichifukujin = {
  state: () => ({
    courses: COURSES.length,
    current: currentCourse ? currentCourse.name : null,
    visits: Object.keys(visits).length,
    pref: selectedPref,
    viewBox: document.querySelector('#japanMap').getAttribute('viewBox'),
    route: routeMode,
    badges: badgeCount(),
    start: startStation,
    tab: curTab,
    banner: AD_TABS.includes(curTab),
    version: APP_VERSION, versionCode: APP_VERSION_CODE, feedbackUrl: FEEDBACK_URL,
  }),
};
