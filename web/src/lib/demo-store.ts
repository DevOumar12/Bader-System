import type { NotificationLog, Pilgrim, UmrahPackage } from './types';

const KEYS = {
  packages: 'abk_demo_packages_v2',
  pilgrims: 'abk_demo_pilgrims_v2',
  logs: 'abk_demo_logs_v2',
};

const SEED_PACKAGES: UmrahPackage[] = [
  {
    id: 'pkg-ramadan-2026',
    name: 'باقة عمرة رمضان المبارك 2026 / Pack Omra Ramadan',
    departure_date: '2027-02-18',
    price: 115000,
    currency: 'MRU',
    created_at: new Date().toISOString(),
  },
  {
    id: 'pkg-vip-shaban',
    name: 'باقة العمرة المميزة VIP / Pack Omra VIP',
    departure_date: '2027-01-25',
    price: 165000,
    currency: 'MRU',
    created_at: new Date().toISOString(),
  },
];

const SEED_PILGRIMS: Pilgrim[] = [
  {
    id: 'plg-1001',
    passport_number: 'M12489031',
    first_name: 'MOHAMED',
    last_name: 'OULD AHMED',
    nationality: 'MRT',
    birth_date: '1984-05-14',
    expiry_date: '2030-08-20',
    gender: 'M',
    phone: '+22246123456',
    email: 'mohamed.ahmed@example.com',
    package_id: 'pkg-ramadan-2026',
    workflow_status: 'VisaIssued',
    visa_status: 'issued',
    visa_pdf_path: 'demo/M12489031.pdf',
    visa_pdf_url: 'https://example.com/demo-visa-M12489031.pdf',
    created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
  {
    id: 'plg-1002',
    passport_number: 'M99812044',
    first_name: 'FATIMETOU',
    last_name: 'MINT SALEM',
    nationality: 'MRT',
    birth_date: '1990-11-02',
    expiry_date: '2029-03-10',
    gender: 'F',
    phone: '+22222987654',
    email: 'fatimetou.salem@example.com',
    package_id: 'pkg-vip-shaban',
    workflow_status: 'SubmittedToNusuk',
    visa_status: 'pending',
    visa_pdf_path: null,
    visa_pdf_url: null,
    created_at: new Date(Date.now() - 3600000 * 5).toISOString(),
  },
];

const SEED_LOGS: NotificationLog[] = [
  {
    id: 'log-1001',
    pilgrim_id: 'plg-1001',
    channel: 'whatsapp',
    recipient: '+22246123456',
    status: 'sent',
    sent_at: new Date(Date.now() - 3600000 * 2).toISOString(),
  },
];

function readStore<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      window.localStorage.setItem(key, JSON.stringify(fallback));
      return fallback;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStore<T>(key: string, data: T): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(key, JSON.stringify(data));
}

export const demoStore = {
  getPackages(): UmrahPackage[] {
    return readStore(KEYS.packages, SEED_PACKAGES);
  },
  savePackage(pkg: Omit<UmrahPackage, 'id' | 'created_at'>): UmrahPackage {
    const all = this.getPackages();
    const created: UmrahPackage = {
      ...pkg,
      id: `pkg-${crypto.randomUUID().slice(0, 8)}`,
      created_at: new Date().toISOString(),
    };
    writeStore(KEYS.packages, [created, ...all]);
    return created;
  },
  deletePackage(id: string): void {
    const all = this.getPackages().filter((p) => p.id !== id);
    writeStore(KEYS.packages, all);
  },

  getPilgrims(): Pilgrim[] {
    const pkgs = new Map(this.getPackages().map((p) => [p.id, p.name]));
    return readStore<Pilgrim[]>(KEYS.pilgrims, SEED_PILGRIMS).map((p) => ({
      ...p,
      umrah_packages: p.package_id && pkgs.has(p.package_id) ? { name: pkgs.get(p.package_id)! } : null,
    }));
  },
  upsertPilgrim(pilgrim: Omit<Pilgrim, 'id' | 'created_at'> & { id?: string }): Pilgrim {
    const all = readStore<Pilgrim[]>(KEYS.pilgrims, SEED_PILGRIMS);
    const existingIdx = all.findIndex(
      (p) =>
        (pilgrim.id && p.id === pilgrim.id) ||
        p.passport_number.toUpperCase() === pilgrim.passport_number.toUpperCase()
    );

    if (existingIdx >= 0) {
      const updated: Pilgrim = {
        ...all[existingIdx],
        ...pilgrim,
        updated_at: new Date().toISOString(),
      };
      all[existingIdx] = updated;
      writeStore(KEYS.pilgrims, all);
      return updated;
    }

    const created: Pilgrim = {
      ...pilgrim,
      id: `plg-${crypto.randomUUID().slice(0, 8)}`,
      created_at: new Date().toISOString(),
    };
    writeStore(KEYS.pilgrims, [created, ...all]);
    return created;
  },
  updatePilgrim(id: string, patch: Partial<Pilgrim>): Pilgrim | null {
    const all = readStore<Pilgrim[]>(KEYS.pilgrims, SEED_PILGRIMS);
    const idx = all.findIndex((p) => p.id === id);
    if (idx < 0) return null;
    all[idx] = { ...all[idx], ...patch, updated_at: new Date().toISOString() };
    writeStore(KEYS.pilgrims, all);
    return all[idx];
  },

  getLogs(): NotificationLog[] {
    const pilgrims = new Map(this.getPilgrims().map((p) => [p.id, p]));
    return readStore<NotificationLog[]>(KEYS.logs, SEED_LOGS).map((l) => {
      const p = pilgrims.get(l.pilgrim_id);
      return {
        ...l,
        pilgrims: p
          ? {
              first_name: p.first_name,
              last_name: p.last_name,
              passport_number: p.passport_number,
            }
          : null,
      };
    });
  },
  addLog(log: Omit<NotificationLog, 'id' | 'sent_at'>): NotificationLog {
    const all = readStore<NotificationLog[]>(KEYS.logs, SEED_LOGS);
    const created: NotificationLog = {
      ...log,
      id: `log-${crypto.randomUUID().slice(0, 8)}`,
      sent_at: new Date().toISOString(),
    };
    writeStore(KEYS.logs, [created, ...all]);
    return created;
  },
};
