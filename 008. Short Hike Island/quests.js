(() => {
const ACTIVITY_GOAL = 3;

const summitQuest = { title: '매의 봉우리', detail: '배를 타고 빙하봉우리 섬으로 가 정상의 금빛 고리에 오르기', reward: '섬의 기억' };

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

// 지역 NPC의 대사와 선택지를 현재 부탁 진행 상황에 맞춰 만든다.
function buildDialogue(region, q) {
  const intro = `난 ${region.npc}야. ${region.character}`;
  const hint = `${region.event}은(는) 섬 서쪽의 빛나는 제단에서 해볼 수 있어.`;
  const ready = q.collected >= q.required;
  if (q.status === 'complete') {
    return {
      greeting: `${region.collect}를 전부 모아줘서 고마워! 덕분에 ${region.name}이(가) 한결 반짝여. 또 놀러 와.`,
      choices: [{ label: '또 올게요', action: 'close' }]
    };
  }
  if (ready) {
    return {
      greeting: `어머, 그 손에 든 건 ${region.collect}잖아! ${q.required}개를 다 모았구나?`,
      choices: [{ label: '여기 있어요!', action: 'complete', reply: `정말 고마워! 약속대로 황금 깃털과 동전을 줄게. ${region.name}에서의 하루가 오래 기억에 남길 바라.` }, { label: '조금 더 둘러볼게', action: 'close' }]
    };
  }
  if (q.status === 'in_progress') {
    return {
      greeting: `${region.collect}는 지금 ${q.collected}/${q.required}개야. 반짝이는 건 섬 가장자리 쪽에 흩어져 있어. ${hint}`,
      choices: [{ label: '계속 찾아볼게요', action: 'close' }]
    };
  }
  return {
    greeting: `${intro} ${region.activity}`,
    choices: [
      { label: '부탁을 들어줄게요', action: 'start', reply: `고마워! ${region.collect}를 ${q.required}개 모아 와 줘. 모으는 동안 ${hint}` },
      { label: '안녕하세요!', action: 'close' }
    ]
  };
}

function journalEntries(regions, state) {
  const entries = [{
    title: summitQuest.title, detail: summitQuest.detail,
    status: state.summit, label: state.summit === 'complete' ? '완료' : '메인', icon: state.summit === 'complete' ? '✓' : '★'
  }];
  for (const region of regions) {
    const q = state.regions[region.id];
    const done = q.status === 'complete';
    entries.push({
      title: `${region.icon} ${region.name}`,
      detail: `${region.activity}`,
      status: q.status,
      label: done ? '완료' : q.status === 'in_progress' ? `${Math.min(q.collected, q.required)}/${q.required}` : `${Math.min(q.collected, q.required)}/${q.required}`,
      icon: done ? '✓' : q.status === 'in_progress' ? '…' : '○'
    });
  }
  return entries;
}

window.GameQuests = { ACTIVITY_GOAL, summitQuest, createQuestState, buildDialogue, journalEntries };
})();
