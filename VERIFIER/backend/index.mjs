import express from 'express';
import {fileURLToPath} from 'node:url';
import {verifyCredential} from './verifier.mjs';
import {documentLoader, ISSUER_KEY_URL, ISSUER_CONTROLLER_URL} from './documentLoader.mjs';

const app = express();
const PORT = 3001;
app.use(express.json({limit: '512kb'}));
app.use(express.static(fileURLToPath(new URL('../frontend/', import.meta.url))));

function failure(res, code, status, message) {
  return res.status(code).json({verified: false, status, message});
}

app.post('/verify', async (req, res) => {
  const credential = req.body?.credential;
  const subject = credential?.credentialSubject;
  if (!subject || typeof subject !== 'object' || Array.isArray(subject) ||
      credential.proof?.cryptosuite !== 'bbs-2023' || typeof credential.proof.proofValue !== 'string') {
    return failure(res, 400, 'invalid', 'Upload a BBS derived credential proof.');
  }
  if (credential.issuer !== ISSUER_CONTROLLER_URL || credential.proof.verificationMethod !== ISSUER_KEY_URL) {
    return failure(res, 422, 'invalid', 'This proof does not use the demo issuer and key.');
  }

  // Load trust documents once so issuer failures can be reported separately.
  let documents;
  try {
    documents = await Promise.all([documentLoader(ISSUER_KEY_URL), documentLoader(ISSUER_CONTROLLER_URL)]);
  } catch {
    return failure(res, 503, 'unavailable', 'Cannot load the issuer’s public key or controller. Check the issuer and try again.');
  }

  try {
    const loadDocument = async url => documents.find(document => document.documentUrl === url) ?? documentLoader(url);
    const result = await verifyCredential(credential, loadDocument);
    if (result.verified === true) return res.json(result);
    return failure(res, 422, 'invalid', 'The proof could not be verified. Export a fresh derived proof from Wallet.');
  } catch {
    return failure(res, 500, 'error', 'Verification could not be completed.');
  }
});

app.post('/register', (req, res) => {
  res.status(501).json({success: false, status: 'not_implemented', message: 'Registration is not implemented.'});
});

app.use((error, req, res, next) => {
  if (error.type === 'entity.parse.failed') {
    return failure(res, 400, 'invalid', 'The request contains malformed JSON.');
  }
  if (error.type === 'entity.too.large') {
    return failure(res, 413, 'invalid', 'The request exceeds the 512 KB limit.');
  }
  next(error);
});

app.listen(PORT, 'localhost', () => {
  console.log(`Verifier running on http://localhost:${PORT}`);
});
