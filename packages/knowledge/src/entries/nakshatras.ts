import type { KnowledgeEntry } from '../types.ts';

interface NakshatraSeed {
  readonly index: number;
  readonly ru: string;
  readonly en: string;
  readonly iast: string;
  readonly devanagari: string;
  readonly lordRu: string;
  readonly lordEn: string;
  readonly deityRu: string;
  readonly deityEn: string;
  readonly symbolRu: string;
  readonly symbolEn: string;
  readonly themeRu: string;
  readonly themeEn: string;
}

const NAKSHATRA_SEEDS: readonly NakshatraSeed[] = [
  { index: 0, ru: 'Ашвини', en: 'Ashwini', iast: 'Aśvinī', devanagari: 'अश्विनी', lordRu: 'Кету', lordEn: 'Ketu', deityRu: 'Ашвини Кумары', deityEn: 'Ashwini Kumaras', symbolRu: 'голова коня', symbolEn: 'horse head', themeRu: 'быстрый старт, целительство, первопроходчество, импульс обновления', themeEn: 'swift initiation, healing, pioneering momentum, vitality' },
  { index: 1, ru: 'Бхарани', en: 'Bharani', iast: 'Bharaṇī', devanagari: 'भरणी', lordRu: 'Венера', lordEn: 'Venus', deityRu: 'Яма', deityEn: 'Yama', symbolRu: 'йони (лоно)', symbolEn: 'yoni (womb)', themeRu: 'вынашивание и трансформация, ответственность, умение удерживать напряжение', themeEn: 'bearing and transformation, restraint, creative depth, accountability' },
  { index: 2, ru: 'Криттика', en: 'Krittika', iast: 'Kṛttikā', devanagari: 'कृत्तिका', lordRu: 'Солнце', lordEn: 'Sun', deityRu: 'Агни', deityEn: 'Agni', symbolRu: 'бритва / пламя', symbolEn: 'razor / flame', themeRu: 'очищение огнём, отсечение лишнего, прямота, острота суждений и защита', themeEn: 'purifying fire, sharp discernment, cutting away excess, protective courage' },
  { index: 3, ru: 'Рохини', en: 'Rohini', iast: 'Rohiṇī', devanagari: 'रोहिणी', lordRu: 'Луна', lordEn: 'Moon', deityRu: 'Брахма / Праджапати', deityEn: 'Brahma / Prajapati', symbolRu: 'колесница / бык', symbolEn: 'chariot / ox', themeRu: 'рост, плодородие, эстетика, притягательность, созидание и достаток', themeEn: 'growth, fertility, beauty, artistic magnetism, material abundance' },
  { index: 4, ru: 'Мригашира', en: 'Mrigashira', iast: 'Mṛgaśirā', devanagari: 'मृगशिरा', lordRu: 'Марс', lordEn: 'Mars', deityRu: 'Сома', deityEn: 'Soma', symbolRu: 'голова оленя', symbolEn: 'deer head', themeRu: 'любознательный поиск, тонкое чутьё, путешествия, исследование нового', themeEn: 'curious seeking, gentle perception, exploration, intellectual quest' },
  { index: 5, ru: 'Ардра', en: 'Ardra', iast: 'Ārdrā', devanagari: 'आर्द्रा', lordRu: 'Раху', lordEn: 'Rahu', deityRu: 'Рудра', deityEn: 'Rudra', symbolRu: 'слеза / алмаз', symbolEn: 'teardrop / diamond', themeRu: 'буря, обновляющая воздух; глубина анализа, прорыв через кризис и ясность', themeEn: 'clearing storm, intense analysis, emotional breakthrough, renewal' },
  { index: 6, ru: 'Пунарвасу', en: 'Punarvasu', iast: 'Punarvasu', devanagari: 'पुनर्वसु', lordRu: 'Юпитер', lordEn: 'Jupiter', deityRu: 'Адити', deityEn: 'Aditi', symbolRu: 'колчан со стрелами', symbolEn: 'quiver of arrows', themeRu: 'возвращение света, восстановление ресурсов, широта души и оптимизм', themeEn: 'return of light, resilience, replenishment, generous perspective' },
  { index: 7, ru: 'Пушья', en: 'Pushya', iast: 'Puṣya', devanagari: 'पुष्य', lordRu: 'Сатурн', lordEn: 'Saturn', deityRu: 'Брихаспати', deityEn: 'Brihaspati', symbolRu: 'вымя / цветок лотоса', symbolEn: 'cow udder / lotus', themeRu: 'питание, наставничество, прочная опора, созревание и забота о других', themeEn: 'nourishment, wise counsel, steady support, spiritual and material flourishing' },
  { index: 8, ru: 'Ашлеша', en: 'Ashlesha', iast: 'Āśleṣā', devanagari: 'आश्लेषा', lordRu: 'Меркурий', lordEn: 'Mercury', deityRu: 'Наги (Сарпы)', deityEn: 'Nagas (Serpents)', symbolRu: 'свернувшаяся змея', symbolEn: 'coiled serpent', themeRu: 'глубокая психология, проницательность, стратегия, умение считывать скрытое', themeEn: 'penetrating psychology, keen strategy, intuition, uncovering hidden motives' },
  { index: 9, ru: 'Магха', en: 'Magha', iast: 'Maghā', devanagari: 'मघा', lordRu: 'Кету', lordEn: 'Ketu', deityRu: 'Питры (Предки)', deityEn: 'Pitris (Ancestors)', symbolRu: 'царский трон', symbolEn: 'royal throne', themeRu: 'достоинство, связь с родом и традицией, масштаб и природный авторитет', themeEn: 'dignity, ancestral heritage, leadership, natural authority' },
  { index: 10, ru: 'Пурва Пхалгуни', en: 'Purva Phalguni', iast: 'Pūrva Phalgunī', devanagari: 'पूर्व फाल्गुनी', lordRu: 'Венера', lordEn: 'Venus', deityRu: 'Бхага', deityEn: 'Bhaga', symbolRu: 'гамак / ложе', symbolEn: 'hammock / couch', themeRu: 'радость жизни, творчество, харизма, отдых, союз и наслаждение плодами', themeEn: 'creative joy, charisma, leisure, affection, enjoying life’s fruits' },
  { index: 11, ru: 'Уттара Пхалгуни', en: 'Uttara Phalguni', iast: 'Uttara Phalgunī', devanagari: 'उत्तर फाल्गुनी', lordRu: 'Солнце', lordEn: 'Sun', deityRu: 'Арьяман', deityEn: 'Aryaman', symbolRu: 'опора ложа', symbolEn: 'back legs of a cot', themeRu: 'надёжные союзы, договоры, покровительство, системное служение и верность слову', themeEn: 'reliable alliances, patronage, fairness, organized service, honoring commitments' },
  { index: 12, ru: 'Хаста', en: 'Hasta', iast: 'Hasta', devanagari: 'हस्त', lordRu: 'Луна', lordEn: 'Moon', deityRu: 'Савитар', deityEn: 'Savitar', symbolRu: 'ладонь / рука', symbolEn: 'open hand', themeRu: 'мастерство, ремесло, ловкость, практическая точность и умение воплощать идеи', themeEn: 'craftsmanship, dexterity, practical skill, bringing concepts into tangible form' },
  { index: 13, ru: 'Читра', en: 'Chitra', iast: 'Citrā', devanagari: 'चित्रा', lordRu: 'Марс', lordEn: 'Mars', deityRu: 'Тваштар (Вишвакарма)', deityEn: 'Tvashtar (Vishwakarma)', symbolRu: 'сияющая жемчужина', symbolEn: 'bright jewel', themeRu: 'архитектура формы, дизайн, яркость, точность деталей и созидательная амбиция', themeEn: 'design, architecture, brilliance, craftsmanship, creative ambition' },
  { index: 14, ru: 'Свати', en: 'Swati', iast: 'Svātī', devanagari: 'स्वाती', lordRu: 'Раху', lordEn: 'Rahu', deityRu: 'Ваю', deityEn: 'Vayu', symbolRu: 'росток на ветру', symbolEn: 'young shoot in wind', themeRu: 'свобода, гибкость, дипломатия, самостоятельность, торговля и адаптивность', themeEn: 'independence, flexibility, diplomacy, commerce, graceful adaptability' },
  { index: 15, ru: 'Вишакха', en: 'Vishakha', iast: 'Viśākhā', devanagari: 'विशाखा', lordRu: 'Юпитер', lordEn: 'Jupiter', deityRu: 'Индра и Агни', deityEn: 'Indra & Agni', symbolRu: 'триумфальная арка', symbolEn: 'triumphal archway', themeRu: 'целеустремлённость, долгий фокус на большой цели, амбиция и прорыв', themeEn: 'single-minded focus, long-range ambition, determination, breakthrough' },
  { index: 16, ru: 'Анурадха', en: 'Anuradha', iast: 'Anurādhā', devanagari: 'अनुराधा', lordRu: 'Сатурн', lordEn: 'Saturn', deityRu: 'Митра', deityEn: 'Mitra', symbolRu: 'лотос / посох', symbolEn: 'lotus / staff', themeRu: 'дружба, преданность, умение собирать команды, глубокая верность и баланс', themeEn: 'friendship, devotion, team-building, resilience, quiet harmony' },
  { index: 17, ru: 'Джйештха', en: 'Jyeshtha', iast: 'Jyeṣṭhā', devanagari: 'ज्येष्ठा', lordRu: 'Меркурий', lordEn: 'Mercury', deityRu: 'Индра', deityEn: 'Indra', symbolRu: 'зонт / талисман', symbolEn: 'umbrella / talisman', themeRu: 'старшинство, ответственность за других, лидерство в кризисе, защитный ум', themeEn: 'seniority, crisis leadership, protective responsibility, strategic mind' },
  { index: 18, ru: 'Мула', en: 'Mula', iast: 'Mūla', devanagari: 'मूल', lordRu: 'Кету', lordEn: 'Ketu', deityRu: 'Ниррити', deityEn: 'Nirriti', symbolRu: 'связка корней', symbolEn: 'tied roots', themeRu: 'докапывание до первопричины, радикальная честность, освобождение от иллюзий', themeEn: 'reaching the root cause, radical inquiry, uprooting illusions, research' },
  { index: 19, ru: 'Пурва Ашадха', en: 'Purva Ashadha', iast: 'Pūrvāṣāḍhā', devanagari: 'पूर्वाषाढा', lordRu: 'Венера', lordEn: 'Venus', deityRu: 'Апас (Воды)', deityEn: 'Apas (Waters)', symbolRu: 'веер / бивень', symbolEn: 'fan / tusk', themeRu: 'непобедимая убеждённость, вдохновляющая речь, очищение и стремление к победе', themeEn: 'invincible conviction, persuasive inspiration, revitalization, early victory' },
  { index: 20, ru: 'Уттара Ашадха', en: 'Uttara Ashadha', iast: 'Uttarāṣāḍhā', devanagari: 'उत्तराषाढा', lordRu: 'Солнце', lordEn: 'Sun', deityRu: 'Вишведевы', deityEn: 'Vishwedevas', symbolRu: 'бивень слона', symbolEn: 'elephant tusk', themeRu: 'устойчивая итоговая победа, принципиальность, служение общему благу и опора', themeEn: 'lasting victory, integrity, universal principles, steadfast achievement' },
  { index: 21, ru: 'Шравана', en: 'Shravana', iast: 'Śravaṇa', devanagari: 'श्रवण', lordRu: 'Луна', lordEn: 'Moon', deityRu: 'Вишну', deityEn: 'Vishnu', symbolRu: 'ухо / три шага', symbolEn: 'ear / three footprints', themeRu: 'искусство слушать и учиться, передача знания, организация и внимание к смыслам', themeEn: 'deep listening, learning, transmission of wisdom, organizational grace' },
  { index: 22, ru: 'Дхаништха', en: 'Dhanishta', iast: 'Dhaniṣṭhā', devanagari: 'धनिष्ठा', lordRu: 'Марс', lordEn: 'Mars', deityRu: 'Восемь Васу', deityEn: 'Eight Vasus', symbolRu: 'барабан (мриданга)', symbolEn: 'drum (mridanga)', themeRu: 'ритм, ресурсность, музыкальность, координация больших проектов и достаток', themeEn: 'rhythm, resourcefulness, timing, coordination of wealth and groups' },
  { index: 23, ru: 'Шатабхиша', en: 'Shatabhisha', iast: 'Śatabhiṣā', devanagari: 'शतभिषा', lordRu: 'Раху', lordEn: 'Rahu', deityRu: 'Варуна', deityEn: 'Varuna', symbolRu: 'пустой круг («100 целителей»)', symbolEn: 'empty circle ("100 healers")', themeRu: 'независимый ум, системное исцеление, наука, тайны и защита границ', themeEn: 'independent intellect, systemic healing, science, secrecy, clear boundaries' },
  { index: 24, ru: 'Пурва Бхадрапада', en: 'Purva Bhadrapada', iast: 'Pūrva Bhādrapadā', devanagari: 'पूर्व भाद्रपदा', lordRu: 'Юпитер', lordEn: 'Jupiter', deityRu: 'Аджа Экапада', deityEn: 'Aja Ekapada', symbolRu: 'меч / передние ножки ложа', symbolEn: 'sword / front legs of cot', themeRu: 'огонь идеализма, глубокий перелом взглядов, парадоксальная мудрость и аскеза', themeEn: 'fierce idealism, transformative vision, depth of conviction, austerity' },
  { index: 25, ru: 'Уттара Бхадрапада', en: 'Uttara Bhadrapada', iast: 'Uttara Bhādrapadā', devanagari: 'उत्तर भाद्रपदा', lordRu: 'Сатурн', lordEn: 'Saturn', deityRu: 'Ахир Будхнья', deityEn: 'Ahir Budhnya', symbolRu: 'задние ножки ложа / змей глубин', symbolEn: 'back legs of cot / deep waters', themeRu: 'спокойная глубина, выдержка, сострадание, зрелая мудрость и фундамент', themeEn: 'calm depth, restraint, compassion, mature wisdom, stable foundations' },
  { index: 26, ru: 'Ревати', en: 'Revati', iast: 'Revatī', devanagari: 'रेवती', lordRu: 'Меркурий', lordEn: 'Mercury', deityRu: 'Пушан', deityEn: 'Pushan', symbolRu: 'рыба / барабан', symbolEn: 'fish / drum', themeRu: 'бережное завершение циклов, сопровождение в пути, воображение и сочувствие', themeEn: 'gentle completion, safe passage, empathy, imagination, nurturing guidance' },
];

// Muhurta Chintamani 2.2–8 groups by name (sometimes by deity).
// The source includes Abhijit in 2.6. Longitude calculations use 27 equal divisions.
const GROUPS = [
  { verse: '2', ids: [3, 11, 20, 25], ru: 'устойчивые (дхрува)', en: 'fixed (dhruva)' },
  { verse: '3', ids: [6, 14, 21, 22, 23], ru: 'подвижные (чара)', en: 'movable (chara)' },
  { verse: '4', ids: [1, 9, 10, 19, 24], ru: 'грозные (угра)', en: 'fierce (ugra)' },
  { verse: '5', ids: [2, 15], ru: 'смешанные (мишра)', en: 'mixed (mishra)' },
  { verse: '6', ids: [0, 7, 12], ru: 'быстрые (кшипра)', en: 'swift (kshipra)' },
  { verse: '7', ids: [4, 13, 16, 26], ru: 'мягкие (мриду)', en: 'gentle (mridu)' },
  { verse: '8', ids: [5, 8, 17, 18], ru: 'острые (тикшна)', en: 'sharp (tikshna)' },
];

export const NAKSHATRA_ENTRIES: readonly KnowledgeEntry[] = NAKSHATRA_SEEDS.map((n) => {
  const group = GROUPS.find((g) => g.ids.includes(n.index))!;
  return {
    id: `nakshatra.${n.index}`,
    kind: 'nakshatra',
    category: 'nakshatras',
    level: 'intermediate',
    reliability: 'school_commentary',
    title: { ru: `${n.ru} (№${n.index + 1})`, en: `${n.en} (#${n.index + 1})` },
    sanskrit: { ru: n.ru, en: n.en, iast: n.iast, devanagari: n.devanagari },
    shortDef: {
      ru: `Управитель Вимшоттари — ${n.lordRu}. Божество — ${n.deityRu}. Для выбора времени «Мухурта Чинтамани» относит эту накшатру к группе «${group.ru}».`,
      en: `Vimshottari ruler — ${n.lordEn}. Deity — ${n.deityEn}. For choosing a time, Muhurta Chintamani places this nakshatra in the ${group.en} group.`,
    },
    details: {
      ru: `В традиции толкования символ накшатры — ${n.symbolRu}. С ней связывают такие темы, как ${n.themeRu}. Это отдельный слой толкования. Календарная группа описывает характер занятий и не оценивает человека.`,
      en: `The traditional symbol is ${n.symbolEn}. Interpretive themes include ${n.themeEn}. The calendar group refers to activities and makes no judgment about a person.`,
    },
    sources: [
      {
        treatiseId: 'muhurta_chintamani', edition: 'sa-wikisource', chapter: 2, verses: group.verse,
        note: {
          ru: `Группа для выбора времени — ${group.ru}. В перечне встречаются имена божеств вместо названий накшатр.`,
          en: `Electional group — ${group.en}. The list sometimes uses deity names for nakshatras.`,
        },
      },
      {
        treatiseId: 'bphs', edition: 'sa-wikisource', chapter: 46, verses: '12-13', contextOnly: true,
        note: { ru: 'Порядок управителей Вимшоттари.', en: 'Sequence of Vimshottari lords.' },
      },
    ],
    relatedIds: ['concept.nakshatra', 'concept.nakshatra_lord', 'concept.pada', 'panchanga.overview'],
    aliases: [n.ru, n.en, n.iast, n.lordRu, n.lordEn, n.symbolRu, n.symbolEn, n.themeRu, n.themeEn, group.ru, group.en],
  };
});
