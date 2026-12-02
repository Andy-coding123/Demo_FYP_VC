import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {checkJSON,generateProof} from './src/jsonprocessor.mjs';
import { createHolder, requestCredential } from './wallet.mjs';
import { writeFile } from 'node:fs/promises';
const __dirname = path.dirname(fileURLToPath(import.meta.url));

function createWindow() {
    const win = new BrowserWindow({
        width: 800,
        height: 600,

        webPreferences: {
        preload: path.join(__dirname, 'src', 'Preload.cjs'),
        contextIsolation: true,
        nodeIntegration: false
    }
    });

    win.loadFile('index.html');
}

if (app.requestSingleInstanceLock()) {
    app.on('second-instance', () => BrowserWindow.getAllWindows()[0]?.focus());
    app.whenReady().then(() => {
        const holder = createHolder(path.join(app.getPath('userData'), 'wallet.json'));

        ipcMain.handle('request-credential', async (event, name, idnumber) => {
            const credential = await requestCredential(name, idnumber);
            return holder.saveCredential(credential);
        });
        ipcMain.handle('list-credentials', () => holder.listCredentials());
        ipcMain.handle('get-credential', (event, id) => holder.getCredential(id));
        ipcMain.handle('import-credential', (event, credential) => holder.saveCredential(credential));
        ipcMain.handle('delete-credential', (event, id) => holder.deleteCredential(id));

        createWindow();
    });
} else {
    app.quit();
}

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

 // File picker
ipcMain.handle('select-file', async () => {

    const result = await dialog.showOpenDialog({
        properties: ['openFile'],
        filters: [
            { name: 'JSON Files', extensions: ['json'] },
            { name: 'All Files', extensions: ['*'] }
        ]
    });

    if (result.canceled || result.filePaths.length === 0) {
        return null;
    }

    const filePath = result.filePaths[0];

    // Read file
    const content = await fs.readFile(filePath, 'utf8');

        return {
            fileName: filePath.split(/[\\/]/).pop(),
            content: content
        };
});

//File save
ipcMain.handle('save-credential', async (event, credential) => {
    const result = await dialog.showSaveDialog({
        title: 'Save Credential',
        defaultPath: 'credential.json',
        filters: [
            { name: 'JSON Files', extensions: ['json'] }
        ]
    });

    if (result.canceled || !result.filePath) {
        return { saved: false };
    }

    await writeFile(
        result.filePath,
        JSON.stringify(credential, null, 4),
        'utf8'
    );

    return { saved: true };
});

//File save
ipcMain.handle('save-proof', async (event, proof) => {
    const result = await dialog.showSaveDialog({
        title: 'Save Proof',
        defaultPath: 'proof.json',
        filters: [
            { name: 'JSON Files', extensions: ['json'] }
        ]
    }); 
    if (result.canceled || !result.filePath) {
        return { saved: false };
    }

    await writeFile(
        result.filePath,
        JSON.stringify(proof, null, 4),
        'utf8'
    );

    return { saved: true };
})

// IPC handler for generating proof
ipcMain.handle('check-cred', async (event, credential, fields) => {
    return await checkJSON(credential, fields);
});

ipcMain.handle('generate-proof', async (event, credential, fields) => {
    return await generateProof(credential, fields);
});