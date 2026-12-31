import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

export interface FlightRadarItem {
  id: string;
  flightNumber: string;
  callSign?: string | null;
  airlineName: string;
  airlineIata: string;
  airlineIcao?: string | null;
  status: 'active' | 'scheduled' | 'landed' | 'cancelled' | 'delayed' | 'unknown';
  rawStatus?: string | null;
  codeshareStatus?: string | null;
  aircraftModel?: string | null;
  aircraftReg?: string | null;
  departureAirport: string;
  departureIata: string;
  departureIcao?: string | null;
  departureTime: string;
  departureScheduled?: string | null;
  departureRevised?: string | null;
  departureRunway?: string | null;
  departureTerminal?: string | null;
  departureGate?: string | null;
  departureCheckInDesk?: string | null;
  departureDelay?: number | null;
  arrivalAirport: string;
  arrivalIata: string;
  arrivalIcao?: string | null;
  arrivalTime: string;
  arrivalScheduled?: string | null;
  arrivalRevised?: string | null;
  arrivalRunway?: string | null;
  arrivalTerminal?: string | null;
  arrivalGate?: string | null;
  arrivalBaggageBelt?: string | null;
  arrivalDelay?: number | null;
}

interface AeroTime {
  utc?: string;
  local?: string;
}

interface AeroEndpoint {
  airport?: {
    iata?: string;
    icao?: string;
    name?: string;
  };
  scheduledTime?: AeroTime;
  revisedTime?: AeroTime;
  runwayTime?: AeroTime;
  terminal?: string | null;
  gate?: string | null;
  checkInDesk?: string | null;
  baggageBelt?: string | null;
}

interface AeroFlightRaw {
  number?: string;
  callSign?: string;
  status?: string;
  codeshareStatus?: string;
  airline?: {
    name?: string;
    iata?: string;
    icao?: string;
  };
  aircraft?: {
    model?: string;
    reg?: string;
    modeS?: string;
  };
  departure?: AeroEndpoint;
  arrival?: AeroEndpoint;
}

const AIRPORT_NAMES: Record<string, string> = {
  NKC: 'Nouakchott–Oumtounsy',
  JED: 'King Abdulaziz Intl (Jeddah)',
  MED: 'Prince Mohammad Bin Abdulaziz (Madinah)',
  CMN: 'Mohammed V Intl (Casablanca)',
  IST: 'Istanbul Airport',
  CDG: 'Paris Charles de Gaulle',
  DSS: 'Blaise Diagne Intl (Dakar)',
};

const DEMO_FLIGHTS: FlightRadarItem[] = [
  {
    id: 'demo-sv452',
    flightNumber: 'SV452',
    callSign: 'SVA452',
    airlineName: 'Saudia',
    airlineIata: 'SV',
    airlineIcao: 'SVA',
    status: 'active',
    rawStatus: 'EnRoute',
    aircraftModel: 'Boeing 787-9 Dreamliner',
    aircraftReg: 'HZ-AR24',
    departureAirport: 'Nouakchott–Oumtounsy',
    departureIata: 'NKC',
    departureIcao: 'GQNO',
    departureTime: '2026-12-31T14:30:00+00:00',
    departureScheduled: '2026-12-31T14:30:00+00:00',
    departureTerminal: '1',
    departureGate: 'B2',
    departureCheckInDesk: '12-16',
    arrivalAirport: 'King Abdulaziz Intl (Jeddah)',
    arrivalIata: 'JED',
    arrivalIcao: 'OEJN',
    arrivalTime: '2026-12-31T21:15:00+00:00',
    arrivalScheduled: '2026-12-31T21:15:00+00:00',
    arrivalTerminal: '1',
    arrivalGate: 'A14',
    arrivalBaggageBelt: '5',
  },
  {
    id: 'demo-l6104',
    flightNumber: 'L6104',
    callSign: 'MAI104',
    airlineName: 'Mauritania Airlines',
    airlineIata: 'L6',
    airlineIcao: 'MAI',
    status: 'scheduled',
    rawStatus: 'Expected',
    aircraftModel: 'Boeing 737 MAX 8',
    aircraftReg: '5T-CLJ',
    departureAirport: 'Nouakchott–Oumtounsy',
    departureIata: 'NKC',
    departureIcao: 'GQNO',
    departureTime: '2026-12-31T23:10:00+00:00',
    departureScheduled: '2026-12-31T23:10:00+00:00',
    departureTerminal: '1',
    departureGate: 'A3',
    departureCheckInDesk: '4-8',
    arrivalAirport: 'Prince Mohammad Bin Abdulaziz (Madinah)',
    arrivalIata: 'MED',
    arrivalIcao: 'OEMA',
    arrivalTime: '2027-01-01T06:05:00+00:00',
    arrivalScheduled: '2027-01-01T06:05:00+00:00',
    arrivalTerminal: 'INTL',
    arrivalGate: 'G4',
    arrivalBaggageBelt: '2',
  },
];

function normalizeAeroStatus(raw?: string): FlightRadarItem['status'] {
  const s = (raw || '').toLowerCase();
  if (s.includes('enroute') || s.includes('departed') || s.includes('approaching') || s === 'active') {
    return 'active';
  }
  if (s.includes('arrived') || s.includes('landed')) {
    return 'landed';
  }
  if (s.includes('cancel')) {
    return 'cancelled';
  }
  if (s.includes('delay') || s.includes('divert')) {
    return 'delayed';
  }
  return 'scheduled';
}

function normalizeTime(t?: AeroTime): string | null {
  const raw = t?.local || t?.utc || '';
  return raw ? raw.replace(' ', 'T') : null;
}

function pickTime(ep?: AeroEndpoint): string {
  return normalizeTime(ep?.revisedTime) || normalizeTime(ep?.scheduledTime) || '';
}

function mapAeroFlight(
  raw: AeroFlightRaw,
  idx: number,
  fallbackDepIata?: string,
  fallbackArrIata?: string
): FlightRadarItem {
  const flightNumber = (raw.number || 'N/A').replace(/\s+/g, '');
  const airlineIata = (raw.airline?.iata || flightNumber.slice(0, 2)).toUpperCase();
  const depIata = (raw.departure?.airport?.iata || fallbackDepIata || '—').toUpperCase();
  const arrIata = (raw.arrival?.airport?.iata || fallbackArrIata || '—').toUpperCase();

  return {
    id: `${flightNumber}-${depIata}-${arrIata}-${idx}`,
    flightNumber,
    callSign: raw.callSign || null,
    airlineName: raw.airline?.name || 'Airline',
    airlineIata,
    airlineIcao: raw.airline?.icao || null,
    status: normalizeAeroStatus(raw.status),
    rawStatus: raw.status || null,
    codeshareStatus: raw.codeshareStatus || null,
    aircraftModel: raw.aircraft?.model || null,
    aircraftReg: raw.aircraft?.reg || null,
    departureAirport: raw.departure?.airport?.name || AIRPORT_NAMES[depIata] || depIata,
    departureIata: depIata,
    departureIcao: raw.departure?.airport?.icao || null,
    departureTime: pickTime(raw.departure),
    departureScheduled: normalizeTime(raw.departure?.scheduledTime),
    departureRevised: normalizeTime(raw.departure?.revisedTime),
    departureRunway: normalizeTime(raw.departure?.runwayTime),
    departureTerminal: raw.departure?.terminal ?? null,
    departureGate: raw.departure?.gate ?? null,
    departureCheckInDesk: raw.departure?.checkInDesk ?? null,
    arrivalAirport: raw.arrival?.airport?.name || AIRPORT_NAMES[arrIata] || arrIata,
    arrivalIata: arrIata,
    arrivalIcao: raw.arrival?.airport?.icao || null,
    arrivalTime: pickTime(raw.arrival),
    arrivalScheduled: normalizeTime(raw.arrival?.scheduledTime),
    arrivalRevised: normalizeTime(raw.arrival?.revisedTime),
    arrivalRunway: normalizeTime(raw.arrival?.runwayTime),
    arrivalTerminal: raw.arrival?.terminal ?? null,
    arrivalGate: raw.arrival?.gate ?? null,
    arrivalBaggageBelt: raw.arrival?.baggageBelt ?? null,
  };
}

export async function GET(req: NextRequest) {
  const query = (req.nextUrl.searchParams.get('q') || '').trim().toUpperCase();
  const depIata = (req.nextUrl.searchParams.get('dep_iata') || '').trim().toUpperCase();
  const statusFilter = (req.nextUrl.searchParams.get('status') || '').trim().toLowerCase();

  const aeroKey = process.env.AERODATABOX_API_KEY?.trim();
  const hasAeroKey = Boolean(aeroKey && aeroKey !== 'your-aerodatabox-api-key');

  if (!hasAeroKey) {
    let filtered = DEMO_FLIGHTS;
    if (query) {
      filtered = filtered.filter(
        (f) =>
          f.flightNumber.includes(query) ||
          f.departureIata.includes(query) ||
          f.arrivalIata.includes(query) ||
          f.airlineName.toUpperCase().includes(query)
      );
    }
    if (statusFilter && statusFilter !== 'all') {
      filtered = filtered.filter((f) => f.status === statusFilter);
    }
    return NextResponse.json({
      configured: false,
      flights: filtered,
    });
  }

  const headers = {
    'x-rapidapi-key': aeroKey!,
    'x-rapidapi-host': 'aerodatabox.p.rapidapi.com',
  };

  try {
    let flights: FlightRadarItem[] = [];

    if (query && !/^[A-Z]{3}$/.test(query)) {
      const cleanNum = query.replace(/\s+/g, '');
      const url = `https://aerodatabox.p.rapidapi.com/flights/number/${encodeURIComponent(cleanNum)}`;
      const res = await fetch(url, { headers, next: { revalidate: 120 } });

      if (res.status === 204) {
        return NextResponse.json({ configured: true, flights: [] });
      }
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const data = (await res.json()) as AeroFlightRaw[];
      flights = (Array.isArray(data) ? data : []).map((item, idx) => mapAeroFlight(item, idx));
    } else {
      const targetAirport = (/^[A-Z]{3}$/.test(query) ? query : depIata) || 'NKC';
      const url =
        `https://aerodatabox.p.rapidapi.com/flights/airports/iata/${encodeURIComponent(targetAirport)}` +
        `?offsetMinutes=-60&durationMinutes=480&withLeg=true&direction=Both&withCancelled=true&withCodeshared=false&withCargo=false&withPrivate=false`;

      const res = await fetch(url, { headers, next: { revalidate: 120 } });

      if (res.status === 204) {
        return NextResponse.json({ configured: true, flights: [] });
      }
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const data = (await res.json()) as {
        departures?: AeroFlightRaw[];
        arrivals?: AeroFlightRaw[];
      };

      const deps = (data.departures || [])
        .slice(0, 20)
        .map((item, idx) => mapAeroFlight(item, idx, targetAirport, undefined));
      const arrs = (data.arrivals || [])
        .slice(0, 20)
        .map((item, idx) => mapAeroFlight(item, idx + 100, undefined, targetAirport));

      flights = [...deps, ...arrs];
    }

    if (statusFilter && statusFilter !== 'all') {
      flights = flights.filter((f) => f.status === statusFilter);
    }

    return NextResponse.json({
      configured: true,
      flights: flights.slice(0, 30),
    });
  } catch {
    return NextResponse.json(
      { error: 'تعذّر جلب بيانات الرحلات حالياً. يرجى المحاولة بعد قليل.', configured: true, flights: [] },
      { status: 502 }
    );
  }
}
