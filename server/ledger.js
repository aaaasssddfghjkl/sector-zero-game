'use strict';
// 账本：存档由网页上传，玩家能改。排行和交易只认这本账。
// 每次存档按「比上次多了多少」记账；多出来的量超过这段时间打得出来的上限，超出的部分不认；
// 一次就暴涨到上限三倍以上的，整笔不认。
// 门槛放得很宽（一局最多带出一两百万），正常玩家碰不到。
const RULES = {
  worth: { burst: 4e6, perMin: 6e4, cap: 8e6 },
  rank: { burst: 300, perMin: 25, cap: 600, base: 100 },
  kills: { burst: 300, perMin: 40, cap: 1500 },
  wins: { burst: 30, perMin: 1, cap: 300 },
  xp: { burst: 6000, perMin: 600, cap: 20000 }
};
const MODES = ['extraction', 'arena', 'bomb', 'br'];

const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const rank = v => { const n = v == null || v === '' ? NaN : Number(v); return Number.isFinite(n) ? Math.max(0, Math.min(99999, Math.round(n))) : 100; };
const valueOf = list => Array.isArray(list) ? list.reduce((sum, it) => sum + Math.max(0, num(it && it.value)), 0) : 0;
const mailWorth = mail => mail && !mail.claimed ? Math.max(0, num(mail.credits)) + Math.max(0, num(mail.item && mail.item.value)) : 0;

// 把存档换算成 [项目, 规则, 数值]
function measure(save, priceOf = () => 50000) {
  const sd = save || {}, st = sd.stats || {}, rbm = st.rankByMode || {}, ms = st.modeStats || {};
  const out = [];
  let worth = num(sd.credits) + valueOf(sd.stash) + valueOf(sd.soloStash) + valueOf(sd.backpackItems) + valueOf(sd.rigItems);
  for (const mail of Array.isArray(sd.mailbox) ? sd.mailbox : []) worth += mailWorth(mail);
  for (const [id, c] of Object.entries(sd.lootCollection || {})) worth += Math.max(0, num(c && c.deposited)) * priceOf(id);
  out.push(['worth', 'worth', Math.round(worth)]);
  for (const m of MODES) {
    const s = ms[m] || {};
    out.push(['rank.' + m, 'rank', rank(m === 'extraction' ? rbm.extraction ?? st.rankPoints : rbm[m])]);
    out.push(['kills.' + m, 'kills', num(m === 'extraction' ? s.kills ?? st.kills : s.kills)]);
    out.push(['matches.' + m, 'wins', num(m === 'extraction' ? s.matches ?? st.raids : s.matches)]);
    out.push(['wins.' + m, 'wins', num(m === 'extraction' ? s.extractions ?? st.extractions : m === 'arena' ? s.wins ?? st.arenaWins : s.wins)]);
  }
  out.push(['kills', 'kills', num(st.kills)]);
  for (const [id, n] of Object.entries(sd.weaponKills || {})) if (num(n) > 0) out.push(['wk.' + id, 'kills', num(n)]);
  for (const [id, n] of Object.entries(sd.weaponXp || {})) if (num(n) > 0) out.push(['wx.' + id, 'xp', num(n)]);
  return out;
}

// 记账。每项存 [存档写的, 服务器认的, 还能涨多少]
function settle(rec, save, priceOf, now = Date.now()) {
  const old = rec.ledger;
  const mins = old ? Math.max(0, now - old.at) / 60000 : 0;
  const before = new Map(!rec.saveData ? [] : measure(rec.saveData, priceOf).map(([key, , v]) => [key, v]));
  const m = {};
  for (const [key, rule, value] of measure(save, priceOf)) {
    const r = RULES[rule], first = before.get(key) ?? r.base ?? 0;
    const [raw, seen, room] = (old && old.m && old.m[key]) || [first, first, r.burst];
    const space = Math.max(room, Math.min(r.cap, room + mins * r.perMin));
    const gain = value - raw, ok = gain > r.burst * 3 ? 0 : Math.min(gain, space);
    m[key] = [value, Math.max(0, Math.round(seen + ok)), Math.round(space - Math.max(0, ok))];
  }
  rec.ledger = { at: now, m };
}

const ensure = (rec, priceOf) => { if (!rec.ledger) settle(rec, rec.saveData || {}, priceOf); };
// 服务器自己给的或扣的（邮件、交易），两边一起动，不占上限
function shift(rec, delta, priceOf) {
  ensure(rec, priceOf);
  const w = rec.ledger.m.worth;
  if (!w || !delta) return;
  rec.ledger.m.worth = [Math.round(w[0] + delta), Math.max(0, Math.round(w[1] + delta)), w[2]];
}
const excess = rec => { const w = rec.ledger && rec.ledger.m && rec.ledger.m.worth; return w ? Math.max(0, w[0] - w[1]) : 0; };
const trustedCredits = rec => Math.max(0, num(rec.saveData && rec.saveData.credits) - excess(rec));
// 排行用：账本里有就用账本的
const seen = (rec, key, fallback) => { const e = rec.ledger && rec.ledger.m && rec.ledger.m[key]; return e ? Math.min(e[1], fallback) : fallback; };

module.exports = { settle, shift, ensure, excess, trustedCredits, seen, mailWorth };
