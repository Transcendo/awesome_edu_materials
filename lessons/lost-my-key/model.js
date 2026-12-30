/* 两种时态怎么选。只管一种情况：过去发生过一件事，问现在用哪句话说它。
   still：那件事留下的样子，现在还在不在（钥匙还没找到、窗户还破着、人还饱着）
   when ：句子里的时间词，没有就是空字符串
   focus：想说的重点，'then' 只说那时候，'now' 说到现在，不写就是没表态 */
const Tense = (() => {
  const DONE = ['yesterday', 'last week', 'last month', 'last night', 'three days ago', 'an hour ago', 'at six', 'in 2020'];   // 已经过完的时间
  const finished = (when) => DONE.indexOf(when) >= 0;
  // 每句话各自说不说得通。过去时永远不因为“现在怎样”而说不通，它只是没说现在
  const judge = ({ still, when = '', focus = '' }) => {
    const past = { ok: true, why: 'silent' }, perfect = finished(when) ? { ok: false, why: 'time' } : still ? { ok: true, why: 'now' } : { ok: false, why: 'over' };
    const best = !perfect.ok ? 'past' : focus === 'now' ? 'perfect' : focus === 'then' ? 'past' : 'either';
    return { past, perfect, best };
  };
  // 倒过来：只听见一句话，现在可能是什么样
  const nows = (form) => (form === 'perfect' ? ['still'] : ['still', 'over']);
  const say = (form, when = '', subj = 'I', verb = ['lost', 'lost'], rest = 'my key') => `${subj} ${form === 'perfect' ? (/^(I|You|We|They)$/.test(subj) ? 'have ' : 'has ') + verb[1] : verb[0]} ${rest}${when ? ' ' + when : ''}.`;
  // 离现在多久。单位：小时
  const AGO = [{ zh: '刚刚', h: 0.02 }, { zh: '一小时前', h: 1 }, { zh: '昨天', h: 24 }, { zh: '三天前', h: 72 }, { zh: '一星期前', h: 168 }];
  // 一趟旅行：u 从 0（刚出门）到 1（回到家）。没回到家之前，都算“人不在”
  const trip = (u) => { const place = u >= 1 ? 'home' : u < 0.4 ? 'going' : u <= 0.6 ? 'there' : 'coming'; return { place, form: place === 'home' ? 'been' : 'gone' }; };
  return { finished, judge, nows, say, AGO, trip };
})();
