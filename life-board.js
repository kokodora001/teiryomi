// =============================================================
//  じんせいロード — ボード（マスの並び・イベント・職業・家）
//  画面や通信に依存しないデータと計算だけを置く
//
//  マップは 横1000 × 縦3300 の座標。道（セグメント）を折れ線で決め、
//  その上にマスを等間隔に並べる。分かれ道（STOP）で道を選ぶ
// =============================================================
export const MAP_W = 1000, MAP_H = 3340;

// ---------- 職業 ----------
// sal = 給料日にもらえる金額（万円）
export const JOBS_NORMAL = [
  { id: 'office', name: '会社員', icon: '💼', sal: 26 },
  { id: 'shop', name: '販売員', icon: '🛍️', sal: 23 },
  { id: 'chef', name: '料理人', icon: '🍳', sal: 25 },
  { id: 'hair', name: '美容師', icon: '💇', sal: 24 },
  { id: 'driver', name: 'ドライバー', icon: '🚚', sal: 25 },
  { id: 'nursery', name: '保育士', icon: '🧸', sal: 22 },
  { id: 'craft', name: '職人', icon: '🔨', sal: 27 },
  { id: 'streamer', name: '配信者', icon: '🎮', sal: 20 },
  { id: 'farmer', name: '農家', icon: '🌾', sal: 24 },
  { id: 'police', name: '警察官', icon: '👮', sal: 28 },
];
export const JOBS_COLLEGE = [
  { id: 'doctor', name: '医師', icon: '🩺', sal: 52 },
  { id: 'lawyer', name: '弁護士', icon: '⚖️', sal: 48 },
  { id: 'engineer', name: 'エンジニア', icon: '💻', sal: 42 },
  { id: 'scientist', name: '研究者', icon: '🔬', sal: 38 },
  { id: 'pilot', name: 'パイロット', icon: '✈️', sal: 50 },
  { id: 'architect', name: '建築家', icon: '📐', sal: 40 },
  { id: 'teacher', name: '先生', icon: '📚', sal: 34 },
  { id: 'astronaut', name: '宇宙飛行士', icon: '🚀', sal: 45 },
];
export const ALL_JOBS = [...JOBS_NORMAL, ...JOBS_COLLEGE];

// ---------- 家 ----------
export const HOUSES = [
  { id: 'apart', name: 'マンション', icon: '🏢', price: 300 },
  { id: 'house', name: '一戸建て', icon: '🏠', price: 500 },
  { id: 'garden', name: '庭つきの家', icon: '🏡', price: 700 },
  { id: 'beach', name: '海辺の別荘', icon: '🏖️', price: 1000 },
  { id: 'castle', name: 'お城', icon: '🏰', price: 1800 },
];
// ゴールで家を売るときの値段の倍率（ルーレットの目 1〜10）
export const HOUSE_MULT = [0.5, 0.6, 0.7, 0.8, 1, 1, 1.2, 1.4, 1.7, 2.2];

export const TUITION = 200;          // 大学ルートの学費（借金からスタート）
export const START_MONEY = 300;
export const STOCK_PRICE = 50, STOCK_DIV = 20, STOCK_SELL = 60; // 株：買う値段・配当・ゴールでの売値
export const INS = { car: { name: '自動車保険', icon: '🚙', price: 20 }, fire: { name: '火災保険', icon: '🧯', price: 30 } };
export const ARRIVE_BONUS = [300, 200, 140, 100, 70, 50];
export const KID_BONUS = 100, PET_BONUS = 30, MARRY_GIFT = 20, BABY_GIFT = 5;

// ---------- マスの種類 ----------
// 色・アイコンの基本。各マスのデータで上書きできる
export const KINDS = {
  start: { c: '#ffd84d', label: 'スタート' },
  goal: { c: '#ffd84d', label: 'ゴール' },
  pay: { c: '#2fb36b', icon: '💰', label: '給料日' },
  plus: { c: '#f5b301', label: 'もらう' },
  minus: { c: '#ef5a55', label: 'はらう' },
  family: { c: '#ff6fae', label: '家族' },
  career: { c: '#3b82f6', label: 'しごと' },
  chance: { c: '#8b5cf6', label: 'チャンス' },
  risk: { c: '#55506a', label: 'ピンチ' },
  shop: { c: '#14b8b8', label: 'お店' },
  stop: { c: '#e5383b', label: 'ストップ' },
};

// ---------- イベントを作る小さな関数 ----------
const P = () => ({ t: 'pay', k: 'pay', icon: '💰', title: '給料日', text: '給料日！ 通りすぎてももらえる' });
const M = (v, icon, text) => ({ t: 'money', k: v >= 0 ? 'plus' : 'minus', v, icon, text });
const SAL = (v, icon, text) => ({ t: 'salary', k: 'career', v, icon, text });
const KID = (n, icon, text) => ({ t: 'kid', k: 'family', n, icon, text });
const PET = (icon, text) => ({ t: 'pet', k: 'family', icon, text });
const GIFT = (v, icon, text) => ({ t: 'gift', k: 'family', v, icon, text });
const TGT = (v, icon, text) => ({ t: 'target', k: 'chance', v, icon, text });
const GAMB = (icon, text, table) => ({ t: 'gamble', k: 'chance', icon, text, table });
const STK = () => ({ t: 'stock', k: 'chance', icon: '📈', text: `株を買うチャンス（${STOCK_PRICE}万）。誰かがその数字をルーレットで出すたびに${STOCK_DIV}万の配当！` });
const INSU = () => ({ t: 'ins', k: 'shop', icon: '🛡️', text: '保険の窓口。自動車保険・火災保険に入れる' });
const DIS = (kind, v, icon, text) => ({ t: 'disaster', k: 'risk', kind, v, icon, text });
const JOBC = (icon, text) => ({ t: 'jobchange', k: 'career', icon, text });
const SKIP = (icon, text) => ({ t: 'skip', k: 'risk', icon, text });
const AGAIN = (icon, text) => ({ t: 'again', k: 'chance', icon, text });
const KIDC = (per, icon, text) => ({ t: 'kidcost', k: 'minus', per, icon, text });
const SWAP = (icon, text) => ({ t: 'swap', k: 'chance', icon, text });
const STOP = (kind, icon, title, text) => ({ t: 'stop', k: 'stop', kind, icon, title, text, stop: true });

// ---------- 道（セグメント） ----------
// pts: 折れ線（両端は前後のマスの位置）。sq: 途中に並ぶマス
// from / to: つながるマスの名前（アンカー）
export const ANCHORS = {
  START: { x: 500, y: 150, ev: { t: 'start', k: 'start', icon: '🚩', title: 'スタート', text: '人生のはじまり！ 大学に行くか、すぐ働くかを選ぼう', stop: true, fork: true } },
  M1: { x: 500, y: 900, ev: { ...P(), title: '社会人スタート', text: 'ここから全員が社会人。給料日！' } },
  FORK2: { x: 880, y: 1930, ev: { ...STOP('fork', '🪧', '人生の分かれ道', 'のんびり安定ルートか、近道だけど波乱万丈の冒険ルートか'), fork: true } },
  M2: { x: 500, y: 2300, ev: { ...P(), title: '給料日', text: '道が合流。給料日！' } },
  SETTLE: { x: 520, y: 3040, ev: STOP('settle', '🎲', '最後の大勝負', 'このままゴールするか、一発逆転に挑戦するか') },
  GOAL: { x: 500, y: 3230, ev: { t: 'goal', k: 'goal', icon: '🏁', title: 'ゴール', text: '引退！ 家を売って、のんびり老後へ', stop: true } },
};

export const SEGMENTS = [
  {
    id: 'univ', from: 'START', to: 'M1', route: { name: '大学ルート', icon: '🎓', desc: `学費${TUITION}万の借金を背負うけど、卒業後は給料の高い職業につける`, color: '#8b5cf6' },
    pts: [[500, 150], [290, 200], [170, 330], [235, 500], [150, 660], [290, 800], [500, 900]],
    sq: [
      M(-30, '📚', '教科書をまとめ買い'),
      M(20, '🍜', '学食のバイトでまかない生活。食費が浮いた'),
      GAMB('🃏', 'サークル合宿のトランプ大会！ ルーレットで勝負', [-30, -20, -10, 0, 0, 10, 20, 30, 50, 80]),
      SKIP('😴', '寝坊して単位を落とした…1回休み'),
      STK(),
      M(50, '🏆', 'ビジネスコンテストで優勝！ 賞金ゲット'),
      PET('🐈', 'キャンパスの猫になつかれて、飼うことに'),
      M(-40, '🏂', 'スノボ旅行でケガ…入院費'),
      M(40, '💻', 'プログラミングのバイトで稼いだ'),
      TGT(20, '📝', '友達のレポートを手伝った！ ライバルを1人選んで20万もらう'),
      STOP('job', '🎓', '卒業＆就職', '大学卒の職業から選ぼう'),
    ],
  },
  {
    id: 'work', from: 'START', to: 'M1', route: { name: '就職ルート', icon: '💼', desc: 'すぐに働いて給料をもらえる。借金なしの堅実スタート', color: '#3b82f6' },
    pts: [[500, 150], [710, 210], [845, 390], [770, 600], [640, 780], [500, 900]],
    sq: [
      STOP('job', '💼', '就職活動', 'どの仕事につく？'),
      M(10, '🎁', '初任給で親にプレゼント…のつもりが、お小遣いをもらった'),
      P(),
      M(-20, '👔', 'スーツを3着そろえた'),
      AGAIN('⚡', '仕事を覚えるのが早い！ もう一回ルーレット'),
      M(30, '🏅', '新人賞を受賞！'),
      INSU(),
    ],
  },
  {
    id: 'main', from: 'M1', to: 'FORK2',
    pts: [[500, 900], [790, 945], [885, 1060], [720, 1130], [220, 1135], [110, 1250], [270, 1345], [860, 1360], [905, 1490], [720, 1570], [190, 1575], [105, 1700], [280, 1800], [700, 1830], [880, 1930]],
    sq: [
      M(-30, '📱', 'スマホを落として画面がバキバキ'),
      SAL(5, '📈', '仕事が認められて昇給！ 給料+5万'),
      GAMB('🎤', 'カラオケ大会に出場！', [0, 0, 10, 10, 20, 20, 30, 50, 80, 120]),
      P(),
      M(-40, '🚗', '車を買い替えた'),
      DIS('car', 50, '💥', '車をこすった！ 修理代50万（自動車保険なら0）'),
      GIFT(10, '🎂', '誕生日パーティー！ みんなから10万ずつお祝い'),
      STK(),
      M(60, '💡', '副業のアイデアが大当たり！'),
      STOP('marry', '💒', '結婚', 'ゴールイン！ みんなからご祝儀をもらう'),
      M(-80, '✈️', '新婚旅行で大奮発'),
      P(),
      KID(1, '👶', '赤ちゃんが生まれた！'),
      JOBC('🔄', '転職のチャンス！ 新しい仕事を選べる（そのままでもOK）'),
      M(-20, '🍼', 'ベビー用品をそろえた'),
      TGT(30, '🤝', '大きな契約がとれた！ ライバルを1人選んで30万もらう'),
      SWAP('🔁', '給料の入れかえ！ ライバルを選んで給料を交換できる'),
      P(),
      M(100, '🎫', '宝くじで3等が当たった！'),
      SKIP('🤒', 'インフルエンザで寝込んだ…1回休み'),
      STOP('house', '🏠', 'マイホーム', '家を買うチャンス。ゴールで売ると、値段が上がることも'),
      DIS('fire', 100, '🔥', '台所でボヤ騒ぎ！ 修理代100万（火災保険なら0）'),
      KID(2, '👶', 'ふたごが生まれた！'),
      P(),
      M(-50, '🎹', '子どもの習いごとを始めた'),
      INSU(),
      M(40, '🥇', '社内コンペで優勝！'),
      SAL(10, '🧑‍💼', '課長に昇進！ 給料+10万'),
      GAMB('🏇', '競馬で一発勝負！', [-100, -60, -40, -20, 0, 30, 60, 100, 150, 300]),
      P(),
      PET('🐕', '子犬を家族にむかえた'),
      KIDC(20, '🏫', '子どもの入学準備。子ども1人につき20万'),
      M(-30, '🧳', '家族旅行で沖縄へ'),
      STK(),
      AGAIN('🍀', 'なんだか今日はツイてる！ もう一回ルーレット'),
      P(),
      M(50, '📺', 'テレビの街頭インタビューに出た！ 謝礼'),
      TGT(40, '🕴️', 'ヘッドハンティング！ ライバルを1人選んで40万もらう'),
      KID(1, '👶', '赤ちゃんが生まれた！'),
      M(-20, '🎄', 'クリスマスプレゼント大作戦'),
    ],
  },
  {
    id: 'safe', from: 'FORK2', to: 'M2', route: { name: '安定ルート', icon: '🌳', desc: 'のんびり長い道。大きな損はしにくい', color: '#34b878' },
    pts: [[880, 1930], [620, 1985], [300, 2000], [140, 2110], [250, 2240], [500, 2300]],
    sq: [
      P(),
      M(30, '🌻', '家庭菜園が豊作。野菜を売った'),
      KIDC(30, '🎒', '子どもが中学に入学。子ども1人につき30万'),
      SAL(5, '📈', 'コツコツ働いて昇給。給料+5万'),
      M(-40, '🛠️', '家のリフォーム'),
      P(),
      GIFT(10, '🎉', '結婚記念日！ みんなから10万ずつお祝い'),
      M(50, '🏦', '定期預金が満期に'),
      PET('🐠', '熱帯魚を飼い始めた'),
      P(),
    ],
  },
  {
    id: 'risky', from: 'FORK2', to: 'M2', route: { name: '冒険ルート', icon: '🌋', desc: '近道！ でも大当たりと大損が隣り合わせ', color: '#ef5a55' },
    pts: [[880, 1930], [915, 2080], [790, 2210], [500, 2300]],
    sq: [
      GAMB('🚀', 'ベンチャー企業を立ち上げた！', [-300, -200, -100, -50, 50, 100, 200, 300, 500, 800]),
      M(-150, '📉', '持っていた株が大暴落…'),
      M(300, '💎', '掘り出し物の骨董品が大化け！'),
      GAMB('🎲', 'カジノで大勝負！', [-200, -150, -100, -50, 0, 50, 100, 200, 400, 1000]),
      SKIP('🏝️', '無人島に漂着…1回休み'),
      SAL(20, '👑', '社長に就任！ 給料+20万'),
    ],
  },
  {
    id: 'late', from: 'M2', to: 'SETTLE',
    pts: [[500, 2300], [640, 2410], [870, 2460], [860, 2550], [640, 2575], [180, 2585], [105, 2710], [330, 2790], [850, 2800], [905, 2930], [720, 3000], [520, 3040]],
    sq: [
      KIDC(50, '🎓', '子どもが大学に進学。子ども1人につき50万'),
      M(80, '📗', '書いた本がベストセラーに！'),
      P(),
      DIS('fire', 150, '⚡', '雷が落ちて家が燃えた！ 150万（火災保険なら0）'),
      M(-60, '🦷', '歯の治療で大出費'),
      GIFT(20, '🎊', '還暦のお祝い！ みんなから20万ずつ'),
      STK(),
      TGT(50, '⚖️', '裁判に勝った！ ライバルを1人選んで50万もらう'),
      P(),
      M(40, '🎣', '釣り大会で優勝'),
      GAMB('💹', '老後の資金で、ちょっと投資', [-100, -80, -50, -20, 0, 20, 50, 80, 120, 200]),
      M(-30, '🧒', '孫が生まれた！ お祝いを奮発'),
      AGAIN('🌈', '虹を見た！ もう一回ルーレット'),
      M(-50, '🚢', '夫婦で世界一周旅行'),
      P(),
      SAL(-10, '🌅', '定年で再雇用。給料-10万'),
      M(100, '🏯', '親の実家を相続した'),
      SKIP('🛌', 'ぎっくり腰…1回休み'),
      M(-30, '🎮', '孫にゲーム機を買ってあげた'),
      P(),
      M(60, '🏺', '趣味の陶芸が個展で売れた'),
      TGT(30, '♟️', '将棋大会で優勝！ ライバルを1人選んで30万もらう'),
      M(-40, '🏥', '人間ドックで再検査…'),
      P(),
      GIFT(10, '💌', 'みんなから感謝の手紙とお小遣い。10万ずつ'),
      M(50, '💰', 'タンス貯金が見つかった！'),
    ],
  },
  {
    id: 'final', from: 'SETTLE', to: 'GOAL',
    pts: [[520, 3040], [300, 3090], [280, 3180], [500, 3230]],
    sq: [
      M(20, '🌇', '夕日がきれい。心が豊かになった'),
      M(-20, '🍣', '家族みんなでお寿司パーティー'),
      M(30, '🖼️', '孫が似顔絵をくれた。ついでにお年玉のお返しも'),
      M(-10, '🎂', 'みんなでお誕生日会'),
    ],
  },
];

// 一発逆転（最後の大勝負）のルーレット表：'half' = 所持金が半分
export const SETTLE_TABLE = ['half', 'half', 'half', 200, 200, 300, 300, 500, 800, 1500];

// ---------- 地域（背景の色と飾り） ----------
export const REGIONS = [
  { name: '🎓 青春タウン', y0: 0, y1: 930, top: '#bfe9a8', bot: '#a6dd8e', deco: ['🌳', '🌸', '🌳', '🌷', '⚽', '🌲'], sign: [190, 62] },
  { name: '🏙️ ビジネス街', y0: 930, y1: 1420, top: '#b8d3ea', bot: '#a9c6e0', deco: ['🏢', '🏬', '🌳', '🏦', '🚕', '🏢'], sign: [500, 1000] },
  { name: '🏡 ファミリー通り', y0: 1420, y1: 1900, top: '#c9ecb4', bot: '#b6e19a', deco: ['🏠', '🌳', '🏡', '🌼', '🛝', '🌳'], sign: [500, 1440] },
  { name: '🪧 分かれ道の森', y0: 1900, y1: 2330, top: '#a8d8a0', bot: '#9bcf93', deco: ['🌲', '🌲', '🍄', '🌳', '🦌', '⛰️'], sign: [500, 1905] },
  { name: '🍁 円熟の丘', y0: 2330, y1: 3020, top: '#f6dca0', bot: '#f2c98a', deco: ['🍁', '🌳', '🍂', '⛩️', '🌾', '🍁'], sign: [500, 2440] },
  { name: '🌅 ゴールの海辺', y0: 3020, y1: MAP_H, top: '#ffc9a8', bot: '#9fd8f0', deco: ['🌴', '🐚', '⛵', '🌴', '🦀', '🌊'], sign: [800, 3120] },
];
// 大きな目印（ランドマーク）
export const LANDMARKS = [
  { icon: '🏫', x: 70, y: 210, s: 64 }, { icon: '🏛️', x: 360, y: 600, s: 56 },
  { icon: '🏭', x: 930, y: 760, s: 54 }, { icon: '🏙️', x: 540, y: 1250, s: 70 },
  { icon: '⛪', x: 940, y: 1240, s: 56 }, { icon: '🏘️', x: 520, y: 1690, s: 64 },
  { icon: '🌋', x: 700, y: 2110, s: 58 }, { icon: '🏞️', x: 420, y: 2120, s: 58 },
  { icon: '🗻', x: 520, y: 2690, s: 66 }, { icon: '🏰', x: 760, y: 3220, s: 72 },
  { icon: '🌅', x: 180, y: 3270, s: 60 },
];

// =============================================================
//  マスを作る（座標・つながり）
// =============================================================
function smooth(pts, steps = 16) {
  // Catmull-Rom で折れ線をなめらかにして細かい点の列にする
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    for (let s = 0; s < steps; s++) {
      const t = s / steps, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
function along(curve, ratios) {
  const L = [0];
  for (let i = 1; i < curve.length; i++) L.push(L[i - 1] + Math.hypot(curve[i][0] - curve[i - 1][0], curve[i][1] - curve[i - 1][1]));
  const total = L[L.length - 1];
  return ratios.map((r) => {
    const d = r * total;
    let i = 1; while (i < L.length - 1 && L[i] < d) i++;
    const k = (d - L[i - 1]) / (L[i] - L[i - 1] || 1);
    return [curve[i - 1][0] + (curve[i][0] - curve[i - 1][0]) * k, curve[i - 1][1] + (curve[i][1] - curve[i - 1][1]) * k];
  });
}
function decorate(ev) {
  const kind = KINDS[ev.k] || KINDS.plus;
  // タイトルのないマスは、イベントの文をそのままタイトルにする（generic）
  return { ...ev, c: kind.c, icon: ev.icon || kind.icon || '•', title: ev.title || ev.text || kind.label, generic: !ev.title };
}

export const SQ = [];            // すべてのマス（番号 = 配列の位置）
export const ANCHOR_ID = {};     // アンカー名 → マス番号
export const ROADS = [];         // 道の描画用（なめらかな点の列）
for (const [name, a] of Object.entries(ANCHORS)) {
  ANCHOR_ID[name] = SQ.length;
  SQ.push({ id: SQ.length, x: a.x, y: a.y, next: [], anchor: name, ...decorate(a.ev) });
}
for (const seg of SEGMENTS) {
  const curve = smooth(seg.pts);
  ROADS.push({ id: seg.id, curve, route: seg.route });
  const n = seg.sq.length;
  const pos = along(curve, seg.sq.map((_, i) => (i + 1) / (n + 1)));
  let prev = ANCHOR_ID[seg.from];
  seg.first = SQ.length;
  seg.sq.forEach((ev, i) => {
    const id = SQ.length;
    SQ.push({ id, x: pos[i][0], y: pos[i][1], next: [], seg: seg.id, ...decorate(ev) });
    SQ[prev].next.push(id);
    prev = id;
  });
  SQ[prev].next.push(ANCHOR_ID[seg.to]);
}
// 分かれ道：どの道がどの行き先か
for (const s of SQ) if (s.fork) s.routes = SEGMENTS.filter((g) => g.from === s.anchor).map((g) => ({ ...g.route, seg: g.id, first: g.first }));

export const START_ID = ANCHOR_ID.START, GOAL_ID = ANCHOR_ID.GOAL;

// 次のマス（分かれ道は選んだ道へ）
export function nextOf(id, forks = {}) {
  const s = SQ[id];
  if (!s.next.length) return id;
  if (s.next.length === 1) return s.next[0];
  return s.next[forks[id] ?? 0] ?? s.next[0];
}
