import type { CelestialBody, RashiIndex } from '@jyotish/core';

export interface BilingualText {
  readonly ru: string;
  readonly en: string;
}

export interface GrahaPlainProfile {
  readonly body: CelestialBody;
  /** Genitive Russian form for natural composition ("темы Солнца", "поддержка Юпитера"). */
  readonly ruGen: string;
  /** Instrumental Russian form ("связан с Юпитером"). */
  readonly ruIns: string;
  /** Short archetype sentence explaining what this planet symbolizes to a non-astrologer. */
  readonly archetype: BilingualText;
  /** Flavor added when this planet runs a Mahadasha / Antardasha period. */
  readonly periodFlavor: BilingualText;
  /** Tone added when this planet casts a full aspect onto a house. */
  readonly aspectTone: BilingualText;
  /** True for Rahu and Ketu (lunar nodes with no owned signs). */
  readonly isNode?: boolean;
}

export const GRAHA_PROFILES: Record<CelestialBody, GrahaPlainProfile> = {
  Sun: {
    body: 'Sun',
    ruGen: 'Солнца',
    ruIns: 'Солнцем',
    archetype: {
      ru: 'В традиции джйотиш Солнце символизирует волю, чувство собственного достоинства, ответственность и стремление к ясности и заметному вкладу.',
      en: 'In Jyotish tradition, the Sun symbolizes willpower, self-respect, responsibility, and the drive toward clarity and visible leadership.',
    },
    periodFlavor: {
      ru: 'личная инициатива, вопросы авторитета, ответственности и стремление заявить о своей позиции',
      en: 'personal initiative, authority, accountability, and stepping into a more visible role',
    },
    aspectTone: {
      ru: 'добавляет сфере заметности, требовательности и желания держать ситуацию под личным контролем',
      en: 'brings visibility, high standards, and a desire for personal stewardship',
    },
  },
  Moon: {
    body: 'Moon',
    ruGen: 'Луны',
    ruIns: 'Луной',
    archetype: {
      ru: 'Луна отражает эмоциональный склад, восприимчивость, привычки, потребность в безопасности и то, как ум откликается на происходящее.',
      en: 'The Moon reflects emotional temperament, sensitivity, everyday rhythms, and how the mind seeks comfort and responds to experience.',
    },
    periodFlavor: {
      ru: 'внимание к внутреннему состоянию, дому, близким связям и более чуткий отклик на перемены',
      en: 'greater attention to inner balance, home life, close bonds, and emotional responsiveness',
    },
    aspectTone: {
      ru: 'делает сферу эмоционально значимой и чуткой к переменам настроения и контакту с людьми',
      en: 'makes the area emotionally engaging, responsive, and sensitive to human connection',
    },
  },
  Mars: {
    body: 'Mars',
    ruGen: 'Марса',
    ruIns: 'Марсом',
    archetype: {
      ru: 'Марс отвечает за энергию действия, решительность, умение защищать границы, инженерно-практический напор и готовность преодолевать сопротивление.',
      en: 'Mars represents drive, decisiveness, protective courage, hands-on initiative, and the capacity to act under pressure.',
    },
    periodFlavor: {
      ru: 'динамика, решительные шаги, защита своих интересов и активная работа с конкретными задачами',
      en: 'momentum, decisive action, defending boundaries, and tackling concrete challenges head-on',
    },
    aspectTone: {
      ru: 'придаёт сфере энергию, напор и прямоту, но иногда и склонность к спешке или острым реакциям',
      en: 'adds energy, drive, and directness, at times calling for patience to avoid friction',
    },
  },
  Mercury: {
    body: 'Mercury',
    ruGen: 'Меркурия',
    ruIns: 'Меркурием',
    archetype: {
      ru: 'Меркурий связан с мышлением, речью, анализом, обучением, обменом информацией и умением находить гибкие практические решения.',
      en: 'Mercury governs thinking, speech, analysis, learning, communication, and flexible problem-solving.',
    },
    periodFlavor: {
      ru: 'учёба, переговоры, работа со словом и данными, новые связи и переосмысление задач',
      en: 'learning, writing, dialogue, analytical work, and practical coordination',
    },
    aspectTone: {
      ru: 'привносит в сферу рассудительность, любознательность, диалог и поиск гибких вариантов',
      en: 'introduces reflection, curiosity, conversation, and adaptable thinking',
    },
  },
  Jupiter: {
    body: 'Jupiter',
    ruGen: 'Юпитера',
    ruIns: 'Юпитером',
    archetype: {
      ru: 'Юпитер — символ широты взгляда, мудрости, этической опоры, наставничества и стремления видеть за фактами большой смысл.',
      en: 'Jupiter symbolizes breadth of perspective, wisdom, ethical grounding, mentorship, and growth through meaning.',
    },
    periodFlavor: {
      ru: 'расширение горизонтов, обучение, наставничество, укрепление принципов и поиск смысла',
      en: 'broadening horizons, study, counsel, ethical clarity, and steady growth',
    },
    aspectTone: {
      ru: 'в классике считается поддерживающим взглядом: добавляет сфере опоры, доброжелательности и масштаба',
      en: 'traditionally read as a supportive gaze that brings perspective, goodwill, and stability',
    },
  },
  Venus: {
    body: 'Venus',
    ruGen: 'Венеры',
    ruIns: 'Венерой',
    archetype: {
      ru: 'Венера отвечает за эстетическое чутьё, гармонию, дипломатию, способность к привязанности и умение создавать комфорт и красоту.',
      en: 'Venus represents aesthetic sense, harmony, diplomacy, relational warmth, and an appreciation for comfort and craft.',
    },
    periodFlavor: {
      ru: 'внимание к отношениям, творчеству, качеству жизни, союзам и поиску согласия',
      en: 'focus on relationships, creative expression, quality of life, and cooperative agreements',
    },
    aspectTone: {
      ru: 'смягчает тему, добавляя дипломатичности, вкуса и стремления к согласию',
      en: 'softens the area with tact, aesthetic care, and a preference for harmony',
    },
  },
  Saturn: {
    body: 'Saturn',
    ruGen: 'Сатурна',
    ruIns: 'Сатурном',
    archetype: {
      ru: 'Сатурн символизирует дисциплину, выносливость, чувство долга, структурное мышление и результаты, которые созревают благодаря времени и труду.',
      en: 'Saturn symbolizes discipline, endurance, structural responsibility, and lasting results earned through patience and steady effort.',
    },
    periodFlavor: {
      ru: 'системная работа, проверка на прочность, наведение порядка и долгосрочные обязательства',
      en: 'structured effort, durability tests, setting boundaries, and long-term commitments',
    },
    aspectTone: {
      ru: 'добавляет сфере серьёзности, высоких требований и ориентации на долгие, проверенные решения',
      en: 'adds seriousness, high standards, and a focus on durable, time-tested commitments',
    },
  },
  Rahu: {
    body: 'Rahu',
    ruGen: 'Раху',
    ruIns: 'Раху',
    isNode: true,
    archetype: {
      ru: 'Раху (северный лунный узел) в традиции связывают с амбициями, любопытством к непривычному, выходом за рамки стандартов и сильным притяжением к новым сферам опыта.',
      en: 'Rahu (the north lunar node) is linked with ambition, curiosity for the unfamiliar, stepping beyond convention, and intense focus on new territory.',
    },
    periodFlavor: {
      ru: 'нестандартные решения, сильные амбиции, освоение непривычных ролей и смена масштаба',
      en: 'unconventional paths, strong drive for expansion, unfamiliar territory, and rapid pivots',
    },
    aspectTone: {
      ru: 'усиливает интерес к сфере и подталкивает искать в ней нестандартные, непривычные ходы',
      en: 'amplifies curiosity in the area and nudges toward unconventional approaches',
    },
  },
  Ketu: {
    body: 'Ketu',
    ruGen: 'Кету',
    ruIns: 'Кету',
    isNode: true,
    archetype: {
      ru: 'Кету (южный лунный узел) символизирует интуитивную глубину, отсечение лишнего, сосредоточенность на сути и внутреннюю независимость от внешней суеты.',
      en: 'Ketu (the south lunar node) symbolizes intuitive depth, discernment, stripping away excess, and inner detachment from surface noise.',
    },
    periodFlavor: {
      ru: 'переосмысление приоритетов, уход от лишнего, углубление в исследование или внутреннюю практику',
      en: 're-evaluating priorities, letting go of excess, deep inquiry, and inward clarity',
    },
    aspectTone: {
      ru: 'добавляет сфере избирательности, сдержанности и склонности докапываться до самой сути',
      en: 'brings selectivity, inward focus, and a desire to get straight to the essence',
    },
  },
};

export interface RashiPlainProfile {
  readonly index: RashiIndex;
  readonly elementAndModality: BilingualText;
  readonly lagnaStyle: BilingualText;
  readonly moonStyle: BilingualText;
}

export const RASHI_PROFILES: Record<RashiIndex, RashiPlainProfile> = {
  0: {
    index: 0,
    elementAndModality: { ru: 'огонь · подвижный знак', en: 'fire · movable sign' },
    lagnaStyle: {
      ru: 'Прямой, деятельный и первопроходческий стиль: опора на личную инициативу, быстрый отклик и готовность брать ответственность с места в карьер.',
      en: 'Direct, active, and pioneering style: leaning on personal initiative, swift response, and willingness to lead from the front.',
    },
    moonStyle: {
      ru: 'Эмоциональный отклик быстрый и открытый; внутренний тонус поддерживают ясность задач, движение и свобода действовать самостоятельно.',
      en: 'Quick, candid emotional response; inner vitality grows through clear action, movement, and room for independence.',
    },
  },
  1: {
    index: 1,
    elementAndModality: { ru: 'земля · фиксированный знак', en: 'earth · fixed sign' },
    lagnaStyle: {
      ru: 'Устойчивый, практичный и размеренный подход: стремление к надёжности, качеству, осязаемому результату и спокойному ритму.',
      en: 'Steady, practical, and grounded approach: favoring reliability, craftsmanship, tangible outcomes, and a measured pace.',
    },
    moonStyle: {
      ru: 'Устойчивая эмоциональная природа: опору дают предсказуемость, телесный и бытовой комфорт, красота и верность своим привязанностям.',
      en: 'Steadfast emotional nature: grounded by stability, sensory comfort, beauty, and loyalty to trusted bonds.',
    },
  },
  2: {
    index: 2,
    elementAndModality: { ru: 'воздух · двойственный знак', en: 'air · dual sign' },
    lagnaStyle: {
      ru: 'Гибкий, исследовательский и коммуникативный стиль: опора на живой ум, диалог, любознательность и умение видеть несколько сторон задачи.',
      en: 'Flexible, inquisitive, and communicative style: relying on agile thinking, dialogue, curiosity, and multi-angle perspective.',
    },
    moonStyle: {
      ru: 'Ум подвижен и ищет пищу для размышлений; душевное равновесие поддерживают обмен идеями, обучение и разнообразие впечатлений.',
      en: 'An agile, curious mind; emotional balance grows through conversation, learning, and fresh mental engagement.',
    },
  },
  3: {
    index: 3,
    elementAndModality: { ru: 'вода · подвижный знак', en: 'water · movable sign' },
    lagnaStyle: {
      ru: 'Чуткий, заботливый и интуитивный подход: внимание к атмосфере, близким людям, внутреннему смыслу и надёжному тылу.',
      en: 'Attentive, protective, and intuitive approach: sensitive to atmosphere, close relationships, and a secure emotional base.',
    },
    moonStyle: {
      ru: 'Луна в собственном знаке чувствует себя естественно: глубокая восприимчивость, эмпатия и опора на доверительную среду и дом.',
      en: 'At home in its own sign, the Moon expresses natural empathy, emotional depth, and strong attachment to trusted circles.',
    },
  },
  4: {
    index: 4,
    elementAndModality: { ru: 'огонь · фиксированный знак', en: 'fire · fixed sign' },
    lagnaStyle: {
      ru: 'Цельный, выразительный и самостоятельный стиль: стремление к достоинству, ясному авторству и верности своим принципам.',
      en: 'Composed, expressive, and self-directed style: valuing dignity, clear authorship, and loyalty to core principles.',
    },
    moonStyle: {
      ru: 'Тёплая, гордая и цельная эмоциональная природа; важно чувствовать уважение, смысл своей роли и пространство для щедрости.',
      en: 'Warm, proud, and wholehearted temperament; inner poise thrives on mutual respect, purpose, and generosity.',
    },
  },
  5: {
    index: 5,
    elementAndModality: { ru: 'земля · двойственный знак', en: 'earth · dual sign' },
    lagnaStyle: {
      ru: 'Внимательный, аналитический и аккуратный подход: способность замечать детали, наводить порядок и доводить решения до практической точности.',
      en: 'Observant, analytical, and methodical approach: noticing fine details, organizing complexity, and refining practical work.',
    },
    moonStyle: {
      ru: 'Переживания осмысляются через анализ и пользу; внутреннее спокойствие приходит, когда в делах есть структура и ясный план.',
      en: 'Experiences are processed thoughtfully; inner calm grows when daily life has clarity, usefulness, and order.',
    },
  },
  6: {
    index: 6,
    elementAndModality: { ru: 'воздух · подвижный знак', en: 'air · movable sign' },
    lagnaStyle: {
      ru: 'Дипломатичный, взвешенный и социально чуткий стиль: стремление к балансу, справедливости, эстетике и партнёрскому диалогу.',
      en: 'Diplomatic, balanced, and socially attuned style: seeking fairness, aesthetic proportion, and constructive partnership.',
    },
    moonStyle: {
      ru: 'Эмоциональный комфорт тесно связан с гармонией в отношениях, соразмерностью и возможностью обсудить разные точки зрения.',
      en: 'Emotional ease is closely tied to relational harmony, fairness, and thoughtful exchange with others.',
    },
  },
  7: {
    index: 7,
    elementAndModality: { ru: 'вода · фиксированный знак', en: 'water · fixed sign' },
    lagnaStyle: {
      ru: 'Глубокий, собранный и проницательный стиль: внимание к скрытым причинам, выдержка в сложных ситуациях и нежелание ограничиваться поверхностью.',
      en: 'Deep, focused, and perceptive style: looking beneath the surface, holding steady in intensity, and valuing substance over show.',
    },
    moonStyle: {
      ru: 'Интенсивная и глубокая эмоциональная жизнь: чувства проживаются всерьёз, поэтому особенно ценны доверие, личные границы и осмысленность.',
      en: 'Intense, deeply felt emotional life: experiences register strongly, making trust, clear boundaries, and depth essential.',
    },
  },
  8: {
    index: 8,
    elementAndModality: { ru: 'огонь · двойственный знак', en: 'fire · dual sign' },
    lagnaStyle: {
      ru: 'Открытый, целеустремлённый и смыслоориентированный подход: стремление к росту, честным убеждениям, обучению и широкому взгляду на мир.',
      en: 'Open, purposeful, and meaning-driven approach: oriented toward growth, candid convictions, study, and broad perspective.',
    },
    moonStyle: {
      ru: 'Оптимистичный и ищущий склад ума; эмоциональную опору дают ясная цель, вдохновляющие идеи и ощущение движения вперёд.',
      en: 'Hopeful, truth-seeking temperament; emotional resilience grows from clear purpose, inspiring ideas, and room to explore.',
    },
  },
  9: {
    index: 9,
    elementAndModality: { ru: 'земля · подвижный знак', en: 'earth · movable sign' },
    lagnaStyle: {
      ru: 'Сдержанный, структурный и выносливый стиль: расчёт на долгую дистанцию, практическую ответственность и поэтапное достижение целей.',
      en: 'Measured, structured, and resilient style: built for the long game, practical accountability, and steady step-by-step progress.',
    },
    moonStyle: {
      ru: 'Сдержанность в проявлении чувств и опора на дело; душевное спокойствие укрепляется через порядок, полезность и выполненные обязательства.',
      en: 'Composed and pragmatic in feeling; emotional steadiness grows through reliability, tangible progress, and clear duties.',
    },
  },
  10: {
    index: 10,
    elementAndModality: { ru: 'воздух · фиксированный знак', en: 'air · fixed sign' },
    lagnaStyle: {
      ru: 'Системный, независимый и концептуальный подход: интерес к общим закономерностям, идеям, сообществам и нестандартному взгляду на устройство вещей.',
      en: 'Systemic, independent, and conceptual approach: drawn to underlying patterns, collective ideas, and original perspectives.',
    },
    moonStyle: {
      ru: 'Спокойная наблюдательность и потребность в личном пространстве; эмоции легче проживаются через осмысление и участие в значимом общем деле.',
      en: 'Calm detachment and a need for mental space; emotions settle through reflection and contribution to a wider purpose.',
    },
  },
  11: {
    index: 11,
    elementAndModality: { ru: 'вода · двойственный знак', en: 'water · dual sign' },
    lagnaStyle: {
      ru: 'Тонкий, восприимчивый и созерцательный стиль: опора на интуицию, воображение, сочувствие и способность видеть цельную картину.',
      en: 'Receptive, imaginative, and contemplative style: guided by intuition, empathy, and sensitivity to the bigger picture.',
    },
    moonStyle: {
      ru: 'Мягкая, образная и сострадательная натура; внутренний ресурс восстанавливают тишина, творчество, природа и глубокие смыслы.',
      en: 'Gentle, imaginative, and compassionate nature; inner balance is restored through quiet, creative reflection, and meaning.',
    },
  },
};

export interface HousePlainProfile {
  readonly house: number;
  /** Short plain title shown in detail cards. */
  readonly title: BilingualText;
  /** Russian genitive phrase for natural linking ("сферу …", "дела …"). */
  readonly ruGen: string;
  /** Russian prepositional phrase ("в …"). */
  readonly ruPrep: string;
  /** Plain 1-sentence scope description for non-astrologers. */
  readonly scope: BilingualText;
  /** Structural house category for context. */
  readonly kind: 'kendra_trikona' | 'kendra' | 'trikona' | 'wealth_effort' | 'dusthana';
}

export const HOUSE_PROFILES: Record<number, HousePlainProfile> = {
  1: {
    house: 1,
    title: { ru: 'личность, тело и жизненный путь', en: 'self, vitality, and life path' },
    ruGen: 'личности и самоощущения',
    ruPrep: 'личной самореализации и стиле жизни',
    scope: {
      ru: 'Самоощущение, природный темперамент, физический ресурс, внешнее проявление и общая стратегия того, как человек входит в новые ситуации.',
      en: 'Self-expression, natural temperament, physical vitality, outward presence, and how a person meets life head-on.',
    },
    kind: 'kendra_trikona',
  },
  2: {
    house: 2,
    title: { ru: 'ресурсы, семья и речь', en: 'resources, family, and speech' },
    ruGen: 'ресурсов, семьи и речи',
    ruPrep: 'материальной опоре, семейных ценностях и речи',
    scope: {
      ru: 'Личные накопления и устойчивость, родительская семья и базовые ценности, манера речи, вкус и отношение к материальной опоре.',
      en: 'Personal savings and security, family roots and core values, voice and speech, and how material stability is built.',
    },
    kind: 'wealth_effort',
  },
  3: {
    house: 3,
    title: { ru: 'инициатива, навыки и контакты', en: 'initiative, skills, and communication' },
    ruGen: 'собственных усилий, навыков и контактов',
    ruPrep: 'личной инициативе, общении и прикладных навыках',
    scope: {
      ru: 'Собственная предприимчивость, смелость первых шагов, прикладные навыки, общение, короткие поездки, братья, сёстры и ближний круг.',
      en: 'Self-effort, courage to initiate, practical skills, writing and communication, short journeys, siblings, and close peers.',
    },
    kind: 'wealth_effort',
  },
  4: {
    house: 4,
    title: { ru: 'дом, внутренний покой и корни', en: 'home, inner peace, and foundations' },
    ruGen: 'дома, корней и внутренней опоры',
    ruPrep: 'домашней среде, внутреннем покое и базовом образовании',
    scope: {
      ru: 'Ощущение эмоциональной безопасности, дом и недвижимость, связь с матерью и родом, базовое образование и внутренний тыл.',
      en: 'Emotional sanctuary, home and property, maternal roots, foundational education, and inner contentment.',
    },
    kind: 'kendra',
  },
  5: {
    house: 5,
    title: { ru: 'творчество, интеллект и дети', en: 'creativity, discernment, and children' },
    ruGen: 'творчества, знаний и детей',
    ruPrep: 'творческом выражении, обучении и воспитании',
    scope: {
      ru: 'Творческая самоотдача, глубина разума и советничества, увлечения, романтическая привязанность, дети и то, что человек создаёт от души.',
      en: 'Creative output, intellect and discernment, heartfelt interests, romance, children, and what one brings into the world.',
    },
    kind: 'trikona',
  },
  6: {
    house: 6,
    title: {
      ru: 'повседневные задачи, здоровье и преодоление',
      en: 'daily work, health, and resilience',
    },
    ruGen: 'повседневного труда, здоровья и преодоления трудностей',
    ruPrep: 'рабочем ритме, здоровье и решении сложных задач',
    scope: {
      ru: 'Рабочая дисциплина и сервис, забота о здоровье и привычках, умение разбираться со спорами, долгами и жизненными препятствиями.',
      en: 'Daily routine and service, health and habits, and the practical capacity to handle friction, debts, and obstacles.',
    },
    kind: 'dusthana',
  },
  7: {
    house: 7,
    title: { ru: 'партнёрство, брак и равные союзы', en: 'partnership, marriage, and alliances' },
    ruGen: 'брака, партнёрства и равных союзов',
    ruPrep: 'близких союзах, деловом партнёрстве и взаимодействии с людьми',
    scope: {
      ru: 'Брак и долгосрочные союзы, деловое партнёрство, договоры, умение выстраивать отношения «на равных» и обратная связь от внешнего мира.',
      en: 'Marriage and committed bonds, business partnerships, agreements, and how one meets others as equals.',
    },
    kind: 'kendra',
  },
  8: {
    house: 8,
    title: {
      ru: 'глубокие перемены, исследования и общие ресурсы',
      en: 'transformation, research, and shared resources',
    },
    ruGen: 'перемен, исследований и общих ресурсов',
    ruPrep: 'глубоких переменах, кризисной устойчивости и исследованиях',
    scope: {
      ru: 'Поворотные этапы и внутренняя перестройка, устойчивость в кризисах, глубокий исследовательский интерес, наследство и совместные финансы.',
      en: 'Turning points and renewal, steadiness through crises, deep research, inheritance, and shared financial ties.',
    },
    kind: 'dusthana',
  },
  9: {
    house: 9,
    title: {
      ru: 'мировоззрение, смысл и дальние горизонты',
      en: 'worldview, ethics, and broad horizons',
    },
    ruGen: 'мировоззрения, смыслов и наставничества',
    ruPrep: 'принципах, высшем образовании и дальних горизонтах',
    scope: {
      ru: 'Ценностный компас (дхарма), этика, высшее образование, наставники и отцовская линия, дальние поездки и ощущение опоры на большой смысл.',
      en: 'Ethical compass (dharma), philosophy, higher study, mentors and paternal lineage, long journeys, and sense of fortune.',
    },
    kind: 'trikona',
  },
  10: {
    house: 10,
    title: { ru: 'профессия, дело и общественный вклад', en: 'career, vocation, and public role' },
    ruGen: 'профессии, призвания и статуса',
    ruPrep: 'профессии, деле жизни и общественной роли',
    scope: {
      ru: 'Профессиональный путь, дело жизни, репутация, ответственность перед обществом и видимые плоды действий человека.',
      en: 'Career trajectory, vocation, public reputation, social responsibility, and the visible work one contributes to the world.',
    },
    kind: 'kendra',
  },
  11: {
    house: 11,
    title: { ru: 'плоды усилий, доходы и единомышленники', en: 'gains, goals, and communities' },
    ruGen: 'доходов, целей и круга единомышленников',
    ruPrep: 'достижении целей, доходах и широких социальных связях',
    scope: {
      ru: 'Доходы и отдача от вложенных усилий, долгосрочные цели и амбиции, дружеский круг, сообщества, старшие союзники и сетевые связи.',
      en: 'Gains and returns on effort, long-term aspirations, friendships, networks, and communities of shared interest.',
    },
    kind: 'wealth_effort',
  },
  12: {
    house: 12,
    title: {
      ru: 'уединение, завершение и дальние земли',
      en: 'solitude, release, and distant horizons',
    },
    ruGen: 'уединения, расходов и дальних земель',
    ruPrep: 'внутренней жизни, восстановлении сил и связи с дальними краями',
    scope: {
      ru: 'Потребность в тишине и восстановлении, расходы и благотворительность, жизнь за рубежом или вдали от корней, сны, созерцание и отпускание лишнего.',
      en: 'Solitude and rest, expenditure and generosity, foreign lands or distance from home, contemplation, and letting go.',
    },
    kind: 'dusthana',
  },
};

export interface YogaPlainProfile {
  readonly title: BilingualText;
  readonly plain: BilingualText;
  readonly priority: number;
}

/**
 * Plain-language descriptions for the classical yogas detected by @jyotish/rules.
 * Higher priority rises to the top of the Simple Mode overview (only 1-3 strongest are highlighted).
 */
export const YOGA_PLAIN: Record<string, YogaPlainProfile> = {
  'yoga.ruchaka': {
    title: { ru: 'Ручака-йога (сила Марса)', en: 'Ruchaka Yoga (strong Mars)' },
    plain: {
      ru: 'Сильный Марс в одном из опорных домов карты: традиция связывает это с решительностью, выдержкой в кризисе и способностью вести дела твёрдо.',
      en: 'A strong Mars in a foundational house: traditionally linked with decisiveness, steadiness under pressure, and active leadership.',
    },
    priority: 100,
  },
  'yoga.bhadra': {
    title: { ru: 'Бхадра-йога (сила Меркурия)', en: 'Bhadra Yoga (strong Mercury)' },
    plain: {
      ru: 'Сильный Меркурий в одном из опорных домов карты: классика связывает это с ясным аналитическим умом, выразительной речью и деловой гибкостью.',
      en: 'A strong Mercury in a foundational house: classically linked with clear analytical thinking, articulate speech, and practical agility.',
    },
    priority: 100,
  },
  'yoga.hamsa': {
    title: { ru: 'Хамса-йога (сила Юпитера)', en: 'Hamsa Yoga (strong Jupiter)' },
    plain: {
      ru: 'Сильный Юпитер в одном из опорных домов карты: традиция связывает это со зрелостью суждений, этической опорой, наставничеством и уважением.',
      en: 'A strong Jupiter in a foundational house: traditionally linked with mature judgment, ethical grounding, mentorship, and respect.',
    },
    priority: 100,
  },
  'yoga.malavya': {
    title: { ru: 'Малавья-йога (сила Венеры)', en: 'Malavya Yoga (strong Venus)' },
    plain: {
      ru: 'Сильная Венера в одном из опорных домов карты: классика связывает это с тонким вкусом, дипломатией, творческой гармонией и умением создавать уют.',
      en: 'A strong Venus in a foundational house: classically linked with refined taste, diplomacy, creative harmony, and relational grace.',
    },
    priority: 100,
  },
  'yoga.shasha': {
    title: { ru: 'Шаша-йога (сила Сатурна)', en: 'Shasha Yoga (strong Saturn)' },
    plain: {
      ru: 'Сильный Сатурн в одном из опорных домов карты: традиция связывает это с системной дисциплиной, выносливостью и прочным авторитетом, растущим со временем.',
      en: 'A strong Saturn in a foundational house: traditionally linked with disciplined governance, endurance, and authority that deepens over time.',
    },
    priority: 100,
  },
  'yoga.parivartana': {
    title: { ru: 'Взаимный обмен знаками (Паривартана)', en: 'Mutual Sign Exchange (Parivartana)' },
    plain: {
      ru: 'Две планеты стоят в знаках друг друга и работают в связке: в классике это одна из самых крепких конструкций, взаимно усиливающая оба дома.',
      en: 'Two planets occupy each other’s signs and act as a team: one of the strongest classical links, mutually reinforcing both areas of life.',
    },
    priority: 96,
  },
  'yoga.neecha_bhanga': {
    title: { ru: 'Компенсация слабости (Ничабханга)', en: 'Compensated Weakness (Neecha Bhanga)' },
    plain: {
      ru: 'Планета находится в непривычном для себя знаке, но поддержана сильной связью в карте: тема обычно даётся не сразу, а укрепляется через практику и зрелость.',
      en: 'A planet sits in a challenging sign yet receives structural support: its qualities tend to mature through experience rather than effortless habit.',
    },
    priority: 86,
  },
  'yoga.raja': {
    title: {
      ru: 'Сочетание роста и статуса (Раджа-йога)',
      en: 'Elevation Combination (Raja Yoga)',
    },
    plain: {
      ru: 'Связь между сферой действия (опорным домом) и сферой смысла/удачи: в классике указывает на потенциал роста, влияния и заметных результатов в свои периоды.',
      en: 'A link between a house of action and a house of purpose/fortune: classically points to growth, recognition, and visible milestones when activated.',
    },
    priority: 84,
  },
  'yoga.gajakesari': {
    title: { ru: 'Гаджакешари-йога (Луна и Юпитер)', en: 'Gajakesari Yoga (Moon & Jupiter)' },
    plain: {
      ru: 'Опорное расположение Юпитера относительно Луны: одна из самых известных классических связок, указывающая на масштаб мышления, доброжелательность и внутреннюю устойчивость.',
      en: 'Jupiter positioned strongly from the Moon: a well-known classical link associated with breadth of thought, goodwill, and emotional steadiness.',
    },
    priority: 82,
  },
  'yoga.dhana': {
    title: { ru: 'Сочетание ресурсов (Дхана-йога)', en: 'Resource Combination (Dhana Yoga)' },
    plain: {
      ru: 'Связь домов, отвечающих за накопления, отдачу от труда и удачу: в традиции рассматривается как поддержка материальной устойчивости в активные периоды.',
      en: 'A link between houses of resources, gains, and fortune: traditionally read as support for financial steadiness when its periods run.',
    },
    priority: 76,
  },
  'yoga.viparita_raja': {
    title: {
      ru: 'Подъём через преодоление (Випарита-Раджа)',
      en: 'Rise Through Resilience (Viparita Raja)',
    },
    plain: {
      ru: 'Особая перестановка в сложных домах карты: классика описывает её как умение извлекать силу из трудностей и выходить из кризисов в плюс.',
      en: 'A classical reversal among challenging houses: traditionally associated with turning setbacks into resilience and unexpected recovery.',
    },
    priority: 72,
  },
  'yoga.budhaditya': {
    title: { ru: 'Будхадитья-йога (Солнце и Меркурий)', en: 'Budhaditya Yoga (Sun & Mercury)' },
    plain: {
      ru: 'Соседство Солнца и Меркурия в одном знаке: частое сочетание живого ума, обучаемости и стремления ясно формулировать мысли.',
      en: 'Sun and Mercury sharing a sign: a common combination of quick comprehension, learning drive, and clear articulation.',
    },
    priority: 62,
  },
  'yoga.chandra_adhi': {
    title: { ru: 'Чандра-Адхи-йога (поддержка Луны)', en: 'Chandra Adhi Yoga (Lunar Support)' },
    plain: {
      ru: 'Благотворные планеты напротив Луны: традиция связывает это с дипломатичностью, надёжной поддержкой окружения и спокойным авторитетом.',
      en: 'Benefic planets positioned across from the Moon: traditionally linked with poise, supportive alliances, and calm authority.',
    },
    priority: 74,
  },
  'yoga.durudhara': {
    title: { ru: 'Дурундхара-йога (окружение Луны)', en: 'Durudhara Yoga (Flanked Moon)' },
    plain: {
      ru: 'По обе стороны от Луны стоят планеты: в классике это признак ресурсного, живого эмоционального фона и способности опираться на разные стороны опыта.',
      en: 'Planets flank both sides of the Moon: classically read as an engaged, well-supported emotional foundation.',
    },
    priority: 64,
  },
  'yoga.sunapha': {
    title: { ru: 'Сунапха-йога (опора после Луны)', en: 'Sunapha Yoga (Support Following Moon)' },
    plain: {
      ru: 'Планета в следующем знаке от Луны: традиция связывает это с самостоятельностью и умением постепенно выстраивать собственные ресурсы.',
      en: 'A planet in the sign following the Moon: traditionally associated with self-reliance and building one’s own footing.',
    },
    priority: 56,
  },
  'yoga.anapha': {
    title: { ru: 'Анапха-йога (опора перед Луной)', en: 'Anapha Yoga (Support Before Moon)' },
    plain: {
      ru: 'Планета в предыдущем знаке от Луны: классика связывает это с внутренним достоинством, уравновешенностью и вниманием к смыслу жизни.',
      en: 'A planet in the sign preceding the Moon: classically linked with composure, self-respect, and reflective depth.',
    },
    priority: 56,
  },
  'yoga.chandra_mangala': {
    title: { ru: 'Чандра-Мангала-йога (Луна и Марс)', en: 'Chandra-Mangala Yoga (Moon & Mars)' },
    plain: {
      ru: 'Связь Луны и Марса: в традиции указывает на эмоциональную решительность, практическую хватку и готовность действовать смело.',
      en: 'A link between Moon and Mars: traditionally associated with emotional drive, enterprise, and readiness to act boldly.',
    },
    priority: 60,
  },
  'yoga.guru_chandala': {
    title: { ru: 'Соединение Юпитера и Раху', en: 'Jupiter–Rahu Conjunction' },
    plain: {
      ru: 'Нестандартный взгляд на знания, убеждения и правила: в практике часто проявляется как скепсис к догмам и стремление проверять всё собственным опытом.',
      en: 'An unconventional lens on knowledge and beliefs: often expresses as questioning dogma and testing principles through direct experience.',
    },
    priority: 54,
  },
  'yoga.kemadruma': {
    title: { ru: 'Кемадрума-йога (уединённая Луна)', en: 'Kemadruma Yoga (Unflanked Moon)' },
    plain: {
      ru: 'В соседних с Луной знаках нет классических планет: без компенсирующих факторов традиция связывает это с острой потребностью в самостоятельности и внутренней опоре.',
      en: 'No classical planets flank the Moon: when uncancelled, tradition links this with self-reliance and learning to cultivate inner steadiness.',
    },
    priority: 48,
  },
  'yoga.d9_vargottama': {
    title: {
      ru: 'Варготтама (устойчивость в D-1 и D-9)',
      en: 'Vargottama (Consistency in D-1 & D-9)',
    },
    plain: {
      ru: 'Положение повторяется и в основной карте, и в Навамше: в традиции это знак цельности и ровного, устойчивого проявления темы.',
      en: 'The same sign holds in both D-1 and Navamsha: traditionally a marker of consistency, depth, and steady expression.',
    },
    priority: 66,
  },
  'yoga.d9_strength': {
    title: { ru: 'Усиление в Навамше (D-9)', en: 'Strength in Navamsha (D-9)' },
    plain: {
      ru: 'В дополнительной карте Навамши планета занимает сильный знак, что в классике добавляет зрелости и устойчивости её темам во второй половине жизни.',
      en: 'In the Navamsha chart this planet occupies a strong sign, classically supporting steadier results as life matures.',
    },
    priority: 52,
  },
  'yoga.sambandha_mutual_aspect': {
    title: { ru: 'Взаимный аспект планет', en: 'Mutual Planetary Aspect' },
    plain: {
      ru: 'Две планеты одновременно влияют друг на друга: темы их домов в жизни часто переплетаются и работают в диалоге.',
      en: 'Two planets aspect each other directly, weaving the themes of their houses into an ongoing dialogue.',
    },
    priority: 40,
  },
  'yoga.sambandha_tight_conjunction': {
    title: { ru: 'Тесное соединение планет', en: 'Close Planetary Conjunction' },
    plain: {
      ru: 'Планеты стоят рядом в пределах нескольких градусов, поэтому их качества и сферы ответственности почти всегда включаются вместе.',
      en: 'Standing within a few degrees of each other, these planets tend to activate their themes together.',
    },
    priority: 44,
  },
};
