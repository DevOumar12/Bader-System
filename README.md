# Badr Al Koubra Umrah System (ABK-Umrah) — v2.0

**PWA Passport MRZ Scanner, Nusuk Chrome Extension Bridge & Automated Visa Notification System**
for **Agence Badr Al Koubra for Hajj & Umrah (ABK)**.

## Architecture Overview

```text
d:\Bader Agency System\
├── web/                  # Next.js 15 (App Router) + Tailwind CSS Bilingual PWA (AR RTL / FR LTR)
├── chrome-extension/     # Google Chrome Extension (Manifest V3) for Nusuk Portal Auto-Fill
└── supabase/
    ├── config.toml       # Supabase local/CLI configuration
    ├── migrations/       # PostgreSQL schema, indexes, RLS policies & private `visas` bucket
    └── functions/
        └── send-visa-email/  # Supabase Edge Function for Brevo Email + PDF attachment
```

---

## 1. Quick Start — Mobile & Desktop PWA (`web/`)

```powershell
cd web
copy .env.example .env.local
npm install
npm run dev
```

Open `http://localhost:3000`.

> **Demo Mode:** If `.env.local` is not configured with Supabase credentials yet, the PWA automatically runs in **Local Demo Mode** (using `localStorage`) so you can immediately test the bilingual UI, MRZ validation, sample passport parsing, Visa PDF upload preview, and WhatsApp Click-to-Chat templates.

### Environment Variables (`web/.env.local`)
- `NEXT_PUBLIC_SUPABASE_URL` — Your Supabase Project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Your Supabase Publishable / Anon Key
- `GEMINI_API_KEY` — Server-side Google Gemini API key (`gemini-2.5-flash` primary MRZ extractor; automatically falls back to offline `Tesseract.js` + `mrz` if unavailable)

---

## 2. Supabase Backend Setup (`supabase/`)

1. **Apply Database Migration & Storage Bucket:**
   Run the SQL in `supabase/migrations/20261226000001_init_abk_umrah.sql` via the Supabase Dashboard SQL Editor or `supabase db push`.
   - Creates `staff_profiles`, `umrah_packages`, `pilgrims`, and `notification_logs`
   - Enables Row-Level Security (RLS) on all tables using `TO authenticated` + staff role verification
   - Creates the private `visas` Storage bucket (PDF only, 10MB max) with `SELECT`, `INSERT`, `UPDATE`, and `DELETE` policies

2. **Create Staff Accounts:**
   Create users in **Supabase Auth → Users**, then insert them into `public.staff_profiles` with role `'admin'` or `'officer'`.

3. **Deploy Brevo Email Edge Function:**
   ```powershell
   supabase secrets set BREVO_API_KEY=your-brevo-api-key BREVO_SENDER_EMAIL=visas@badr-alkoubra.com BREVO_SENDER_NAME="Agence Badr Al Koubra (ABK)"
   supabase functions deploy send-visa-email
   ```

---

## 3. Chrome Extension Setup (`chrome-extension/`)

1. Open Google Chrome and navigate to `chrome://extensions`.
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select the `d:\Bader Agency System\chrome-extension` folder.
4. Click the **ABK-Umrah Bridge** extension icon:
   - Expand **Supabase Realtime Settings**, enter your `SUPABASE_URL` and `SUPABASE_ANON_KEY`, and click **Save & Connect**.
   - Scan the displayed **QR Code** from the Mobile PWA (`/scan` page) to pair both devices on `nusuk-scan-{session_id}`.
   - Open the Nusuk pilgrim entry form, scan a passport on your phone, verify the MRZ check digits, and tap **Send to Nusuk** — the form auto-fills in real time!
