// レシートの文字（OCR結果）から お店・日付・品目・金額 を取り出し、品目ごとにカテゴリを自動で決める。
// ブラウザでもNode（テスト）でも動く。
(function (root) {
'use strict';
// 品目キーワード → カテゴリ（上から順に判定）
const ITEM_RULES = [
 ['医療', /薬|錠|胃腸|風邪|かぜ|目薬|湿布|絆創膏|ばんそう|マスク|サプリ|ビタミン|処方|診察|病院|クリニック|調剤/],
 ['日用品', /洗剤|柔軟|ティッシュ|トイレ|ペーパー|キッチンペーパー|ラップ|ホイル|ゴミ袋|ごみ袋|ポリ袋|スポンジ|シャンプー|リンス|コンディショナ|ボディソープ|石鹸|せっけん|ハンドソープ|歯ブラシ|歯磨|ハミガキ|歯みがき|電池|綿棒|おむつ|オムツ|生理|ナプキン|消臭|芳香|漂白|ハイター|マジックリン|ジョイ|アタック|ボールド|アリエール|殺虫|ハンガー|タオル|ウェット|除菌|レジ袋|袋代|紙袋|文具|ノート|ペン|洗濯|入浴剤/],
 ['衣服・美容', /シャツ|パンツ|靴下|くつした|ソックス|下着|インナー|ジャケット|コート|スカート|ニット|セーター|帽子|化粧|ファンデ|リップ|口紅|マスカラ|アイシャドウ|乳液|化粧水|美容液|クレンジング|日焼け止め|ネイル|カット|美容院|ヘア/],
 ['交通', /ガソリン|レギュラー|ハイオク|軽油|駐車|パーキング|高速|乗車|運賃|定期|タクシー|ETC/i],
 ['趣味・娯楽', /本$|書籍|雑誌|コミック|漫画|マンガ|ゲーム|DVD|ブルーレイ|映画|チケット|入場|おもちゃ|玩具|プラモ|カード|ガチャ/],
 ['通信', /スマホ|携帯|SIM|充電器|ケーブル|イヤホン/i],
 ['食費', /./] // それ以外の品目は食費とみなす（スーパー・コンビニのレシートの大半）
];
// お店の名前 → カテゴリ（品目より優先）
const STORE_RULES = [
 ['衣服・美容', /ユニクロ|UNIQLO|GU|ジーユー|しまむら|ZARA|H&M|無印.*衣|美容室|ヘアサロン/i],
 ['医療', /病院|クリニック|医院|歯科|調剤|薬局(?!.*ドラッグ)/],
 ['交通', /ENEOS|エネオス|出光|コスモ石油|昭和シェル|シェル|SS$|サービスステーション|パーキング|タイムズ|JR|鉄道|バス|タクシー/i],
 ['趣味・娯楽', /書店|ブックオフ|BOOKOFF|TSUTAYA|ツタヤ|蔦屋|紀伊國屋|ジュンク堂|ゲオ|GEO|映画|シネマ|カラオケ/i],
 ['日用品', /ダイソー|DAISO|セリア|Seria|キャンドゥ|ニトリ|カインズ|コーナン|DCM|ホームセンター|ロフト|LOFT|東急ハンズ|ハンズ/i],
 ['交際費', /居酒屋|酒場|バー$|BAR/i]
];
const STORE_FOOD = /セブン|ファミリーマート|ファミマ|ローソン|ミニストップ|デイリー|イオン|AEON|イトーヨーカドー|西友|ライフ|マルエツ|サミット|ヤオコー|業務スーパー|OK|オーケー|成城石井|まいばすけっと|コープ|生協|スーパー|マート|ストア|フーズ|食品|ベーカリー|パン|弁当|マクドナルド|スターバックス|ドトール|タリーズ|すき家|吉野家|松屋|ガスト|サイゼリヤ|カフェ|食堂|ラーメン|寿司/i;
const SKIP = /^お.り|合計|小計|総計|合\s*計|小\s*計|お預|預り|預か|お釣|釣銭|おつり|釣り|現金|クレジット|カード|電子マネー|ポイント|対象|税込|税抜|外税|内税|消費税|課税|非課税|税率|点数|買上|お買上|領収|レシート|TEL|電話|No\.|登録番号|担当|レジ|ありがとう|またのご|QR|PayPay|楽天ペイ|d払い|交通系|Suica|ID|WAON|nanaco|残高|会員|値引前|返品/i;
const DISCOUNT = /値引|割引|引き|クーポン|OFF/i;

function norm(s) {
 return s.replace(/[０-９Ａ-Ｚａ-ｚ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0))
  .replace(/[￥¥\\]/g, '¥').replace(/(\d)\s*([,.])\s*(\d{3})(?!\d)/g, '$1,$3').replace(/[，､]/g, ',').replace(/[．]/g, '.').replace(/(^|\s)[－ー−‐-]\s*(?=¥?\d)/g, '$1-').replace(/¥\s*[－ー−‐]\s*(?=\d)/g, '-')
  .replace(/　/g, ' ').replace(/[ \t]+/g, ' ').trim()
  .replace(/(^|\s|¥)(\d{1,3}) (\d{3})$/, '$1$2,$3')
  .replace(/\s[半羊世間辛芋羊早]\s?(?=-?\d[\d,]*\s*$)/, ' ¥');
}
const toNum = s => parseInt(String(s).replace(/[^\d]/g, ''), 10);

// OCRが数字を英字に読み違えやすいものを直す（Z→2, O→0 など）
const fixDigits = t => t.replace(/[ZzOoDQIl|!SsBbG]/g, c => ({ Z: 2, z: 2, O: 0, o: 0, D: 0, Q: 0, I: 1, l: 1, '|': 1, '!': 1, S: 5, s: 5, B: 8, b: 6, G: 6 })[c]);
const DG = '[0-9ZzOoDIlSsBb]';
function findDate(lines) {
 const ymd = new RegExp(`(${DG}{4})\\s*年\\s*(${DG}{1,2})\\s*月\\s*(${DG}{1,2})\\s*日|(20${DG}{2})\\s*[\\/.\\-]\\s*(${DG}{1,2})\\s*[\\/.\\-]\\s*(${DG}{1,2})`);
 for (const l of lines) {
  let m = l.match(ymd), y, mo, d;
  if (m) { y = +fixDigits(m[1] || m[4]); mo = +fixDigits(m[2] || m[5]); d = +fixDigits(m[3] || m[6]); }
  else { const w = l.match(/R\s*0?(\d{1,2})\s*[年\/.\-]\s*(\d{1,2})\s*[月\/.\-]\s*(\d{1,2})|令和\s*(\d{1,2})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})/);
   if (w) { y = 2018 + +(w[1] || w[4]); mo = +(w[2] || w[5]); d = +(w[3] || w[6]); } }
  if (y >= 2000 && y < 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
   // 曜日が書いてあれば、日付の読み違い（6→5 など）を曜日で直す
   const wk = (l.slice(m ? m.index : 0).match(/[(（]\s*([日月火水木金土])\s*[)）]/) || [])[1];
   if (wk) { const W = '日月火水木金土', ok = dd => new Date(y, mo - 1, dd).getDay() === W.indexOf(wk) && new Date(y, mo - 1, dd).getMonth() === mo - 1;
    if (!ok(d)) { const alt = [{5:6,6:5,3:8,8:3,1:7,7:1,0:8,9:8}[d % 10]].map(x => x === undefined ? null : d - d % 10 + x).concat([d + 1, d - 1]).find(dd => dd && ok(dd)); if (alt) d = alt; } }
   return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
 }
 return '';
}
// よくあるお店（ロゴは文字として読めないことが多いので、本文の社名やアプリ名からも探す）
const CHAINS = [['セブン-イレブン', /セブン.?イレブン|7.?ELEVEN/i], ['ファミリーマート', /ファミリーマート|FamilyMart/i], ['ローソン', /ローソン|LAWSON/i], ['ミニストップ', /ミニストップ/],
 ['ヤオコー', /ヤオ.?コー|YAOKO|MARKETPLACE/i], ['イオン', /イオン|AEON/i], ['西友', /西友|SEIYU/i], ['イトーヨーカドー', /ヨーカドー/], ['ライフ', /ライフコーポ/], ['マルエツ', /マルエツ/], ['サミット', /サミットストア/], ['ベルク', /ベルク/], ['業務スーパー', /業務スーパー/], ['オーケー', /オーケー株式|OK\s*STORE/i], ['成城石井', /成城石井/], ['まいばすけっと', /まいばすけっと/],
 ['マクドナルド', /マクドナルド|クドナルド|マクドナル|McDonald/i], ['ほっともっと', /ほっともっと|Hotto\s*Motto/i], ['すき家', /すき家/], ['吉野家', /吉野家/], ['松屋', /松屋フーズ|松屋/], ['ガスト', /ガスト|すかいらーく/], ['サイゼリヤ', /サイゼリヤ/], ['スターバックス', /スターバックス|STARBUCKS/i], ['ドトール', /ドトール/], ['ケンタッキー', /ケンタッキー|KFC/],
 ['マツモトキヨシ', /マツモトキヨシ|マツキヨ/], ['ウエルシア', /ウエルシア/], ['スギ薬局', /スギ薬局/], ['ツルハ', /ツルハ/], ['サンドラッグ', /サンドラッグ/], ['ココカラファイン', /ココカラ/], ['クリエイト', /クリエイトSD/],
 ['ダイソー', /ダイソー|DAISO/i], ['セリア', /セリア|Seria/i], ['ニトリ', /ニトリ/], ['カインズ', /カインズ/], ['ユニクロ', /ユニクロ|UNIQLO/i], ['無印良品', /無印良品|良品計画/]];
function findStore(lines) {
 const all = lines.join('\n').replace(/ /g, ''), chain = (CHAINS.find(([, re]) => re.test(all)) || [''])[0];
 let branch = '';
 for (const l of lines.slice(0, 15)) { const m = l.replace(/\s/g, '').match(/([^\s:：'’*＊。、,]{1,8}店)(?![舗長員])/); if (m && !/本店舗|店舗コード|販売店|当店|お店/.test(m[1])) { branch = m[1].replace(/^(ご利用店舗|店舗名?|利用店)/, ''); break; } }
 if (chain) return (chain + ' ' + (branch && !branch.includes(chain) ? branch : '')).trim();
 if (branch) return branch;
 for (const l of lines.slice(0, 6)) {
  const s = l.replace(/[^\p{L}\p{N}&・ー\- ]/gu, '').trim();
  if (s.length < 2 || /^\d/.test(s) || SKIP.test(s) || /(20\d{2}|年|月|日|時|店長|〒|都|道|府|県|市|区|町|丁目)/.test(s)) continue;
  if (/^(領収|レシート|いらっしゃいませ|毎度ありがとう|納品書)/.test(s)) continue;
  if ((s.match(/[\p{sc=Han}\p{sc=Katakana}\p{sc=Hiragana}]/gu) || []).length < 2) continue;
  if ((s.match(/[\p{sc=Han}\p{sc=Katakana}\p{sc=Hiragana}]/gu) || []).length < 3) continue;
  return s.slice(0, 30);
 }
 return '';
}
function cleanName(n) {
 return n.replace(/^\s*[\dUOoIl\]]{1,3}\s*[*xX%«+]+\s*[*xX%«+]?/, '').replace(/\s*[*@]\s*¥?\d+\s*(\d+\s*[コ個点])?\s*$/, '').replace(/\s*¥.*$/, '').replace(/^[\d\s*※#\-:.]+/, '').replace(/[*※軽外内税8%]+$/,'').replace(/\s+(\d+\s*(個|点|コ|x|X|×)\s*)?(@\s*\d+)?\s*$/,'').replace(/\s{2,}/g,' ').trim();
}
const SMALL = s => s.replace(/[ァィゥェォッャュョヮ]/g, c => 'アイウエオツヤユヨワ'['ァィゥェォッャュョヮ'.indexOf(c)]);
const hit = (re, s) => re.test(s) || new RegExp(SMALL(re.source), re.flags).test(SMALL(s));
function categoryOf(name, store, learn) {
 learn = learn || {};
 const key = name.replace(/\s/g, '');
 if (learn.items && learn.items[key]) return learn.items[key];
 if (store && learn.stores && learn.stores[store]) return learn.stores[store];
 if (store) for (const [c, re] of STORE_RULES) if (hit(re, store)) return c;
 for (const [c, re] of ITEM_RULES) if (c !== '食費' && hit(re, name)) return c;
 return '食費';
}
// 行末の金額を取り出す。yenOnly のときは「¥」付きの数字だけを金額とみなす
function priceOf(l, yenOnly) {
 let m = l.match(new RegExp(`^(.*?)\\s*(-)?\\s*[¥]\\s*(-)?\\s*(${DG}{1,3}(?:,${DG}{3})+|${DG}{1,6})\\s*[*※軽外内税]?\\s*$`));
 if (!m && !yenOnly) m = l.match(/^(.*?)\s*(-)?\s*()(\d{1,3}(?:,\d{3})+|\d{2,6})\s*[*※軽外内税]?\s*$/);
 if (!m) return null;
 const amt = toNum(fixDigits(m[3] === undefined && /^[Zz]\d{3}/.test(m[4]) ? m[4].slice(1) : m[4]));
 return isNaN(amt) ? null : { text: m[1].trim(), amt, neg: !!(m[2] || m[3]) };
}
const START = /20\d\d\s*年|\d{1,2}:\d{2}|日時|ご利用日|ご注文|レジ\s*No|レジ\s*\d|責[:：]|担当[:：]|商品名|No[:.]?\s*\d{3}/i;
const END = /小計|合計|外税|内税|税込|対象額|税\s*\d|\d\s*%\s*対象|軽減税率|お買物券|お預|お釣|クレジット|現金|お支払/;
const QTY = /単\s*¥?\s*\d|[xX×]\s*単|^\s*\d{0,2}\s*[点コ個ケRr]{1,2}\s*$|^\s*\d{1,2}\s*$/;
function parseReceipt(text, learn) {
 const lines = text.split(/\n/).map(norm).filter(Boolean);
 const store = findStore(lines), date = findDate(lines);
 const yenOnly = lines.filter(l => /¥\s*\d/.test(l)).length >= 3;
 // 品目が始まる行と終わる行
 let end = lines.findIndex((l, i) => i > 2 && END.test(l) && priceOf(l, false)); if (end < 0) end = lines.length;
 let start = 0; for (let i = 0; i < end; i++) if (START.test(lines[i])) start = i + 1;
 if (start >= end) start = 0;
 const items = []; let pending = '';
 const add = (name, amt) => { name = cleanName(name); if (!name || !/[\p{L}]/u.test(name) || amt <= 0 || amt > 300000) return; items.push({ name, amt, cat: categoryOf(name, store, learn) }); };
 for (let i = start; i < end; i++) {
  const l = lines[i];
  if (/^[(（]/.test(l) || /^[\-ー=—_~－]{2,}|[ー\-=—]{4,}/.test(l) || SKIP.test(l) && !DISCOUNT.test(l)) { continue; }
  const p = priceOf(l, yenOnly);
  if (!p) { const t = l.replace(/[^\p{L}\p{N}()（）・\-*]/gu, ''); if ((t.match(/[\p{L}]/gu) || []).length >= 2) pending = l; continue; }
  if (p.neg || DISCOUNT.test(p.text)) { if (items.length) items[items.length - 1].amt = Math.max(0, items[items.length - 1].amt - p.amt); continue; }
  const short = p.text.replace(/[^\p{L}\p{N}]/gu, '').length <= 3;
  if (!p.text || QTY.test(p.text) || short) { // 金額だけの行・数量の行 → 直前の品名と組み合わせる
   if (pending) { add(pending, p.amt); pending = ''; }
   else if (QTY.test(p.text) && items.length) items[items.length - 1].amt = p.amt;
   continue;
  }
  pending = ''; add(p.text, p.amt);
 }
 const sum = items.reduce((s, i) => s + i.amt, 0);
 // 合計を探す（読み違いに備えて候補を優先順に見て、品目の合計とかけ離れたものは使わない）
 const cands = [];
 const PRI = [[/^(?!.*(預|累計|保有|小計|対象)).*合\s*計(?!.*(支払|金額))/, 1], [/合計支払|合計金額|お支払金額|ご請求|お会計/, 2], [/クレジット|電子マネー|支払|PayPay|交通系|iD|QUICPay|nanaco|WAON|Suica/i, 3], [/お?.り合計|お預/, 4], [/税込小計/, 5], [/小計/, 6]];
 lines.forEach((l, i) => { if (i < start) return; for (const [re, pr] of PRI) if (re.test(l)) { const p = priceOf(l, false); if (p && !p.neg) cands.push({ pr, v: p.amt, i }); break; } });
 cands.sort((a, b) => a.pr - b.pr || a.i - b.i);
 const ok = c => c.v > 0 && (!sum || (c.v >= sum * 0.5 && c.v <= sum * 1.6));
 const best = cands.find(ok) || (sum ? null : cands[0]);
 return { store, date, total: best ? best.v : 0, items, sum };
}
// OCRの単語（位置つき）を、同じ高さのもの同士で1行にまとめ直す（左右に離れた品名と金額をつなぐ）
function textFromWords(words, slope) {
 slope = slope || 0; // 写真の傾き（y/x）。傾きを打ち消してから同じ行を探す
 const ws = words.filter(w => w.text && w.text.trim()).map(w => ({ t: w.text.trim(), x: w.bbox.x0, x1: w.bbox.x1, yc: (w.bbox.y0 + w.bbox.y1) / 2 - slope * (w.bbox.x0 + w.bbox.x1) / 2, h: w.bbox.y1 - w.bbox.y0 }))
  .sort((a, b) => a.yc - b.yc);
 const rows = [];
 for (const w of ws) {
  const r = rows[rows.length - 1];
  if (r && Math.abs(w.yc - r.yc) < Math.max(r.h, w.h) * 0.55) { r.ws.push(w); r.yc = (r.yc * (r.ws.length - 1) + w.yc) / r.ws.length; r.h = Math.max(r.h, w.h); }
  else rows.push({ yc: w.yc, h: w.h, ws: [w] });
 }
 return rows.map(r => r.ws.sort((a, b) => a.x - b.x).reduce((s, w, i, a) => s + (i && w.x - a[i - 1].x1 > r.h * 0.6 ? ' ' : '') + w.t, '')).join('\n');
}
function slopeOf(data) { // 行のベースラインの傾きの中央値
 const sl = []; (data.blocks || []).forEach(b => (b.paragraphs || []).forEach(p => (p.lines || []).forEach(l => {
  const bl = l.baseline; if (bl && bl.x1 - bl.x0 > 40) sl.push((bl.y1 - bl.y0) / (bl.x1 - bl.x0)); })));
 if (!sl.length) return 0; sl.sort((a, b) => a - b); const m = sl[sl.length >> 1]; return Math.abs(m) < 0.2 ? m : 0;
}
function readData(data) { return textFromWords(wordsOf(data), slopeOf(data)); }
function wordsOf(data) { // tesseract.js v5/v6 どちらの形でも単語を取り出す
 if (data.words && data.words.length) return data.words;
 const out = []; (data.blocks || []).forEach(b => (b.paragraphs || []).forEach(p => (p.lines || []).forEach(l => (l.words || []).forEach(w => out.push(w)))));
 return out;
}
// 修正内容を覚える（次回から自動で同じカテゴリに）
function learnFrom(learn, store, items) {
 learn.items = learn.items || {}; learn.stores = learn.stores || {};
 for (const i of items) if (i.changed) learn.items[i.name.replace(/\s/g, '')] = i.cat;
 return learn;
}
const api = { parseReceipt, textFromWords, wordsOf, slopeOf, readData, categoryOf, learnFrom, norm, STORE_FOOD };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Receipt = api;
})(this);
