const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("kws", {
  info: () => ipcRenderer.invoke("app:info"),
  config: { get: () => ipcRenderer.invoke("config:get"), set: (p) => ipcRenderer.invoke("config:set", p) },
  accounts: {
    list: () => ipcRenderer.invoke("accounts:list"),
    current: () => ipcRenderer.invoke("accounts:current"),
    save: (token, profile) => ipcRenderer.invoke("accounts:save", { token, profile }),
    update: (profile) => ipcRenderer.invoke("accounts:update", profile),
    switchTo: (aid) => ipcRenderer.invoke("accounts:switch", aid),
    remove: (aid) => ipcRenderer.invoke("accounts:remove", aid),
  },
  file: {
    save: (name, bytes) => ipcRenderer.invoke("file:save", { name, bytes }),
    open: (name, bytes) => ipcRenderer.invoke("file:open", { name, bytes }),
    reveal: (p) => ipcRenderer.invoke("shell:reveal", p),
  },
  external: (url) => ipcRenderer.invoke("shell:external", url),
  previewHtml: (html) => ipcRenderer.invoke("preview:html", html),
  storage: { info: () => ipcRenderer.invoke("storage:info"), clearTemp: () => ipcRenderer.invoke("storage:clear-temp") },
});
