// =============================================================
//  じんせいロード — ボード（マスの並び・イベント・職業・家）
//  画面や通信に依存しないデータと計算だけを置く
//
//  マップは 横1000 × 縦3300 の座標。道（セグメント）を折れ線で決め、
//  その上にマスを等間隔に並べる。分かれ道（STOP）で道を選ぶ
// =============================================================
export const MAP_W = 1000;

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
  wild: { c: '#ff3d00', label: '激アツ' },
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
const N_ANCHORS = {
  START: { x: 500, y: 150, ev: { t: 'start', k: 'start', icon: '🚩', title: 'スタート', text: '人生のはじまり！ 大学に行くか、すぐ働くかを選ぼう', stop: true, fork: true } },
  M1: { x: 500, y: 900, ev: { ...P(), title: '社会人スタート', text: 'ここから全員が社会人。給料日！' } },
  FORK2: { x: 880, y: 1930, ev: { ...STOP('fork', '🪧', '人生の分かれ道', 'のんびり安定ルートか、近道だけど波乱万丈の冒険ルートか'), fork: true } },
  M2: { x: 500, y: 2300, ev: { ...P(), title: '給料日', text: '道が合流。給料日！' } },
  SETTLE: { x: 520, y: 3040, ev: STOP('settle', '🎲', '最後の大勝負', 'このままゴールするか、一発逆転に挑戦するか') },
  GOAL: { x: 500, y: 3230, ev: { t: 'goal', k: 'goal', icon: '🏁', title: 'ゴール', text: '引退！ 家を売って、のんびり老後へ', stop: true } },
};

const N_SEGMENTS = [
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
export const SETTLE_TABLE_WILD = ['zero', 'half', 'half', 'half', 500, 800, 1000, 1500, 3000, 5000]; // はげしいモード：'zero' = 所持金が0

// =============================================================
//  はげしいモード（お金の動きが激しい）
//  ・ふつうのマスのお金を3倍（災害・子どもの出費は2倍）。給料はそのまま
//  ・ふつうのマスの4つに1つを「激アツマス」（下の WILD_POOL）に入れかえる
// =============================================================
const W = (t, icon, text, extra = {}) => ({ t, k: 'wild', icon, text, ...extra });
export const WILD_POOL = [
  W('mult', '💹', '仮想通貨が爆上がり！ 所持金が2倍！（借金中なら+300万）', { f: 2 }),
  W('gamble', '🎰', 'メガジャックポットに挑戦！', { table: [-300, -300, -200, -200, -100, 0, 100, 500, 1000, 3000] }),
  W('money', '💎', '裏山でダイヤモンドを発掘！', { v: 1000 }),
  W('swapmoney', '🔀', '運命のいたずら！ ライバルを1人選んで、所持金をまるごと交換できる'),
  W('mult', '🌪️', '竜巻で財産が吹き飛んだ… 所持金が半分（借金中なら-300万）', { f: 0.5 }),
  W('robtop', '🦹', '怪盗参上！ いちばんお金持ちのライバルから、所持金の30%をいただく'),
  W('money', '🕵️', '投資詐欺にあった…', { v: -800 }),
  W('gift', '🎉', '大当たり祭り！ みんなから100万ずつもらう', { v: 100 }),
  W('bet', '🎲', '全財産の半分を賭けて大勝負！ 偶数なら倍返し、奇数なら没収'),
  W('money', '🏆', 'クイズ番組で全問正解！ 賞金', { v: 500 }),
  W('payall', '🍾', '大盤振る舞い！ みんなに100万ずつおごる', { v: 100 }),
  W('gamble', '🏁', 'F1チームのオーナーになった！', { table: [-500, -400, -300, -200, 0, 200, 400, 600, 1000, 1500] }),
  W('disaster', '🌋', '火山が噴火して家が被害に！ 500万（火災保険なら0）', { kind: 'fire', v: 500 }),
  W('money', '💸', '株の信用取引で大損…', { v: -500 }),
  W('robtop', '🏴‍☠️', '海賊がやってきた！ いちばんお金持ちのライバルから30%を奪う'),
  W('money', '🛢️', '庭から石油がわいた！', { v: 800 }),
];
const WILD_SCALE = { money: 3, gift: 3, target: 3, disaster: 2, kidcost: 2, gamble: 3 };
// 結婚・マイホームより前にあるマス（スタートからそのストップマスを通らずに行けるマス）
function preSets(SQ, start) {
  const walk = (kind) => {
    const seen = new Set(), st = [start];
    while (st.length) { const id = st.pop(); if (seen.has(id) || SQ[id].kind === kind) continue; seen.add(id); st.push(...SQ[id].next); }
    return seen;
  };
  return { marry: walk('marry'), house: walk('house') };
}
function wildify(b, seed = 0) {
  const elig = b.SQ.filter((s) => !(s.stop || s.anchor || s.t === 'pay' || s.t === 'start' || s.t === 'goal')).map((s) => s.id);
  // どのマスを激アツにするか：ランダム配置なら毎回変える（4つに1つ）
  let wildIds, pool = WILD_POOL;
  if (seed) {
    const r = rng(seed * 7 + 3);
    wildIds = new Set(shuf(elig.slice(), r).slice(0, Math.floor(elig.length / 4)));
    pool = shuf(WILD_POOL.slice(), r);
  } else wildIds = new Set(elig.filter((_, n) => n % 4 === 2));
  let j = 0;
  const pre = preSets(b.SQ, b.START_ID);
  const fits = (ev, id) => !((pre.marry.has(id) && FAMILY_RE.test(ev.text)) || (pre.house.has(id) && HOUSE_RE.test(ev.text)));
  const SQ = b.SQ.map((s) => {
    if (!elig.includes(s.id)) return s;
    const base = { id: s.id, x: s.x, y: s.y, next: s.next, seg: s.seg };
    if (wildIds.has(s.id)) {
      let k = 0; while (k < pool.length && !fits(pool[(j + k) % pool.length], s.id)) k++;
      const ev = pool[(j + k) % pool.length]; j++;
      return { ...base, ...decorate(ev) };
    }
    const f = WILD_SCALE[s.t]; if (!f) return s;
    const o = { ...s };
    if (s.t === 'kidcost') o.per = s.per * f;
    else if (s.t === 'gamble') o.table = s.table.map((v) => v * f);
    else o.v = s.v * f;
    const fix = (t) => (t || '').replace(/(\d+)万/g, (_, x) => `${+x * f}万`);
    if (s.t !== 'gamble') { o.text = fix(s.text); if (s.generic) o.title = o.text; }
    return o;
  });
  return { ...b, SQ };
}

// ---------- 地域（背景の色と飾り） ----------
const N_REGIONS = [
  { name: '🎓 青春タウン', y0: 0, y1: 930, top: '#bfe9a8', bot: '#a6dd8e', deco: ['🌳', '🌸', '🌳', '🌷', '⚽', '🌲'], sign: [190, 62] },
  { name: '🏙️ ビジネス街', y0: 930, y1: 1420, top: '#b8d3ea', bot: '#a9c6e0', deco: ['🏢', '🏬', '🌳', '🏦', '🚕', '🏢'], sign: [500, 1000] },
  { name: '🏡 ファミリー通り', y0: 1420, y1: 1900, top: '#c9ecb4', bot: '#b6e19a', deco: ['🏠', '🌳', '🏡', '🌼', '🛝', '🌳'], sign: [500, 1440] },
  { name: '🪧 分かれ道の森', y0: 1900, y1: 2330, top: '#a8d8a0', bot: '#9bcf93', deco: ['🌲', '🌲', '🍄', '🌳', '🦌', '⛰️'], sign: [500, 1905] },
  { name: '🍁 円熟の丘', y0: 2330, y1: 3020, top: '#f6dca0', bot: '#f2c98a', deco: ['🍁', '🌳', '🍂', '⛩️', '🌾', '🍁'], sign: [500, 2440] },
  { name: '🌅 ゴールの海辺', y0: 3020, y1: 3340, top: '#ffc9a8', bot: '#9fd8f0', deco: ['🌴', '🐚', '⛵', '🌴', '🦀', '🌊'], sign: [800, 3120] },
];
// 大きな目印（ランドマーク）
const N_LANDMARKS = [
  { icon: '🏫', x: 70, y: 210, s: 64 }, { icon: '🏛️', x: 360, y: 600, s: 56 },
  { icon: '🏭', x: 930, y: 760, s: 54 }, { icon: '🏙️', x: 540, y: 1250, s: 70 },
  { icon: '⛪', x: 940, y: 1240, s: 56 }, { icon: '🏘️', x: 520, y: 1690, s: 64 },
  { icon: '🌋', x: 700, y: 2110, s: 58 }, { icon: '🏞️', x: 420, y: 2120, s: 58 },
  { icon: '🗻', x: 520, y: 2690, s: 66 }, { icon: '🏰', x: 760, y: 3220, s: 72 },
  { icon: '🌅', x: 180, y: 3270, s: 60 },
];

// =============================================================
//  ロングマップ（約200マス・分かれ道4か所）
//  青春 → ビジネス街 → 都会か田舎 → ファミリー → 安定か冒険 → 円熟 → 起業か趣味 → 夕焼け → ゴール
// =============================================================
const LONG_DEF = {
  mapH: 7380,
  anchors: {
    START: N_ANCHORS.START,
    M1: { x: 500, y: 1060, ev: N_ANCHORS.M1.ev },
    FORKC: { x: 500, y: 1950, ev: { ...STOP('fork', '🏘️', '暮らす場所', 'にぎやかな都会か、のんびり田舎か。どこで暮らす？'), fork: true } },
    M3: { x: 500, y: 2950, ev: { ...P(), title: '給料日', text: '道が合流。給料日！' } },
    FORK2: { x: 500, y: 3840, ev: N_ANCHORS.FORK2.ev },
    M2: { x: 500, y: 4740, ev: N_ANCHORS.M2.ev },
    FORKD: { x: 500, y: 5440, ev: { ...STOP('fork', '🌟', '第二の人生', 'お店を開いて一攫千金をねらうか、趣味をのんびり楽しむか'), fork: true } },
    M4: { x: 500, y: 6240, ev: { ...P(), title: '給料日', text: '道が合流。給料日！' } },
    SETTLE: { x: 520, y: 6940, ev: N_ANCHORS.SETTLE.ev },
    GOAL: { x: 500, y: 7250, ev: N_ANCHORS.GOAL.ev },
  },
  segments: [
    {
      id: 'univ', from: 'START', to: 'M1', route: N_SEGMENTS[0].route,
      pts: [[500, 150], [290, 200], [150, 330], [240, 480], [130, 630], [250, 790], [170, 920], [330, 1010], [500, 1060]],
      sq: [
        M(-30, '📚', '教科書をまとめ買い'),
        M(20, '🍜', '学食のバイトでまかない生活。食費が浮いた'),
        GIFT(5, '🎂', 'サプライズ誕生日会！ みんなから5万ずつ'),
        GAMB('🃏', 'サークル合宿のトランプ大会！ ルーレットで勝負', [-30, -20, -10, 0, 0, 10, 20, 30, 50, 80]),
        SKIP('😴', '寝坊して単位を落とした…1回休み'),
        M(-20, '🎸', '軽音サークルでギターを買った'),
        STK(),
        M(50, '🏆', 'ビジネスコンテストで優勝！ 賞金ゲット'),
        PET('🐈', 'キャンパスの猫になつかれて、飼うことに'),
        AGAIN('📖', 'テスト勉強がはかどる！ もう一回ルーレット'),
        M(-40, '🏂', 'スノボ旅行でケガ…入院費'),
        M(30, '🌏', '留学先で通訳のバイト'),
        M(-30, '🚗', '運転免許をとった'),
        M(40, '💻', 'プログラミングのバイトで稼いだ'),
        TGT(20, '📝', '友達のレポートを手伝った！ ライバルを1人選んで20万もらう'),
        M(-20, '🧳', '卒業旅行でヨーロッパへ'),
        STOP('job', '🎓', '卒業＆就職', '大学卒の職業から選ぼう'),
      ],
    },
    {
      id: 'work', from: 'START', to: 'M1', route: N_SEGMENTS[1].route,
      pts: [[500, 150], [710, 210], [860, 380], [760, 560], [860, 760], [680, 900], [540, 975], [500, 1060]],
      sq: [
        STOP('job', '💼', '就職活動', 'どの仕事につく？'),
        M(10, '🎁', '初任給で親にプレゼント…のつもりが、お小遣いをもらった'),
        P(),
        M(-20, '👔', 'スーツを3着そろえた'),
        M(-20, '🍻', '歓迎会の二次会でおごった'),
        AGAIN('⚡', '仕事を覚えるのが早い！ もう一回ルーレット'),
        M(30, '🏅', '新人賞を受賞！'),
        SKIP('🥱', '残業続きでダウン…1回休み'),
        M(20, '🎯', '営業目標を達成！ 報奨金'),
        P(),
        SAL(3, '📈', '仕事ぶりが評価されて昇給！ 給料+3万'),
        INSU(),
      ],
    },
    {
      id: 'main1', from: 'M1', to: 'FORKC',
      pts: [[500, 1060], [800, 1110], [890, 1230], [720, 1300], [200, 1305], [105, 1420], [270, 1500], [860, 1505], [905, 1630], [720, 1700], [200, 1705], [105, 1820], [300, 1870], [500, 1875], [500, 1950]],
      sq: [
        M(-30, '📱', 'スマホを落として画面がバキバキ'),
        SAL(5, '📈', '仕事が認められて昇給！ 給料+5万'),
        GAMB('🎤', 'カラオケ大会に出場！', [0, 0, 10, 10, 20, 20, 30, 50, 80, 120]),
        P(),
        M(-40, '🚗', 'はじめての車を買った'),
        DIS('car', 50, '💥', '車をこすった！ 修理代50万（自動車保険なら0）'),
        GIFT(10, '🎂', '誕生日パーティー！ みんなから10万ずつお祝い'),
        STK(),
        M(-20, '🎮', '新作ゲーム機を発売日に買った'),
        M(60, '💡', '副業のアイデアが大当たり！'),
        M(-30, '💐', 'デートで高級レストランへ'),
        TGT(20, '🎳', 'ボウリング大会で優勝！ ライバルを1人選んで20万もらう'),
        M(30, '🎰', '商店街の福引で2等'),
        P(),
        M(-50, '💍', '婚約指輪を買った'),
        STOP('marry', '💒', '結婚', 'ゴールイン！ みんなからご祝儀をもらう'),
        M(-80, '✈️', '新婚旅行で大奮発'),
        GAMB('🎯', '結婚式の二次会でビンゴ大会！', [0, 0, 5, 10, 10, 20, 30, 50, 80, 100]),
        P(),
        JOBC('🔄', '転職のチャンス！ 新しい仕事を選べる（そのままでもOK）'),
        M(100, '🎫', '宝くじで3等が当たった！'),
        SKIP('🤒', 'インフルエンザで寝込んだ…1回休み'),
        M(40, '🧾', '確定申告で税金が戻ってきた'),
        SWAP('🔁', '給料の入れかえ！ ライバルを選んで給料を交換できる'),
        INSU(),
        P(),
        KID(1, '👶', '赤ちゃんが生まれた！'),
        M(-20, '🍼', 'ベビー用品をそろえた'),
        PET('🐹', 'ハムスターを飼い始めた'),
        SAL(5, '🧑‍💼', '主任に昇進！ 給料+5万'),
        AGAIN('🍀', 'なんだか今日はツイてる！ もう一回ルーレット'),
        M(-30, '📸', '家族写真をスタジオで撮った'),
        P(),
        TGT(30, '🤝', '大きな契約がとれた！ ライバルを1人選んで30万もらう'),
        M(40, '🥇', '社内コンペで優勝！'),
        M(-40, '📺', '大きなテレビに買い替えた'),
        DIS('fire', 80, '🔥', 'アパートでボヤ騒ぎ！ 80万（火災保険なら0）'),
        M(-20, '🎄', 'クリスマスプレゼント大作戦'),
      ],
    },
    {
      id: 'city', from: 'FORKC', to: 'M3', route: { name: '都会ルート', icon: '🌆', desc: '給料が上がりやすいけど、出費も多いにぎやかな道', color: '#0ea5e9' },
      pts: [[500, 1950], [720, 2010], [870, 2160], [760, 2330], [880, 2500], [760, 2700], [640, 2830], [520, 2870], [500, 2950]],
      sq: [
        SAL(10, '🏙️', '都会の大企業で出世！ 給料+10万'),
        M(-60, '🏬', '都会の物価は高い…生活費'),
        P(),
        GAMB('📊', 'FXに挑戦！', [-100, -60, -30, -10, 0, 20, 40, 80, 120, 200]),
        M(-40, '🚇', '満員電車でスーツが破れた。買い直し'),
        M(-30, '🏋️', '高級ジムに入会'),
        M(80, '🎙️', 'テレビに出演！ ギャラをもらった'),
        STK(),
        P(),
        TGT(40, '🕴️', 'ヘッドハンティング！ ライバルを1人選んで40万もらう'),
        M(-50, '🍷', '接待続きで出費がかさむ'),
        M(60, '🌃', 'タワーマンションの部屋を貸して家賃収入'),
        SAL(5, '💼', 'プロジェクトリーダーに抜てき！ 給料+5万'),
        P(),
      ],
    },
    {
      id: 'country', from: 'FORKC', to: 'M3', route: { name: '田舎ルート', icon: '🌾', desc: 'のんびり長い道。出費が少なく、動物と自然がいっぱい', color: '#65a30d' },
      pts: [[500, 1950], [280, 2010], [130, 2160], [250, 2330], [120, 2500], [260, 2660], [140, 2810], [330, 2920], [500, 2950]],
      sq: [
        M(20, '🌾', 'お米が豊作！ おすそ分けのお礼ももらった'),
        PET('🐓', 'ニワトリを飼い始めた'),
        P(),
        M(-20, '🚜', '中古のトラクターを買った'),
        GIFT(5, '🍉', 'スイカをみんなに配ったら、お礼が届いた。みんなから5万ずつ'),
        PET('🐄', '子牛が生まれた！'),
        M(30, '🍯', 'はちみつを道の駅で売った'),
        M(-20, '🌧️', '台風で畑が水びたし…'),
        SKIP('🐗', '畑がイノシシに荒らされた…片づけで1回休み'),
        P(),
        KID(1, '👶', '赤ちゃんが生まれた！'),
        M(40, '🏕️', '古民家をキャンプ場として貸し出した'),
        GIFT(5, '🎐', '村の夏祭りで屋台を出したら大人気！ みんなから5万ずつ'),
        M(-10, '🦟', '虫よけグッズを大量購入'),
        AGAIN('🌄', '空気がおいしい！ もう一回ルーレット'),
        P(),
      ],
    },
    {
      id: 'main2', from: 'M3', to: 'FORK2',
      pts: [[500, 2950], [800, 3000], [890, 3120], [720, 3190], [200, 3195], [105, 3310], [270, 3390], [860, 3395], [905, 3520], [720, 3590], [200, 3595], [105, 3710], [300, 3765], [500, 3770], [500, 3840]],
      sq: [
        STOP('house', '🏠', 'マイホーム', '家を買うチャンス。ゴールで売ると、値段が上がることも'),
        M(-30, '🛋️', '新しい家具をそろえた'),
        GIFT(10, '🏠', '新築祝い！ みんなから10万ずつ'),
        P(),
        KID(2, '👶', 'ふたごが生まれた！'),
        M(-50, '🎹', '子どもの習いごとを始めた'),
        DIS('car', 60, '🚙', '送り迎え中に車をぶつけた！ 60万（自動車保険なら0）'),
        SAL(10, '🧑‍💼', '課長に昇進！ 給料+10万'),
        M(-30, '🎂', '子どもの誕生日に盛大なパーティー'),
        P(),
        GAMB('🏇', '競馬で一発勝負！', [-100, -60, -40, -20, 0, 30, 60, 100, 150, 300]),
        PET('🐕', '子犬を家族にむかえた'),
        KIDC(20, '🏫', '子どもの入学準備。子ども1人につき20万'),
        M(-30, '🏝️', '家族旅行で沖縄へ'),
        M(30, '🎨', '子どもの絵がコンクールで入賞'),
        STK(),
        P(),
        M(50, '📺', 'テレビの街頭インタビューに出た！ 謝礼'),
        KID(1, '👶', '赤ちゃんが生まれた！'),
        M(-40, '🎡', '遊園地の年間パスを家族全員分'),
        SKIP('🚧', '道路工事の渋滞にはまった…1回休み'),
        GIFT(10, '🎉', '結婚記念日！ みんなから10万ずつお祝い'),
        P(),
        M(60, '🏆', '子どもが全国大会で優勝！ 賞金'),
        SKIP('🤧', '家族全員で風邪…1回休み'),
        TGT(30, '⚽', '町内会の運動会で優勝！ ライバルを1人選んで30万もらう'),
        M(-50, '📚', '子どもを塾に通わせ始めた'),
        DIS('fire', 100, '🔥', '台所でボヤ騒ぎ！ 修理代100万（火災保険なら0）'),
        P(),
        M(-60, '🛠️', '屋根のリフォーム'),
        JOBC('🔄', '転職のチャンス！ 新しい仕事を選べる（そのままでもOK）'),
        M(40, '🎁', '会社の福引で特賞'),
        STK(),
        INSU(),
        AGAIN('🌈', '虹を見た！ もう一回ルーレット'),
        P(),
      ],
    },
    {
      id: 'safe', from: 'FORK2', to: 'M2', route: N_SEGMENTS[3].route,
      pts: [[500, 3840], [280, 3900], [130, 4050], [250, 4220], [120, 4390], [260, 4550], [330, 4700], [500, 4740]],
      sq: [
        P(),
        M(30, '🌻', '家庭菜園が豊作。野菜を売った'),
        KIDC(30, '🎒', '子どもが中学に入学。子ども1人につき30万'),
        SAL(5, '📈', 'コツコツ働いて昇給。給料+5万'),
        M(-40, '🧱', '家の外壁をぬりかえた'),
        P(),
        GIFT(10, '🥂', '友達夫婦とホームパーティー！ みんなから10万ずつ'),
        M(50, '🏦', '定期預金が満期に'),
        M(-30, '🎓', '子どもの家庭教師を頼んだ'),
        PET('🐠', '熱帯魚を飼い始めた'),
        P(),
        M(-20, '⛺', '家族でキャンプ'),
        GIFT(5, '🍙', 'ご近所におすそ分けしたら、みんなからお返し5万ずつ'),
        M(30, '🎣', '釣った魚が大きくて新聞にのった。謝礼'),
        SAL(5, '🎖️', '勤続20年の表彰。給料+5万'),
        P(),
      ],
    },
    {
      id: 'risky', from: 'FORK2', to: 'M2', route: N_SEGMENTS[4].route,
      pts: [[500, 3840], [730, 3920], [860, 4120], [700, 4400], [500, 4740]],
      sq: [
        GAMB('🚀', 'ベンチャー企業を立ち上げた！', [-300, -200, -100, -50, 50, 100, 200, 300, 500, 800]),
        M(-150, '📉', '持っていた株が大暴落…'),
        M(300, '💎', '掘り出し物の骨董品が大化け！'),
        GAMB('🎲', 'カジノで大勝負！', [-200, -150, -100, -50, 0, 50, 100, 200, 400, 1000]),
        SKIP('🏝️', '無人島に漂着…1回休み'),
        GAMB('🛸', 'UFOの写真を撮った…かも？ 売れるかな', [-50, -50, -20, 0, 0, 50, 100, 200, 300, 600]),
        DIS('car', 100, '🏎️', 'サーキットで愛車が大破！ 100万（自動車保険なら0）'),
        M(200, '♨️', '買った山から温泉がわいた！'),
        SAL(20, '👑', '社長に就任！ 給料+20万'),
      ],
    },
    {
      id: 'late1', from: 'M2', to: 'FORKD',
      pts: [[500, 4740], [800, 4790], [890, 4910], [720, 4980], [200, 4985], [105, 5100], [270, 5180], [860, 5185], [905, 5310], [720, 5365], [500, 5370], [500, 5440]],
      sq: [
        KIDC(50, '🎓', '子どもが大学に進学。子ども1人につき50万'),
        M(80, '📗', '書いた本がベストセラーに！'),
        P(),
        DIS('fire', 150, '⚡', '雷が落ちて家が燃えた！ 150万（火災保険なら0）'),
        M(-60, '🦷', '歯の治療で大出費'),
        M(30, '🎻', '昔の趣味のバイオリンを再開。発表会で謝礼'),
        STK(),
        TGT(50, '⚖️', '裁判に勝った！ ライバルを1人選んで50万もらう'),
        P(),
        M(40, '🎣', '釣り大会で優勝'),
        M(-40, '🚘', '車を買い替えた'),
        GAMB('💹', '株の短期売買に挑戦', [-150, -100, -50, -20, 0, 20, 50, 100, 150, 250]),
        M(-80, '💒', '子どもの結婚式。親として奮発'),
        SAL(10, '🏢', '部長に昇進！ 給料+10万'),
        P(),
        GIFT(10, '🏅', '永年勤続の表彰！ みんなから10万ずつ'),
        M(-50, '🚢', '夫婦で豪華客船の旅'),
        AGAIN('🍀', '四つ葉のクローバーを見つけた！ もう一回ルーレット'),
        SKIP('🛌', 'ぎっくり腰…1回休み'),
        M(100, '🏯', '親の実家を相続した'),
        DIS('car', 80, '🛻', '高速道路でパンク！ 80万（自動車保険なら0）'),
        P(),
        SWAP('🔁', '給料の入れかえ！ ライバルを選んで給料を交換できる'),
        M(-30, '🧒', '孫が生まれた！ お祝いを奮発'),
        M(50, '🏆', '会社の功労賞'),
        INSU(),
        P(),
      ],
    },
    {
      id: 'startup', from: 'FORKD', to: 'M4', route: { name: '起業ルート', icon: '🏪', desc: '近道！ お店が当たれば大金持ち、外れれば大赤字', color: '#f97316' },
      pts: [[500, 5440], [730, 5510], [860, 5700], [740, 5900], [820, 6080], [640, 6150], [500, 6170], [500, 6240]],
      sq: [
        M(-200, '🏪', 'お店を開いた！ 開店資金'),
        GAMB('📣', '新商品を発売！ 売れるかな？', [-150, -100, -50, 0, 50, 100, 200, 300, 500, 800]),
        P(),
        M(150, '📰', '雑誌で紹介されて大行列！'),
        M(-80, '🧑‍🍳', '人手不足で時給アップ…人件費'),
        DIS('fire', 200, '🔥', 'お店が火事に！ 200万（火災保険なら0）'),
        GAMB('🌏', '海外に2号店を出す！', [-300, -200, -100, 0, 100, 200, 300, 500, 800, 1200]),
        SAL(15, '💹', 'チェーン展開に成功！ 給料+15万'),
        TGT(60, '🤝', 'ライバル会社を買収！ ライバルを1人選んで60万もらう'),
        P(),
      ],
    },
    {
      id: 'hobby', from: 'FORKD', to: 'M4', route: { name: '趣味ルート', icon: '🎨', desc: '長い道。こつこつ楽しんで、ペットや副収入も', color: '#ec4899' },
      pts: [[500, 5440], [270, 5510], [130, 5680], [250, 5850], [130, 6020], [300, 6180], [500, 6240]],
      sq: [
        M(-30, '🎨', '油絵を始めた'),
        M(60, '🏺', '趣味の陶芸が個展で売れた'),
        P(),
        PET('🐦', 'インコを飼い始めた'),
        M(-40, '⛳', 'ゴルフ道具一式をそろえた'),
        TGT(30, '♟️', '将棋大会で優勝！ ライバルを1人選んで30万もらう'),
        M(40, '📷', '写真コンテストで入賞'),
        M(-30, '🚲', 'ロードバイクを買った'),
        AGAIN('🎵', '合唱団で気分が乗った！ もう一回ルーレット'),
        P(),
        M(-20, '🧶', '手芸の材料を大人買い'),
        M(50, '🎬', '自主映画が映画祭で賞をとった'),
        GIFT(10, '🍰', '手作りケーキをふるまったら、みんなからお礼。10万ずつ'),
        P(),
      ],
    },
    {
      id: 'late2', from: 'M4', to: 'SETTLE',
      pts: [[500, 6240], [800, 6290], [890, 6410], [720, 6480], [200, 6485], [105, 6600], [270, 6680], [860, 6685], [905, 6810], [720, 6890], [520, 6940]],
      sq: [
        SAL(-10, '🌅', '定年で再雇用。給料-10万'),
        GIFT(20, '🎊', '還暦のお祝い！ みんなから20万ずつ'),
        P(),
        M(-30, '🎮', '孫にゲーム機を買ってあげた'),
        M(50, '💰', 'タンス貯金が見つかった！'),
        M(-30, '♨️', '夫婦で温泉旅行'),
        GAMB('💹', '老後の資金で、ちょっと投資', [-100, -80, -50, -20, 0, 20, 50, 80, 120, 200]),
        M(-40, '🏥', '人間ドックで再検査…'),
        P(),
        PET('🐢', '長生きのカメを飼い始めた'),
        GAMB('🎫', '年末ジャンボ宝くじを買った！', [-10, -10, -10, -10, -10, 0, 10, 50, 300, 1000]),
        M(-50, '🌍', '夫婦で世界一周旅行'),
        KIDC(10, '🧧', '孫たちにお小遣い。子ども1人につき10万'),
        STK(),
        P(),
        M(30, '🌸', '町内のお花見で幹事。お礼をもらった'),
        DIS('fire', 100, '🔥', '仏壇のろうそくでボヤ！ 100万（火災保険なら0）'),
        SKIP('🛌', 'ぎっくり腰の再発…1回休み'),
        TGT(40, '🎤', 'のど自慢大会で優勝！ ライバルを1人選んで40万もらう'),
        M(-20, '👓', '老眼鏡を新調'),
        M(40, '🎓', '孫が大学に合格！ うれしくてみんなにごちそう…と思ったら逆にお祝い'),
        P(),
        GIFT(10, '💌', 'みんなから感謝の手紙とお小遣い。10万ずつ'),
        AGAIN('🌈', '長生きの秘訣を発見！ もう一回ルーレット'),
        M(80, '🏡', '空き家をリフォームして貸し出した'),
        P(),
      ],
    },
    {
      id: 'final', from: 'SETTLE', to: 'GOAL',
      pts: [[520, 6940], [250, 6990], [130, 7100], [260, 7200], [500, 7250]],
      sq: [
        M(20, '🌇', '夕日がきれい。心が豊かになった'),
        M(-20, '🍣', '家族みんなでお寿司パーティー'),
        M(30, '🖼️', '孫が似顔絵をくれた。ついでにお年玉のお返しも'),
        M(-10, '🎂', 'みんなでお誕生日会'),
        M(40, '📜', '自分史の本を出版した'),
        M(-30, '🎆', '花火大会に家族を招待'),
      ],
    },
  ],
  regions: [
    { name: '🎓 青春タウン', y0: 0, y1: 1100, top: '#bfe9a8', bot: '#a6dd8e', deco: ['🌳', '🌸', '🌳', '🌷', '⚽', '🌲'], sign: [190, 62] },
    { name: '🏙️ ビジネス街', y0: 1100, y1: 1960, top: '#b8d3ea', bot: '#a9c6e0', deco: ['🏢', '🏬', '🌳', '🏦', '🚕', '🏢'], sign: [470, 1195] },
    { name: '🌆 とかい と いなか 🌾', y0: 1960, y1: 2960, top: '#c4e6c8', bot: '#b2dcb0', deco: ['🌾', '🌳', '🏢', '🐄', '🌻', '🚃'], sign: [500, 2440] },
    { name: '🏡 ファミリー通り', y0: 2960, y1: 3850, top: '#c9ecb4', bot: '#b6e19a', deco: ['🏠', '🌳', '🏡', '🌼', '🛝', '🌳'], sign: [470, 3095] },
    { name: '🪧 分かれ道の森', y0: 3850, y1: 4760, top: '#a8d8a0', bot: '#9bcf93', deco: ['🌲', '🌲', '🍄', '🌳', '🦌', '⛰️'], sign: [500, 4300] },
    { name: '🍁 円熟の丘', y0: 4760, y1: 5450, top: '#f6dca0', bot: '#f2c98a', deco: ['🍁', '🌳', '🍂', '⛩️', '🌾', '🍁'], sign: [470, 4885] },
    { name: '🌟 第二の人生通り', y0: 5450, y1: 6250, top: '#e3d3f4', bot: '#d6c0ef', deco: ['🎨', '🌷', '🏪', '🌳', '🎈', '🪴'], sign: [500, 5860] },
    { name: '🌄 夕焼けの丘', y0: 6250, y1: 6960, top: '#ffd9b0', bot: '#ffc79e', deco: ['🍂', '🌳', '🌾', '🏮', '🍁', '🌲'], sign: [470, 6385] },
    { name: '🌅 ゴールの海辺', y0: 6960, y1: 7380, top: '#ffc9a8', bot: '#9fd8f0', deco: ['🌴', '🐚', '⛵', '🌴', '🦀', '🌊'], sign: [800, 7140] },
  ],
  landmarks: [
    { icon: '🏫', x: 60, y: 230, s: 62 }, { icon: '🏛️', x: 480, y: 560, s: 60 }, { icon: '📚', x: 440, y: 870, s: 50 },
    { icon: '🏙️', x: 540, y: 1405, s: 70 }, { icon: '⛪', x: 520, y: 1805, s: 58 },
    { icon: '🗼', x: 560, y: 2170, s: 66 }, { icon: '🏞️', x: 420, y: 2700, s: 60 },
    { icon: '🏘️', x: 520, y: 3295, s: 64 }, { icon: '🎡', x: 520, y: 3695, s: 60 },
    { icon: '🌋', x: 600, y: 4150, s: 58 }, { icon: '🏞️', x: 400, y: 4520, s: 54 },
    { icon: '🗻', x: 520, y: 5085, s: 66 },
    { icon: '🏪', x: 630, y: 5660, s: 58 }, { icon: '🎨', x: 360, y: 6060, s: 54 },
    { icon: '⛩️', x: 520, y: 6585, s: 62 },
    { icon: '🏰', x: 760, y: 7240, s: 72 }, { icon: '🌅', x: 160, y: 7300, s: 60 },
  ],
};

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

function build({ anchors, segments, regions, landmarks, mapH }) {
  const SQ = [], ANCHOR_ID = {}, ROADS = [];
  for (const [name, a] of Object.entries(anchors)) {
    ANCHOR_ID[name] = SQ.length;
    SQ.push({ id: SQ.length, x: a.x, y: a.y, next: [], anchor: name, ...decorate(a.ev) });
  }
  for (const seg of segments) {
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
  for (const s of SQ) if (s.fork) s.routes = segments.filter((g) => g.from === s.anchor).map((g) => ({ ...g.route, seg: g.id, first: g.first }));
  return { SQ, ROADS, REGIONS: regions, LANDMARKS: landmarks, MAP_H: mapH, START_ID: ANCHOR_ID.START, GOAL_ID: ANCHOR_ID.GOAL, SEA_Y: anchors.GOAL.y };
}

// ---------- マップの切り替え ----------
// life.js は下の SQ などをそのまま使う。useBoard でゲームごとのマップに差しかえる
const N_DEF = { anchors: N_ANCHORS, segments: N_SEGMENTS, regions: N_REGIONS, landmarks: N_LANDMARKS, mapH: 3340 };
const DEFS = { normal: N_DEF, long: LONG_DEF };
export const BOARDS = {
  normal: { name: 'ふつう', icon: '🛣️', desc: '約110マス。3人で15〜20分くらい', ...build(N_DEF) },
  long: { name: 'ロング', icon: '🗺️', desc: '約250マス。分かれ道が4か所、3人で30分くらいのじっくり人生', ...build(LONG_DEF) },
};
export let BOARD_ID = 'normal', WILD = false, SQ, ROADS, REGIONS, LANDMARKS, MAP_H, START_ID, GOAL_ID, SEA_Y;
const CACHE = {};
// id = マップ、wild = はげしいモード、seed = マスの並び（0 = いつも同じ、それ以外 = その番号でランダムに並べる）
// 同じ seed なら全員の画面で同じ並びになる。BOARD_ID は画面のキャッシュ用の名前
export function useBoard(id, wild = false, seed = 0) {
  const key = BOARDS[id] ? id : 'normal';
  const ck = `${key}:${wild ? 'w' : 'n'}:${seed || 0}`;
  if (!CACHE[ck]) {
    const base = seed ? { ...BOARDS[key], ...build(randomizeDef(DEFS[key], seed)) } : BOARDS[key];
    CACHE[ck] = wild ? wildify(base, seed) : base;
  }
  BOARD_ID = ck; WILD = !!wild;
  ({ SQ, ROADS, REGIONS, LANDMARKS, MAP_H, START_ID, GOAL_ID, SEA_Y } = CACHE[ck]);
}

// =============================================================
//  マスの並びを毎回ランダムに（リアルのボードゲームにはできないこと）
//  ・道の形・ストップマス・給料日の位置はそのまま
//  ・ほかのマスは同じ時期の道どうしで中身を入れかえ、一部は別マップの同じ時期のイベントと交換
//  ・赤ちゃん・新婚など家族のイベントは結婚より後、リフォームなど家のイベントはマイホームより後にだけ置く
// =============================================================
function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function shuf(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// 道の「時期」：同じグループの道どうしでイベントを交換する
const GROUP = { univ: 'univ', work: 'work', main: 'adult', main1: 'adult', main2: 'adult', city: 'city', country: 'country', safe: 'safe', risky: 'risky', late: 'late', late1: 'late', late2: 'late', startup: 'startup', hobby: 'hobby', final: 'final' };
const MIX = 0.4; // 別のイベントに入れかわる割合
const FAMILY_RE = /赤ちゃん|ふたご|ベビー|新婚|結婚記念|子ども|家族|孫|夫婦/;
const HOUSE_RE = /リフォーム|家具|屋根|新築|台所|外壁|家が/;
const isFixed = (ev) => ev.stop || ev.t === 'pay';
let BANK = null;
function bank() {
  if (BANK) return BANK;
  BANK = {};
  for (const def of Object.values(DEFS)) for (const seg of def.segments) {
    const g = GROUP[seg.id] || seg.id, list = (BANK[g] ||= []);
    for (const ev of seg.sq) if (!isFixed(ev) && !list.some((e) => e.text === ev.text)) list.push(ev);
  }
  return BANK;
}
function randomizeDef(def, seed) {
  const r = rng(seed), segs = def.segments;
  const segOf = (kind) => segs.findIndex((g) => g.sq.some((e) => e.kind === kind));
  const mS = segOf('marry'), hS = segOf('house');
  return {
    ...def,
    segments: segs.map((seg, si) => {
      const sq = seg.sq.slice();
      const slots = sq.map((_, i) => i).filter((i) => !isFixed(sq[i]));
      const mi = si === mS ? sq.findIndex((e) => e.kind === 'marry') : -1;
      const hi = si === hS ? sq.findIndex((e) => e.kind === 'house') : -1;
      const preM = (i) => si < mS || (si === mS && i < mi);
      const preH = (i) => si < hS || (si === hS && i < hi);
      const ok = (ev, i) => !((preM(i) && (ev.t === 'kid' || ev.t === 'kidcost' || FAMILY_RE.test(ev.text || ''))) || (preH(i) && HOUSE_RE.test(ev.text || '')));
      // 中身を選ぶ：もとのイベントの一部を、同じ時期のほかのイベントと入れかえる
      const own = slots.map((i) => sq[i]);
      const used = new Set(own.map((e) => e.text));
      const cands = shuf((bank()[GROUP[seg.id] || seg.id] || []).filter((e) => !used.has(e.text)), r);
      const pool = shuf(own.map((e) => (r() < MIX && cands.length ? cands.pop() : e)), r);
      // 置く：制約のあるマス（結婚前・マイホーム前）から先に埋める
      const order = shuf(slots.slice(), r).sort((a, b) => (preM(b) || preH(b)) - (preM(a) || preH(a)));
      for (const i of order) {
        let k = pool.findIndex((e) => ok(e, i));
        if (k < 0) { // 置けるイベントがない：置けないものを1つ捨てて、候補から置けるものを持ってくる
          const alt = cands.findIndex((e) => ok(e, i));
          const drop = () => pool.splice(pool.findIndex((e) => !ok(e, i)), 1);
          if (alt >= 0) { drop(); sq[i] = cands.splice(alt, 1)[0]; continue; }
          // 候補も尽きた：同じ時期のイベントから置けるものを選ぶ（同じ道で2回出てもよい）
          const any = (bank()[GROUP[seg.id] || seg.id] || []).filter((e) => ok(e, i));
          if (any.length) { drop(); sq[i] = any[Math.floor(r() * any.length)]; continue; }
          k = 0;
        }
        sq[i] = pool.splice(k, 1)[0];
      }
      return { ...seg, sq };
    }),
  };
}
useBoard('normal');

// 次のマス（分かれ道は選んだ道へ）
export function nextOf(id, forks = {}) {
  const s = SQ[id];
  if (!s.next.length) return id;
  if (s.next.length === 1) return s.next[0];
  return s.next[forks[id] ?? 0] ?? s.next[0];
}
