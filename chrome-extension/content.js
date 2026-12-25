// ABK-Umrah Chrome Extension (Manifest V3) — Nusuk DOM Injector (content.js)
// Receives verified passport MRZ payloads from background.js, populates Nusuk form inputs,
// dispatches native input/change events, and shows a confirmation toast.

(() => {
  const FIELD_MATCHERS = {
    passportNumber: ['passport', 'documentno', 'document_number', 'passportno', 'رقم الجواز', 'جواز'],
    firstName: ['firstname', 'first_name', 'givenname', 'given_name', 'fname', 'الاسم الأول'],
    lastName: ['lastname', 'last_name', 'surname', 'familyname', 'family_name', 'lname', 'اسم العائلة', 'اللقب'],
    nationality: ['nationality', 'country', 'citizenship', 'الجنسية'],
    birthDate: ['birth', 'dob', 'dateofbirth', 'birth_date', 'تاريخ الميلاد'],
    expiryDate: ['expiry', 'expiration', 'expdate', 'expiry_date', 'تاريخ الانتهاء'],
    gender: ['gender', 'sex', 'الجنس'],
    phone: ['phone', 'mobile', 'tel', 'whatsapp', 'الهاتف', 'الجوال'],
    email: ['email', 'mail', 'البريد'],
  };

  function setNativeValue(el, value) {
    const proto =
      el.tagName === 'SELECT'
        ? HTMLSelectElement.prototype
        : el.tagName === 'TEXTAREA'
          ? HTMLTextAreaElement.prototype
          : HTMLInputElement.prototype;

    const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
    if (descriptor && descriptor.set) {
      descriptor.set.call(el, value);
    } else {
      el.value = value;
    }

    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new Event('blur', { bubbles: true }));
  }

  function getElementHint(el) {
    const parts = [
      el.name || '',
      el.id || '',
      el.placeholder || '',
      el.getAttribute('aria-label') || '',
      el.getAttribute('data-testid') || '',
    ];

    if (el.id) {
      const label = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (label?.textContent) parts.push(label.textContent);
    }
    const parentLabel = el.closest('label');
    if (parentLabel?.textContent) parts.push(parentLabel.textContent);

    return parts.join(' ').toLowerCase();
  }

  function fillSelectElement(select, rawValue) {
    const target = String(rawValue || '').trim().toLowerCase();
    const options = Array.from(select.options);

    const match = options.find((opt) => {
      const val = (opt.value || '').toLowerCase();
      const txt = (opt.textContent || '').trim().toLowerCase();
      if (val === target || txt === target) return true;
      if (target === 'm' && (txt.includes('male') || txt.includes('ذكر') || val === 'male')) return true;
      if (target === 'f' && (txt.includes('female') || txt.includes('أنثى') || val === 'female')) return true;
      return txt.includes(target) && target.length >= 2;
    });

    if (match) {
      setNativeValue(select, match.value);
      return true;
    }
    return false;
  }

  function showToast(title, subtitle, isWarning = false) {
    const existing = document.getElementById('abk-nusuk-toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.id = 'abk-nusuk-toast';
    Object.assign(toast.style, {
      position: 'fixed',
      bottom: '24px',
      right: '24px',
      zIndex: '2147483647',
      background: isWarning ? '#7A1C2E' : '#0B1F3A',
      color: '#ffffff',
      border: '2px solid #C9A227',
      borderRadius: '12px',
      padding: '14px 18px',
      boxShadow: '0 10px 30px rgba(0,0,0,0.35)',
      fontFamily: 'Segoe UI, Tahoma, Arial, sans-serif',
      maxWidth: '340px',
      lineHeight: '1.4',
    });

    const titleEl = document.createElement('div');
    titleEl.textContent = title;
    titleEl.style.fontWeight = '700';
    titleEl.style.fontSize = '14px';
    titleEl.style.color = '#E5C158';

    const subEl = document.createElement('div');
    subEl.textContent = subtitle;
    subEl.style.fontSize = '12px';
    subEl.style.marginTop = '4px';
    subEl.style.color = '#f1f5f9';

    toast.appendChild(titleEl);
    toast.appendChild(subEl);
    document.body.appendChild(toast);

    setTimeout(() => {
      toast.style.transition = 'opacity 300ms ease';
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 350);
    }, 4500);
  }

  function autoFillNusukForm(data) {
    const inputs = Array.from(
      document.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]), select')
    ).filter((el) => !el.disabled && !el.readOnly);

    let filledCount = 0;

    for (const [fieldKey, keywords] of Object.entries(FIELD_MATCHERS)) {
      const value = data[fieldKey];
      if (!value) continue;

      const matchedEl = inputs.find((el) => {
        const hint = getElementHint(el);
        return keywords.some((kw) => hint.includes(kw));
      });

      if (!matchedEl) continue;

      if (matchedEl.tagName === 'SELECT') {
        if (fillSelectElement(matchedEl, value)) {
          filledCount++;
        }
      } else {
        setNativeValue(matchedEl, String(value));
        filledCount++;
      }

      // Brief gold highlight on auto-filled field
      matchedEl.style.outline = '2px solid #C9A227';
      setTimeout(() => {
        matchedEl.style.outline = '';
      }, 2500);
    }

    if (filledCount > 0) {
      showToast(
        'Nusuk Form Filled Successfully',
        `ABK-Umrah populated ${filledCount} field(s) for ${data.firstName || ''} ${data.lastName || ''} (${data.passportNumber || ''}).`
      );
    } else {
      showToast(
        'ABK-Umrah Received Passport Data',
        `No matching Nusuk inputs found on this page (${data.passportNumber || ''}). Open the Pilgrim form and retry.`,
        true
      );
    }

    return { filledCount };
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === 'NUSUK_AUTOFILL' && message.payload?.data) {
      const result = autoFillNusukForm(message.payload.data);
      sendResponse({ ok: true, ...result });
      return true;
    }
    return false;
  });
})();
