const lineProfileCache = new Map();

export async function createClientToken(env, profile) {
  const exp = Date.now() + 12 * 3600000; // 12 hours
  const payload = btoa(unescape(encodeURIComponent(JSON.stringify({
    role: 'line_client',
    userId: profile.userId,
    displayName: profile.displayName || '',
    pictureUrl: profile.pictureUrl || '',
    exp
  }))));
  const sig = await hmacHex(getSigningSecret(env), payload);
  return `${payload}.${sig}`;
}

async function verifyClientToken(request, env) {
  if (!env) return null;
  const token = request.headers.get('X-Client-Token') || '';
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = await hmacHex(getSigningSecret(env), payload);
  if (sig !== expected) return null;
  try {
    const data = JSON.parse(decodeURIComponent(escape(atob(payload))));
    if (data.role !== 'line_client' || !data.userId || !data.exp || Date.now() > data.exp) return null;
    return { userId: data.userId, displayName: data.displayName || '', pictureUrl: data.pictureUrl || '' };
  } catch (_) {
    return null;
  }
}

export async function verifyLineToken(request, env) {
  const fastSession = await verifyClientToken(request, env);
  if (fastSession) return fastSession;

  const auth = request.headers.get('Authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return null;

  const cached = lineProfileCache.get(token);
  if (cached && cached.exp > Date.now()) return cached.profile;

  const res = await fetch('https://api.line.me/v2/profile', {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) return null;
  const profile = await res.json();
  if (lineProfileCache.size > 500) lineProfileCache.clear();
  lineProfileCache.set(token, { profile, exp: Date.now() + 15 * 60000 });
  return profile;
}

function getSigningSecret(env) {
  return String(env.AUTH_SECRET || env.ADMIN_PIN || 'puenfit-2026-secret-key').trim();
}

function toHex(buf) {
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function fromHex(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

export async function hashPassword(plain) {
  const enc = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyMat = await crypto.subtle.importKey('raw', enc.encode(plain), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    keyMat,
    256
  );
  return `pbkdf2$${toHex(salt)}$${toHex(bits)}`;
}

export async function verifyPassword(plain, stored) {
  if (!stored) return { ok: false, needsUpgrade: false };
  if (stored.startsWith('pbkdf2$')) {
    const parts = stored.split('$');
    if (parts.length !== 3) return { ok: false, needsUpgrade: false };
    const salt = fromHex(parts[1]);
    const expectedHex = parts[2];
    const enc = new TextEncoder();
    const keyMat = await crypto.subtle.importKey('raw', enc.encode(plain), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
      keyMat,
      256
    );
    const actualHex = toHex(bits);
    if (actualHex.length !== expectedHex.length) return { ok: false, needsUpgrade: false };
    let diff = 0;
    for (let i = 0; i < actualHex.length; i++) diff |= actualHex.charCodeAt(i) ^ expectedHex.charCodeAt(i);
    return { ok: diff === 0, needsUpgrade: false };
  }
  return { ok: plain === stored, needsUpgrade: plain === stored };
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
