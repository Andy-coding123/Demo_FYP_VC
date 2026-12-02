
import * as vc from '@digitalbazaar/vc';
import {DataIntegrityProof} from '@digitalbazaar/data-integrity';

import {createVerifyCryptosuite} from '@digitalbazaar/bbs-2023-cryptosuite';

// Import your documentLoader
import {documentLoader} from './documentLoader.mjs';


export async function verifyCredential(derivedCredential, loadDocument = documentLoader) {

  // 1. Check basic structure
  if (
    !derivedCredential ||
    typeof derivedCredential !== 'object' ||
    !derivedCredential.proof ||
    !derivedCredential.credentialSubject
  ) {
    return {
      verified: false,
      status: 'invalid'
    };
  }

  // 2. Create BBS verification suite
  const suite = new DataIntegrityProof({
    cryptosuite: createVerifyCryptosuite()
  });

  // 3. Verify the derived proof
  const result = await vc.verifyCredential({
    credential: derivedCredential,
    suite,
    documentLoader: loadDocument
  });
//console.log('[VERIFY] Full result:');
//console.dir(result, { depth: null });
//console.log('[VERIFY] Result keys:', Object.keys(result));

  // 4. Return verification result
  if (result.verified === true) {

  const subject = derivedCredential.credentialSubject;

  return {
    verified: true,
    status: 'valid',
    attributes: {
      name: subject.name ?? null,
      gender: subject.gender ?? null,
      age: subject.age ?? null,
      sid: subject.sid ?? null
    }
  };

  } else {
    return {
      verified: false,
      status: 'invalid',
      attributes: {
      name: null,
      gender: null,
      age: null,
      sid: null
      }
    };
  }
}