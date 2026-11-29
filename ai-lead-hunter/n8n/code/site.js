// Firma web sitesi okuma yardimcilari.
// n8n sandbox'inda URL ve TextDecoder kullanilamadigi icin cozumleme elle yapilir.

function parseUrl(raw) {
  const m = /^(https?):\/\/([^\/?#]+)([^?#]*)(\?[^#]*)?/i.exec(String(raw || '').trim());
  if (!m) return null;
  return { scheme: m[1].toLowerCase(), host: m[2].toLowerCase(), path: m[3] || '/', query: m[4] || '' };
}

// Yalnizca genel internetteki adresler. Ag duzeyinde ayrica n8n SSRF korumasi calisir.
function safeUrl(raw) {
  let text = String(raw || '').trim();
  if (!text) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) {
    if (/^[a-z]+:/i.test(text)) return null;
    text = 'http://' + text;
  }
  const u = parseUrl(text);
  if (!u) return null;
  const host = u.host.replace(/:(80|443)$/, '').replace(/\.$/, '');
  if (/[@:\[\]\s%\\]/.test(host)) return null;
  if (!host.includes('.') || /^[0-9.]+$/.test(host) || /^0x/i.test(host)) return null;
  if (/(^|\.)(localhost|local|internal|lan|home|arpa)$/.test(host)) return null;
  const tld = host.slice(host.lastIndexOf('.') + 1);
  if (/^[0-9]+$/.test(tld)) return null;
  return `${u.scheme}://${host}${u.path}${u.query}`;
}

function resolveUrl(href, base) {
  const h = String(href || '').trim();
  if (!h || h.startsWith('#')) return null;
  const b = parseUrl(base);
  if (!b) return null;
  let abs;
  if (/^https?:\/\//i.test(h)) abs = h;
  else if (/^[a-z][a-z0-9+.-]*:/i.test(h)) return null;
  else if (h.startsWith('//')) abs = `${b.scheme}:${h}`;
  else if (h.startsWith('/')) abs = `${b.scheme}://${b.host}${h}`;
  else abs = `${b.scheme}://${b.host}${b.path.slice(0, b.path.lastIndexOf('/') + 1)}${h}`;
  return safeUrl(abs);
}

// windows-1254 = cp1252 + alti Turkce harf.
function decodeTurkish(buffer) {
  const cp1252 = { 0x80: '€', 0x82: '‚', 0x84: '„', 0x85: '…', 0x91: '‘', 0x92: '’', 0x93: '“', 0x94: '”', 0x95: '•', 0x96: '–', 0x97: '—', 0x99: '™' };
  const turkish = { 0xD0: 'Ğ', 0xDD: 'İ', 0xDE: 'Ş', 0xF0: 'ğ', 0xFD: 'ı', 0xFE: 'ş' };
  let out = '';
  for (const byte of buffer) out += turkish[byte] || cp1252[byte] || String.fromCharCode(byte);
  return out;
}

function decodeHtml(buffer, contentType) {
  const head = buffer.slice(0, 4096).toString('latin1');
  const found = /charset\s*=\s*["']?([\w-]+)/i.exec(contentType || '') || /<meta[^>]+charset\s*=\s*["']?([\w-]+)/i.exec(head);
  const charset = found ? found[1].toLowerCase() : '';
  if (/^(windows-125[24]|iso-8859-(1|9)|latin[15])$/.test(charset)) return decodeTurkish(buffer);
  const utf8 = buffer.toString('utf8');
  if (!charset && utf8.includes('�')) return decodeTurkish(buffer);
  return utf8;
}

function decodeEntities(text) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', copy: '©', reg: '®', ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ccedil: 'ç', Ccedil: 'Ç', ouml: 'ö', Ouml: 'Ö', uuml: 'ü', Uuml: 'Ü' };
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, name) => {
    if (name[0] === '#') {
      const code = name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      return code > 0 && code <= 0x10FFFF ? String.fromCodePoint(code) : all;
    }
    return Object.prototype.hasOwnProperty.call(named, name) ? named[name] : all;
  });
}

function extractText(html) {
  const stripped = String(html || '')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|template|iframe|head)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/?(p|div|br|li|ul|ol|h[1-6]|tr|table|section|article|header|footer|nav)\b[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, ' ');
  return decodeEntities(stripped)
    .split('\n').map((line) => line.replace(/[\s ]+/g, ' ').trim()).filter(Boolean)
    .join('\n');
}

// Hakkimizda, hizmetler, urunler, iletisim, kariyer sayfalari (en fazla 3, ayni site).
function pickLinks(html, baseUrl) {
  const base = parseUrl(baseUrl);
  if (!base) return [];
  const bare = (host) => host.replace(/^www\./, '');
  const wanted = /(hakkimizda|hakkında|hakkımızda|kurumsal|about|hizmet|service|urun|ürün|product|iletisim|iletişim|contact|kariyer|career)/i;
  const out = [];
  const anchors = String(html || '').matchAll(/<a\b[^>]*?href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]{0,200}?)<\/a>/gi);
  for (const m of anchors) {
    const url = resolveUrl(decodeEntities(m[1]), baseUrl);
    if (!url || /\.(pdf|jpe?g|png|gif|zip|docx?|xlsx?)(\?|$)/i.test(url)) continue;
    if (bare(parseUrl(url).host) !== bare(base.host)) continue;
    if (!wanted.test(m[1]) && !wanted.test(extractText(m[2]))) continue;
    if (url !== safeUrl(baseUrl) && !out.includes(url)) out.push(url);
    if (out.length === 3) break;
  }
  return out;
}

// Yalnizca kurumsal rol adresleri (kisiye ait adresler toplanmaz).
function roleEmails(text) {
  const roles = ['info', 'iletisim', 'bilgi', 'satis', 'sales', 'destek', 'support', 'contact', 'merhaba', 'ofis', 'office'];
  const found = String(text || '').match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || [];
  return [...new Set(found.map((e) => e.toLowerCase()).filter((e) => roles.includes(e.split('@')[0])))];
}
