// Supabase Edge Function: send-visa-email
// Sends an official Agence Badr Al Koubra (ABK) HTML email with the Visa PDF attached via Brevo
// and logs the delivery in public.notification_logs.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import { encodeBase64 } from 'https://deno.land/std@0.224.0/encoding/base64.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface SendVisaEmailPayload {
  pilgrimId: string;
  language?: 'ar' | 'fr';
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function buildEmailHtml(params: {
  fullName: string;
  passportNumber: string;
  packageName: string;
  signedUrl: string;
}): string {
  const fullName = escapeHtml(params.fullName);
  const passportNumber = escapeHtml(params.passportNumber);
  const packageName = escapeHtml(params.packageName);
  const signedUrl = escapeHtml(params.signedUrl);

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Umrah Visa Issued - Agence Badr Al Koubra (ABK)</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f6f9;font-family:'Segoe UI',Tahoma,Arial,sans-serif;color:#1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="640" cellspacing="0" cellpadding="0" style="max-width:640px;width:100%;background:#ffffff;border-radius:14px;overflow:hidden;box-shadow:0 8px 30px rgba(11,31,58,0.12);">
          <!-- Official ABK Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#0B1F3A 0%,#16355F 65%,#7A1C2E 100%);padding:28px 32px;border-bottom:4px solid #C9A227;text-align:center;">
              <div style="color:#C9A227;font-size:12px;letter-spacing:2px;text-transform:uppercase;font-weight:700;">
                AGENCE BADR AL KOUBRA POUR LE HAJJ &amp; LA OMRA (ABK)
              </div>
              <h1 style="margin:10px 0 4px;color:#ffffff;font-size:24px;font-weight:700;">
                تأشيرة العمرة جاهزة • Visa Omra Émis
              </h1>
              <p style="margin:0;color:#e2e8f0;font-size:14px;">
                وكالة بدر الكبرى للحج والعمرة
              </p>
            </td>
          </tr>

          <!-- Bilingual Body -->
          <tr>
            <td style="padding:28px 32px;">
              <!-- Arabic Section -->
              <div dir="rtl" style="text-align:right;margin-bottom:24px;padding-bottom:20px;border-bottom:1px solid #e2e8f0;">
                <p style="margin:0 0 10px;font-size:16px;line-height:1.7;">
                  السلام عليكم ورحمة الله وبركاته،<br/>
                  بشرى سارة <strong>${fullName}</strong>، صدرت تأشيرة العمرة الخاصة بكم بنجاح من وكالة بدر الكبرى للحج والعمرة (ABK).
                </p>
              </div>

              <!-- French Section -->
              <div dir="ltr" style="text-align:left;margin-bottom:24px;">
                <p style="margin:0 0 10px;font-size:15px;line-height:1.6;">
                  Assalamou Alaikoum,<br/>
                  Bonne nouvelle <strong>${fullName}</strong>, votre visa Omra a été émis avec succès via <strong>Agence Badr Al Koubra (ABK)</strong>.
                </p>
              </div>

              <!-- Details Card -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid #7A1C2E;border-radius:8px;margin-bottom:24px;">
                <tr>
                  <td style="padding:16px 20px;font-size:14px;line-height:1.8;">
                    <div><strong>Pilgrim / المعتمر:</strong> ${fullName}</div>
                    <div><strong>Passport No. / رقم الجواز:</strong> <span style="font-family:monospace;font-weight:700;color:#0B1F3A;">${passportNumber}</span></div>
                    <div><strong>Package / الباقة:</strong> ${packageName}</div>
                  </td>
                </tr>
              </table>

              <!-- CTA Button -->
              <div style="text-align:center;margin:28px 0;">
                <a href="${signedUrl}" style="display:inline-block;background:#0B1F3A;color:#ffffff;text-decoration:none;padding:14px 28px;border-radius:8px;font-weight:700;font-size:15px;border:2px solid #C9A227;">
                  Télécharger le Visa (PDF) • تحميل التأشيرة
                </a>
                <p style="margin:10px 0 0;font-size:12px;color:#64748b;">
                  The Visa PDF is also attached to this email. This secure download link expires in 7 days.<br/>
                  مستند التأشيرة مرفق أيضاً بهذا البريد، والرابط المباشر صالح لمدة 7 أيام.
                </p>
              </div>

              <!-- Pre-departure Travel Reminders -->
              <div style="background:#fffbeb;border:1px solid #f59e0b;border-radius:8px;padding:16px 20px;margin-top:20px;">
                <div style="font-weight:700;color:#92400e;margin-bottom:8px;font-size:14px;">
                  Pre-Departure Travel Reminders • تذكيرات مهمة قبل السفر
                </div>
                <ul style="margin:0;padding-left:18px;font-size:13px;color:#78350f;line-height:1.7;">
                  <li>Print a clear physical copy of your Visa PDF / طباعة نسخة ورقية واضحة من التأشيرة.</li>
                  <li>Ensure your passport has at least 6 months validity / التأكد من صلاحية الجواز لأكثر من 6 أشهر.</li>
                  <li>Arrive at the airport at least 3 hours before departure / الحضور إلى المطار قبل الإقلاع بـ 3 ساعات على الأقل.</li>
                </ul>
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#0B1F3A;color:#cbd5e1;padding:18px 32px;text-align:center;font-size:12px;">
              © ${new Date().getFullYear()} Agence Badr Al Koubra for Hajj &amp; Umrah (ABK) — Omra Moubaraka • عمرة مقبولة وسعي مشكور
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const brevoApiKey = Deno.env.get('BREVO_API_KEY');
    const senderEmail = Deno.env.get('BREVO_SENDER_EMAIL') || 'visas@badr-alkoubra.com';
    const senderName = Deno.env.get('BREVO_SENDER_NAME') || 'Agence Badr Al Koubra (ABK)';

    if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceRoleKey) {
      return new Response(JSON.stringify({ error: 'Missing Supabase environment variables' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!brevoApiKey) {
      return new Response(JSON.stringify({ error: 'BREVO_API_KEY is not configured in Edge Function secrets' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // 1. Authenticate caller via JWT
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // 2. Parse request body
    const { pilgrimId } = (await req.json()) as SendVisaEmailPayload;
    if (!pilgrimId) {
      return new Response(JSON.stringify({ error: 'pilgrimId is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const adminClient = createClient(supabaseUrl, supabaseServiceRoleKey);

    // 3. Fetch pilgrim + package details
    const { data: pilgrim, error: pilgrimError } = await adminClient
      .from('pilgrims')
      .select('*, umrah_packages(name)')
      .eq('id', pilgrimId)
      .single();

    if (pilgrimError || !pilgrim) {
      return new Response(JSON.stringify({ error: 'Pilgrim not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!pilgrim.email) {
      return new Response(JSON.stringify({ error: 'Pilgrim does not have an email address' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!pilgrim.visa_pdf_path) {
      return new Response(JSON.stringify({ error: 'No Visa PDF uploaded for this pilgrim' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // 4. Download Visa PDF & generate a 7-day Signed URL
    const { data: pdfBlob, error: downloadError } = await adminClient.storage
      .from('visas')
      .download(pilgrim.visa_pdf_path);

    if (downloadError || !pdfBlob) {
      return new Response(JSON.stringify({ error: `Failed to download Visa PDF: ${downloadError?.message}` }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: signedData, error: signedError } = await adminClient.storage
      .from('visas')
      .createSignedUrl(pilgrim.visa_pdf_path, 60 * 60 * 24 * 7); // 7 days

    if (signedError || !signedData?.signedUrl) {
      return new Response(JSON.stringify({ error: `Failed to generate Signed URL: ${signedError?.message}` }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const pdfBytes = new Uint8Array(await pdfBlob.arrayBuffer());
    const pdfBase64 = encodeBase64(pdfBytes);

    const fullName = `${pilgrim.first_name} ${pilgrim.last_name}`.trim();
    const packageName = pilgrim.umrah_packages?.name || 'Umrah Package / باقة العمرة';
    const htmlContent = buildEmailHtml({
      fullName,
      passportNumber: pilgrim.passport_number,
      packageName,
      signedUrl: signedData.signedUrl,
    });

    // 5. Send email via Brevo API
    const brevoResponse = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': brevoApiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: [{ email: pilgrim.email, name: fullName }],
        subject: `Umrah Visa Issued - ${fullName} | Agence Badr Al Koubra (ABK)`,
        htmlContent,
        attachment: [
          {
            name: `ABK-Umrah-Visa-${pilgrim.passport_number}.pdf`,
            content: pdfBase64,
          },
        ],
      }),
    });

    const brevoResult = await brevoResponse.json().catch(() => ({}));
    const deliveryStatus = brevoResponse.ok ? 'sent' : 'failed';

    // 6. Log to notification_logs
    await adminClient.from('notification_logs').insert({
      pilgrim_id: pilgrim.id,
      channel: 'email',
      recipient: pilgrim.email,
      status: deliveryStatus,
      sent_by: user.id,
      metadata: {
        provider: 'brevo',
        messageId: brevoResult?.messageId ?? null,
        error: brevoResponse.ok ? null : brevoResult,
      },
    });

    if (!brevoResponse.ok) {
      return new Response(JSON.stringify({ error: 'Brevo email delivery failed', details: brevoResult }), {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // 7. Update pilgrim record
    await adminClient
      .from('pilgrims')
      .update({
        visa_status: 'notified',
        workflow_status: 'Notified',
        visa_pdf_url: signedData.signedUrl,
      })
      .eq('id', pilgrim.id);

    return new Response(
      JSON.stringify({
        success: true,
        messageId: brevoResult?.messageId ?? null,
        signedUrl: signedData.signedUrl,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected error';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
