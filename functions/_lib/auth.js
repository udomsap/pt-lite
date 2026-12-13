export async function verifyLineToken(request) {
  const auth = request.headers.get('Authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return null;
  const res = await fetch('https://api.line.me/v2/profile', {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) return null;
  return await res.json();
}

function getSigningSecret(env) {
  return String(env.ADMIN_PIN || 'puenfit-2026-secret-key').trim();
}

async function hmacHex(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function createSessionToken(env, user) {
  const exp = Date.now() + 7 * 86400000;
  const payload = btoa(unescape(encodeURIComponent(JSON.stringify({
    id: user.id,
    username: user.username,
    role: user.role,
    display_name: user.display_name,
    exp
  }))));
  const sig = await hmacHex(getSigningSecret(env), payload);
  return `${payload}.${sig}`;
}

export async function verifySessionToken(request, env) {
  const token = request.headers.get('X-Trainer-Token') || '';
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = await hmacHex(getSigningSecret(env), payload);
  if (sig !== expected) return null;
  try {
    const data = JSON.parse(decodeURIComponent(escape(atob(payload))));
    if (!data.exp || Date.now() > data.exp) return null;
    return data; // { id, username, role, display_name, exp }
  } catch (_) {
    return null;
  }
}
