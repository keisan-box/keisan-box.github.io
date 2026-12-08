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
  .replace(/\s[半羊世間辛芋羊早]\s?(?=-?\d[\d,]*\s*$)/, ' ¥');
}
const toNum = s => parseInt(String(s).replace(/[^\d]/g, ''), 10);

function findDate(lines) {
 for (const l of lines) {
  let m = l.match(/(20\d{2})\s*[年\/.\-]\s*(\d{1,2})\s*[月\/.\-]\s*(\d{1,2})/);
  if (!m) { const w = l.match(/R\s*0?(\d{1,2})\s*[年\/.\-]\s*(\d{1,2})\s*[月\/.\-]\s*(\d{1,2})|令和\s*(\d{1,2})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})/);
   if (w) m = [0, 2018 + +(w[1] || w[4]), w[2] || w[5], w[3] || w[6]]; }
  if (m) { const y = +m[1], mo = +m[2], d = +m[3]; if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`; }
 }
 return '';
}
function findStore(lines) {
 for (const l of lines.slice(0, 6)) {
  const s = l.replace(/[^\p{L}\p{N}&・ー\- ]/gu, '').trim();
  if (s.length < 2 || /^\d/.test(s) || SKIP.test(s) || /(20\d{2}|年|月|日|時|店長|〒|都|道|府|県|市|区|町|丁目)/.test(s) && !/店$/.test(s)) continue;
  if (/^(領収書|レシート|いらっしゃいませ|毎度ありがとう)/.test(s)) continue;
  return s.slice(0, 30);
 }
 return '';
}
function cleanName(n) {
 return n.replace(/\s*¥.*$/, '').replace(/^[\d\s*※#\-:.]+/, '').replace(/[*※軽外内税8%]+$/,'').replace(/\s+(\d+\s*(個|点|コ|x|X|×)\s*)?(@\s*\d+)?\s*$/,'').replace(/\s{2,}/g,' ').trim();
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
function parseReceipt(text, learn) {
 const lines = text.split(/\n/).map(norm).filter(Boolean);
 const store = findStore(lines), date = findDate(lines);
 let total = 0; const items = [];
 for (const l of lines) {
  const tm = l.match(/^(?:お?買上)?\s*合\s*計[^\d\-]*¥?\s*([\d,]+)/) || l.match(/^(?:総合計|お支払|支払合計|ご請求)[^\d]*¥?\s*([\d,]+)/);
  if (tm) { const v = toNum(tm[1]); if (v > total) total = v; continue; }
  if (total) continue; // 合計より下（お預り・お釣りなど）は読まない
  if (/(20\d{2}|令和|R\d)\s*[年\/.\-]|\d{1,2}:\d{2}|〒|TEL|電話/i.test(l)) continue;
  const m = l.replace(/\s+¥/g, ' ¥').match(/^(.*?[^\d\s,@¥].*?)\s*(-)?\s*¥?\s*(-)?\s*(\d{1,3}(?:,\d{3})+|\d{2,6})\s*(?:円|[*※軽外内税]|\s)*$/);
  if (!m) continue;
  let name = m[1], amt = toNum(m[4]);
  if (SKIP.test(name) || !amt) continue;
  if (/\d\s*(コ|個|点|ケ)\s*[xX×]|[xX×]\s*\d+\s*(コ|個|点)|単\s*¥?\d|@\s*¥?\d/.test(l)) continue; // 「2コ×単118」のような数量の行
  const neg = !!(m[2] || m[3]) || DISCOUNT.test(name);
  name = cleanName(name);
  if (neg) { if (items.length) items[items.length - 1].amt = Math.max(0, items[items.length - 1].amt - amt); continue; }
  if (name.length < 1 || amt > 300000) continue;
  if (/^[\d\s\-:\/.]+$/.test(name)) continue;
  items.push({ name, amt, cat: categoryOf(name, store, learn) });
 }
 return { store, date, total, items, sum: items.reduce((s, i) => s + i.amt, 0) };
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
