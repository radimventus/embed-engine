// Same Apps Script contract as /partner/. Keep the destination and delivery
// settings owned by that integration.
const endpoint = 'https://script.google.com/macros/s/AKfycbzQ2-YW9DputxDhBVLGRK8byxhLfoju1Obo5OneqAABWK6KuQubzDwM8zLz2z_yDKTj3g/exec';
const source = 'CONIS_PROHLIDKA';
const url = 'https://conis.cz/prohlidka/';
const form = document.querySelector('#leadForm');
const button = form.querySelector('button[type="submit"]');
const status = document.querySelector('#status');
const started = Date.now();
let pending = false;
let completed = false;
let uncertain = false;

function say(message) {
  status.textContent = message;
  status.focus({ preventScroll: true });
}

function spreadsheetText(value) {
  return /^[\s]*[=+@-]|^[\t\r\n]/.test(value) ? "'" + value : value;
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (pending || completed || uncertain || !form.reportValidity()) return;

  const fields = Object.fromEntries(new FormData(form));
  const name = fields.person.trim();
  const company = fields.firm.trim();
  const email = fields.mail.trim();
  const phone = fields.phone.trim();
  const house = fields.house.trim();
  if (!name || !company || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    say('Vyplňte prosím firmu, jméno a platný e-mail.');
    return;
  }
  if (fields.fax || Date.now() - started < 1500) {
    say('Odeslání nebylo přijato. Zkontrolujte údaje a zkuste to znovu.');
    return;
  }

  // Preview never sends visitor data to the production lead pipeline.
  if (location.origin !== 'https://conis.cz' || location.pathname !== '/prohlidka/') {
    say('Náhled: údaje jsou platné. Poptávka nebyla odeslána.');
    return;
  }

  const leadId = crypto.randomUUID();
  const timestamp = new Date().toISOString();
  const body = {
    channel: 'web', source, leadId, name, company, email, phone, house, timestamp, url,
    segment: 'PROHLIDKA - poptavka',
    sheetColumns: {
      'Lead ID': leadId, 'Datum a čas': timestamp, Source: source,
      'Jméno': spreadsheetText(name), Firma: spreadsheetText(company),
      'E-mail': spreadsheetText(email), Telefon: spreadsheetText(phone), URL: url,
    },
    mail: {
      subject: 'CONIS Prohlídka — poptávka — ' + company.replace(/[\r\n]/g, ' '),
      body: [
        'Poptávka z ' + url, '', 'Firma: ' + company, 'Jméno: ' + name,
        'E-mail: ' + email, 'Telefon: ' + phone, 'Dům / poznámka: ' + house,
        '', 'ID: ' + leadId, 'Čas: ' + timestamp,
      ].join('\n'),
    },
  };
  pending = true;
  button.disabled = true;
  button.textContent = 'Odesílám…';
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify(body),
      redirect: 'follow',
      signal: AbortSignal.timeout(30000),
    });
    const result = await response.json();
    if (!response.ok || result.ok !== true || result.leadId !== leadId) {
      throw new Error('Unconfirmed delivery');
    }
    completed = true;
    form.reset();
    button.textContent = 'Poptávka přijata';
    say('Děkujeme. Vaši poptávku jsme přijali a ozveme se vám.');
  } catch {
    uncertain = true;
    button.textContent = 'Přijetí nelze ověřit';
    say('Přijetí poptávky se nepodařilo ověřit. Údaje zůstaly vyplněné. Ozvěte se prosím na kontakt@conis.cz nebo +420 725 020 757.');
  } finally {
    pending = false;
  }
});
