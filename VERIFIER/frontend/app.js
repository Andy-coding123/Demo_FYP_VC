const form = document.getElementById('proof-form');
const fileInput = document.getElementById('proof-file');
const button = document.getElementById('verify');
const status = document.getElementById('status');
const results = document.getElementById('results');
const fields = results.querySelectorAll('[data-attribute]');


const backend = "http://localhost:3001/verify"
function clearResult() {
    results.hidden = true;
    for (const field of fields) field.textContent = '';
    status.textContent = '';
    status.dataset.state = '';
}

function showStatus(message, state) {
    status.textContent = message;
    status.dataset.state = state;
}

fileInput.addEventListener('change', () => {
    clearResult();
    button.disabled = !fileInput.files.length;
});

form.addEventListener('submit', async event => {
    event.preventDefault();
    if (fileInput.disabled) return;
    clearResult();
    const file = fileInput.files[0];
    if (!file) return;
    if (file.size > 512 * 1024) {
        showStatus('Choose a JSON proof smaller than 512 KB.', 'error');
        return;
    }

    fileInput.disabled = true;
    button.disabled = true;
    showStatus('Verifying proof…', '');
    try {
        let credential;
        try {
            credential = JSON.parse(await file.text());
        } catch {
            showStatus('The selected file could not be read as JSON.', 'error');
            return;
        }

        const response = await fetch(backend, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({credential}),
            signal: AbortSignal.timeout(12000)
        });
        const result = await response.json();
        if (!response.ok || result.verified !== true) {
            showStatus(result.message ?? 'The proof could not be verified.', 'error');
            return;
        }

        for (const field of fields) {
            const value = result.attributes[field.dataset.attribute];
            field.textContent = value ?? 'Not disclosed';
            field.classList.toggle('undisclosed', value == null);
        }
        results.hidden = false;
        showStatus('Proof verified.', 'success');
    } catch {
        showStatus('Cannot reach the verifier. Check that it is running and try again.', 'error');
    } finally {
        fileInput.disabled = false;
        button.disabled = !fileInput.files.length;
    }
});
