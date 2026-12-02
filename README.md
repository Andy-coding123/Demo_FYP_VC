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

## Structure
Only the `ISSUER/backend`,`USER`,`VERIFIER` is used for the demo purpose.
The `HOLDER` is a selective disclosure script, which has already been integrated into the USER application.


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
   the `index.html` and request and upload the exported proof JSON. The original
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

## Test case

The proof and credentials that used in the test cases are in the `TEST` folder, with `1`,`2`,`3`, denoting each of the section.
For reproducibility, the key pair that used for the issuer is also attached in the `TEST`.
All material is for demonstration only!
To test: The original file-based check also works by setting proof_file_path in VERIFIER/backend/testverifier.mjs and running that script.



