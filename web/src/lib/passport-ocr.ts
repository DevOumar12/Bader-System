import { evaluatePassportExpiry, extractTd3LinesFromText, parseTd3MrzLines } from './mrz';
import { transliterateNameToArabic } from './transliterate';
import type { MrzParsedResult } from './types';

interface CropRect {
  x: number; // 0..1
  y: number; // 0..1
  w: number; // 0..1
  h: number; // 0..1
}

interface PreprocessOptions {
  targetWidth?: number;
  binarize?: boolean;
  thresholdBias?: number;
  contrastBoost?: number;
}

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load passport image'));
    img.src = dataUrl;
  });
}

/**
 * Crops a normalized rectangle from the passport image, upscales it for crisp OCR,
 * converts to grayscale, stretches contrast, and optionally applies Otsu thresholding.
 */
function preprocessCrop(
  img: HTMLImageElement,
  crop: CropRect,
  options: PreprocessOptions = {}
): string {
  const {
    targetWidth = 1600,
    binarize = false,
    thresholdBias = 0,
    contrastBoost = 1.2,
  } = options;

  const sx = Math.max(0, Math.floor(img.naturalWidth * crop.x));
  const sy = Math.max(0, Math.floor(img.naturalHeight * crop.y));
  const sw = Math.max(1, Math.floor(img.naturalWidth * crop.w));
  const sh = Math.max(1, Math.floor(img.naturalHeight * crop.h));

  const scale = sw < targetWidth ? Math.min(3.0, targetWidth / sw) : targetWidth / sw;
  const dw = Math.max(1, Math.round(sw * scale));
  const dh = Math.max(1, Math.round(sh * scale));

  const canvas = document.createElement('canvas');
  canvas.width = dw;
  canvas.height = dh;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return img.src;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);

  const imageData = ctx.getImageData(0, 0, dw, dh);
  const data = imageData.data;
  const pixelCount = dw * dh;
  const grays = new Uint8Array(pixelCount);

  let minG = 255;
  let maxG = 0;

  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const g = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
    grays[p] = g;
    if (g < minG) minG = g;
    if (g > maxG) maxG = g;
  }

  const range = Math.max(1, maxG - minG);
  const hist = new Uint32Array(256);

  for (let p = 0; p < pixelCount; p++) {
    let norm = ((grays[p] - minG) / range) * 255;
    if (contrastBoost !== 1) {
      norm = (norm - 128) * contrastBoost + 128;
    }
    const clamped = norm < 0 ? 0 : norm > 255 ? 255 : Math.round(norm);
    grays[p] = clamped;
    hist[clamped]++;
  }

  if (binarize) {
    // Otsu threshold separates dark Arabic ink from pastel passport rosette patterns
    let sum = 0;
    for (let t = 0; t < 256; t++) sum += t * hist[t];

    let sumB = 0;
    let wB = 0;
    let maxVar = -1;
    let threshold = 135;

    for (let t = 0; t < 256; t++) {
      wB += hist[t];
      if (wB === 0) continue;
      const wF = pixelCount - wB;
      if (wF === 0) break;
      sumB += t * hist[t];
      const mB = sumB / wB;
      const mF = (sum - sumB) / wF;
      const betweenVar = wB * wF * (mB - mF) * (mB - mF);
      if (betweenVar > maxVar) {
        maxVar = betweenVar;
        threshold = t;
      }
    }

    const adjustedThreshold = Math.max(55, Math.min(210, threshold + thresholdBias));

    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      const val = grays[p] < adjustedThreshold ? 0 : 255;
      data[i] = val;
      data[i + 1] = val;
      data[i + 2] = val;
    }
  } else {
    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      const val = grays[p];
      data[i] = val;
      data[i + 1] = val;
      data[i + 2] = val;
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL('image/png');
}

// Common Arabic boilerplate/labels printed on Mauritanian & Arab passports (including common OCR variants)
const ARABIC_BOILERPLATE_PATTERNS: RegExp[] = [
  /الجمهورية/,
  /الإسلامية/,
  /الاسلامية/,
  /الموريتانية/,
  /المملكة/,
  /المغربية/,
  /السعودية/,
  /التونسية/,
  /الجزائرية/,
  /المصرية/,
  /جواز/,
  /سفر/,
  /تاريخ/,
  /الميلاد/,
  /الازدياد/,
  /الإصدار/,
  /الاصدار/,
  /الانتهاء/,
  /الصلاحية/,
  /الجنسية/,
  /مكان/,
  /محل/,
  /الجنس/,
  /انجنس/,
  /امجن/,
  /النوع/,
  /الرمز/,
  /الرقم/,
  /رقم/,
  /الوطني/,
  /السلطة/,
  /المدير/,
  /العام/,
  /للامن/,
  /للأمن/,
  /التوقيع/,
  /توقيع/,
  /المعني/,
  /حامل/,
  /نواكشوط/,
  /انواكشوط/,
  /موريتاني/,
  /موريتانية/,
  /ذكر/,
  /أنثى/,
  /انثى/,
  /^روت$/,
  /^روات$/,
  /^شخصي$/,
  /^عائلي$/,
];

// Tolerant label regexes matching Mauritanian passport labels even with slight Tesseract Arabic OCR quirks
// e.g. "الاسم العائلي" -> "الاسم العتلي" / "الاسم العاتلي" / "الاسم العاثلي" / "الام العتلى"
const SURNAME_LABEL_RE =
  /(?:(?:الاسم|الام)\s*(?:العائلي|العائلى|العاتلي|العاتلى|العاثلي|العتلي|العتلى|العقلي|العثلي)|اسم\s*العائلة|اللقب|العائلي|العتلي|العاتلي|النسب|الشهرة)/;

// e.g. "الاسم الشخصي" -> "الاسم الشخصى" / "الام الشخصى" / "الاسم الشخصمى"
const GIVEN_NAME_LABEL_RE =
  /(?:(?:الاسم|الام)\s*(?:الشخصي|الشخصى|الشخصمى|الشخص|الأول|الاول)|الأسماء|الاسماء|الشخصي|الشخصى)/;

const FULL_NAME_LABEL_RE = /(?:الاسم\s*الكامل|الاسم\s*واللقب|الاسم\s*الثلاثي|الاسم\s*الرباعي)/;

function cleanArabicLine(line: string): string {
  return line
    .replace(/[^\u0600-\u06FF\s]/g, ' ')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // strip diacritics & tatweel
    .replace(/[\u0660-\u0669\u06F0-\u06F9]/g, ' ') // strip Arabic-Indic digits
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanArabicNameValue(raw: string): string {
  const stripped = raw
    .replace(SURNAME_LABEL_RE, ' ')
    .replace(GIVEN_NAME_LABEL_RE, ' ')
    .replace(FULL_NAME_LABEL_RE, ' ')
    .replace(/\b(?:روت|روات|انجنس|امجن|الجنس|سيد)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Drop stray single-letter OCR artifacts (like "ض", "د", "ع") while keeping real 2+ letter Arabic words
  const words = stripped
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !ARABIC_BOILERPLATE_PATTERNS.some((re) => re.test(w)));

  // Rejoin split "ابر اهيم" -> "ابراهيم" (very common Tesseract Arabic split after ر/د/ذ/ز/و/أ)
  const joined = words.join(' ').replace(/\bابر\s+اهيم\b/g, 'ابراهيم');
  return joined.trim();
}

function isBoilerplateOnly(text: string): boolean {
  const cleaned = cleanArabicNameValue(text);
  return cleaned.length < 2;
}

export interface ArabicVizExtraction {
  firstNameAr: string;
  lastNameAr: string;
  candidates: string[];
}

/**
 * Parses raw Arabic OCR text from the Visual Inspection Zone (VIZ) of a passport
 * to extract the printed Arabic given name and surname.
 */
export function parseArabicPassportText(rawArabicText: string): ArabicVizExtraction {
  const rawLines = rawArabicText
    .split(/\r?\n/)
    .map(cleanArabicLine)
    .filter((l) => l.length >= 2);

  let lastNameAr = '';
  let firstNameAr = '';

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i];
    const nextLine = rawLines[i + 1] || '';

    // 1. Full name label
    if (!firstNameAr && !lastNameAr && FULL_NAME_LABEL_RE.test(line)) {
      const sameLineVal = cleanArabicNameValue(line);
      const val =
        sameLineVal.length >= 2
          ? sameLineVal
          : !isBoilerplateOnly(nextLine)
            ? cleanArabicNameValue(nextLine)
            : '';
      if (val) {
        const parts = val.split(/\s+/);
        if (parts.length >= 2) {
          firstNameAr = parts[0];
          lastNameAr = parts.slice(1).join(' ');
        } else {
          firstNameAr = val;
        }
      }
      continue;
    }

    // 2. Surname label (الاسم العائلي / اللقب)
    if (!lastNameAr && SURNAME_LABEL_RE.test(line)) {
      // Look at next 1-2 lines first (Mauritanian passports print the value right below the label)
      const next1 = cleanArabicNameValue(nextLine);
      const next2 = cleanArabicNameValue(rawLines[i + 2] || '');
      if (next1 && !GIVEN_NAME_LABEL_RE.test(nextLine)) {
        lastNameAr = next1;
      } else if (next2 && !GIVEN_NAME_LABEL_RE.test(rawLines[i + 2] || '')) {
        lastNameAr = next2;
      } else {
        const sameLineVal = cleanArabicNameValue(line);
        if (sameLineVal) lastNameAr = sameLineVal;
      }
      continue;
    }

    // 3. Given name label (الاسم الشخصي / الاسم الأول)
    if (!firstNameAr && GIVEN_NAME_LABEL_RE.test(line)) {
      const next1 = cleanArabicNameValue(nextLine);
      const next2 = cleanArabicNameValue(rawLines[i + 2] || '');
      if (next1 && !SURNAME_LABEL_RE.test(nextLine)) {
        firstNameAr = next1;
      } else if (next2 && !SURNAME_LABEL_RE.test(rawLines[i + 2] || '')) {
        firstNameAr = next2;
      } else {
        const sameLineVal = cleanArabicNameValue(line);
        if (sameLineVal) firstNameAr = sameLineVal;
      }
    }
  }

  // Build clean list of non-boilerplate Arabic candidate lines for user quick-pick or fallback
  const candidates: string[] = [];
  const seen = new Set<string>();
  for (const line of rawLines) {
    if (SURNAME_LABEL_RE.test(line) && !cleanArabicNameValue(line)) continue;
    if (GIVEN_NAME_LABEL_RE.test(line) && !cleanArabicNameValue(line)) continue;
    const filtered = cleanArabicNameValue(line);
    if (filtered.length >= 2 && !seen.has(filtered)) {
      seen.add(filtered);
      candidates.push(filtered);
    }
  }

  // Fallback if labels were missed: on Mauritanian passports, Surname is printed above Given Name
  if (!lastNameAr && !firstNameAr && candidates.length >= 2) {
    lastNameAr = candidates[0];
    firstNameAr = candidates[1];
  } else if (!firstNameAr && !lastNameAr && candidates.length === 1) {
    const parts = candidates[0].split(/\s+/);
    if (parts.length >= 2) {
      firstNameAr = parts[0];
      lastNameAr = parts.slice(1).join(' ');
    } else {
      firstNameAr = candidates[0];
    }
  }

  return { firstNameAr, lastNameAr, candidates: candidates.slice(0, 8) };
}

/**
 * Full-page offline Passport OCR using Tesseract.js (tuned for Mauritanian & Arab passports):
 * 1. Crops & normalizes the bottom MRZ strip (grayscale, no destructive binarization) for accurate ICAO TD3 extraction.
 * 2. Crops & Otsu-binarizes the top-right Arabic name column (الاسم العائلي / الاسم الشخصي) to extract the exact printed Arabic name.
 */
export async function runLocalPassportOcr(
  dataUrl: string,
  onProgress?: (stage: 'mrz' | 'arabic') => void
): Promise<MrzParsedResult | null> {
  const img = await loadImage(dataUrl);
  const { createWorker, PSM } = await import('tesseract.js');

  // --- PASS 1: MRZ extraction (grayscale normalized works best with Tesseract LSTM) ---
  onProgress?.('mrz');
  const mrzAttempts: Array<{ rect: CropRect; binarize: boolean }> = [
    { rect: { x: 0.0, y: 0.75, w: 1.0, h: 0.25 }, binarize: false },
    { rect: { x: 0.0, y: 0.62, w: 1.0, h: 0.38 }, binarize: false },
    { rect: { x: 0.0, y: 0.0, w: 1.0, h: 1.0 }, binarize: false },
  ];

  let mrzParsed: MrzParsedResult | null = null;
  const engWorker = await createWorker('eng');
  try {
    await engWorker.setParameters({
      tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<',
      tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
    });

    for (const attempt of mrzAttempts) {
      const processedUrl = preprocessCrop(img, attempt.rect, {
        targetWidth: 2000,
        binarize: attempt.binarize,
        contrastBoost: 1.15,
      });

      const {
        data: { text },
      } = await engWorker.recognize(processedUrl);

      const lines = extractTd3LinesFromText(text);
      if (lines) {
        const candidate = parseTd3MrzLines(lines[0], lines[1], 'tesseract');
        if (!mrzParsed || (candidate.checkDigitsValid && !mrzParsed.checkDigitsValid)) {
          mrzParsed = candidate;
        }
        if (mrzParsed.checkDigitsValid) break;
      }
    }
  } finally {
    await engWorker.terminate();
  }

  // --- PASS 2: Printed Arabic Name extraction ---
  // Priority 1: Mauritanian passport top-right Arabic column (الاسم العائلي / الاسم الشخصي)
  // Priority 2: Wider upper-right zone (handles photos with extra margins or other Arab passports)
  onProgress?.('arabic');
  let arabicViz: ArabicVizExtraction = { firstNameAr: '', lastNameAr: '', candidates: [] };

  try {
    const araWorker = await createWorker('ara');
    try {
      await araWorker.setParameters({
        tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
      });

      const arabicAttempts: Array<{ rect: CropRect; binarize: boolean; thresholdBias: number }> = [
        // Exact Mauritanian passport top-right Arabic column
        { rect: { x: 0.68, y: 0.13, w: 0.32, h: 0.21 }, binarize: true, thresholdBias: 8 },
        // Slightly wider/taller for photos with margins around the passport
        { rect: { x: 0.55, y: 0.10, w: 0.45, h: 0.34 }, binarize: true, thresholdBias: 5 },
      ];

      for (const attempt of arabicAttempts) {
        const vizUrl = preprocessCrop(img, attempt.rect, {
          targetWidth: 1100,
          binarize: attempt.binarize,
          thresholdBias: attempt.thresholdBias,
          contrastBoost: 1.2,
        });

        const {
          data: { text: araText },
        } = await araWorker.recognize(vizUrl);

        const parsed = parseArabicPassportText(araText);
        if (parsed.firstNameAr && parsed.lastNameAr) {
          arabicViz = parsed;
          break;
        }
        // Keep best partial result
        if (
          (parsed.firstNameAr || parsed.lastNameAr) &&
          !(arabicViz.firstNameAr || arabicViz.lastNameAr)
        ) {
          arabicViz = parsed;
        } else if (parsed.candidates.length > arabicViz.candidates.length) {
          arabicViz = {
            ...arabicViz,
            candidates: Array.from(new Set([...arabicViz.candidates, ...parsed.candidates])).slice(0, 8),
          };
        }
      }
    } finally {
      await araWorker.terminate();
    }
  } catch {
    // If Arabic language data fails to load offline, fall back gracefully to transliteration
  }

  const hasPrintedArabic = Boolean(arabicViz.firstNameAr || arabicViz.lastNameAr);

  if (mrzParsed) {
    const finalFirstAr = arabicViz.firstNameAr || transliterateNameToArabic(mrzParsed.firstName);
    const finalLastAr = arabicViz.lastNameAr || transliterateNameToArabic(mrzParsed.lastName);
    return {
      ...mrzParsed,
      firstNameAr: finalFirstAr,
      lastNameAr: finalLastAr,
      arabicSource: hasPrintedArabic ? 'passport_printed' : 'transliterated',
      arabicCandidates: arabicViz.candidates,
    };
  }

  if (hasPrintedArabic || arabicViz.candidates.length > 0) {
    const expiryInfo = evaluatePassportExpiry('');
    return {
      passportNumber: '',
      firstName: '',
      lastName: '',
      firstNameAr: arabicViz.firstNameAr,
      lastNameAr: arabicViz.lastNameAr,
      arabicSource: 'passport_printed',
      arabicCandidates: arabicViz.candidates,
      nationality: 'MRT',
      issuingState: 'MRT',
      birthDate: '',
      expiryDate: '',
      gender: 'M',
      rawLines: [],
      checkDigitsValid: false,
      checkDigitDetails: {
        passportNumber: false,
        birthDate: false,
        expiryDate: false,
        composite: false,
      },
      expiresWithinSixMonths: expiryInfo.expiresWithinSixMonths,
      isExpired: expiryInfo.isExpired,
      source: 'tesseract',
      warnings: ['mrz_not_detected_arabic_only'],
    };
  }

  return null;
}
