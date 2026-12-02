import {mkdir, readFile, writeFile, rename, rm} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

// The wallet stores plaintext JSON. Use fictional credentials only.
export function createHolder(walletFile = new URL('./wallet.json', import.meta.url)) {
  const file = walletFile instanceof URL ? fileURLToPath(walletFile) : walletFile;
  let pendingWrite = Promise.resolve();

  async function readWallet() {
    let text;
    try { text = await readFile(file, 'utf8'); }
    catch(error) { if(error.code === 'ENOENT') return []; throw error; }
    let wallet;
    try { wallet = JSON.parse(text); }
    catch { throw new Error('Wallet JSON is damaged; refusing to overwrite it.'); }
    if(wallet?.version !== 1 || !Array.isArray(wallet.credentials)) {
      throw new Error('Unexpected wallet format; refusing to overwrite it.');
    }
    return wallet.credentials;
  }

  async function writeWallet(records) {
    await mkdir(dirname(file), {recursive: true});
    // Write to a sibling file before replacing the wallet.
    const temporary = file + '.' + randomUUID() + '.tmp';
    try {
      await writeFile(temporary, JSON.stringify({version: 1, credentials: records}, null, 2),
        {mode: 0o600, flag: 'wx'});
      await rename(temporary, file);
    } finally { await rm(temporary, {force: true}); }
  }

  function updateWallet(change) {
    // Queue the read and write together so overlapping requests keep both changes.
    const operation = pendingWrite.then(async () => {
      const records = await readWallet();
      const result = change(records);
      if(result !== false) await writeWallet(records);
      return result;
    });
    pendingWrite = operation.catch(() => {});
    return operation;
  }

  return {
    async saveCredential(credential) {
      validateCredential(credential);
      const record = {id: randomUUID(), receivedAt: new Date().toISOString(),
        verified: false, credential: structuredClone(credential)};
      return updateWallet(records => {
        records.push(record);
        return {id: record.id, receivedAt: record.receivedAt, verified: false};
      });
    },
    async listCredentials() {
      await pendingWrite;
      return (await readWallet()).filter(r => !r.deletedAt).map(r => ({id: r.id,
        issuer: r.credential.issuer, receivedAt: r.receivedAt, verified: false}));
    },
    async getCredential(id) {
      await pendingWrite;
      return (await readWallet()).find(r => r.id === id && !r.deletedAt) || null;
    },
    deleteCredential(id) {
      return updateWallet(records => {
        const index = records.findIndex(r => r.id === id && !r.deletedAt);
        if(index === -1) return false;
        records.splice(index, 1);
        return true;
      });
    }
  };
}

// Basic format check. This DOES NOT verify the issuer's signature.
export function validateCredential(credential) {
  if(!credential || !Array.isArray(credential['@context']) ||
    !Array.isArray(credential.type) || !credential.type.includes('VerifiableCredential') ||
    !credential.issuer || !credential.credentialSubject ||
    typeof credential.credentialSubject !== 'object' || Array.isArray(credential.credentialSubject) ||
    credential.proof?.cryptosuite !== 'bbs-2023' || typeof credential.proof.proofValue !== 'string') {
    throw new Error('Expected a complete BBS-2023 signed credential.');
  }
  if(Buffer.byteLength(JSON.stringify(credential)) > 512 * 1024) {
    throw new Error('Credential exceeds the 512-KiB prototype limit.');
  }
}

// Request a credential from the local issuer.
export async function requestCredential(name, idnumber, issuerUrl = 'http://localhost:3000') {
  if(typeof name !== 'string' || !name.trim() || typeof idnumber !== 'string' || !idnumber.trim()) {
    throw new Error('Provide a fictional name and identity number registered with the issuer.');
  }
  const url = new URL('/issue-credential', issuerUrl);
  if(url.protocol !== 'http:' || !['localhost', '127.0.0.1'].includes(url.hostname)) {
    throw new Error('This prototype supports a local loopback issuer only.');
  }
  const response = await fetch(url, {method: 'POST', redirect: 'error',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({name: name.trim(), idnumber: idnumber.trim()}),
    signal: AbortSignal.timeout(10000)});
  if(!response.ok) throw new Error(`Issuer returned HTTP ${response.status}. Check its setup and test identity.`);
  const chunks = []; let bytes = 0;
  for await(const chunk of response.body) {
    bytes += chunk.length;
    if(bytes > 512 * 1024) throw new Error('Issuer response exceeds 512 KiB.');
    chunks.push(chunk);
  }
  const credential = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  validateCredential(credential);
  return credential;
}
