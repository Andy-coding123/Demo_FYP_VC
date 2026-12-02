import * as vc from '@digitalbazaar/vc';
import {DataIntegrityProof} from '@digitalbazaar/data-integrity';
import {createDiscloseCryptosuite} from '@digitalbazaar/bbs-2023-cryptosuite';
import dataIntegrityContext from '@digitalbazaar/data-integrity-context';


const documentLoader = async url => url === dataIntegrityContext.CONTEXT_URL ?
  {contextUrl: null, documentUrl: url, document: dataIntegrityContext.CONTEXT} :
  vc.defaultDocumentLoader(url);

  
export async function checkJSON(credential, fields) {
    if(!credential || !Array.isArray(credential['@context']) ||
    !Array.isArray(credential.type) || !credential.type.includes('VerifiableCredential') ||
    !credential.issuer || !credential.credentialSubject ||
    typeof credential.credentialSubject !== 'object' || Array.isArray(credential.credentialSubject) ||
    credential.proof?.cryptosuite !== 'bbs-2023' || typeof credential.proof.proofValue !== 'string') {
    return { valid: false, message: 'Expected a complete BBS-2023 signed credential.' };
  }
  if(Buffer.byteLength(JSON.stringify(credential)) > 512 * 1024) {
    return { valid: false, message: 'Credential exceeds the 512-KiB prototype limit.' };
  }
  return { valid: true, message: 'Credential is valid.' };
}


export async function generateProof(credential, fields) {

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
