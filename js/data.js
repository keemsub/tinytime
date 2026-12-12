/* 차만들기 — 잔, 재료, 음료 레시피 데이터 */
(function () {
  'use strict';

  // 잔 종류. 좌표는 240x260 잔 박스 기준.
  const CUPS = [
    {
      id: 'mug', name: '머그컵', emoji: '☕', capacity: 355,
      desc: '두툼하고 포근한 도자기 머그. 따뜻한 라떼에 딱.',
      color: '#f3e9dc', type: 'mug',
    },
    {
      id: 'glass', name: '유리잔', emoji: '🥤', capacity: 473,
      desc: '층이 예쁘게 보이는 투명한 유리잔. 아이스 음료 추천.',
      color: '#dff1f5', type: 'glass',
    },
    {
      id: 'teacup', name: '찻잔', emoji: '🍵', capacity: 240,
      desc: '받침이 있는 우아한 찻잔. 향을 즐기는 차에 어울려요.',
      color: '#f6f0f7', type: 'teacup',
    },
    {
      id: 'takeout', name: '테이크아웃 컵', emoji: '🥡', capacity: 473,
      desc: '들고 나가기 좋은 종이컵. 마지막에 뚜껑을 닫아요.',
      color: '#efe2cc', type: 'takeout',
    },
  ];

  // 액체/재료. strength: 섞일 때 색에 미치는 힘
  const LIQUIDS = {
    espresso:  { name: '에스프레소', color: '#5a2e14', alpha: 1, strength: 2 },
    milk:      { name: '우유', color: '#f7efe2', alpha: 1, strength: 1 },
    hotwater:  { name: '뜨거운 물', color: '#d8ecf5', alpha: 0.45, strength: 0.12 },
    coldwater: { name: '차가운 물', color: '#d8ecf5', alpha: 0.45, strength: 0.12 },
    vanilla:   { name: '바닐라 시럽', color: '#efd48f', alpha: 0.9, strength: 0.4 },
    caramel:   { name: '카라멜 소스', color: '#c8782e', alpha: 1, strength: 0.8 },
    choco:     { name: '초콜릿 소스', color: '#4b2717', alpha: 1, strength: 1.6 },
    matcha:    { name: '말차 가루', color: '#5f8f2e', alpha: 1, strength: 7 },
    yuja:      { name: '유자청', color: '#f3a91f', alpha: 0.95, strength: 3 },
    honey:     { name: '꿀', color: '#e9a823', alpha: 0.95, strength: 0.6 },
  };

  const TEAS = {
    earlgrey:  { name: '얼그레이', color: '#9c4a1d', alpha: 0.85, tag: '#3f5aa8' },
    chamomile: { name: '캐모마일', color: '#e3b13c', alpha: 0.75, tag: '#e8c24a' },
  };

  /* ───────── 단계 생성 도우미 ───────── */
  const S = {
    ice: () => ({
      action: 'ice', button: '얼음 담기 🧊', title: '얼음 담기',
      ingredient: '얼음', amount: '잔의 2/3',
      desc: '잔에 얼음을 2/3 정도 가득 채워요. 얼음을 먼저 넣어야 음료가 빨리 차가워져요.',
    }),
    espresso: (level = 0.16, mix = false) => ({
      action: 'espresso', liquid: 'espresso', level, mix,
      button: '에스프레소 추출 ☕', title: '에스프레소 추출',
      ingredient: '에스프레소', amount: '2샷 (약 40ml)',
      desc: '곱게 간 원두 18g을 탬핑하고, 25~30초 동안 에스프레소 2샷을 추출해요.',
    }),
    milkHot: (level = 0.5, foam = 0.06) => ({
      action: 'pour', liquid: 'milk', level, mix: true, steam: true, source: 'pitcher', foamAfter: foam,
      button: '우유 스팀 & 붓기 🥛', title: '우유 스티밍 후 붓기',
      ingredient: '우유', amount: '200ml',
      desc: '스팀 피처에 차가운 우유를 담고 60~65℃까지 스티밍한 뒤, 잔 가운데로 천천히 부어요.',
    }),
    milkCold: (level = 0.42) => ({
      action: 'pour', liquid: 'milk', level, mix: true, source: 'carton',
      button: '차가운 우유 붓기 🥛', title: '차가운 우유 붓기',
      ingredient: '우유', amount: '180ml',
      desc: '얼음 위로 차가운 우유를 천천히 부어요.',
    }),
  };

  function iced(temp) { return temp === 'ice'; }

  /* ───────── 음료 ───────── */
  const DRINKS = [
    {
      id: 'americano', category: 'coffee', name: '아메리카노', emoji: '☕',
      desc: '에스프레소에 물을 더한 깔끔한 커피', temps: ['hot', 'ice'],
      tip: '물을 먼저 붓고 에스프레소를 나중에 넣으면 크레마가 살아 있어 향이 더 풍부해요.',
      steps: (t) => [
        ...(iced(t) ? [S.ice()] : []),
        {
          action: 'pour', liquid: iced(t) ? 'coldwater' : 'hotwater', level: iced(t) ? 0.5 : 0.6, source: 'kettle',
          button: iced(t) ? '차가운 물 붓기 💧' : '뜨거운 물 붓기 💧', title: iced(t) ? '차가운 물 붓기' : '뜨거운 물 붓기',
          ingredient: iced(t) ? '차가운 물' : '뜨거운 물', amount: iced(t) ? '200ml' : '240ml (90℃)',
          desc: iced(t) ? '얼음 위로 차가운 정수를 부어요.' : '90℃ 정도의 뜨거운 물을 잔에 먼저 부어요.',
        },
        S.espresso(0.18, true),
      ],
    },
    {
      id: 'latte', category: 'coffee', name: '카페 라떼', emoji: '🥛',
      desc: '에스프레소와 부드러운 우유의 조화', temps: ['hot', 'ice'],
      tip: '우유는 65℃를 넘기지 않아야 단맛이 살아 있어요. 피처를 톡톡 쳐서 큰 거품을 없애 주세요.',
      steps: (t) => [
        ...(iced(t) ? [S.ice()] : []),
        S.espresso(0.18),
        iced(t) ? S.milkCold(0.5) : S.milkHot(0.55, 0.07),
      ],
    },
    {
      id: 'vanilla', category: 'coffee', name: '바닐라 라떼', emoji: '🍦',
      desc: '달콤한 바닐라 향이 감도는 라떼', temps: ['hot', 'ice'],
      tip: '시럽을 에스프레소와 먼저 섞어야 우유와 골고루 어우러져요.',
      steps: (t) => [
        {
          action: 'syrup', liquid: 'vanilla', level: 0.06, pumps: 2,
          button: '바닐라 시럽 펌핑 🍯', title: '바닐라 시럽 넣기',
          ingredient: '바닐라 시럽', amount: '2펌프 (20ml)',
          desc: '잔 바닥에 바닐라 시럽을 2펌프 넣어요.',
        },
        S.espresso(0.16, true),
        ...(iced(t) ? [S.ice()] : []),
        iced(t) ? S.milkCold(0.46) : S.milkHot(0.52, 0.07),
      ],
    },
    {
      id: 'cappuccino', category: 'coffee', name: '카푸치노', emoji: '☁️',
      desc: '풍성한 우유 거품과 시나몬 한 꼬집', temps: ['hot'],
      tip: '거품은 스팀할 때 공기를 조금 더 오래 넣으면 쫀쫀하고 두껍게 만들어져요.',
      steps: () => [
        S.espresso(0.18),
        Object.assign(S.milkHot(0.34, 0), {
          amount: '150ml', desc: '우유를 스티밍하면서 공기를 넉넉히 넣어 벨벳 같은 거품을 만든 뒤 부어요.',
        }),
        {
          action: 'foam', level: 0.22,
          button: '우유 거품 올리기 ☁️', title: '두툼한 거품 올리기',
          ingredient: '우유 거품', amount: '잔의 1/3',
          desc: '스푼으로 피처의 거품을 떠서 잔 위에 수북하게 올려요.',
        },
        {
          action: 'sprinkle', color: '#8a4b22', emoji: '🧂',
          button: '시나몬 뿌리기 ✨', title: '시나몬 파우더 뿌리기',
          ingredient: '시나몬 파우더', amount: '약간',
          desc: '거품 위에 시나몬 파우더를 솔솔 뿌려 마무리해요.',
        },
      ],
    },
    {
      id: 'macchiato', category: 'coffee', name: '카라멜 마키아토', emoji: '🍮',
      desc: '우유 위에 에스프레소, 그리고 카라멜 드리즐', temps: ['hot', 'ice'],
      tip: '에스프레소는 섞지 말고 마지막에 천천히 부어야 층이 예쁘게 생겨요. 유리잔에 만들어 보세요!',
      steps: (t) => [
        {
          action: 'syrup', liquid: 'vanilla', level: 0.05, pumps: 2,
          button: '바닐라 시럽 펌핑 🍯', title: '바닐라 시럽 넣기',
          ingredient: '바닐라 시럽', amount: '2펌프 (20ml)',
          desc: '잔 바닥에 바닐라 시럽을 2펌프 넣어요.',
        },
        ...(iced(t) ? [S.ice()] : []),
        iced(t) ? S.milkCold(0.48) : S.milkHot(0.5, 0.08),
        Object.assign(S.espresso(0.15, false), {
          button: '에스프레소 위에 붓기 ☕', title: '에스프레소 위에 얹기',
          desc: '에스프레소 2샷을 우유 위로 천천히 부어 층을 만들어요. 섞지 않는 게 포인트!',
        }),
        {
          action: 'drizzle', color: '#b5651d',
          button: '카라멜 드리즐 🍯', title: '카라멜 드리즐',
          ingredient: '카라멜 소스', amount: '약 10g',
          desc: '카라멜 소스를 격자 모양으로 지그재그 뿌려 마무리해요.',
        },
      ],
    },
    {
      id: 'mocha', category: 'coffee', name: '카페 모카', emoji: '🍫',
      desc: '진한 초콜릿과 에스프레소, 휘핑크림까지', temps: ['hot', 'ice'],
      tip: '초콜릿 소스와 에스프레소를 먼저 잘 녹여 섞어야 바닥에 가라앉지 않아요.',
      steps: (t) => [
        {
          action: 'sauce', liquid: 'choco', level: 0.07,
          button: '초콜릿 소스 짜기 🍫', title: '초콜릿 소스 넣기',
          ingredient: '초콜릿 소스', amount: '30g',
          desc: '잔 바닥에 초콜릿 소스를 넣어요.',
        },
        S.espresso(0.16, true),
        ...(iced(t) ? [S.ice()] : []),
        iced(t) ? S.milkCold(0.4) : S.milkHot(0.44, 0),
        {
          action: 'whip',
          button: '휘핑크림 올리기 🍦', title: '휘핑크림 올리기',
          ingredient: '휘핑크림', amount: '한 바퀴',
          desc: '휘핑크림을 바깥에서 안쪽으로 원을 그리며 소복하게 올려요.',
        },
        {
          action: 'drizzle', color: '#3d1f10',
          button: '초코 드리즐 🍫', title: '초콜릿 드리즐',
          ingredient: '초콜릿 소스', amount: '약 5g',
          desc: '휘핑크림 위에 초콜릿 소스를 살짝 뿌려요.',
        },
      ],
    },
    {
      id: 'matcha', category: 'tea', name: '말차 라떼', emoji: '🍵',
      desc: '쌉싸름하고 고소한 말차와 우유', temps: ['hot', 'ice'],
      tip: '말차는 80℃ 물로 개어야 쓴맛 없이 부드러워요. 체에 한 번 걸러 넣으면 덩어리가 안 생겨요.',
      steps: (t) => [
        {
          action: 'powder', liquid: 'matcha', level: 0.04,
          button: '말차 가루 넣기 🍵', title: '말차 가루 넣기',
          ingredient: '말차 가루', amount: '2티스푼 (4g)',
          desc: '체에 거른 말차 가루를 잔에 넣어요.',
        },
        {
          action: 'pour', liquid: 'hotwater', level: 0.07, source: 'kettle',
          button: '따뜻한 물 조금 붓기 💧', title: '따뜻한 물 붓기',
          ingredient: '따뜻한 물', amount: '30ml (80℃)',
          desc: '80℃ 정도의 물을 조금만 부어요.',
        },
        {
          action: 'whisk',
          button: '차선으로 휘젓기 🌀', title: '말차 개기',
          desc: '차선(대나무 거품기)으로 M자를 그리며 빠르게 휘저어 덩어리 없이 곱게 개어요.',
        },
        ...(iced(t) ? [S.ice()] : []),
        iced(t) ? S.milkCold(0.5) : S.milkHot(0.56, 0.06),
      ],
    },
    {
      id: 'earlgrey', category: 'tea', name: '얼그레이 티', emoji: '🫖',
      desc: '베르가못 향이 은은한 홍차', temps: ['hot', 'ice'],
      tip: '홍차는 3분이 가장 좋아요. 너무 오래 우리면 떫은맛이 강해져요.',
      steps: (t) => [
        {
          action: 'pour', liquid: 'hotwater', level: iced(t) ? 0.38 : 0.72, source: 'kettle',
          button: '뜨거운 물 붓기 💧', title: '뜨거운 물 붓기',
          ingredient: '뜨거운 물', amount: iced(t) ? '150ml (95℃)' : '220ml (95℃)',
          desc: '95℃ 정도의 갓 끓인 물을 잔에 부어요.',
        },
        {
          action: 'teabag', tea: 'earlgrey',
          button: '티백 우리기 ⏳', title: '티백 넣고 3분 우리기',
          ingredient: '얼그레이 티백', amount: iced(t) ? '2개 (진하게)' : '1개',
          desc: iced(t) ? '얼음에 희석될 것을 생각해 티백 2개를 3분간 진하게 우려요.' : '티백을 넣고 3분간 우린 뒤 꺼내요.',
        },
        ...(iced(t) ? [S.ice(), {
          action: 'pour', liquid: 'coldwater', level: 0.2, mix: true, source: 'kettle',
          button: '차가운 물 붓기 💧', title: '차가운 물 더하기',
          ingredient: '차가운 물', amount: '80ml',
          desc: '차가운 물을 더해 농도를 맞춰요.',
        }] : []),
      ],
    },
    {
      id: 'milktea', category: 'tea', name: '로열 밀크티', emoji: '🧋',
      desc: '진하게 우린 홍차에 우유를 듬뿍', temps: ['hot', 'ice'],
      tip: '홍차를 평소보다 두 배 진하게 우려야 우유에 묻히지 않고 향이 살아요.',
      steps: (t) => [
        {
          action: 'pour', liquid: 'hotwater', level: 0.25, source: 'kettle',
          button: '뜨거운 물 붓기 💧', title: '뜨거운 물 조금 붓기',
          ingredient: '뜨거운 물', amount: '80ml (95℃)',
          desc: '95℃ 물을 잔에 조금만 부어요.',
        },
        {
          action: 'teabag', tea: 'earlgrey', strong: true,
          button: '진하게 우리기 ⏳', title: '홍차 진하게 우리기',
          ingredient: '홍차 티백', amount: '2개',
          desc: '티백 2개를 넣고 4분간 아주 진하게 우려요.',
        },
        {
          action: 'syrup', liquid: 'honey', level: 0.04, pumps: 1,
          button: '꿀 한 스푼 🍯', title: '꿀 넣기',
          ingredient: '꿀', amount: '1스푼 (15g)', mix: true,
          desc: '따뜻할 때 꿀을 넣어 녹여요.',
        },
        ...(iced(t) ? [S.ice()] : []),
        iced(t) ? S.milkCold(0.45) : S.milkHot(0.5, 0.05),
      ],
    },
    {
      id: 'chamomile', category: 'tea', name: '캐모마일 꿀차', emoji: '🌼',
      desc: '잠들기 전 마음을 편하게 해주는 꽃차', temps: ['hot'],
      tip: '캐모마일은 뚜껑을 덮고 우리면 꽃 향이 날아가지 않아요.',
      steps: () => [
        {
          action: 'pour', liquid: 'hotwater', level: 0.7, source: 'kettle',
          button: '뜨거운 물 붓기 💧', title: '뜨거운 물 붓기',
          ingredient: '뜨거운 물', amount: '220ml (95℃)',
          desc: '갓 끓인 물을 잔에 부어요.',
        },
        {
          action: 'teabag', tea: 'chamomile',
          button: '티백 우리기 ⏳', title: '캐모마일 5분 우리기',
          ingredient: '캐모마일 티백', amount: '1개',
          desc: '캐모마일 티백을 넣고 5분간 우린 뒤 꺼내요.',
        },
        {
          action: 'syrup', liquid: 'honey', level: 0.04, pumps: 1, mix: true,
          button: '꿀 한 스푼 🍯', title: '꿀 넣기',
          ingredient: '꿀', amount: '1스푼 (15g)',
          desc: '꿀을 한 스푼 넣어요.',
        },
        {
          action: 'stir',
          button: '스푼으로 젓기 🥄', title: '잘 저어 주기',
          desc: '꿀이 다 녹도록 스푼으로 부드럽게 저어요.',
        },
      ],
    },
    {
      id: 'yuja', category: 'tea', name: '유자차', emoji: '🍋',
      desc: '새콤달콤 향긋한 겨울 대표 차', temps: ['hot', 'ice'],
      tip: '유자청 건더기까지 꼭꼭 씹어 드세요. 비타민 C가 레몬의 3배예요!',
      steps: (t) => [
        {
          action: 'spoon', liquid: 'yuja', level: 0.13,
          button: '유자청 담기 🍋', title: '유자청 넣기',
          ingredient: '유자청', amount: '3스푼 (45g)',
          desc: '유자청을 건더기와 함께 3스푼 듬뿍 담아요.',
        },
        ...(iced(t) ? [S.ice()] : []),
        {
          action: 'pour', liquid: iced(t) ? 'coldwater' : 'hotwater', level: iced(t) ? 0.5 : 0.6, source: 'kettle',
          button: iced(t) ? '차가운 물 붓기 💧' : '뜨거운 물 붓기 💧', title: iced(t) ? '차가운 물 붓기' : '뜨거운 물 붓기',
          ingredient: iced(t) ? '차가운 물' : '뜨거운 물', amount: iced(t) ? '180ml' : '200ml (85℃)',
          desc: iced(t) ? '얼음 위로 차가운 물을 부어요.' : '85℃ 정도의 뜨거운 물을 부어요.',
        },
        {
          action: 'stir',
          button: '스푼으로 젓기 🥄', title: '잘 저어 주기',
          desc: '유자청이 고루 풀리도록 스푼으로 저어요.',
        },
      ],
    },
  ];

  window.CHA = { CUPS, LIQUIDS, TEAS, DRINKS };
})();
