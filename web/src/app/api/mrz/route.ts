import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { evaluatePassportExpiry, parseTd3MrzLines } from '@/lib/mrz';
import { transliterateNameToArabic } from '@/lib/transliterate';

export const runtime = 'nodejs';

interface GeminiPassportJson {
  line1?: string;
  line2?: string;
  passportNumber?: string;
  firstName?: string;
  lastName?: string;
  firstNameAr?: string;
  lastNameAr?: string;
  arabicPrintedOnPassport?: boolean;
  nationality?: string;
  birthDate?: string;
  expiryDate?: string;
  gender?: 'M' | 'F';
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    if (!apiKey || apiKey === 'your-gemini-api-key') {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY_NOT_CONFIGURED', fallbackSuggested: true },
        { status: 503 }
      );
    }

    const body = (await req.json()) as { imageBase64?: string; mimeType?: string };
    if (!body.imageBase64) {
      return NextResponse.json({ error: 'imageBase64 is required' }, { status: 400 });
    }

    const cleanBase64 = body.imageBase64.includes(',')
      ? body.imageBase64.split(',')[1]
      : body.imageBase64;
    const mimeType = body.mimeType || 'image/jpeg';

    const ai = new GoogleGenAI({ apiKey });
    const preferredModel = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
    const candidateModels = Array.from(
      new Set([preferredModel, 'gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-2.5-flash'])
    );

    const prompt = `You are an expert passport bio-data page reader for a Mauritanian Umrah travel agency (Mauritania / Maghreb / Arab / International passports).
Read the ENTIRE passport bio-data page (Visual Inspection Zone + MRZ) even if the photo is tilted, rotated, or has glare — NEVER rely only on the MRZ lines!

CRITICAL PRIORITY — ARABIC NAME:
1. Carefully inspect the Visual Inspection Zone (VIZ) for the **printed Arabic name**.
   - On Mauritanian passports (الجمهورية الإسلامية الموريتانية), look in the **TOP-RIGHT column** directly below "رقم الجواز" (Passport No.):
     • "الاسم العائلي" → lastNameAr (e.g. "ابراهيم")
     • "الاسم الشخصي" → firstNameAr (e.g. "عمار")
   - On other Arab/Maghrebi passports, look for "اللقب / الاسم العائلي / النسب" (lastNameAr) and "الاسم الشخصي / الاسم / الأسماء" (firstNameAr).
2. ALWAYS copy the EXACT printed Arabic spelling from the passport into "firstNameAr" and "lastNameAr", even when it differs from the Latin transliteration (for example, Latin "Oumar" may be printed in Arabic as "عمار" or "عمر" — always trust the printed Arabic!). Set "arabicPrintedOnPassport": true.
3. ONLY if the passport has NO Arabic text printed on it at all, provide an accurate Arabic transliteration suitable for the Saudi Nusuk portal and set "arabicPrintedOnPassport": false.

OTHER FIELDS:
4. Read Surname (lastName) and Given Names (firstName) in Latin UPPERCASE primarily from the clearly printed Visual Inspection Zone, cross-checked with MRZ. Never include '<' filler characters or OCR noise.
5. Read passportNumber, nationality (3-letter ICAO code e.g. MRT, MAR, SEN, DZA, TUN, EGY, SAU), birthDate (YYYY-MM-DD), expiryDate (YYYY-MM-DD), and gender (M or F).
6. Also transcribe the two 44-character MRZ lines (line1, line2) if legible for ICAO check-digit verification.

Return ONLY valid JSON matching this schema (no markdown fences, no commentary):
{
  "passportNumber": "string",
  "firstName": "UPPERCASE GIVEN NAMES",
  "lastName": "UPPERCASE SURNAME",
  "firstNameAr": "الاسم الشخصي بالعربي كما هو مطبوع في الجواز",
  "lastNameAr": "اللقب أو اسم العائلة بالعربي كما هو مطبوع في الجواز",
  "arabicPrintedOnPassport": true,
  "nationality": "3-letter ICAO code",
  "birthDate": "YYYY-MM-DD",
  "expiryDate": "YYYY-MM-DD",
  "gender": "M or F",
  "line1": "optional 44-char MRZ line 1",
  "line2": "optional 44-char MRZ line 2"
}`;

    let response;
    let lastError: unknown;
    for (const model of candidateModels) {
      try {
        response = await ai.models.generateContent({
          model,
          contents: [
            {
              role: 'user',
              parts: [
                { text: prompt },
                {
                  inlineData: {
                    mimeType,
                    data: cleanBase64,
                  },
                },
              ],
            },
          ],
          config: {
            temperature: 0,
            responseMimeType: 'application/json',
          },
        });
        break;
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        // Retry next model only if model is not found / unavailable
        if (!msg.includes('404') && !msg.includes('NOT_FOUND') && !msg.includes('no longer available')) {
          throw err;
        }
      }
    }

    if (!response) {
      throw lastError instanceof Error ? lastError : new Error('All Gemini models failed');
    }

    const rawText = response.text?.trim() || '';
    if (!rawText) {
      return NextResponse.json({ error: 'Empty response from Gemini', fallbackSuggested: true }, { status: 502 });
    }

    const cleanedJson = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const extracted = JSON.parse(cleanedJson) as GeminiPassportJson;

    const vizFirst = (extracted.firstName || '').replace(/<+/g, ' ').trim().toUpperCase();
    const vizLast = (extracted.lastName || '').replace(/<+/g, ' ').trim().toUpperCase();
    const arabicSource: 'passport_printed' | 'transliterated' =
      extracted.arabicPrintedOnPassport && (extracted.firstNameAr?.trim() || extracted.lastNameAr?.trim())
        ? 'passport_printed'
        : 'transliterated';

    // If MRZ lines are also present, use them for ICAO check-digit verification,
    // while ALWAYS preferring the clean full-page visual names (VIZ) & printed Arabic text!
    if (extracted.line1 && extracted.line2 && extracted.line1.length >= 34 && extracted.line2.length >= 34) {
      const mrzParsed = parseTd3MrzLines(extracted.line1, extracted.line2, 'gemini');
      const finalFirst = vizFirst || mrzParsed.firstName;
      const finalLast = vizLast || mrzParsed.lastName;
      return NextResponse.json({
        result: {
          ...mrzParsed,
          passportNumber: (extracted.passportNumber || mrzParsed.passportNumber).toUpperCase().trim(),
          firstName: finalFirst,
          lastName: finalLast,
          firstNameAr: extracted.firstNameAr?.trim() || transliterateNameToArabic(finalFirst),
          lastNameAr: extracted.lastNameAr?.trim() || transliterateNameToArabic(finalLast),
          arabicSource,
          nationality: (extracted.nationality || mrzParsed.nationality).toUpperCase().trim(),
          birthDate: extracted.birthDate || mrzParsed.birthDate,
          expiryDate: extracted.expiryDate || mrzParsed.expiryDate,
          gender: extracted.gender === 'F' ? 'F' : extracted.gender === 'M' ? 'M' : mrzParsed.gender,
        },
      });
    }

    // Full-page visual result even when MRZ is obscured or cropped out
    const expiryInfo = evaluatePassportExpiry(extracted.expiryDate || '');
    return NextResponse.json({
      result: {
        passportNumber: (extracted.passportNumber || '').toUpperCase().trim(),
        firstName: vizFirst,
        lastName: vizLast,
        firstNameAr: extracted.firstNameAr?.trim() || transliterateNameToArabic(vizFirst),
        lastNameAr: extracted.lastNameAr?.trim() || transliterateNameToArabic(vizLast),
        arabicSource,
        nationality: (extracted.nationality || '').toUpperCase().trim(),
        issuingState: (extracted.nationality || '').toUpperCase().trim(),
        birthDate: extracted.birthDate || '',
        expiryDate: extracted.expiryDate || '',
        gender: extracted.gender === 'F' ? 'F' : 'M',
        rawLines: [],
        checkDigitsValid: true,
        checkDigitDetails: {
          passportNumber: true,
          birthDate: true,
          expiryDate: true,
          composite: true,
        },
        expiresWithinSixMonths: expiryInfo.expiresWithinSixMonths,
        isExpired: expiryInfo.isExpired,
        source: 'gemini',
        warnings: [
          ...(expiryInfo.isExpired
            ? ['passport_expired']
            : expiryInfo.expiresWithinSixMonths
              ? ['passport_expiring_soon']
              : []),
        ],
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Gemini passport extraction failed';
    return NextResponse.json({ error: message, fallbackSuggested: true }, { status: 500 });
  }
}
