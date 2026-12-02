const { contextBridge, ipcRenderer } = require('electron');

console.log("PRELOAD LOADED");

contextBridge.exposeInMainWorld('electronAPI', {
    requestCredential: (name, idnumber) => ipcRenderer.invoke('request-credential', name, idnumber),
    listCredentials: () => ipcRenderer.invoke('list-credentials'),
    getCredential: (id) => ipcRenderer.invoke('get-credential', id),
    deleteCredential: (id) => ipcRenderer.invoke('delete-credential', id),
    selectFile: () => ipcRenderer.invoke('select-file'),
    importCredential: (credential) => ipcRenderer.invoke('import-credential', credential),
    checkJSON: (credential, fields) =>
        ipcRenderer.invoke('check-cred', credential, fields),
    generateProof: (credential, fields) =>
        ipcRenderer.invoke('generate-proof', credential, fields),
    saveCredential: (credential) =>
    ipcRenderer.invoke('save-credential', credential),
    saveProof: (proof) =>
    ipcRenderer.invoke('save-proof', proof)
});