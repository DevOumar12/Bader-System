import type { DevisRecord, InvoiceRecord } from './agency-records';
import { brandingAssets } from './branding-assets';

const UNITS = [
  '',
  'un',
  'deux',
  'trois',
  'quatre',
  'cinq',
  'six',
  'sept',
  'huit',
  'neuf',
  'dix',
  'onze',
  'douze',
  'treize',
  'quatorze',
  'quinze',
  'seize',
  'dix-sept',
  'dix-huit',
  'dix-neuf',
];

const TENS = [
  '',
  'dix',
  'vingt',
  'trente',
  'quarante',
  'cinquante',
  'soixante',
  'soixante',
  'quatre-vingt',
  'quatre-vingt',
];

function underHundred(n: number): string {
  if (n < 20) return UNITS[n];
  const t = Math.floor(n / 10);
  const u = n % 10;

  if (t === 7 || t === 9) {
    const rem = 10 + u;
    if (t === 7 && u === 1) return 'soixante et onze';
    return `${TENS[t]}-${UNITS[rem]}`;
  }

  if (t === 8) {
    if (u === 0) return 'quatre-vingts';
    return `quatre-vingt-${UNITS[u]}`;
  }

  if (u === 0) return TENS[t];
  if (u === 1) return `${TENS[t]} et un`;
  return `${TENS[t]}-${UNITS[u]}`;
}

function underThousand(n: number): string {
  const h = Math.floor(n / 100);
  const rem = n % 100;
  let res = '';

  if (h === 1) {
    res = 'cent';
  } else if (h > 1) {
    res = rem === 0 ? `${UNITS[h]} cents` : `${UNITS[h]} cent`;
  }

  if (rem > 0) {
    res = res ? `${res} ${underHundred(rem)}` : underHundred(rem);
  }
  return res;
}

/**
 * Converts a numeric amount into formal French currency words for Devis & Factures.
 * Example: 89830, 'MRU' -> "Quatre-vingt-neuf mille huit cent trente ouguiyas"
 * Example: 20500, 'MRU' -> "Vingt mille cinq cents ouguiyas"
 */
export function numberToFrenchWords(amount: number, currency = 'MRU'): string {
  const safe = Math.max(0, Math.round(amount));
  const currencyMap: Record<string, [string, string]> = {
    MRU: ['ouguiya', 'ouguiyas'],
    SAR: ['riyal saoudien', 'riyals saoudiens'],
    EUR: ['euro', 'euros'],
    USD: ['dollar', 'dollars'],
  };
  const [sing, plur] = currencyMap[currency] || ['ouguiya', 'ouguiyas'];

  if (safe === 0) {
    return `Zéro ${sing}`;
  }

  const millions = Math.floor(safe / 1_000_000);
  const thousands = Math.floor((safe % 1_000_000) / 1_000);
  const rest = safe % 1_000;

  const parts: string[] = [];

  if (millions > 0) {
    parts.push(millions === 1 ? 'un million' : `${underThousand(millions)} millions`);
  }

  if (thousands > 0) {
    if (thousands === 1) {
      parts.push('mille');
    } else {
      // "quatre-vingts" drops 's' before mille
      const tWords = underThousand(thousands).replace(/quatre-vingts$/, 'quatre-vingt').replace(/cents$/, 'cent');
      parts.push(`${tWords} mille`);
    }
  }

  if (rest > 0) {
    parts.push(underThousand(rest));
  }

  const joined = parts.join(' ').trim();
  const capitalized = joined.charAt(0).toUpperCase() + joined.slice(1);
  return `${capitalized} ${safe > 1 ? plur : sing}`;
}

function formatMoney(n: number): string {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(n) || 0);
}

function formatDateFr(iso: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function escapeHtml(str: string): string {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function openPrintableDocument(title: string, bodyHtml: string) {
  const win = window.open('', '_blank', 'width=900,height=1100');
  if (!win) {
    alert('يرجى السماح بالنوافذ المنبثقة (Pop-ups) لفتح وطباعة ملف PDF.');
    return;
  }

  const origin = window.location.origin;
  const assets = brandingAssets.get();
  const hasCustomLetterhead = Boolean(assets.letterheadDataUrl);
  const hasCustomStamp = Boolean(assets.stampDataUrl);

  const signatureBlock = hasCustomStamp
    ? `<div class="signature-wrap">
        <div class="signature-label">Signature et Cachet</div>
        <img class="stamp-img" src="${assets.stampDataUrl}" alt="Cachet et Signature" />
      </div>`
    : `<div class="signature-wrap">
        <div class="signature-label">Signature et Cachet</div>
      </div>`;

  const finalBody = bodyHtml.replace('<div class="signature">Signature et Cachet</div>', signatureBlock);

  win.document.write(`<!DOCTYPE html>
<html lang="fr" dir="ltr">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: A4; margin: ${hasCustomLetterhead ? '0' : '16mm 14mm'}; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 20px;
      background: #f1f5f9;
      font-family: 'Segoe UI', 'Arial Narrow', Arial, sans-serif;
      color: #111827;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .page {
      width: 210mm;
      min-height: 297mm;
      margin: 0 auto;
      background: #ffffff;
      padding: ${hasCustomLetterhead ? '42mm 14mm 32mm' : '16mm 14mm'};
      box-shadow: 0 10px 30px rgba(0,0,0,0.12);
      position: relative;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .letterhead-bg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      pointer-events: none;
      z-index: 0;
    }
    .page-content {
      position: relative;
      z-index: 1;
      flex: 1;
      display: flex;
      flex-direction: column;
    }
    .toolbar {
      width: 210mm;
      margin: 0 auto 14px;
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }
    .btn {
      border: none;
      border-radius: 10px;
      padding: 10px 18px;
      font-weight: 700;
      font-size: 13px;
      cursor: pointer;
    }
    .btn-primary { background: #0B497D; color: #fff; }
    .btn-close { background: #e2e8f0; color: #0f172a; }
    .letterhead {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 2.5px solid #0B497D;
      padding-bottom: 10px;
      margin-bottom: 16px;
    }
    .lh-left { display: flex; align-items: center; gap: 12px; }
    .lh-logo { width: 58px; height: 58px; object-fit: contain; }
    .lh-brand { font-size: 18px; font-weight: 900; color: #0B497D; letter-spacing: 0.3px; }
    .lh-sub { font-size: 12px; font-weight: 700; color: #C81650; margin-top: 2px; }
    .lh-ar { text-align: right; direction: rtl; }
    .lh-ar-title { font-size: 17px; font-weight: 900; color: #0B497D; }
    .lh-ar-sub { font-size: 11px; color: #475569; margin-top: 2px; }
    .date-row { text-align: right; font-size: 13px; font-weight: 600; margin-bottom: 18px; }
    .doc-title { font-size: 20px; font-weight: 800; letter-spacing: 0.5px; margin: 10px 0 14px; }
    .doc-title-center { text-align: center; }
    .client-row { font-size: 18px; font-weight: 700; margin: 6px 0 18px; }
    table.doc-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
      margin-top: 8px;
      background: rgba(255,255,255,0.86);
    }
    table.doc-table th {
      background: #b8bcc2;
      color: #000;
      font-weight: 800;
      text-transform: uppercase;
      padding: 8px 10px;
      border: 1.5px solid #1f2937;
      text-align: center;
      letter-spacing: 0.3px;
    }
    table.doc-table td {
      border-left: 1.5px solid #1f2937;
      border-right: 1.5px solid #1f2937;
      border-bottom: 1px solid #cbd5e1;
      padding: 7px 10px;
      vertical-align: top;
    }
    table.doc-table tr.last-row td {
      border-bottom: 1.5px solid #1f2937;
    }
    .text-center { text-align: center; }
    .text-right { text-align: right; }
    .bold { font-weight: 700; }
    .summary-wrap {
      display: flex;
      justify-content: flex-end;
      margin-top: 0;
    }
    .summary-wrap.spaced { margin-top: 22px; }
    table.summary-table {
      border-collapse: collapse;
      width: 48%;
      font-size: 13.5px;
      background: rgba(255,255,255,0.9);
    }
    table.summary-table td {
      border: 1.5px solid #1f2937;
      padding: 7px 10px;
    }
    .words-line {
      margin-top: 28px;
      font-size: 14px;
      line-height: 1.6;
    }
    .signature-wrap {
      margin-top: auto;
      padding-top: 36px;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
    }
    .signature-label {
      font-size: 15px;
      font-weight: 700;
      text-decoration: underline;
    }
    .stamp-img {
      margin-top: -6px;
      max-width: 170px;
      max-height: 120px;
      object-fit: contain;
    }
    @media print {
      body { background: #fff; padding: 0; }
      .toolbar { display: none; }
      .page {
        width: 210mm;
        min-height: 297mm;
        box-shadow: none;
        padding: ${hasCustomLetterhead ? '42mm 14mm 32mm' : '0'};
      }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button class="btn btn-primary" onclick="window.print()">حفظ كملف PDF / طباعة (Imprimer PDF)</button>
    <button class="btn btn-close" onclick="window.close()">إغلاق</button>
  </div>
  <div class="page">
    ${hasCustomLetterhead ? `<img class="letterhead-bg" src="${assets.letterheadDataUrl}" alt="En-tête A4" />` : ''}
    <div class="page-content">
      ${
        !hasCustomLetterhead
          ? `<div class="letterhead">
              <div class="lh-left">
                <img class="lh-logo" src="${origin}/icons/abk-logo.png" alt="ABK" />
                <div>
                  <div class="lh-brand">AGENCE BADR AL KOUBRA</div>
                  <div class="lh-sub">Voyages, Billetterie, Hajj &amp; Omra</div>
                </div>
              </div>
              <div class="lh-ar">
                <div class="lh-ar-title">وكالة بدر الكبرى</div>
                <div class="lh-ar-sub">للسفريات والحج والعمرة • نواكشوط</div>
              </div>
            </div>`
          : ''
      }
      ${finalBody}
    </div>
  </div>
  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 350);
    };
  </script>
</body>
</html>`);
  win.document.close();
}

export function openDevisPdf(devis: DevisRecord) {
  const items = devis.items && devis.items.length > 0
    ? devis.items
    : [{ quantity: 1, designation: devis.description || 'Titre de transport aérien', parcours: '', passengerName: '', unitPrice: devis.amount }];

  const total = items.reduce((sum, it) => sum + (Number(it.quantity) || 1) * (Number(it.unitPrice) || 0), 0);
  const words = numberToFrenchWords(total, devis.currency);

  const rowsHtml = items
    .map((it, idx) => {
      const lineTotal = (Number(it.quantity) || 1) * (Number(it.unitPrice) || 0);
      const isLast = idx === items.length - 1;
      return `
        <tr class="${isLast ? 'last-row' : ''}">
          <td class="text-center bold">${it.quantity}</td>
          <td>
            <div class="bold">${escapeHtml(it.designation)}</div>
            ${it.parcours ? `<div class="bold" style="margin-top:4px;">PARCOURS: ${escapeHtml(it.parcours)}</div>` : ''}
            ${it.passengerName ? `<div style="margin-top:5px;">En faveur:<br/>${escapeHtml(it.passengerName)}</div>` : ''}
          </td>
          <td class="text-right">${formatMoney(it.unitPrice)}</td>
          <td class="text-right">${formatMoney(lineTotal)}</td>
        </tr>
      `;
    })
    .join('');

  const body = `
    <div class="date-row">Nouakchott, le ${escapeHtml(formatDateFr(devis.date || devis.validUntil))}</div>
    <div class="doc-title doc-title-center">Devis N° ${escapeHtml(devis.devisNumber)}</div>
    <div class="client-row">CLIENT: ${escapeHtml(devis.clientName)}</div>

    <table class="doc-table">
      <thead>
        <tr>
          <th style="width:12%;">QUANTITE</th>
          <th style="width:52%;">DESIGNATION</th>
          <th style="width:18%;">P/UNITAIRE</th>
          <th style="width:18%;">P/TOTAL</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <div class="summary-wrap">
      <table class="summary-table" style="width:36%; margin-top:-1.5px;">
        <tr>
          <td class="bold" style="width:50%;">TOTAL EN ${escapeHtml(devis.currency)}</td>
          <td class="text-right bold" style="width:50%;">${formatMoney(total)}</td>
        </tr>
      </table>
    </div>

    <div class="words-line">
      <strong>Arrêté le présent devis à la somme de:</strong> ${escapeHtml(words)}
    </div>

    <div class="signature">Signature et Cachet</div>
  `;

  openPrintableDocument(`Devis_${devis.devisNumber}`, body);
}

export function openFacturePdf(facture: InvoiceRecord) {
  const items = facture.items && facture.items.length > 0
    ? facture.items
    : [{ ticketNumber: '', passengerName: facture.clientName, travelClass: 'ECO', parcours: facture.service || '', amount: facture.amount }];

  const total = items.reduce((sum, it) => sum + (Number(it.amount) || 0), 0);
  const acompte = Number(facture.acompte) || 0;
  const netToPay = Math.max(0, total - acompte);
  const words = numberToFrenchWords(netToPay, facture.currency);

  // Pad to at least 4 rows visually like the official template
  const emptyRowsCount = Math.max(0, 4 - items.length);
  const rowsHtml = items
    .map((it, idx) => {
      const isLast = idx === items.length - 1 && emptyRowsCount === 0;
      return `
        <tr class="${isLast ? 'last-row' : ''}">
          <td class="text-center">${escapeHtml(it.ticketNumber)}</td>
          <td class="text-center bold">${escapeHtml(it.passengerName)}</td>
          <td class="text-center">${escapeHtml(it.travelClass)}</td>
          <td class="text-center">${escapeHtml(it.parcours)}</td>
          <td class="text-right">${formatMoney(it.amount)}</td>
        </tr>
      `;
    })
    .join('');

  const fillerRows = Array.from({ length: emptyRowsCount })
    .map(
      (_, idx) => `
      <tr class="${idx === emptyRowsCount - 1 ? 'last-row' : ''}">
        <td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td>
      </tr>`
    )
    .join('');

  const body = `
    <div class="date-row">NOUAKCHOTT, le ${escapeHtml(formatDateFr(facture.date))}</div>
    <div class="client-row">CLIENT : ${escapeHtml(facture.clientName)}</div>
    <div class="doc-title">FACTURE N° ${escapeHtml(facture.invoiceNumber)}</div>

    <table class="doc-table">
      <thead>
        <tr>
          <th style="width:20%;">N° DU BILLET</th>
          <th style="width:30%;">NOM DU PASSAGER</th>
          <th style="width:10%;">CLASSE</th>
          <th style="width:22%;">PARCOURS</th>
          <th style="width:18%;">MONTANT</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
        ${fillerRows}
      </tbody>
    </table>

    <div class="summary-wrap spaced">
      <table class="summary-table">
        <tr>
          <td class="text-center">TOTAL</td>
          <td class="text-right">${formatMoney(total)}</td>
        </tr>
        <tr>
          <td class="text-center">ACOMPTE</td>
          <td class="text-right">${acompte > 0 ? formatMoney(acompte) : ''}</td>
        </tr>
        <tr>
          <td class="text-center bold">NET A PAYER EN ${escapeHtml(facture.currency)}</td>
          <td class="text-right bold">${formatMoney(netToPay)}</td>
        </tr>
      </table>
    </div>

    <div class="words-line">
      <strong>ARRETE LA PRESENTE FACTURE A LA SOMME:</strong> ${escapeHtml(words)}
    </div>

    <div class="signature">Signature et Cachet</div>
  `;

  openPrintableDocument(`Facture_${facture.invoiceNumber}`, body);
}
