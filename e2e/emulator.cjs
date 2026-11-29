const P = 'demo-freedom-wave';
const AUTH = 'http://127.0.0.1:9099';
const FN = `http://127.0.0.1:5001/${P}/africa-south1`;
const FS = `http://127.0.0.1:8080/v1/projects/${P}/databases/(default)/documents`;
async function j(r) { const t = await r.text(); try { return JSON.parse(t); } catch { return t; } }
exports.signUp = async (email, password = 'Secret123') => {
  const r = await j(await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=k`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password, returnSecureToken: true }) }));
  return r;
};
exports.signIn = async (email, password = 'Secret123') =>
  j(await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=k`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password, returnSecureToken: true }) }));
exports.verify = async (localId) =>
  j(await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/${P}/accounts:update`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer owner' }, body: JSON.stringify({ localId, emailVerified: true }) }));
exports.setClaims = async (localId, claims) =>
  j(await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/${P}/accounts:update`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer owner' }, body: JSON.stringify({ localId, customAttributes: JSON.stringify(claims) }) }));
exports.call = async (name, data, idToken) =>
  j(await fetch(`${FN}/${name}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(idToken ? { authorization: `Bearer ${idToken}` } : {}) }, body: JSON.stringify({ data }) }));
exports.list = async (path) => {
  const r = await j(await fetch(`${FS}/${path}?pageSize=300`, { headers: { authorization: 'Bearer owner' } }));
  return (r.documents || []).map((d) => ({ id: d.name.split('/').pop(), ...Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, Object.values(v)[0]])) }));
};
exports.get = async (path) => {
  const d = await j(await fetch(`${FS}/${path}`, { headers: { authorization: 'Bearer owner' } }));
  if (!d.fields) return null;
  return Object.fromEntries(Object.entries(d.fields).map(([k, v]) => [k, Object.values(v)[0]]));
};
exports.makeCustomer = async (email, first = 'Thandi') => {
  const u = await exports.signUp(email);
  await exports.verify(u.localId);
  const s = await exports.signIn(email);
  const r = await exports.call('completeRegistration', { firstName: first, surname: 'Mokoena', phone: '0821112222', street: '1 Test St', suburb: 'Florida', city: 'Roodepoort', postalCode: '1709', popiaConsent: true }, s.idToken);
  return { uid: u.localId, idToken: s.idToken, ...r.result };
};
