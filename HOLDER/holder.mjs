// HOLDER: receive -> save -> retrieve -> selectively disclose.
// Use fictional identities only. wallet.json is local, unencrypted storage.
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import * as vc from '@digitalbazaar/vc';
import {DataIntegrityProof} from '@digitalbazaar/data-integrity';
import {createDiscloseCryptosuite} from '@digitalbazaar/bbs-2023-cryptosuite';
import dataIntegrityContext from '@digitalbazaar/data-integrity-context';
import {createHolder, requestCredential, validateCredential} from './wallet.mjs';

export {createHolder, requestCredential, validateCredential};

// Load the JSON-LD contexts required by the group's BBS credentials.
// The default loader uses bundled contexts; it does not fetch arbitrary URLs.
const documentLoader = async url => url === dataIntegrityContext.CONTEXT_URL ?
  {contextUrl: null, documentUrl: url, document: dataIntegrityContext.CONTEXT} :
  vc.defaultDocumentLoader(url);

// Derive a REAL BBS proof; removing JSON fields alone would not work.
// This first-stage output has no verifier challenge binding. It is not yet
// a complete presentation protocol. An independent verifier must check it.
export async function deriveProof(credential, fields) {
  validateCredential(credential);
  if(!Array.isArray(fields) || !fields.length || fields.some(field =>
    !['name', 'gender', 'age', 'sid'].includes(field) ||
    !Object.hasOwn(credential.credentialSubject, field))) {
    throw new Error('Select available fields: name, gender, age, sid.');
  }
  const suite = new DataIntegrityProof({cryptosuite: createDiscloseCryptosuite({
    selectivePointers: [...new Set(fields)].map(field => `/credentialSubject/${field}`)
  })});
  return vc.derive({verifiableCredential: structuredClone(credential), suite, documentLoader});
}

// A small terminal interface lets you test without modifying USER/.
const help = `HOLDER — fictional-data prototype
  node holder.mjs request "TEST NAME" "TEST ID"   request and save from local issuer
  node holder.mjs import credential.json         save an exported signed credential
  node holder.mjs list                           list wallet IDs
  node holder.mjs show WALLET_ID                 display the complete stored record
  node holder.mjs derive WALLET_ID age           output an age-only BBS derived credential
  node holder.mjs derive WALLET_ID age gender    disclose multiple claims

Saved records are NOT signature-verified. Run one writer at a time.
Issuer must be set up separately. No frontend or server is started.`;

async function main() {
  const [command, ...args] = process.argv.slice(2);
  const holder = createHolder();
  if(!command || command === 'help') return console.log(help);
  if(command === 'list' && !args.length) return console.log(JSON.stringify(await holder.listCredentials(), null, 2));
  if(command === 'import' && args.length === 1) {
    const credential = JSON.parse(await readFile(resolve(args[0]), 'utf8'));
    return console.log('Saved (unverified):', (await holder.saveCredential(credential)).id);
  }
  if(command === 'request' && args.length === 2) {
    const credential = await requestCredential(args[0], args[1], process.env.ISSUER_URL || 'http://localhost:3000');
    return console.log('Received and saved (unverified):', (await holder.saveCredential(credential)).id);
  }
  if((command === 'show' && args.length === 1) || (command === 'derive' && args.length >= 2)) {
    const record = await holder.getCredential(args[0]);
    if(!record) throw new Error('Credential not found. Use list to find its wallet ID.');
    if(command === 'show') return console.log(JSON.stringify(record, null, 2));
    console.log(JSON.stringify(await deriveProof(record.credential, args.slice(1)), null, 2));
    console.error('Derived proof only: independent verification and a fresh verifier challenge are still required.');
    return;
  }
  throw new Error('Unknown command or incorrect arguments. Run: node holder.mjs help');
}

if(process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error('Error:', error.message); process.exitCode = 1; });
}
