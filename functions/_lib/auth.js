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

export function getAdminPin(env) {
  return String(env.ADMIN_PIN || '1234').trim();
}

async function hmacHex(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function createTrainerToken(env) {
  const pin = getAdminPin(env);
  const exp = Date.now() + 7 * 86400000; // 7 days
  const payload = `trainer:${exp}`;
  const sig = await hmacHex(pin + ':puenfit-secret', payload);
  return `${payload}:${sig}`;
}

export async function verifyTrainerToken(request, env) {
  const token = request.headers.get('X-Trainer-Token') || '';
  const parts = token.split(':');
  if (parts.length !== 3 || parts[0] !== 'trainer') return false;
  const exp = Number(parts[1]);
  if (!exp || Date.now() > exp) return false;
  const expected = await hmacHex(getAdminPin(env) + ':puenfit-secret', `trainer:${parts[1]}`);
  return parts[2] === expected;
}
