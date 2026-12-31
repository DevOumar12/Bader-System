import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

interface ExchangeApiResponse {
  result?: string;
  base_code?: string;
  time_last_update_utc?: string;
  conversion_rates?: Record<string, number>;
  rates?: Record<string, number>;
  'error-type'?: string;
}

const SUPPORTED_BASES = new Set(['MRU', 'SAR', 'EUR', 'USD', 'AED', 'MAD', 'XOF', 'GBP', 'TRY', 'EGP', 'TND', 'DZD']);

export async function GET(req: NextRequest) {
  const rawBase = (req.nextUrl.searchParams.get('base') || 'SAR').toUpperCase().trim();
  const base = SUPPORTED_BASES.has(rawBase) ? rawBase : 'SAR';

  const apiKey = process.env.EXCHANGERATE_API_KEY?.trim();
  const hasKey = Boolean(apiKey && apiKey !== 'your-exchangerate-api-key');

  const primaryUrl = hasKey
    ? `https://v6.exchangerate-api.com/v6/${encodeURIComponent(apiKey!)}/latest/${base}`
    : `https://open.er-api.com/v6/latest/${base}`;

  try {
    const res = await fetch(primaryUrl, {
      next: { revalidate: 1800 }, // cache 30 minutes
    });

    if (!res.ok) {
      throw new Error(`ExchangeRate API returned HTTP ${res.status}`);
    }

    const data = (await res.json()) as ExchangeApiResponse;
    const rates = data.conversion_rates || data.rates;

    if (data.result !== 'success' || !rates) {
      throw new Error(data['error-type'] || 'Invalid ExchangeRate API response');
    }

    return NextResponse.json({
      base: data.base_code || base,
      rates,
      updatedAt: data.time_last_update_utc || new Date().toISOString(),
      source: hasKey ? 'exchangerate-api' : 'open-er-api',
      hasApiKey: hasKey,
    });
  } catch (error) {
    // If keyed endpoint failed, try the free open.er-api.com endpoint as fallback
    if (hasKey) {
      try {
        const fallbackRes = await fetch(`https://open.er-api.com/v6/latest/${base}`, {
          next: { revalidate: 1800 },
        });
        if (fallbackRes.ok) {
          const fallbackData = (await fallbackRes.json()) as ExchangeApiResponse;
          if (fallbackData.result === 'success' && fallbackData.rates) {
            return NextResponse.json({
              base: fallbackData.base_code || base,
              rates: fallbackData.rates,
              updatedAt: fallbackData.time_last_update_utc || new Date().toISOString(),
              source: 'open-er-api',
              hasApiKey: false,
            });
          }
        }
      } catch {
        // Fall through to error response
      }
    }

    const message = error instanceof Error ? error.message : 'Failed to fetch exchange rates';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
