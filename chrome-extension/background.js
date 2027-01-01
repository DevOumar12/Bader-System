// ABK-Umrah Chrome Extension (Manifest V3) — Background Service Worker
// Maintains Supabase Realtime Broadcast WebSocket outside Nusuk's CSP and relays
// passport payloads to content.js via chrome.tabs.sendMessage.

let socket = null;
let heartbeatTimer = null;
let currentState = {
  connected: false,
  sessionId: '',
  supabaseUrl: '',
  supabaseAnonKey: '',
  lastPayload: null,
  lastError: null,
};

function generateSessionId() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'ABK-';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  for (let i = 0; i < bytes.length; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

async function loadConfig() {
  const stored = await chrome.storage.local.get([
    'abk_session_id',
    'abk_supabase_url',
    'abk_supabase_anon_key',
  ]);

  let sessionId = stored.abk_session_id;
  if (!sessionId) {
    sessionId = generateSessionId();
    await chrome.storage.local.set({ abk_session_id: sessionId });
  }

  currentState.sessionId = sessionId;
  currentState.supabaseUrl = (stored.abk_supabase_url || '').trim().replace(/\/$/, '');
  currentState.supabaseAnonKey = (stored.abk_supabase_anon_key || '').trim();
  return currentState;
}

function disconnectSocket() {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  if (socket) {
    try {
      socket.close();
    } catch {
      // ignore
    }
    socket = null;
  }
  currentState.connected = false;
}

async function relayToNusukTab(payload) {
  // 1. Prefer the currently active web tab (works on Nusuk, airline sites, visa portals, any form!)
  const activeTabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  let targetTab = activeTabs.find((t) => t.url && /^https?:\/\//i.test(t.url));

  // 2. Fallback to any open Nusuk tab if the active tab is not a normal webpage
  if (!targetTab) {
    const nusukTabs = await chrome.tabs.query({ url: ['https://*.nusuk.sa/*'] });
    targetTab = nusukTabs[0];
  }

  // 3. Fallback to any open http/https tab
  if (!targetTab) {
    const anyTabs = await chrome.tabs.query({ url: ['https://*/*', 'http://*/*'] });
    targetTab = anyTabs[0];
  }

  if (!targetTab?.id) {
    currentState.lastError = 'No open webpage tab found to auto-fill.';
    return { ok: false, error: currentState.lastError };
  }

  try {
    const response = await chrome.tabs.sendMessage(targetTab.id, {
      type: 'NUSUK_AUTOFILL',
      payload,
    });
    currentState.lastPayload = payload;
    currentState.lastError = null;
    return { ok: true, response };
  } catch (err) {
    currentState.lastError =
      'Could not reach page content script. Refresh the page and try again.';
    return { ok: false, error: err?.message || currentState.lastError };
  }
}

async function connectRealtime() {
  await loadConfig();
  disconnectSocket();

  if (!currentState.supabaseUrl || !currentState.supabaseAnonKey) {
    currentState.lastError = 'Configure Supabase URL and Anon Key to connect Realtime.';
    return;
  }

  const wsUrl =
    currentState.supabaseUrl.replace(/^http/, 'ws') +
    `/realtime/v1/websocket?apikey=${encodeURIComponent(currentState.supabaseAnonKey)}&vsn=1.0.0`;

  const topic = `realtime:nusuk-scan-${currentState.sessionId}`;
  let refCounter = 1;

  try {
    socket = new WebSocket(wsUrl);

    socket.onopen = () => {
      currentState.connected = true;
      currentState.lastError = null;

      // Join Supabase Realtime Broadcast channel
      socket.send(
        JSON.stringify({
          topic,
          event: 'phx_join',
          payload: {
            config: {
              broadcast: { ack: true, self: false },
              presence: { key: 'chrome-extension' },
            },
          },
          ref: String(refCounter++),
        })
      );

      // Phoenix heartbeat every 25s
      heartbeatTimer = setInterval(() => {
        if (socket && socket.readyState === WebSocket.OPEN) {
          socket.send(
            JSON.stringify({
              topic: 'phoenix',
              event: 'heartbeat',
              payload: {},
              ref: String(refCounter++),
            })
          );
        }
      }, 25000);
    };

    socket.onmessage = async (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.event === 'broadcast' && msg.payload?.event === 'passport_scanned') {
          const innerPayload = msg.payload.payload || msg.payload;
          await relayToNusukTab(innerPayload);
        }
      } catch {
        // ignore malformed frames
      }
    };

    socket.onerror = () => {
      currentState.connected = false;
      currentState.lastError = 'WebSocket connection error. Check Supabase URL/Key.';
    };

    socket.onclose = () => {
      currentState.connected = false;
      if (heartbeatTimer) {
        clearInterval(heartbeatTimer);
        heartbeatTimer = null;
      }
    };
  } catch (err) {
    currentState.connected = false;
    currentState.lastError = err?.message || 'Failed to open WebSocket.';
  }
}

// Keep-alive alarm for MV3 service worker
chrome.alarms.create('abk_realtime_keepalive', { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'abk_realtime_keepalive') {
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      connectRealtime();
    }
  }
});

chrome.runtime.onInstalled.addListener(() => {
  connectRealtime();
});

chrome.runtime.onStartup.addListener(() => {
  connectRealtime();
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'GET_STATUS') {
    loadConfig().then(() => sendResponse({ ...currentState }));
    return true;
  }

  if (message.type === 'SAVE_CONFIG') {
    chrome.storage.local
      .set({
        abk_supabase_url: message.supabaseUrl || '',
        abk_supabase_anon_key: message.supabaseAnonKey || '',
      })
      .then(() => connectRealtime())
      .then(() => sendResponse({ ok: true, state: { ...currentState } }));
    return true;
  }

  if (message.type === 'REGENERATE_SESSION') {
    const nextId = generateSessionId();
    chrome.storage.local
      .set({ abk_session_id: nextId })
      .then(() => connectRealtime())
      .then(() => sendResponse({ ok: true, state: { ...currentState } }));
    return true;
  }

  if (message.type === 'TEST_AUTOFILL') {
    relayToNusukTab({
      event: 'passport_scanned',
      sessionId: currentState.sessionId,
      data: {
        passportNumber: 'M12489031',
        firstName: 'METOU',
        lastName: 'BOUH',
        firstNameAr: 'متو',
        lastNameAr: 'بوه',
        nationality: 'MRT',
        birthDate: '1990-12-15',
        expiryDate: '2030-08-20',
        gender: 'F',
        phone: '+22246123456',
        email: 'metou.bouh@example.com',
      },
    }).then((res) => sendResponse(res));
    return true;
  }

  return false;
});
