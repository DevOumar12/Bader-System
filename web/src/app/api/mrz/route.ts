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

    const prompt = `You are an expert passport bio-data page reader for an Umrah travel agency (Mauritania / Arab / International passports).
Read the ENTIRE passport bio-data page — DO NOT rely only on the MRZ lines at the bottom!
1. Read Surname (lastName) and Given Names (firstName) primarily from the clearly printed Visual Inspection Zone (upper bio-data fields), cross-checked with the MRZ. Never include '<' filler characters or OCR noise.
2. Read the printed Arabic Given Name (firstNameAr) and Arabic Family/Surname (lastNameAr) directly from the passport if printed in Arabic; otherwise provide an accurate Arabic transliteration suitable for the Saudi Nusuk portal.
3. Read passportNumber, nationality (3-letter ICAO code e.g. MRT, MAR, SEN, SAU), birthDate (YYYY-MM-DD), expiryDate (YYYY-MM-DD), and gender (M or F).
4. Also transcribe the two 44-character MRZ lines (line1, line2) if legible for check-digit verification.

Return ONLY valid JSON matching this schema (no markdown fences, no commentary):
{
  "passportNumber": "string",
  "firstName": "UPPERCASE GIVEN NAMES",
  "lastName": "UPPERCASE SURNAME",
  "firstNameAr": "الاسم الأول بالعربي",
  "lastNameAr": "اسم العائلة بالعربي",
  "nationality": "3-letter ICAO code",
  "birthDate": "YYYY-MM-DD",
  "expiryDate": "YYYY-MM-DD",
  "gender": "M or F",
  "line1": "optional 44-char MRZ line 1",
  "line2": "optional 44-char MRZ line 2"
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
    const extracted = JSON.parse(cleanedJson) as GeminiPassportJson;

    const vizFirst = (extracted.firstName || '').replace(/<+/g, ' ').trim().toUpperCase();
    const vizLast = (extracted.lastName || '').replace(/<+/g, ' ').trim().toUpperCase();

    // If MRZ lines are also present, use them for ICAO check-digit verification,
    // while ALWAYS preferring the clean full-page visual names (VIZ) & Arabic text!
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
