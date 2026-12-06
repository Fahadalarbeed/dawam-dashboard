// دخول حساب الأدمن (اليوزر والباسوورد محفوظين في Vercel: ADMIN_USER / ADMIN_PASSWORD)
import { createHmac, timingSafeEqual } from 'crypto';
import { cookies } from 'next/headers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const COOKIE = 'gen_admin';
function token(user) {
  return createHmac('sha256', process.env.CRON_SECRET || 'x').update(`admin:${user}`).digest('hex');
}
function same(a, b) {
  const x = Buffer.from(String(a)); const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function GET() {
  const v = cookies().get(COOKIE)?.value;
  const ok = !!v && !!process.env.ADMIN_USER && same(v, token(process.env.ADMIN_USER));
  return Response.json({ ok });
}

export async function POST(req) {
  const { username, password } = await req.json().catch(() => ({}));
  const U = process.env.ADMIN_USER; const P = process.env.ADMIN_PASSWORD;
  if (!U || !P) return Response.json({ ok: false, error: 'حساب الأدمن غير مضبوط' }, { status: 500 });
  if (!same(String(username || '').trim().toLowerCase(), U.toLowerCase()) || !same(String(password || ''), P)) {
    await new Promise((r) => setTimeout(r, 600));
    return Response.json({ ok: false, error: 'اليوزر أو الباسوورد غلط' }, { status: 401 });
  }
  cookies().set(COOKIE, token(U), { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 30 });
  return Response.json({ ok: true });
}

export async function DELETE() {
  cookies().delete(COOKIE);
  return Response.json({ ok: true });
}
