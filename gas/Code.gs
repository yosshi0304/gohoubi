/**
 * ごほうびアプリ 記録用プログラム（Google Apps Script）
 * このファイルを、スプレッドシートの「拡張機能 → Apps Script」に貼り付けて使います。
 *
 * ↓ ここに家族コードを決めて書いてください（半角の英数字 6文字以上）。
 *   iPad や親のスマホでアプリを最初に開いたとき、このコードを入れます。
 */
const FAMILY_CODE = 'ここに家族コード';

/* ---------- ここから下は変えないでください ---------- */
const DATA_SHEET = 'データ';
const LOG_SHEET = '記録';
const CHUNK = 45000; // 1つのセルに入れる最大の文字数

function doGet() {
  return json_({ ok: true, app: 'gohoubi', time: new Date().toISOString() });
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'bad_json' }); }
  if (!FAMILY_CODE || FAMILY_CODE === 'ここに家族コード' || req.code !== FAMILY_CODE) return json_({ ok: false, error: 'bad_code' });
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (req.action === 'ping') return json_({ ok: true });
    if (req.action === 'load') return json_({ ok: true, docs: loadAll_() });
    if (req.action === 'save') return json_(save_(req.docs || [], req.log || []));
    return json_({ ok: false, error: 'bad_action' });
  } finally {
    lock.releaseLock();
  }
}

function sheet_(name, header) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(header);
    sh.setFrozenRows(1);
  }
  return sh;
}
function dataSheet_() { return sheet_(DATA_SHEET, ['key', 'rev', 'updated', 'json']); }
function logSheet_() { return sheet_(LOG_SHEET, ['日時', '名前', 'できごと', 'くわしく', '★', '★のこり']); }

function rows_() {
  const sh = dataSheet_();
  const last = sh.getLastRow();
  if (last < 2) return { sh, rows: [] };
  const width = Math.max(4, sh.getLastColumn());
  return { sh, rows: sh.getRange(2, 1, last - 1, width).getValues() };
}

function loadAll_() {
  const { rows } = rows_();
  return rows.filter(r => r[0]).map(r => ({
    key: String(r[0]), rev: Number(r[1]) || 0, json: r.slice(3).join('')
  }));
}

function save_(docs, log) {
  const { sh, rows } = rows_();
  const index = {};
  rows.forEach((r, i) => { if (r[0]) index[String(r[0])] = { row: i + 2, rev: Number(r[1]) || 0, json: r.slice(3).join('') }; });
  const conflicts = [];
  const saved = [];
  docs.forEach(d => {
    const cur = index[d.key];
    if (cur && cur.rev !== d.baseRev) { conflicts.push({ key: d.key, rev: cur.rev, json: cur.json }); return; }
    const rev = (cur ? cur.rev : 0) + 1;
    const parts = [];
    for (let i = 0; i < d.json.length; i += CHUNK) parts.push(d.json.slice(i, i + CHUNK));
    if (!parts.length) parts.push('');
    const row = cur ? cur.row : sh.getLastRow() + 1;
    const values = [d.key, rev, new Date()].concat(parts);
    const oldWidth = sh.getLastColumn();
    sh.getRange(row, 1, 1, values.length).setValues([values]);
    if (oldWidth > values.length) sh.getRange(row, values.length + 1, 1, oldWidth - values.length).clearContent();
    if (!cur) index[d.key] = { row, rev, json: d.json };
    saved.push({ key: d.key, rev });
  });
  if (log.length && !conflicts.length) {
    const ls = logSheet_();
    const values = log.map(l => [new Date(l.at || Date.now()), l.name || '', l.kind || '', l.text || '', l.stars === undefined ? '' : l.stars, l.left === undefined ? '' : l.left]);
    ls.getRange(ls.getLastRow() + 1, 1, values.length, 6).setValues(values);
  }
  return { ok: conflicts.length === 0, saved, conflicts, error: conflicts.length ? 'conflict' : undefined };
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** 動作確認用：Apps Script の画面でこの関数を選んで「実行」すると、シートが2枚できます。 */
function setup() {
  dataSheet_();
  logSheet_();
  Logger.log('準備できました。家族コード：' + FAMILY_CODE);
}
