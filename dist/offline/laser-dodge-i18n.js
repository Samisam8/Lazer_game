/* ============================================================================
 *  LASER DODGE & DASH — language (Arabic / English)
 *  One saved key, laserdash.lang.v1, drives every canvas text. Static labels
 *  come from the dictionary; labels with numbers use the rules below.
 *  English stays the source text, so a missing entry is still readable.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var KEY = 'laserdash.lang.v1';
  var GameScene = LDD.GameScene;
  var current = 'en';

  var DICT = {
    // menu
    'LASER': 'ليزر',
    'DODGE & DASH': 'دودج آند داش',
    'One thumb. A highway of lasers.': 'إصبع واحد. طريق من الليزر.',
    'LEVELS': 'المراحل',
    'CONTINUE': 'متابعة',
    'ENDLESS': 'بلا نهاية',
    'SURVIVE': 'انجُ',
    'DAILY': 'اليومي',
    'ONE RUN': 'محاولة واحدة',
    'HANGAR': 'المرآب',
    'SHIPS': 'المركبات',
    'BEST': 'الأفضل',
    'COINS': 'العملات',
    'STARS': 'النجوم',
    'DRAG TO FLY  \u00B7  AUTO-FIRE ON': 'اسحب للطيران  \u00B7  الرمي التلقائي شغال',
    'DRAG TO FLY  \u00B7  AUTO-FIRE OFF': 'اسحب للطيران  \u00B7  الرمي التلقائي طافي',
    'RETURN': 'رجوع',
    'HANGAR & SHIPS': 'المرآب والمركبات',
    'SHOWROOM': 'المعرض',
    // hangar / dock
    'FLEET': 'الأسطول',
    'UPGRADES': 'التطويرات',
    '/ UPGRADES': '/ التطويرات',
    'EQUIPPED': 'مجهّزة',
    'TAP TO EQUIP': 'اضغط للتجهيز',
    'TIER': 'المستوى',
    'FIREPOWER': 'قوة النار',
    'SPEED': 'السرعة',
    'MAGNET': 'المغناطيس',
    'UNLOCK SHIP': 'فتح المركبة',
    'EQUIP SHIP': 'تجهيز المركبة',
    'MAXED & EQUIPPED': 'مطوّرة ومجهّزة',
    'UPGRADE ALL': 'طوّر الكل',
    'ALL MAXED': 'الكل مطوّر',
    'TAP A LINE TO BUY ONE LEVEL': 'اضغط على خط باش تشري مستوى',
    'WATCH AD TO UNLOCK': 'شوف إعلان باش تفتح',
    'TAP TO USE': 'اضغط للاستعمال',
    'BOSS REWARD': 'مكافأة الزعيم',
    'MAX': 'أقصى',
    'FREE': 'مجاناً',
    // settings
    'SETTINGS': 'الإعدادات',
    'CLOSE': 'إغلاق',
    'CONTROL MODE': 'طريقة التحكم',
    'AUTO-FIRE': 'الرمي التلقائي',
    'SCREEN SHAKE': 'اهتزاز الشاشة',
    'SOUND FX': 'الصوت',
    'LANGUAGE': 'اللغة',
    'VOLUME': 'مستوى الصوت',
    'CLEAR PROGRESS': 'مسح التقدّم',
    'PERFORMANCE': 'إضاءة وجزيئات',
    'LIGHT': 'خفيف',
    'NORMAL': 'عادي',
    'REDUCE FLASHING': 'تقليل الوميض',
    'REVIVE': 'أحيي المركبة',
    'REVIVED': 'تم الإحياء',
    'SHARE SCORE': 'شارك نتيجتك',
    'COPIED ✓': 'تنسخ ✓',
    'I reached stage {n} in Laser Dodge & Dash with {score} points! Can you beat me?': 'وصلت للمرحلة {n} فـ Laser Dodge & Dash بـ {score} نقطة! تقدر تفوتني؟',
    'I reached wave {n} in Laser Dodge & Dash with {score} points! Can you beat me?': 'وصلت للموجة {n} فـ Laser Dodge & Dash بـ {score} نقطة! تقدر تفوتني؟',
    'RELATIVE': 'نسبي',
    'ON SHIP': 'على المركبة',
    'ON': 'شغال',
    'OFF': 'طافي',
    'ARABIC': 'العربية',
    'ENGLISH': 'الإنجليزية',
    'TAP AGAIN': 'اضغط مرة أخرى',
    'ERASED': 'تم المسح',
    // pause
    'PAUSED': 'متوقف',
    'RESUME': 'متابعة',
    'RESTART': 'إعادة المرحلة',
    'MAP': 'الخريطة',
    'MAIN MENU': 'القائمة',
    'TAP TO RESUME': 'اضغط للمتابعة',
    'DRONE': 'الدرون',
    'Wingman drone': 'مرافق السفينة',
    'UNLOCK AFTER GALAXY 2': 'يتفتح بعد المجرة 2',
    // weekly challenge
    'WEEKLY': 'الأسبوعي',
    'WEEKLY CHALLENGE': 'تحدي الأسبوع',
    'PLAY WEEKLY': 'العب تحدي الأسبوع',
    'LOCAL LEADERBOARD': 'ترتيب جهازك',
    'THIS DEVICE': 'على جهازك فقط',
    'YOUR BEST': 'أفضل نتيجتك',
    'WEEKLY BEST': 'أفضل نتيجة أسبوعية',
    'NEW WEEKLY BEST': 'أفضل نتيجة أسبوعية جديدة',
    'WEEK': 'الأسبوع',
    '{n} DAYS LEFT': 'باقي {n} أيام',
    '1 DAY LEFT': 'باقي يوم',
    'NO SCORES YET': 'ما كاينش نتائج بعد',
    'SHARE': 'شارك',
    'PURE RUN': 'جولة خالصة',
    'SWARM SURGE': 'موج الأسراب',
    'LASER STORM': 'عاصفة الليزر',
    'ORB RUSH': 'مطاردة الكرات',
    'CRAZY NIGHT': 'ليلة مجنونة',
    'DOUBLE SPEED': 'سرعة مضاعفة',
    'NO DASH': 'بلا اندفاع',
    'INFERNO': 'جحيم ناري',
    'CRAZY \u00D71.5': 'مجنونة \u00D71.5',
    'FAST ENEMIES \u00B7 FAST SHOTS \u00B7 SHORT TIMER': 'أعداء سريعين \u00B7 طلقات سريعة \u00B7 وقت أقصر',
    'FIRE ENEMIES \u00B7 FLAMING SHOTS': 'أعداء ناريين \u00B7 طلقات لهب',
    'DASH AND BOMB OFFLINE': 'الاندفاع والبومب معطّلين',
    'WARNING \u00B7 REWARD \u00D71.5': 'تحذير \u00B7 المكافأة \u00D71.5',
    'BOMB OFF': 'البومب طافي',
    'BOSS RUSH': 'اندفاع الزعماء',
    'ONE BOSS \u00B7 30 SECONDS': 'زعيم واحد \u00B7 30 ثانية',
    'LOCKED UNTIL FIRST BOSS': 'مقفول \u00B7 اغلب أول زعيم',
    'BEAT YOUR FIRST BOSS TO UNLOCK': 'اغلب أول زعيم باش يتفتح',
    'SELECT BOSS': 'اختر زعيم',
    'BOSS DOWN!': 'الزعيم سقط!',
    'TIME LEFT': 'الوقت المتبقي',
    'DAMAGE': 'الضرر',
    'NEW BEST!': 'أفضل نتيجة!',
    'BOSSES': 'الزعماء',
    'OVERDRIVE': 'أوفردرايف',
    'OVERDRIVE!': 'أوفردرايف!',
    'ASSIST': 'مساعد',
    'ASSIST MODE': 'وضع المساعدة',
    'EASIER VERSION OF THIS LEVEL': 'نسخة أسهل من هاد المرحلة',
    'ACTIVATE': 'تفعيل',
    'LATER': 'من بعد',
    'ASSIST OFFERS': 'عروض المساعدة',
    'GHOST': 'الشبح',
    'GHOST BEATEN': 'غلبْت الشبح',
    'GHOST WON': 'الشبح ربح',
    'No ghost yet \u2014 set your mark': 'مازال ما كاينش شبح \u2014 سجّل رقمك',
    'LEGENDARY SHIP': 'المركبة الأسطورية',
    'THIS MONTH ONLY': 'هاد الشهر فقط',
    'DAYS LEFT': 'يوم باقي',
    'UNLOCK': 'افتح',
    'Not available now': 'ماشي متاح دابا',
    '+10% COINS IN RUNS': '+10% عملات فالجولات',
    'HIDDEN STAR': 'النجمة السرية',
    'CLEAR WITHOUT TAKING A HIT': 'سلّم بلا ما تضرب',
    'FAST CLEAR': 'سلّم بسرعة',
    'COLLECT EVERY SHARD': 'اجمع كل الشظايا',
    'FINISH WITH': 'سلّم وباقي',
    'SECONDS LEFT': 'ثانية',
    'MENU': 'القائمة',
    'SHIP XP': 'خبرة المركبة',
    'LV': 'المستوى',
    'COLOR': 'اللون',
    'WEAPON': 'السلاح',
    'COLOR \u00B7 LV2': 'اللون \u00B7 مستوى 2',
    'LV 2 COLOR': 'مستوى 2 لون جديد',
    'LV 3 +150 COINS': 'مستوى 3 +150 عملة',
    'LV 4 WEAPON': 'مستوى 4 سلاح خفيف',
    'LV 5 +300 COINS': 'مستوى 5 +300 عملة',
    'COLOR 1 \u00B7 DEFAULT': 'لون 1 \u00B7 عادي',
    'COLOR 2 \u00B7 ALT': 'لون 2 \u00B7 بديل',
    'LIGHT WEAPON': 'سلاح خفيف',
    'MAX LEVEL': 'أقصى مستوى',
    'SOUND  ON': 'الصوت شغال',
    'SOUND  OFF': 'الصوت طافي',
    'CLEAR': 'مسح',
    // hud
    'WARNING': 'تحذير',
    'BOSS APPROACHING': 'الزعيم قادم',
    'GET READY': 'استعد',
    'SCORE': 'النقاط',
    'PLAYER HEALTH': 'صحة اللاعب',
    'LIVES': 'الأرواح',
    'SHIELD': 'الدرع',
    'DASH': 'اندفاع',
    'FIRE': 'رمي',
    'BOSS': 'الزعيم',
    'WAVE': 'الموجة',
    'TIME': 'الوقت',
    'KILLS': 'القتلات',
    'COMBO': 'كومبو',
    'MISSION OBJECTIVE': 'هدف المهمة',
    'PAUSE': 'إيقاف',
    // map
    'GALAXY': 'المجرة',
    'LEVEL': 'المرحلة',
    'BACK': 'رجوع',
    'TAP A NODE TO LAUNCH': 'اضغط على مرحلة للانطلاق',
    'LOCKED': 'مقفولة',
    'THE LIGHTWAY': 'الطريق المضيء',
    'PLAY': 'العب',
    // galaxy names
    'ORION GATE': 'بوابة أوريون',
    'CYGNUS VEIL': 'حجاب الدجاجة',
    'ANDROMEDA RIFT': 'صدع أندروميدا',
    'SIRIUS BURN': 'حريق سيريوس',
    'VEGA DRIFT': 'انجراف النسر الواقع',
    'LYRA HALO': 'هالة القيثارة',
    'TAURUS MAW': 'فم الثور',
    'DRACO COIL': 'لولب التنين',
    'PHOENIX CORE': 'قلب العنقاء',
    "QUEEN'S ABYSS": 'هاوية الملكة',
    // galaxy map titles
    'GALAXY 1 \u00B7 ORION GATE': 'المجرة 1 · بوابة أوريون',
    'GALAXY 2 \u00B7 CYGNUS VEIL': 'المجرة 2 · حجاب الدجاجة',
    'GALAXY 3 \u00B7 ANDROMEDA RIFT': 'المجرة 3 · صدع أندروميدا',
    'GALAXY 4 \u00B7 SIRIUS BURN': 'المجرة 4 · حريق سيريوس',
    'GALAXY 5 \u00B7 VEGA DRIFT': 'المجرة 5 · انجراف النسر الواقع',
    'GALAXY 6 \u00B7 LYRA HALO': 'المجرة 6 · هالة القيثارة',
    'GALAXY 7 \u00B7 TAURUS MAW': 'المجرة 7 · فم الثور',
    'GALAXY 8 \u00B7 DRACO COIL': 'المجرة 8 · لولب التنين',
    'GALAXY 9 \u00B7 PHOENIX CORE': 'المجرة 9 · قلب العنقاء',
    "GALAXY 10 \u00B7 QUEEN'S ABYSS": 'المجرة 10 · هاوية الملكة',
    // galaxy one-line descriptions
    'Where every pilot starts.': 'هنا يبدأ كل طيار.',
    'A dust cloud full of guns.': 'سحابة غبار مليئة بالمدافع.',
    'The old galaxy is torn open.': 'المجرة القديمة ممزّقة.',
    'Blue sun, hot lanes.': 'شمس زرقاء ومسارات حارة.',
    'Aliens ride the current.': 'الفضائيون يركبون التيار.',
    'A ring of dead ships.': 'حلقة من السفن الميتة.',
    'The maw eats fleets.': 'الفم يبتلع الأساطيل.',
    'The coil tightens.': 'اللولب يضيق.',
    'Born again in fire.': 'وُلد من جديد في النار.',
    'The last light dies here.': 'آخر ضوء يموت هنا.',
    // tower names
    'STEPPED ELECTROMAGNETIC RINGS TOWER': 'برج الحلقات الكهرومغناطيسية المتدرجة',
    'CRYSTAL PRISM SPIRAL TOWER': 'برج اللولب البلوري',
    'ORBITAL SPACE ELEVATOR SPIRE': 'برج مصعد الفضاء المداري',
    'VORTEX GRAVITY SPIRAL': 'لولب الجاذبية الدوّار',
    'SOLAR PLASMA CONDUIT': 'قناة البلازما الشمسية',
    'CYBER CIRCUIT MATRIX': 'مصفوفة الدوائر السيبرانية',
    'ASTEROID CHAIN ASCENSION': 'سلسلة الكويكبات الصاعدة',
    'QUANTUM WORMHOLE RINGS': 'حلقات الثقب الدودي الكمّي',
    'CONSTELLATION STARLIGHT HELIX': 'حلزون ضوء النجوم',
    'PLASMA RAILGUN ACCELERATOR': 'مسرّع مدفع البلازما',
    // upgrade cards between levels
    'CHOOSE AN UPGRADE': 'اختار ترقية',
    'PICK ONE CARD \u00B7 IT LASTS FOR THE WHOLE RUN': 'اضغط على بطاقة \u00B7 كتبقى للجولة كاملة',
    'RUN CARDS': 'بطاقات الجولة',
    'SKIP': 'تخطي',
    'RAPID FIRE': 'نيران سريعة',
    'Shots 12% faster': 'الطلقات أسرع بـ12%',
    'HEAVY SHOTS': 'طلقات ثقيلة',
    '+15% damage': 'ضرر +15%',
    'EXTRA HULL': 'هيكل إضافي',
    '+20 max shield': 'درع أقصى +20',
    'AFTERBURNER': 'شعلة خلفية',
    'Ship 10% faster': 'المركبة أسرع بـ10%',
    'EXTRA PLATING': 'تدريع إضافي',
    'Blocks one hit each level': 'كيحجب ضربة فكل مرحلة',
    'SALVAGE': 'إنقاذ',
    '+20% coins': 'عملات +20%',
    'SECOND WIND': 'نفس ثاني',
    'Survive one fatal hit': 'تنجا من ضربة قاتلة وحدة',
    'MAGNET COIL': 'ملف مغناطيسي',
    'Pulls orbs from farther': 'كيجذب الكرات من بعيد',
    'CHRONO FIELD': 'حقل زمني',
    'Enemies 7% slower': 'الأعداء أبطأ بـ7%',
    'TWIN CANNON': 'مدفع مزدوج',
    'Fire two shots': 'رمي طلقتين',
    'NEON SHIPYARD': 'نيون شيب يارد',
    'TACTICAL BAY': 'الرصيف التكتيكي',
    'MY FLEET': 'أسطولي',
    'EQUIP': 'تجهيز',
    'ADD SUPPORT': 'دعم إضافي',
    'UNLOCK AT STAGE': 'يتفتح فالمرحلة',
    'VS EQUIPPED': 'مقارنة بالمركّبة',
    'BUY': 'شري',
    'READY': 'واجدة',
    'NOT ENOUGH COINS': 'ما عندكش عملات كافيين',
    'UPGRADE': 'طوّر',
    'UPGRADED': 'تطوّرت',
    'UNLOCKED': 'مفتوحة',
    'Faster shots': 'طلقات أسرع',
    'More armour': 'درع أقوى',
    'Faster ship': 'مركبة أسرع',
    'FRENCH': 'الفرنسية',
    'SPANISH': 'الإسبانية',
    'VIBRATION': 'الاهتزاز',
    'RETRY': 'إعادة',
    'NEXT': 'التالي',
    'STAGE': 'المرحلة',
    'GAME OVER': 'انتهت الجولة',
    'LEVEL CLEAR': 'المرحلة مكتملة',
    'SHIP DOWN': 'المركبة طاحت',
    'OUT OF TIME': 'الوقت سالى',
    'CAMPAIGN COMPLETE': 'الحملة كاملة',
    'DOUBLE COINS ×2': 'ضاعف العملات ×2',
    'DOUBLED ✓': 'تمت المضاعفة ✓',
    'BEST': 'الأفضل'
  };

  // French and Spanish: the new card texts plus the language names. Every
  // other label falls back to the English source, as before.
  var DICT_FR = {
    'WARNING': 'ALERTE',
    'BOSS APPROACHING': 'BOSS EN APPROCHE',
    'GET READY': 'PRÊT ?',
    'CHOOSE AN UPGRADE': 'CHOISIS UNE AMÉLIORATION',
    'PICK ONE CARD \u00B7 IT LASTS FOR THE WHOLE RUN': 'TOUCHE UNE CARTE \u00B7 POUR TOUTE LA PARTIE',
    'RUN CARDS': 'CARTES DE LA PARTIE',
    'SKIP': 'PASSER',
    'RAPID FIRE': 'TIR RAPIDE',
    'Shots 12% faster': 'Tirs 12% plus rapides',
    'HEAVY SHOTS': 'TIRS LOURDS',
    '+15% damage': 'Dégâts +15%',
    'EXTRA HULL': 'COQUE EN PLUS',
    '+20 max shield': 'Bouclier max +20',
    'AFTERBURNER': 'POSTCOMBUSTION',
    'Ship 10% faster': 'Vaisseau 10% plus rapide',
    'EXTRA PLATING': 'BLINDAGE',
    'Blocks one hit each level': 'Bloque un coup par niveau',
    'SALVAGE': 'RÉCUPÉRATION',
    '+20% coins': 'Pièces +20%',
    'SECOND WIND': 'SECOND SOUFFLE',
    'Survive one fatal hit': 'Survis à un coup fatal',
    'MAGNET COIL': 'BOBINE AIMANT',
    'Pulls orbs from farther': 'Attire les orbes de plus loin',
    'CHRONO FIELD': 'CHAMP CHRONO',
    'Enemies 7% slower': 'Ennemis 7% plus lents',
    'TWIN CANNON': 'CANON DOUBLE',
    'Fire two shots': 'Tire deux balles',
    'THE LIGHTWAY': 'LA VOIE LUMINEUSE',
    'PLAY': 'JOUER',
    'NEON SHIPYARD': 'CHANTIER NÉON',
    'TACTICAL BAY': 'BAIE TACTIQUE',
    'MY FLEET': 'MA FLOTTE',
    'UPGRADES': 'AMÉLIORATIONS',
    'SHOWROOM': 'VITRINE',
    'EQUIP': 'ÉQUIPER',
    'EQUIPPED': 'ÉQUIPÉ',
    'ADD SUPPORT': 'SOUTIEN',
    'UNLOCK AT STAGE': 'DÉBLOQUÉ AU NIVEAU',
    'VS EQUIPPED': 'VS ÉQUIPÉE',
    'BUY': 'ACHETER',
    'READY': 'PRÊTE',
    'NOT ENOUGH COINS': 'PAS ASSEZ DE PIÈCES',
    'UPGRADE': 'AMÉLIORER',
    'UPGRADE ALL': 'TOUT AMÉLIORER',
    'UPGRADED': 'AMÉLIORÉ',
    'ALL MAXED': 'TOUT EST MAX',
    'MAX': 'MAX',
    'COINS': 'PIÈCES',
    'TIER': 'PALIER',
    'SPEED': 'VITESSE',
    'FIREPOWER': 'PUISSANCE DE FEU',
    'SHIELD': 'BOUCLIER',
    'LOCKED': 'VERROUILLÉ',
    'UNLOCKED': 'DÉBLOQUÉ',
    'Faster shots': 'Tirs plus rapides',
    'More armour': 'Blindage renforcé',
    'Faster ship': 'Vaisseau plus rapide',
    'ENGLISH': 'ANGLAIS',
    'ARABIC': 'ARABE',
    'FRENCH': 'FRANÇAIS',
    'SPANISH': 'ESPAGNOL',
    'VIBRATION': 'VIBRATION',
    'RETRY': 'RÉESSAYER',
    'NEXT': 'SUIVANT',
    'STAGE': 'NIVEAU',
    'GAME OVER': 'PARTIE TERMINÉE',
    'LEVEL CLEAR': 'NIVEAU RÉUSSI',
    'SHIP DOWN': 'VAISSEAU DÉTRUIT',
    'OUT OF TIME': 'TEMPS ÉCOULÉ',
    'CAMPAIGN COMPLETE': 'CAMPAGNE TERMINÉE',
    'DOUBLE COINS ×2': 'DOUBLER LES PIÈCES ×2',
    'DOUBLED ✓': 'PIÈCES DOUBLÉES ✓',
    'MENU': 'MENU',
    'BEST': 'MEILLEUR',
    'SCORE': 'SCORE',
    'ENDLESS': 'INFINI',
    'PERFORMANCE': 'PERFORMANCE',
    'LIGHT': 'LÉGER',
    'NORMAL': 'NORMAL',
    'REDUCE FLASHING': 'RÉDUIRE LES FLASHES',
    'REVIVE': 'RÉANIMER',
    'REVIVED': 'RÉANIMÉ',
    'SHARE SCORE': 'PARTAGER LE SCORE',
    'COPIED ✓': 'COPIÉ ✓',
    'I reached stage {n} in Laser Dodge & Dash with {score} points! Can you beat me?': "J'ai atteint le niveau {n} dans Laser Dodge & Dash avec {score} points ! Tu peux faire mieux ?",
    'I reached wave {n} in Laser Dodge & Dash with {score} points! Can you beat me?': "J'ai atteint la vague {n} dans Laser Dodge & Dash avec {score} points ! Tu peux faire mieux ?",
    'DRONE': 'DRONE',
    'Wingman drone': 'Drone ailier',
    'UNLOCK AFTER GALAXY 2': 'DÉBLOQUÉ APRÈS LA GALAXIE 2',
    'WEEKLY': 'HEBDO',
    'WEEKLY CHALLENGE': 'DÉFI DE LA SEMAINE',
    'PLAY WEEKLY': 'JOUER LE DÉFI',
    'LOCAL LEADERBOARD': 'CLASSEMENT LOCAL',
    'THIS DEVICE': 'SUR CET APPAREIL',
    'YOUR BEST': 'TON MEILLEUR',
    'WEEKLY BEST': 'MEILLEUR HEBDO',
    'NEW WEEKLY BEST': 'NOUVEAU RECORD HEBDO',
    'WEEK': 'SEMAINE',
    '{n} DAYS LEFT': '{n} JOURS RESTANTS',
    '1 DAY LEFT': '1 JOUR RESTANT',
    'NO SCORES YET': 'AUCUN SCORE POUR LE MOMENT',
    'SHARE': 'PARTAGER',
    'PURE RUN': 'COURSE PURE',
    'SWARM SURGE': 'RUÉE D\'ESSAIM',
    'LASER STORM': 'TEMPÊTE LASER',
    'ORB RUSH': 'RUÉE D\'ORBES',
    'CRAZY NIGHT': 'NUIT FOLLE',
    'DOUBLE SPEED': 'VITESSE DOUBLE',
    'NO DASH': 'SANS RUÉE',
    'INFERNO': 'INFERNO',
    'CRAZY \u00D71.5': 'FOLIE \u00D71.5',
    'FAST ENEMIES \u00B7 FAST SHOTS \u00B7 SHORT TIMER': 'ENNEMIS RAPIDES \u00B7 TIRS RAPIDES \u00B7 TEMPS COURT',
    'FIRE ENEMIES \u00B7 FLAMING SHOTS': 'ENNEMIS DE FEU \u00B7 TIRS ENFLAMMÉS',
    'DASH AND BOMB OFFLINE': 'RUÉE ET BOMBE HORS SERVICE',
    'WARNING \u00B7 REWARD \u00D71.5': 'ALERTE \u00B7 RÉCOMPENSE \u00D71.5',
    'BOMB OFF': 'BOMBE OFF',
    'BOSS RUSH': 'BOSS RUSH',
    'ONE BOSS \u00B7 30 SECONDS': 'UN BOSS \u00B7 30 SECONDES',
    'LOCKED UNTIL FIRST BOSS': 'VERROUILLÉ \u00B7 BATS TON PREMIER BOSS',
    'BEAT YOUR FIRST BOSS TO UNLOCK': 'BATS TON PREMIER BOSS POUR DÉBLOQUER',
    'SELECT BOSS': 'CHOISIR UN BOSS',
    'BOSS DOWN!': 'BOSS À TERRE !',
    'TIME LEFT': 'TEMPS RESTANT',
    'DAMAGE': 'DÉGÂTS',
    'NEW BEST!': 'NOUVEAU RECORD !',
    'BOSSES': 'BOSS',
    'OVERDRIVE': 'SURCHARGE',
    'OVERDRIVE!': 'SURCHARGE !',
    'ASSIST': 'AIDE',
    'ASSIST MODE': 'MODE AIDE',
    'EASIER VERSION OF THIS LEVEL': 'VERSION PLUS FACILE DE CE NIVEAU',
    'ACTIVATE': 'ACTIVER',
    'LATER': 'PLUS TARD',
    'ASSIST OFFERS': "OFFRES D'AIDE",
    'GHOST': 'FANTÔME',
    'GHOST BEATEN': 'FANTÔME BATTU',
    'GHOST WON': 'LE FANTÔME A GAGNÉ',
    'No ghost yet \u2014 set your mark': 'PAS ENCORE DE FANTÔME \u2014 POSE TA MARQUE',
    'LEGENDARY SHIP': 'VAISSEAU LÉGENDAIRE',
    'THIS MONTH ONLY': 'CE MOIS SEULEMENT',
    'DAYS LEFT': 'JOURS RESTANTS',
    'UNLOCK': 'DÉBLOQUER',
    'Not available now': 'PAS DISPONIBLE POUR LE MOMENT',
    '+10% COINS IN RUNS': '+10% DE PIÈCES EN COURSE',
    'HIDDEN STAR': 'ÉTOILE CACHÉE',
    'CLEAR WITHOUT TAKING A HIT': 'TERMINE SANS ÊTRE TOUCHÉ',
    'FAST CLEAR': 'CLEAR RAPIDE',
    'COLLECT EVERY SHARD': 'RAMASSE TOUS LES ÉCLATS',
    'FINISH WITH': 'FINIR AVEC',
    'SECONDS LEFT': 'SECONDES RESTANTES',
    'CLOSE': 'FERMER',
    'SHIP XP': 'XP VAISSEAU',
    'LV': 'NIV',
    'COLOR': 'COULEUR',
    'WEAPON': 'ARME',
    'COLOR \u00B7 LV2': 'COULEUR \u00B7 NIV2',
    'LV 2 COLOR': 'NIV 2 COULEUR',
    'LV 3 +150 COINS': 'NIV 3 +150 PI\u00C8CES',
    'LV 4 WEAPON': 'NIV 4 ARME',
    'LV 5 +300 COINS': 'NIV 5 +300 PI\u00C8CES',
    'COLOR 1 \u00B7 DEFAULT': 'COULEUR 1 \u00B7 D\u00C9FAUT',
    'COLOR 2 \u00B7 ALT': 'COULEUR 2 \u00B7 ALT',
    'LIGHT WEAPON': 'ARME L\u00C9G\u00C8RE',
    'MAX LEVEL': 'NIV MAX',
  };

  var DICT_ES = {
    'WARNING': 'ALERTA',
    'BOSS APPROACHING': 'JEFE ACERCÁNDOSE',
    'GET READY': '¿LISTO?',
    'CHOOSE AN UPGRADE': 'ELIGE UNA MEJORA',
    'PICK ONE CARD \u00B7 IT LASTS FOR THE WHOLE RUN': 'TOCA UNA CARTA \u00B7 DURA TODA LA PARTIDA',
    'RUN CARDS': 'CARTAS DE LA PARTIDA',
    'SKIP': 'SALTAR',
    'RAPID FIRE': 'FUEGO RÁPIDO',
    'Shots 12% faster': 'Disparos 12% más rápidos',
    'HEAVY SHOTS': 'DISPAROS PESADOS',
    '+15% damage': 'Daño +15%',
    'EXTRA HULL': 'CASCO EXTRA',
    '+20 max shield': 'Escudo máx +20',
    'AFTERBURNER': 'POSTCOMBUSTIÓN',
    'Ship 10% faster': 'Nave 10% más rápida',
    'EXTRA PLATING': 'BLINDAJE',
    'Blocks one hit each level': 'Bloquea un golpe por nivel',
    'SALVAGE': 'RESCATE',
    '+20% coins': 'Monedas +20%',
    'SECOND WIND': 'SEGUNDO ALIENTO',
    'Survive one fatal hit': 'Sobrevive a un golpe fatal',
    'MAGNET COIL': 'BOBINA IMÁN',
    'Pulls orbs from farther': 'Atrae orbes de más lejos',
    'CHRONO FIELD': 'CAMPO CRONO',
    'Enemies 7% slower': 'Enemigos 7% más lentos',
    'TWIN CANNON': 'CAÑÓN DOBLE',
    'Fire two shots': 'Dispara dos balas',
    'THE LIGHTWAY': 'LA VÍA DE LUZ',
    'PLAY': 'JUGAR',
    'NEON SHIPYARD': 'ASTILLERO NEÓN',
    'TACTICAL BAY': 'BAHÍA TÁCTICA',
    'MY FLEET': 'MI FLOTA',
    'UPGRADES': 'MEJORAS',
    'SHOWROOM': 'EXPOSITOR',
    'EQUIP': 'EQUIPAR',
    'EQUIPPED': 'EQUIPADA',
    'ADD SUPPORT': 'APOYO',
    'UNLOCK AT STAGE': 'SE DESBLOQUEA EN LA ETAPA',
    'VS EQUIPPED': 'VS EQUIPADA',
    'BUY': 'COMPRAR',
    'READY': 'LISTA',
    'NOT ENOUGH COINS': 'FALTAN MONEDAS',
    'UPGRADE': 'MEJORAR',
    'UPGRADE ALL': 'MEJORAR TODO',
    'UPGRADED': 'MEJORADO',
    'ALL MAXED': 'TODO AL MÁXIMO',
    'MAX': 'MÁX',
    'COINS': 'MONEDAS',
    'TIER': 'NIVEL',
    'SPEED': 'VELOCIDAD',
    'FIREPOWER': 'POTENCIA DE FUEGO',
    'SHIELD': 'ESCUDO',
    'LOCKED': 'BLOQUEADO',
    'UNLOCKED': 'DESBLOQUEADO',
    'Faster shots': 'Disparos más rápidos',
    'More armour': 'Más blindaje',
    'Faster ship': 'Nave más rápida',
    'ENGLISH': 'INGLÉS',
    'ARABIC': 'ÁRABE',
    'FRENCH': 'FRANCÉS',
    'SPANISH': 'ESPAÑOL',
    'VIBRATION': 'VIBRACIÓN',
    'RETRY': 'REINTENTAR',
    'NEXT': 'SIGUIENTE',
    'STAGE': 'ETAPA',
    'GAME OVER': 'FIN DE LA PARTIDA',
    'LEVEL CLEAR': 'NIVEL SUPERADO',
    'SHIP DOWN': 'NAVE DESTRUIDA',
    'OUT OF TIME': 'SIN TIEMPO',
    'CAMPAIGN COMPLETE': 'CAMPAÑA COMPLETA',
    'DOUBLE COINS ×2': 'DUPLICAR MONEDAS ×2',
    'DOUBLED ✓': 'MONEDAS DUPLICADAS ✓',
    'MENU': 'MENÚ',
    'BEST': 'MEJOR',
    'SCORE': 'PUNTOS',
    'ENDLESS': 'INFINITO',
    'PERFORMANCE': 'RENDIMIENTO',
    'LIGHT': 'LIGERO',
    'NORMAL': 'NORMAL',
    'REDUCE FLASHING': 'REDUCIR DESTELLOS',
    'REVIVE': 'REVIVIR',
    'REVIVED': 'REVIVIDO',
    'SHARE SCORE': 'COMPARTIR PUNTUACIÓN',
    'COPIED ✓': 'COPIADO ✓',
    'I reached stage {n} in Laser Dodge & Dash with {score} points! Can you beat me?': '¡Llegué a la etapa {n} en Laser Dodge & Dash con {score} puntos! ¿Puedes superarme?',
    'I reached wave {n} in Laser Dodge & Dash with {score} points! Can you beat me?': '¡Llegué a la oleada {n} en Laser Dodge & Dash con {score} puntos! ¿Puedes superarme?',
    'DRONE': 'DRON',
    'Wingman drone': 'Dron aliado',
    'UNLOCK AFTER GALAXY 2': 'SE DESBLOQUEA TRAS LA GALAXIA 2',
    'WEEKLY': 'SEMANAL',
    'WEEKLY CHALLENGE': 'RETO SEMANAL',
    'PLAY WEEKLY': 'JUGAR EL RETO',
    'LOCAL LEADERBOARD': 'CLASIFICACIÓN LOCAL',
    'THIS DEVICE': 'SOLO EN ESTE DISPOSITIVO',
    'YOUR BEST': 'TU MEJOR',
    'WEEKLY BEST': 'MEJOR SEMANAL',
    'NEW WEEKLY BEST': 'NUEVO RÉCORD SEMANAL',
    'WEEK': 'SEMANA',
    '{n} DAYS LEFT': 'QUEDAN {n} DÍAS',
    '1 DAY LEFT': 'QUEDA 1 DÍA',
    'NO SCORES YET': 'AÚN NO HAY PUNTUACIONES',
    'SHARE': 'COMPARTIR',
    'PURE RUN': 'CARRERA PURA',
    'SWARM SURGE': 'OLEADA DE ENJAMBRE',
    'LASER STORM': 'TORMENTA LÁSER',
    'ORB RUSH': 'FIEBRE DE ORBES',
    'CRAZY NIGHT': 'NOCHE LOCA',
    'DOUBLE SPEED': 'VELOCIDAD DOBLE',
    'NO DASH': 'SIN IMPULSO',
    'INFERNO': 'INFIERNO',
    'CRAZY \u00D71.5': 'LOCURA \u00D71.5',
    'FAST ENEMIES \u00B7 FAST SHOTS \u00B7 SHORT TIMER': 'ENEMIGOS RÁPIDOS \u00B7 TIROS RÁPIDOS \u00B7 POCO TIEMPO',
    'FIRE ENEMIES \u00B7 FLAMING SHOTS': 'ENEMIGOS DE FUEGO \u00B7 TIROS EN LLAMAS',
    'DASH AND BOMB OFFLINE': 'IMPULSO Y BOMBA FUERA DE SERVICIO',
    'WARNING \u00B7 REWARD \u00D71.5': 'AVISO \u00B7 RECOMPENSA \u00D71.5',
    'BOMB OFF': 'BOMBA OFF',
    'BOSS RUSH': 'FIEBRE DE JEFES',
    'ONE BOSS \u00B7 30 SECONDS': 'UN JEFE \u00B7 30 SEGUNDOS',
    'LOCKED UNTIL FIRST BOSS': 'BLOQUEADO \u00B7 VENCE A TU PRIMER JEFE',
    'BEAT YOUR FIRST BOSS TO UNLOCK': 'VENCE A TU PRIMER JEFE PARA DESBLOQUEAR',
    'SELECT BOSS': 'ELIGE UN JEFE',
    'BOSS DOWN!': '¡JEFE DERROTADO!',
    'TIME LEFT': 'TIEMPO RESTANTE',
    'DAMAGE': 'DAÑO',
    'NEW BEST!': '¡NUEVO RÉCORD!',
    'BOSSES': 'JEFES',
    'OVERDRIVE': 'SOBRECARGA',
    'OVERDRIVE!': '¡SOBRECARGA!',
    'ASSIST': 'AYUDA',
    'ASSIST MODE': 'MODO AYUDA',
    'EASIER VERSION OF THIS LEVEL': 'VERSIÓN MÁS FÁCIL DE ESTE NIVEL',
    'ACTIVATE': 'ACTIVAR',
    'LATER': 'DESPUÉS',
    'ASSIST OFFERS': 'OFERTAS DE AYUDA',
    'GHOST': 'FANTASMA',
    'GHOST BEATEN': 'FANTASMA VENCIDO',
    'GHOST WON': 'EL FANTASMA GANÓ',
    'No ghost yet \u2014 set your mark': 'AÚN NO HAY FANTASMA \u2014 DEJA TU MARCA',
    'LEGENDARY SHIP': 'NAVE LEGENDARIA',
    'THIS MONTH ONLY': 'SOLO ESTE MES',
    'DAYS LEFT': 'DÍAS RESTANTES',
    'UNLOCK': 'DESBLOQUEAR',
    'Not available now': 'NO DISPONIBLE AHORA',
    '+10% COINS IN RUNS': '+10% MONEDAS EN PARTIDA',
    'HIDDEN STAR': 'ESTRELLA OCULTA',
    'CLEAR WITHOUT TAKING A HIT': 'TERMINA SIN SER TOCADO',
    'FAST CLEAR': 'CLEAR RÁPIDO',
    'COLLECT EVERY SHARD': 'RECOGE TODOS LOS FRAGMENTOS',
    'FINISH WITH': 'TERMINA CON',
    'SECONDS LEFT': 'SEGUNDOS RESTANTES',
    'CLOSE': 'CERRAR',
    'SHIP XP': 'XP NAVE',
    'LV': 'NIV',
    'COLOR': 'COLOR',
    'WEAPON': 'ARMA',
    'COLOR \u00B7 LV2': 'COLOR \u00B7 NIV2',
    'LV 2 COLOR': 'NIV 2 COLOR',
    'LV 3 +150 COINS': 'NIV 3 +150 MONEDAS',
    'LV 4 WEAPON': 'NIV 4 ARMA',
    'LV 5 +300 COINS': 'NIV 5 +300 MONEDAS',
    'COLOR 1 \u00B7 DEFAULT': 'COLOR 1 \u00B7 BASE',
    'COLOR 2 \u00B7 ALT': 'COLOR 2 \u00B7 ALT',
    'LIGHT WEAPON': 'ARMA LIGERA',
    'MAX LEVEL': 'NIV M\u00C1X',
  };

  // Texts that carry numbers or names.
  var RULES = [
    [/^SCORE$/, 'النقاط'],
    [/^COINS (\d+)$/, 'العملات $1'],
    [/^STARS (\d+)\/(\d+)$/, 'النجوم $1/$2'],
    [/^LIVES: (\d+) \/ (\d+)$/, 'الأرواح: $1 / $2'],
    [/^SHIELD: (\d+)%$/, 'الدرع: $1%'],
    [/^HP: (.+)$/, 'الصحة: $1'],
    [/^WAVE (\d+)$/, 'الموجة $1'],
    [/^WAVE  (\d+)$/, 'الموجة $1'],
    [/^BOSS  WAVE (\d+)$/, 'موجة الزعيم $1'],
    [/^BOSS: (.+?)\s+HP (\d+)%$/, 'الزعيم: $1  HP $2%'],
    [/^LEVEL (\d+)\s+\\u00B7\s+(.+)$/, 'المرحلة $1 · $2'],
    [/^LEVEL (\d+)  \\u00B7  (.+)$/, 'المرحلة $1  ·  $2'],
    [/^LEVEL (\d+): (.+)$/, 'المرحلة $1: $2'],
    [/^TIME: (.+)$/, 'الوقت: $1'],
    [/^KILLS (\d+) \/ (\d+)$/, 'القتلات $1 / $2'],
    [/^LIVES (\d+) \/ (\d+)$/, 'الأرواح $1 / $2'],
    [/^LIVES (\d+)\/(\d+)$/, 'الأرواح $1/$2'],
    [/^LEVEL (\d+)$/, 'المرحلة $1'],
    [/^GALAXY (\d+) (.+)   \\u00B7   STARS (\d+)\/(\d+)$/, 'المجرة $1 $2   ·   النجوم $3/$4'],
    [/^GALAXY (\d+)$/, 'المجرة $1'],
    [/^L(\d+) \\u00B7 BOSS$/, 'L$1 · زعيم'],
    [/^COLLECT (\d+) ORBS(\s+(\d+)\/\d+)?$/, 'اجمع $1 كرات$2'],
    [/^DESTROY (\d+) FOES(\s+(\d+)\/\d+)?$/, 'دمّر $1 أعداء$2'],
    [/^REACH ([\d,]+)(\s+([\d,]+\/[\d,]+))?$/, 'اوصل $1$2'],
    [/^(\d+) CLOSE CALLS(\s+(\d+)\/\d+)?$/, '$1 اقتراب خطير$2'],
    [/^DASH (\d+) TIMES(\s+(\d+)\/\d+)?$/, 'اندفع $1 مرات$2'],
    [/^SURVIVE WAVE (\d+)(\s+(\d+)\/\d+)?$/, 'انجُ من الموجة $1$2'],
    [/^\\u00D7(\d+)  COMBO  (\d+)$/, '×$1  كومبو  $2'],
    [/^BOSS: (.+)$/, 'الزعيم: $1'],
    [/^L(\d+) \u00B7 BOSS$/, 'المرحلة $1 · الزعيم'],
    [/^LOCKED \u00B7 FINISH GALAXY (\d+)$/, 'مقفولة · أكمل المجرة $1'],
    [/^FINISH GALAXY (\d+)$/, 'أكمل المجرة $1'],
    [/^FINISH GALAXY (\d+) FIRST$/, 'أكمل المجرة $1 أولاً'],
    [/^CLEAR LEVEL (\d+) FIRST$/, 'أكمل المرحلة $1 أولاً'],
    [/^LOCKED \u00B7 GALAXY (\d+)$/, 'مقفولة · المجرة $1'],
    [/^LOCKED \u2022 GALAXY (\d+)$/, 'مقفولة · المجرة $1'],
    [/^UNLOCK SHIP \u2022 (.+)$/, 'فتح المركبة · $1'],
    [/^UPGRADE ALL \u2022 (.+)$/, 'طوّر الكل · $1'],
    [/^LOCKED \u2022 REACH LVL (\d+)$/, 'مقفولة · اوصل للمرحلة $1'],
    [/^OPEN IN GALAXY (\d+)$/, 'افتح ف المجرة $1'],
    [/^UNLOCK SHIP \u00B7 (.+)$/, 'فتح المركبة · $1'],
    [/^UPGRADE ALL \u00B7 (.+)$/, 'طوّر الكل · $1'],
    [/^LOCKED \u00B7 REACH LVL (\d+)$/, 'مقفولة · اوصل للمرحلة $1'],
    [/^REACH LEVEL (\d+)$/, 'اوصل للمرحلة $1'],
    [/^UNLOCKED AT LVL (\d+)$/, 'مفتوحة عند المرحلة $1'],
    [/^TIER (\d+)$/, 'المستوى $1']
  ];

  function translate(s) {
    if (typeof s !== 'string' || !s) return s;
    if (current === 'ar') {
      if (DICT[s] !== undefined) return DICT[s];
      for (var i = 0; i < RULES.length; i++) {
        if (RULES[i][0].test(s)) return s.replace(RULES[i][0], RULES[i][1]);
      }
      return s;
    }
    var d = current === 'fr' ? DICT_FR : current === 'es' ? DICT_ES : null;
    if (d && d[s] !== undefined) return d[s];
    return s;
  }

  LDD.t = translate;
  LDD.lang = function () { return current; };
  LDD.LANG_KEY = KEY;

  // First open: follow the device language. A saved choice always wins.
  function deviceLang() {
    var list = [];
    try {
      if (navigator.languages && navigator.languages.length) {
        for (var i = 0; i < navigator.languages.length; i++) list.push(navigator.languages[i]);
      }
      if (navigator.language) list.push(navigator.language);
    } catch (e) { /* no navigator: English */ }
    for (var j = 0; j < list.length; j++) {
      var l = String(list[j] || '').toLowerCase();
      if (l.indexOf('ar') === 0) return 'ar';
      if (l.indexOf('fr') === 0) return 'fr';
      if (l.indexOf('es') === 0) return 'es';
      if (l.indexOf('en') === 0) return 'en';
    }
    return 'en';
  }

  function stored() {
    var v = null;
    try { v = LDD.safeGet(KEY, null); } catch (e) { v = null; }
    if (v === 'ar' || v === 'fr' || v === 'es' || v === 'en') return v;
    var d = deviceLang();
    try { LDD.safeSet(KEY, d); } catch (e) { /* keep the detected value */ }
    return d;
  }

  current = stored();

  /* --------------------------------------------------------------- text --- */

  function patchText(o) {
    if (!o || o._i18n) return;
    o._i18n = true;
    o._en = String(o.text == null ? '' : o.text);
    o._setText = o.setText;
    o.setText = function (v) {
      this._en = String(v == null ? '' : v);
      return this._setText(translate(this._en));
    };
    if (current !== 'en') o._setText(translate(o._en));
  }

  function patchFactory(scene) {
    if (scene._i18nAdd) return;
    scene._i18nAdd = true;
    var add = scene.add;
    var baseText = add.text;
    add.text = function (x, y, text, style) {
      var o = baseText.call(add, x, y, text, style);
      patchText(o);
      return o;
    };
  }

  function refreshAll(scene) {
    var list = scene.children.list;
    for (var i = 0; i < list.length; i++) walk(list[i]);
  }

  function walk(o) {
    if (!o) return;
    if (o._i18n && o._setText) {
      o._setText(translate(o._en));
    }
    if (o.list) {
      for (var i = 0; i < o.list.length; i++) walk(o.list[i]);
    }
  }

  LDD.setLang = function (lang) {
    current = lang === 'ar' || lang === 'fr' || lang === 'es' ? lang : 'en';
    LDD.safeSet(KEY, current);
    var game = LDD.game || window.__lddGame;
    var scenes = (game && game.scene && game.scene.scenes) || [];
    for (var i = 0; i < scenes.length; i++) refreshAll(scenes[i]);
    return current;
  };

  LDD.toggleLang = function () {
    var order = ['en', 'ar', 'fr', 'es'];
    var i = order.indexOf(current);
    return LDD.setLang(order[(i + 1) % order.length]);
  };

  var baseCreate = GameScene.prototype.create;
  GameScene.prototype.create = function () {
    patchFactory(this);
    baseCreate.call(this);
  };

  // Hold the visual clock still while paused, so sprite pulses stop too.
  var baseUpdate = GameScene.prototype.update;
  GameScene.prototype.update = function (time, delta) {
    if (this.mode === 'pause') {
      baseUpdate.call(this, this.now || 0, delta);
      return;
    }
    baseUpdate.call(this, time, delta);
  };
})(window.LDD);
