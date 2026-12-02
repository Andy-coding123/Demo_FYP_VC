# Final_Year_Project--anonymous_credential
Verifible credential private repo

- We use the https://github.com/digitalbazaar/vc as the library to implement.
- We use docker to make the separation of issuer, user, verifier
- Instruction https://github.com/digitalbazaar/vc/blob/main/README.md 
- library used (verify and generate):
    - `@digitalbazaar/vc`
    - `@digitalbazaar/data-integrity` 
    - `@digitalbazaar/bbs-2023-cryptosuite` 
    - `@digitalbazaar/bls12-381-multikey`

## Desktop wallet

The Electron app automatically saves issued credentials to `wallet.json` in its
application data directory. The wallet stores plaintext JSON. Use fictional
credentials only. Open **Wallet** to view a credential, choose which attributes
to disclose, and export its derived proof. 

## Verify a proof

1. Run `npm ci` and `node index.mjs` from `ISSUER/backend` with fictional
   identities. For a new demo setup, set `generate_keys` to `true` in the
   issuer's `index.mjs` for one startup, then restore it to `false` to keep
   using the same key. `GET /controller` identifies the issuer and its
   assertion key. `GET /public-key` returns the public Multikey, or HTTP 503
   if the key file is missing, invalid, or has the wrong identifiers.
2. Run `npm start` in `USER/`, apply for a credential, and export a derived proof
   from **Wallet** with the intended attributes selected.
3. Run `npm ci` and `node index.mjs` in `VERIFIER/backend/`. Open
   `http://localhost:3001` and upload the exported proof JSON. The original
   file-based check also works by setting `proof_file_path` in
   `VERIFIER/backend/testverifier.mjs` and running that script.

`POST /verify` accepts JSON with a `credential` property containing the derived
proof. HTTP 200 returns `verified: true`, `status: "valid"` and the verified
`attributes` (`name`, `gender`, `age`, `sid`). A missing disclosure is `null`.
Failures include `verified: false`, a `status` and a `message`, with HTTP 400
for malformed input, 413 for an oversized request, 422 for an invalid proof,
503 if issuer trust information is unavailable, or 500 for an unexpected
verification error.

`POST /register` is a placeholder and returns HTTP 501. If accounts are
required, registration can reuse verification before saving a unique account,
a password hash and any required disclosed attributes. Login still needs
password verification and a session. QR integration needs an agreed request
payload and proof submission protocol.

## Running the updated demo

Run the issuer, Electron wallet and verifier on the same machine or in the same GitHub Codespace. The commands use Bash and a supported Node.js LTS release with npm.

### Get the code

Open a Codespace on `main`, or clone the repository and open the project folder.

```bash
git clone --branch main https://github.com/Andy-coding123/Final_Year_Project--anomyous_credential.git
cd Final_Year_Project--anomyous_credential
```

Run each component in a separate terminal starting at the repository root.

### 1. Start the issuer

```bash
cd ISSUER/backend
npm ci
mkdir -p db
```

Run this block to create the demo key and seed a fictional identity. It reuses your existing key and identity if present.

```bash
node --input-type=module <<'JS'
import { existsSync } from 'node:fs';
import Database from 'better-sqlite3';
import { writeFile } from 'node:fs/promises';
import { generateBbsKeyPair, ALGORITHMS } from '@digitalbazaar/bls12-381-multikey';

if (!existsSync('Credential_key.json')) {
  const key = await generateBbsKeyPair({
    algorithm: ALGORITHMS.BBS_BLS12381_SHA256,
    id: 'http://localhost:3000/public-key',
    controller: 'http://localhost:3000/controller'
  });

  await writeFile(
    'Credential_key.json',
    JSON.stringify(await key.export({ publicKey: true, secretKey: true })),
    { flag: 'wx', mode: 0o600 }
  );
  console.log('Created Credential_key.json');
}

const db = new Database('./db/identity.db');
db.exec(`
  CREATE TABLE IF NOT EXISTS identity (
    entryid INTEGER PRIMARY KEY AUTOINCREMENT,
    idnumber TEXT NOT NULL,
    name TEXT NOT NULL,
    gender TEXT NOT NULL,
    age INTEGER NOT NULL
  )
`);

const id = 'abc123456';
const name = 'FYP test';
if (!db.prepare('SELECT 1 FROM identity WHERE idnumber = ? AND name = ?').get(id, name)) {
  db.prepare('INSERT INTO identity (idnumber, name, gender, age) VALUES (?, ?, ?, ?)')
    .run(id, name, 'Male', 30);
}
db.close();
console.log('Demo identity ready');
JS
```

```bash
node index.mjs
```

### 2. Start the verifier

```bash
cd VERIFIER/backend
npm ci
node index.mjs
```

Open [http://localhost:3001](http://localhost:3001) on a local desktop. In Codespaces, open **Ports** and use **Open in Browser** on port `3001`. Forward it privately if needed.

### 3. Start the wallet

On a local desktop, run:

```bash
cd USER
npm ci
npm start
```

#### Wallet in browser-based Codespaces

Install the display tools if needed.

```bash
sudo apt-get update
sudo apt-get install -y xvfb x11vnc novnc websockify
```

Start each command in its own terminal, in order. Set a VNC password if prompted.

| Terminal | Command |
| --- | --- |
| Display | `Xvfb :99 -screen 0 1280x800x24 -nolisten tcp` |
| VNC | `x11vnc -display :99 -localhost -rfbport 5900 -forever -usepw` |
| Browser bridge | `websockify --web /usr/share/novnc 6080 localhost:5900` |

From the repository root in a new terminal, run:

```bash
cd USER
npm ci
DISPLAY=:99 npm start
```

In **Ports**, privately forward `6080`. Open `/vnc.html` on its forwarded URL, click **Connect**, and enter the VNC password.

### 4. Try an age-only proof

1. In **Apply**, enter ID `abc123456` and name `FYP test`, then click **Apply**.
2. In **Wallet**, select the saved credential and check **Age** only. Click **Generate proof**, then **Export proof**. Save it as `age-proof.json`.
3. In Codespaces, save the proof inside the project folder. In the Codespaces file explorer, right-click the file and choose **Download**.
4. Upload the file on the verifier page and click **Verify proof**. Expect **Proof verified**, age `30`, and **Not disclosed** for name, gender and identification number.

Use fictional data. Keep the issuer key and any generated wallet or proof files out of Git.
