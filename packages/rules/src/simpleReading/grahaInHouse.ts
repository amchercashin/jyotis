import type { CelestialBody } from '@jyotish/core';
import type { BilingualText } from './dictionaries.ts';

/**
 * 9 × 12 = 108 baseline plain-language descriptions of a graha placed in a whole-sign house.
 * Grounded in classical Jyotish karakatva × bhava principles (BPHS Ch. 3 & 11, Phaladeepika Ch. 8):
 * expresses the core motif without fatalism; actual emphasis depends on sign, dignity, and aspects.
 */
export const GRAHA_IN_HOUSE: Record<CelestialBody, Record<number, BilingualText>> = {
  Sun: {
    1: {
      ru: 'Солнце в 1-м доме акцентирует чувство собственного достоинства, самостоятельность и стремление действовать открыто, опираясь на личный авторитет.',
      en: 'The Sun in the 1st house emphasizes self-respect, independence, and a direct, self-authored presence.',
    },
    2: {
      ru: 'Солнце во 2-м доме связывает чувство значимости с семейными устоями, весомой речью и умением самостоятельно обеспечивать материальную устойчивость.',
      en: 'The Sun in the 2nd house links personal dignity with family heritage, authoritative speech, and self-built financial footing.',
    },
    3: {
      ru: 'Солнце в 3-м доме поддерживает личную инициативу, решительность и стремление добиваться результата собственными усилиями и заметной позицией.',
      en: 'The Sun in the 3rd house supports personal initiative, courage, and advancing through self-effort and clear communication.',
    },
    4: {
      ru: 'Солнце в 4-м доме обращает внимание к дому, корням и внутреннему достоинству: человеку важно ощущать опору в собственной семье и пространстве.',
      en: 'The Sun in the 4th house focuses vitality on home, heritage, and inner composure, valuing a solid personal foundation.',
    },
    5: {
      ru: 'Солнце в 5-м доме подчёркивает ясность ума, творческую самостоятельность и стремление к осмысленному авторству в идеях, обучении и воспитании.',
      en: 'The Sun in the 5th house highlights intellectual clarity, creative authorship, and pride in learning and mentoring.',
    },
    6: {
      ru: 'Солнце в 6-м доме традиционно связывают с высокой работоспособностью и готовностью прямо разбираться с трудностями, конкуренцией и сложными задачами.',
      en: 'The Sun in the 6th house is traditionally linked with resilience, steady work ethic, and meeting obstacles or competition head-on.',
    },
    7: {
      ru: 'Солнце в 7-м доме выводит тему лидерства в пространство партнёрства: в союзах особенно важны взаимное уважение, ясность ролей и равноправие.',
      en: 'The Sun in the 7th house brings leadership dynamics into partnerships, making mutual respect and clear boundaries essential.',
    },
    8: {
      ru: 'Солнце в 8-м доме направляет интерес к скрытым механизмам, исследованиям и глубоким переменам; сила здесь раскрывается через выдержку в непростых этапах.',
      en: 'The Sun in the 8th house turns attention toward research, hidden dynamics, and renewal, developing poise through major transitions.',
    },
    9: {
      ru: 'Солнце в 9-м доме связывает личную волю с убеждениями, этикой и стремлением к широкому кругозору; заметную роль часто играют наставники и принципы.',
      en: 'The Sun in the 9th house connects personal purpose with ethics, higher learning, and guiding principles or mentors.',
    },
    10: {
      ru: 'Солнце в 10-м доме считается сильным положением (дигбала): оно акцентирует профессиональную ответственность, стремление к заметному делу и признанию.',
      en: 'The Sun in the 10th house gains directional strength (digbala), highlighting career accountability, vocation, and public visibility.',
    },
    11: {
      ru: 'Солнце в 11-м доме направляет амбиции на долгосрочные цели, сообщества и результат: в классике это положение поддерживает влияние в кругу единомышленников.',
      en: 'The Sun in the 11th house channels ambition into long-term goals, networks, and visible gains through shared endeavors.',
    },
    12: {
      ru: 'Солнце в 12-м доме склоняет к работе «за кулисами», связям с дальними краями и потребности в уединении для восстановления внутреннего ресурса.',
      en: 'The Sun in the 12th house favors behind-the-scenes stewardship, distant or international ties, and periodic solitude to recharge.',
    },
  },
  Moon: {
    1: {
      ru: 'Луна в 1-м доме делает эмоциональный отклик, эмпатию и чуткость к атмосфере важной частью самого характера и контакта с людьми.',
      en: 'The Moon in the 1st house weaves emotional responsiveness, empathy, and sensitivity to atmosphere directly into personal presence.',
    },
    2: {
      ru: 'Луна во 2-м доме связывает душевный комфорт с семейным теплом, мягкостью речи и ощущением материальной защищённости.',
      en: 'The Moon in the 2nd house links emotional ease with family warmth, expressive speech, and tangible everyday security.',
    },
    3: {
      ru: 'Луна в 3-м доме придаёт уму любознательность, подвижность и интерес к общению, текстам, поездкам и живым впечатлениям.',
      en: 'The Moon in the 3rd house lends mental curiosity, adaptability, and engagement with communication, learning, and local movement.',
    },
    4: {
      ru: 'Луна в 4-м доме обладает направляющей силой (дигбала): особенно значимы тёплый дом, душевный покой, забота о близких и чувство надёжного тыла.',
      en: 'The Moon in the 4th house has directional strength (digbala), placing deep value on home sanctuary, care for loved ones, and inner peace.',
    },
    5: {
      ru: 'Луна в 5-м доме усиливает образное мышление, эмоциональную вовлечённость в творчество, обучение и тёплую привязанность к детям и любимым делам.',
      en: 'The Moon in the 5th house nurtures imaginative thought, heartfelt engagement in creative pursuits, and warm devotion to learning or children.',
    },
    6: {
      ru: 'Луна в 6-м доме обращает эмоциональное внимание на повседневный ритм, заботу о здоровье и помощь другим; важно беречь нервный ресурс в рутине.',
      en: 'The Moon in the 6th house tunes emotional focus toward daily care, service, and problem-solving, making restorative routines important.',
    },
    7: {
      ru: 'Луна в 7-м доме делает отклик партнёра и атмосферу в близких союзах ключевой опорой; усиливается чуткость к людям и дипломатичность.',
      en: 'The Moon in the 7th house makes relational harmony and emotional rapport central, encouraging attentiveness in close alliances.',
    },
    8: {
      ru: 'Луна в 8-м доме даёт глубокую восприимчивость и интуитивный интерес к психологии и скрытым сторонам жизни; полезны спокойные практики заземления.',
      en: 'The Moon in the 8th house brings intense perceptiveness and intuitive curiosity about hidden layers of life, benefiting from grounding habits.',
    },
    9: {
      ru: 'Луна в 9-м доме связывает душевное равновесие с поиском смысла, этической ясностью, обучением и вдохновляющими горизонтами.',
      en: 'The Moon in the 9th house ties emotional steadiness to meaning, ethical reflection, study, and broadening horizons.',
    },
    10: {
      ru: 'Луна в 10-м доме делает профессиональное дело эмоционально значимым: в работе важны живой отклик людей, польза обществу и осмысленная роль.',
      en: 'The Moon in the 10th house brings emotional investment into career, favoring public-facing, caring, or responsive vocations.',
    },
    11: {
      ru: 'Луна в 11-м доме тяготеет к тёплому кругу единомышленников и живым сообществам; эмоциональную поддержку часто дают друзья и общие цели.',
      en: 'The Moon in the 11th house draws nourishment from friendships, communities, and sharing aspirations with like-minded circles.',
    },
    12: {
      ru: 'Луна в 12-м доме усиливает богатое воображение, тонкую восприимчивость и потребность в тишине, уединении и регулярном внутреннем отдыхе.',
      en: 'The Moon in the 12th house deepens imagination and quiet sensitivity, making solitude, rest, and reflective space restorative.',
    },
  },
  Mars: {
    1: {
      ru: 'Марс в 1-м доме придаёт характеру энергию, прямоту и готовность действовать решительно; важно направлять этот напор в созидательные задачи.',
      en: 'Mars in the 1st house lends vitality, directness, and decisive drive, working best when channeled into constructive goals.',
    },
    2: {
      ru: 'Марс во 2-м доме даёт энергичное отношение к ресурсам и прямую, убедительную речь; в финансовых и семейных вопросах полезны выдержка и такт.',
      en: 'Mars in the 2nd house brings active drive toward material security and candid speech, benefiting from patience in family matters.',
    },
    3: {
      ru: 'Марс в 3-м доме считается сильным положением (упачая): оно поддерживает смелость, предприимчивость, выносливость и готовность осваивать сложные навыки.',
      en: 'Mars in the 3rd house is classically strong, supporting courage, enterprise, practical skill-building, and persistence.',
    },
    4: {
      ru: 'Марс в 4-м доме вносит высокую внутреннюю активность в вопросы дома и недвижимости; спокойную атмосферу помогает поддерживать физическая разрядка и порядок.',
      en: 'Mars in the 4th house brings strong drive into home and property matters, where active projects and clear structure foster calm.',
    },
    5: {
      ru: 'Марс в 5-м доме наделяет ум остротой, стратегическим азартом и страстью к выбранным идеям; хорошо работает в аналитике, спорте и проектах с вызовом.',
      en: 'Mars in the 5th house sharpens strategic thinking and passionate focus, suiting problem-solving, debate, and ambitious creative work.',
    },
    6: {
      ru: 'Марс в 6-м доме — классически продуктивное положение для борьбы с препятствиями: даёт выносливость, собранность в кризисе и силу доводить трудное до конца.',
      en: 'Mars in the 6th house is classically effective for overcoming obstacles, offering stamina, crisis readiness, and competitive grit.',
    },
    7: {
      ru: 'Марс в 7-м доме вносит страсть, динамику и прямолинейность в партнёрство; для устойчивых союзов особенно полезны умение договариваться и уважать темп другого.',
      en: 'Mars in the 7th house brings energy and candor to partnerships, thriving when paired with negotiation and respect for each other’s pace.',
    },
    8: {
      ru: 'Марс в 8-м доме концентрирует энергию на сложных исследованиях, кризисном управлении и глубокой выносливости; требует осторожности с лишним риском.',
      en: 'Mars in the 8th house focuses stamina on deep investigation, crisis management, and technical rigor, calling for measured risk-taking.',
    },
    9: {
      ru: 'Марс в 9-м доме даёт горячую приверженность принципам и готовность отстаивать свои убеждения действием; полезно сочетать твёрдость с открытостью к чужому опыту.',
      en: 'Mars in the 9th house fuels active commitment to convictions and exploration, balanced best by openness to differing perspectives.',
    },
    10: {
      ru: 'Марс в 10-м доме обретает направляющую силу (дигбала): акцентирует профессиональный напор, организаторскую энергию и стремление к ощутимым достижениям.',
      en: 'Mars in the 10th house gains directional strength (digbala), energizing professional drive, execution, and measurable achievement.',
    },
    11: {
      ru: 'Марс в 11-м доме направляет решительность на достижение амбициозных целей и практических плодов; в традиции это положение поддерживает деловой результат.',
      en: 'Mars in the 11th house directs determination toward ambitious targets and tangible gains, classically supporting entrepreneurial results.',
    },
    12: {
      ru: 'Марс в 12-м доме переводит энергию в закрытую, самостоятельную работу, исследования или дальние проекты; важно следить за режимом отдыха и расходами.',
      en: 'Mars in the 12th house channels drive into independent behind-the-scenes work or distant ventures, benefiting from steady rest and pacing.',
    },
  },
  Mercury: {
    1: {
      ru: 'Меркурий в 1-м доме получает направляющую силу (дигбала): акцентирует живой интеллект, любознательность, выразительную речь и гибкость в общении.',
      en: 'Mercury in the 1st house gains directional strength (digbala), highlighting quick intellect, curiosity, articulate speech, and adaptability.',
    },
    2: {
      ru: 'Меркурий во 2-м доме поддерживает точную, убедительную речь, склонность к учёту и разумному обращению с ресурсами, ценностями и знаниями.',
      en: 'Mercury in the 2nd house supports clear, persuasive speech, financial literacy, and thoughtful stewardship of resources.',
    },
    3: {
      ru: 'Меркурий в 3-м доме усиливает прикладной ум, интерес к письму, переговорам, обучению новым инструментам и широкому обмену информацией.',
      en: 'Mercury in the 3rd house strengthens applied intellect, writing, negotiation, learning new skills, and active information exchange.',
    },
    4: {
      ru: 'Меркурий в 4-м доме связывает внутренний комфорт с учёбой, книгами, осмысленными беседами и порядком в домашней и интеллектуальной среде.',
      en: 'Mercury in the 4th house links inner ease with learning, thoughtful dialogue, and an organized home and intellectual environment.',
    },
    5: {
      ru: 'Меркурий в 5-м доме подчёркивает аналитические способности, изобретательность, интерес к обучению и умение находить изящные решения сложных задач.',
      en: 'Mercury in the 5th house accents analytical discernment, inventiveness, study, and finding clear solutions to complex problems.',
    },
    6: {
      ru: 'Меркурий в 6-м доме хорошо раскрывается в точной работе, разборе деталей, диагностике и умении спокойно распутывать спорные или сложные ситуации.',
      en: 'Mercury in the 6th house excels at detailed analysis, diagnostics, methodical problem-solving, and navigating disputes calmly.',
    },
    7: {
      ru: 'Меркурий в 7-м доме выводит диалог и интеллектуальный обмен в центр партнёрства: в союзах и делах особенно важны взаимопонимание и живое обсуждение.',
      en: 'Mercury in the 7th house places conversation and mental rapport at the heart of partnerships, supporting negotiation and shared ideas.',
    },
    8: {
      ru: 'Меркурий в 8-м доме склоняет к глубокому исследованию, поиску скрытых закономерностей и вдумчивой работе со сложными, нетривиальными темами.',
      en: 'Mercury in the 8th house favors deep research, uncovering underlying patterns, and methodical inquiry into intricate subjects.',
    },
    9: {
      ru: 'Меркурий в 9-м доме соединяет аналитический ум с интересом к философии, высшему знанию, преподаванию и сопоставлению разных культур и систем.',
      en: 'Mercury in the 9th house pairs analytical curiosity with philosophy, higher study, teaching, and comparing diverse systems of thought.',
    },
    10: {
      ru: 'Меркурий в 10-м доме направляет способности к анализу, слову и координации прямо в профессию — классически поддерживает интеллектуальные и управленческие роли.',
      en: 'Mercury in the 10th house channels analysis, communication, and coordination directly into vocation, supporting advisory and knowledge work.',
    },
    11: {
      ru: 'Меркурий в 11-м доме связывает цели и доходы с обменом знаниями, технологиями, деловыми контактами и интеллектуальным кругом общения.',
      en: 'Mercury in the 11th house connects goals and gains with knowledge exchange, commerce, networks, and stimulating peer circles.',
    },
    12: {
      ru: 'Меркурий в 12-м доме даёт склонность к уединённой интеллектуальной работе, образному мышлению, изучению дальних культур и осмыслению тонких тем.',
      en: 'Mercury in the 12th house supports quiet solitary study, imaginative synthesis, cross-cultural learning, and reflective writing.',
    },
  },
  Jupiter: {
    1: {
      ru: 'Юпитер в 1-м доме имеет направляющую силу (дигбала): традиционно считается одной из самых защитных опор, дающих широту взгляда, доброжелательность и уважение.',
      en: 'Jupiter in the 1st house holds directional strength (digbala), classically seen as a protective pillar fostering breadth of mind and goodwill.',
    },
    2: {
      ru: 'Юпитер во 2-м доме поддерживает взвешенную, убедительную речь, уважение к семейным ценностям и постепенное, надёжное укрепление ресурсов.',
      en: 'Jupiter in the 2nd house supports thoughtful speech, respect for family ethics, and steady, principled growth of resources.',
    },
    3: {
      ru: 'Юпитер в 3-м доме привносит осмысленность и этику в собственные усилия, обучение, письмо и взаимодействие с близким кругом.',
      en: 'Jupiter in the 3rd house brings thoughtfulness and ethical tone to self-effort, writing, learning, and sibling or peer bonds.',
    },
    4: {
      ru: 'Юпитер в 4-м доме традиционно поддерживает внутренний покой, тёплую домашнюю опору, глубокое образование и стремление к гармоничной среде.',
      en: 'Jupiter in the 4th house traditionally supports inner peace, a generous home atmosphere, solid education, and grounded contentment.',
    },
    5: {
      ru: 'Юпитер в 5-м доме акцентирует мудрость, вкус к глубокому обучению, наставничеству, творческому осмыслению и заботливую связь с детьми и учениками.',
      en: 'Jupiter in the 5th house emphasizes discernment, deep study, mentorship, creative insight, and warm guidance toward children or students.',
    },
    6: {
      ru: 'Юпитер в 6-м доме помогает разрешать сложные ситуации дипломатично и через знание; в повседневном труде часто проявляется мотив служения и помощи.',
      en: 'Jupiter in the 6th house favors resolving friction through wisdom and fair counsel, often linking daily work with service.',
    },
    7: {
      ru: 'Юпитер в 7-м доме ориентирует партнёрство на уважение, общие ценности и взаимный рост; в классике это положение поддерживает прочные и осмысленные союзы.',
      en: 'Jupiter in the 7th house orients partnerships toward mutual respect, shared ethics, and growth, classically supporting steady alliances.',
    },
    8: {
      ru: 'Юпитер в 8-м доме даёт защитную выдержку в период перемен и глубокий интерес к философии, исследованиям и смыслу сложных жизненных переходов.',
      en: 'Jupiter in the 8th house offers steady perspective during transitions and deep curiosity for philosophy, research, and inner renewal.',
    },
    9: {
      ru: 'Юпитер в 9-м доме находится в своей естественной сфере: усиливает интерес к этике, мировоззрению, высшему образованию, наставничеству и дальним горизонтам.',
      en: 'Jupiter in the 9th house occupies its natural domain, highlighting ethics, philosophy, higher learning, mentorship, and broad horizons.',
    },
    10: {
      ru: 'Юпитер в 10-м доме связывает профессию с наставничеством, экспертизой, этической репутацией и стремлением делать работу с понятной пользой для людей.',
      en: 'Jupiter in the 10th house links vocation with expertise, teaching, ethical reputation, and meaningful contribution to society.',
    },
    11: {
      ru: 'Юпитер в 11-м доме — классически благоприятная опора для долгосрочных целей, плодов труда и круга зрелых, доброжелательных единомышленников.',
      en: 'Jupiter in the 11th house is a classic support for long-term goals, steady gains, and friendships built on shared values.',
    },
    12: {
      ru: 'Юпитер в 12-м доме обращает интерес к созерцанию, внутреннему смыслу, благотворительности и широкому взгляду, выходящему за пределы привычной среды.',
      en: 'Jupiter in the 12th house draws attention to contemplation, generosity, inner meaning, and horizons beyond familiar boundaries.',
    },
  },
  Venus: {
    1: {
      ru: 'Венера в 1-м доме придаёт манере общения мягкость, вкус, дипломатичность и стремление вносить гармонию и эстетику в окружающее пространство.',
      en: 'Venus in the 1st house lends poise, aesthetic sensibility, tact, and a natural inclination toward harmony in personal presence.',
    },
    2: {
      ru: 'Венера во 2-м доме традиционно поддерживает приятную, убедительную речь, тонкий вкус, внимание к уюту и устойчивое отношение к материальным ресурсам.',
      en: 'Venus in the 2nd house traditionally supports gracious speech, refined taste, appreciation of comfort, and steady resourcefulness.',
    },
    3: {
      ru: 'Венера в 3-м доме соединяет личную инициативу с художественным вкусом, дипломатией, выразительным словом и интересом к творческим ремёслам.',
      en: 'Venus in the 3rd house blends personal initiative with artistic taste, diplomacy, expressive communication, and creative craft.',
    },
    4: {
      ru: 'Венера в 4-м доме обладает направляющей силой (дигбала): особенно ценит красоту и уют дома, эмоциональный комфорт, музыку, дизайн и тёплые семейные связи.',
      en: 'Venus in the 4th house has directional strength (digbala), cherishing an inviting home, sensory comfort, aesthetics, and warm roots.',
    },
    5: {
      ru: 'Венера в 5-м доме усиливает творческое вдохновение, эстетическое чутьё, романтичность и радость от созидания, искусства и живого обмена чувствами.',
      en: 'Venus in the 5th house enriches creative inspiration, aesthetic discernment, warmth in romance, and joy in artistic expression.',
    },
    6: {
      ru: 'Венера в 6-м доме помогает сглаживать острые углы в повседневных делах и спорах, но напоминает о важности баланса между заботой о других и собой.',
      en: 'Venus in the 6th house brings tact to daily work and mediation, while inviting balance between accommodating others and self-care.',
    },
    7: {
      ru: 'Венера в 7-м доме обращает особое внимание к партнёрству, согласию и красоте отношений; тема равного, гармоничного союза занимает заметное место в жизни.',
      en: 'Venus in the 7th house highlights partnership, reciprocity, and relational grace, making harmonious alliances a central theme.',
    },
    8: {
      ru: 'Венера в 8-м доме придаёт чувствам глубину и верность, а также часто связывает эстетические или финансовые темы с совместными ресурсами и внутренним обновлением.',
      en: 'Venus in the 8th house deepens emotional loyalty and links aesthetic or material themes with shared resources and inner renewal.',
    },
    9: {
      ru: 'Венера в 9-м доме соединяет чувство прекрасного с мировоззрением, культурой, путешествиями и стремлением к гармоничной, этичной картине мира.',
      en: 'Venus in the 9th house pairs appreciation of beauty with culture, philosophy, travel, and a harmonious worldview.',
    },
    10: {
      ru: 'Венера в 10-м доме привносит в профессию дипломатию, вкус, умение располагать к себе людей и интерес к созидательным, культурным или клиентским задачам.',
      en: 'Venus in the 10th house brings diplomacy, aesthetic flair, and relational ease into career, favoring creative or collaborative roles.',
    },
    11: {
      ru: 'Венера в 11-м доме поддерживает тёплый круг общения, плодотворные союзы и удовлетворение от результатов, особенно когда работа связана с людьми или вкусом.',
      en: 'Venus in the 11th house supports warm friendships, fruitful alliances, and rewarding gains through social or creative pursuits.',
    },
    12: {
      ru: 'Венера в 12-м доме в классике чувствует себя свободно: ценит тонкий отдых, искусство, воображение, щедрость и вдохновение вдали от повседневной суеты.',
      en: 'Venus in the 12th house is classically comfortable, valuing restorative quiet, art, imagination, generosity, and distant horizons.',
    },
  },
  Saturn: {
    1: {
      ru: 'Сатурн в 1-м доме формирует сдержанный, серьёзный и выносливый склад: человек часто взрослеет рано и строит опору на дисциплине и проверенных фактах.',
      en: 'Saturn in the 1st house shapes a composed, serious, and resilient temperament, building confidence through discipline and time-tested work.',
    },
    2: {
      ru: 'Сатурн во 2-м доме склоняет к взвешенной, немногословной речи и осторожному, системному накоплению ресурсов с расчётом на прочный запас.',
      en: 'Saturn in the 2nd house favors measured speech and cautious, steady accumulation of resources built for long-term security.',
    },
    3: {
      ru: 'Сатурн в 3-м доме — классически сильное положение для упорства: результаты приходят не рывком, а за счёт методичной настойчивости и отточенных навыков.',
      en: 'Saturn in the 3rd house is classically strong for perseverance, yielding results through steady persistence and well-honed skills.',
    },
    4: {
      ru: 'Сатурн в 4-м доме наделяет чувством ответственности за дом и близких; внутренний покой здесь укрепляется через порядок, надёжность и зрелые границы.',
      en: 'Saturn in the 4th house brings conscientious care for home and foundations, where order and clear boundaries cultivate lasting peace.',
    },
    5: {
      ru: 'Сатурн в 5-м доме делает мышление основательным, дисциплинированным и глубоким; творчество и обучение раскрываются через системный труд, а не спешку.',
      en: 'Saturn in the 5th house lends methodical depth to thought and learning, favoring craftsmanship and careful reflection over haste.',
    },
    6: {
      ru: 'Сатурн в 6-м доме традиционно считается сильной защитой: даёт редкую выносливость в повседневном труде и терпение, позволяющее пересилить долгие препятствия.',
      en: 'Saturn in the 6th house is classically a strong anchor, conferring endurance in daily work and patience to outlast persistent hurdles.',
    },
    7: {
      ru: 'Сатурн в 7-м доме получает направляющую силу (дигбала): ориентирует на зрелые, ответственные и долгосрочные союзы, где надёжность важнее внешней эффектности.',
      en: 'Saturn in the 7th house gains directional strength (digbala), favoring mature, accountable, long-term partnerships built on reliability.',
    },
    8: {
      ru: 'Сатурн в 8-м доме в традиции связывают со стойкостью и долгим запасом прочности: учит спокойно проходить глубокие перемены и не спешить с выводами.',
      en: 'Saturn in the 8th house is traditionally linked with longevity and staying power, teaching calm persistence through deep transitions.',
    },
    9: {
      ru: 'Сатурн в 9-м доме формирует серьёзное, проверенное опытом мировоззрение: принципы и убеждения складываются постепенно, без склонности к слепой доверчивости.',
      en: 'Saturn in the 9th house builds a serious, experience-tested worldview where ethics and convictions mature steadily over time.',
    },
    10: {
      ru: 'Сатурн в 10-м доме акцентирует профессиональный долг, системность и поэтапный рост статуса: прочный авторитет складывается через многолетнюю последовательность.',
      en: 'Saturn in the 10th house emphasizes vocational duty, structural responsibility, and lasting status earned through consistent effort.',
    },
    11: {
      ru: 'Сатурн в 11-м доме — классически продуктивное положение: крупные цели и устойчивые доходы выстраиваются не быстро, но на прочной и долгой основе.',
      en: 'Saturn in the 11th house is classically productive, building durable gains, goals, and dependable alliances on a long-term footing.',
    },
    12: {
      ru: 'Сатурн в 12-м доме располагает к вдумчивой самостоятельной работе, умеренности и спокойному уединению; полезно выстраивать бережный режим сна и отдыха.',
      en: 'Saturn in the 12th house favors quiet, focused solitary work and moderation, rewarding steady habits around rest and recovery.',
    },
  },
  Rahu: {
    1: {
      ru: 'Раху в 1-м доме усиливает стремление к индивидуальности, нестандартному образу и поиску собственного, непохожего на шаблоны жизненного пути.',
      en: 'Rahu in the 1st house heightens individuality, curiosity for new roles, and the drive to carve out a distinctive personal path.',
    },
    2: {
      ru: 'Раху во 2-м доме акцентирует нестандартный подход к ресурсам, речи и семейным традициям — часто через освоение новых источников дохода или языков.',
      en: 'Rahu in the 2nd house brings an unconventional approach to resources, speech, or family patterns, often exploring novel income avenues.',
    },
    3: {
      ru: 'Раху в 3-м доме традиционно считается сильным положением: добавляет смелости, изобретательности в коммуникациях и готовности пробовать непривычные форматы.',
      en: 'Rahu in the 3rd house is classically well-placed, adding boldness, inventive communication, and appetite for unfamiliar ventures.',
    },
    4: {
      ru: 'Раху в 4-м доме притягивает к переменам в домашней среде, переездам или поиску своего особого понимания уюта и корней.',
      en: 'Rahu in the 4th house stirs curiosity around home, relocation, or defining one’s own unconventional sense of belonging.',
    },
    5: {
      ru: 'Раху в 5-м доме усиливает оригинальность мышления, тягу к смелым творческим экспериментам и нестандартным способам обучения.',
      en: 'Rahu in the 5th house fuels original thinking, bold creative experimentation, and unconventional paths of study.',
    },
    6: {
      ru: 'Раху в 6-м доме классически помогает находить нестандартные выходы из сложных задач и конкурентных ситуаций благодаря гибкости и изобретательности.',
      en: 'Rahu in the 6th house classically aids inventive problem-solving, helping outmaneuver obstacles through adaptability.',
    },
    7: {
      ru: 'Раху в 7-м доме привлекает к ярким, нестандартным или межкультурным союзам; в партнёрстве важно отличать живой интерес от завышенных ожиданий.',
      en: 'Rahu in the 7th house draws toward distinctive, dynamic, or cross-cultural partnerships, rewarding realism alongside fascination.',
    },
    8: {
      ru: 'Раху в 8-м доме усиливает интерес к глубоким тайнам, исследованиям, сложным технологиям и переломным этапам; полезно сохранять трезвую меру риска.',
      en: 'Rahu in the 8th house intensifies curiosity for deep research, complex systems, and transformation, calling for grounded risk judgment.',
    },
    9: {
      ru: 'Раху в 9-м доме подталкивает проверять готовые убеждения на практике, интересоваться разными культурами и выстраивать собственное мировоззрение.',
      en: 'Rahu in the 9th house encourages questioning received assumptions, exploring diverse cultures, and forging a personal philosophy.',
    },
    10: {
      ru: 'Раху в 10-м доме — сильный маркер профессиональных амбиций, интереса к заметной роли, новым индустриям и нестандартному карьерному росту.',
      en: 'Rahu in the 10th house signals strong career ambition, attraction to emerging fields, public visibility, and unconventional advancement.',
    },
    11: {
      ru: 'Раху в 11-м доме в традиции считается одним из самых результативных положений для масштабных целей, широких связей и амбициозных проектов.',
      en: 'Rahu in the 11th house is classically regarded as strong for ambitious goals, wide networks, and large-scale material aspirations.',
    },
    12: {
      ru: 'Раху в 12-м доме притягивает к дальним странам, международной среде, воображению и нетривиальным духовным или исследовательским поискам.',
      en: 'Rahu in the 12th house draws toward foreign lands, international work, vivid imagination, and unconventional inner inquiry.',
    },
  },
  Ketu: {
    1: {
      ru: 'Кету в 1-м доме придаёт характеру внутреннюю независимость, проницательность и спокойное равнодушие к внешней мишуре и чужим ярлыкам.',
      en: 'Ketu in the 1st house lends inner independence, quiet perceptiveness, and detachment from external labels or surface approval.',
    },
    2: {
      ru: 'Кету во 2-м доме склоняет к лаконичной, точной речи и сдержанному отношению к накоплениям — акцент смещается с внешнего блеска на суть ценностей.',
      en: 'Ketu in the 2nd house favors concise, pointed speech and a restrained stance toward possessions, focusing on essential values.',
    },
    3: {
      ru: 'Кету в 3-м доме даёт сосредоточенность на отточенных, самостоятельных навыках и спокойную решимость действовать без лишнего шума.',
      en: 'Ketu in the 3rd house supports focused, self-contained craftsmanship and quiet resolve to act without fanfare.',
    },
    4: {
      ru: 'Кету в 4-м доме обращает поиск опоры внутрь: внешнее место жительства менее важно, чем ощущение внутренней тишины и свободы.',
      en: 'Ketu in the 4th house turns the search for sanctuary inward, valuing inner stillness over purely external surroundings.',
    },
    5: {
      ru: 'Кету в 5-м доме усиливает интуитивную проницательность, глубину анализа и интерес к тонким, исследовательским или духовным системам знания.',
      en: 'Ketu in the 5th house sharpens intuitive discernment, deep analysis, and attraction to subtle, philosophical, or investigative study.',
    },
    6: {
      ru: 'Кету в 6-м доме классически помогает трезво и без суеты справляться с препятствиями, опираясь на внутреннюю собранность и точность.',
      en: 'Ketu in the 6th house classically aids composed, surgical handling of obstacles through focus and detachment from drama.',
    },
    7: {
      ru: 'Кету в 7-м доме делает человека избирательным в союзах: поверхностные связи мало интересны, важнее подлинное уважение и личное пространство.',
      en: 'Ketu in the 7th house brings selectivity to partnerships, valuing authenticity and personal space over superficial ties.',
    },
    8: {
      ru: 'Кету в 8-м доме глубоко усиливает исследовательское чутьё, интерес к первопричинам и способность сохранять ясность в сложные моменты перемен.',
      en: 'Ketu in the 8th house deepens investigative intuition, focus on root causes, and clarity during periods of profound change.',
    },
    9: {
      ru: 'Кету в 9-м доме склоняет к самостоятельному, неформальному поиску смысла и глубокому осмыслению этических и философских вопросов.',
      en: 'Ketu in the 9th house inclines toward an independent, inward search for meaning and reflective inquiry into ethics and philosophy.',
    },
    10: {
      ru: 'Кету в 10-м доме смещает фокус в профессии с внешней гонки за статусом на мастерство, точность дела и внутреннюю осмысленность работы.',
      en: 'Ketu in the 10th house shifts vocational focus from pure status-chasing toward mastery, precision, and meaningful craft.',
    },
    11: {
      ru: 'Кету в 11-м доме делает круг общения избирательным: вместо большого количества связей ценятся редкие, но по-настоящему близкие по духу люди.',
      en: 'Ketu in the 11th house makes social circles selective, favoring a few deeply aligned connections over broad crowds.',
    },
    12: {
      ru: 'Кету в 12-м доме находится в созвучной ему сфере: усиливает тягу к тишине, созерцанию, глубокому восстановлению и внутреннему осмыслению опыта.',
      en: 'Ketu in the 12th house sits in a resonant domain, deepening affinity for quiet reflection, contemplation, and inner synthesis.',
    },
  },
};
