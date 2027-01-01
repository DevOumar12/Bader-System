// ABK-Umrah Chrome Extension (Manifest V3) — Nusuk DOM Injector + Arabic Name Helper
// 1. Populates Nusuk forms (both English and Arabic fields) from real-time PWA MRZ broadcasts.
// 2. Injects a floating "✨ تعبئة الأسماء بالعربي (ABK)" button on Nusuk's Add Mutamer page
//    to instantly transliterate English names filled by Nusuk into the required Arabic fields.

(() => {
  const EXACT_NAME_DICT = {
    ould: 'ولد', mint: 'بنت', bent: 'بنت', bint: 'بنت', ben: 'بن', ibn: 'بن',
    el: 'ال', al: 'ال', sidi: 'سيدي', sid: 'سيد', cheikh: 'الشيخ', sheikh: 'الشيخ',
    moulaye: 'مولاي', moulay: 'مولاي', hadj: 'الحاج', haj: 'الحاج',
    mohamed: 'محمد', mohammed: 'محمد', muhammad: 'محمد', mohamad: 'محمد', mahmoud: 'محمود',
    ahmed: 'أحمد', ahmad: 'أحمد', ahmedou: 'أحمدو', moustapha: 'مصطفى', mustapha: 'مصطفى', mustafa: 'مصطفى',
    oumar: 'عمر', omar: 'عمر', umar: 'عمر', othmane: 'عثمان', othman: 'عثمان', ousmane: 'عثمان',
    ali: 'علي', aliou: 'عليو', alioune: 'عليون', brahim: 'ابراهيم', ibrahim: 'ابراهيم', ibrahima: 'ابراهيما',
    ismail: 'اسماعيل', ismael: 'اسماعيل', youssef: 'يوسف', youssouf: 'يوسف', yusuf: 'يوسف',
    yehdhih: 'يحظيه', yahya: 'يحيى', salem: 'سالم', sallem: 'سالم', saad: 'سعد', said: 'سعيد', saeed: 'سعيد',
    abdou: 'عبده', abdallah: 'عبد الله', abdallahi: 'عبد الله', abdoulaye: 'عبد الله', abdel: 'عبد',
    abderrahmane: 'عبد الرحمن', abderrahman: 'عبد الرحمن', abdelkader: 'عبد القادر', abdelaziz: 'عبد العزيز',
    lemine: 'الأمين', lemin: 'الأمين', amine: 'الأمين', amin: 'أمين',
    hacen: 'الحسن', hassen: 'الحسن', hassan: 'حسن', housseine: 'الحسين', hussein: 'حسين',
    mokhtar: 'المختار', moctar: 'المختار', moukhtar: 'المختار',
    babe: 'باب', baba: 'بابا', babah: 'باباه', taleb: 'الطالب', dah: 'الداه', dahi: 'الداه', daha: 'الداه',
    bouh: 'بوه', bouha: 'بوه', boubacar: 'أبوبكر', aboubakr: 'أبوبكر', bacar: 'بكار',
    bilal: 'بلال', khalifa: 'خليفة', khalil: 'خليل', khaled: 'خالد', khalid: 'خالد', karim: 'كريم',
    tarek: 'طارق', tarik: 'طارق', hamza: 'حمزة', harouna: 'هارون', haroun: 'هارون',
    moussa: 'موسى', issa: 'عيسى', idoumou: 'إدومو', ely: 'إعلي', fall: 'فال', vall: 'فال',
    diallo: 'جالو', ba: 'با', sy: 'سي', sow: 'صو', kane: 'كان', ndiaye: 'نداي', camara: 'كمارا',
    traore: 'تراوري', coulibaly: 'كوليبالي', keita: 'كيتا', diop: 'ديوب', sarr: 'صار', sall: 'صال',
    mahfoudh: 'محفوظ', mahfoud: 'محفوظ', mbarek: 'امبارك', messaoud: 'مسعود', mansour: 'منصور',
    nasser: 'ناصر', naji: 'الناجي', rachid: 'رشيد', salah: 'صلاح', saleh: 'صالح', salih: 'صالح',
    souleymane: 'سليمان', tijani: 'التجاني', tourad: 'تراد', zeine: 'الزين', zeyne: 'الزين',
    metou: 'متو', mattou: 'متو', mettou: 'متو',
    fatima: 'فاطمة', fatimata: 'فاطمتا', fatimetou: 'فاطمتو', fatimettou: 'فاطمتو', fatma: 'فاطمة', fatou: 'فاتو',
    aicha: 'عائشة', aisha: 'عائشة', aichetou: 'عيشتو', aichatou: 'عائشتو',
    khadija: 'خديجة', khadijetou: 'خديجتو', khadijatou: 'خديجتو',
    mariem: 'مريم', mariam: 'مريم', meryem: 'مريم', maryam: 'مريم',
    amina: 'آمنة', aminata: 'آمنتا', aminetou: 'آمنتو', aminettou: 'آمنتو',
    zeinebou: 'زينبو', zeynebou: 'زينبو', zeinab: 'زينب', zainab: 'زينب',
    salma: 'سلمى', selma: 'سلمى', salimetou: 'سالمتو', hawa: 'حواء', haoua: 'حواء',
    halima: 'حليمة', halimetou: 'حليمتو', hafsa: 'حفصة', hinda: 'هند', hindou: 'هندو',
    houda: 'هدى', imen: 'إيمان', imane: 'إيمان', jamila: 'جميلة', lalla: 'لالة',
    leila: 'ليلى', leyla: 'ليلى', maimouna: 'ميمونة', meimouna: 'ميمونة', mounina: 'منينة',
    nabila: 'نبيلة', nadia: 'نادية', naima: 'نعيمة', najat: 'نجاة', noura: 'نورة',
    rabia: 'ربيعة', rahma: 'رحمة', rokia: 'رقية', safia: 'صفية', safiyetou: 'صفيتو',
    sara: 'سارة', sarah: 'سارة', souad: 'سعاد', tahara: 'الطاهرة', toutou: 'توتو',
    yasmine: 'ياسمين', zahra: 'الزهراء', zohra: 'زهرة',
  };

  function transliterateWord(raw) {
    const clean = raw.toLowerCase().replace(/[^a-z']/g, '');
    if (!clean) return '';
    if (EXACT_NAME_DICT[clean]) return EXACT_NAME_DICT[clean];
    const s = clean.replace(/^'+|'+$/g, '');
    let out = '';
    let i = 0;
    while (i < s.length) {
      const rest = s.slice(i);
      if (rest.startsWith('ou')) { out += i === 0 ? 'أو' : 'و'; i += 2; continue; }
      if (rest.startsWith('ch') || rest.startsWith('sh')) { out += 'ش'; i += 2; continue; }
      if (rest.startsWith('kh')) { out += 'خ'; i += 2; continue; }
      if (rest.startsWith('gh')) { out += 'غ'; i += 2; continue; }
      if (rest.startsWith('th')) { out += 'ث'; i += 2; continue; }
      if (rest.startsWith('dh')) { out += 'ذ'; i += 2; continue; }
      if (rest.startsWith('ph')) { out += 'ف'; i += 2; continue; }
      if (rest.startsWith('dj')) { out += 'ج'; i += 2; continue; }
      if (rest.startsWith('ai') || rest.startsWith('ay') || rest.startsWith('ei') || rest.startsWith('ey')) {
        out += i === 0 ? 'أي' : 'ي'; i += 2; continue;
      }
      if (rest.startsWith('ee') || rest.startsWith('ie')) { out += 'ي'; i += 2; continue; }
      if (rest.startsWith('oo')) { out += 'و'; i += 2; continue; }

      const ch = s[i];
      const next = s[i + 1] || '';
      if (ch === next && !'aeiouy'.includes(ch)) { i += 1; continue; }

      const map = {
        a: i === 0 ? 'أ' : 'ا',
        e: i === 0 ? 'إ' : '',
        i: i === 0 ? 'إي' : 'ي',
        y: i === 0 ? 'إي' : 'ي',
        o: i === 0 ? 'أو' : 'و',
        u: i === 0 ? 'أو' : 'و',
        b: 'ب', c: (next === 'e' || next === 'i' || next === 'y') ? 'س' : 'ك',
        d: 'د', f: 'ف', v: 'ف', g: 'غ', h: 'ه', j: 'ج', k: 'ق', q: 'ق',
        l: 'ل', m: 'م', n: 'ن', p: 'ب', r: 'ر', s: 'س', t: 'ت', w: 'و', x: 'كس', z: 'ز',
      };
      if (map[ch]) out += map[ch];
      i += 1;
    }
    return out;
  }

  function transliterateToArabic(latin) {
    if (!latin || !latin.trim()) return '';
    if (/[\u0600-\u06FF]/.test(latin)) return latin.trim();
    return latin
      .trim()
      .split(/[\s-]+/)
      .filter(Boolean)
      .map(transliterateWord)
      .filter(Boolean)
      .join(' ');
  }

  function normalizeArabic(str) {
    return (str || '')
      .toLowerCase()
      .replace(/[أإآ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function setNativeValue(el, value) {
    const proto =
      el.tagName === 'SELECT'
        ? HTMLSelectElement.prototype
        : el.tagName === 'TEXTAREA'
          ? HTMLTextAreaElement.prototype
          : HTMLInputElement.prototype;

    const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
    if (descriptor && descriptor.set) {
      descriptor.set.call(el, value);
    } else {
      el.value = value;
    }

    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new Event('blur', { bubbles: true }));
  }

  function getElementHint(el) {
    const parts = [
      el.name || '',
      el.id || '',
      el.placeholder || '',
      el.getAttribute('aria-label') || '',
      el.getAttribute('formcontrolname') || '',
    ];

    if (el.id) {
      const label = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (label?.textContent) parts.push(label.textContent);
    }
    const parentLabel = el.closest('label');
    if (parentLabel?.textContent) parts.push(parentLabel.textContent);

    // Nusuk often places <label> as a sibling in a wrapper div
    const container = el.closest('.form-group, .field, [class*="field"], [class*="input"]') || el.parentElement?.parentElement;
    if (container) {
      const siblingLabel = container.querySelector('label');
      if (siblingLabel?.textContent) parts.push(siblingLabel.textContent);
    }

    return normalizeArabic(parts.join(' '));
  }

  function getAllEditableInputs() {
    return Array.from(
      document.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="file"]), select')
    ).filter((el) => !el.disabled && !el.readOnly);
  }

  function findInputByPredicate(inputs, predicate) {
    return inputs.find((el) => predicate(getElementHint(el), el));
  }

  function highlightField(el) {
    el.style.outline = '2px solid #C88A2E';
    setTimeout(() => {
      el.style.outline = '';
    }, 2500);
  }

  function showToast(title, subtitle, isWarning = false) {
    const existing = document.getElementById('abk-nusuk-toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.id = 'abk-nusuk-toast';
    Object.assign(toast.style, {
      position: 'fixed',
      bottom: '84px',
      right: '24px',
      zIndex: '2147483647',
      background: isWarning ? '#B82952' : '#0F2942',
      color: '#ffffff',
      border: '2px solid #C88A2E',
      borderRadius: '14px',
      padding: '12px 16px',
      boxShadow: '0 10px 30px rgba(0,0,0,0.28)',
      fontFamily: 'Segoe UI, Tahoma, Arial, sans-serif',
      maxWidth: '340px',
      direction: 'rtl',
      textAlign: 'right',
      lineHeight: '1.5',
    });

    const titleEl = document.createElement('div');
    titleEl.textContent = title;
    titleEl.style.fontWeight = '700';
    titleEl.style.fontSize = '13px';
    titleEl.style.color = '#E8B25D';

    const subEl = document.createElement('div');
    subEl.textContent = subtitle;
    subEl.style.fontSize = '12px';
    subEl.style.marginTop = '3px';
    subEl.style.color = '#f1f5f9';

    toast.appendChild(titleEl);
    toast.appendChild(subEl);
    document.body.appendChild(toast);

    setTimeout(() => {
      toast.style.transition = 'opacity 300ms ease';
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 350);
    }, 4500);
  }

  // Matches English, French & Arabic name fields across Nusuk, airlines, and any web form
  function findNusukNameFields(inputs) {
    const isAr = (h) => h.includes('عربي') || h.includes('arabic') || h.includes('arname') || h.endsWith('ar');

    return {
      firstNameAr: findInputByPredicate(inputs, (h) => isAr(h) && (h.includes('الاسم الاول') || h.includes('الاسم الشخصي') || h.includes('first'))),
      fatherNameAr: findInputByPredicate(inputs, (h) => isAr(h) && (h.includes('اسم الاب') || h.includes('father'))),
      grandNameAr: findInputByPredicate(inputs, (h) => isAr(h) && (h.includes('اسم الجد') || h.includes('grand'))),
      lastNameAr: findInputByPredicate(inputs, (h) => isAr(h) && (h.includes('اسم العائله') || h.includes('الاسم العائلي') || h.includes('اللقب') || h.includes('last') || h.includes('family'))),

      firstNameEn: findInputByPredicate(inputs, (h) => !isAr(h) && (h.includes('الاسم الاول') || h.includes('firstname') || h.includes('first_name') || h.includes('first name') || h.includes('given') || h.includes('prenom') || h.includes('prénom'))),
      fatherNameEn: findInputByPredicate(inputs, (h) => !isAr(h) && (h.includes('اسم الاب') || h.includes('father') || h.includes('middle'))),
      grandNameEn: findInputByPredicate(inputs, (h) => !isAr(h) && (h.includes('اسم الجد') || h.includes('grand'))),
      lastNameEn: findInputByPredicate(inputs, (h) => !isAr(h) && (h.includes('اسم العائله') || h.includes('اللقب') || h.includes('lastname') || h.includes('last_name') || h.includes('last name') || h.includes('family') || h.includes('surname') || h.includes('nom de famille') || /\bnom\b/.test(h))),
    };
  }

  /**
   * Reads existing English names already filled by Nusuk OCR and transliterates them into the Arabic fields!
   */
  function fillArabicNamesFromExistingEnglish() {
    const inputs = getAllEditableInputs();
    const fields = findNusukNameFields(inputs);
    let filled = 0;

    const pairs = [
      [fields.firstNameEn, fields.firstNameAr],
      [fields.fatherNameEn, fields.fatherNameAr],
      [fields.grandNameEn, fields.grandNameAr],
      [fields.lastNameEn, fields.lastNameAr],
    ];

    for (const [enEl, arEl] of pairs) {
      if (enEl && arEl && enEl.value && enEl.value.trim()) {
        const arabicVal = transliterateToArabic(enEl.value);
        if (arabicVal) {
          setNativeValue(arEl, arabicVal);
          highlightField(arEl);
          filled++;
        }
      }
    }

    if (filled > 0) {
      showToast(
        'تمت تعبئة الأسماء بالعربي تلقائياً (ABK)',
        `تم تحويل وتعبئة ${filled} حقل عربي بنجاح — يرجى مراجعتها سريعاً قبل الحفظ.`
      );
    } else {
      showToast(
        'لم يتم العثور على أسماء إنجليزية لتحويلها',
        'تأكد من وجود الاسم الأول أو اسم العائلة بالانجليزي في الصفحة أولاً.',
        true
      );
    }
    return filled;
  }

  function injectFloatingArabicHelperButton() {
    if (document.getElementById('abk-arabic-helper-btn')) return;

    const inputs = getAllEditableInputs();
    const fields = findNusukNameFields(inputs);
    // Only show floating Arabic button on pages that actually have both Arabic and Latin name fields
    if (!(fields.firstNameAr || fields.lastNameAr) || !(fields.firstNameEn || fields.lastNameEn)) return;

    const btn = document.createElement('button');
    btn.id = 'abk-arabic-helper-btn';
    btn.type = 'button';
    btn.textContent = '✨ تعبئة الأسماء بالعربي (ABK)';
    Object.assign(btn.style, {
      position: 'fixed',
      bottom: '24px',
      right: '24px',
      zIndex: '2147483646',
      background: 'linear-gradient(135deg, #0F2942 0%, #134486 100%)',
      color: '#ffffff',
      border: '2px solid #C88A2E',
      borderRadius: '999px',
      padding: '11px 18px',
      fontSize: '13px',
      fontWeight: '700',
      fontFamily: 'Segoe UI, Tahoma, Arial, sans-serif',
      cursor: 'pointer',
      boxShadow: '0 8px 24px rgba(15, 41, 66, 0.30)',
      direction: 'rtl',
    });

    btn.addEventListener('click', fillArabicNamesFromExistingEnglish);
    document.body.appendChild(btn);
  }

  // Watch for Nusuk SPA route/step changes (e.g. ?step=3)
  const observer = new MutationObserver(() => {
    injectFloatingArabicHelperButton();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  setTimeout(injectFloatingArabicHelperButton, 1200);

  function fillSelectElement(select, rawValue) {
    const target = String(rawValue || '').trim().toLowerCase();
    const options = Array.from(select.options);
    const match = options.find((opt) => {
      const val = (opt.value || '').toLowerCase();
      const txt = (opt.textContent || '').trim().toLowerCase();
      if (val === target || txt === target) return true;
      if (target === 'm' && (txt.includes('male') || txt.includes('homme') || txt.includes('ذكر') || val === 'male' || val === 'mr')) return true;
      if (target === 'f' && (txt.includes('female') || txt.includes('femme') || txt.includes('أنثى') || txt.includes('انثى') || val === 'female' || val === 'mrs' || val === 'ms')) return true;
      return txt.includes(target) && target.length >= 2;
    });
    if (match) {
      setNativeValue(select, match.value);
      return true;
    }
    return false;
  }

  function autoFillNusukForm(data) {
    const inputs = getAllEditableInputs();
    const nameFields = findNusukNameFields(inputs);
    let filledCount = 0;

    const assign = (el, val) => {
      if (!el || !val) return;
      if (el.tagName === 'SELECT') {
        if (fillSelectElement(el, val)) { highlightField(el); filledCount++; }
      } else {
        setNativeValue(el, String(val));
        highlightField(el);
        filledCount++;
      }
    };

    // 1. Fill English names
    assign(nameFields.firstNameEn, data.firstName);
    assign(nameFields.lastNameEn, data.lastName);

    // 2. Fill Arabic names (from Gemini/PWA or auto-transliterated)
    const firstAr = data.firstNameAr || transliterateToArabic(data.firstName || '');
    const lastAr = data.lastNameAr || transliterateToArabic(data.lastName || '');
    assign(nameFields.firstNameAr, firstAr);
    assign(nameFields.lastNameAr, lastAr);

    // 3. Fill remaining passport/personal fields (AR + EN + FR)
    const otherMatchers = [
      [data.passportNumber, ['passport', 'passeport', 'documentno', 'docno', 'traveldoc', 'رقم الجواز', 'جواز']],
      [data.nationality, ['nationality', 'nationalite', 'nationalité', 'citizenship', 'الجنسيه']],
      [data.birthDate, ['birth', 'dob', 'naissance', 'تاريخ الميلاد']],
      [data.expiryDate, ['expiry', 'expiration', 'expire', 'تاريخ الانتهاء', 'صلاحيه']],
      [data.gender, ['gender', 'sex', 'sexe', 'الجنس']],
      [data.phone, ['phone', 'mobile', 'telephone', 'téléphone', 'tel', 'الهاتف', 'الجوال']],
      [data.email, ['email', 'e-mail', 'courriel', 'البريد']],
    ];

    for (const [val, keywords] of otherMatchers) {
      if (!val) continue;
      const el = findInputByPredicate(inputs, (h) => keywords.some((kw) => h.includes(normalizeArabic(kw))));
      assign(el, val);
    }

    if (filledCount > 0) {
      showToast(
        'تمت تعبئة بيانات الجواز بنجاح (ABK)',
        `تم ملء ${filledCount} حقل تلقائياً (${firstAr} ${lastAr} • ${data.passportNumber || ''}).`
      );
    } else {
      showToast(
        'تم استلام بيانات الجواز',
        `لم يتم العثور على حقول مطابقة في هذه الصفحة (${data.passportNumber || ''}).`,
        true
      );
    }

    return { filledCount };
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === 'NUSUK_AUTOFILL' && message.payload?.data) {
      const result = autoFillNusukForm(message.payload.data);
      sendResponse({ ok: true, ...result });
      return true;
    }
    if (message?.type === 'FILL_ARABIC_NAMES') {
      const filledCount = fillArabicNamesFromExistingEnglish();
      sendResponse({ ok: true, filledCount });
      return true;
    }
    return false;
  });
})();
