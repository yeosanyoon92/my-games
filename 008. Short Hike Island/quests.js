(() => {
const ACTIVITY_GOAL = 3;

const summitQuest = { title: '留ㅼ 遊由?, detail: '諛? ?怨?鍮遊由??ъ濡?媛 ???湲 怨━???ㅻⅤ湲?, reward: '?ъ 湲' };

function createQuestState(regions) {
  const state = { summit: 'available', regions: {}, flags: {} };
  for (const region of regions) {
    state.regions[region.id] = {
      status: 'available', collected: 0, required: region.required || 5,
      activity: 0, activityDone: false
    };
  }
  return state;
}

// 吏??NPC????ъ? ?吏瑜?? 遺??吏 ???留 留??
function buildDialogue(region, q) {
  const intro = `??${region.npc}?? ${region.character}`;
  const hint = `${region.event}?(?? ???そ??鍮???? ? ???.`;
  const ready = q.collected >= q.required;
  if (q.status === 'complete') {
    return {
      greeting: `${region.collect}瑜??? 紐⑥以 怨?? ???${region.name}??媛) ? 諛?? ??????.`,
      choices: [{ label: '???ш??, action: 'close' }]
    };
  }
  if (ready) {
    return {
      greeting: `?㉧, 洹?? ??嫄?${region.collect}?! ${q.required}媛? ??紐⑥援щ?`,
      choices: [{ label: '?ш ???', action: 'complete', reply: `? 怨?? ??濡??⑷ 源怨????以. ${region.name}????（媛 ?ㅻ 湲???④ 諛.` }, { label: '議 ???蹂', action: 'close' }]
    };
  }
  if (q.status === 'in_progress') {
    return {
      greeting: `${region.collect}??吏湲?${q.collected}/${q.required}媛. 諛? 嫄???媛?μ由?履 ?⑹???. ${hint}`,
      choices: [{ label: '怨 李蹂??, action: 'close' }]
    };
  }
  return {
    greeting: `${intro} ${region.activity}`,
    choices: [
      { label: '遺? ?ㅼ以??, action: 'start', reply: `怨?? ${region.collect}瑜?${q.required}媛?紐⑥ ? 以? 紐⑥??? ${hint}` },
      { label: '????', action: 'close' }
    ]
  };
}

function journalEntries(regions, state) {
  const entries = [{
    title: summitQuest.title, detail: summitQuest.detail,
    status: state.summit, label: state.summit === 'complete' ? '?' : '硫', icon: state.summit === 'complete' ? '?? : '??
  }];
  for (const region of regions) {
    const q = state.regions[region.id];
    const done = q.status === 'complete';
    entries.push({
      title: `${region.icon} ${region.name}`,
      detail: `${region.activity}`,
      status: q.status,
      label: done ? '?' : q.status === 'in_progress' ? `${Math.min(q.collected, q.required)}/${q.required}` : `${Math.min(q.collected, q.required)}/${q.required}`,
      icon: done ? '?? : q.status === 'in_progress' ? '?? : '??
    });
  }
  return entries;
}

window.GameQuests = { ACTIVITY_GOAL, summitQuest, createQuestState, buildDialogue, journalEntries };
})();

