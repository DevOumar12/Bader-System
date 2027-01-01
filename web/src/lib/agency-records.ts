'use client';

export interface InvoiceLineItem {
  ticketNumber: string;
  passengerName: string;
  travelClass: string;
  parcours: string;
  amount: number;
}

export interface InvoiceRecord {
  id: string;
  invoiceNumber: string;
  clientName: string;
  phone: string;
  service: string;
  amount: number;
  acompte?: number;
  currency: 'MRU' | 'SAR' | 'EUR' | 'USD';
  status: 'paid' | 'pending';
  date: string;
  items?: InvoiceLineItem[];
}

export interface TicketRecord {
  id: string;
  passengerName: string;
  airline: string;
  pnr: string;
  fromAirport: string;
  toAirport: string;
  travelDate: string;
  price: number;
  currency: 'MRU' | 'SAR' | 'EUR' | 'USD';
  status: 'confirmed' | 'pending' | 'cancelled';
}

export interface DebtRecord {
  id: string;
  clientName: string;
  phone: string;
  reason: string;
  totalAmount: number;
  paidAmount: number;
  currency: 'MRU' | 'SAR' | 'EUR' | 'USD';
  dueDate: string;
  status: 'open' | 'settled';
}

export interface StatementRecord {
  id: string;
  refNumber: string;
  accountName: string;
  period: string;
  totalDebit: number;
  totalCredit: number;
  currency: 'MRU' | 'SAR' | 'EUR' | 'USD';
  date: string;
}

export interface DevisLineItem {
  quantity: number;
  designation: string;
  parcours: string;
  passengerName: string;
  unitPrice: number;
}

export interface DevisRecord {
  id: string;
  devisNumber: string;
  clientName: string;
  phone: string;
  description: string;
  amount: number;
  currency: 'MRU' | 'SAR' | 'EUR' | 'USD';
  date?: string;
  validUntil: string;
  status: 'draft' | 'accepted';
  items?: DevisLineItem[];
}

const KEYS = {
  invoices: 'abk_invoices_v1',
  tickets: 'abk_tickets_v1',
  debts: 'abk_debts_v1',
  statements: 'abk_statements_v1',
  devis: 'abk_devis_v1',
};

function safeRead<T>(key: string, fallback: T[]): T[] {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, items: T[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

export const agencyRecords = {
  // Invoices
  getInvoices(): InvoiceRecord[] {
    return safeRead<InvoiceRecord>(KEYS.invoices, []);
  },
  saveInvoices(items: InvoiceRecord[]) {
    safeWrite(KEYS.invoices, items);
  },
  addInvoice(input: Omit<InvoiceRecord, 'id' | 'invoiceNumber'> & { invoiceNumber?: string }): InvoiceRecord {
    const existing = this.getInvoices();
    const now = new Date();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yy = String(now.getFullYear()).slice(-2);
    const autoNum = `${String(existing.length + 2215).padStart(6, '0')}/ABK/${mm}/${yy}`;
    const item: InvoiceRecord = {
      ...input,
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      invoiceNumber: input.invoiceNumber?.trim() || autoNum,
    };
    this.saveInvoices([item, ...existing]);
    return item;
  },
  toggleInvoiceStatus(id: string) {
    const updated = this.getInvoices().map((inv) =>
      inv.id === id ? { ...inv, status: inv.status === 'paid' ? ('pending' as const) : ('paid' as const) } : inv
    );
    this.saveInvoices(updated);
    return updated;
  },
  deleteInvoice(id: string) {
    const updated = this.getInvoices().filter((inv) => inv.id !== id);
    this.saveInvoices(updated);
    return updated;
  },

  // Flight Tickets
  getTickets(): TicketRecord[] {
    return safeRead<TicketRecord>(KEYS.tickets, []);
  },
  saveTickets(items: TicketRecord[]) {
    safeWrite(KEYS.tickets, items);
  },
  addTicket(input: Omit<TicketRecord, 'id'>): TicketRecord {
    const existing = this.getTickets();
    const item: TicketRecord = {
      ...input,
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    };
    this.saveTickets([item, ...existing]);
    return item;
  },
  deleteTicket(id: string) {
    const updated = this.getTickets().filter((t) => t.id !== id);
    this.saveTickets(updated);
    return updated;
  },

  // Debts Ledger
  getDebts(): DebtRecord[] {
    return safeRead<DebtRecord>(KEYS.debts, []);
  },
  saveDebts(items: DebtRecord[]) {
    safeWrite(KEYS.debts, items);
  },
  addDebt(input: Omit<DebtRecord, 'id' | 'status'>): DebtRecord {
    const existing = this.getDebts();
    const status: 'open' | 'settled' = input.paidAmount >= input.totalAmount ? 'settled' : 'open';
    const item: DebtRecord = {
      ...input,
      status,
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    };
    this.saveDebts([item, ...existing]);
    return item;
  },
  settleDebt(id: string) {
    const updated = this.getDebts().map((d) =>
      d.id === id
        ? {
            ...d,
            paidAmount: d.status === 'settled' ? 0 : d.totalAmount,
            status: d.status === 'settled' ? ('open' as const) : ('settled' as const),
          }
        : d
    );
    this.saveDebts(updated);
    return updated;
  },
  deleteDebt(id: string) {
    const updated = this.getDebts().filter((d) => d.id !== id);
    this.saveDebts(updated);
    return updated;
  },

  // Relevé de compte (Account Statements)
  getStatements(): StatementRecord[] {
    return safeRead<StatementRecord>(KEYS.statements, []);
  },
  saveStatements(items: StatementRecord[]) {
    safeWrite(KEYS.statements, items);
  },
  addStatement(input: Omit<StatementRecord, 'id' | 'refNumber'>): StatementRecord {
    const existing = this.getStatements();
    const refNumber = `REL-${String(existing.length + 101).padStart(4, '0')}`;
    const item: StatementRecord = {
      ...input,
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      refNumber,
    };
    this.saveStatements([item, ...existing]);
    return item;
  },
  deleteStatement(id: string) {
    const updated = this.getStatements().filter((s) => s.id !== id);
    this.saveStatements(updated);
    return updated;
  },

  // Devis (Quotes)
  getDevis(): DevisRecord[] {
    return safeRead<DevisRecord>(KEYS.devis, []);
  },
  saveDevis(items: DevisRecord[]) {
    safeWrite(KEYS.devis, items);
  },
  addDevis(input: Omit<DevisRecord, 'id' | 'devisNumber'> & { devisNumber?: string }): DevisRecord {
    const existing = this.getDevis();
    const now = new Date();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yy = String(now.getFullYear()).slice(-2);
    const autoNum = `${String(existing.length + 10002336)}/ABK/${mm}/${yy}`;
    const item: DevisRecord = {
      ...input,
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      devisNumber: input.devisNumber?.trim() || autoNum,
    };
    this.saveDevis([item, ...existing]);
    return item;
  },
  toggleDevisStatus(id: string) {
    const updated = this.getDevis().map((d) =>
      d.id === id ? { ...d, status: d.status === 'accepted' ? ('draft' as const) : ('accepted' as const) } : d
    );
    this.saveDevis(updated);
    return updated;
  },
  deleteDevis(id: string) {
    const updated = this.getDevis().filter((d) => d.id !== id);
    this.saveDevis(updated);
    return updated;
  },
};
