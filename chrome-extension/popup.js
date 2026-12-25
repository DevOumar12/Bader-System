// ABK-Umrah Chrome Extension — Popup Controller

const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const qrCanvas = document.getElementById('qrCanvas');
const sessionCodeEl = document.getElementById('sessionCode');
const copySessionBtn = document.getElementById('copySessionBtn');
const regenBtn = document.getElementById('regenBtn');
const supabaseUrlInput = document.getElementById('supabaseUrl');
const supabaseKeyInput = document.getElementById('supabaseKey');
const saveConfigBtn = document.getElementById('saveConfigBtn');
const testFillBtn = document.getElementById('testFillBtn');
const feedbackEl = document.getElementById('feedback');

let activeSessionId = '';

function showFeedback(text, isError = false) {
  feedbackEl.textContent = text;
  feedbackEl.classList.remove('hidden', 'error');
  if (isError) feedbackEl.classList.add('error');
}

function renderState(state) {
  activeSessionId = state.sessionId || '';
  sessionCodeEl.textContent = activeSessionId ? `nusuk-scan-${activeSessionId}` : '—';

  if (state.connected) {
    statusDot.className = 'dot online';
    statusText.textContent = 'Paired & Listening (Supabase Realtime)';
  } else {
    statusDot.className = 'dot offline';
    statusText.textContent = state.lastError || 'Waiting for Supabase Config';
  }

  if (state.supabaseUrl && !supabaseUrlInput.value) {
    supabaseUrlInput.value = state.supabaseUrl;
  }
  if (state.supabaseAnonKey && !supabaseKeyInput.value) {
    supabaseKeyInput.value = state.supabaseAnonKey;
  }

  if (activeSessionId && window.ABKQrCode) {
    window.ABKQrCode.renderToCanvas(qrCanvas, `nusuk-scan-${activeSessionId}`);
  }
}

function refreshStatus() {
  chrome.runtime.sendMessage({ type: 'GET_STATUS' }, (state) => {
    if (state) renderState(state);
  });
}

copySessionBtn.addEventListener('click', async () => {
  if (!activeSessionId) return;
  await navigator.clipboard.writeText(activeSessionId);
  showFeedback(`Copied session ID: ${activeSessionId}`);
});

regenBtn.addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'REGENERATE_SESSION' }, (res) => {
    if (res?.state) {
      renderState(res.state);
      showFeedback('Generated new QR pairing session.');
    }
  });
});

saveConfigBtn.addEventListener('click', () => {
  chrome.runtime.sendMessage(
    {
      type: 'SAVE_CONFIG',
      supabaseUrl: supabaseUrlInput.value.trim(),
      supabaseAnonKey: supabaseKeyInput.value.trim(),
    },
    (res) => {
      if (res?.state) {
        renderState(res.state);
        showFeedback('Saved Supabase settings and connecting...');
        setTimeout(refreshStatus, 1500);
      }
    }
  );
});

testFillBtn.addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'TEST_AUTOFILL' }, (res) => {
    if (res?.ok) {
      showFeedback('Sent test passport payload to active tab!');
    } else {
      showFeedback(res?.error || 'Could not auto-fill active tab.', true);
    }
  });
});

refreshStatus();
