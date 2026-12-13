// CONTENT, not wording: the spellings the paste parser accepts for difficulty and category names,
// and the example block the paste box shows. The family edits this as content, so it lives apart
// from the parser and is excluded from the strings migration by name with a reason.

const DAL = { 'سهل': 0, 'متوسط': 1, 'وسط': 1, 'صعب': 2 };

const CALIAS = {
    كورة: 3,
    'كرة القدم': 3,
    'كرة قدم': 3,
    'كوره قدم': 3,
    معلومات: 5,
    'من انا': 6,
    'من أنا؟': 6,
    الدين: 0,
    ألغاز: 4,
    الغاز: 4,
    'الغاز ': 4,
    'صح او غلط': 8,
    'صح أو غلط': 8,
    'صح وغلط': 8,
    'صح/خطأ': 8,
    'كمل المثل': 9,
    'اكمل المثل': 9,
    أكمل: 9,
    رتب: 7,
    دخيل: 10,
    ايموجي: 11,
    'رتب حروف': 12,
    'ترتيب الحروف': 12,
    رتّب: 7,
    // 9.86: the four categories added after «صور وكلمة». The name in CATS is what the bank should use; these are
    // the spellings a paste or an older bank may carry, so a question filed under one of them is still dealt.
    الفلك: 17,
    'علم الفلك': 17,
    عربي: 18,
    عربية: 18,
    العربية: 18,
    'لغة عربيه': 18,
    إنجليزي: 19,
    انجليزي: 19,
    إنجليزية: 19,
    انجليزية: 19,
    'لغة انجليزية': 19,
    'لغة إنجليزيه': 19,
    الطب: 20,
    medical: 20,
    medicine: 20,
    'طب وصحة': 20,
};

const PTEMPLATE =
  '## دين | سهل\nس: سؤال تجريبي؟\nخ: الأول | الثاني | الثالث | الرابع\nج: الثاني\nت: تلميح قصير\n\nبديل\nس: سؤال بديل؟\nخ: أ | ب | ج | د\nج: ب\n\n## من أنا | سهل\nم1: المعلومة الأصعب\nم2: معلومة أسهل\nم3: المعلومة الأسهل\nج: الاسم\n\n## جغرافيا | سهل\nن: صح أو غلط\nس: القاهرة عاصمة مصر\nج: صح\n\n## جغرافيا | متوسط\nن: ترتيب\nس: رتّب من الشمال للجنوب\nع: الإسكندرية | القاهرة | الأقصر | أسوان\nج: الإسكندرية ثم القاهرة ثم الأقصر ثم أسوان\n\n## ألغاز | سهل\nن: كمّل\nس: الباب اللي يفتح ... \nخ: بمفتاح | بالدق | بالحظ | بالصبر\nج: بمفتاح\n\n## معلومات عامة | سهل\nن: الدخيل\nس: مين الدخيل؟\nع: تفاح | موز | جزر | برتقال\nج: جزر\n\n(كمّل باقي الفئات والمستويات بنفس الشكل: ## الفئة | المستوى)';
