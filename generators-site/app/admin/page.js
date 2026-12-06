'use client';
import { useEffect, useState } from 'react';
import GeneratorsPage from '../page';

// حساب الأدمن: يشوف مولدات كل المحافظات مع فلتر المحافظة
export default function AdminPage() {
  const [state, setState] = useState('checking'); // checking | login | in
  const [u, setU] = useState('');
  const [p, setP] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch('/api/admin-auth', { cache: 'no-store' }).then((r) => r.json()).then((j) => setState(j.ok ? 'in' : 'login')).catch(() => setState('login'));
  }, []);

  async function login(e) {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      const r = await fetch('/api/admin-auth', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: u, password: p }) });
      const j = await r.json();
      if (j.ok) setState('in'); else setErr(j.error || 'فشل الدخول');
    } catch (e2) { setErr('تعذر الاتصال'); }
    finally { setBusy(false); }
  }
  async function logout() {
    await fetch('/api/admin-auth', { method: 'DELETE' }).catch(() => {});
    setP(''); setState('login');
  }

  if (state === 'in') return <GeneratorsPage admin onLogout={logout} />;
  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <form onSubmit={login} style={{ width: '100%', maxWidth: 360, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 20, padding: 22 }}>
        <div style={{ textAlign: 'center', marginBottom: 16 }}>
          <img src="/logo.png" alt="" style={{ width: 54, height: 54, objectFit: 'contain' }} />
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>مولدات الكويت</div>
          <h1 style={{ fontSize: 20, fontWeight: 800, margin: '2px 0 0' }}>👑 دخول الأدمن</h1>
        </div>
        {state === 'checking' ? <div style={{ textAlign: 'center', color: 'var(--text-muted)' }}>...</div> : (
          <>
            <label style={L}>اليوزر</label>
            <input type="text" value={u} onChange={(e) => setU(e.target.value)} autoComplete="username" required style={I} />
            <label style={L}>الباسوورد</label>
            <input type="password" value={p} onChange={(e) => setP(e.target.value)} autoComplete="current-password" required style={I} />
            {err && <div style={{ color: '#B3261E', fontSize: 13, fontWeight: 700, margin: '8px 0' }}>⚠️ {err}</div>}
            <button type="submit" disabled={busy} style={{ width: '100%', marginTop: 12, padding: 13, border: 'none', borderRadius: 12, background: 'var(--navy)', color: '#fff', fontFamily: "'Cairo', sans-serif", fontSize: 15, fontWeight: 800, cursor: 'pointer' }}>
              {busy ? '...' : 'دخول'}
            </button>
          </>
        )}
      </form>
    </div>
  );
}
const L = { display: 'block', fontSize: 13, fontWeight: 700, margin: '10px 0 4px' };
const I = { width: '100%', boxSizing: 'border-box', padding: '11px 12px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg)', fontFamily: "'Cairo', sans-serif", fontSize: 15 };
