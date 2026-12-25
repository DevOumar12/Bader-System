export function sanitizePhoneForWhatsApp(phone: string): string {
  // Strip spaces, dashes, parentheses, and leading '+'
  return phone.replace(/[^\d]/g, '');
}

export function buildWhatsAppMessage(params: {
  language: 'ar' | 'fr';
  fullName: string;
  passportNumber: string;
  visaDownloadLink: string;
}): string {
  const { language, fullName, passportNumber, visaDownloadLink } = params;

  if (language === 'ar') {
    return [
      'السلام عليكم ورحمة الله وبركاته،',
      `بشرى سارة ${fullName}،`,
      'صدرت تأشيرة العمرة الخاصة بكم بنجاح من وكالة بدر الكبرى للحج والعمرة (ABK).',
      `رقم الجواز: ${passportNumber}`,
      `لتحميل مستند التأشيرة (PDF): ${visaDownloadLink}`,
      'نسأل الله أن يتقبل عمرتكم ويجعل رحلتكم ميسرة.',
    ].join('\n');
  }

  return [
    'Assalamou Alaikoum,',
    `Bonne nouvelle ${fullName},`,
    'Votre visa Omra a été émis avec succès via Agence Badr Al Koubra (ABK).',
    `Passeport : ${passportNumber}`,
    `Téléchargez votre visa (PDF) ici : ${visaDownloadLink}`,
    'Omra Moubaraka et bon voyage.',
  ].join('\n');
}

export function buildWhatsAppUrl(params: {
  phone: string;
  language: 'ar' | 'fr';
  fullName: string;
  passportNumber: string;
  visaDownloadLink: string;
}): string {
  const cleanPhone = sanitizePhoneForWhatsApp(params.phone);
  const text = buildWhatsAppMessage({
    language: params.language,
    fullName: params.fullName,
    passportNumber: params.passportNumber,
    visaDownloadLink: params.visaDownloadLink,
  });

  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
}
