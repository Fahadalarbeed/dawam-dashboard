// تحويل رسائل قروب «152 & طوارئ الكهرباء» لرقم 66330024
// WaAPI يرسل كل رسالة جديدة لهالرابط (Webhook). نحوّل الرسالة إذا:
//   - من القروب المحدد، ومو مرسلة من رقمنا
//   - فيها اسم منطقة من مناطق محافظة الفروانية (نفس قائمة الموقع)
//   - وما تخص الماء
// ما نكتب أي شي داخل القروب — بس نحوّل للرقم.
//
// الرابط اللي ينحط في WaAPI:
//   https://farwaniya-generators.vercel.app/api/waapi-webhook?key=CRON_SECRET
// ?setup=1  يحاول يضبط الـ Webhook في WaAPI تلقائياً
import { AREA_LIST } from '../../../lib/constants';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const WAAPI = 'https://waapi.app/api/v1';
const SOURCE_GROUP = process.env.FORWARD_SOURCE_GROUP || '120363042599845797@g.us'; // 152 & طوارئ الكهرباء
const TARGET_CHAT = process.env.FORWARD_TARGET_CHAT || '96566330024@c.us';          // 66330024

// توحيد الكتابة العربية عشان اشبيلية = اشبيليه، أم قدير = ام قدير …
function norm(s) {
  return String(s || '')
    .replace(/[ً-ٰٟـ]/g, '') // تشكيل + تطويل
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}
const AR = 'ء-ي';
function wordRe(w) {
  // يسمح بحرف قبله مثل: والفروانية، بخيطان، لجليب
  return new RegExp(`(^|[^${AR}])(و|ب|ل|ف|وب|ول)?${norm(w).replace(/ /g, '\\s*')}(?=$|[^${AR}])`);
}
const AREAS = [...new Set([...AREA_LIST, 'اشبيلية', 'الصليبية', 'أم قدير'])].map((a) => ({ name: a, re: wordRe(a) }));

// كلمات تعني إن الرسالة عن الماء
const WATER = ['ماء', 'الماء', 'ماي', 'الماي', 'مياه', 'المياه', 'مايه', 'الميه', 'تسريب', 'تسرب', 'خط ماي', 'خط المياه', 'محبس', 'صمام ماي', 'عداد ماي', 'عداد المياه', 'ضغط الماي', 'ضغط المياه']
  .map(wordRe);
// اسم الوزارة فيه "الماء" — نشيله قبل الفحص
const MINISTRY = /(وزاره\s*)?الكهرباء\s*و\s*الماء(\s*والطاقه\s*المتجدده)?|كهرباء\s*و\s*ماء/g;

function matchedArea(text) {
  const t = norm(text);
  const hit = AREAS.find((a) => a.re.test(t));
  return hit ? hit.name : null;
}
function isWater(text) {
  const t = norm(text).replace(MINISTRY, ' ');
  return WATER.some((re) => re.test(t));
}

async function waapi(action, body) {
  const id = process.env.WAAPI_INSTANCE_ID;
  const token = process.env.WAAPI_TOKEN;
  const res = await fetch(`${WAAPI}/instances/${id}/client/action/${action}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, accept: 'application/json', 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  const inner = json?.data?.status;
  if (!res.ok || (json.status && json.status !== 'success') || (inner && inner !== 'success')) {
    throw new Error(`${action} ${res.status}: ${JSON.stringify(json).slice(0, 300)}`);
  }
  return json;
}

function authorized(req) {
  const secret = process.env.CRON_SECRET;
  return !!secret && (req.nextUrl.searchParams.get('key') === secret || req.headers.get('authorization') === `Bearer ${secret}`);
}

// نطلع الرسالة من شكل الـ payload (WaAPI مبني على whatsapp-web.js)
function extractMessage(body) {
  const d = body?.data ?? body;
  const m = d?.message ?? d?.msg ?? d;
  if (!m || typeof m !== 'object') return null;
  const idObj = m.id || {};
  return {
    event: body?.event || body?.type || '',
    id: typeof idObj === 'string' ? idObj : idObj._serialized,
    from: m.from || idObj.remote,
    to: m.to,
    fromMe: !!(m.fromMe ?? idObj.fromMe),
    author: m.author || m._data?.author,
    pushname: m._data?.notifyName || m.notifyName || '',
    text: m.body || m.caption || m._data?.caption || '',
    type: m.type,
  };
}

const seen = new Set(); // ما نحوّل نفس الرسالة مرتين لو WaAPI أعاد الإرسال

export async function POST(req) {
  if (!authorized(req)) return Response.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  let body;
  try { body = await req.json(); } catch { return Response.json({ ok: true, skipped: 'no-json' }); }
  const m = extractMessage(body);
  if (!m) return Response.json({ ok: true, skipped: 'no-message' });

  const ev = String(m.event).toLowerCase();
  if (ev && !['message', 'message_create', 'messages.upsert'].includes(ev)) return Response.json({ ok: true, skipped: `event ${ev}` });
  const chat = m.fromMe ? m.to : m.from;
  if (chat !== SOURCE_GROUP) return Response.json({ ok: true, skipped: 'other-chat' });
  if (m.fromMe) return Response.json({ ok: true, skipped: 'from-me' });
  if (!m.text.trim()) return Response.json({ ok: true, skipped: 'no-text' });
  if (m.id && seen.has(m.id)) return Response.json({ ok: true, skipped: 'duplicate' });

  const area = matchedArea(m.text);
  if (!area) return Response.json({ ok: true, skipped: 'no-area' });
  if (isWater(m.text)) {
    console.log('waapi-webhook water-skip', JSON.stringify({ id: m.id, area }));
    return Response.json({ ok: true, skipped: 'water' });
  }

  if (m.id) seen.add(m.id);
  try {
    // تحويل الرسالة نفسها (مع الصورة إذا فيها)، وإذا ما نفع نرسل نصها
    try {
      await waapi('forward-message', { messageId: m.id, chatId: TARGET_CHAT });
    } catch (e) {
      console.warn('forward failed, sending text', String(e.message || e));
      await waapi('send-message', { chatId: TARGET_CHAT, message: m.text });
    }
    console.log('waapi-webhook forwarded', JSON.stringify({ id: m.id, area }));
    return Response.json({ ok: true, forwarded: true, area });
  } catch (e) {
    if (m.id) seen.delete(m.id);
    console.error('waapi-webhook send error', e);
    return Response.json({ ok: false, error: String(e?.message || e) }, { status: 500 });
  }
}

// فحص سريع: ?key=..&test=نص  يقول إذا النص بيتحوّل أو لا (بدون إرسال)
// ?setup=1  يحاول يضبط الـ Webhook في WaAPI
export async function GET(req) {
  if (!authorized(req)) return Response.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  const p = req.nextUrl.searchParams;
  if (p.get('test') != null) {
    const t = p.get('test');
    const area = matchedArea(t);
    const water = isWater(t);
    return Response.json({ area, water, forward: !!area && !water });
  }
  if (p.get('setup')) {
    const url = `${req.nextUrl.origin}/api/waapi-webhook?key=${encodeURIComponent(process.env.CRON_SECRET)}`;
    const res = await fetch(`${WAAPI}/instances/${process.env.WAAPI_INSTANCE_ID}`, {
      method: 'PUT',
      headers: { authorization: `Bearer ${process.env.WAAPI_TOKEN}`, accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify({ webhook: { url, events: ['message'] } }),
    });
    const json = await res.json().catch(() => ({}));
    return Response.json({ status: res.status, response: json });
  }
  return Response.json({ ok: true, group: SOURCE_GROUP, target: TARGET_CHAT, areas: AREAS.length });
}
