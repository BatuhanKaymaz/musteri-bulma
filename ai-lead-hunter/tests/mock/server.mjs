// Test icin sahte Overpass, sahte firma siteleri ve sahte AI. Tum veriler uydurmadir.
import http from 'node:http';

const element = (id, name, website) => ({ type: 'node', id, tags: { name, office: 'company', website } });
const overpass = {
  elements: [
    element(1, 'TEST MAKİNE SAN. TİC. LTD. ŞTİ.', 'http://testmakine.test'),
    element(2, 'Test Makine', 'http://www.testmakine.test/anasayfa'),
    element(3, 'Test Lojistik', 'http://testlojistik.test'),
    element(4, 'İç Ağ Denemesi', 'http://ic-ag.test'),
  ],
};

// Ikinci il: sitesi olmayan bir adres (inceleme basarisiz olur).
const overpassKonya = { elements: [element(9, 'Konya Deneme Un', 'http://konyaun.test')] };

const html = (body) => `<!doctype html><html><head><title>t</title></head><body>${body}</body></html>`;
const sites = {
  'testmakine.test/': html('<h1>Test Makine</h1><p>Bursa fabrikamızda CNC ile metal parça üretimi yapıyoruz.</p><a href="/hakkimizda">Hakkımızda</a><a href="/iletisim">İletişim</a><script>gizli()</script>'),
  'testmakine.test/hakkimizda': html('<p>Siparişler telefonla alınmakta ve elle takip edilmektedir.</p>'),
  'testmakine.test/iletisim': html('<p>info@testmakine.test ve ornek.kisi@testmakine.test</p>'),
};

// windows-1254 olarak sunulan sayfa
function windows1254(text) {
  const map = { 'Ğ': 0xD0, 'İ': 0xDD, 'Ş': 0xDE, 'ğ': 0xF0, 'ı': 0xFD, 'ş': 0xFE };
  return Buffer.from([...text].map((c) => map[c] ?? c.charCodeAt(0)));
}

function aiReply(request) {
  const user = request.messages.map((m) => m.content).join('\n');
  const wantsDraft = user.includes('"personalization_reason"');
  let text;
  if (wantsDraft) {
    text = JSON.stringify({ message: 'Merhaba, siparişlerin elle takip edildiğini gördüm. Otomasyon üzerine bağlantı kurmak isterim.', personalization_reason: 'Sitedeki sipariş takibi ifadesi' });
  } else if (user.includes('Test Lojistik')) {
    text = 'Bu gecerli bir JSON degil';
  } else {
    text = JSON.stringify({
      company_summary: '<b>Metal parça üreticisi</b>', sector: 'Üretim', possible_needs: ['Sipariş takibi'],
      recommended_services: ['İş süreçleri otomasyonu'],
      evidence: [
        { claim: 'Elle sipariş takibi', quote: 'Siparişler telefonla alınmakta ve elle takip edilmektedir', url: 'http://testmakine.test/hakkimizda' },
        { claim: 'Uydurma iddia', quote: 'Şirket SAP kullanmaktadır ve büyümektedir', url: 'http://testmakine.test/' },
      ],
      assumptions: [], scores: { automation: 22, ai_chatbot: 15, software_integration: 15, sme_fit: 14, reliability: 13 },
      confidence: 0.8, score_reason: 'Elle yürüyen süreç', target_roles: ['Genel Müdür'],
    });
  }
  return { choices: [{ message: { content: text }, finish_reason: 'stop' }], usage: { prompt_tokens: 100, completion_tokens: 50 } };
}

let overpassBusy = false;

http.createServer((req, res) => {
  let body = '';
  req.on('data', (chunk) => { body += chunk; });
  req.on('end', () => {
    const host = String(req.headers.host).split(':')[0].replace(/^www\./, '');
    const send = (status, type, content) => { res.writeHead(status, { 'content-type': type }); res.end(content); };
    console.log(req.method, host, req.url);
    if (host === 'mock.test' && req.url === '/api/konya-hata' && /Konya/.test(decodeURIComponent(body))) return send(500, 'text/plain', 'hata');
    if (host === 'mock.test' && (req.url === '/api/interpreter' || req.url === '/api/konya-hata')) {
      // Gercek sunucu gibi: ust uste gelen sorgu reddedilir.
      if (overpassBusy) return send(429, 'text/plain', 'Too Many Requests');
      overpassBusy = true;
      setTimeout(() => {
        overpassBusy = false;
        send(200, 'application/json', JSON.stringify(/Konya/.test(decodeURIComponent(body)) ? overpassKonya : overpass));
      }, 4000);
      return undefined;
    }
    if (host === 'mock.test' && req.url === '/v1/chat/completions') {
      if (req.headers.authorization !== 'Bearer fake-test-key') return send(401, 'application/json', '{"error":{"message":"baslik eksik"}}');
      return send(200, 'application/json', JSON.stringify(aiReply(JSON.parse(body))));
    }
    if (host === 'testlojistik.test' && req.url === '/') {
      return send(200, 'text/html; charset=windows-1254', windows1254(html('<p>Şehirler arası taşımacılık ve depo işletmeciliği yapıyoruz. Iğdır, İzmir.</p>')));
    }
    if (host === 'ic-ag.test') return send(200, 'text/html', html('<p>GIZLI IC AG ICERIGI</p>'));
    const page = sites[host + req.url];
    return page ? send(200, 'text/html; charset=utf-8', page) : send(404, 'text/html', html('yok'));
  });
}).listen(80);
