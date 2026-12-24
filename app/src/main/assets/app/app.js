'use strict';
const APP_VERSION = '2.5';
const APP_VERSION_CODE = 16;
// フィードバックフォーム（他アプリと共通。フォーム側で対象アプリを選ぶ）
const FEEDBACK_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSdjpb5M2tBvlSvaW4_9JNNCQXbIRAhSEvvzs9u5tfqqeKmGqQ/viewform';
const HELP_URL = 'https://k3286.github.io/zenkoku-shichifukujin-meguri/help.html';
const PRIVACY_URL = 'https://k3286.github.io/zenkoku-shichifukujin-meguri/privacy-policy.html';
const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=jp.k3286.shichifukujinmeguri';
const LS_VISITS = 'shichifukujin-visits-v1';
const LS_GUIDE = 'shichifukujin-guide-seen-v1';
const LS_BADGES = 'shichifukujin-badges-v1';
const LS_BADGES_REVOKED = 'shichifukujin-badges-revoked-v1'; // 取り消したバッジ（再授与防止）
const LS_LAST = 'shichifukujin-last-course-v1';
const LS_FONT = 'shichifukujin-font-size-v1';
const LS_GPS = 'shichifukujin-gps-check-v1'; // 'on' / 'off'（設定だけ。現在地は保存しない）
const LS_GPS_EXPLAINED = 'shichifukujin-gps-explained-v1';
const LS_TRAVEL = 'shichifukujin-travel-modes-v1'; // コース名 -> 'walking' / 'driving'（未設定は徒歩）
const DATE_UNSET = '日付未設定';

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
BENEFIT['恵比寿神'] = BENEFIT['恵比寿'];
BENEFIT['恵比須神'] = BENEFIT['恵比寿'];
BENEFIT['恵比須天'] = BENEFIT['恵比寿'];
BENEFIT['恵美寿'] = BENEFIT['恵比寿'];
BENEFIT['男弁財天'] = BENEFIT['弁財天'];
BENEFIT['吉祥天'] = '美・幸福・財運';
BENEFIT['宝船'] = '財運・幸福';
BENEFIT['蓬莱船'] = '財運・幸福';
BENEFIT['達磨大師'] = '厄除け・開運';
BENEFIT['愛染明王'] = '良縁';
BENEFIT['不動明王'] = '厄除け・勝運';
BENEFIT['楊貴妃観音'] = '美・良縁';
BENEFIT['南極福神'] = '長寿';
BENEFIT['総鎮護社'] = '地域守護';
BENEFIT['三輪明神'] = '縁結び・商売繁盛';
BENEFIT['七福神'] = '七つの福';
// 複合表記（例: 恵比寿・大黒天）にも対応してご利益を寄せる
const benefitCache = new Map();
function benefitFor(god) {
  let result = benefitCache.get(god);
  if (result === undefined) {
    const parts = String(god).split('・').map((g) => BENEFIT[g.trim()]).filter(Boolean);
    result = [...new Set(parts)].join('／');
    benefitCache.set(god, result);
  }
  return result;
}

const $ = (s) => document.querySelector(s);
let visits = loadVisits();
let badges = loadBadges();
let revokedBadges = loadRevokedBadges();
let currentCourse = null;
let selectedPref = '';
let startStation = '';
let routeMode = 'official'; // official | reverse | unvisited | unvisitedOnly
let travelModes = loadTravelModes();
let listFilter = 'all'; // all | doing | todo | done
let badgeFilter = 'all'; // all | earned
let nearbyPrefs = null; // 近くのコース表示中の県リスト
let listScrollY = 0;
let undoSnapshot = null;

function loadRecord(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '{}');
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch (e) { return {}; }
}
function saveRecord(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
function loadVisits() { return loadRecord(LS_VISITS); }
function saveVisits() { saveRecord(LS_VISITS, visits); }
function sanitizeTravelModes(value) {
  const modes = {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) return modes;
  for (const [courseName, mode] of Object.entries(value))
    if (mode === 'walking' || mode === 'driving') modes[courseName] = mode;
  return modes;
}
function loadTravelModes() { return sanitizeTravelModes(loadRecord(LS_TRAVEL)); }
function saveTravelModes() { saveRecord(LS_TRAVEL, travelModes); }
function travelModeFor(course) {
  return course && travelModes[course.name] === 'driving' ? 'driving' : 'walking';
}
function visitKey(courseName, stationName) { return courseName + '|' + stationName; }
function todayStr() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '/' + p(d.getMonth() + 1) + '/' + p(d.getDate());
}
function toInputDate(s) { return s ? s.replaceAll('/', '-') : ''; }
function fromInputDate(s) { return s ? s.replaceAll('-', '/') : ''; }
const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ESC_MAP[c]);
}
// コースの静的情報（属する県・札所グループ・検索用文字列）は変わらないので、
// 初回に一度だけ作って使い回す（描画や検索のたびに作り直さない）。
const courseIndexCache = new WeakMap();
function courseIndex(course) {
  let idx = courseIndexCache.get(course);
  if (idx) return idx;
  // 同じ札所に複数柱が祀られている場合は1行にまとめ、1回の訪問で全部回ったことにする。
  // 記録キーは札所名のままなので、既存の記録はそのまま引き継がれる。
  const groups = [];
  const byName = {};
  for (const [name, god] of course.stations) {
    if (!byName[name]) { byName[name] = { name, gods: [] }; groups.push(byName[name]); }
    if (!byName[name].gods.includes(god)) byName[name].gods.push(god);
  }
  const prefs = Object.keys(PREF_POS).filter((pref) => course.area.includes(pref));
  // 地域は都道府県名を取り除いてから比べる（県名の一部への誤一致防止）
  let areaStripped = course.area;
  for (const pref of prefs) areaStripped = areaStripped.split(pref).join('');
  const godsCanon = new Set();
  for (const [, god] of course.stations)
    for (const g of god.split('・')) godsCanon.add(canonGod(g.trim()));
  idx = {
    prefs, groups, areaStripped, godsCanon,
    confirmed: course.stations.length > 0,
    // 札所名・神様名を改行区切りで連結（検索語に改行は入らないので誤一致しない）
    stationText: course.stations.map(([name, god]) => name + '\n' + god).join('\n'),
  };
  courseIndexCache.set(course, idx);
  return idx;
}
function groupedStations(course) { return courseIndex(course).groups; }
function isConfirmed(course) { return courseIndex(course).confirmed; }
let confirmedCoursesCache = null;
function confirmedCourses() {
  if (!confirmedCoursesCache) confirmedCoursesCache = COURSES.filter(isConfirmed);
  return confirmedCoursesCache;
}
function courseProgress(course) {
  const groups = groupedStations(course);
  const done = groups.filter((g) => visits[visitKey(course.name, g.name)]).length;
  return { done, total: groups.length };
}
function openExternal(url) {
  if (navigator.onLine === false &&
      !confirm('オフラインのようです。リンク先を開けないかもしれませんが、開きますか？')) return;
  if (window.AndroidLink && window.AndroidLink.open) window.AndroidLink.open(url);
  else window.open(url, '_blank');
}
let toastTimer = null;
function showToast(msg, undo) {
  const bar = $('#toast');
  $('#toastMsg').textContent = msg;
  $('#toastUndo').hidden = !undo;
  undoSnapshot = undo || null;
  bar.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { bar.hidden = true; undoSnapshot = null; }, 7000);
}
function mapUrl(course, stationName) {
  const prefs = coursePrefs(course).join(' ');
  const q = encodeURIComponent(stationName + ' ' + prefs + ' ' + course.area);
  return 'https://www.google.com/maps/search/?api=1&query=' + q;
}



const PREF_POS = {"北海道": [1573.5, 427.5], "青森県": [1392.5, 897.0], "岩手県": [1512.0, 1044.0], "宮城県": [1470.5, 1237.5], "秋田県": [1385.0, 1030.5], "山形県": [1380.0, 1235.0], "福島県": [1427.5, 1419.5], "茨城県": [1470.5, 1611.0], "栃木県": [1392.5, 1558.5], "群馬県": [1265.0, 1597.5], "埼玉県": [1330.5, 1660.5], "千葉県": [1551.5, 1772.5], "東京都": [1462.0, 1915.5], "神奈川県": [1352.0, 1908.5], "新潟県": [1226.5, 1476.5], "富山県": [1034.5, 1603.0], "石川県": [900.5, 1561.0], "福井県": [930.0, 1716.0], "山梨県": [1240.0, 1733.0], "長野県": [1160.5, 1667.0], "岐阜県": [1032.5, 1751.0], "静岡県": [1179.5, 1851.0], "愛知県": [1064.0, 1851.0], "三重県": [966.0, 1957.0], "滋賀県": [916.5, 1843.5], "京都府": [796.0, 1683.5], "大阪府": [802.5, 2157.5], "兵庫県": [754.0, 1886.5], "奈良県": [995.5, 2096.5], "和歌山県": [903.0, 2217.5], "鳥取県": [613.5, 1761.5], "島根県": [361.0, 1851.5], "岡山県": [614.5, 1919.0], "広島県": [482.5, 1986.5], "山口県": [318.5, 2045.0], "徳島県": [689.5, 2066.5], "香川県": [709.5, 1976.0], "愛媛県": [439.0, 2324.5], "高知県": [615.5, 2234.0], "福岡県": [219.0, 2146.5], "佐賀県": [99.0, 2097.0], "長崎県": [82.5, 2380.0], "熊本県": [242.0, 2268.0], "大分県": [332.5, 2233.0], "宮崎県": [309.5, 2318.5], "鹿児島県": [196.0, 2427.5], "沖縄県": [1732.0, 2323.5]};
// 収録範囲の表示（設定画面）。コース追加時に自動で追随する
let coverageNoteCache = '';
function coverageNote() {
  if (!coverageNoteCache) {
    const prefs = new Set();
    for (const c of COURSES) for (const pref of coursePrefs(c)) prefs.add(pref);
    coverageNoteCache = '現在' + prefs.size + '都道府県・' + COURSES.length +
      'コースを収録しています。未収録の県は今後の更新で追加予定です。';
  }
  return coverageNoteCache;
}
function coursePrefs(course) { return courseIndex(course).prefs; }
// 県ごとのコース数（収録判定用と、札所確認済みだけの金色判定用）は静的なので一度だけ数える
let prefCountsCache = null;
function prefCounts() {
  if (!prefCountsCache) {
    prefCountsCache = {};
    for (const c of COURSES) for (const pref of coursePrefs(c)) {
      const entry = prefCountsCache[pref] || (prefCountsCache[pref] = { total: 0, confirmed: 0 });
      entry.total++;
      if (isConfirmed(c)) entry.confirmed++;
    }
  }
  return prefCountsCache;
}
// 一部制覇の橙: 薄い橙から、進むほど濃い橙へ（全制覇の金色とは分ける）
function partialFill(ratio) {
  const from = [254, 215, 170], to = [251, 146, 60];
  const rgb = from.map((v, i) => Math.round(v + (to[i] - v) * ratio));
  return 'rgb(' + rgb.join(',') + ')';
}
// 県名ラベルは県の形の中（中心付近・やや上）に収まる位置を
// tools/make_pref_labels.py で計算済み（pref-labels.js）。
// 小さい県は文字サイズを下げ、県外・海上に置かない。
function prefLabelPos(pref) {
  return PREF_LABEL_POS[pref] || [...(PREF_MARK_POS[pref] || PREF_POS[pref]), 30];
}
// 地図SVGは初回に一度だけ組み立て、以後は色や選択が変わった県だけを
// 更新する（県の形のパス文字列を含むDOM全体を作り直さない）。
let mapBuilt = false;
const prefEls = {};      // 県名 -> { g, path, outline }
const prefMapState = {}; // 県名 -> 前回の表示状態（差分判定用）
let mapMarkerKey = null;
function prefMapInfo(pref, badgeCounts) {
  const counts = prefCounts()[pref] || { total: 0, confirmed: 0 };
  const n = counts.total, cn = counts.confirmed;
  const bn = badgeCounts[pref] || 0;
  const ratio = cn ? bn / cn : 0;
  const complete = cn > 0 && bn === cn;
  const partial = bn > 0 && !complete;
  const confirmingOnly = n > 0 && cn === 0;
  const state = complete ? 'complete'
    : partial ? 'partial'
    : confirmingOnly ? 'confirming'
    : n ? 'none' : 'unlisted';
  const fill = complete ? '#f59e0b'
    : partial ? partialFill(ratio)
    : confirmingOnly ? '#d1d5db'
    : n ? '#fef3c7' : '#e7e5e4';
  const cls = 'pref' + (n ? ' has-course' : '') +
    (partial ? ' pref-partial' : '') + (complete ? ' pref-complete' : '') +
    (confirmingOnly ? ' confirming-only' : '') +
    (selectedPref === pref ? ' selected' : '');
  return { n, cn, bn, ratio, complete, confirmingOnly, state, fill, cls };
}
function renderMap() {
  const badgeCounts = {};
  let earnedTotal = 0;
  for (const c of confirmedCourses()) {
    if (!hasBadge(c)) continue;
    earnedTotal++;
    for (const pref of coursePrefs(c)) badgeCounts[pref] = (badgeCounts[pref] || 0) + 1;
  }
  // 都道府県そのものの色で進み具合を見せる（円やピンは使わない）。
  // 未収録=薄灰、未制覇=通常色、一部制覇=橙（濃いほど多い）、
  // 県内すべて制覇だけ=濃い金色＋🏅、確認中だけの県=灰色＋？。
  const markers = [];
  if (!mapBuilt) {
    const shapes = [], labels = [];
    for (const pref of Object.keys(PREF_POS)) {
      const info = prefMapInfo(pref, badgeCounts);
      const d = PREF_PATHS[pref] || '';
      shapes.push('<g class="' + info.cls + '" data-pref="' + pref +
        '" data-state="' + info.state + '" data-badges="' + info.bn +
        '" data-confirmed="' + info.cn + '" data-ratio="' + info.ratio.toFixed(2) + '">' +
        '<path class="pref-shape" d="' + d + '" style="fill:' + info.fill +
        ';stroke:' + info.fill + '"></path>' +
        (selectedPref === pref
          ? '<path class="pref-selected-outline" d="' + d + '"></path>' : '') +
        '</g>');
      const [lx, ly, lfs] = prefLabelPos(pref);
      labels.push('<g class="pref-mark" data-pref="' + pref + '">' +
        '<text class="pref-name" x="' + lx + '" y="' + Math.round(ly + lfs * 0.35) +
        '" style="font-size:' + lfs + 'px">' + pref + '</text></g>');
      prefMapState[pref] = info;
    }
    $('#prefShapes').innerHTML = shapes.join('');
    $('#prefMarks').innerHTML = labels.join('');
    for (const g of document.querySelectorAll('#prefShapes .pref')) {
      prefEls[g.dataset.pref] = {
        g, path: g.querySelector('.pref-shape'),
        outline: g.querySelector('.pref-selected-outline'),
      };
    }
    mapBuilt = true;
  } else {
    for (const pref of Object.keys(PREF_POS)) {
      const info = prefMapInfo(pref, badgeCounts);
      const prev = prefMapState[pref];
      if (prev.cls === info.cls && prev.fill === info.fill &&
          prev.bn === info.bn && prev.state === info.state) continue;
      prefMapState[pref] = info;
      const els = prefEls[pref];
      els.g.setAttribute('class', info.cls);
      els.g.dataset.state = info.state;
      els.g.dataset.badges = info.bn;
      els.g.dataset.confirmed = info.cn;
      els.g.dataset.ratio = info.ratio.toFixed(2);
      els.path.setAttribute('style', 'fill:' + info.fill + ';stroke:' + info.fill);
      const wantOutline = selectedPref === pref;
      if (wantOutline && !els.outline) {
        const outline = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        outline.setAttribute('class', 'pref-selected-outline');
        outline.setAttribute('d', PREF_PATHS[pref] || '');
        els.g.appendChild(outline);
        els.outline = outline;
      } else if (!wantOutline && els.outline) {
        els.outline.remove();
        els.outline = null;
      }
    }
  }
  for (const pref of Object.keys(PREF_POS)) {
    const info = prefMapState[pref];
    const marker = info.complete ? '🏅' : info.confirmingOnly ? '？' : '';
    if (!marker) continue;
    const [lx, ly] = prefLabelPos(pref);
    const [mx, my] = PREF_MARKER_POS[pref] || [lx, ly + 50];
    markers.push('<text class="pref-marker' +
      (info.confirmingOnly ? ' confirming-mark' : '') + '" data-pref="' + pref +
      '" x="' + mx + '" y="' + (my + 13) + '">' + marker + '</text>');
  }
  const markerKey = markers.join('');
  if (markerKey !== mapMarkerKey) {
    mapMarkerKey = markerKey;
    $('#prefMarkers').innerHTML = markerKey;
  }
  const regionText = selectedPref ? selectedPref + 'のコースを表示中' : '全国を表示中';
  if ($('#regionLabel').textContent !== regionText) $('#regionLabel').textContent = regionText;
  const sel = selectedPref ? prefMapState[selectedPref] : null;
  const badgeText = '🏅 制覇バッジ ' + earnedTotal + ' / ' + confirmedCourses().length + ' 個' +
    (sel ? (sel.cn
      ? '（' + selectedPref + 'では ' + sel.bn + ' / ' + sel.cn + ' コース制覇' +
        (sel.bn === sel.cn ? '・県内すべて制覇🏅' : '') + '）'
      : '（' + selectedPref + 'は札所確認中）') : '');
  if ($('#mapBadgeInfo').textContent !== badgeText) $('#mapBadgeInfo').textContent = badgeText;
}
const MAP_FULL = [0, 0, 2090, 2600];
let mapView = MAP_FULL.slice();
let mapAnim = 0;
// 表示範囲を地図の中に収める（端の県も見切れない範囲で止める）
function clampMapView(v) {
  const w = Math.min(MAP_FULL[2], Math.max(240, v[2]));
  const h = Math.min(MAP_FULL[3], Math.max(240, v[3] * (w / v[2])));
  const x = Math.max(0, Math.min(MAP_FULL[2] - w, v[0]));
  const y = Math.max(0, Math.min(MAP_FULL[3] - h, v[1]));
  return [x, y, w, h];
}
let mapSvgEl = null;
let mapZoomed = false;
function setMapView(v) {
  mapView = clampMapView(v);
  if (!mapSvgEl) mapSvgEl = $('#japanMap');
  mapSvgEl.setAttribute('viewBox', mapView.map((n) => Math.round(n)).join(' '));
  // 拡大しているときだけ県名を出す（手動ズームでも同じ）
  const zoomed = mapView[2] < MAP_FULL[2] * 0.92;
  if (zoomed !== mapZoomed) {
    mapZoomed = zoomed;
    mapSvgEl.classList.toggle('zoomed', zoomed);
  }
}
function zoomMapTo(target) {
  const from = mapView.slice();
  const goal = clampMapView(target);
  const t0 = performance.now();
  const anim = ++mapAnim;
  const step = (now) => {
    if (anim !== mapAnim) return; // ドラッグ等で割り込まれたら止める
    const k = Math.min(1, (now - t0) / 450);
    const e = 1 - Math.pow(1 - k, 3);
    setMapView(from.map((v, i) => v + (goal[i] - v) * e));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
// 中心と大きさから表示範囲を作る
function viewAround(cx, cy, w, h) { return [cx - w / 2, cy - h / 2, w, h]; }
function prefShape(pref) {
  if (prefEls[pref]) return prefEls[pref].path;
  return document.querySelector(
    '#prefShapes .pref[data-pref="' + pref + '"] .pref-shape');
}
// 県の形の大きさは変わらないので、測った結果を使い回す
const prefBBoxCache = {};
function prefBBox(pref) {
  if (!prefBBoxCache[pref]) {
    const shape = prefShape(pref);
    if (!shape) return null;
    const bb = shape.getBBox();
    prefBBoxCache[pref] = { x: bb.x, y: bb.y, width: bb.width, height: bb.height };
  }
  return prefBBoxCache[pref];
}
function zoomToPref(pref) {
  if (!pref || !PREF_POS[pref]) { zoomMapTo(MAP_FULL); return; }
  // 県の形の大きさに合わせて、その県が中心に来るよう拡大する
  const bb = prefBBox(pref);
  let cx, cy, size = 760;
  if (bb) {
    cx = bb.x + bb.width / 2;
    cy = bb.y + bb.height / 2;
    size = Math.max(560, Math.min(900, Math.max(bb.width, bb.height) * 1.9));
  } else {
    [cx, cy] = PREF_MARK_POS[pref] || PREF_POS[pref];
  }
  zoomMapTo(viewAround(cx, cy, size, size));
}
// 地方全体（属する県すべての形）が収まる表示範囲にする。
// 代表県中心の拡大だと北海道のような端の県が見切れるため。
function zoomToRegion(prefs) {
  let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
  for (const pref of prefs) {
    const bb = prefBBox(pref);
    if (!bb) continue;
    x1 = Math.min(x1, bb.x); y1 = Math.min(y1, bb.y);
    x2 = Math.max(x2, bb.x + bb.width); y2 = Math.max(y2, bb.y + bb.height);
  }
  if (x2 < x1) { zoomMapTo(MAP_FULL); return; }
  const pad = 60;
  let w = (x2 - x1) + pad * 2;
  let h = (y2 - y1) + pad * 2;
  // 縦横比が極端だと地図が細長くなりすぎるので、余白を足して丸める
  if (h / w > 1.6) w = h / 1.6;
  if (h / w < 0.5) h = w * 0.5;
  zoomMapTo(viewAround((x1 + x2) / 2, (y1 + y2) / 2, w, h));
}
// ---- 地図のドラッグ（パン）とピンチズーム ----
// タップ（県選択）と判別するため、一定以上動いたらドラッグとして
// 直後の click を無効にする。
let mapDragMoved = false;
function initMapGestures() {
  const svg = $('#japanMap');
  const pointers = new Map();
  let startX = 0, startY = 0, startView = null;
  let pinchDist = 0, pinchView = null, pinchCenter = null;
  // 要素の位置・大きさは操作の間変わらないので、開始時に一度だけ測る
  // （pointermove のたびに測るとレイアウト計算が走る）
  let gestureRect = null;
  const rect = () => gestureRect || svg.getBoundingClientRect();
  // 画面座標→地図座標（viewBox の縦横比で要素の高さが変わる前提）
  const toMap = (clientX, clientY) => {
    const r = rect();
    return [mapView[0] + (clientX - r.left) / r.width * mapView[2],
            mapView[1] + (clientY - r.top) / r.height * mapView[3]];
  };
  svg.addEventListener('pointerdown', (e) => {
    mapAnim++; // 拡大アニメーション中なら止めて手動操作を優先
    gestureRect = svg.getBoundingClientRect();
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    try { svg.setPointerCapture(e.pointerId); } catch (_) {}
    if (pointers.size === 1) {
      startX = e.clientX; startY = e.clientY;
      startView = mapView.slice();
      mapDragMoved = false;
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchDist = Math.hypot(a[0] - b[0], a[1] - b[1]);
      pinchView = mapView.slice();
      pinchCenter = toMap((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      mapDragMoved = true;
    }
  });
  svg.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 1 && startView) {
      const dx = e.clientX - startX, dy = e.clientY - startY;
      if (!mapDragMoved && Math.hypot(dx, dy) < 8) return;
      mapDragMoved = true;
      const r = rect();
      setMapView([startView[0] - dx / r.width * startView[2],
                  startView[1] - dy / r.height * startView[3],
                  startView[2], startView[3]]);
    } else if (pointers.size === 2 && pinchView && pinchDist > 0) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (!dist) return;
      const scale = pinchDist / dist; // 指を広げると表示範囲が狭くなる＝拡大
      const w = pinchView[2] * scale, h = pinchView[3] * scale;
      // ピンチ開始時の中心の地点が、指の中心の下に来るようにする
      const r = rect();
      const fx = ((a[0] + b[0]) / 2 - r.left) / r.width;
      const fy = ((a[1] + b[1]) / 2 - r.top) / r.height;
      setMapView([pinchCenter[0] - fx * w, pinchCenter[1] - fy * h, w, h]);
    }
  });
  const endPointer = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size === 1) {
      // ピンチから指1本に戻ったら、残った指の位置で掴み直す（跳ね防止）
      const [[x, y]] = [...pointers.values()];
      startX = x; startY = y; startView = mapView.slice();
    }
    if (pointers.size === 0) { startView = null; pinchView = null; gestureRect = null; }
  };
  svg.addEventListener('pointerup', endPointer);
  svg.addEventListener('pointercancel', endPointer);
  // マウスホイールでも拡大・縮小（PC確認用）
  svg.addEventListener('wheel', (e) => {
    e.preventDefault();
    mapAnim++;
    const [mx, my] = toMap(e.clientX, e.clientY);
    const scale = e.deltaY < 0 ? 0.85 : 1 / 0.85;
    const w = mapView[2] * scale, h = mapView[3] * scale;
    const r = rect();
    const fx = (e.clientX - r.left) / r.width;
    const fy = (e.clientY - r.top) / r.height;
    setMapView([mx - fx * w, my - fy * h, w, h]);
  }, { passive: false });
}
function prefCourseCount(pref) {
  const entry = prefCounts()[pref];
  return entry ? entry.total : 0;
}
function prefConfirmedCount(pref) {
  const entry = prefCounts()[pref];
  return entry ? entry.confirmed : 0;
}
function selectPref(pref) {
  const msg = $('#mapMessage');
  if (pref && selectedPref !== pref && prefCourseCount(pref) === 0) {
    msg.textContent = pref + 'は、まだ収録していません。今後の更新で追加予定です。';
    msg.hidden = false;
    zoomToPref(pref);
    return;
  }
  nearbyPrefs = null;
  selectedPref = selectedPref === pref ? '' : pref;
  // 札所確認中コースだけの県は、コース一覧は見せつつ制覇できない旨を伝える
  if (selectedPref && prefConfirmedCount(selectedPref) === 0) {
    msg.textContent = selectedPref +
      'は札所確認中のため、まだ制覇できません。今後の更新で対応予定です。';
    msg.hidden = false;
  } else {
    msg.hidden = true;
  }
  renderMap();
  renderCourseList();
  zoomToPref(selectedPref);
}
// 地方ボタン（地方全体が収まるよう拡大して狙いやすくする）
const REGIONS = [
  ['北海道・東北', ['北海道', '青森県', '岩手県', '宮城県', '秋田県', '山形県', '福島県']],
  ['関東', ['茨城県', '栃木県', '群馬県', '埼玉県', '千葉県', '東京都', '神奈川県']],
  ['中部', ['新潟県', '富山県', '石川県', '福井県', '山梨県', '長野県', '岐阜県', '静岡県', '愛知県']],
  ['近畿', ['三重県', '滋賀県', '京都府', '大阪府', '兵庫県', '奈良県', '和歌山県']],
  ['中国・四国', ['鳥取県', '島根県', '岡山県', '広島県', '山口県', '徳島県', '香川県', '愛媛県', '高知県']],
  ['九州・沖縄', ['福岡県', '佐賀県', '長崎県', '熊本県', '大分県', '宮崎県', '鹿児島県', '沖縄県']],
];
function renderRegionBtns() {
  $('#regionBtns').innerHTML = REGIONS.map(([label], i) =>
    '<button type="button" data-region="' + i + '">' + label + '</button>').join('');
}

// ---- コース一覧 ----
function courseState(c) {
  if (!isConfirmed(c)) return 'todo';
  if (hasBadge(c)) return 'done';
  return courseProgress(c).done > 0 ? 'doing' : 'todo';
}
// 県を選ぶと、その県と地図上で近い県のコースを表示（位置情報権限は使わない）
function nearbyPrefList(pref) {
  const pos = (p) => PREF_MARK_POS[p] || PREF_POS[p];
  const [x, y] = pos(pref);
  return Object.keys(PREF_POS)
    .map((p) => [p, Math.hypot(pos(p)[0] - x, pos(p)[1] - y)])
    .sort((a, b) => a[1] - b[1]).slice(0, 6).map(([p]) => p);
}
let lastCourseName = null; // localStorage の読み直しを避ける（init と openCourse で更新）
function renderContinue() {
  const btn = $('#btnContinue');
  const name = lastCourseName;
  const c = COURSES.find((x) => x.name === name);
  if (!c) { btn.hidden = true; return; }
  const p = courseProgress(c);
  btn.textContent = '▶ 続きから：' + c.name +
    (p.total ? '（' + p.done + ' / ' + p.total + ' か所）' : '（札所は確認中）');
  btn.hidden = false;
}

// ---- 検索 ----
// 神様名の表記ゆれを正式名に寄せる（恵比須・恵美寿なども恵比寿で探せる）
const GOD_VARIANTS = {
  '恵比寿': ['恵比須', '恵比寿神', '恵比須神', '恵比須天', '恵美寿'],
  '大黒天': ['大国神'],
  '毘沙門天': ['毘沙門'],
  '弁財天': ['弁才天', '男弁財天'],
  '寿老人': ['寿老神'],
  '布袋尊': ['布袋'],
};
const GOD_CANON = {};
for (const [canon, vars] of Object.entries(GOD_VARIANTS)) {
  GOD_CANON[canon] = canon;
  for (const v of vars) GOD_CANON[v] = canon;
}
function canonGod(god) { return GOD_CANON[god] || god; }
// かな読み辞書（神様名・都道府県・主要地名）。カタカナ入力もひらがなに寄せて引く
const KANA_ALIASES = {
  'えびす': '恵比寿', 'だいこくてん': '大黒天', 'だいこく': '大黒天',
  'びしゃもんてん': '毘沙門天', 'びしゃもん': '毘沙門天',
  'べんざいてん': '弁財天', 'ふくろくじゅ': '福禄寿',
  'じゅろうじん': '寿老人', 'ほていそん': '布袋尊', 'ほてい': '布袋尊',
  'きっしょうてん': '吉祥天',
  'ほっかいどう': '北海道', 'あおもり': '青森県', 'いわて': '岩手県',
  'みやぎ': '宮城県', 'あきた': '秋田県', 'やまがた': '山形県',
  'ふくしま': '福島県', 'いばらき': '茨城県', 'とちぎ': '栃木県',
  'ぐんま': '群馬県', 'さいたま': '埼玉県', 'ちば': '千葉県',
  'とうきょう': '東京都', 'かながわ': '神奈川県', 'にいがた': '新潟県',
  'とやま': '富山県', 'いしかわ': '石川県', 'ふくい': '福井県',
  'やまなし': '山梨県', 'ながの': '長野県', 'ぎふ': '岐阜県',
  'しずおか': '静岡県', 'あいち': '愛知県', 'みえ': '三重県',
  'しが': '滋賀県', 'きょうと': '京都府', 'おおさか': '大阪府',
  'ひょうご': '兵庫県', 'なら': '奈良県', 'わかやま': '和歌山県',
  'とっとり': '鳥取県', 'しまね': '島根県', 'おかやま': '岡山県',
  'ひろしま': '広島県', 'やまぐち': '山口県', 'とくしま': '徳島県',
  'かがわ': '香川県', 'えひめ': '愛媛県', 'こうち': '高知県',
  'ふくおか': '福岡県', 'さが': '佐賀県', 'ながさき': '長崎県',
  'くまもと': '熊本県', 'おおいた': '大分県', 'みやざき': '宮崎県',
  'かごしま': '鹿児島県', 'おきなわ': '沖縄県',
  'あさくさ': '浅草', 'はこだて': '函館', 'せんだい': '仙臺',
  'よこはま': '横浜', 'かわさき': '川崎', 'かまくら': '鎌倉',
  'いちかわ': '市川', 'ふなばし': '船橋', 'つるみ': '鶴見',
  'なごや': '名古屋', 'こうべ': '神戸', 'ひめじ': '姫路',
  'さっぽろ': '札幌', 'はかた': '博多', 'まつやま': '松山',
  'なは': '那覇', 'しぶや': '渋谷', 'しんじゅく': '新宿',
  'いけぶくろ': '池袋', 'うえの': '上野', 'にほんばし': '日本橋',
  'ぎんざ': '銀座', 'あきはばら': '秋葉原', 'すみだ': '墨田',
  'めぐろ': '目黒', 'せたがや': '世田谷', 'すぎなみ': '杉並',
  'ねりま': '練馬', 'いたばし': '板橋', 'あだち': '足立',
  'かつしか': '葛飾', 'えどがわ': '江戸川', 'さかい': '堺',
  'うじ': '宇治', 'おおつ': '大津',
};
function normalizeSearch(s) {
  return String(s).toLowerCase()
    .replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}
function searchTokens(kw) {
  return normalizeSearch(kw).split(/[\s　]+/).filter(Boolean);
}
// 都道府県名・その略称（京都・東京など）は、その県のコースだけに当てる。
// 「京都」が「東京都」に誤一致しないようにするため
function prefForToken(token) {
  for (const pref of Object.keys(PREF_POS)) {
    if (token === pref || token === pref.replace(/(都|府|県)$/, '')) return pref;
  }
  return '';
}
// 検索語の解釈はコースごとに繰り返さず、語ごとに一度だけ行う
function resolveToken(token) {
  if (KANA_ALIASES[token]) return resolveToken(KANA_ALIASES[token]);
  // かなの途中まで（えび・あさ等）でも読み辞書を引く
  if (/^[ぁ-んー]{2,}$/.test(token)) {
    const hits = Object.keys(KANA_ALIASES).filter((k) => k.startsWith(token));
    if (hits.length) return { any: hits.map((k) => resolveToken(KANA_ALIASES[k])) };
  }
  const pref = prefForToken(token);
  if (pref) return { pref };
  const godCanon = GOD_CANON[token];
  if (godCanon) return { god: godCanon };
  return { text: token };
}
function matchesResolved(course, resolved) {
  const idx = courseIndex(course);
  if (resolved.any) return resolved.any.some((r) => matchesResolved(course, r));
  if (resolved.pref) return idx.prefs.includes(resolved.pref);
  if (resolved.god) return idx.godsCanon.has(resolved.god);
  // 備考（note）は検索対象にしない
  return course.name.includes(resolved.text) ||
    idx.stationText.includes(resolved.text) ||
    idx.areaStripped.includes(resolved.text);
}
function tokenMatchesCourse(course, token) {
  return matchesResolved(course, resolveToken(token));
}
const FILTER_LABELS = { doing: '進行中', todo: '未訪問', done: '制覇済み' };
// いまの絞り込み条件をチップで出し、個別解除と一括解除ができるようにする
function renderActiveConditions(kw) {
  const box = $('#activeConditions');
  const chips = [];
  if (kw) chips.push(['search', '検索「' + kw + '」']);
  if (selectedPref) chips.push(['pref', selectedPref]);
  if (nearbyPrefs) chips.push(['nearby', '近くのコース']);
  if (listFilter !== 'all') chips.push(['filter', FILTER_LABELS[listFilter]]);
  box.hidden = !chips.length;
  box.innerHTML = chips.map(([key, label]) =>
    '<button type="button" class="cond-chip" data-clear="' + key +
    '" aria-label="' + esc(label) + 'の条件を解除">' + esc(label) + ' ×</button>').join('') +
    (chips.length ? '<button type="button" class="cond-clear-all" data-clear="all">条件をすべて解除</button>' : '');
}
function clearConditions(which) {
  if (which === 'all' || which === 'search') $('#search').value = '';
  if (which === 'all' || which === 'pref') {
    selectedPref = '';
    $('#mapMessage').hidden = true;
    zoomToPref('');
  }
  if (which === 'all' || which === 'nearby') {
    nearbyPrefs = null;
    $('#btnNearbyClear').hidden = true;
    $('#nearbyInfo').textContent = '';
  }
  if (which === 'all' || which === 'filter') {
    listFilter = 'all';
    for (const x of document.querySelectorAll('#filterChips button')) {
      x.classList.toggle('active', x.dataset.filter === 'all');
    }
  }
  renderMap();
  renderCourseList();
}

function renderCourseList() {
  const kw = $('#search').value.trim();
  const tokens = searchTokens(kw);
  // 検索中は地図・近くのコースを畳んで、結果を検索欄のすぐ下に出す
  $('#courseListView').classList.toggle('searching', tokens.length > 0);
  const resolved = tokens.map(resolveToken);
  const list = COURSES.filter((c) =>
    (nearbyPrefs ? coursePrefs(c).some((p) => nearbyPrefs.includes(p))
      : (!selectedPref || coursePrefs(c).includes(selectedPref))) &&
    (listFilter === 'all' || courseState(c) === listFilter) &&
    resolved.every((r) => matchesResolved(c, r)));
  $('#courseCount').textContent = tokens.length
    ? '検索結果 ' + list.length + ' 件'
    : '収録コース ' + COURSES.length + ' 件' +
      (nearbyPrefs ? '（近くのコース ' + list.length + ' 件）'
        : (listFilter !== 'all' ? '（絞り込み結果 ' + list.length + ' 件）' : ''));
  renderActiveConditions(kw);
  $('#listEmpty').hidden = list.length > 0;
  $('#courseList').innerHTML = list.map((c) => {
    const p = courseProgress(c);
    const pct = p.total ? Math.round((p.done / p.total) * 100) : 0;
    return '<button type="button" class="course-item" data-course="' + esc(c.name) + '">' +
      '<span class="meta"><span class="name">' + (hasBadge(c) ? '🏅 ' : '') + esc(c.name) + '</span>' +
      '<span class="area" style="display:block">' + esc(c.area) +
      (p.total ? '・札所' + p.total + 'か所' : '・札所は確認中') + '</span></span>' +
      '<span class="prog">' + (hasBadge(c) ? '制覇'
        : !p.total ? '確認中'
        : (p.done ? p.done + '/' + p.total + '（' + pct + '%）' : '')) + '</span>' +
      '<span class="chev">›</span></button>';
  }).join('');
  renderContinue();
}

// ---- コース詳細 ----
function openCourse(name) {
  const found = COURSES.find((c) => c.name === name);
  if (!found) return;
  if (!currentCourse) listScrollY = window.scrollY;
  currentCourse = found;
  lastCourseName = name;
  localStorage.setItem(LS_LAST, name);
  const groups = groupedStations(currentCourse);
  startStation = groups.length ? groups[0].name : '';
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
  window.scrollTo(0, listScrollY);
}


// ---- 制覇バッジ ----
function loadBadges() { return loadRecord(LS_BADGES); }
function saveBadges() { saveRecord(LS_BADGES, badges); }
function loadRevokedBadges() { return loadRecord(LS_BADGES_REVOKED); }
function saveRevokedBadges() { saveRecord(LS_BADGES_REVOKED, revokedBadges); }
function hasBadge(course) { return !!badges[course.name]; }
function badgeCount() { return confirmedCourses().filter((c) => hasBadge(c)).length; }
// 全札所チェック済みならバッジを授与する（一度獲得したら保持。取り消し済みは再授与しない）。新規獲得なら true
function awardBadgeIfComplete(course, save = true) {
  const p = courseProgress(course);
  if (!p.total || p.done < p.total || hasBadge(course) || revokedBadges[course.name]) return false;
  const dates = groupedStations(course).map((g) => visits[visitKey(course.name, g.name)])
    .filter((d) => d && d !== DATE_UNSET).sort();
  badges[course.name] = dates.length ? dates[dates.length - 1] : todayStr();
  if (save) saveBadges();
  return true;
}
// 既に満願のコースには、初回起動時にバッジを補完する
function backfillBadges() {
  let changed = false;
  for (const c of COURSES) if (awardBadgeIfComplete(c, false)) changed = true;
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
let badgesDirty = true;
function renderBadges() {
  const earned = [], rest = [];
  for (const c of confirmedCourses()) (hasBadge(c) ? earned : rest).push(c);
  $('#badgeCount').textContent =
    '獲得バッジ ' + earned.length + ' / ' + confirmedCourses().length + ' 個';
  // バッジ画面を開いていないときは、カード一覧の再構築を次に開くときまで後回しする
  if (curTab !== 'badges') { badgesDirty = true; return; }
  badgesDirty = false;
  const shown = badgeFilter === 'earned' ? earned : earned.concat(rest);
  $('#badgeEmpty').hidden = shown.length > 0;
  $('#badgeGrid').innerHTML = shown.map((c) => {
    const got = hasBadge(c);
    return '<button type="button" class="badge-card' + (got ? ' earned' : ' unearned') +
      '" data-course="' + esc(c.name) + '">' + badgeMedalHtml(c, got) +
      '<span class="badge-name">' + esc(c.name) + '</span>' +
      '<span class="badge-area">' + esc(c.area) + '</span>' +
      '<span class="badge-date">' + (got ? '🏅 ' + esc(badges[c.name]) + ' 制覇' : 'まだです') + '</span>' +
      '</button>';
  }).join('');
}
function showCelebrate(course) {
  $('#celebrateBadge').innerHTML = badgeMedalHtml(course, true);
  $('#celebrateText').textContent =
    course.name + 'を制覇しました。バッジを獲得しました！（' + badges[course.name] + '）';
  $('#celebrate').hidden = false;
}
function hideCelebrate() { $('#celebrate').hidden = true; }
// バッジの取り消し（間違えて記録したとき用）。札所のチェックは残す。
// 取り消したままだと満願のまま再授与されてしまうので、取り消し済みとして覚え、
// チェックを外して未満願に戻した時点でその記憶を消す（再び満願で再獲得できる）。
function revokeBadge(course) {
  if (!hasBadge(course)) return;
  if (!confirm(course.name + 'の制覇バッジを取り消しますか？\n' +
      '札所のチェックはそのまま残ります。地図の色とバッジ数も戻ります。')) return;
  const prevDate = badges[course.name];
  delete badges[course.name];
  revokedBadges[course.name] = true;
  saveBadges(); saveRevokedBadges();
  renderDetail(); renderMap(); renderBadges(); renderCourseList();
  showToast(course.name + 'のバッジを取り消しました', () => {
    badges[course.name] = prevDate;
    delete revokedBadges[course.name];
    saveBadges(); saveRevokedBadges();
    renderDetail(); renderMap(); renderBadges(); renderCourseList();
  });
}
// チェック変更後に呼ぶ: 新規満願ならお祝い、地図・一覧・バッジ表示を更新
function afterVisitChange(course) {
  const p = courseProgress(course);
  if (p.total && p.done < p.total && revokedBadges[course.name]) {
    delete revokedBadges[course.name];
    saveRevokedBadges();
  }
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
  ['unvisitedOnly', '未訪問だけ回る'],
];
function orderedStations(c) {
  const list = groupedStations(c);
  if (!list.length) return list;
  const idx = Math.max(0, list.findIndex((g) => g.name === startStation));
  const visited = (g) => !!visits[visitKey(c.name, g.name)];
  if (routeMode === 'reverse') {
    const rev = list.slice().reverse();
    const ri = rev.findIndex((g) => g.name === list[idx].name);
    return rev.slice(ri).concat(rev.slice(0, ri));
  }
  const rotated = list.slice(idx).concat(list.slice(0, idx));
  if (routeMode === 'unvisited') {
    const [first, ...rest] = rotated;
    return [first, ...rest.filter((g) => !visited(g)), ...rest.filter(visited)];
  }
  if (routeMode === 'unvisitedOnly') return rotated.filter((g) => !visited(g));
  return rotated;
}

function naviUrl(c) {
  const prefs = coursePrefs(c).join(' ');
  const names = orderedStations(c).map((g) => g.name + ' ' + prefs + ' ' + c.area);
  if (names.length < 1) return '';
  const enc = encodeURIComponent;
  if (names.length === 1)
    return 'https://www.google.com/maps/dir/?api=1&destination=' + enc(names[0]) + '&travelmode=' + travelModeFor(c);
  const waypoints = names.slice(1, -1).map(enc).join('|');
  return 'https://www.google.com/maps/dir/?api=1' +
    '&origin=' + enc(names[0]) +
    '&destination=' + enc(names[names.length - 1]) +
    (waypoints ? '&waypoints=' + waypoints : '') +
    '&travelmode=' + travelModeFor(c);
}
function renderRouteBox(c, groups, order) {
  const box = $('#routeBox');
  box.hidden = !groups.length;
  if (!groups.length) return;
  if (!groups.some((g) => g.name === startStation)) startStation = groups[0].name;
  $('#startSelect').innerHTML = groups.map((g) =>
    '<option value="' + esc(g.name) + '"' + (g.name === startStation ? ' selected' : '') + '>' +
    esc(g.name) + '（' + esc(g.gods.join('・')) + '）</option>').join('');
  $('#routeBtns').innerHTML = ROUTES.map(([mode, label]) =>
    '<button type="button" data-route="' + mode + '"' +
    (mode === routeMode ? ' class="active"' : '') + '>' + label + '</button>').join('');
  // 順路・移動手段ボタンのクリックは init のイベント委譲で受ける
  const travelMode = travelModeFor(c);
  $('#travelBtns').innerHTML = [['walking', '🚶 徒歩'], ['driving', '🚗 車']].map(([mode, label]) =>
    '<button type="button" data-travel="' + mode + '"' +
    (mode === travelMode ? ' class="active"' : '') + '>' + label + '</button>').join('');

  $('#btnNavi').textContent =
    '🧭 この順路でナビ開始（' + (travelMode === 'driving' ? '車' : '徒歩') + '）';
  const orderNames = order.map((g) => g.name);
  $('#routeHint').textContent = orderNames.length
    ? '順路：' + orderNames.join(' → ') + '（距離や所要時間はGoogleマップで確認できます）'
    : '未訪問の札所はありません。全部回っています🎉';
  $('#btnNavi').disabled = !orderNames.length;
}
// ---- 訪問チェック時の現在地確認（任意機能） ----
// 座標が確認できた札所だけ対象。現在地・距離は保存も送信もしない。
// 許可なし・座標なし・取得失敗・精度不良のときは通常どおり記録する。
function gpsCheckEnabled() { return localStorage.getItem(LS_GPS) === 'on'; }
function stationCoord(course, stationName) {
  return (typeof STATION_COORDS !== 'undefined' &&
    STATION_COORDS[visitKey(course.name, stationName)]) || null;
}
function distanceMeters(lat1, lon1, lat2, lon2) {
  const rad = (d) => d * Math.PI / 180;
  const dLat = rad(lat2 - lat1), dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
// 精度誤差を差し引いても1km以上離れているときだけ確認する
function farFromStation(coord, lat, lon, accuracy) {
  if (!coord || !isFinite(lat) || !isFinite(lon)) return null;
  if (accuracy && accuracy > 1000) return null; // 精度不良は通常記録
  const dist = distanceMeters(coord[0], coord[1], lat, lon);
  return dist - (accuracy || 0) >= 1000 ? dist : null;
}
let gpsPending = null; // { course, stationName, key, chk, timer }
function finishGpsCheck(record) {
  const pending = gpsPending;
  if (!pending) return;
  gpsPending = null;
  clearTimeout(pending.timer);
  pending.chk.disabled = false;
  if (record) {
    visits[pending.key] = visits[pending.key] || todayStr();
    saveVisits();
    afterVisitChange(pending.course);
  } else {
    pending.chk.checked = false;
    renderDetail();
  }
}
window.__onLocation = (lat, lon, accuracy) => {
  if (!gpsPending) return;
  const coord = stationCoord(gpsPending.course, gpsPending.stationName);
  const dist = farFromStation(coord, lat, lon, accuracy);
  if (dist === null) { finishGpsCheck(true); return; }
  const km = dist >= 10000 ? Math.round(dist / 1000) : Math.round(dist / 100) / 10;
  const ok = confirm(gpsPending.stationName + 'から約' + km +
    'km離れているようです。間違いないですか？');
  finishGpsCheck(ok);
};
window.__onLocationError = () => finishGpsCheck(true);
function checkVisitWithGps(course, stationName, chk) {
  const coord = stationCoord(course, stationName);
  if (!gpsCheckEnabled() || !coord ||
      !(window.AndroidLocation && window.AndroidLocation.requestLocation)) {
    return false; // 通常記録に任せる
  }
  gpsPending = {
    course, stationName, chk,
    key: visitKey(course.name, stationName),
    timer: setTimeout(() => finishGpsCheck(true), 10000),
  };
  chk.disabled = true;
  showToast('現在地を確認しています…');
  try { window.AndroidLocation.requestLocation(); }
  catch (e) { finishGpsCheck(true); }
  return true;
}
function applyGpsSetting(on) {
  localStorage.setItem(LS_GPS, on ? 'on' : 'off');
  for (const b of document.querySelectorAll('#gpsBtns button'))
    b.classList.toggle('active', (b.dataset.gps === 'on') === on);
}
function renderDetail() {
  const c = currentCourse;
  const groups = groupedStations(c);
  const order = orderedStations(c);
  const today = todayStr();
  $('#detailTitle').textContent = c.name;
  $('#detailMeta').textContent = c.area +
    (c.stations.length ? '・札所' + groups.length + 'か所' : '・札所は確認中');
  $('#detailNote').textContent = c.note || '';
  $('#detailNote').hidden = !c.note;
  const p = courseProgress(c);
  const pct = p.total ? Math.round((p.done / p.total) * 100) : 0;
  $('#progressBar').style.width = pct + '%';
  $('#progressText').textContent = p.total ?
    '達成率 ' + pct + '%（' + p.done + ' / ' + p.total + ' か所）' +
    (pct === 100 ? '　🎉 満願です！' : '') :
    '札所確認中のため、まだ制覇できません。分かり次第、追加します。';
  const db = $('#detailBadge');
  db.hidden = !hasBadge(c);
  if (hasBadge(c)) {
    db.innerHTML = badgeMedalHtml(c, true) +
      '<span class="detail-badge-text">🏅 制覇バッジ（' + esc(badges[c.name]) + '）</span>' +
      '<button type="button" id="btnRevokeBadge">バッジを取り消す</button>';
  }
  renderRouteBox(c, groups, order);
  $('#stationList').innerHTML = order.map((g, i) => {
    const v = visits[visitKey(c.name, g.name)];
    const benefit = benefitFor(g.gods.join('・'));
    return '<div class="station-item' + (v ? ' done' : '') + '">' +
      '<span class="order">' + (i + 1) + '</span>' +
      '<input type="checkbox" class="visit-check" data-station="' + esc(g.name) + '"' +
      (v ? ' checked' : '') + ' aria-label="' + esc(g.name) + 'に行った">' +
      '<div class="meta"><div class="name">' + esc(g.name) + '</div>' +
      '<div class="god">' + esc(g.gods.join('・')) + '</div>' +
      (benefit ? '<div class="benefit">ご利益：' + esc(benefit) + '</div>' : '') +
      (v === DATE_UNSET ? '<div class="benefit">日付未設定</div>' : '') + '</div>' +
      '<input type="date" class="date visit-date" data-station="' + esc(g.name) + '" value="' +
      toInputDate(v && v !== DATE_UNSET ? v : '') + '"' + (v ? '' : ' hidden') +
      ' max="' + toInputDate(today) + '" aria-label="' + esc(g.name) + 'に行った日付">' +
      '<button type="button" class="map" data-station="' + esc(g.name) + '">地図</button>' +
      '</div>';
  }).join('');
  // チェック・日付・地図ボタンの操作は init のイベント委譲で受ける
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
let tabBtnEls = null, tabSectionEls = null;
function switchTab(tab) {
  curTab = tab;
  updateBannerVisibility();
  if (!tabBtnEls) {
    tabBtnEls = [...document.querySelectorAll('#tabs button')];
    tabSectionEls = [...document.querySelectorAll('.tab')];
  }
  for (const b of tabBtnEls) b.classList.toggle('active', b.dataset.tab === tab);
  for (const s of tabSectionEls) s.classList.toggle('active', s.id === 'tab-' + tab);
  if (tab === 'badges' && badgesDirty) renderBadges();
  window.scrollTo(0, 0);
}
function showGuide() { $('#guide').hidden = false; }
function hideGuide() {
  $('#guide').hidden = true;
  localStorage.setItem(LS_GUIDE, '1');
}

// ---- 記録のバックアップ（書き出し・読み込み・リセット） ----
function exportData() {
  return JSON.stringify({
    app: 'zenkoku-shichifukujin-meguri', version: APP_VERSION,
    exportedAt: todayStr(), visits, badges, badgesRevoked: revokedBadges, travelModes,
  }, null, 2);
}
function importData(text) {
  const data = JSON.parse(text);
  if (!data || typeof data.visits !== 'object' || typeof data.badges !== 'object')
    throw new Error('形式が違います');
  visits = data.visits || {};
  badges = data.badges || {};
  revokedBadges = (data.badgesRevoked && typeof data.badgesRevoked === 'object')
    ? data.badgesRevoked : {};
  travelModes = sanitizeTravelModes(data.travelModes); // 旧バックアップは未設定（徒歩）
  saveVisits(); saveBadges(); saveRevokedBadges(); saveTravelModes();
  backfillBadges();
  renderMap(); renderCourseList(); renderBadges();
  if (currentCourse) renderDetail();
}
function applyFontSize(size) {
  document.body.classList.toggle('font-large', size === 'large');
  localStorage.setItem(LS_FONT, size);
  for (const b of document.querySelectorAll('#fontSizeBtns button'))
    b.classList.toggle('active', b.dataset.font === size);
}
// 戻るボタン: 案内/お祝い→閉じる、詳細→一覧、他タブ→コース、最後は終了（false）
function handleBack() {
  if (!$('#guide').hidden) { hideGuide(); return true; }
  if (!$('#celebrate').hidden) { hideCelebrate(); return true; }
  if (currentCourse) { closeCourse(); return true; }
  if (curTab !== 'courses') { switchTab('courses'); return true; }
  return false;
}
window.__handleBack = handleBack;

function init() {
  for (const b of document.querySelectorAll('#tabs button'))
    b.addEventListener('click', () => switchTab(b.dataset.tab));
  $('#search').addEventListener('input', renderCourseList);
  $('#btnEmptyClear').addEventListener('click', () => clearConditions('all'));
  for (const b of document.querySelectorAll('#filterChips button'))
    b.addEventListener('click', () => {
      listFilter = b.dataset.filter;
      for (const x of document.querySelectorAll('#filterChips button'))
        x.classList.toggle('active', x === b);
      renderCourseList();
    });
  $('#btnContinue').addEventListener('click', () => {
    if (lastCourseName) openCourse(lastCourseName);
  });
  $('#nearbyPref').innerHTML = Object.keys(PREF_POS).map((p) =>
    '<option value="' + p + '">' + p + '</option>').join('');
  $('#btnNearby').addEventListener('click', () => {
    const pref = $('#nearbyPref').value;
    nearbyPrefs = nearbyPrefList(pref);
    selectedPref = '';
    $('#btnNearbyClear').hidden = false;
    $('#nearbyInfo').textContent = pref + 'と近隣（' + nearbyPrefs.join('・') + '）のコースを表示中です。';
    renderMap(); renderCourseList();
  });
  $('#btnNearbyClear').addEventListener('click', () => {
    nearbyPrefs = null;
    $('#btnNearbyClear').hidden = true;
    $('#nearbyInfo').textContent = '';
    renderCourseList();
  });
  for (const b of document.querySelectorAll('#badgeFilter button'))
    b.addEventListener('click', () => {
      badgeFilter = b.dataset.bfilter;
      for (const x of document.querySelectorAll('#badgeFilter button'))
        x.classList.toggle('active', x === b);
      renderBadges();
    });
  $('#toastUndo').addEventListener('click', () => {
    if (undoSnapshot) undoSnapshot();
    undoSnapshot = null;
    $('#toast').hidden = true;
  });
  renderRegionBtns();
  initMapGestures();
  // 一覧・カード・札所などのクリックは親要素で一度だけ受ける（イベント委譲）。
  // 再描画のたびに数百個のリスナーを付け直す無駄をなくす。
  $('#regionBtns').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-region]');
    if (!b) return;
    $('#mapMessage').hidden = true;
    zoomToRegion(REGIONS[Number(b.dataset.region)][1]);
  });
  $('#activeConditions').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-clear]');
    if (b) clearConditions(b.dataset.clear);
  });
  $('#courseList').addEventListener('click', (e) => {
    const b = e.target.closest('.course-item');
    if (b) openCourse(b.dataset.course);
  });
  $('#badgeGrid').addEventListener('click', (e) => {
    const card = e.target.closest('.badge-card');
    if (!card) return;
    switchTab('courses');
    openCourse(card.dataset.course);
  });
  $('#routeBtns').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-route]');
    if (!b) return;
    routeMode = b.dataset.route;
    renderDetail();
  });
  $('#travelBtns').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-travel]');
    if (!b || !currentCourse) return;
    travelModes[currentCourse.name] = b.dataset.travel; // このコースだけ次回も覚えておく
    saveTravelModes();
    renderDetail();
  });
  $('#detailBadge').addEventListener('click', (e) => {
    if (e.target.closest('#btnRevokeBadge') && currentCourse) revokeBadge(currentCourse);
  });
  $('#stationList').addEventListener('click', (e) => {
    const btn = e.target.closest('.station-item .map');
    if (btn && currentCourse) openExternal(mapUrl(currentCourse, btn.dataset.station));
  });
  $('#stationList').addEventListener('change', (e) => {
    const c = currentCourse;
    if (!c) return;
    if (e.target.classList.contains('visit-check')) {
      const chk = e.target;
      const key = visitKey(c.name, chk.dataset.station);
      if (chk.checked) {
        if (checkVisitWithGps(c, chk.dataset.station, chk)) return;
        visits[key] = visits[key] || todayStr();
        saveVisits();
        afterVisitChange(c);
      } else {
        const prev = visits[key];
        delete visits[key];
        saveVisits();
        afterVisitChange(c);
        showToast(chk.dataset.station + 'のチェックを外しました', () => {
          visits[key] = prev;
          saveVisits();
          afterVisitChange(c);
        });
      }
    } else if (e.target.classList.contains('visit-date')) {
      const inp = e.target;
      const key = visitKey(c.name, inp.dataset.station);
      let val = fromInputDate(inp.value);
      if (val && val > todayStr()) {
        val = todayStr();
        showToast('未来の日付は今日の日付に直しました');
      }
      // 日付を消しても記録は消さない（記録削除はチェックを外す操作だけ）
      visits[key] = val || DATE_UNSET;
      saveVisits();
      afterVisitChange(c);
    }
  }, true);
  $('#japanMap').addEventListener('click', (e) => {
    if (mapDragMoved) { mapDragMoved = false; return; } // ドラッグ直後は県選択しない
    // まず県の形そのものへのタップ、県境や海側は一番近い県で拾う
    const shape = e.target.closest ? e.target.closest('#prefShapes .pref') : null;
    if (shape) { selectPref(shape.dataset.pref); return; }
    const svg = $('#japanMap');
    const pt = svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    const loc = pt.matrixTransform(svg.getScreenCTM().inverse());
    let best = '', bestDist = 1e9;
    for (const pref of Object.keys(PREF_POS)) {
      const [x, y] = PREF_MARK_POS[pref] || PREF_POS[pref];
      const d = Math.hypot(x - loc.x, y - loc.y);
      if (d < bestDist) { bestDist = d; best = pref; }
    }
    if (best && bestDist < 200) selectPref(best);
  });
  $('#btnAllRegions').addEventListener('click', () => { selectedPref=''; nearbyPrefs=null; $('#btnNearbyClear').hidden=true; $('#nearbyInfo').textContent=''; $('#mapMessage').hidden=true; renderMap(); renderCourseList(); zoomToPref(''); });
  $('#btnBack').addEventListener('click', closeCourse);
  $('#startSelect').addEventListener('change', (e) => { startStation = e.target.value; renderDetail(); });
  $('#btnNavi').addEventListener('click', () => {
    if (currentCourse) { const u = naviUrl(currentCourse); if (u) openExternal(u); }
  });
  $('#btnCelebrateClose').addEventListener('click', hideCelebrate);
  $('#btnCelebrateBadges').addEventListener('click', () => { hideCelebrate(); switchTab('badges'); });
  $('#btnGuide').addEventListener('click', showGuide);
  $('#btnGuideClose').addEventListener('click', hideGuide);
  // 設定：アプリ情報（使い方・プライバシーは外ページ、スコアシートと同じ並び）
  for (const [id, url] of [['linkHelp', HELP_URL], ['linkPrivacy', PRIVACY_URL],
                           ['linkFeedback', FEEDBACK_URL]])
    $('#' + id).addEventListener('click', () => openExternal(url));
  $('#btnCheckUpdate').addEventListener('click', () => checkForUpdate(true));
  $('#btnExport').addEventListener('click', () => {
    const text = exportData();
    if (window.AndroidShare && window.AndroidShare.shareText) {
      window.AndroidShare.shareText('全国七福神めぐり 記録バックアップ', text);
      $('#backupStatus').textContent = '書き出しの共有画面を開きました。ファイルに保存しておくと安心です。';
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      a.download = 'shichifukujin-backup.json';
      a.click();
      URL.revokeObjectURL(a.href);
      $('#backupStatus').textContent = '記録を書き出しました（shichifukujin-backup.json）。';
    }
  });
  $('#btnImport').addEventListener('click', () => $('#importFile').click());
  $('#importFile').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    file.text().then((text) => {
      if (!confirm('読み込むと、今の記録はファイルの内容に置き換わります。よろしいですか？')) return;
      try {
        importData(text);
        $('#backupStatus').textContent = '記録を読み込みました。';
        showToast('記録を読み込みました');
      } catch (err) {
        $('#backupStatus').textContent = '読み込めませんでした。書き出したファイルを選んでください。';
      }
    });
    e.target.value = '';
  });
  $('#btnReset').addEventListener('click', () => {
    if (!confirm('回った記録とバッジをすべて消します。よろしいですか？')) return;
    const prevVisits = visits, prevBadges = badges, prevRevoked = revokedBadges, prevTravelModes = travelModes;
    visits = {}; badges = {}; revokedBadges = {}; travelModes = {};
    saveVisits(); saveBadges(); saveRevokedBadges(); saveTravelModes();
    renderMap(); renderCourseList(); renderBadges();
    if (currentCourse) renderDetail();
    $('#backupStatus').textContent = '記録をすべて消しました。';
    showToast('記録をすべて消しました', () => {
      visits = prevVisits; badges = prevBadges; revokedBadges = prevRevoked; travelModes = prevTravelModes;
      saveVisits(); saveBadges(); saveRevokedBadges(); saveTravelModes();
      renderMap(); renderCourseList(); renderBadges();
      if (currentCourse) renderDetail();
    });
  });
  for (const b of document.querySelectorAll('#fontSizeBtns button'))
    b.addEventListener('click', () => applyFontSize(b.dataset.font));
  applyFontSize(localStorage.getItem(LS_FONT) || 'standard');
  for (const b of document.querySelectorAll('#gpsBtns button'))
    b.addEventListener('click', () => {
      if (b.dataset.gps !== 'on') { applyGpsSetting(false); return; }
      if (!localStorage.getItem(LS_GPS_EXPLAINED)) {
        const ok = confirm(
          '訪問チェックのときに現在地を確認し、札所から大きく離れているときだけ' +
          '「間違いないですか？」とお聞きします。\n\n' +
          '現在地はその場の確認だけに使い、保存も送信もしません。' +
          '位置情報の許可が必要です。よろしいですか？');
        if (!ok) return;
        localStorage.setItem(LS_GPS_EXPLAINED, '1');
      }
      applyGpsSetting(true);
      // 権限要求はここで一度だけ（結果は問わず、許可なしでも通常記録になる）
      if (window.AndroidLocation && window.AndroidLocation.requestLocation) {
        window.__gpsPermissionProbe = true;
        try { window.AndroidLocation.requestLocation(); } catch (e) { /* 通常記録 */ }
      }
    });
  applyGpsSetting(gpsCheckEnabled());
  lastCourseName = localStorage.getItem(LS_LAST);
  $('#settingsVersion').textContent = APP_VERSION;
  $('#coverageNote').textContent = coverageNote();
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

function checkForUpdate(manual) {
  const statusEl = document.getElementById('updateCheckStatus');
  if (manual && statusEl) statusEl.textContent = '確認しています…';
  if (!window.fetch) {
    if (manual && statusEl) statusEl.textContent = '確認できませんでした。';
    return Promise.resolve();
  }
  return fetch(UPDATE_INFO_URL + '?t=' + Date.now(), { cache: 'no-store' })
    .then(r => r.json())
    .then(info => {
      if (!info || typeof info.versionCode !== 'number') {
        if (manual && statusEl) statusEl.textContent = '確認できませんでした。';
        return;
      }
      if (info.versionCode <= APP_VERSION_CODE) {
        if (manual && statusEl)
          statusEl.textContent = '最新版です（バージョン ' + APP_VERSION + '）。';
        return;
      }
      if (manual && statusEl)
        statusEl.textContent = '新しいバージョン ' + (info.versionName || '') + ' があります。';
      let dismissed = 0;
      try { dismissed = parseInt(localStorage.getItem(UPDATE_DISMISS_KEY) || '0', 10) || 0; } catch (e) { /* ignore */ }
      if (dismissed >= info.versionCode && !manual) return;
      showUpdateBanner(info);
    })
    .catch(() => {
      // 取得できないときは自動確認では何もしない（通常どおり起動する）
      if (manual && statusEl) statusEl.textContent = '確認できませんでした。';
    });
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
window.addEventListener('error', () => {
  if (document.getElementById('errorBar')) return;
  const bar = document.createElement('div');
  bar.id = 'errorBar';
  bar.className = 'update-banner';
  bar.innerHTML = '<span class="update-banner-msg">表示で問題が起きました。</span>' +
    '<button type="button" class="update-banner-btn" id="errorReload">読み直す</button>';
  document.body.insertBefore(bar, document.body.firstChild);
  document.getElementById('errorReload').addEventListener('click', () => location.reload());
});

// レンダーテスト用
window.__shichifukujin = {
  state: () => ({
    courses: COURSES.length, confirmed: confirmedCourses().length,
    current: currentCourse ? currentCourse.name : null,
    visits: Object.keys(visits).length,
    pref: selectedPref,
    viewBox: document.querySelector('#japanMap').getAttribute('viewBox'),
    route: routeMode, travel: travelModeFor(currentCourse), travelModes: { ...travelModes },
    badges: badgeCount(), revokedBadges: Object.keys(revokedBadges),
    start: startStation,
    tab: curTab,
    banner: AD_TABS.includes(curTab),
    version: APP_VERSION, versionCode: APP_VERSION_CODE, feedbackUrl: FEEDBACK_URL, helpUrl: HELP_URL, privacyUrl: PRIVACY_URL, coverage: coverageNote(), filter: listFilter, nearby: nearbyPrefs,
  }),
};
