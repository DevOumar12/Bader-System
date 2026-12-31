export type StaffRole = 'admin' | 'officer';

export type WorkflowStatus =
  | 'Scanned'
  | 'NeedsCorrection'
  | 'Verified'
  | 'SubmittedToNusuk'
  | 'VisaIssued'
  | 'Notified';

export type VisaStatus = 'pending' | 'issued' | 'notified';

export type NotificationChannel = 'whatsapp' | 'email';

export interface UmrahPackage {
  id: string;
  name: string;
  departure_date: string | null;
  price: number | null;
  currency: string;
  created_at: string;
}

export interface Pilgrim {
  id: string;
  passport_number: string;
  first_name: string;
  last_name: string;
  nationality: string;
  birth_date: string; // YYYY-MM-DD
  expiry_date: string; // YYYY-MM-DD
  gender: 'M' | 'F';
  phone: string;
  email: string | null;
  package_id: string | null;
  workflow_status: WorkflowStatus;
  visa_status: VisaStatus;
  visa_pdf_path: string | null;
  visa_pdf_url: string | null;
  created_at: string;
  updated_at?: string;
  umrah_packages?: { name: string } | null;
}

export interface NotificationLog {
  id: string;
  pilgrim_id: string;
  channel: NotificationChannel;
  recipient: string;
  status: 'sent' | 'failed' | 'pending';
  sent_at: string;
  metadata?: Record<string, unknown>;
  pilgrims?: {
    first_name: string;
    last_name: string;
    passport_number: string;
  } | null;
}

export interface MrzParsedResult {
  passportNumber: string;
  firstName: string;
  lastName: string;
  firstNameAr?: string;
  lastNameAr?: string;
  arabicSource?: 'passport_printed' | 'transliterated';
  arabicCandidates?: string[];
  nationality: string;
  issuingState: string;
  birthDate: string; // YYYY-MM-DD
  expiryDate: string; // YYYY-MM-DD
  gender: 'M' | 'F';
  rawLines: [string, string] | [];
  checkDigitsValid: boolean;
  checkDigitDetails: {
    passportNumber: boolean;
    birthDate: boolean;
    expiryDate: boolean;
    composite: boolean;
  };
  expiresWithinSixMonths: boolean;
  isExpired: boolean;
  source: 'gemini' | 'tesseract' | 'manual';
  warnings: string[];
}

export interface NusukBroadcastPayload {
  event: 'passport_scanned';
  sessionId: string;
  timestamp: string;
  data: {
    passportNumber: string;
    firstName: string;
    lastName: string;
    firstNameAr?: string;
    lastNameAr?: string;
    nationality: string;
    birthDate: string; // YYYY-MM-DD
    expiryDate: string; // YYYY-MM-DD
    gender: 'M' | 'F';
    phone?: string;
    email?: string;
  };
}
