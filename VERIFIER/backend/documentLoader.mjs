import * as vc from '@digitalbazaar/vc';
import dataIntegrityContext from '@digitalbazaar/data-integrity-context';
import * as credentialsContext from '@digitalbazaar/credentials-context';
import multikeyContext from '@digitalbazaar/multikey-context';


// Issuer public key endpoint
export const ISSUER_KEY_URL = 'http://localhost:3000/public-key';
export const ISSUER_CONTROLLER_URL = 'http://localhost:3000/controller';

// Default document loader
const defaultDocumentLoader = vc.defaultDocumentLoader;

//console.log('documentLoader.mjs imported');
// Custom document loader
export const documentLoader = async url => {

  // 1. Load Data Integrity context locally
  if (url === dataIntegrityContext.CONTEXT_URL) {
    //console.log('Matched data integrity context - loading locally');
    return {
      contextUrl: null,
      documentUrl: url,
      document: dataIntegrityContext.CONTEXT
    };
  }
  // Load Credentials context locally
  const vcContextUrl = 'https://www.w3.org/2018/credentials/v1';

  if (url === vcContextUrl) {
    //console.log('Matched W3C Credentials Context - loading locally');

    return {
        contextUrl: null,
        documentUrl: url,
        document: credentialsContext.contexts.get(vcContextUrl)
    };
}

  if (url === multikeyContext.CONTEXT_URL) {
    //console.log('Loading Multikey context locally');

    return {
        contextUrl: null,
        documentUrl: url,
        document: multikeyContext.CONTEXT
    };
  }

  if (url === ISSUER_CONTROLLER_URL || url === ISSUER_KEY_URL) {
    const response = await fetch(url, {
      redirect: 'error',
      signal: AbortSignal.timeout(5000)
    });

    if (!response.ok) {
      throw new Error('Unable to load issuer document.');
    }

    return {
      contextUrl: null,
      documentUrl: url,
      document: await response.json()
    };
  }

  // 3. Fallback to default loader
  return defaultDocumentLoader(url);
};