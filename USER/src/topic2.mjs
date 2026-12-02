const attributes = [
    ["name", "Name"],
    ["gender", "Gender"],
    ["age", "Age"],
    ["sid", "Identification number"]
];

export function Wallet() {
    const api = window.electronAPI;
    const list = document.getElementById("credential-list");
    const importButton = document.getElementById("import-credential");
    const exportCredentialButton = document.getElementById("export-credential");
    const layout = document.getElementById("wallet-layout");
    const empty = document.getElementById("empty-wallet");
    const status = document.getElementById("wallet-status");
    const panel = document.getElementById("credential-panel");
    const issuer = document.getElementById("credential-issuer");
    const details = document.getElementById("credential-details");
    const fields = document.getElementById("disclosure-fields");
    const fieldList = document.getElementById("field-list");
    const generateButton = document.getElementById("generate-proof");
    const exportButton = document.getElementById("export-proof");
    const proofStatus = document.getElementById("proof-status");
    const deleteButton = document.getElementById("delete-credential");
    const deleteDialog = document.getElementById("delete-dialog");

    let selectedId;
    let record;
    let proof;
    let pendingDelete;
    let requestNumber = 0;

    function resetProof() {
        proof = null;
        exportButton.disabled = true;
        proofStatus.textContent = "";
        proofStatus.dataset.state = "";
    }

    async function showCredential(id) {
        const request = ++requestNumber;
        selectedId = id;
        record = null;
        panel.hidden = true;
        resetProof();
        status.dataset.state = "";
        status.textContent = "Opening credential…";
        for (const button of list.querySelectorAll("button")) {
            button.setAttribute("aria-pressed", String(button.dataset.id === id));
        }

        try {
            const stored = await api.getCredential(id);
            if (request !== requestNumber) return;
            if (!stored) throw new Error("This credential is no longer in your wallet.");
            record = stored;
            const credential = stored.credential;
            const subject = credential.credentialSubject;
            issuer.textContent = `Issuer: ${credential.issuer?.id ?? credential.issuer}`;
            details.replaceChildren();
            fieldList.replaceChildren();

            for (const [key, label] of attributes) {
                if (!Object.hasOwn(subject, key) || subject[key] == null) continue;
                const row = document.createElement("div");
                const term = document.createElement("dt");
                const value = document.createElement("dd");
                term.textContent = label;
                value.textContent = String(subject[key]);
                row.append(term, value);
                details.append(row);

                const option = document.createElement("label");
                option.className = "field-option";
                const checkbox = document.createElement("input");
                checkbox.type = "checkbox";
                checkbox.value = key;
                const state = document.createElement("span");
                state.className = "field-state";
                state.textContent = "Undisclosed";
                option.append(checkbox, document.createTextNode(label), state);
                fieldList.append(option);

                checkbox.addEventListener("change", () => {
                    state.textContent = checkbox.checked ? "Selected" : "Undisclosed";
                    resetProof();
                });
            }

            fields.disabled = false;
            deleteButton.disabled = false;
            generateButton.disabled = !fieldList.childElementCount;
            if (generateButton.disabled) proofStatus.textContent = "This credential has no available attributes.";
            status.textContent = "";
            panel.hidden = false;
        } catch (error) {
            if (request !== requestNumber) return;
            status.dataset.state = "error";
            status.textContent = error.message;
        }
    }

    async function loadWallet(preferredId = selectedId) {
        const request = ++requestNumber;
        record = null;
        panel.hidden = true;
        layout.hidden = true;
        empty.hidden = true;
        list.replaceChildren();
        resetProof();
        status.dataset.state = "";
        status.textContent = "Loading wallet…";

        try {
            const stored = await api.listCredentials();
            if (request !== requestNumber) return;
            status.textContent = "";
            if (!stored.length) {
                selectedId = undefined;
                empty.hidden = false;
                return;
            }

            for (const item of stored) {
                const row = document.createElement("li");
                const button = document.createElement("button");
                const date = document.createElement("span");
                button.type = "button";
                button.dataset.id = item.id;
                button.textContent = "Credential";
                date.textContent = new Date(item.receivedAt).toLocaleString(undefined, {
                    dateStyle: "medium", timeStyle: "short"
                });
                button.append(date);
                button.addEventListener("click", () => showCredential(item.id));
                row.append(button);
                list.append(row);
            }

            layout.hidden = false;
            const initial = stored.find(item => item.id === preferredId) ?? stored[0];
            await showCredential(initial.id);
        } catch (error) {
            if (request !== requestNumber) return;
            status.dataset.state = "error";
            status.textContent = `Could not load wallet. ${error.message}`;
        }
    }

    importButton.addEventListener("click", async () => {
        importButton.disabled = true;
        status.dataset.state = "";
        try {
            const file = await api.selectFile();
            if (!file) {
                status.textContent = "Import cancelled.";
                return;
            }

            let credential;
            try {
                credential = JSON.parse(file.content);
            } catch {
                throw new Error("The selected file is not valid JSON.");
            }

            const imported = await api.importCredential(credential);
            await loadWallet(imported.id);
            if (status.dataset.state !== "error") {
                status.dataset.state = "success";
                status.textContent = "Credential imported. Its signature has not been verified.";
            }
        } catch (error) {
            status.dataset.state = "error";
            const message = error.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, "");
            status.textContent = `Could not import credential. ${message}`;
        } finally {
            importButton.disabled = false;
        }
    });

    exportCredentialButton.addEventListener("click", async () => {
        const current = record;
        if (!current) return;
        exportCredentialButton.disabled = true;
        try {
            const result = await api.saveCredential(current.credential);
            if (record !== current) return;
            status.dataset.state = result.saved ? "success" : "";
            status.textContent = result.saved ? "Full credential exported." : "Credential export cancelled.";
        } catch (error) {
            if (record !== current) return;
            status.dataset.state = "error";
            status.textContent = `Could not export credential. ${error.message}`;
        } finally {
            exportCredentialButton.disabled = false;
        }
    });

    deleteButton.addEventListener("click", () => {
        pendingDelete = selectedId;
        deleteDialog.showModal();
    });

    deleteDialog.querySelector("form").addEventListener("submit", async (event) => {
        if (event.submitter.value !== "delete") return;
        event.preventDefault();
        deleteDialog.close();
        deleteButton.disabled = true;
        try {
            const deleted = await api.deleteCredential(pendingDelete);
            await loadWallet();
            if (status.dataset.state !== "error") {
                status.textContent = deleted ? "Credential deleted." : "Credential was already removed.";
            }
        } catch (error) {
            status.dataset.state = "error";
            status.textContent = `Could not delete credential. ${error.message}`;
        } finally {
            deleteButton.disabled = false;
        }
    });

    generateButton.addEventListener("click", async () => {
        const current = record;
        if (!current) return;
        const selected = Array.from(fieldList.querySelectorAll("input:checked"), input => input.value);
        resetProof();
        if (!selected.length) {
            proofStatus.dataset.state = "error";
            proofStatus.textContent = "Select at least one attribute.";
            return;
        }

        fields.disabled = true;
        generateButton.disabled = true;
        proofStatus.textContent = "Generating proof…";
        try {
            const credential = current.credential;
            const validation = await api.checkJSON(credential, selected);
            if (!validation.valid) throw new Error(validation.message);
            const derived = await api.generateProof(credential, selected);
            if (record !== current) return;
            proof = derived;
            exportButton.disabled = false;
            const names = attributes.filter(([key]) => Object.hasOwn(derived.credentialSubject, key))
                .map(([, label]) => label);
            proofStatus.dataset.state = "success";
            proofStatus.textContent = `Proof ready. Disclosed: ${names.join(", ")}.`;
        } catch (error) {
            if (record !== current) return;
            proofStatus.dataset.state = "error";
            proofStatus.textContent = `Could not generate proof. ${error.message}`;
        } finally {
            if (record === current) {
                fields.disabled = false;
                generateButton.disabled = false;
            }
        }
    });

    exportButton.addEventListener("click", async () => {
        const current = proof;
        if (!current) return;
        exportButton.disabled = true;
        try {
            const result = await api.saveProof(current);
            if (proof !== current) return;
            proofStatus.dataset.state = result.saved ? "success" : "";
            proofStatus.textContent = result.saved ? "Proof exported." : "Export cancelled. You can try again.";
        } catch (error) {
            if (proof !== current) return;
            proofStatus.dataset.state = "error";
            proofStatus.textContent = `Could not export proof. ${error.message}`;
        } finally {
            if (proof === current) exportButton.disabled = false;
        }
    });

    return loadWallet;
}
