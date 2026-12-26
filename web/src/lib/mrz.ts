import { parse } from 'mrz';
import type { MrzParsedResult } from './types';

const WEIGHTS = [7, 3, 1];

export function computeIcaoCheckDigit(input: string): number {
  let sum = 0;
  const normalized = input.toUpperCase();
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    let val = 0;
    if (ch >= '0' && ch <= '9') {
      val = ch.charCodeAt(0) - 48;
    } else if (ch >= 'A' && ch <= 'Z') {
      val = ch.charCodeAt(0) - 55; // A=10 .. Z=35
    } else {
      val = 0; // '<' and any filler
    }
    sum += val * WEIGHTS[i % 3];
  }
  return sum % 10;
}

export function verifyCheckDigit(field: string, expectedChar: string): boolean {
  if (!/^[0-9]$/.test(expectedChar)) return false;
  return computeIcaoCheckDigit(field) === Number(expectedChar);
}

/**
 * Converts YYMMDD from MRZ to YYYY-MM-DD.
 */
export function mrzDateToIso(yymmdd: string, type: 'birth' | 'expiry'): string {
  if (!/^\d{6}$/.test(yymmdd)) return '';
  const yy = Number(yymmdd.slice(0, 2));
  const mm = yymmdd.slice(2, 4);
  const dd = yymmdd.slice(4, 6);
  const currentTwoDigitYear = new Date().getFullYear() % 100;

  let year: number;
  if (type === 'birth') {
    year = yy > currentTwoDigitYear ? 1900 + yy : 2000 + yy;
  } else {
    year = yy >= 80 ? 1900 + yy : 2000 + yy;
  }

  return `${year}-${mm}-${dd}`;
}

export function evaluatePassportExpiry(expiryIso: string): {
  isExpired: boolean;
  expiresWithinSixMonths: boolean;
} {
  if (!expiryIso || !/^\d{4}-\d{2}-\d{2}$/.test(expiryIso)) {
    return { isExpired: false, expiresWithinSixMonths: false };
  }
  const now = new Date();
  const expiry = new Date(`${expiryIso}T00:00:00Z`);
  if (Number.isNaN(expiry.getTime())) {
    return { isExpired: false, expiresWithinSixMonths: false };
  }

  const sixMonthsFromNow = new Date(now);
  sixMonthsFromNow.setMonth(sixMonthsFromNow.getMonth() + 6);

  return {
    isExpired: expiry.getTime() < now.getTime(),
    expiresWithinSixMonths: expiry.getTime() < sixMonthsFromNow.getTime(),
  };
}

/**
 * Cleans OCR noise from a TD3 MRZ Line 1 (e.g. ">>SP<MRTBRAHIM<COUMARCCCLCLCLLLLCCCCC<<<<<<N")
 * and extracts issuingState, lastName, and firstName cleanly.
 */
export function sanitizeTd3Line1(rawLine1: string): {
  normalizedLine1: string;
  issuingState: string;
  lastName: string;
  firstName: string;
} {
  let clean = rawLine1.replace(/\s+/g, '').toUpperCase().replace(/[^A-Z0-9<]/g, '');

  // 1. Anchor on "P<" (or "P[A-Z][A-Z]{3}") to strip leading OCR garbage like ">>S"
  const pMatch = clean.match(/P<[A-Z]{3}/) || clean.match(/P[A-Z<][A-Z]{3}/);
  if (pMatch && pMatch.index !== undefined) {
    clean = clean.slice(pMatch.index);
  }

  const issuingState = clean.slice(2, 5).replace(/</g, '');
  let namesZone = clean.slice(5);

  // 2. Strip trailing OCR chevron noise: runs of <, C, L, K (e.g. "CCCLCLCLLLLCCCCC<<<<<<N")
  namesZone = namesZone
    .replace(/<{2,}[A-Z0-9<]*$/, '')
    .replace(/[CLK<]{5,}[A-Z0-9<]*$/, '')
    .replace(/(C{3,}|L{3,}|K{3,})[CLK<A-Z0-9]*$/, '')
    .replace(/<+$/, '');

  // 3. Split surname & given name
  let rawLast = '';
  let rawFirst = '';

  if (namesZone.includes('<<')) {
    const parts = namesZone.split(/<<+/);
    rawLast = parts[0] || '';
    rawFirst = parts.slice(1).join(' ');
  } else if (/<[CLK](?=[A-Z]{3,})/.test(namesZone)) {
    // Common Tesseract artifact: "<<" misread as "<C", "<L", or "<K" (e.g. BRAHIM<COUMAR)
    const parts = namesZone.split(/<[CLK](?=[A-Z]{3,})/);
    rawLast = parts[0] || '';
    rawFirst = parts.slice(1).join(' ');
  } else if (namesZone.includes('<')) {
    const idx = namesZone.indexOf('<');
    rawLast = namesZone.slice(0, idx);
    rawFirst = namesZone.slice(idx + 1);
  } else {
    rawLast = namesZone;
  }

  const cleanToken = (s: string) =>
    s
      .replace(/<+/g, ' ')
      .replace(/\b[CLK]{3,}\b/g, '')
      .replace(/\s+/g, ' ')
      .trim();

  const lastName = cleanToken(rawLast);
  const firstName = cleanToken(rawFirst);

  const rebuilt = `P<${issuingState.padEnd(3, '<')}${lastName.replace(/\s+/g, '<')}<<${firstName.replace(/\s+/g, '<')}`
    .slice(0, 44)
    .padEnd(44, '<');

  return {
    normalizedLine1: rebuilt,
    issuingState,
    lastName,
    firstName,
  };
}

/**
 * Cleans raw OCR output and tries to locate two 44-char TD3 passport MRZ lines.
 */
export function extractTd3LinesFromText(rawText: string): [string, string] | null {
  const candidates = rawText
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, '').toUpperCase().replace(/[^A-Z0-9<]/g, ''))
    .filter((line) => line.length >= 30);

  for (let i = 0; i < candidates.length - 1; i++) {
    const l1 = candidates[i];
    const l2 = candidates[i + 1];
    if (l1.includes('P<') || l1.startsWith('P') || l1.includes('<<')) {
      return [l1, l2.slice(0, 44).padEnd(44, '<')];
    }
  }

  if (candidates.length >= 2) {
    const l1 = candidates[candidates.length - 2];
    const l2 = candidates[candidates.length - 1].slice(0, 44).padEnd(44, '<');
    return [l1, l2];
  }

  return null;
}

/**
 * Parses two ICAO 9303 TD3 passport MRZ lines with OCR noise sanitization + check-digit verification.
 */
export function parseTd3MrzLines(
  line1Input: string,
  line2Input: string,
  source: 'gemini' | 'tesseract' | 'manual' = 'gemini'
): MrzParsedResult {
  const sanitized = sanitizeTd3Line1(line1Input);
  const line1 = sanitized.normalizedLine1;
  const line2 = line2Input.replace(/\s+/g, '').toUpperCase().replace(/[^A-Z0-9<]/g, '').slice(0, 44).padEnd(44, '<');

  const rawPassport = line2.slice(0, 9);
  const passportCheck = line2[9] || '';
  const rawNationality = line2.slice(10, 13).replace(/</g, '');
  const rawBirth = line2.slice(13, 19);
  const birthCheck = line2[19] || '';
  const rawSex = line2[20] === 'F' ? 'F' : 'M';
  const rawExpiry = line2.slice(21, 27);
  const expiryCheck = line2[27] || '';
  const optionalData = line2.slice(28, 42);
  const optionalCheck = line2[42] || '<';
  const compositeCheck = line2[43] || '';

  const passportNumberValid = verifyCheckDigit(rawPassport, passportCheck);
  const birthDateValid = verifyCheckDigit(rawBirth, birthCheck);
  const expiryDateValid = verifyCheckDigit(rawExpiry, expiryCheck);
  const compositeInput =
    rawPassport + passportCheck + rawBirth + birthCheck + rawExpiry + expiryCheck + optionalData + optionalCheck;
  const compositeValid = verifyCheckDigit(compositeInput, compositeCheck);

  let passportNumber = rawPassport.replace(/</g, '').trim();
  let firstName = sanitized.firstName;
  let lastName = sanitized.lastName;
  let nationality = rawNationality || sanitized.issuingState;
  let birthDate = mrzDateToIso(rawBirth, 'birth');
  let expiryDate = mrzDateToIso(rawExpiry, 'expiry');
  let gender: 'M' | 'F' = rawSex;

  // Cross-check with `mrz` library on the sanitized lines
  try {
    const libParsed = parse([line1, line2], { autocorrect: true });
    if (libParsed?.fields) {
      if (libParsed.fields.documentNumber) passportNumber = libParsed.fields.documentNumber.trim();
      if (libParsed.fields.firstName && !firstName) firstName = libParsed.fields.firstName.trim();
      if (libParsed.fields.lastName && !lastName) lastName = libParsed.fields.lastName.trim();
      if (libParsed.fields.nationality) nationality = libParsed.fields.nationality.trim();
      if (libParsed.fields.birthDate) birthDate = mrzDateToIso(libParsed.fields.birthDate, 'birth');
      if (libParsed.fields.expirationDate) expiryDate = mrzDateToIso(libParsed.fields.expirationDate, 'expiry');
      if (libParsed.fields.sex === 'female') gender = 'F';
      if (libParsed.fields.sex === 'male') gender = 'M';
    }
  } catch {
    // Keep sanitized fields
  }

  const { isExpired, expiresWithinSixMonths } = evaluatePassportExpiry(expiryDate);
  const checkDigitsValid = passportNumberValid && birthDateValid && expiryDateValid;

  const warnings: string[] = [];
  if (!passportNumberValid) warnings.push('passport_check_digit_failed');
  if (!birthDateValid) warnings.push('birth_date_check_digit_failed');
  if (!expiryDateValid) warnings.push('expiry_date_check_digit_failed');
  if (!compositeValid) warnings.push('composite_check_digit_failed');
  if (isExpired) warnings.push('passport_expired');
  else if (expiresWithinSixMonths) warnings.push('passport_expiring_soon');

  return {
    passportNumber,
    firstName,
    lastName,
    nationality,
    issuingState: sanitized.issuingState || nationality,
    birthDate,
    expiryDate,
    gender,
    rawLines: [line1, line2],
    checkDigitsValid,
    checkDigitDetails: {
      passportNumber: passportNumberValid,
      birthDate: birthDateValid,
      expiryDate: expiryDateValid,
      composite: compositeValid,
    },
    expiresWithinSixMonths,
    isExpired,
    source,
    warnings,
  };
}
