import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { evaluatePassportExpiry, parseTd3MrzLines } from '@/lib/mrz';
import { transliterateNameToArabic } from '@/lib/transliterate';

export const runtime = 'nodejs';

interface GeminiMrzJson {
  line1?: string;
  line2?: string;
  passportNumber?: string;
  firstName?: string;
  lastName?: string;
  firstNameAr?: string;
  lastNameAr?: string;
  nationality?: string;
  birthDate?: string;
  expiryDate?: string;
  gender?: 'M' | 'F';
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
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
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

    const prompt = `You are an expert ICAO 9303 Passport MRZ (TD3) extractor for an Umrah travel agency.
Examine the passport bio-data page image and extract the exact two 44-character MRZ lines at the bottom, plus the structured fields.
IMPORTANT: Also extract the Arabic first name and Arabic family/last name printed on the passport page (or if not printed in Arabic, provide an accurate Arabic transliteration suitable for the Saudi Nusuk Umrah portal).
Return ONLY valid JSON matching this schema (no markdown fences, no commentary):
{
  "line1": "44-char uppercase MRZ line 1 using < fillers",
  "line2": "44-char uppercase MRZ line 2 using < fillers",
  "passportNumber": "string",
  "firstName": "UPPERCASE GIVEN NAMES",
  "lastName": "UPPERCASE SURNAME",
  "firstNameAr": "الاسم الأول بالعربي",
  "lastNameAr": "اسم العائلة بالعربي",
  "nationality": "3-letter ICAO code e.g. MRT, MAR, SEN, SAU",
  "birthDate": "YYYY-MM-DD",
  "expiryDate": "YYYY-MM-DD",
  "gender": "M or F"
}`;

    const response = await ai.models.generateContent({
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

    const rawText = response.text?.trim() || '';
    if (!rawText) {
      return NextResponse.json({ error: 'Empty response from Gemini', fallbackSuggested: true }, { status: 502 });
    }

    const cleanedJson = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const extracted = JSON.parse(cleanedJson) as GeminiMrzJson;

    // Prefer deterministic ICAO TD3 parsing + check digit verification when MRZ lines are present
    if (extracted.line1 && extracted.line2 && extracted.line1.length >= 36 && extracted.line2.length >= 36) {
      const parsed = parseTd3MrzLines(extracted.line1, extracted.line2, 'gemini');
      parsed.firstNameAr = extracted.firstNameAr?.trim() || transliterateNameToArabic(parsed.firstName);
      parsed.lastNameAr = extracted.lastNameAr?.trim() || transliterateNameToArabic(parsed.lastName);
      return NextResponse.json({ result: parsed });
    }

    // Fallback to structured fields returned by Gemini if MRZ lines were partially obscured
    const expiryInfo = evaluatePassportExpiry(extracted.expiryDate || '');
    const fn = (extracted.firstName || '').toUpperCase().trim();
    const ln = (extracted.lastName || '').toUpperCase().trim();
    return NextResponse.json({
      result: {
        passportNumber: (extracted.passportNumber || '').toUpperCase().trim(),
        firstName: fn,
        lastName: ln,
        firstNameAr: extracted.firstNameAr?.trim() || transliterateNameToArabic(fn),
        lastNameAr: extracted.lastNameAr?.trim() || transliterateNameToArabic(ln),
        nationality: (extracted.nationality || '').toUpperCase().trim(),
        issuingState: (extracted.nationality || '').toUpperCase().trim(),
        birthDate: extracted.birthDate || '',
        expiryDate: extracted.expiryDate || '',
        gender: extracted.gender === 'F' ? 'F' : 'M',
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
        source: 'gemini',
        warnings: [
          'mrz_lines_not_detected',
          ...(expiryInfo.isExpired
            ? ['passport_expired']
            : expiryInfo.expiresWithinSixMonths
              ? ['passport_expiring_soon']
              : []),
        ],
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Gemini MRZ extraction failed';
    return NextResponse.json({ error: message, fallbackSuggested: true }, { status: 500 });
  }
}
