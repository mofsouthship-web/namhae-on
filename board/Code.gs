/**
 * 남해온 건의사항 게시판 서버 (구글 시트 + Apps Script)
 * 설치: 시트 열기 → 확장 프로그램 → Apps Script → 이 코드 붙여넣기 → 배포 → 웹 앱
 *       (실행: 나 / 액세스 권한: 모든 사용자) → 웹 앱 URL을 board-config.js 에 입력
 * 관리: 시트의 '건의' 탭에서 상태(H열)·답변(I열)·답변일(J열) 입력, 숨기려면 K열에 Y
 */
const SHEET = '건의';
const HEAD = ['번호', '작성일시', '분류', '제목', '내용', '작성자', '관련업종', '상태', '답변', '답변일', '숨김', '고유값', '답변파일', '파일명', '공감수', '답변자'];
const FOLDER = '건의답변';   // 답변 파일을 올리는 드라이브 폴더 이름
const CATS = ['내용 오류', '자료 요청', '앱 불편', '현장 의견'];
const ADMIN_PIN = '2400';   // 앱에서 답변·상태 변경 시 입력하는 4자리 비밀번호 (바꾸려면 여기만 수정 후 새 버전 배포)
const CODE = '';   // 선택: 입력하면 board-config.js 의 BOARD_CODE 와 같아야 글쓰기 가능 (간단한 외부인 차단용)

function sh_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName(SHEET);
  if (!s) { s = ss.insertSheet(SHEET); s.appendRow(HEAD); s.setFrozenRows(1); s.getRange('B:B').setNumberFormat('@'); s.getRange('J:J').setNumberFormat('@'); }
  return s;
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function txt_(x) { if (x instanceof Date) return Utilities.formatDate(x, 'Asia/Seoul', 'yyyy-MM-dd HH:mm'); return x === null || x === undefined ? '' : String(x); }
function safe_(x, n) { x = String(x || '').trim().slice(0, n); return /^[=+\-@]/.test(x) ? "'" + x : x; }

function doGet() {
  const v = sh_().getDataRange().getValues(); v.shift();
  const items = v.filter((r) => r[0] && txt_(r[10]).toUpperCase() !== 'Y').map((r) => ({
    id: r[0], at: txt_(r[1]), cat: txt_(r[2]), title: txt_(r[3]), body: txt_(r[4]), author: txt_(r[5]),
    ref: txt_(r[6]), status: txt_(r[7]) || '접수', reply: txt_(r[8]), replyAt: txt_(r[9]), file: txt_(r[12]), fileName: txt_(r[13]), likes: Number(r[14]) || 0, by: txt_(r[15]),
  })).reverse().slice(0, 300);
  return out_({ ok: true, items: items });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    const d = JSON.parse(e.postData.contents);
    if (CODE && d.code !== CODE) return out_({ ok: false, error: 'code' });
    const s = sh_(); const v = s.getDataRange().getValues(); v.shift();
    const find = (id) => v.findIndex((r) => Number(r[0]) === Number(id));
    if (d.action === 'like') {   // 공감 (+1 / -1)
      const i = find(d.id); if (i < 0) return out_({ ok: false, error: 'none' });
      const n = Math.max(0, (Number(v[i][14]) || 0) + (d.on ? 1 : -1));
      s.getRange(i + 2, 15).setValue(n); return out_({ ok: true, likes: n });
    }
    if (d.action === 'answer') {   // 관리자 답변·상태 변경 (비밀번호 4자리, 5회 틀리면 10분 잠금)
      const P = PropertiesService.getScriptProperties(), now = Date.now();
      if (Number(P.getProperty('LOCK_UNTIL') || 0) > now) return out_({ ok: false, error: 'locked' });
      if (String(d.pin) !== ADMIN_PIN) {
        const n = Number(P.getProperty('FAILS') || 0) + 1;
        if (n >= 5) { P.setProperty('LOCK_UNTIL', String(now + 10 * 60 * 1000)); P.setProperty('FAILS', '0'); return out_({ ok: false, error: 'locked' }); }
        P.setProperty('FAILS', String(n)); return out_({ ok: false, error: 'pin', left: 5 - n });
      }
      P.setProperty('FAILS', '0');
      const i = find(d.id); if (i < 0) return out_({ ok: false, error: 'none' });
      const st = ['접수', '검토중', '반영완료', '답변완료'].indexOf(d.status) >= 0 ? d.status : '답변완료';
      const reply = safe_(d.reply, 3000), by = safe_(d.by, 20);
      s.getRange(i + 2, 8).setValue(st);
      s.getRange(i + 2, 9).setValue(reply);
      if (reply) s.getRange(i + 2, 10).setValue(Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd'));
      s.getRange(i + 2, 16).setValue(by);
      return out_({ ok: true });
    }
    if (d.action === 'edit' || d.action === 'delete') {   // 작성한 기기(고유값 일치)에서만 수정·삭제
      const i = v.findIndex((r) => Number(r[0]) === Number(d.id) && d.cid && String(r[11]) === String(d.cid));
      if (i < 0) return out_({ ok: false, error: 'forbidden' });
      if (d.action === 'delete') { s.getRange(i + 2, 11).setValue('Y'); return out_({ ok: true }); }
      const t2 = safe_(d.title, 60), b2 = safe_(d.body, 1500);
      if (!t2 || !b2) return out_({ ok: false, error: 'empty' });
      s.getRange(i + 2, 3, 1, 3).setValues([[CATS.indexOf(d.cat) >= 0 ? d.cat : '현장 의견', t2, b2]]);
      return out_({ ok: true });
    }
    const title = safe_(d.title, 60), body = safe_(d.body, 1500);
    if (!title || !body) return out_({ ok: false, error: 'empty' });
    const dupRow = d.cid ? v.find((r) => String(r[11]) === String(d.cid)) : null;
    if (dupRow) return out_({ ok: true, dup: true, id: dupRow[0] });   // 중복 전송 방지
    const cat = CATS.indexOf(d.cat) >= 0 ? d.cat : '현장 의견';
    const P2 = PropertiesService.getScriptProperties();   // 번호는 계속 증가만 (글을 지워도 재사용 안 함)
    const id = Math.max(Number(P2.getProperty('LAST_ID') || 0), v.reduce((m, r) => Math.max(m, Number(r[0]) || 0), 0)) + 1;
    P2.setProperty('LAST_ID', String(id));
    s.appendRow([id, Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'), cat, title, body, safe_(d.author, 20) || '익명', safe_(d.ref, 60), '접수', '', '', '', String(d.cid || ''), '', '', 0, '']);
    return out_({ ok: true, id: id });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  } finally { try { lock.releaseLock(); } catch (x) {} }
}

/* ===== 답변 파일 자동 등록 =====
 * 1) 한 번만 실행: setupAnswerFolder (드라이브 접근 권한 승인 필요)
 * 2) 이후 드라이브 '건의답변' 폴더에 "번호_이름.확장자" (예: 12_답변.hwpx) 파일을 올리면 5분 안에 자동 반영
 *    - .hwpx 는 본문 글자를 답변란에 채우고, 모든 파일은 '답변 파일 보기' 링크가 붙음 (상태: 답변완료)
 */
function setupAnswerFolder() {
  const it = DriveApp.getFoldersByName(FOLDER);
  const f = it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER);
  const s = sh_(); s.getRange(1, 1, 1, HEAD.length).setValues([HEAD]);
  ScriptApp.getProjectTriggers().filter((t) => t.getHandlerFunction() === 'processAnswers').forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('processAnswers').timeBased().everyMinutes(5).create();
  Logger.log('폴더: ' + f.getUrl());
}

function hwpxText_(xml) {
  const paras = String(xml).split('</hp:p>'), out = [];
  paras.forEach((p) => {
    p = p.replace(/<hp:tab[^>]*\/>/g, ' ').replace(/<hp:lineBreak[^>]*\/>/g, '\n');
    const parts = []; const re = /<hp:t(?:\s[^>]*)?>([\s\S]*?)<\/hp:t>/g; let m;
    while ((m = re.exec(p))) parts.push(m[1].replace(/<[^>]+>/g, ''));
    const line = parts.join('').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').trim();
    if (line) out.push(line);
  });
  return out.join('\n');
}

function extractHwpx_(file) {
  try {
    const blobs = Utilities.unzip(file.getBlob().setContentType('application/zip'));
    const secs = blobs.filter((b) => /section\d+\.xml$/.test(b.getName())).sort((a, b) => a.getName() < b.getName() ? -1 : 1);
    return secs.map((b) => hwpxText_(b.getDataAsString('UTF-8'))).join('\n').slice(0, 3000);
  } catch (e) { return ''; }
}

function processAnswers() {
  const it = DriveApp.getFoldersByName(FOLDER); if (!it.hasNext()) return;
  const files = it.next().getFiles(), s = sh_();
  while (files.hasNext()) {
    const f = files.next();
    if (f.getDescription() === 'done') continue;
    const m = f.getName().match(/^\s*(\d+)/); if (!m) continue;
    const v = s.getDataRange().getValues(); v.shift();
    const i = v.findIndex((r) => Number(r[0]) === Number(m[1])); if (i < 0) continue;
    try { f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
    const row = i + 2, isHwpx = /\.hwpx$/i.test(f.getName());
    const text = isHwpx ? extractHwpx_(f) : '';
    s.getRange(row, 8).setValue('답변완료');
    if (text) s.getRange(row, 9).setValue(safe_(text, 3000));
    else if (!String(v[i][8]).trim()) s.getRange(row, 9).setValue('답변 파일을 확인해 주세요.');
    s.getRange(row, 10).setValue(Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd'));
    s.getRange(row, 13, 1, 2).setValues([[f.getUrl(), f.getName()]]);
    f.setDescription('done');
  }
}
