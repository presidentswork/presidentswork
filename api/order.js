// Keeps a copy of every executive order issued in the Press Briefing Room.
// Files the visitor's answers in Airtable (base "President's Work — Enquiries", table "Executive Orders")
// and attaches the signed order image they received. Uses AIRTABLE_TOKEN.

const BASE = 'appNKEw90Aaca9XbC';
const TABLE = 'tblWWab6fLYY8nKpW';
const F = {
  brand: 'fld1aDSnrbntRyjlZ', no: 'fld8uB5WIcreGGiHF', why: 'flddD4F13eDJPKOTO', feel: 'fld70Wp8aFKv00TbK',
  when: 'fld0nPoZJcQYXD2DA', title: 'fldNsS1YIHjd0GkN4', secs: 'fldW1qOjxjfvNxWKE', order: 'fldMPzVeSPJWMBK8U',
  issued: 'fld3ddHgOU7w3TPny', city: 'fldkWX4qRDL1YNH56',
};
const clip = (v, n) => String(v == null ? '' : v).slice(0, n);

export const config = { api: { bodyParser: { sizeLimit: '3mb' } } };

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ ok: false }); }
  const token = process.env.AIRTABLE_TOKEN;
  if (!token) return res.status(200).json({ ok: false, why: 'not configured' });
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  b = b || {};
  let city = '';
  try { city = decodeURIComponent(req.headers['x-vercel-ip-city'] || ''); } catch (e) { city = ''; }
  const fields = {
    [F.brand]: clip(b.brand, 80), [F.no]: clip(b.no, 20), [F.why]: clip(b.why, 80), [F.feel]: clip(b.feel, 80),
    [F.when]: clip(b.when, 80), [F.title]: clip(b.title, 160), [F.secs]: (Array.isArray(b.secs) ? b.secs : []).map((s, i) => `Sec. ${i + 1}. ${clip(s, 300)}`).join('\n'),
    [F.issued]: new Date().toISOString(), [F.city]: clip(city, 80),
  };
  try {
    const r = await fetch(`https://api.airtable.com/v0/${BASE}/${TABLE}`, {
      method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ records: [{ fields }] }),
    });
    const j = await r.json();
    if (!r.ok) return res.status(200).json({ ok: false, why: (j.error && (j.error.type || j.error.message)) || r.status });
    const id = j.records && j.records[0] && j.records[0].id;
    const img = typeof b.image === 'string' ? b.image : '';
    const m = img.match(/^data:(image\/(?:jpeg|png));base64,(.+)$/);
    if (id && m && m[2].length < 4_000_000) {
      const name = 'executive-order-' + clip(b.brand, 40).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + (m[1] === 'image/png' ? '.png' : '.jpg');
      await fetch(`https://content.airtable.com/v0/${BASE}/${id}/${F.order}/uploadAttachment`, {
        method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ contentType: m[1], file: m[2], filename: name || 'executive-order.jpg' }),
      });
    }
    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(200).json({ ok: false, why: 'network' });
  }
}
