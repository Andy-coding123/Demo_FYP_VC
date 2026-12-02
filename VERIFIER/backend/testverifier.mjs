import { verifyCredential } from './verifier.mjs';
import { readFile } from 'node:fs/promises';
import {documentLoader} from './documentLoader.mjs';


const proof_file_path = './Derived_proof_age.json';
async function main() {
  try {
    // Load your derived credential JSON
    const credential = JSON.parse(
      await readFile(proof_file_path, 'utf8')
    );

    // Test the verification function
    const result = await verifyCredential(credential);

    if (result.verified === true) {
      console.log('Credential is valid.');
      console.log(result);
    } else {
      console.log('Credential is invalid.');
      console.log(result);
    }

  } catch (error) {
    console.error('Verification error:', error);
  }
}


main();