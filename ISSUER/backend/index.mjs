import express from 'express';
import * as vc from '@digitalbazaar/vc';
import * as bbs2023Cryptosuite from '@digitalbazaar/bbs-2023-cryptosuite';
import {DataIntegrityProof} from '@digitalbazaar/data-integrity';
import * as Bls12381Multikey from '@digitalbazaar/bls12-381-multikey';
import { writeFile, readFile } from 'node:fs/promises';
import dataIntegrityContext from '@digitalbazaar/data-integrity-context';
import Database from 'better-sqlite3';

//Global variable 
const generate_keys = false;
const issuer_test = false;
const db = new Database("./db/identity.db")
const update_table = false
const insert_data = false
const ISSUER_URL = 'http://localhost:3000/issue-credential';
const KEY_URL = 'http://localhost:3000/public-key';
const CONTROLLER_URL = 'http://localhost:3000/controller';
//-------------------------------------------------------------

const app = express();
const PORT = 3000;
app.use(express.json());

//load the default document loader from the vc library
const defaultDocumentLoader = vc.defaultDocumentLoader;
//custom document loader to load the data integrity context locally
const documentLoader = async url => {
  if(url === dataIntegrityContext.CONTEXT_URL) {
    return {
      contextUrl: null,
      documentUrl: url,
      document: dataIntegrityContext.CONTEXT
    };
  }

  return defaultDocumentLoader(url);
};
const { createSignCryptosuite } = bbs2023Cryptosuite;

//create a new SQLite database
db.prepare(`CREATE TABLE IF NOT EXISTS identity (
              entryid INTEGER PRIMARY KEY AUTOINCREMENT,
              idnumber TEXT NOT NULL,
              name TEXT NOT NULL,
              gender TEXT NOT NULL,
              age INTEGER NOT NULL
    )`).run(); 

//run only if the table is ment to be updated
if(update_table){
   db.prepare(`DROP TABLE IF EXISTS identity_old;`).run()
   db.prepare(`ALTER TABLE identity RENAME TO identity_old;`).run()
   db.prepare(`CREATE TABLE IF NOT EXISTS identity (
              catid INTEGER PRIMARY KEY AUTOINCREMENT,
              IDnumber TEXT NOT NULL,
              name TEXT NOT NULL,
              gender TEXT NOT NULL,
              age INTEGER NOT NULL
            )`        
).run()
db.prepare(`INSERT INTO identity SELECT * FROM identity_old;`).run()
}

//run only if the need to inset new data into the table
if(insert_data){
  const insert = db.prepare(`INSERT INTO identity (IDnumber, name, gender, age) VALUES (?, ?, ?, ?)`);
  insert.run('abc123456', 'FYP test', 'Male', 30);
}

//-------------------------------------------------------------

// Generate keys if needed
if (generate_keys) {
  await GenerateKeys();
}
async function GenerateKeys() {
  // Generate a new BLS12-381 key pair for BBS+ signatures
  const keyPair = await Bls12381Multikey.generateBbsKeyPair({
    algorithm: Bls12381Multikey.ALGORITHMS.BBS_BLS12381_SHA256,
    id: KEY_URL,
    controller: CONTROLLER_URL
  });

  // Export public + secret key
  const serializedKeyPair = await keyPair.export({
    publicKey: true,
    secretKey: true
  });

  // Save to JSON
  await writeFile(
    './Credential_key.json',
    JSON.stringify(serializedKeyPair, null, 2)
  );

  console.log('Key pair saved.');
}

//-------------------------------------------------------------
//Issuer : issue the credential to the holder, code reference from the GitHub repo of Digital Bazaar
async function IssueCredential(name, gender, age, sid) {
  const serializedKeyPair = JSON.parse(
    await readFile('./Credential_key.json', 'utf8')
  );

  const KeyPair = await Bls12381Multikey.from(serializedKeyPair);
  //console.log('KeyPair ID:', KeyPair.id);
  //console.log('KeyPair controller:', KeyPair.controller);
  
  const credential = {
    "@context": [
      "https://www.w3.org/2018/credentials/v1",
      {
        "name": "https://example.edu/terms/name",
        "gender": "https://example.edu/terms/gender",
        "age": "https://example.edu/terms/age",
        "sid": "https://example.edu/terms/sid",
        "FYPCredential": "https://example.edu/terms/FYPCredential"
      }
    ],
    "type": ["VerifiableCredential", "FYPCredential"],
    issuer: CONTROLLER_URL,
    "issuanceDate": "2026-10-25T01:00:00Z",
    "credentialSubject": {
      "sid": sid,
      "name": name,
      "gender": gender,
      "age": age
    }
  };

  


  const suite = new DataIntegrityProof({
    signer: KeyPair.signer(),
    cryptosuite: createSignCryptosuite({
      // require the `issuer` and `issuanceDate` fields to always be disclosed
      // by the holder (presenter)
      mandatoryPointers: [
        '/issuanceDate',
        '/issuer'
      ]
    })
  });
  const signedVC = await vc.issue({credential, suite, documentLoader});

  return signedVC;
}
if(issuer_test) {
  // Test the IssueCredential function
  const signed_VC = await IssueCredential('John Doe', 'Male', 30, '123456');
  console.log(JSON.stringify(signed_VC, null, 2));
}
//-------------------------------------------------------------
//API endpoint to issue a credential, req body need idnumber and name
app.post('/issue-credential', async (req, res) => {
  const { name, idnumber} = req.body;
  // development, no validation, create validation later
  const identity_checked = db.prepare(`SELECT idnumber FROM identity WHERE idnumber = ? AND name = ?`).get(idnumber, name);
  if (!identity_checked) {
    return res.status(403).send('Not authorized to get credential');
  }
  const get_identity = db.prepare(`SELECT * FROM identity WHERE IDnumber = ?`).get(idnumber);
  try {
    const signed_VC = await IssueCredential(get_identity.name , get_identity.gender, get_identity.age, get_identity.idnumber);
    res.status(200).json(signed_VC);
  }
  catch (error) {
    console.error('Error issuing credential:', error);
    res.status(500).send('Error issuing credential');
  }
});

//API enpoint to publish the public key of the issuer, so that the verifier can verify the credential
app.get('/public-key', async (req, res) => {
  try {
    const serialized_key_pair = JSON.parse(
      await readFile('./Credential_key.json', 'utf8')
    );
    const key_pair = await Bls12381Multikey.from(serialized_key_pair);
    const public_key = await key_pair.export({publicKey: true, secretKey: false});
    if (public_key.id !== KEY_URL || public_key.controller !== CONTROLLER_URL) {
      throw new Error('Issuer key ID or controller does not match the configured issuer.');
    }
    res.status(200).json(public_key);
  }
  catch (error) {
    console.error('Issuer public key unavailable:', error.code ?? error.name);
    res.status(503).send('Issuer public key is unavailable.');
  }
});

//API endpoint to get the controller of the issuer, so that the verifier can verify the credential
app.get('/controller', async (req, res) => {
  const issuerDocument = {
    '@context': [
      'https://www.w3.org/ns/did/v1'
    ],
    id: CONTROLLER_URL,
    assertionMethod: [
      KEY_URL
    ]
  };
  res.status(200).json(issuerDocument);
})


app.use((err, req, res, next) => {
  console.error('[SERVER ERROR]', err);

  if (res.headersSent) {
    return next(err);
  }

  res.status(500).json({
    success: false,
    status: 'error',
    message: 'Internal server error.'
  });
});

//-------------------------------------------------------------
app.listen(PORT,"localhost",() => {
  console.log(`Server running on http://localhost:${PORT}`);
});




