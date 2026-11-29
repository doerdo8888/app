/**
 * 학생 앱 연결 코드 (학습기록 시트용 추가 파일)
 *
 * 넣는 방법 (처음 한 번만)
 * 1. 학습기록 시트 > [확장 프로그램] > [Apps Script]
 * 2. 왼쪽 '파일' 옆 [+] > [스크립트] > 이름을 '학생앱' 으로 만들고, 이 내용을 통째로 붙여넣고 저장합니다.
 *    (원래 있던 코드 파일은 그대로 둡니다. 원래 파일에는 한 줄만 추가합니다. 아래 3번)
 * 3. 원래 코드 파일에서 Ctrl+F 로  records.sort(function (a, b) { return a.iso < b.iso ? 1  를 찾고,
 *    그 줄 바로 위에 아래 한 줄을 넣습니다. (학부모 리포트 '평가·사진' 탭에 학생 앱 기록이 보이게 해요)
 *        if (typeof appRecords_ === 'function') appRecords_(name).forEach(function (x) { records.push(x); });
 * 4. 함수 목록에서 setupStudentApp 을 고르고 [실행] → 새 탭(앱 학습기록, 강의, 단어장, 레벨업 문제, 숙제·주제)과
 *    사진·녹음 보관 폴더가 생깁니다. 권한 창이 뜨면 허용해 주세요.
 * 5. 라이팅 AI 첨삭: 왼쪽 톱니바퀴 [프로젝트 설정] > 맨 아래 [스크립트 속성] > [속성 추가]
 *    속성: CLAUDE_API_KEY   값: console.anthropic.com 에서 만든 API 키 (sk-ant- 로 시작)
 * 6. [배포] > [배포 관리] > 연필 > 버전 '새 버전' > [배포]  (주소는 그대로 유지돼요)
 *
 * 학생 로그인은 학부모와 같은 '이름 + 접속 코드'(학생명단 M열)를 씁니다.
 *
 * 원장님 '오늘 학생 앱 현황' 주소: 함수 목록에서 showStudentAppAdminLink 를 [실행]하면 주소가 나와요.
 * (원장 전체보기와 같은 원장 키를 써요. 원장 링크를 새로 바꾸면 이 주소도 같이 바뀌어요.)
 */

const APP_LOG = '앱 학습기록';
const APP_LECTURE = '강의';
const APP_WORDS = '단어장';
const APP_LEVEL = '레벨업 문제';
const APP_TASKS = '숙제·주제';
const APP_FOLDER_NAME = '학생 앱 제출물 (삭제 금지)';
const APP_MODEL = 'claude-opus-5-5';

const APP_HEADERS = {
  '앱 학습기록': ['시각', '이름', '종류', '내용', '점수', '만점', '파일', 'AI 첨삭', '선생님 확인', '선생님 코멘트 (학부모에게 보임)'],
  '강의': ['대상 (초·중·전체 또는 학생 이름)', '올린 날', '제목', '유튜브 링크', '설명'],
  '단어장': ['대상 (초·중·전체 또는 학생 이름)', 'Day', '영어', '뜻'],
  '레벨업 문제': ['대상 (초·중·전체 또는 학생 이름)', '시험 이름 (예: Lv.4 → Lv.5)', '문제', '보기1', '보기2', '보기3', '보기4', '정답 번호 (1~4)'],
  '숙제·주제': ['대상 (초·중·전체 또는 학생 이름)', '날짜', '종류 (숙제·스피킹·리딩·라이팅)', '내용']
};

/** 처음 한 번 실행: 탭과 보관 폴더 만들기 */
function setupStudentApp() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  const examples = {
    '강의': [['전체', today, '(예시) 현재완료 한 번에 정리', 'https://youtu.be/영상주소', '이 줄은 지우고 실제 강의를 넣어 주세요']],
    '단어장': [['중', 'Day 1', 'abandon', '버리다'], ['중', 'Day 1', 'accurate', '정확한'], ['중', 'Day 1', 'benefit', '이익'], ['중', 'Day 1', 'confirm', '확인하다']],
    '레벨업 문제': [['중', 'Lv.4 → Lv.5', 'She ___ to school every day.', 'go', 'goes', 'going', 'gone', 2]],
    '숙제·주제': [['전체', today, '라이팅', 'Write about a person you respect. (80–120 words)'], ['전체', today, '숙제', '워크북 p.34–37']]
  };
  Object.keys(APP_HEADERS).forEach(function (n) {
    let sh = ss.getSheetByName(n);
    if (!sh) {
      sh = ss.insertSheet(n);
      sh.getRange(1, 1, 1, APP_HEADERS[n].length).setValues([APP_HEADERS[n]]).setFontWeight('bold').setBackground('#E8F5F1');
      sh.setFrozenRows(1);
      if (examples[n]) sh.getRange(2, 1, examples[n].length, examples[n][0].length).setValues(examples[n]);
      if (n === APP_LOG) sh.getRange(1, 9, 1, 2).setBackground('#EEEEEE');
    }
  });
  appFolder_();
  const hasKey = !!PropertiesService.getScriptProperties().getProperty('CLAUDE_API_KEY');
  const msg = '학생 앱 준비 완료: 탭 5개와 "' + APP_FOLDER_NAME + '" 폴더를 만들었어요.' +
    (hasKey ? '' : '\n라이팅 AI 첨삭을 쓰려면 프로젝트 설정 > 스크립트 속성에 CLAUDE_API_KEY 를 넣어 주세요.') +
    '\n마지막으로 [배포] > [배포 관리] > 새 버전으로 배포해 주세요.';
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) { Logger.log(msg); }
}

function appFolder_() {
  const p = PropertiesService.getScriptProperties();
  const id = p.getProperty('APP_FOLDER_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const f = DriveApp.createFolder(APP_FOLDER_NAME);
  p.setProperty('APP_FOLDER_ID', f.getId());
  return f;
}
function appStudentFolder_(name) {
  const root = appFolder_();
  const it = root.getFoldersByName(name);
  return it.hasNext() ? it.next() : root.createFolder(name);
}

/* ───────────── 학생 앱에서 부르는 주소 (POST) ───────────── */

function doPost(e) {
  let out;
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    out = appRoute_(req);
  } catch (err) {
    out = { ok: false, msg: '잠시 후 다시 해 주세요. (' + String(err && err.message || err).slice(0, 120) + ')' };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function appRoute_(req) {
  const a = String(req.action || '');
  if (a === 'login') return appLogin_(req.name, req.code);
  if (a === 'admin') return appAdmin_(req.adm, req.date);
  const me = appMe_(req.k);
  if (!me) return { ok: false, relogin: true, msg: '다시 로그인해 주세요.' };
  if (a === 'home') return appHome_(me);
  if (a === 'words') return appWords_(me);
  if (a === 'level') return appLevel_(me);
  if (a === 'submit') return appSubmit_(me, req);
  if (a === 'correct') return appCorrect_(me, req);
  return { ok: false, msg: '알 수 없는 요청이에요.' };
}

/** 이름 + 접속 코드 → 학생 키 (학부모 로그인과 같은 규칙) */
function appLogin_(name, code) {
  const r = parentLogin(name, code);
  if (!r.ok) return r;
  const k = String(r.url).split('?k=')[1] || '';
  const me = appMe_(k);
  if (!me) return { ok: false, msg: '학원에 문의해 주세요.' };
  return { ok: true, k: k, name: me.name, grade: me.grade, academy: me.elem ? ACADEMY_ELEM : ACADEMY_MID, brand: me.elem ? 'elem' : 'mid' };
}

function appMe_(k) {
  k = String(k || '').trim();
  if (!/^[\w-]{10,40}$/.test(k)) return null;
  const roster = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ROSTER_SHEET);
  const last = roster.getLastRow();
  if (last < 2) return null;
  const rows = roster.getRange(2, 1, last - 1, Math.max(COL_KEY, 5)).getValues();
  const r = rows.find(function (x) { return String(x[COL_KEY - 1]).trim() === k && x[4] !== '퇴원'; });
  if (!r) return null;
  const name = String(r[1]).trim(), grade = String(r[3] || '').trim();
  return { k: k, name: name, base: baseName_(name), grade: grade, elem: isElem_(grade) };
}

/** 대상 칸이 이 학생에게 해당하는지: 전체 / 초 / 중 / 학년(초5) / 학생 이름 */
function appFor_(target, me) {
  const t = String(target || '').replace(/\s+/g, '');
  if (!t || t === '전체') return true;
  return t.split(/[,·\/]/).some(function (x) {
    if (!x) return false;
    if (x === '초' || x === '초등') return me.elem;
    if (x === '중' || x === '중등') return !me.elem;
    if (x === me.grade.replace(/\s+/g, '')) return true;
    return baseName_(x) === me.base;
  });
}

function appRows_(tab) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(tab);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getValues();
}

function appHome_(me) {
  const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  const logs = appRows_(APP_LOG).filter(function (x) { return baseName_(x[1]) === me.base; });
  const done = {};
  let wordTotal = 0;
  const week = {};
  const watched = {};
  logs.forEach(function (x) {
    const iso = fmtDate_(x[0]);
    const kind = String(x[2]);
    if (iso === today) done[kind] = true;
    if (kind === '단어 테스트') wordTotal += (Number(x[4]) || 0) * 10;
    if (kind === '강의') watched[String(x[3])] = true;
    week[iso] = (week[iso] || 0) + 1;
  });
  const recent = logs.slice(-12).reverse().map(function (x) {
    return { at: x[0] instanceof Date ? Utilities.formatDate(x[0], TZ, 'M/d HH:mm') : String(x[0]), kind: String(x[2]), text: String(x[3]),
      score: x[4] === '' ? '' : String(x[4]), max: x[5] === '' ? '' : String(x[5]), tc: String(x[9] || '') };
  });
  const lectures = appRows_(APP_LECTURE).filter(function (x) { return String(x[2]).trim() && /^https:\/\//.test(String(x[3]).trim()) && appFor_(x[0], me); })
    .map(function (x) { return { date: fmtDate_(x[1]), title: String(x[2]).trim(), url: String(x[3]).trim(), desc: String(x[4] || ''), watched: !!watched[String(x[2]).trim()] }; })
    .reverse();
  const tasks = appRows_(APP_TASKS).filter(function (x) { return String(x[3]).trim() && appFor_(x[0], me); })
    .map(function (x) { return { date: fmtDate_(x[1]), kind: String(x[2]).trim(), text: String(x[3]).trim() }; });
  const latest = {};
  tasks.forEach(function (t) { if (!latest[t.kind] || t.date >= latest[t.kind].date) latest[t.kind] = t; });
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = Utilities.formatDate(new Date(Date.now() - i * 864e5), TZ, 'yyyy-MM-dd');
    days.push({ d: d, n: week[d] || 0 });
  }
  return { ok: true, name: me.name, grade: me.grade, brand: me.elem ? 'elem' : 'mid', academy: me.elem ? ACADEMY_ELEM : ACADEMY_MID,
    today: today, done: done, wordTotal: wordTotal, days: days, recent: recent, lectures: lectures, tasks: latest };
}

function appWords_(me) {
  const sets = {};
  appRows_(APP_WORDS).forEach(function (x) {
    if (!String(x[2]).trim() || !String(x[3]).trim() || !appFor_(x[0], me)) return;
    const day = String(x[1] || '단어').trim();
    (sets[day] = sets[day] || []).push([String(x[2]).trim(), String(x[3]).trim()]);
  });
  return { ok: true, sets: Object.keys(sets).map(function (d) { return { day: d, words: sets[d] }; }) };
}

function appLevel_(me) {
  const sets = {};
  appRows_(APP_LEVEL).forEach(function (x) {
    const ans = Number(x[7]);
    if (!String(x[2]).trim() || !(ans >= 1 && ans <= 4) || !appFor_(x[0], me)) return;
    const n = String(x[1] || '레벨업 테스트').trim();
    (sets[n] = sets[n] || []).push({ q: String(x[2]), o: [x[3], x[4], x[5], x[6]].map(String), a: ans - 1 });
  });
  return { ok: true, sets: Object.keys(sets).map(function (n) { return { name: n, qs: sets[n] }; }) };
}

const APP_KINDS = ['숙제', '스피킹', '리딩', '리스닝', '라이팅', '단어 테스트', '레벨업 테스트', '강의'];

function appSaveFile_(me, kind, file) {
  if (!file || !file.b64) return '';
  const mime = String(file.mime || 'application/octet-stream');
  if (!/^(image|audio|video)\//.test(mime)) return '';
  const bytes = Utilities.base64Decode(String(file.b64));
  if (bytes.length > 20 * 1024 * 1024) throw new Error('파일이 너무 커요');
  const ext = (mime.split('/')[1] || 'bin').split(';')[0].replace('jpeg', 'jpg').replace('x-m4a', 'm4a');
  const stamp = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HHmm');
  const f = appStudentFolder_(me.name).createFile(Utilities.newBlob(bytes, mime, stamp + ' ' + kind + '.' + ext));
  return f.getUrl();
}

function appAppend_(me, kind, text, score, max, fileUrl, ai) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(APP_LOG);
  if (!sh) throw new Error('먼저 setupStudentApp 을 실행해 주세요');
  sh.appendRow([new Date(), me.name, kind, String(text || '').slice(0, 500), score === null || score === undefined ? '' : score,
    max === null || max === undefined ? '' : max, fileUrl || '', ai ? String(ai).slice(0, 45000) : '', '', '']);
}

function appSubmit_(me, req) {
  const kind = String(req.kind || '');
  if (APP_KINDS.indexOf(kind) < 0) return { ok: false, msg: '알 수 없는 기록이에요.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const url = appSaveFile_(me, kind, req.file);
    const score = req.score === '' || req.score === undefined ? '' : Number(req.score);
    const max = req.max === '' || req.max === undefined ? '' : Number(req.max);
    appAppend_(me, kind, req.text, score, max, url, '');
  } finally { lock.releaseLock(); }
  return { ok: true };
}

/* ───────────── 라이팅 AI 첨삭 ───────────── */

const APP_CORRECT_SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['transcription', 'corrected', 'corrections', 'score', 'feedback_ko', 'tip_ko'],
  properties: {
    transcription: { type: 'string' },
    corrected: { type: 'string' },
    corrections: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['original', 'fix', 'reason_ko'],
      properties: { original: { type: 'string' }, fix: { type: 'string' }, reason_ko: { type: 'string' } } } },
    score: { type: 'object', additionalProperties: false, required: ['grammar', 'vocabulary', 'organization', 'total'],
      properties: { grammar: { type: 'integer' }, vocabulary: { type: 'integer' }, organization: { type: 'integer' }, total: { type: 'integer' } } },
    feedback_ko: { type: 'string' },
    tip_ko: { type: 'string' }
  }
};

function appCorrect_(me, req) {
  const key = PropertiesService.getScriptProperties().getProperty('CLAUDE_API_KEY');
  if (!key) return { ok: false, msg: 'AI 첨삭이 아직 준비되지 않았어요. 선생님께 알려 주세요.' };
  const img = req.file || {};
  if (!img.b64 || !/^image\/(jpeg|png|webp|gif)$/.test(String(img.mime))) return { ok: false, msg: '사진(JPG·PNG)을 올려 주세요.' };
  const topic = String(req.text || '').slice(0, 300);
  const level = me.elem ? 'elementary-school' : 'middle-school';
  const prompt =
    'You are an English writing teacher at a Korean English academy. Correct this ' + level + ' student\'s handwritten writing in the photo.\n' +
    (topic ? 'Assigned topic: "' + topic + '"\n' : '') +
    '1) transcription: copy exactly what the student wrote, keeping their mistakes.\n' +
    '2) corrections: up to 8 of the most important errors (grammar, word choice, spelling, punctuation). original = the student\'s words, fix = corrected words, reason_ko = one short, kind explanation in Korean a ' + level + ' student understands.\n' +
    '3) corrected: the whole text rewritten correctly, keeping the student\'s ideas and level.\n' +
    '4) score 0-100 for grammar, vocabulary, organization, and total. Be fair and encouraging for the student\'s level.\n' +
    '5) feedback_ko: 3-4 warm, specific Korean sentences: one thing done well, the main thing to fix.\n' +
    '6) tip_ko: one concrete Korean tip for the next writing.\n' +
    'If there is no readable English writing in the photo, leave transcription and corrected empty, corrections empty, scores 0, and explain in feedback_ko.';
  const body = {
    model: APP_MODEL,
    max_tokens: 16000,
    fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema', schema: APP_CORRECT_SCHEMA } },
    messages: [{ role: 'user', content: [
      { type: 'image', source: { type: 'base64', media_type: String(img.mime), data: String(img.b64) } },
      { type: 'text', text: prompt }
    ] }]
  };
  const res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'x-api-key': key, 'anthropic-version': '2026-10-21', 'anthropic-beta': 'server-side-fallback-2026-07-01' },
    payload: JSON.stringify(body)
  });
  const code = res.getResponseCode();
  if (code !== 200) {
    Logger.log('Claude API ' + code + ': ' + res.getContentText().slice(0, 500));
    return { ok: false, msg: code === 429 || code >= 500 ? 'AI가 바빠요. 1분 뒤에 다시 눌러 주세요.' : 'AI 첨삭에 실패했어요. 선생님께 알려 주세요. (' + code + ')' };
  }
  const msg = JSON.parse(res.getContentText());
  if (msg.stop_reason === 'refusal') return { ok: false, msg: '이 사진은 첨삭할 수 없어요. 글이 잘 보이게 다시 찍어 주세요.' };
  const textBlock = (msg.content || []).filter(function (b) { return b.type === 'text'; }).map(function (b) { return b.text; }).join('');
  let result;
  try { result = JSON.parse(textBlock); } catch (e) { return { ok: false, msg: 'AI 답을 읽지 못했어요. 다시 눌러 주세요.' }; }
  const url = appSaveFile_(me, '라이팅', img);
  appAppend_(me, '라이팅', (topic ? '주제: ' + topic + ' · ' : '') + 'AI 첨삭 ' + result.score.total + '점', result.score.total, 100, url, JSON.stringify(result));
  return { ok: true, result: result };
}

/* ───────────── 학부모 리포트 '평가·사진' 탭에 보이는 학생 앱 기록 ───────────── */

function appRecords_(name) {
  const bn = baseName_(name);
  return appRows_(APP_LOG).filter(function (x) { return baseName_(x[1]) === bn && fmtDate_(x[0]); }).map(function (x) {
    const kind = String(x[2]);
    const score = x[4] === '' ? '' : String(x[4]) + (x[5] !== '' && Number(x[5]) !== 100 ? '/' + x[5] : '');
    let tc = String(x[9] || '').trim();
    if (kind === '라이팅' && x[7]) {
      try { const r = JSON.parse(x[7]); tc = (tc ? tc + '\n' : '') + 'AI 첨삭: ' + r.feedback_ko; } catch (e) {}
    }
    const file = String(x[6] || '');
    const isImg = file && !/(스피킹|리딩)/.test(kind); // 녹음 파일은 학부모 화면에 링크를 걸지 않아요 (선생님만 시트에서 들어요)
    const book = String(x[3] || '') + (file && !isImg ? ' · 녹음 제출' : '');
    return { iso: fmtDate_(x[0]), type: '학생 앱 · ' + kind, book: book, score: score, areas: [], gbook: '', tc: tc,
      video: [], photos: isImg ? [file] : [] };
  });
}

/* ───────────── 원장님: 오늘 학생 앱 현황 ───────────── */

const APP_SITE = 'https://doerdo8888.github.io/app/';

function showStudentAppAdminLink() {
  const url = APP_SITE + 'director.html#' + adminKey_(false);
  const html = HtmlService.createHtmlOutput(
    '<div style="font-family:sans-serif;font-size:14px;line-height:1.6">' +
    '<p>원장님 전용 \'오늘 학생 앱 현황\' 주소예요. 휴대폰에서 열고 홈 화면에 추가해 두세요. <b>다른 사람에게는 보내지 마세요.</b></p>' +
    '<input id="u" readonly value="' + url + '" style="width:100%;padding:8px;font-size:13px" onclick="this.select()">' +
    '<p><a href="' + url + '" target="_blank">지금 열어 보기</a></p></div>').setWidth(460).setHeight(200);
  SpreadsheetApp.getUi().showModalDialog(html, '오늘 학생 앱 현황 링크');
}

function appAdmin_(adm, date) {
  if (!isAdmin_(String(adm || ''))) return { ok: false, msg: '원장 주소가 바뀌었어요. 시트에서 새 주소를 받아 주세요.' };
  const day = /^\d{4}-\d{2}-\d{2}$/.test(String(date || '')) ? String(date) : Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  const roster = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ROSTER_SHEET);
  const last = roster.getLastRow();
  const rows = last < 2 ? [] : roster.getRange(2, 1, last - 1, 5).getValues();
  const by = {};
  const students = rows.filter(function (r) { return String(r[1]).trim() && r[4] !== '퇴원'; }).map(function (r) {
    const st = { name: String(r[1]).trim(), grade: String(r[3] || '').trim(), room: String(r[2] || '').trim(), done: {}, word: 0, items: [] };
    by[baseName_(st.name)] = st;
    return st;
  });
  appRows_(APP_LOG).forEach(function (x) {
    const st = by[baseName_(x[1])];
    if (!st) return;
    const kind = String(x[2]);
    if (kind === '단어 테스트') st.word += (Number(x[4]) || 0) * 10;
    if (fmtDate_(x[0]) !== day) return;
    st.done[kind] = (st.done[kind] || 0) + 1;
    st.items.push({ t: x[0] instanceof Date ? Utilities.formatDate(x[0], TZ, 'HH:mm') : '', kind: kind, text: String(x[3] || ''),
      score: x[4] === '' ? '' : String(x[4]), max: x[5] === '' ? '' : String(x[5]), file: String(x[6] || ''), checked: x[8] === true || /^(o|O|확인|✓)$/.test(String(x[8]).trim()) });
  });
  return { ok: true, date: day, kinds: APP_KINDS, students: students };
}
