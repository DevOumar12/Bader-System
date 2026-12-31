import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

export interface FlightRadarItem {
  id: string;
  flightNumber: string;
  airlineName: string;
  airlineIata: string;
  status: 'active' | 'scheduled' | 'landed' | 'cancelled' | 'delayed' | 'unknown';
  departureAirport: string;
  departureIata: string;
  departureTime: string;
  departureTerminal?: string | null;
  departureGate?: string | null;
  departureDelay?: number | null;
  arrivalAirport: string;
  arrivalIata: string;
  arrivalTime: string;
  arrivalTerminal?: string | null;
  arrivalGate?: string | null;
  arrivalDelay?: number | null;
  liveAltitude?: number | null;
  liveSpeed?: number | null;
  liveIsGround?: boolean | null;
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
}

interface AeroFlightRaw {
  number?: string;
  status?: string;
  airline?: {
    name?: string;
    iata?: string;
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
    airlineName: 'Saudia',
    airlineIata: 'SV',
    status: 'active',
    departureAirport: 'Nouakchott–Oumtounsy',
    departureIata: 'NKC',
    departureTime: '2026-12-31T14:30:00+00:00',
    departureTerminal: '1',
    departureGate: 'B2',
    arrivalAirport: 'King Abdulaziz Intl (Jeddah)',
    arrivalIata: 'JED',
    arrivalTime: '2026-12-31T21:15:00+00:00',
    arrivalTerminal: '1',
    arrivalGate: 'A14',
  },
  {
    id: 'demo-l6104',
    flightNumber: 'L6104',
    airlineName: 'Mauritania Airlines',
    airlineIata: 'L6',
    status: 'scheduled',
    departureAirport: 'Nouakchott–Oumtounsy',
    departureIata: 'NKC',
    departureTime: '2026-12-31T23:10:00+00:00',
    departureTerminal: '1',
    departureGate: 'A3',
    arrivalAirport: 'Prince Mohammad Bin Abdulaziz (Madinah)',
    arrivalIata: 'MED',
    arrivalTime: '2027-01-01T06:05:00+00:00',
    arrivalTerminal: 'INTL',
    arrivalGate: 'G4',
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
  if (
    s.includes('expected') ||
    s.includes('scheduled') ||
    s.includes('checkin') ||
    s.includes('boarding') ||
    s.includes('gate') ||
    s === 'unknown'
  ) {
    return 'scheduled';
  }
  return 'scheduled';
}

function pickTime(ep?: AeroEndpoint): string {
  const raw = ep?.revisedTime?.local || ep?.scheduledTime?.local || ep?.revisedTime?.utc || ep?.scheduledTime?.utc || '';
  return raw.replace(' ', 'T');
}

function mapAeroFlight(
  raw: AeroFlightRaw,
  idx: number,
  fallbackDepIata?: string,
  fallbackArrIata?: string
): FlightRadarItem {
  const flightNumber = (raw.number || 'N/A').replace(/\s+/g, '');
  const airlineIata = raw.airline?.iata || flightNumber.slice(0, 2);
  const depIata = raw.departure?.airport?.iata || fallbackDepIata || '—';
  const arrIata = raw.arrival?.airport?.iata || fallbackArrIata || '—';

  return {
    id: `${flightNumber}-${depIata}-${arrIata}-${idx}`,
    flightNumber,
    airlineName: raw.airline?.name || 'Airline',
    airlineIata,
    status: normalizeAeroStatus(raw.status),
    departureAirport: raw.departure?.airport?.name || AIRPORT_NAMES[depIata] || depIata,
    departureIata: depIata,
    departureTime: pickTime(raw.departure),
    departureTerminal: raw.departure?.terminal ?? null,
    departureGate: raw.departure?.gate ?? null,
    arrivalAirport: raw.arrival?.airport?.name || AIRPORT_NAMES[arrIata] || arrIata,
    arrivalIata: arrIata,
    arrivalTime: pickTime(raw.arrival),
    arrivalTerminal: raw.arrival?.terminal ?? null,
    arrivalGate: raw.arrival?.gate ?? null,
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
      source: 'demo',
      flights: filtered,
    });
  }

  const headers = {
    'x-rapidapi-key': aeroKey!,
    'x-rapidapi-host': 'aerodatabox.p.rapidapi.com',
  };

  try {
    let flights: FlightRadarItem[] = [];

    // 1. Flight number lookup (e.g. SV452, XY62, L6104, AT512)
    if (query && !/^[A-Z]{3}$/.test(query)) {
      const cleanNum = query.replace(/\s+/g, '');
      const url = `https://aerodatabox.p.rapidapi.com/flights/number/${encodeURIComponent(cleanNum)}`;
      const res = await fetch(url, { headers, next: { revalidate: 120 } });

      if (res.status === 204) {
        return NextResponse.json({ configured: true, source: 'aerodatabox', flights: [] });
      }
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`AeroDataBox HTTP ${res.status}: ${errText.slice(0, 140)}`);
      }

      const data = (await res.json()) as AeroFlightRaw[];
      flights = (Array.isArray(data) ? data : []).map((item, idx) => mapAeroFlight(item, idx));
    } else {
      // 2. Airport Live Radar (FIDS departures + arrivals)
      const targetAirport = (/^[A-Z]{3}$/.test(query) ? query : depIata) || 'NKC';
      const url =
        `https://aerodatabox.p.rapidapi.com/flights/airports/iata/${encodeURIComponent(targetAirport)}` +
        `?offsetMinutes=-60&durationMinutes=480&withLeg=true&direction=Both&withCancelled=true&withCodeshared=false&withCargo=false&withPrivate=false`;

      const res = await fetch(url, { headers, next: { revalidate: 120 } });

      if (res.status === 204) {
        return NextResponse.json({ configured: true, source: 'aerodatabox', flights: [] });
      }
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`AeroDataBox HTTP ${res.status}: ${errText.slice(0, 140)}`);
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
      source: 'aerodatabox',
      flights: flights.slice(0, 30),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to fetch flights from AeroDataBox';
    return NextResponse.json({ error: message, configured: true, flights: [] }, { status: 502 });
  }
}
