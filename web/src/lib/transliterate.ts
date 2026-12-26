// Smart Latin (French/English) to Arabic Name Transliterator
// Tailored for Mauritanian, Maghrebi, West African, and Arab Umrah pilgrim names.

const EXACT_NAME_DICT: Record<string, string> = {
  // Common Mauritanian & Maghrebi connectors
  ould: 'ولد',
  mint: 'بنت',
  bent: 'بنت',
  bint: 'بنت',
  ben: 'بن',
  ibn: 'بن',
  el: 'ال',
  al: 'ال',
  sidi: 'سيدي',
  sid: 'سيد',
  cheikh: 'الشيخ',
  sheikh: 'الشيخ',
  moulaye: 'مولاي',
  moulay: 'مولاي',
  hadj: 'الحاج',
  haj: 'الحاج',

  // Common Male Names
  mohamed: 'محمد',
  mohammed: 'محمد',
  muhammad: 'محمد',
  mohamad: 'محمد',
  mahmoud: 'محمود',
  ahmed: 'أحمد',
  ahmad: 'أحمد',
  ahmedou: 'أحمدو',
  moustapha: 'مصطفى',
  mustapha: 'مصطفى',
  mustafa: 'مصطفى',
  oumar: 'عمر',
  omar: 'عمر',
  umar: 'عمر',
  othmane: 'عثمان',
  othman: 'عثمان',
  ousmane: 'عثمان',
  ali: 'علي',
  aliou: 'عليو',
  alioune: 'عليون',
  brahim: 'ابراهيم',
  ibrahim: 'ابراهيم',
  ibrahima: 'ابراهيما',
  ismail: 'اسماعيل',
  ismael: 'اسماعيل',
  youssef: 'يوسف',
  youssouf: 'يوسف',
  yusuf: 'يوسف',
  yehdhih: 'يحظيه',
  yahya: 'يحيى',
  salem: 'سالم',
  sallem: 'سالم',
  saad: 'سعد',
  said: 'سعيد',
  saeed: 'سعيد',
  abdou: 'عبده',
  abdallah: 'عبد الله',
  abdallahi: 'عبد الله',
  abdoulaye: 'عبد الله',
  abdel: 'عبد',
  abderrahmane: 'عبد الرحمن',
  abderrahman: 'عبد الرحمن',
  abdelkader: 'عبد القادر',
  abdelaziz: 'عبد العزيز',
  abdelwahab: 'عبد الوهاب',
  abdelvetah: 'عبد الفتاح',
  lemine: 'الأمين',
  lemin: 'الأمين',
  amine: 'الأمين',
  amin: 'أمين',
  hacen: 'الحسن',
  hassen: 'الحسن',
  hassan: 'حسن',
  housseine: 'الحسين',
  housseyn: 'الحسين',
  hussein: 'حسين',
  mokhtar: 'المختار',
  moctar: 'المختار',
  moukhtar: 'المختار',
  babe: 'باب',
  baba: 'بابا',
  babah: 'باباه',
  taleb: 'الطالب',
  dah: 'الداه',
  dahi: 'الداه',
  daha: 'الداه',
  bouh: 'بوه',
  bouha: 'بوه',
  boubacar: 'أبوبكر',
  aboubakr: 'أبوبكر',
  bacar: 'بكار',
  bilal: 'بلال',
  khalifa: 'خليفة',
  khalil: 'خليل',
  khaled: 'خالد',
  khalid: 'خالد',
  karim: 'كريم',
  tarek: 'طارق',
  tarik: 'طارق',
  hamza: 'حمزة',
  harouna: 'هارون',
  haroun: 'هارون',
  moussa: 'موسى',
  issa: 'عيسى',
  idoumou: 'إدومو',
  ely: 'إعلي',
  fall: 'فال',
  vall: 'فال',
  diallo: 'جالو',
  ba: 'با',
  sy: 'سي',
  sow: 'صو',
  ndoye: 'ندوي',
  kane: 'كان',
  ndiaye: 'نداي',
  camara: 'كمارا',
  traore: 'تراوري',
  coulibaly: 'كوليبالي',
  keita: 'كيتا',
  sidibe: 'سيديبي',
  seck: 'سيك',
  diop: 'ديوب',
  mbaye: 'مباي',
  sarr: 'صار',
  gueye: 'غاي',
  ly: 'لي',
  barry: 'باري',
  sall: 'صال',
  mahfoudh: 'محفوظ',
  mahfoud: 'محفوظ',
  "m'barek": 'امبارك',
  mbarek: 'امبارك',
  messaoud: 'مسعود',
  mansour: 'منصور',
  nasser: 'ناصر',
  naji: 'الناجي',
  nejib: 'نجيب',
  rached: 'راشد',
  rachid: 'رشيد',
  salah: 'صلاح',
  saleh: 'صالح',
  salih: 'صالح',
  samir: 'سمير',
  souleymane: 'سليمان',
  suleiman: 'سليمان',
  tijani: 'التجاني',
  tourad: 'تراد',
  yarg: 'يارك',
  zeine: 'الزين',
  zeyne: 'الزين',

  // Common Female Names
  metou: 'متو',
  mattou: 'متو',
  mettou: 'متو',
  fatima: 'فاطمة',
  fatimata: 'فاطمتا',
  fatimetou: 'فاطمتو',
  fatimettou: 'فاطمتو',
  fatma: 'فاطمة',
  fatou: 'فاتو',
  fatouma: 'فاطمة',
  aicha: 'عائشة',
  aisha: 'عائشة',
  aichetou: 'عيشتو',
  aichatou: 'عائشتو',
  khadija: 'خديجة',
  khadijetou: 'خديجتو',
  khadijatou: 'خديجتو',
  mariem: 'مريم',
  mariam: 'مريم',
  meryem: 'مريم',
  maryam: 'مريم',
  amina: 'آمنة',
  aminata: 'آمنتا',
  aminetou: 'آمنتو',
  aminettou: 'آمنتو',
  zeinebou: 'زينبو',
  zeynebou: 'زينبو',
  zeinab: 'زينب',
  zainab: 'زينب',
  salma: 'سلمى',
  selma: 'سلمى',
  salimetou: 'سالمتو',
  hawa: 'حواء',
  haoua: 'حواء',
  halima: 'حليمة',
  halimetou: 'حليمتو',
  hafsa: 'حفصة',
  hinda: 'هند',
  hindou: 'هندو',
  houda: 'هدى',
  imen: 'إيمان',
  imane: 'إيمان',
  jamila: 'جميلة',
  lalla: 'لالة',
  leila: 'ليلى',
  leyla: 'ليلى',
  maha: 'مها',
  maimouna: 'ميمونة',
  meimouna: 'ميمونة',
  mounina: 'منينة',
  nabila: 'نبيلة',
  nadia: 'نادية',
  naima: 'نعيمة',
  najat: 'نجاة',
  nezha: 'نزهة',
  noura: 'نورة',
  oumaima: 'أميمة',
  oumou: 'أم',
  rabi: 'ربيعة',
  rabia: 'ربيعة',
  rahma: 'رحمة',
  ramla: 'رملة',
  rokia: 'رقية',
  roukaya: 'رقية',
  safia: 'صفية',
  safiyetou: 'صفيتو',
  sara: 'سارة',
  sarah: 'سارة',
  souad: 'سعاد',
  tahara: 'الطاهرة',
  toutou: 'توتو',
  varha: 'فرحة',
  yasmine: 'ياسمين',
  zahra: 'الزهراء',
  zohra: 'زهرة',
};

function transliterateWordPhonetic(rawWord: string): string {
  const clean = rawWord.toLowerCase().replace(/[^a-z']/g, '');
  if (!clean) return '';

  if (EXACT_NAME_DICT[clean]) {
    return EXACT_NAME_DICT[clean];
  }

  let s = clean.replace(/^'+|'+$/g, '');
  let out = '';
  let i = 0;

  while (i < s.length) {
    const rest = s.slice(i);

    // Multi-character French/English digraphs
    if (rest.startsWith('ou')) {
      out += i === 0 ? 'أو' : 'و';
      i += 2;
      continue;
    }
    if (rest.startsWith('ch') || rest.startsWith('sh')) {
      out += 'ش';
      i += 2;
      continue;
    }
    if (rest.startsWith('kh')) {
      out += 'خ';
      i += 2;
      continue;
    }
    if (rest.startsWith('gh')) {
      out += 'غ';
      i += 2;
      continue;
    }
    if (rest.startsWith('th')) {
      out += 'ث';
      i += 2;
      continue;
    }
    if (rest.startsWith('dh')) {
      out += 'ذ';
      i += 2;
      continue;
    }
    if (rest.startsWith('ph')) {
      out += 'ف';
      i += 2;
      continue;
    }
    if (rest.startsWith('dj')) {
      out += 'ج';
      i += 2;
      continue;
    }
    if (rest.startsWith('ai') || rest.startsWith('ay') || rest.startsWith('ei') || rest.startsWith('ey')) {
      out += i === 0 ? 'أي' : 'ي';
      i += 2;
      continue;
    }
    if (rest.startsWith('ee') || rest.startsWith('ie')) {
      out += 'ي';
      i += 2;
      continue;
    }
    if (rest.startsWith('oo')) {
      out += 'و';
      i += 2;
      continue;
    }

    const ch = s[i];
    const next = s[i + 1] || '';

    // Skip doubled identical consonants (e.g. tt -> ت)
    if (ch === next && !'aeiouy'.includes(ch)) {
      i += 1;
      continue;
    }

    switch (ch) {
      case 'a':
        out += i === 0 ? 'أ' : 'ا';
        break;
      case 'e':
        if (i === 0) out += 'إ';
        else if (i === s.length - 1) out += '';
        break;
      case 'i':
      case 'y':
        out += i === 0 ? 'إي' : 'ي';
        break;
      case 'o':
      case 'u':
        out += i === 0 ? 'أو' : 'و';
        break;
      case 'b':
        out += 'ب';
        break;
      case 'c':
        out += next === 'e' || next === 'i' || next === 'y' ? 'س' : 'ك';
        break;
      case 'd':
        out += 'د';
        break;
      case 'f':
      case 'v':
        out += 'ف';
        break;
      case 'g':
        out += 'غ';
        break;
      case 'h':
        out += 'ه';
        break;
      case 'j':
        out += 'ج';
        break;
      case 'k':
      case 'q':
        out += 'ق';
        break;
      case 'l':
        out += 'ل';
        break;
      case 'm':
        out += 'م';
        break;
      case 'n':
        out += 'ن';
        break;
      case 'p':
        out += 'ب';
        break;
      case 'r':
        out += 'ر';
        break;
      case 's':
        out += 'س';
        break;
      case 't':
        out += 'ت';
        break;
      case 'w':
        out += 'و';
        break;
      case 'x':
        out += 'كس';
        break;
      case 'z':
        out += 'ز';
        break;
      default:
        break;
    }
    i += 1;
  }

  return out;
}

/**
 * Transliterates a full Latin name string (e.g., "METOU", "OULD AHMED", "BOUH") into Arabic.
 */
export function transliterateNameToArabic(latinName: string): string {
  if (!latinName || !latinName.trim()) return '';
  // If already contains Arabic characters, return as-is
  if (/[\u0600-\u06FF]/.test(latinName)) return latinName.trim();

  const words = latinName
    .trim()
    .split(/[\s-]+/)
    .filter(Boolean);

  return words.map(transliterateWordPhonetic).filter(Boolean).join(' ');
}
