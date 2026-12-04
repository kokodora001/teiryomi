// =============================================================
//  じんせいロード — ルーレットをまわして人生をすすむボードゲーム
//  ・ルーレット（1〜10）の数だけ車のコマが進む。止まったマスのイベントが起きる
//  ・赤いストップマス（就職・結婚・マイホーム・分かれ道・最後の大勝負）は必ず止まる
//  ・全員ゴールしたら、所持金＋子ども・ペット・株を足した「総資産」で順位を決める
//
//  ゲームの状態を書きかえるのは「手番の人」の画面だけ（切断中・止まっているときはホストが代行）。
//  書きこむとき state/act に「何が起きたか（ルーレットの目・通ったマス・カード）」を入れ、
//  全員の画面がそれを同じように再生する（ルーレット→車の移動→イベントカード）
// =============================================================
import { createStore } from './store.js';
import {
  esc, toast, genCode, getPid, getName, saveName, pageUrl, hubUrl, setUrlRoom,
  localBanner, avatar, shuffle, confetti, gotoRoom,
  ROOM_KEY, joinPlayer, followRoom, switchGame, changeGameBtn,
} from './common.js';
import {
  MAP_W, MAP_H, SQ, ROADS, REGIONS, LANDMARKS, KINDS, START_ID, GOAL_ID, SEA_Y, nextOf, BOARDS, BOARD_ID, useBoard, WILD, SETTLE_TABLE_WILD,
  JOBS_NORMAL, JOBS_COLLEGE, HOUSES, HOUSE_MULT, TUITION, START_MONEY, STOCK_PRICE, STOCK_DIV, STOCK_SELL,
  INS, ARRIVE_BONUS, KID_BONUS, PET_BONUS, MARRY_GIFT, BABY_GIFT, SETTLE_TABLE,
} from './life-board.js';

// ---------- 定数 ----------
const GAME = 'life';
const CAR_COLORS = ['#ff5a6e', '#3b82f6', '#f7b928', '#22c55e', '#a855f7', '#ff8a3d'];
const MAX_PLAYERS = 6;
const WHEEL_COLORS = ['#ef4444', '#f97316', '#f59e0b', '#84cc16', '#22c55e', '#14b8a6', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899'];
const DEFAULTS = { timer: 0, board: 'normal', wild: false, shuffle: true };
// 演出の長さ（ミリ秒）。URL に ?fast をつけると動作確認用に6倍速
const SPEED = new URLSearchParams(location.search).has('fast') ? 6 : 1;
const T_WHEEL = 2900 / SPEED, T_HOP = 300 / SPEED, T_CARD = 2600 / SPEED;

const $app = document.getElementById('app');
const S = {
  store: null, pid: '', name: '', code: null, room: null,
  unsub: null, stopPresence: null, viewKey: '', tick: null,
  acting: false, doneKeys: new Set(),
  seenSeq: -1, queue: [], animating: false, disp: null, dispKey: '',
  zoom: 0, userScrollAt: 0, cardOpen: false, cardResolve: null, notified: '',
  confettiDone: {}, muted: (() => { try { return localStorage.getItem('life.muted') === '1'; } catch { return false; } })(),
};

// =============================================================
//  効果音（WebAudio で合成。ファイル不要）
// =============================================================
const SFX = (() => {
  let ac = null;
  const ctx = () => { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } } if (ac.state === 'suspended') ac.resume(); return ac; };
  function tone(freq, dur, { type = 'sine', vol = 0.12, at = 0, slide = 0 } = {}) {
    if (S.muted) return; const a = ctx(); if (!a) return;
    const t = a.currentTime + at, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  return {
    unlock: () => ctx(),
    tick: () => tone(1500, 0.03, { type: 'square', vol: 0.035 }),
    hop: () => tone(520, 0.07, { type: 'triangle', vol: 0.07, slide: 780 }),
    coin: () => { tone(988, 0.09, { vol: 0.09 }); tone(1319, 0.22, { vol: 0.09, at: 0.08 }); },
    bad: () => { tone(330, 0.3, { type: 'sawtooth', vol: 0.05, slide: 140 }); },
    pop: () => tone(660, 0.12, { type: 'triangle', vol: 0.08, slide: 990 }),
    stop: () => { tone(784, 0.12, { vol: 0.08 }); tone(1046, 0.18, { vol: 0.08, at: 0.1 }); },
    fanfare: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, { type: 'triangle', vol: 0.09, at: i * 0.11 })); tone(1318, 0.5, { type: 'triangle', vol: 0.08, at: 0.46 }); },
  };
})();

// =============================================================
//  小物
// =============================================================
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function fmt(v) {
  const a = Math.abs(Math.round(v)), s = v < 0 ? '-' : '';
  if (a >= 10000) { const o = Math.floor(a / 10000), m = a % 10000; return `${s}${o}億${m ? m.toLocaleString() + '万' : ''}`; }
  return `${s}${a.toLocaleString()}万`;
}
const signed = (v) => (v > 0 ? '+' : v < 0 ? '−' : '±') + fmt(Math.abs(v));
const rand10 = () => 1 + Math.floor(Math.random() * 10);
const pick = (arr, n) => shuffle(arr).slice(0, n);

// ---------- ルーム状態 ----------
const gk = (n) => 'g' + n;
const roomPath = () => `rooms/${S.code}`;
function playerList() {
  return Object.entries(S.room?.players || {})
    .filter(([, p]) => p && p.name).map(([id, p]) => ({ id, ...p }))
    .sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0));
}
const onlinePlayers = () => playerList().filter((p) => p.online);
const hostId = () => (onlinePlayers()[0] || playerList()[0] || {}).id;
const isHost = () => hostId() === S.pid;
function player(id) { const p = S.room?.players?.[id]; return p ? { id, ...p } : { id, name: '???', online: false }; }
const stateOf = () => S.room?.state || { phase: 'lobby', game: 0 };
const curGame = () => S.room?.games?.[gk(stateOf().game)] || null;
const settings = () => { const m = S.room?.meta || {}; const o = {}; for (const k in DEFAULTS) o[k] = m[k] ?? DEFAULTS[k]; return o; };
const carColor = (g, id) => { const i = g?.order?.indexOf(id) ?? -1; return i >= 0 ? CAR_COLORS[i % CAR_COLORS.length] : '#8a87a8'; };
const pname = (id) => player(id).name;
const pstate = (g, id) => normPs(g?.ps?.[id]);
function normPs(p) {
  p = p || {};
  return { pos: START_ID, money: START_MONEY, raise: 0, kids: 0, pets: 0, skip: 0, ...p, ins: p.ins || {}, forks: p.forks || {} };
}
const salaryOf = (p) => (p.job ? Math.max(0, p.job.sal + (p.raise || 0)) : 0);
const needRoute = (p) => SQ[p.pos]?.fork && p.forks?.[p.pos] === undefined && !p.retired;
function winsTotal() {
  const w = {};
  for (const g of Object.values(S.room?.games || {})) { const r = g?.done && g.ranking?.[0]; if (r) w[r] = (w[r] || 0) + 1; }
  return w;
}
// ゴールまでの残りマス（進み具合のバー用）
function remainSteps(p) {
  let id = p.pos, n = 0;
  const f = { ...p.forks };
  while (id !== GOAL_ID && n < 200) { if (SQ[id].fork && f[id] === undefined) f[id] = 0; id = nextOf(id, f); n++; }
  return n;
}
const TOTAL = {};
const totalSteps = () => (TOTAL[BOARD_ID] ??= remainSteps(normPs({})));
// このゲームのマップに切りかえる（ゲームごとに決まる。ロビーではホストの設定）
function syncBoard() {
  const st = stateOf(), g = curGame();
  if (st.phase === 'lobby') useBoard(settings().board, settings().wild);
  else useBoard(g?.board || 'normal', !!g?.wild, g?.seed || 0);
}

// =============================================================
//  ゲームの手（ctx の上で書きかえ、最後にまとめて保存）
// =============================================================
function makeCtx(g, st) {
  const ps = {};
  for (const id of g.order) ps[id] = JSON.parse(JSON.stringify(pstate(g, id)));
  return {
    g, base: `games/${gk(st.game)}`, set: settings(), ps, stocks: { ...(g.stocks || {}) },
    log: [...(g.log || [])], st: { turn: st.turn, seq: st.act?.seq ?? 0 },
    act: null, pending: null, again: false, finished: false, endTurn: false,
  };
}
const me$ = (ctx, id) => ctx.ps[id];
function addLog(ctx, text) { ctx.log.push(text); if (ctx.log.length > 40) ctx.log = ctx.log.slice(-40); }
function money(ctx, id, v) { ctx.ps[id].money = Math.round(ctx.ps[id].money + v); }
const others = (ctx, id) => ctx.g.order.filter((x) => x !== id);
function card(ev, extra = {}) {
  return { icon: ev.icon, title: ev.title, text: ev.generic ? '' : ev.text, c: ev.c || KINDS[ev.k]?.c || '#888', lines: [], ...extra };
}
function newAct(ctx, pid, kind, extra = {}) {
  ctx.act = { seq: ctx.st.seq + 1, pid, kind, at: Date.now(), ...extra };
  return ctx.act;
}

// --- ルーレットをまわして進む ---
function doSpin(ctx, id) {
  const me = me$(ctx, id), n = rand10();
  const act = newAct(ctx, id, 'move', { n, from: me.pos, path: [], pays: [] });
  // 株の配当
  const owner = ctx.stocks[n];
  if (owner && ctx.ps[owner]) { money(ctx, owner, STOCK_DIV); act.div = { pid: owner, v: STOCK_DIV }; }
  // 進む（給料日は通りすぎてももらえる。ストップマスで止まる）
  let pos = me.pos;
  for (let i = 1; i <= n; i++) {
    pos = nextOf(pos, me.forks);
    act.path.push(pos);
    const sq = SQ[pos];
    if (sq.t === 'pay' && i < n) { const v = salaryOf(me); money(ctx, id, v); act.pays.push({ i: i - 1, v }); }
    if (sq.stop || pos === GOAL_ID) break;
  }
  me.pos = pos;
  const t = SQ[pos].title; addLog(ctx, `${pname(id)}：🎡${n} → ${SQ[pos].icon}${t.length > 18 ? t.slice(0, 17) + '…' : t}`);
  land(ctx, id, SQ[pos]);
}
// --- 止まったマスのイベント ---
function land(ctx, id, sq) {
  const me = me$(ctx, id), act = ctx.act;
  let c = card(sq), d = 0;
  const giveAll = (v) => { for (const o of others(ctx, id)) { money(ctx, o, -v); money(ctx, id, v); c.lines.push(`${pname(o)} −${fmt(v)}`); } d += v * others(ctx, id).length; };
  switch (sq.t) {
    case 'pay': { const v = salaryOf(me); money(ctx, id, v); d = v; c.text = me.job ? `${me.job.icon}${me.job.name}の給料 ${fmt(v)}！` : 'まだ仕事がないので給料はなし…'; break; }
    case 'money': money(ctx, id, sq.v); d = sq.v; break;
    case 'salary': me.raise = (me.raise || 0) + sq.v; c.text += `（いまの給料 ${fmt(salaryOf(me))}）`; c.big = `給料 ${sq.v > 0 ? '+' : '−'}${fmt(Math.abs(sq.v))}`; break;
    case 'kid': me.kids = Math.min(8, me.kids + sq.n); c.big = `${'👶'.repeat(sq.n)} 子ども+${sq.n}`; giveAll(BABY_GIFT * sq.n); if (c.lines.length) c.lines.unshift(`みんなから出産祝い ${fmt(BABY_GIFT * sq.n)}ずつ`); break;
    case 'pet': me.pets += 1; c.big = `${sq.icon} ペット+1`; break;
    case 'gift': giveAll(sq.v); break;
    case 'mult': { // 所持金が○倍
      const v = sq.f > 1 ? (me.money > 0 ? Math.round(me.money * (sq.f - 1)) : 300) : (me.money > 0 ? -Math.round(me.money * (1 - sq.f)) : -300);
      money(ctx, id, v); d = v; c.big = sq.f > 1 ? '💰×2' : '💸÷2'; break;
    }
    case 'robtop': { // いちばんお金持ちのライバルから30%
      const rich = others(ctx, id).sort((a, b) => ctx.ps[b].money - ctx.ps[a].money)[0];
      const v = rich && ctx.ps[rich].money > 0 ? Math.round(ctx.ps[rich].money * 0.3) : 0;
      if (v) { money(ctx, rich, -v); money(ctx, id, v); d = v; c.lines.push(`${pname(rich)} −${fmt(v)}`); } else c.text = '…でも、ライバルはみんなお金を持っていなかった';
      break;
    }
    case 'payall': { const os = others(ctx, id); for (const o of os) { money(ctx, o, sq.v); money(ctx, id, -sq.v); c.lines.push(`${pname(o)} +${fmt(sq.v)}`); } d = -sq.v * os.length; break; }
    case 'swapmoney': if (others(ctx, id).length) ctx.pending = { pid: id, type: 'swapmoney', sq: sq.id }; else c.text = 'ライバルがいない…'; break;
    case 'bet': ctx.pending = { pid: id, type: 'gamble', sq: sq.id, bet: true }; break;
    case 'kidcost': { const v = sq.per * me.kids; money(ctx, id, -v); d = -v; if (!me.kids) c.text += '（子どもがいないので0）'; else c.text += `（${me.kids}人ぶん）`; break; }
    case 'disaster':
      if (me.ins[sq.kind]) { c.text = `${c.text ? c.text + '\n' : ''}🛡️ ${INS[sq.kind].name}で助かった！`; c.good = true; }
      else { money(ctx, id, -sq.v); d = -sq.v; }
      break;
    case 'skip': me.skip = (me.skip || 0) + 1; c.big = '😪 1回休み'; break;
    case 'again': ctx.again = true; c.big = '🎡 もう一回！'; break;
    case 'gamble': ctx.pending = { pid: id, type: 'gamble', sq: sq.id }; break;
    case 'stock': if (Object.keys(ctx.stocks).length < 10) ctx.pending = { pid: id, type: 'stock', sq: sq.id }; else c.text = '株はもう売り切れ…'; break;
    case 'ins': if (!me.ins.car || !me.ins.fire) ctx.pending = { pid: id, type: 'ins', sq: sq.id }; else c.text = 'もう全部の保険に入っている'; break;
    case 'jobchange': ctx.pending = { pid: id, type: 'job', sq: sq.id, keep: true, options: jobOptions(me) }; break;
    case 'target': if (others(ctx, id).length) ctx.pending = { pid: id, type: 'target', sq: sq.id, v: sq.v }; else c.text = 'ライバルがいない…'; break;
    case 'swap': if (others(ctx, id).some((o) => ctx.ps[o].job) && me.job) ctx.pending = { pid: id, type: 'swap', sq: sq.id }; else c.text = '交換できる相手がいない…'; break;
    case 'stop': {
      if (sq.kind === 'job') ctx.pending = { pid: id, type: 'job', sq: sq.id, options: jobOptions(me) };
      else if (sq.kind === 'house') ctx.pending = { pid: id, type: 'house', sq: sq.id, options: pick(HOUSES, 3).sort((a, b) => a.price - b.price).map((h) => h.id) };
      else if (sq.kind === 'settle') ctx.pending = { pid: id, type: 'settle', sq: sq.id };
      else if (sq.kind === 'marry') { me.married = true; c.big = '💍 結婚！'; giveAll(MARRY_GIFT); if (c.lines.length) c.lines.unshift(`みんなからご祝儀 ${fmt(MARRY_GIFT)}ずつ`); }
      else if (sq.kind === 'fork') c.text = '次の番で、どちらの道へ進むか選ぼう';
      break;
    }
    case 'goal': {
      me.retired = true;
      const rank = Object.values(ctx.ps).filter((p) => p.retired).length;
      me.rank = rank;
      const bonus = ARRIVE_BONUS[rank - 1] ?? 30; money(ctx, id, bonus); d = bonus;
      c.title = `${rank}着でゴール！`; c.text = `到着ボーナス ${fmt(bonus)}`;
      if (me.house) {
        const h = HOUSES.find((x) => x.id === me.house) || {}, mul = HOUSE_MULT[Math.floor(Math.random() * 10)];
        const sale = Math.round(h.price * mul); money(ctx, id, sale); me.sold = sale; d += sale;
        c.lines.push(`${h.icon}${h.name}が ×${mul} の ${fmt(sale)} で売れた！`);
      }
      addLog(ctx, `🏁 ${pname(id)}が${rank}着でゴール！`);
      break;
    }
    default: break;
  }
  if (d) c.delta = d;
  act.card = c;
  if (ctx.pending) act.card.waiting = true;
}
function jobOptions(me) {
  const pool = me.college ? JOBS_COLLEGE : JOBS_NORMAL;
  return pick(pool.filter((j) => j.id !== me.job?.id), 3).map((j) => j.id);
}
const jobById = (jid) => [...JOBS_NORMAL, ...JOBS_COLLEGE].find((j) => j.id === jid);

// --- 選択の決定 ---
function resolve(ctx, id, val) {
  const me = me$(ctx, id), pd = ctx.pending0, sq = SQ[pd.sq] || {};
  const act = newAct(ctx, id, 'choice'), c = card(sq, { lines: [] });
  ctx.pending = null;
  switch (pd.type) {
    case 'job': {
      if (val === 'keep' || !pd.options.includes(val)) { c.title = 'いまの仕事を続ける'; c.text = `${me.job ? me.job.icon + me.job.name : '無職'}のまま`; break; }
      const j = jobById(val); me.job = { id: j.id, name: j.name, icon: j.icon, sal: j.sal };
      c.icon = j.icon; c.title = `${j.name}になった！`; c.text = `給料日にもらえるのは ${fmt(salaryOf(me))}`; c.c = KINDS.career.c;
      addLog(ctx, `${pname(id)}は${j.icon}${j.name}に`);
      break;
    }
    case 'house': {
      if (!pd.options.includes(val)) { c.title = '家は買わない'; c.text = 'しばらく賃貸ぐらし'; break; }
      const h = HOUSES.find((x) => x.id === val); me.house = h.id; money(ctx, id, -h.price);
      c.icon = h.icon; c.title = `${h.name}を買った！`; c.text = 'ゴールで売ると、値段が上がるかも'; c.delta = -h.price;
      addLog(ctx, `${pname(id)}は${h.icon}${h.name}を購入`);
      break;
    }
    case 'ins': {
      const want = val === 'both' ? ['car', 'fire'] : val === 'car' || val === 'fire' ? [val] : [];
      let cost = 0;
      for (const k of want) if (!me.ins[k]) { me.ins[k] = true; cost += INS[k].price; }
      money(ctx, id, -cost);
      c.icon = '🛡️'; c.title = want.length ? `${want.map((k) => INS[k].name).join('と')}に入った` : '保険には入らない'; if (cost) c.delta = -cost;
      break;
    }
    case 'stock': {
      const n = +val;
      if (!(n >= 1 && n <= 10) || ctx.stocks[n]) { c.title = '株は買わない'; break; }
      ctx.stocks[n] = id; money(ctx, id, -STOCK_PRICE);
      c.icon = '📈'; c.title = `「${n}」の株を買った！`; c.text = `誰かがルーレットで ${n} を出すたびに ${fmt(STOCK_DIV)} の配当`; c.delta = -STOCK_PRICE;
      addLog(ctx, `${pname(id)}が株「${n}」を購入`);
      break;
    }
    case 'target': {
      const t = ctx.ps[val] ? val : others(ctx, id)[0];
      money(ctx, t, -pd.v); money(ctx, id, pd.v);
      c.title = `${pname(t)}さんから ${fmt(pd.v)}！`; c.delta = pd.v; c.lines.push(`${pname(t)} −${fmt(pd.v)}`);
      addLog(ctx, `${pname(id)}が${pname(t)}から${fmt(pd.v)}`);
      break;
    }
    case 'swap': {
      if (!ctx.ps[val] || !ctx.ps[val].job) { c.title = '交換しない'; break; }
      const o = ctx.ps[val];
      [me.job, o.job] = [o.job, me.job]; [me.raise, o.raise] = [o.raise || 0, me.raise || 0];
      c.title = `${pname(val)}さんと給料を交換！`; c.text = `あなた ${fmt(salaryOf(me))}／${pname(val)} ${fmt(salaryOf(o))}`;
      addLog(ctx, `${pname(id)}と${pname(val)}が職業を交換`);
      break;
    }
    case 'swapmoney': {
      if (!ctx.ps[val]) { c.title = '交換しない'; break; }
      const o = ctx.ps[val], a = me.money, b = o.money;
      me.money = b; o.money = a;
      c.icon = '🔀'; c.title = `${pname(val)}さんと所持金を交換！`; c.delta = b - a; c.lines.push(`${pname(val)} ${signed(a - b)}`);
      addLog(ctx, `🔀 ${pname(id)}と${pname(val)}が所持金を交換`);
      break;
    }
    case 'settle': {
      if (val === 'go') { c.icon = '🚗'; c.title = 'このままゴールへ'; c.text = '堅実がいちばん'; break; }
      ctx.pending = { pid: id, type: 'gamble', sq: pd.sq, settle: true };
      c.icon = '🎲'; c.title = '一発逆転に挑戦！'; c.text = settleText(); c.waiting = true;
      break;
    }
    case 'route': {
      const s = SQ[pd.sq], r = s.routes[val] ? val : 0, route = s.routes[r];
      me.forks = { ...me.forks, [s.id]: r };
      c.icon = route.icon; c.title = `${route.name}へ！`; c.text = route.desc; c.c = route.color;
      if (s.id === START_ID && route.seg === 'univ') { me.college = true; money(ctx, id, -TUITION); c.delta = -TUITION; }
      addLog(ctx, `${pname(id)}は${route.icon}${route.name}へ`);
      ctx.keepTurn = true; // 道を選んだあとはそのままルーレット
      break;
    }
    default: break;
  }
  act.card = c;
}
// --- ギャンブル（もう一度ルーレット） ---
function doGamble(ctx, id) {
  const me = me$(ctx, id), pd = ctx.pending0, sq = SQ[pd.sq], n = rand10();
  const act = newAct(ctx, id, 'gamble', { n });
  ctx.pending = null;
  const c = card(sq, { lines: [] });
  const owner = ctx.stocks[n];
  if (owner) { money(ctx, owner, STOCK_DIV); act.div = { pid: owner, v: STOCK_DIV }; }
  let v;
  if (pd.bet) {
    const stake = betStake(me);
    v = n % 2 === 0 ? stake : -stake;
    c.title = n % 2 === 0 ? '勝負に勝った！' : '没収…'; c.icon = n % 2 === 0 ? '🤑' : '😱';
  } else if (pd.settle) {
    const e = (WILD ? SETTLE_TABLE_WILD : SETTLE_TABLE)[n - 1];
    v = e === 'half' ? (me.money > 0 ? -Math.round(me.money / 2) : -100) : e === 'zero' ? (me.money > 0 ? -me.money : -200) : e;
    c.title = v > 0 ? '一発逆転、成功！' : '一発逆転、失敗…'; c.icon = v > 0 ? '🤑' : '😱';
  } else v = sq.table[n - 1];
  money(ctx, id, v); c.delta = v; c.text = `ルーレット ${n} → ${signed(v)}`;
  addLog(ctx, `${pname(id)}：${sq.icon}${signed(v)}`);
  act.card = c;
}
const betStake = (p) => Math.max(100, Math.round(Math.max(0, p.money) / 2));
function settleText() {
  return WILD ? '1：所持金が0　2〜4：所持金が半分　5：+500万　6：+800万　7：+1000万　8：+1500万　9：+3000万　10：+5000万'
    : '1〜3：所持金が半分　4〜5：+200万　6〜7：+300万　8：+500万　9：+800万　10：+1500万';
}
function doSkip(ctx, id) {
  const me = me$(ctx, id); me.skip = Math.max(0, (me.skip || 0) - 1);
  newAct(ctx, id, 'skip', { card: { icon: '😪', title: '1回休み', text: `${pname(id)}さんはお休み`, c: KINDS.risk.c, lines: [] } });
}
// --- 手番を進める ---
function finishTurn(ctx) {
  if (ctx.pending || ctx.keepTurn) return;
  const cur = ctx.g.order[ctx.st.turn];
  if (ctx.again && !ctx.ps[cur].retired) return;
  const active = ctx.g.order.filter((id) => !ctx.ps[id].retired);
  if (!active.length) { ctx.finished = true; return; }
  const n = ctx.g.order.length;
  let t = ctx.st.turn;
  for (let k = 0; k < n; k++) { t = (t + 1) % n; if (!ctx.ps[ctx.g.order[t]].retired) break; }
  ctx.st.turn = t; ctx.endTurn = true;
}
function finalScores(ctx) {
  const res = {};
  for (const id of ctx.g.order) {
    const p = ctx.ps[id], stocks = Object.values(ctx.stocks).filter((x) => x === id).length;
    const r = { cash: p.money, kids: p.kids * KID_BONUS, pets: p.pets * PET_BONUS, stocks: stocks * STOCK_SELL, interest: p.money < 0 ? Math.round(p.money * 0.25) : 0 };
    r.total = r.cash + r.kids + r.pets + r.stocks + r.interest;
    res[id] = r;
  }
  return res;
}
function finalize(ctx) {
  const u = {}, b = ctx.base, now = S.store.now();
  const clean = (o) => JSON.parse(JSON.stringify(o)); // undefined を取り除く（Firebase は undefined を保存できない）
  u[`${b}/ps`] = clean(ctx.ps); u[`${b}/stocks`] = ctx.stocks; u[`${b}/log`] = ctx.log;
  u['state/turn'] = ctx.st.turn;
  u['state/pending'] = ctx.pending ? clean(ctx.pending) : null;
  if (ctx.act) u['state/act'] = clean(ctx.act);
  // 次の操作の締め切り（演出の時間ぶん余裕をもたせる）
  const animMs = ctx.act ? estimateAnim(ctx.act) : 0;
  u['state/turnAt'] = now;
  u['state/deadline'] = ctx.set.timer ? now + animMs + ctx.set.timer * 1000 : 0;
  if (ctx.finished) {
    const fin = finalScores(ctx);
    u[`${b}/final`] = fin; u[`${b}/ranking`] = ctx.g.order.slice().sort((a, b2) => fin[b2].total - fin[a].total);
    u[`${b}/done`] = true; u['state/phase'] = 'result'; u['state/deadline'] = 0;
  }
  return u;
}
function estimateAnim(a) {
  return (a.n ? T_WHEEL + 400 : 0) + (a.path?.length || 0) * T_HOP + (a.card ? T_CARD : 0) + 600;
}
// 手を1つ実行して保存
async function act(fn, key) {
  if (S.acting) return false;
  if (key) { if (S.doneKeys.has(key)) return false; S.doneKeys.add(key); }
  const st = stateOf(), g = curGame();
  if (st.phase !== 'play' || !g) return false;
  S.acting = true;
  try {
    const ctx = makeCtx(g, st);
    ctx.pending0 = st.pending || null;
    if (fn(ctx) === false) return false;
    finishTurn(ctx);
    await S.store.update(roomPath(), finalize(ctx));
    return true;
  } finally { S.acting = false; }
}
// 自動で1手（時間切れ・代行）：選択はいちばん無難なもの
function autoMove(ctx, id) {
  const p = ctx.ps[id], pd = ctx.pending0;
  if (pd && pd.pid === id) {
    const def = { job: pd.options?.[0], house: 'none', ins: 'none', stock: 'none', target: others(ctx, id)[0], swap: 'none', swapmoney: 'none', settle: 'go' }[pd.type];
    if (pd.type === 'gamble') return doGamble(ctx, id);
    return resolve(ctx, id, def);
  }
  if (p.skip > 0) return doSkip(ctx, id);
  if (needRoute(p)) { ctx.pending0 = { pid: id, type: 'route', sq: p.pos }; return resolve(ctx, id, 0); }
  return doSpin(ctx, id);
}

// =============================================================
//  起動・ホーム
// =============================================================
async function boot() {
  S.pid = getPid(); S.name = getName();
  try { S.store = await createStore(); } catch (e) {
    $app.innerHTML = `<div class="card center"><h2>接続できませんでした</h2><p class="muted">firebase-config.js の設定を確認してください。</p><pre class="err">${esc(e.message)}</pre></div>`;
    return;
  }
  let shown = null;
  S.store.onConnection((ok) => {
    clearTimeout(shown);
    const el = document.getElementById('conn');
    if (ok) el.classList.remove('show'); else shown = setTimeout(() => el.classList.add('show'), 1500);
  });
  const code = (new URLSearchParams(location.search).get('room') || '').toUpperCase();
  if (code && sessionStorage.getItem(ROOM_KEY) === code && S.name) {
    const meta = await S.store.get(`rooms/${code}/meta`);
    if (meta?.game === GAME) return enterRoom(code);
    if (meta) { await gotoRoom(S.store, code); return; }
  }
  renderHome(code);
}
function legendHTML() {
  const ks = ['pay', 'plus', 'minus', 'family', 'career', 'chance', 'risk', 'shop', 'stop', 'wild'];
  const desc = { pay: '給料日（通りすぎてももらえる）', plus: 'お金がもらえる', minus: 'お金をはらう', family: '結婚・子ども・ペット', career: '昇給・転職', chance: 'ギャンブル・株・もう一回', risk: 'ピンチ・1回休み', shop: '保険の窓口', stop: 'ストップ（必ず止まる）', wild: '激アツ（はげしいモードだけ）' };
  return `<div class="lf-legend">${ks.map((k) => `<div><i style="--c:${KINDS[k].c}">${KINDS[k].icon || ''}</i><span>${desc[k]}</span></div>`).join('')}</div>`;
}
function rulesHTML(open = false) {
  return `<details class="card rules" ${open ? 'open' : ''}>
    <summary>あそびかた</summary>
    <ol>
      <li>自分の番に<b>ルーレット</b>（1〜10）をまわして、その数だけ車が進む</li>
      <li>止まったマスのイベントが起きる。<b>赤いストップマス</b>（就職・結婚・マイホーム・分かれ道・最後の大勝負）は通りすぎずに必ず止まる</li>
      <li>最初に<b>🎓大学ルート</b>（学費${TUITION}万の借金。でも高給の職業につける）か<b>💼就職ルート</b>（すぐ働ける）を選ぶ</li>
      <li><b>💰給料日</b>は通りすぎても給料がもらえる。お金が足りないときは借金（マイナス）になる</li>
      <li><b>📈株</b>を買うと、誰かがルーレットでその数字を出すたびに配当${STOCK_DIV}万！</li>
      <li>全員がゴールしたら決算。<b>所持金＋子ども1人${KID_BONUS}万＋ペット${PET_BONUS}万＋株1枚${STOCK_SELL}万</b>の総資産がいちばん多い人の勝ち（借金には25%の利息）</li>
    </ol>
    ${legendHTML()}
  </details>`;
}
function logoArt() {
  return `<div class="lf-logo-art">${wheelSVG(0, 'lf-logo-wheel')}<div class="lf-logo-car">${carSVGStandalone('#ff5a6e', 3)}</div></div>`;
}
function renderHome(prefill = '') {
  S.viewKey = 'home';
  document.body.classList.remove('lf-wide');
  $app.innerHTML = `${localBanner()}
  <a class="back-link" href="${esc(hubUrl())}">‹ ゲーム選択</a>
  <div class="home">
    <div class="logo lf-logo">
      ${logoArt()}
      <h1>じんせいロード</h1>
      <p>ルーレットをまわして、波乱万丈の人生をすすめ！</p>
    </div>
    <section class="card">
      <label class="field"><span>ニックネーム</span>
        <input id="name" maxlength="10" placeholder="例：たろう" value="${esc(S.name)}" autocomplete="nickname" enterkeyhint="go"></label>
      ${prefill ? `
        <button class="btn primary big" data-action="join" data-code="${esc(prefill)}">部屋 <b class="mono">${esc(prefill)}</b> に参加する</button>
        <div class="or"><span>または</span></div>
        <button class="btn wide" data-action="create">新しい部屋を作る</button>` : `
        <button class="btn primary big" data-action="create">部屋を作る</button>
        <div class="or"><span>または</span></div>
        <div class="join-row">
          <input id="code" maxlength="4" placeholder="部屋コード" autocapitalize="characters" autocomplete="off" enterkeyhint="go" class="mono">
          <button class="btn" data-action="join">参加</button>
        </div>`}
    </section>
    ${rulesHTML(false)}
  </div>`;
}
function readName() {
  const el = document.getElementById('name');
  const v = (el?.value || '').trim();
  if (!v) { toast('ニックネームを入力してね'); el?.focus(); return null; }
  S.name = v.slice(0, 10); saveName(S.name);
  return S.name;
}
async function createRoom() {
  if (!readName()) return;
  let code = genCode();
  for (let i = 0; i < 8; i++) { if (!(await S.store.get(`rooms/${code}/meta`))) break; code = genCode(); }
  await S.store.set(`rooms/${code}`, { meta: { game: GAME, createdAt: Date.now(), ...DEFAULTS }, state: { phase: 'lobby', game: 0 } });
  await enterRoom(code);
}
async function joinRoom(raw) {
  if (!readName()) return;
  const code = (raw || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{4}$/.test(code)) { toast('4文字の部屋コードを入力してね'); document.getElementById('code')?.focus(); return; }
  const meta = await S.store.get(`rooms/${code}/meta`);
  if (!meta) { toast('部屋が見つかりません'); return; }
  if (meta.game !== GAME) { await gotoRoom(S.store, code); return; }
  await enterRoom(code);
}
async function enterRoom(code) {
  S.code = code; S.viewKey = '';
  sessionStorage.setItem(ROOM_KEY, code);
  setUrlRoom(code);
  await joinPlayer(S.store, code, S.pid, S.name, null);
  S.stopPresence = S.store.presence(`rooms/${code}/players/${S.pid}/online`);
  S.unsub = S.store.on(`rooms/${code}`, onRoom);
  clearInterval(S.tick); S.tick = setInterval(onTick, 300);
}
async function leaveRoom() {
  if (!confirm('部屋から退出しますか？')) return;
  const phase = stateOf().phase, code = S.code;
  S.unsub?.(); S.unsub = null; S.stopPresence?.(); S.stopPresence = null; clearInterval(S.tick);
  if (phase === 'lobby') await S.store.remove(`rooms/${code}/players/${S.pid}`);
  else await S.store.set(`rooms/${code}/players/${S.pid}/online`, false);
  sessionStorage.removeItem(ROOM_KEY);
  S.code = null; S.room = null; setUrlRoom(null); document.title = 'じんせいロード — あそびば';
  renderHome();
}

// =============================================================
//  進行
// =============================================================
function onRoom(room) {
  if (!room || !room.meta) {
    S.unsub?.(); S.stopPresence?.(); clearInterval(S.tick);
    sessionStorage.removeItem(ROOM_KEY); setUrlRoom(null);
    S.code = null; S.room = null; toast('部屋が見つかりません'); renderHome(); return;
  }
  if (followRoom(room, GAME, S.code)) { S.unsub?.(); return; }
  S.room = room;
  const st = stateOf();
  syncBoard();
  render();
  if (st.phase === 'play') receiveAct();
  onTick();
}
const idle = () => !S.animating && !S.queue.length;
function onTick() {
  if (!S.room) return;
  updateTimer();
  const st = stateOf(), g = curGame();
  if (st.phase !== 'play' || !g || !idle()) return;
  const cur = g.order[st.turn], now = S.store.now(), mine = cur === S.pid, p = pstate(g, cur);
  const seq = st.act?.seq ?? 0;
  // 1回休みは自動で
  if (mine && p.skip > 0 && !st.pending && !p.retired) { act((ctx) => doSkip(ctx, cur), `sk:${st.game}:${seq}`); return; }
  // 時間切れ
  if (mine && st.deadline && now > st.deadline) { act((ctx) => autoMove(ctx, cur), `t:${st.game}:${seq}`).then((ok) => ok && toast('時間切れ！ 自動で進めました')); return; }
  // 切断中・止まっている人の代わりにホストが進める
  if (isHost() && !mine) {
    const off = !player(cur).online;
    const stalled = off ? now > (st.turnAt || 0) + estimateAnim(st.act || {}) + 4000 : st.deadline && now > st.deadline + 6000;
    if (stalled) act((ctx) => autoMove(ctx, cur), `h:${st.game}:${seq}`);
  }
}

async function startGame() {
  const ids = shuffle(onlinePlayers().map((p) => p.id)).slice(0, MAX_PLAYERS);
  if (!ids.length) return;
  const n = stateOf().game + 1, now = S.store.now(), board = settings().board, wild = !!settings().wild;
  const seed = settings().shuffle ? 1 + Math.floor(Math.random() * 2 ** 31) : 0; // マスの並び（0 = いつも同じ）
  useBoard(board, wild, seed);
  const ps = Object.fromEntries(ids.map((id) => [id, { pos: START_ID, money: START_MONEY, raise: 0, kids: 0, pets: 0, skip: 0 }]));
  S.seenSeq = 0; S.queue = []; S.disp = null;
  await S.store.update(roomPath(), {
    state: { phase: 'play', game: n, turn: 0, turnAt: now, deadline: settings().timer ? now + settings().timer * 1000 : 0, act: { seq: 0, kind: 'start', at: Date.now() }, pending: null },
    [`games/${gk(n)}`]: { order: ids, ps, stocks: {}, log: [`🚩 人生のスタート！（${BOARDS[board].icon}${BOARDS[board].name}マップ${wild ? '・🔥はげしい' : ''}${seed ? '・🎲マスはランダム' : ''}）`], startedAt: Date.now(), board, wild, seed },
  });
}

// =============================================================
//  演出（全員の画面で act を再生する）
// =============================================================
function actualDisp() {
  const g = curGame(), d = { pos: {}, money: {} };
  for (const id of g?.order || []) { const p = pstate(g, id); d.pos[id] = p.pos; d.money[id] = p.money; }
  return d;
}
function receiveAct() {
  const st = stateOf(), a = st.act, key = `${S.code}:${st.game}`;
  if (S.dispKey !== key || !S.disp) { // ゲームが変わった・入りなおした：今の状態から表示
    S.dispKey = key; S.disp = actualDisp(); S.seenSeq = a?.seq ?? 0; S.queue = [];
    placeCars(true); updateDynamic(); focusCurrent(false);
    return;
  }
  if (!a || a.seq <= S.seenSeq) { if (idle()) { S.disp = actualDisp(); placeCars(); updateDynamic(); } return; }
  S.seenSeq = a.seq;
  // 古い演出（タブを開きなおした等）は飛ばす
  if (Date.now() - (a.at || 0) > 25000) { S.disp = actualDisp(); placeCars(true); updateDynamic(); return; }
  S.queue.push(a);
  if (!S.animating) runQueue();
}
async function runQueue() {
  S.animating = true; updateDynamic();
  try {
    while (S.queue.length) {
      const a = S.queue.shift();
      await playAct(a);
    }
  } catch (e) { console.error(e); }
  S.animating = false;
  S.disp = actualDisp(); placeCars(); updateDynamic();
  focusCurrent(true);
  onTick();
}
async function playAct(a) {
  const g = curGame(); if (!g) return;
  const mine = a.pid === S.pid;
  if (a.n) {
    focusCar(a.pid, true);
    await spinWheel(a.n, a.pid);
    if (a.div) {
      floatOnCar(a.div.pid, `📈+${fmt(a.div.v)}`, '#a855f7');
      toast(`📈 「${a.n}」の株の配当！ ${pname(a.div.pid)}さんに+${fmt(a.div.v)}`);
      bumpMoney(a.div.pid, a.div.v); SFX.coin();
    }
  }
  if (a.path?.length) {
    for (let i = 0; i < a.path.length; i++) {
      await hopCar(a.pid, a.path[i]);
      const pay = a.pays?.find((x) => x.i === i);
      if (pay) { floatOnCar(a.pid, `💰+${fmt(pay.v)}`, '#22c55e'); bumpMoney(a.pid, pay.v); SFX.coin(); }
    }
    await sleep(200 / SPEED);
  }
  if (a.card) {
    if (a.card.delta > 0) SFX.coin(); else if (a.card.delta < 0) SFX.bad(); else if (SQ[a.path?.at(-1)]?.stop) SFX.stop(); else SFX.pop();
    if (a.kind === 'move' && a.path?.at(-1) === GOAL_ID) { SFX.fanfare(); if (mine) confetti(120); }
    S.disp = actualDisp(); placeCars(); updateDynamic();
    await showCard(a, a.card.waiting ? 1400 : T_CARD);
  }
}
function bumpMoney(id, v) { if (S.disp) { S.disp.money[id] = (S.disp.money[id] ?? 0) + v; updatePlayers(); } }

// ---------- ルーレット ----------
let wheelAngle = 0;
function wheelSVG(angle = 0, cls = '') {
  const R = 100, seg = (i) => {
    const a0 = ((i * 36 - 90) * Math.PI) / 180, a1 = (((i + 1) * 36 - 90) * Math.PI) / 180;
    const x0 = R * Math.cos(a0), y0 = R * Math.sin(a0), x1 = R * Math.cos(a1), y1 = R * Math.sin(a1);
    const am = ((i * 36 + 18 - 90) * Math.PI) / 180;
    return `<path d="M0 0 L${x0.toFixed(2)} ${y0.toFixed(2)} A${R} ${R} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z" fill="${WHEEL_COLORS[i]}"/>
      <text x="${(70 * Math.cos(am)).toFixed(2)}" y="${(70 * Math.sin(am)).toFixed(2)}" transform="rotate(${i * 36 + 18} ${(70 * Math.cos(am)).toFixed(2)} ${(70 * Math.sin(am)).toFixed(2)})">${i + 1}</text>`;
  };
  return `<svg class="lf-wheel ${cls}" viewBox="-118 -128 236 246" aria-hidden="true">
    <defs><radialGradient id="whub" cx="40%" cy="35%"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#cfc8e8"/></radialGradient>
      <radialGradient id="wshine" cx="35%" cy="25%" r="80%"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
    <circle r="114" fill="#2a2148"/><circle r="108" fill="#ffd84d"/>
    ${Array.from({ length: 20 }, (_, i) => { const a = (i * 18 * Math.PI) / 180; return `<circle cx="${(111 * Math.cos(a)).toFixed(1)}" cy="${(111 * Math.sin(a)).toFixed(1)}" r="2.6" fill="#fff8e0" class="bulb" style="--i:${i}"/>`; }).join('')}
    <g class="lf-wheel-rot" transform="rotate(${angle})">${Array.from({ length: 10 }, (_, i) => seg(i)).join('')}
      ${Array.from({ length: 10 }, (_, i) => { const a = ((i * 36 - 90) * Math.PI) / 180; return `<line x1="0" y1="0" x2="${(100 * Math.cos(a)).toFixed(1)}" y2="${(100 * Math.sin(a)).toFixed(1)}" stroke="#fff" stroke-width="2.5"/>`; }).join('')}
      <circle r="100" fill="url(#wshine)"/></g>
    <circle r="24" fill="url(#whub)" stroke="#2a2148" stroke-width="4"/>
    <text class="lf-wheel-n" y="1"></text>
    <path class="lf-pointer" d="M-13 -124 L13 -124 L0 -98 Z" fill="#ff3b5c" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>
  </svg>`;
}
function spinWheel(n, pid) {
  return new Promise((resolve) => {
    const ov = document.createElement('div');
    ov.className = 'lf-wheel-ov';
    const g = curGame();
    ov.innerHTML = `<div class="lf-wheel-box" style="--pc:${carColor(g, pid)}">
      <div class="lf-wheel-who">${avatar({ ...player(pid), color: carColor(g, pid) }, 'sm')}<b>${esc(pid === S.pid ? 'あなた' : pname(pid))}</b>のルーレット</div>
      ${wheelSVG(wheelAngle)}</div>`;
    document.body.appendChild(ov);
    const rot = ov.querySelector('.lf-wheel-rot'), num = ov.querySelector('.lf-wheel-n'), ptr = ov.querySelector('.lf-pointer');
    const c = (n - 1) * 36 + 18, jitter = (Math.random() - 0.5) * 22;
    const start = wheelAngle, base = ((-c - start) % 360 + 360) % 360;
    const total = 360 * 5 + base + jitter;
    const t0 = performance.now();
    let lastSeg = Math.floor(start / 36);
    const ease = (t) => 1 - Math.pow(1 - t, 4);
    const frame = (now) => {
      const t = Math.min(1, (now - t0) / T_WHEEL), a = start + total * ease(t);
      rot.setAttribute('transform', `rotate(${a.toFixed(2)})`);
      const sg = Math.floor(a / 36);
      if (sg !== lastSeg) { lastSeg = sg; SFX.tick(); ptr.classList.remove('flick'); void ptr.getBBox(); ptr.classList.add('flick'); }
      if (t < 1) return requestAnimationFrame(frame);
      wheelAngle = a % 360;
      num.textContent = n; ov.classList.add('done'); SFX.stop();
      setTimeout(() => { ov.classList.add('out'); setTimeout(() => { ov.remove(); resolve(); }, 280 / SPEED); }, 650 / SPEED);
    };
    requestAnimationFrame(frame);
  });
}

// ---------- イベントカード ----------
function showCard(a, ms) {
  return new Promise((resolve) => {
    closeCard();
    const ov = document.createElement('div');
    ov.className = 'lf-card-ov'; ov.dataset.close = '1';
    ov.innerHTML = cardHTML(a, ms);
    document.body.appendChild(ov);
    S.cardOpen = ov; S.cardResolve = resolve;
    S.cardTimer = setTimeout(closeCard, ms);
  });
}
function closeCard() {
  clearTimeout(S.cardTimer);
  const ov = S.cardOpen; if (!ov) return;
  S.cardOpen = null; ov.classList.add('out'); setTimeout(() => ov.remove(), 220);
  const r = S.cardResolve; S.cardResolve = null; r?.();
}
function cardHTML(a, ms) {
  const c = a.card, g = curGame(), col = carColor(g, a.pid);
  const delta = c.delta ? `<div class="lf-delta ${c.delta > 0 ? 'up' : 'down'}">${signed(c.delta)}</div>` : '';
  const big = c.big ? `<div class="lf-big">${esc(c.big)}</div>` : '';
  const sqName = a.kind === 'move' && a.path?.length ? SQ[a.path.at(-1)] : null;
  return `<div class="lf-card" style="--c:${c.c};--pc:${col}">
    <div class="lf-card-top">
      ${sqName ? `<span class="lf-card-kind">${esc(KINDS[sqName.k]?.label || '')}</span>` : ''}
      <div class="lf-card-icon">${c.icon || '✨'}</div>
    </div>
    <div class="lf-card-body">
      <div class="lf-card-who">${avatar({ ...player(a.pid), color: col }, 'sm')}${esc(a.pid === S.pid ? 'あなた' : pname(a.pid) + 'さん')}${a.n ? `<span class="lf-card-n">🎡${a.n}</span>` : ''}</div>
      <h3>${esc(c.title || '')}</h3>
      ${c.text ? `<p>${esc(c.text).replace(/\n/g, '<br>')}</p>` : ''}
      ${big}${delta}
      ${c.lines?.length ? `<ul class="lf-lines">${c.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}
    </div>
    <div class="lf-card-bar" style="--ms:${ms}ms"><i></i></div>
  </div>`;
}

// ---------- 選択パネル（手番の人だけ操作できる） ----------
function choiceHTML() {
  const st = stateOf(), g = curGame(); if (!g || st.phase !== 'play' || !idle()) return '';
  const cur = g.order[st.turn], mine = cur === S.pid, p = pstate(g, cur);
  let pd = st.pending;
  if (!pd && needRoute(p)) pd = { pid: cur, type: 'route', sq: p.pos };
  if (!pd) return '';
  const sq = SQ[pd.sq] || {}, dis = mine ? '' : 'disabled';
  const head = (icon, title, sub = '') => `<div class="lf-ch-head"><span>${icon}</span><div><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div></div>`;
  let body = '';
  switch (pd.type) {
    case 'route':
      body = head('🪧', sq.id === START_ID ? 'どっちの道で人生をはじめる？' : '人生の分かれ道！ どっちへ進む？') +
        `<div class="lf-opts two">${sq.routes.map((r, i) => `<button class="lf-opt" style="--c:${r.color}" data-action="choose" data-v="${i}" ${dis}><span class="oi">${r.icon}</span><b>${esc(r.name)}</b><small>${esc(r.desc)}</small></button>`).join('')}</div>`;
      break;
    case 'job':
      body = head('💼', pd.keep ? '転職する？' : '職業をえらぼう', pd.keep ? `いまの仕事：${p.job ? p.job.icon + p.job.name + '（' + fmt(salaryOf(p)) + '）' : 'なし'}` : (p.college ? '🎓 大学卒の職業' : '')) +
        `<div class="lf-opts">${pd.options.map((jid) => { const j = jobById(jid); return `<button class="lf-opt job" style="--c:${KINDS.career.c}" data-action="choose" data-v="${j.id}" ${dis}><span class="oi">${j.icon}</span><b>${esc(j.name)}</b><small>給料 ${fmt(j.sal + (p.raise || 0))}</small></button>`; }).join('')}</div>` +
        (pd.keep ? `<button class="btn ghost wide" data-action="choose" data-v="keep" ${dis}>いまの仕事を続ける</button>` : '');
      break;
    case 'house':
      body = head('🏠', 'マイホームを買う？', `所持金 ${fmt(p.money)}（足りなければ借金）`) +
        `<div class="lf-opts">${pd.options.map((hid) => { const h = HOUSES.find((x) => x.id === hid); return `<button class="lf-opt" style="--c:#ff8a3d" data-action="choose" data-v="${h.id}" ${dis}><span class="oi">${h.icon}</span><b>${esc(h.name)}</b><small>${fmt(h.price)}</small></button>`; }).join('')}</div>
        <button class="btn ghost wide" data-action="choose" data-v="none" ${dis}>買わない（賃貸ぐらし）</button>`;
      break;
    case 'ins': {
      const o = [];
      if (!p.ins.car) o.push(['car', `${INS.car.icon} ${INS.car.name}`, INS.car.price]);
      if (!p.ins.fire) o.push(['fire', `${INS.fire.icon} ${INS.fire.name}`, INS.fire.price]);
      if (o.length === 2) o.push(['both', '🛡️ 両方', INS.car.price + INS.fire.price]);
      body = head('🛡️', '保険に入る？', '入っておくと事故や火事のマスで損しない') +
        `<div class="lf-opts">${o.map(([v, l, pr]) => `<button class="lf-opt" style="--c:${KINDS.shop.c}" data-action="choose" data-v="${v}" ${dis}><b>${l}</b><small>${fmt(pr)}</small></button>`).join('')}</div>
        <button class="btn ghost wide" data-action="choose" data-v="none" ${dis}>入らない</button>`;
      break;
    }
    case 'stock': {
      const stocks = g.stocks || {};
      body = head('📈', `どの数字の株を買う？（${fmt(STOCK_PRICE)}）`, `誰かがルーレットでその数字を出すたびに+${fmt(STOCK_DIV)}。ゴールで${fmt(STOCK_SELL)}で売れる`) +
        `<div class="lf-nums">${Array.from({ length: 10 }, (_, i) => i + 1).map((n) => { const o = stocks[n]; return `<button style="--c:${WHEEL_COLORS[n - 1]}" data-action="choose" data-v="${n}" ${o || !mine ? 'disabled' : ''}>${n}${o ? `<small>${esc(pname(o).slice(0, 3))}</small>` : ''}</button>`; }).join('')}</div>
        <button class="btn ghost wide" data-action="choose" data-v="none" ${dis}>買わない</button>`;
      break;
    }
    case 'target':
    case 'swap': {
      const ids = g.order.filter((id) => id !== cur && (pd.type === 'target' || pstate(g, id).job));
      body = head(sq.icon || '🎯', pd.type === 'target' ? `誰から ${fmt(pd.v)} もらう？` : '誰と給料を交換する？', pd.type === 'swap' ? `あなたの給料 ${fmt(salaryOf(p))}` : '') +
        `<div class="lf-opts">${ids.map((id) => { const q = pstate(g, id); return `<button class="lf-opt who" style="--c:${carColor(g, id)}" data-action="choose" data-v="${id}" ${dis}>${avatar({ ...player(id), color: carColor(g, id) })}<b>${esc(pname(id))}</b><small>${pd.type === 'swap' ? `${q.job.icon}${q.job.name} ${fmt(salaryOf(q))}` : `所持金 ${fmt(q.money)}`}</small></button>`; }).join('')}</div>` +
        (pd.type === 'swap' ? `<button class="btn ghost wide" data-action="choose" data-v="none" ${dis}>交換しない</button>` : '');
      break;
    }
    case 'swapmoney': {
      const ids = g.order.filter((id) => id !== cur);
      body = head('🔀', '誰と所持金を交換する？', `あなたの所持金 ${fmt(p.money)}`) +
        `<div class="lf-opts">${ids.map((id) => { const q = pstate(g, id); return `<button class="lf-opt who" style="--c:${carColor(g, id)}" data-action="choose" data-v="${id}" ${dis}>${avatar({ ...player(id), color: carColor(g, id) })}<b>${esc(pname(id))}</b><small class="${q.money < 0 ? 'neg' : ''}">${q.money < 0 ? '借金 ' + fmt(-q.money) : fmt(q.money)}</small></button>`; }).join('')}</div>
        <button class="btn ghost wide" data-action="choose" data-v="none" ${dis}>交換しない</button>`;
      break;
    }
    case 'settle':
      body = head('🎲', '最後の大勝負！', `所持金 ${fmt(p.money)}`) +
        `<div class="lf-opts two">
          <button class="lf-opt" style="--c:#22c55e" data-action="choose" data-v="go" ${dis}><span class="oi">🚗</span><b>このままゴール</b><small>堅実がいちばん</small></button>
          <button class="lf-opt" style="--c:#ef4444" data-action="choose" data-v="bet" ${dis}><span class="oi">🎲</span><b>一発逆転に挑戦</b><small>${WILD ? '1：所持金0／2〜4：半分／5〜：+500万〜+5000万' : '1〜3：所持金半分／4〜：+200万〜+1500万'}</small></button>
        </div>`;
      break;
    case 'gamble':
      body = head(sq.icon || '🎰', pd.settle ? '一発逆転ルーレット！' : sq.text || 'ルーレットで勝負！', pd.bet ? `賭け金 ${fmt(betStake(p))}：偶数（2・4・6・8・10）なら+${fmt(betStake(p))}、奇数なら−${fmt(betStake(p))}` : pd.settle ? settleText() : '') +
        (pd.settle || pd.bet ? '' : `<div class="lf-table">${sq.table.map((v, i) => `<span class="${v > 0 ? 'up' : v < 0 ? 'down' : ''}"><i style="--c:${WHEEL_COLORS[i]}">${i + 1}</i>${v === 0 ? '±0' : (v > 0 ? '+' : '−') + fmt(Math.abs(v))}</span>`).join('')}</div>`) +
        `<button class="btn primary big lf-spin-btn" data-action="gamble" ${dis}>🎡 ルーレットをまわす</button>`;
      break;
    default: return '';
  }
  return `<div class="lf-choice ${mine ? 'mine' : 'watch'}">${body}${mine ? '' : `<p class="lf-watching">${esc(pname(cur))}さんが選んでいます<span class="dots"></span></p>`}</div>`;
}

// =============================================================
//  ボード（SVG）
// =============================================================
function seeded(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const BOARD_SVG = {};
function boardSVG() {
  if (BOARD_SVG[BOARD_ID]) return BOARD_SVG[BOARD_ID];
  const rnd = seeded(20261204);
  const roadPts = ROADS.flatMap((r) => r.curve);
  const nearRoad = (x, y, d) => roadPts.some(([rx, ry]) => (rx - x) ** 2 + (ry - y) ** 2 < d * d);
  const nearLm = (x, y) => LANDMARKS.some((l) => (l.x - x) ** 2 + (l.y - y) ** 2 < (l.s * 0.8) ** 2) || REGIONS.some((r) => (r.sign[0] - x) ** 2 + (r.sign[1] - y) ** 2 < 120 * 120 && Math.abs(r.sign[1] - y) < 40);
  // 背景（地域ごとのグラデーション）
  const defs = [], bg = [];
  REGIONS.forEach((r, i) => {
    defs.push(`<linearGradient id="rg${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${r.top}"/><stop offset="1" stop-color="${r.bot}"/></linearGradient>`);
    bg.push(`<rect x="0" y="${r.y0}" width="${MAP_W}" height="${r.y1 - r.y0 + 2}" fill="url(#rg${i})"/>`);
  });
  // 地域の境目をぼかす
  REGIONS.slice(1).forEach((r, i) => {
    defs.push(`<linearGradient id="rb${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${REGIONS[i].bot}" stop-opacity="0"/><stop offset=".5" stop-color="${REGIONS[i].bot}" stop-opacity=".9"/><stop offset="1" stop-color="${r.top}" stop-opacity="0"/></linearGradient>`);
    bg.push(`<rect x="0" y="${r.y0 - 40}" width="${MAP_W}" height="80" fill="url(#rb${i})"/>`);
  });
  // 海（ゴールのあたり）
  const sy = SEA_Y;
  bg.push(`<path d="M0 ${sy} Q 120 ${sy - 30} 250 ${sy + 5} T 520 ${sy + 10} T 800 ${sy + 40} T ${MAP_W} ${sy + 20} L ${MAP_W} ${MAP_H} L 0 ${MAP_H} Z" fill="#5ec4ea" opacity=".75"/>
    <path d="M0 ${sy + 40} Q 150 ${sy + 20} 300 ${sy + 50} T 620 ${sy + 60} T ${MAP_W} ${sy + 60}" fill="none" stroke="#fff" stroke-width="4" opacity=".6" stroke-dasharray="20 14"/>`);
  // 草の模様
  defs.push(`<pattern id="grass" width="46" height="46" patternUnits="userSpaceOnUse"><path d="M8 30 l3 -8 l3 8 M30 12 l2 -6 l2 6" stroke="#0000001a" stroke-width="2" fill="none" stroke-linecap="round"/></pattern>`);
  bg.push(`<rect width="${MAP_W}" height="${SEA_Y - 10}" fill="url(#grass)"/>`);
  // 雲
  for (let i = 0; i < Math.round(MAP_H / 370); i++) {
    const x = rnd() * MAP_W, y = 60 + rnd() * (SEA_Y - 230), s = 0.6 + rnd() * 0.7;
    bg.push(`<g class="cloud" style="--d:${(30 + rnd() * 30).toFixed(1)}s" opacity=".55" transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${s.toFixed(2)})"><ellipse rx="46" ry="16" fill="#fff"/><ellipse cx="-18" cy="-10" rx="22" ry="16" fill="#fff"/><ellipse cx="14" cy="-14" rx="26" ry="20" fill="#fff"/></g>`);
  }
  // 飾り
  const deco = [];
  for (let k = 0; k < MAP_H / 6.4 && deco.length < MAP_H / 22; k++) {
    const x = 30 + rnd() * (MAP_W - 60), y = 40 + rnd() * (MAP_H - 140);
    if (nearRoad(x, y, 62) || nearLm(x, y)) continue;
    if (deco.some((d) => (d.x - x) ** 2 + (d.y - y) ** 2 < 55 * 55)) continue;
    const r = REGIONS.find((q) => y >= q.y0 && y < q.y1) || REGIONS[0];
    deco.push({ x, y, e: r.deco[Math.floor(rnd() * r.deco.length)], s: 24 + rnd() * 14 });
  }
  const decoSVG = deco.map((d) => `<text class="deco" x="${d.x.toFixed(0)}" y="${d.y.toFixed(0)}" font-size="${d.s.toFixed(0)}">${d.e}</text>`).join('');
  const lmSVG = LANDMARKS.map((l) => `<ellipse cx="${l.x}" cy="${l.y + l.s * 0.42}" rx="${l.s * 0.45}" ry="${l.s * 0.12}" fill="#0000002a"/><text class="lm" x="${l.x}" y="${l.y}" font-size="${l.s}">${l.icon}</text>`).join('');
  const signSVG = REGIONS.map((r) => { const w = r.name.length * 19 + 34; return `<g class="rsign" transform="translate(${r.sign[0]} ${r.sign[1]})"><rect x="${-w / 2}" y="-20" width="${w}" height="40" rx="12" fill="#8b5a2b" stroke="#5c3a1a" stroke-width="4"/><rect x="${-w / 2 + 6}" y="-14" width="${w - 12}" height="4" rx="2" fill="#ffffff22"/><text y="8">${esc(r.name)}</text></g>`; }).join('');
  // 道
  const roadD = (curve) => 'M' + curve.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L');
  const roads = ROADS.map((r) => `<path d="${roadD(r.curve)}" class="road-edge"/>`).join('') + ROADS.map((r) => `<path d="${roadD(r.curve)}" class="road" ${r.route ? `style="--rc:${r.route.color}"` : ''}/>`).join('') + ROADS.map((r) => `<path d="${roadD(r.curve)}" class="road-line"/>`).join('');
  // 分かれ道の看板
  const forkSigns = SQ.filter((s) => s.fork).flatMap((s) => s.routes.map((r) => {
    const f = SQ[r.first], dx = f.x - s.x, dy = f.y - s.y, L = Math.hypot(dx, dy) || 1;
    const x = f.x + (dx / L) * 6 + (-dy / L) * (dx > 0 ? -1 : 1) * 0, y = f.y - 52;
    const w = r.name.length * 17 + 46;
    return `<g class="fsign" transform="translate(${x.toFixed(0)} ${y.toFixed(0)})"><line y1="0" y2="34" stroke="#5c3a1a" stroke-width="5"/><rect x="${-w / 2}" y="-18" width="${w}" height="32" rx="10" fill="${r.color}" stroke="#fff" stroke-width="3"/><text y="5">${r.icon} ${esc(r.name)}</text></g>`;
  })).join('');
  // マス
  const sqSVG = SQ.map((s) => squareSVG(s)).join('');
  defs.push(`<filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="3" stdDeviation="2.5" flood-color="#000" flood-opacity=".3"/></filter>`);
  for (const [k, v] of Object.entries(KINDS)) defs.push(`<radialGradient id="kg-${k}" cx="38%" cy="30%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".45" stop-color="${v.c}"/><stop offset="1" stop-color="${v.c}"/></radialGradient>`);
  BOARD_SVG[BOARD_ID] = `<svg id="board" class="lf-board" viewBox="0 0 ${MAP_W} ${MAP_H}" xmlns="http://www.w3.org/2000/svg">
    <defs>${defs.join('')}</defs>
    <g class="bg">${bg.join('')}</g>
    <g class="decos">${decoSVG}${lmSVG}</g>
    <g class="roads">${roads}</g>
    ${signSVG}${forkSigns}
    <g class="squares">${sqSVG}</g>
    <g id="cars"></g>
    <g id="floats"></g>
  </svg>`;
  return BOARD_SVG[BOARD_ID];
}
function squareSVG(s) {
  const isStop = s.stop && s.id !== START_ID && s.id !== GOAL_ID;
  if (s.id === START_ID || s.id === GOAL_ID) {
    const goal = s.id === GOAL_ID;
    return `<g class="sq special" data-sq="${s.id}" transform="translate(${s.x} ${s.y})" filter="url(#sh)">
      <circle r="46" fill="${goal ? '#fff' : '#ffd84d'}" stroke="#fff" stroke-width="5"/>
      ${goal ? Array.from({ length: 16 }, (_, i) => `<path d="M0 0 L${(46 * Math.cos((i * Math.PI) / 8)).toFixed(1)} ${(46 * Math.sin((i * Math.PI) / 8)).toFixed(1)} A46 46 0 0 1 ${(46 * Math.cos(((i + 1) * Math.PI) / 8)).toFixed(1)} ${(46 * Math.sin(((i + 1) * Math.PI) / 8)).toFixed(1)} Z" fill="${i % 2 ? '#222' : '#fff'}"/>`).join('') : ''}
      <circle r="34" fill="${goal ? '#ffd84d' : '#ff5a6e'}" stroke="#fff" stroke-width="4"/>
      <text class="sq-ic" y="12" font-size="34">${s.icon}</text>
      <g transform="translate(0 64)"><rect x="-52" y="-17" width="104" height="30" rx="15" fill="${goal ? '#ffd84d' : '#ff5a6e'}" stroke="#fff" stroke-width="3"/><text class="sq-lb big" y="5" fill="${goal ? '#3a2a00' : '#fff'}">${goal ? 'GOAL' : 'START'}</text></g>
    </g>`;
  }
  const r = isStop ? 32 : 26;
  return `<g class="sq ${isStop ? 'stop' : ''} k-${s.k}" data-sq="${s.id}" transform="translate(${s.x.toFixed(1)} ${s.y.toFixed(1)})">
    ${isStop ? `<circle r="${r + 8}" fill="none" stroke="#ffd84d" stroke-width="4" stroke-dasharray="6 5" class="stop-ring"/>` : ''}
    ${s.k === 'wild' ? `<circle r="${r + 7}" class="wild-ring"/>` : ''}
    <circle r="${r}" fill="url(#kg-${s.k})" stroke="#fff" stroke-width="4" filter="url(#sh)"/>
    <text class="sq-ic" y="${isStop ? 10 : 8}" font-size="${isStop ? 28 : 23}">${s.icon}</text>
    ${isStop ? `<g transform="translate(0 ${r + 22})"><rect x="${-(s.title.length * 8 + 14)}" y="-13" width="${s.title.length * 16 + 28}" height="24" rx="12" fill="#e5383b" stroke="#fff" stroke-width="3"/><text class="sq-lb" y="4">${esc(s.title)}</text></g>` : ''}
    ${s.t === 'pay' && !isStop ? `<text class="sq-tag" y="${r + 16}">給料日</text>` : ''}
    ${s.k === 'wild' ? `<text class="sq-tag wild" y="${r + 17}">激アツ</text>` : ''}
  </g>`;
}

// ---------- 車のコマ ----------
function carSVGStandalone(color, pegs = 1) {
  return `<svg viewBox="-34 -40 68 56" class="lf-car-solo">${carBody(color, pegs, false)}</svg>`;
}
function carBody(color, pegs, married, kids = 0) {
  // 横向きの車。屋根の上に「家族のピン」が並ぶ
  const heads = [{ c: '#ffd9b3', r: 4.6 }];
  if (married) heads.push({ c: '#ffd9b3', r: 4.6, ring: '#ff6fae' });
  for (let i = 0; i < Math.min(kids, 6); i++) heads.push({ c: i % 2 ? '#ffb8d1' : '#a9d4ff', r: 3.4 });
  if (pegs > heads.length) for (let i = heads.length; i < pegs; i++) heads.push({ c: '#a9d4ff', r: 3.4 });
  const w = heads.reduce((a, h) => a + h.r * 2 + 1.5, 0);
  let x = -w / 2;
  const pegSVG = heads.map((h) => { const cx = x + h.r; x += h.r * 2 + 1.5; return `<line x1="${cx.toFixed(1)}" y1="-20" x2="${cx.toFixed(1)}" y2="${(-24 - h.r).toFixed(1)}" stroke="#444" stroke-width="1.6"/><circle cx="${cx.toFixed(1)}" cy="${(-25 - h.r).toFixed(1)}" r="${h.r}" fill="${h.c}" stroke="${h.ring || '#5a4636'}" stroke-width="1.4"/>`; }).join('');
  return `<ellipse cy="13" rx="27" ry="4.5" fill="#00000035"/>
    ${pegSVG}
    <path d="M-27 4 Q-28 -8 -18 -9 L-12 -19 Q-10 -21 -6 -21 L10 -21 Q14 -21 16 -18 L21 -9 Q28 -8 28 0 L28 4 Q28 8 24 8 L-23 8 Q-27 8 -27 4 Z" fill="${color}" stroke="#00000055" stroke-width="1.5"/>
    <path d="M-9 -18 L-3 -18 L-3 -10 L-14 -10 Z M0 -18 L9 -18 Q12 -18 13 -16 L17 -10 L0 -10 Z" fill="#cdeeff" stroke="#ffffffaa" stroke-width="1"/>
    <path d="M-24 -2 L25 -2" stroke="#ffffff55" stroke-width="2"/>
    <circle cx="25" cy="-3" r="2.2" fill="#fff6b0"/>
    <g class="wheel"><circle cx="-15" cy="8" r="6.5" fill="#222"/><circle cx="-15" cy="8" r="2.6" fill="#bbb"/></g>
    <g class="wheel"><circle cx="15" cy="8" r="6.5" fill="#222"/><circle cx="15" cy="8" r="2.6" fill="#bbb"/></g>`;
}
function carNodeHTML(g, id) {
  const p = pstate(g, id), col = carColor(g, id), nm = pname(id);
  return `<g class="car-in"><g class="car-flip">${carBody(col, 1, p.married, p.kids)}</g>
    <g class="car-tag" transform="translate(0 ${-48 - (p.kids ? 0 : 0)})"><rect x="${-(Math.min(nm.length, 6) * 7 + 10)}" y="-11" width="${Math.min(nm.length, 6) * 14 + 20}" height="20" rx="10" fill="${col}" stroke="#fff" stroke-width="2.5"/><text y="4">${esc(nm.slice(0, 6))}</text></g></g>`;
}
const CAR_OFF = [[0, -6], [-20, 10], [20, 10], [0, 24], [-22, -20], [22, -20]];
function carXY(id, sqId) {
  const g = curGame(), s = SQ[sqId];
  const here = g.order.filter((x) => (S.disp?.pos[x] ?? pstate(g, x).pos) === sqId);
  const k = here.length > 1 ? here.indexOf(id) : -1;
  const o = k >= 0 ? CAR_OFF[k % CAR_OFF.length] : [0, -6];
  return [s.x + o[0], s.y + o[1] - 8];
}
function placeCars(instant = false) {
  const layer = document.getElementById('cars'), g = curGame(); if (!layer || !g || !S.disp) return;
  const st = stateOf(), cur = g.order[st.turn];
  for (const id of g.order) {
    let el = layer.querySelector(`[data-car="${id}"]`);
    const sig = JSON.stringify([pstate(g, id).married, pstate(g, id).kids, pname(id)]);
    if (!el) { el = document.createElementNS('http://www.w3.org/2000/svg', 'g'); el.dataset.car = id; el.classList.add('car'); layer.appendChild(el); }
    if (el._sig !== sig) { el._sig = sig; el.innerHTML = carNodeHTML(g, id); }
    el.classList.toggle('cur', id === cur && st.phase === 'play');
    if (el._moving) continue;
    const [x, y] = carXY(id, S.disp.pos[id]);
    if (instant || el._x === undefined) { el._x = x; el._y = y; el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`); }
    else if (Math.abs(el._x - x) > 0.5 || Math.abs(el._y - y) > 0.5) slideCar(el, x, y, 220);
  }
  // 手番の車をいちばん手前に
  const c = layer.querySelector(`[data-car="${cur}"]`); if (c && layer.lastChild !== c) layer.appendChild(c);
}
function slideCar(el, x, y, ms) {
  const x0 = el._x, y0 = el._y, t0 = performance.now();
  const f = (now) => {
    const t = Math.min(1, (now - t0) / ms), e = t * (2 - t);
    el._x = x0 + (x - x0) * e; el._y = y0 + (y - y0) * e;
    el.setAttribute('transform', `translate(${el._x.toFixed(1)} ${el._y.toFixed(1)})`);
    if (t < 1) requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
}
function hopCar(id, sqId) {
  return new Promise((resolve) => {
    const el = document.querySelector(`#cars [data-car="${id}"]`);
    S.disp.pos[id] = sqId;
    if (!el) return resolve();
    const s = SQ[sqId], x1 = s.x, y1 = s.y - 14, x0 = el._x, y0 = el._y, t0 = performance.now();
    el._moving = true;
    el.querySelector('.car-flip')?.setAttribute('transform', x1 < x0 - 2 ? 'scale(-1 1)' : 'scale(1 1)');
    const layer = el.parentNode; if (layer.lastChild !== el) layer.appendChild(el);
    SFX.hop();
    const f = (now) => {
      const t = Math.min(1, (now - t0) / (T_HOP - 30)), e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const x = x0 + (x1 - x0) * e, y = y0 + (y1 - y0) * e - Math.sin(t * Math.PI) * 22;
      el._x = x; el._y = y; el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
      follow(x, y);
      if (t < 1) return requestAnimationFrame(f);
      el._x = x1; el._y = y1; el._moving = false;
      document.querySelector(`.sq[data-sq="${sqId}"]`)?.classList.add('ping');
      setTimeout(() => document.querySelector(`.sq[data-sq="${sqId}"]`)?.classList.remove('ping'), 400);
      setTimeout(resolve, 30);
    };
    requestAnimationFrame(f);
  });
}
function floatOnCar(id, text, color) {
  const layer = document.getElementById('floats'), el = document.querySelector(`#cars [data-car="${id}"]`);
  if (!layer || !el) return;
  const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  t.setAttribute('x', el._x); t.setAttribute('y', el._y - 60); t.setAttribute('class', 'float'); t.setAttribute('fill', color);
  t.textContent = text; layer.appendChild(t);
  setTimeout(() => t.remove(), 1400);
}

// ---------- カメラ ----------
function wrapEl() { return document.getElementById('board-wrap'); }
function defaultZoom() { const w = wrapEl()?.clientWidth || 360; return Math.max(0.5, Math.min(0.95, w / 760)); }
function applyZoom(keepCenter = true) {
  const wrap = wrapEl(), svg = document.getElementById('board'); if (!wrap || !svg) return;
  if (!S.zoom) S.zoom = defaultZoom();
  const cx = (wrap.scrollLeft + wrap.clientWidth / 2) / (svg.clientWidth || 1), cy = (wrap.scrollTop + wrap.clientHeight / 2) / (svg.clientHeight || 1);
  svg.style.width = `${MAP_W * S.zoom}px`; svg.style.height = `${MAP_H * S.zoom}px`;
  if (keepCenter) { wrap.scrollLeft = cx * MAP_W * S.zoom - wrap.clientWidth / 2; wrap.scrollTop = cy * MAP_H * S.zoom - wrap.clientHeight / 2; }
}
function scrollToMap(x, y, smooth) {
  const wrap = wrapEl(); if (!wrap) return;
  wrap.scrollTo({ left: x * S.zoom - wrap.clientWidth / 2, top: y * S.zoom - wrap.clientHeight / 2, behavior: smooth ? 'smooth' : 'auto' });
}
function follow(x, y) {
  const wrap = wrapEl(); if (!wrap) return;
  const vx = x * S.zoom - wrap.scrollLeft, vy = y * S.zoom - wrap.scrollTop;
  const mx = wrap.clientWidth * 0.28, my = wrap.clientHeight * 0.3;
  if (vx < mx || vx > wrap.clientWidth - mx || vy < my || vy > wrap.clientHeight - my) {
    wrap.scrollLeft += (vx - wrap.clientWidth / 2) * 0.12; wrap.scrollTop += (vy - wrap.clientHeight / 2) * 0.12;
  }
}
function focusCar(id, smooth = true) {
  const el = document.querySelector(`#cars [data-car="${id}"]`);
  if (el && el._x !== undefined) return scrollToMap(el._x, el._y, smooth);
  const g = curGame(); if (!g) return;
  const s = SQ[S.disp?.pos[id] ?? pstate(g, id).pos]; scrollToMap(s.x, s.y, smooth);
}
function focusCurrent(smooth = true) {
  const st = stateOf(), g = curGame(); if (!g || st.phase !== 'play') return;
  if (Date.now() - S.userScrollAt < 5000) return;
  focusCar(g.order[st.turn], smooth);
}

// =============================================================
//  画面
// =============================================================
function setHTML(el, html) { if (el && el._h !== html) { el._h = html; el.innerHTML = html; } }
function render() {
  if (!S.room) return;
  const st = stateOf();
  const key = `${st.phase}|${st.game}`;
  if (key !== S.viewKey) {
    S.viewKey = key;
    const views = { lobby: lobbyView, play: playView, result: resultView };
    document.body.classList.toggle('lf-wide', st.phase === 'play');
    $app.innerHTML = `${localBanner()}${headerHTML()}<main class="main lf-main phase-${st.phase}">${(views[st.phase] || lobbyView)()}</main>`;
    window.scrollTo({ top: 0 });
    if (st.phase === 'play') {
      S.disp = null; S.dispKey = '';
      const wrap = wrapEl();
      applyZoom(false);
      wrap.addEventListener('pointerdown', () => { S.userScrollAt = Date.now(); }, { passive: true });
      wrap.addEventListener('wheel', () => { S.userScrollAt = Date.now(); }, { passive: true });
      wrap.addEventListener('touchstart', () => { S.userScrollAt = Date.now(); }, { passive: true });
    }
    if (st.phase === 'result' && !S.confettiDone[st.game]) {
      S.confettiDone[st.game] = true;
      setTimeout(() => { SFX.fanfare(); if (curGame()?.ranking?.[0] === S.pid) confetti(160); }, 500);
      setTimeout(countUpResults, 300);
    }
  }
  updateDynamic();
}
function updateDynamic() {
  setHTML(document.getElementById('pbar'), pbarHTML());
  setHTML(document.getElementById('dyn'), dynHTML());
  setHTML(document.getElementById('mute'), S.muted ? '🔇' : '🔊');
  if (stateOf().phase === 'play') {
    updatePlayers();
    setHTML(document.getElementById('turn'), turnHTML());
    setHTML(document.getElementById('choice'), choiceHTML());
    setHTML(document.getElementById('log'), logHTML());
    placeCars();
    notify();
  }
  updateTimer();
}
function dynHTML() {
  const f = { lobby: lobbyDyn, result: resultDyn }[stateOf().phase];
  return f ? f() : '';
}
function headerHTML() {
  return `<header class="topbar">
    <button class="room-chip" data-action="copy-link" title="招待リンクをコピー"><small>ROOM</small><b class="mono">${esc(S.code)}</b><i>🔗</i></button>
    <div class="phase-chip"><span>じんせいロード</span></div>
    <button class="btn small ghost" id="mute" data-action="mute" title="効果音">${S.muted ? '🔇' : '🔊'}</button>
    <button class="btn small ghost" data-action="leave">退出</button>
  </header>
  <div id="pbar" class="pbar"></div>`;
}
function pbarHTML() {
  if (stateOf().phase === 'play') return '';
  const h = hostId(), w = winsTotal(), st = stateOf();
  return playerList().map((p) => `<div class="pchip ${p.online ? '' : 'off'} ${p.id === S.pid ? 'me' : ''}">
      ${avatar({ ...p, color: '#8a87a8' })}
      <div class="pmeta"><div class="pname">${esc(p.name)}</div>
      <div class="ptags">${p.id === h ? '<span class="tag host">ホスト</span>' : ''}${st.phase !== 'lobby' ? `<span class="pscore">🏆${w[p.id] || 0}</span>` : ''}${p.online ? '' : '<span class="muted tiny">切断中</span>'}</div></div>
    </div>`).join('');
}
function notify() {
  const st = stateOf(), g = curGame(); if (!g) return;
  const mine = g.order[st.turn] === S.pid && idle();
  document.title = mine ? '🟢 あなたの番！ — じんせいロード' : 'じんせいロード — あそびば';
  const key = `${st.game}:${st.act?.seq}`;
  if (mine && S.notified !== key) { S.notified = key; if (navigator.vibrate) try { navigator.vibrate(30); } catch {} }
}

// ---------- ロビー ----------
function lobbyView() {
  return `<section class="lf-hero">${logoArt()}<div><h2>じんせいロード</h2><p class="muted small">ルーレットをまわして人生を進めよう。最後に総資産がいちばん多い人の勝ち！</p></div></section>
    <section class="card invite">
      <div class="invite-label">部屋コード</div>
      <div class="invite-code mono">${[...S.code].map((c, i) => `<span style="--i:${i}">${c}</span>`).join('')}</div>
      <p class="muted small">このコードかリンクを友達に送ろう</p>
      <div class="row center">
        <button class="btn" data-action="copy-link">🔗 リンクをコピー</button>
        ${navigator.share ? '<button class="btn" data-action="share">📤 共有</button>' : ''}
      </div>
    </section>
    <div id="dyn"></div>
    ${rulesHTML(true)}`;
}
function lobbyDyn() {
  const ps = playerList(), host = isHost(), s = settings(), n = onlinePlayers().length, h = hostId();
  return `<section class="card">
      <h3>参加メンバー <small>${n}人${n > MAX_PLAYERS ? `（遊べるのは${MAX_PLAYERS}人まで）` : ''}</small></h3>
      <ul class="plist">${ps.map((p, i) => `<li class="${p.online ? '' : 'off'}"><span class="lf-mini-car">${carSVGStandalone(CAR_COLORS[i % CAR_COLORS.length])}</span><span class="nm">${esc(p.name)}${p.id === S.pid ? ' <small class="muted">(あなた)</small>' : ''}</span>${p.id === h ? '<span class="tag host">ホスト</span>' : ''}${p.online ? '' : '<span class="muted tiny">切断中</span>'}</li>`).join('')}</ul>
      <p class="muted tiny">車の色と順番はスタート時にランダムで決まります</p>
    </section>
    <section class="card">
      <h3>マップ${host ? '' : ' <small class="muted">（ホストが設定します）</small>'}</h3>
      <div class="lf-maps">${Object.entries(BOARDS).map(([k, b]) => `<button class="lf-map ${s.board === k ? 'on' : ''}" data-action="set" data-k="board" data-v='"${k}"' ${host ? '' : 'disabled'}><span>${b.icon}</span><b>${b.name}</b><small>${b.desc}</small></button>`).join('')}</div>
    </section>
    <section class="card">
      <h3>マスの並び</h3>
      <div class="lf-maps">${[[true, '🎲', '毎回ランダム', '道とストップマスはそのままで、イベントのマスが毎回入れかわる。何度遊んでも新しい人生！'], [false, '📌', 'いつも同じ', '毎回同じマス。作戦を練りたい人向け']].map(([v, i, n, d]) => `<button class="lf-map ${!!s.shuffle === v ? 'on' : ''}" data-action="set" data-k="shuffle" data-v="${v}" ${host ? '' : 'disabled'}><span>${i}</span><b>${n}</b><small>${d}</small></button>`).join('')}</div>
    </section>
    <section class="card">
      <h3>お金の動き</h3>
      <div class="lf-maps">${[[false, '🙂', 'ふつう', 'コツコツ働いて貯めるのが大事'], [true, '🔥', 'はげしい', 'お金が3倍で動き、激アツマス（所持金2倍・半分・交換・怪盗など）が4マスに1つ。最後まで大逆転あり！']].map(([v, i, n, d]) => `<button class="lf-map ${!!s.wild === v ? 'on' : ''} ${v ? 'wild' : ''}" data-action="set" data-k="wild" data-v="${v}" ${host ? '' : 'disabled'}><span>${i}</span><b>${n}</b><small>${d}</small></button>`).join('')}</div>
    </section>
    <section class="card">
      <h3>1手の制限時間</h3>
      <div class="seg">${[[0, 'なし'], [30, '30秒'], [60, '60秒']].map(([v, l]) => `<button class="seg-btn ${s.timer === v ? 'on' : ''}" data-action="set" data-k="timer" data-v="${v}" ${host ? '' : 'disabled'}>${l}</button>`).join('')}</div>
      <p class="muted small">${s.timer ? `${s.timer}秒たつと自動でルーレットをまわし、選択はいちばん無難なものを選びます` : 'じっくり考えてOK（切断した人の番はホストが自動で進めます）'}</p>
    </section>
    ${host
      ? `<button class="btn primary big" data-action="start">${n === 1 ? 'ひとりで人生スタート' : '人生スタート！'}<small>${BOARDS[s.board]?.icon || ''} ${BOARDS[s.board]?.name || ''}マップ${s.wild ? '・🔥はげしい' : ''}${s.shuffle ? '・🎲ランダム' : ''}：${s.board === 'long' ? '3人で30分くらい' : '3人で15〜20分くらい'}</small></button>`
      : `<div class="waiting">ホストの ${esc(player(h).name)} さんの開始を待っています<span class="dots"></span></div>`}${isHost() ? changeGameBtn() : ''}`;
}

// ---------- プレイ ----------
function playView() {
  return `<div class="lf-play">
    <section class="lf-board-col">
      <div id="board-wrap" class="lf-board-wrap">${boardSVG()}</div>
      <div class="lf-board-tools">
        <button data-action="zoom" data-v="-1" aria-label="縮小">－</button>
        <button data-action="zoom" data-v="1" aria-label="拡大">＋</button>
        <button data-action="focus" aria-label="手番の車へ">📍</button>
      </div>
    </section>
    <aside class="lf-side">
      <div id="turn" class="lf-turn"></div>
      <div class="db-timer" id="timer"><i></i></div>
      <div id="choice"></div>
      <div id="players" class="lf-players"></div>
      <details class="lf-log-box" open><summary>できごと</summary><ol id="log" class="lf-log"></ol></details>
    </aside>
  </div>`;
}
function turnHTML() {
  const st = stateOf(), g = curGame(); if (!g) return '';
  const cur = g.order[st.turn], p = pstate(g, cur), mine = cur === S.pid, col = carColor(g, cur);
  const busy = !idle();
  if (mine && !busy && !st.pending && !needRoute(p) && !p.retired && !(p.skip > 0)) {
    return `<button class="lf-spin" data-action="spin" style="--pc:${col}">
      <span class="lf-spin-wheel">${wheelSVG(wheelAngle)}</span>
      <span class="lf-spin-txt"><b>ルーレットをまわす</b><small>あなたの番！${st.act?.pid === S.pid && st.act?.card?.big === '🎡 もう一回！' ? ' もう一回！' : ''}</small></span>
    </button>`;
  }
  return `<div class="lf-turn-who" style="--pc:${col}">
    <span class="lf-mini-car">${carSVGStandalone(col)}</span>
    <div><b>${mine ? 'あなた' : esc(pname(cur)) + ' さん'}の番</b><small>${busy ? '🎬 演出中…' : st.pending || needRoute(p) ? '選択中…' : p.skip > 0 ? '1回休み' : 'ルーレット待ち'}${player(cur).online ? '' : '（切断中・自動で進みます）'}</small></div>
  </div>`;
}
function updatePlayers() {
  const el = document.getElementById('players'), g = curGame(); if (!el || !g || !S.disp) return;
  const st = stateOf(), cur = g.order[st.turn], stocks = g.stocks || {};
  const html = g.order.map((id) => {
    const p = pstate(g, id), col = carColor(g, id), m = S.disp.money[id] ?? p.money;
    const myStocks = Object.entries(stocks).filter(([, o]) => o === id).map(([n]) => n);
    const prog = p.retired ? 100 : Math.round((1 - remainSteps(p) / totalSteps()) * 100);
    const house = p.house ? HOUSES.find((h) => h.id === p.house) : null;
    return `<div class="lf-pl ${id === cur ? 'cur' : ''} ${player(id).online ? '' : 'off'} ${id === S.pid ? 'me' : ''}" style="--pc:${col}">
      <div class="lf-pl-top">
        <span class="lf-mini-car">${carSVGStandalone(col)}</span>
        <b class="nm">${esc(pname(id))}</b>
        ${p.retired ? `<span class="lf-rank">🏁${p.rank}着</span>` : ''}
        <span class="lf-money ${m < 0 ? 'neg' : ''}" data-money="${id}">${m < 0 ? '借金 ' + fmt(-m) : fmt(m)}</span>
      </div>
      <div class="lf-pl-info">
        <span class="lf-job">${p.job ? `${p.job.icon}${esc(p.job.name)} <small>給料${fmt(salaryOf(p))}</small>` : p.college ? '🎓 大学生' : '🔰 無職'}</span>
        <span class="lf-badges">${p.married ? '<i title="結婚">💍</i>' : ''}${p.kids ? `<i title="子ども">👶${p.kids > 1 ? '×' + p.kids : ''}</i>` : ''}${p.pets ? `<i title="ペット">🐾${p.pets > 1 ? '×' + p.pets : ''}</i>` : ''}${house ? `<i title="${house.name}">${house.icon}</i>` : ''}${p.ins.car ? '<i title="自動車保険">🚙</i>' : ''}${p.ins.fire ? '<i title="火災保険">🧯</i>' : ''}${myStocks.map((n) => `<i class="stk" style="--c:${WHEEL_COLORS[n - 1]}" title="株">${n}</i>`).join('')}${p.skip ? '<i title="1回休み">😪</i>' : ''}</span>
      </div>
      <div class="lf-prog"><i style="width:${prog}%"></i></div>
    </div>`;
  }).join('');
  setHTML(el, html);
}
function logHTML() {
  const g = curGame(); if (!g) return '';
  return (g.log || []).slice(-12).reverse().map((t) => `<li>${esc(t)}</li>`).join('');
}
function updateTimer() {
  const el = document.getElementById('timer'); if (!el) return;
  const st = stateOf(), t = settings().timer, g = curGame();
  if (st.phase !== 'play' || !st.deadline || !t || !idle()) { el.classList.add('none'); return; }
  el.classList.remove('none');
  const left = Math.max(0, st.deadline - S.store.now());
  el.classList.toggle('warn', left < 8000);
  el.style.setProperty('--pc', g ? carColor(g, g.order[st.turn]) : '#fff');
  el.querySelector('i').style.width = `${Math.min(100, (left / (t * 1000)) * 100)}%`;
}

// ---------- 結果 ----------
function resultView() {
  const g = curGame(), fin = g.final || {}, rk = g.ranking || g.order, wins = winsTotal();
  const titles = awards(g);
  const podium = [1, 0, 2].filter((i) => rk[i]).map((i) => {
    const id = rk[i], col = carColor(g, id);
    return `<div class="lf-pod p${i + 1}" style="--pc:${col}"><div class="lf-pod-car">${carSVGStandalone(col, 1 + (pstate(g, id).married ? 1 : 0) + pstate(g, id).kids)}</div>
      <b>${esc(pname(id))}</b><span class="lf-pod-money" data-count="${fin[id]?.total ?? 0}">0万</span><div class="lf-pod-step">${i + 1}</div></div>`;
  }).join('');
  return `<section class="final-head lf-final-head">
      <div class="trophy">🏆</div>
      <h2>${rk[0] === S.pid ? 'あなたが大富豪！' : `${esc(pname(rk[0]))} さんが大富豪！`}</h2>
      <p class="muted small">第${stateOf().game}回 人生の決算（${BOARDS[g.board || 'normal']?.icon || ''}${BOARDS[g.board || 'normal']?.name || ''}マップ${g.wild ? '・🔥はげしい' : ''}${g.seed ? '・🎲ランダム' : ''}）</p>
    </section>
    <section class="lf-podium">${podium}</section>
    <section class="card"><h3>決算のくわしい内訳</h3>
      <div class="lf-fin">${rk.map((id, i) => {
        const r = fin[id] || {}, p = pstate(g, id), col = carColor(g, id);
        const row = (label, v) => (v ? `<div><span>${label}</span><b class="${v < 0 ? 'neg' : ''}">${signed(v)}</b></div>` : '');
        return `<div class="lf-fin-row ${id === S.pid ? 'me' : ''}" style="--pc:${col}">
          <div class="lf-fin-head"><span class="rank r${i + 1}">${i + 1}</span><span class="lf-mini-car">${carSVGStandalone(col)}</span><b class="nm">${esc(pname(id))}</b><span class="muted tiny">${p.job ? p.job.icon + p.job.name : ''}　通算🏆${wins[id] || 0}</span><b class="lf-fin-total">${fmt(r.total ?? 0)}</b></div>
          <div class="lf-fin-body">${row('💴 所持金', r.cash)}${row(`👶 子ども×${p.kids}`, r.kids)}${row(`🐾 ペット×${p.pets}`, r.pets)}${row('📈 株の売却', r.stocks)}${row('💸 借金の利息', r.interest)}${p.sold ? `<div class="muted tiny">（所持金のうち 家の売却 ${fmt(p.sold)}）</div>` : ''}</div>
          ${titles[id]?.length ? `<div class="lf-awards">${titles[id].map((t) => `<span>${t}</span>`).join('')}</div>` : ''}
        </div>`;
      }).join('')}</div>
    </section>
    <div id="dyn"></div>`;
}
function awards(g) {
  const out = {}, add = (id, t) => (out[id] ||= []).push(t);
  const ps = g.order.map((id) => ({ id, ...pstate(g, id), stocks: Object.values(g.stocks || {}).filter((x) => x === id).length }));
  const top = (key, label, min = 1) => { const m = Math.max(...ps.map((p) => p[key] || 0)); if (m >= min) ps.filter((p) => (p[key] || 0) === m).forEach((p) => add(p.id, label)); };
  top('kids', '👨‍👩‍👧‍👦 子だくさん賞'); top('pets', '🐾 動物好き賞'); top('stocks', '📈 投資家賞');
  const first = ps.find((p) => p.rank === 1); if (first) add(first.id, '🏁 一番乗り賞');
  const sold = Math.max(...ps.map((p) => p.sold || 0)); if (sold) ps.filter((p) => p.sold === sold).forEach((p) => add(p.id, '🏠 不動産王'));
  ps.filter((p) => p.money < 0).forEach((p) => add(p.id, '💸 借金王'));
  return out;
}
function countUpResults() {
  document.querySelectorAll('[data-count]').forEach((el, k) => {
    const to = +el.dataset.count, t0 = performance.now() + k * 250, dur = 1600;
    const f = (now) => { const t = Math.max(0, Math.min(1, (now - t0) / dur)), e = 1 - Math.pow(1 - t, 3); el.textContent = fmt(Math.round(to * e)); if (t < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  });
}
function resultDyn() {
  if (isHost()) {
    return `<div class="host-bar">
      <button class="btn primary big" data-action="start">🔁 もう一度人生をやりなおす</button>
      <button class="btn ghost wide" data-action="to-lobby">ロビーに戻る（設定を変える）</button>
    ${changeGameBtn()}</div>`;
  }
  return `<div class="waiting">ホストの ${esc(player(hostId()).name)} さんを待っています<span class="dots"></span></div>`;
}
async function toLobby() { await S.store.update(roomPath(), { 'state/phase': 'lobby' }); }

// =============================================================
//  操作
// =============================================================
const myTurnIdle = () => { const st = stateOf(), g = curGame(); return st.phase === 'play' && g && g.order[st.turn] === S.pid && idle(); };
async function doSpinClick() {
  SFX.unlock();
  if (!myTurnIdle()) return;
  const g = curGame(), p = pstate(g, S.pid);
  if (stateOf().pending || needRoute(p)) return;
  await act((ctx) => doSpin(ctx, S.pid));
}
async function doChoose(el) {
  SFX.unlock();
  if (!myTurnIdle()) return;
  const st = stateOf(), g = curGame(), p = pstate(g, S.pid);
  const v = el.dataset.v;
  if (st.pending?.pid === S.pid) return act((ctx) => resolve(ctx, S.pid, v));
  if (needRoute(p)) return act((ctx) => { ctx.pending0 = { pid: S.pid, type: 'route', sq: p.pos }; resolve(ctx, S.pid, +v); });
}
async function doGambleClick() {
  SFX.unlock();
  if (!myTurnIdle() || stateOf().pending?.type !== 'gamble') return;
  await act((ctx) => doGamble(ctx, S.pid));
}
async function copyLink() {
  const url = pageUrl('life.html', S.code);
  try { await navigator.clipboard.writeText(url); toast('招待リンクをコピーしました'); }
  catch { prompt('このリンクを友達に送ってね', url); }
}
async function shareLink() {
  try { await navigator.share({ title: 'じんせいロード', text: `じんせいロードで遊ぼう！部屋コード：${S.code}`, url: pageUrl('life.html', S.code) }); } catch {}
}
const ZOOMS = [0.42, 0.5, 0.6, 0.72, 0.85, 1, 1.2];
const actions = {
  'change-game': () => { if (confirm('今のゲームを終えて、みんなでロビーに戻りますか？')) return switchGame(S.store, S.code, 'lobby', playerList().map((p) => p.id)); },
  create: createRoom,
  join: (el) => joinRoom(el.dataset.code || document.getElementById('code')?.value),
  'copy-link': copyLink, share: shareLink, leave: leaveRoom,
  set: (el) => S.store.set(`${roomPath()}/meta/${el.dataset.k}`, JSON.parse(el.dataset.v)),
  start: () => { SFX.unlock(); return startGame(); }, 'to-lobby': toLobby,
  spin: doSpinClick, choose: doChoose, gamble: doGambleClick,
  mute: () => { S.muted = !S.muted; try { localStorage.setItem('life.muted', S.muted ? '1' : '0'); } catch {} updateDynamic(); if (!S.muted) SFX.pop(); },
  zoom: (el) => {
    const d = +el.dataset.v, cur = S.zoom || defaultZoom();
    let i = ZOOMS.findIndex((z) => z >= cur - 0.001); if (i < 0) i = ZOOMS.length - 1;
    S.zoom = ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, (ZOOMS[i] > cur + 0.001 && d < 0 ? i : i + d)))]; applyZoom(true);
  },
  focus: () => { S.userScrollAt = 0; focusCurrent(true); },
};
document.addEventListener('click', (e) => {
  // イベントカードはタップで閉じられる
  if (S.cardOpen && e.target.closest('.lf-card-ov')) { closeCard(); return; }
  const sqEl = e.target.closest('.sq[data-sq]');
  if (sqEl && !e.target.closest('[data-action]')) { const s = SQ[+sqEl.dataset.sq]; toast(s.generic ? `${s.icon} ${s.text}` : `${s.icon} ${s.title}：${s.text || ''}`); return; }
  const a = e.target.closest('[data-action]');
  if (!a || a.disabled || !$app.contains(a)) return;
  const fn = actions[a.dataset.action]; if (!fn) return;
  const ret = fn(a);
  if (ret instanceof Promise) {
    a.disabled = true; a.classList.add('busy');
    ret.catch((err) => { console.error(err); toast('エラー：' + (err?.message || err)); })
      .finally(() => { if (a.isConnected) { a.disabled = false; a.classList.remove('busy'); } });
  }
});
$app.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.isComposing) return;
  const t = e.target;
  if (t.id === 'name' || t.id === 'code') {
    e.preventDefault();
    (document.querySelector('[data-action="join"][data-code]') || (document.getElementById('code')?.value ? document.querySelector('[data-action="join"]') : document.querySelector('[data-action="create"]')))?.click();
  }
});
$app.addEventListener('input', (e) => {
  if (e.target.id === 'code') e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
});
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && myTurnIdle() && !e.target.closest('input,textarea') && document.querySelector('[data-action="spin"]')) { e.preventDefault(); doSpinClick(); }
});
addEventListener('resize', () => { if (stateOf().phase === 'play') applyZoom(true); });

boot();
