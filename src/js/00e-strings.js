// THE STRINGS. Every instruction, label, question and toast the family reads, written once, by name.
// A key is read by whoever rewrites the wording later, not only by the code, so a key says where the text
// appears and what it does, in plain words: 'home.menu.how_to_play', never 'hm4'. If a key needs the source
// open to make sense, it is the wrong key.
// Text is looked up with STR('home.menu.how_to_play'). A {name} in the text is filled from the second
// argument: STR('home.about.version_line', {version: VER}).
// A missing key is never silent: it says so in the diagnostics log and renders empty, and t552 fails.
(() => {
  const FQ = window.FQ || (window.FQ = {});

  const T = Object.freeze({
    // ---- home, the first screen ----
    'home.tagline': 'سهرة حلوة وإحنا مع بعض',
    'home.menu.previous_games': 'السابقة',
    'home.menu.how_to_play': 'إزاي تلعب',
    'home.menu.settings': 'الإعدادات',
    'home.menu.about_game': 'عن اللعبة',
    'home.menu.whats_new': 'إيه الجديد',
    'home.menu.quick_games': 'سريعة',
    'home.button.continue_game': 'كمّل المسابقة',
    'home.button.new_game': 'لعبة جديدة',
    'home.button.app_update_ready': 'تحديث التطبيق متاح',
    'home.button.back': 'رجوع ›',
    'home.last_game.title': 'آخر لعبة',
    'home.stats.games_played': 'لعبة',
    'home.history.empty_note': 'لسه مفيش ألعاب خلصت. لما تخلّصوا لعبة، نتيجتها وأحسن لاعب هيظهروا هنا.',
    'home.last_game.tip_title': 'نصيحة',
    'home.last_game.tip': 'حطوا التابلت في النص وكل واحد يمسكه بدوره. لو الصوت عالي، قلّلوه من الإعدادات.',
    'home.confirm.new_game_question': 'في مسابقة شغالة. تبدأ مسابقة جديدة وتمسح النقط الحالية؟',
    'home.confirm.new_game_yes': 'ابدأ من الأول',

    // ---- home, the pages behind the menu ----
    'home.page.history': 'الألعاب السابقة',
    'home.page.how_to_play': 'إزاي تلعب',
    'home.page.settings': 'الإعدادات',
    'home.page.about': 'عن اللعبة',
    'home.page.credits': 'الشكر والمصادر',
    'home.page.whats_new': 'إيه الجديد',

    // ---- home, the history page ----
    'home.history.clear_button': 'مسح سجل الألعاب',
    'home.history.clear_question': 'تمسح سجل كل الألعاب السابقة؟',
    'home.history.clear_yes': 'امسح',
    'home.history.cleared_toast': 'اتمسح سجل الألعاب',

    // ---- home, the questions-seen reset ----
    'home.seen.clear_question': 'تصفّر سجل الأسئلة اللي اتسألت؟',
    'home.seen.clear_yes': 'صفّر',
    'home.seen.cleared_toast': 'اتصفّر سجل الأسئلة',

    // ---- home, the about page ----
    'home.about.version_line': 'الإصدار {version} (نسخة التحرير)',
    'home.about.credits_button': 'الشكر والمصادر',
    'home.about.intro': 'لعبة أسئلة للعيلة على تابلت واحد. بتشتغل من غير إنترنت، وكل حاجة (الأسئلة والنقط والسجل) محفوظة على الجهاز ده بس.',
    'home.about.one_line': 'فريقين، كاتيجوريز، وسائل مساعدة، تحدي، وألعاب سريعة بين الجولات.',

    // ---- home, how to play. These are the instructions themselves: rewrite them here, nowhere else ----
    'home.how.title': 'اللعبة في دقيقة',
    'home.how.rule.teams': 'فريقين، وكل فريق بيجاوب أسئلة الفريق التاني.',
    'home.how.rule.pick': 'اختاروا كاتيجوري ومستوى، والمستوى الأعلى بنقط أكتر.',
    'home.how.rule.timer': 'عندكم 60 ثانية للسؤال، والمنظم يدوس صح أو غلط.',
    'home.how.rule.wrong': 'الغلط بصفر ومفيش سرقة. لو التحدي شغال، الفريق التاني يقدر يجاوب بنص النقط.',
    'home.how.tools_title': 'الوسائل المساعدة',
    'home.how.tool.choices': 'بتظهر الاختيارات والنقط بتقل.',
    'home.how.tool.hint': 'بينزل من النقط.',
    'home.how.tool.swap': 'سؤال بديل في نفس الخانة.',
    'home.how.quick_title': 'ألعاب سريعة',
    'home.how.quick.duel': 'دويلو بين لاعبين، وألعاب للفرق زي مين أنا؟ وأتوبيس كومبليت.',
    'home.how.quick.bonus': 'الفايز يقدر ياخد +10 في نقط المسابقة (من الإعدادات).',
    'home.how.tips_title': 'نصايح',
    'home.how.tip.tablet': 'حطوا التابلت في النص وكل واحد يمسكه بدوره.',
    'home.how.tip.undo': 'زر "تراجع" فوق بيرجّع آخر خطوة.',
    'home.how.tool.choices_label': 'اختيارات:',
    'home.how.tool.hint_label': 'تلميح:',
    'home.how.tool.swap_label': 'غيّر السؤال:',
  });

  FQ.strings = T;

  // The one reader. A missing key is loud in the diagnostics log and empty on the screen, and t552 catches it
  // before it ever ships.
  FQ.str = (key, vars) => {
    let s = T[key];
    if (s === undefined) {
      try {
        diag('00e-strings.js: no string named ' + key);
      } catch (e) { /* diagnostics not up yet */ }
      return '';
    }
    if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] === undefined ? m : String(vars[k])));
    return s;
  };
  FQ.strKeys = () => Object.keys(T);

  // Short name, because a screen full of FQ.str(...) is hard to read for the person rewriting the wording.
  window.STR = (key, vars) => window.FQ.str(key, vars);
})();
