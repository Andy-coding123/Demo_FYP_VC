export function Topic1(openWallet, onSaved) {
    const form = document.getElementById("application-form");
    const name = document.getElementById("holder-name");
    const idnumber = document.getElementById("idnumber");
    const submit = form.querySelector('button[type="submit"]');
    const status = document.getElementById("application-status");
    const viewCredential = document.getElementById("view-credential");
    let walletId;

    viewCredential.addEventListener("click", () => openWallet(walletId));

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (submit.disabled) return;
        submit.disabled = true;
        viewCredential.hidden = true;
        status.dataset.state = "";
        status.textContent = "Requesting credential…";

        try {
            const record = await window.electronAPI.requestCredential(name.value, idnumber.value);
            walletId = record.id;
            status.dataset.state = "success";
            status.textContent = "Credential saved to your wallet.";
            viewCredential.hidden = false;
            onSaved(walletId);
        } catch (error) {
            status.dataset.state = "error";
            status.textContent = error.message.includes("HTTP 403")
                ? "The issuer could not match that name and identification number."
                : error.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, "");
        } finally {
            submit.disabled = false;
        }
    });
}
