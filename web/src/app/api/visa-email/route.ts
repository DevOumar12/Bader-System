import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

/**
 * Optional local fallback route for Brevo Email when running without Supabase Edge Functions.
 * In production, the PWA invokes the Supabase Edge Function `send-visa-email` directly.
 */
export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.BREVO_API_KEY;
    const senderEmail = process.env.BREVO_SENDER_EMAIL || 'visas@badr-alkoubra.com';
    const senderName = process.env.BREVO_SENDER_NAME || 'Agence Badr Al Koubra (ABK)';

    if (!apiKey) {
      return NextResponse.json(
        {
          error: 'BREVO_API_KEY not configured on Next.js server. Deploy Supabase Edge Function `send-visa-email` or set BREVO_API_KEY in .env.local.',
        },
        { status: 503 }
      );
    }

    const body = (await req.json()) as {
      toEmail: string;
      fullName: string;
      passportNumber: string;
      packageName?: string;
      signedUrl: string;
      pdfBase64?: string;
    };

    if (!body.toEmail || !body.fullName || !body.passportNumber || !body.signedUrl) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const htmlContent = `
      <div style="font-family:Segoe UI,Arial,sans-serif;max-width:600px;margin:auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
        <div style="background:#0B1F3A;color:#fff;padding:24px;border-bottom:4px solid #C9A227;text-align:center;">
          <h2 style="margin:0;">Agence Badr Al Koubra (ABK)</h2>
          <p style="margin:6px 0 0;color:#e2e8f0;">تأشيرة العمرة جاهزة • Visa Omra Émis</p>
        </div>
        <div style="padding:24px;">
          <p dir="rtl" style="text-align:right;">السلام عليكم ورحمة الله وبركاته، بشرى سارة <strong>${body.fullName}</strong>، صدرت تأشيرة العمرة بنجاح.</p>
          <p>Assalamou Alaikoum, bonne nouvelle <strong>${body.fullName}</strong>, votre visa Omra a été émis avec succès.</p>
          <p><strong>Passeport / رقم الجواز:</strong> ${body.passportNumber}</p>
          <p><strong>Package / الباقة:</strong> ${body.packageName || 'Umrah Package'}</p>
          <p style="text-align:center;margin:24px 0;">
            <a href="${body.signedUrl}" style="background:#7A1C2E;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;">
              Télécharger le Visa (PDF) • تحميل التأشيرة
            </a>
          </p>
        </div>
      </div>
    `;

    const payload: Record<string, unknown> = {
      sender: { name: senderName, email: senderEmail },
      to: [{ email: body.toEmail, name: body.fullName }],
      subject: `Umrah Visa Issued - ${body.fullName} | Agence Badr Al Koubra (ABK)`,
      htmlContent,
    };

    if (body.pdfBase64) {
      payload.attachment = [
        {
          name: `ABK-Umrah-Visa-${body.passportNumber}.pdf`,
          content: body.pdfBase64,
        },
      ];
    }

    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return NextResponse.json({ error: 'Brevo request failed', details: data }, { status: 502 });
    }

    return NextResponse.json({ success: true, messageId: data?.messageId ?? null });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unexpected server error' },
      { status: 500 }
    );
  }
}
