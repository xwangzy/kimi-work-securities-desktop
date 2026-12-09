/**
 * Kimi Work 证券版 · Electron 主进程。
 *
 * 安全边界：渲染进程无 Node（contextIsolation + sandbox），只经 preload 暴露的少量 IPC；
 * 登录令牌用系统钥匙串（safeStorage）加密后落盘，支持多账号切换；KHA / 模型密钥只在云端，客户端从不持有。
 */
const { app, BrowserWindow, ipcMain, dialog, shell, safeStorage, Menu, nativeTheme, protocol } = require("electron");
const { randomUUID } = require("node:crypto");

/*
 * 智能体生成的 HTML（如交互图谱）在独立协议下预览：文档自带严格 CSP——允许内联脚本运行，
 * 但禁止任何网络请求（不能外传数据）；页面以 sandbox="allow-scripts" 的不透明源 iframe 加载，碰不到应用本身。
 */
protocol.registerSchemesAsPrivileged([{ scheme: "kws-preview", privileges: { standard: true, secure: true } }]);
const htmlPreviews = new Map();
const PREVIEW_CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; form-action 'none'; base-uri 'none'";
const { join } = require("node:path");
const fs = require("node:fs");
const os = require("node:os");

app.setName("Kimi Work 证券版");
// 1.0.0 及更早版本名为“Kimi Work 证券版本”：沿用旧数据目录（配置、已登录账号列表），升级后无需重新配置。
// 若系统钥匙串条目随应用名变化而无法解密旧令牌，unseal 返回空，用户在登录页重新登录一次即可（账号列表保留）。
{
  const legacy = join(app.getPath("appData"), "Kimi Work 证券版本");
  if (fs.existsSync(legacy) && !fs.existsSync(join(app.getPath("appData"), "Kimi Work 证券版"))) app.setPath("userData", legacy);
}
const DEFAULT_CLOUD = process.env.KWS_CLOUD_URL || readRelease().cloud || "http://127.0.0.1:8787";

function readRelease() {
  try {
    return JSON.parse(fs.readFileSync(join(__dirname, "release.json"), "utf8"));
  } catch {
    return {};
  }
}

const userDir = () => app.getPath("userData");
const cfgPath = () => join(userDir(), "config.json");
const acctPath = () => join(userDir(), "accounts.json");
const readJson = (p, d) => {
  try {
    return JSON.parse(fs.readFileSync(p, "utf8"));
  } catch {
    return d;
  }
};
const writeJson = (p, v) => {
  fs.mkdirSync(userDir(), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(v, null, 2), { mode: 0o600 });
};
const seal = (s) => (safeStorage.isEncryptionAvailable() ? "s:" + safeStorage.encryptString(s).toString("base64") : "p:" + Buffer.from(s).toString("base64"));
const unseal = (s) => {
  try {
    if (s.startsWith("s:")) return safeStorage.decryptString(Buffer.from(s.slice(2), "base64"));
    if (s.startsWith("p:")) return Buffer.from(s.slice(2), "base64").toString("utf8");
  } catch {}
  return null;
};

function config() {
  return { cloud: DEFAULT_CLOUD, theme: "system", ...readJson(cfgPath(), {}) };
}

/** 多账号：[{aid, name, phone, workspace, token(sealed), at}]，current = aid */
function accounts() {
  return readJson(acctPath(), { current: null, items: [] });
}

let win = null;
function createWindow() {
  const c = config();
  nativeTheme.themeSource = c.theme === "dark" ? "dark" : c.theme === "light" ? "light" : "system";
  win = new BrowserWindow({
    width: 1400,
    height: 880,
    minWidth: 1024,
    minHeight: 680,
    title: "Kimi Work 证券版",
    titleBarStyle: process.platform === "darwin" ? "hiddenInset" : "default",
    trafficLightPosition: { x: 14, y: 13 },
    backgroundColor: nativeTheme.shouldUseDarkColors ? "#141312" : "#ffffff",
    show: false,
    webPreferences: {
      preload: join(__dirname, "preload.cjs"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      spellcheck: false,
      plugins: true, // 内置 PDF 预览
      backgroundThrottling: !(process.env.KWS_AUTOMATION_PORT && !app.isPackaged),
    },
  });
  win.once("ready-to-show", () => win.show());
  // 外链只在系统浏览器打开（https），应用内不跳转
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (!url.startsWith("file://") && !url.startsWith(process.env.VITE_DEV_URL || "\u0000")) e.preventDefault();
  });
  if (process.env.VITE_DEV_URL) win.loadURL(process.env.VITE_DEV_URL);
  else win.loadFile(join(__dirname, "..", "dist", "index.html"));
}

ipcMain.handle("app:info", () => ({ version: app.getVersion(), platform: process.platform, arch: process.arch, os: `${os.type()} ${os.release()}`, device: os.hostname() }));
ipcMain.handle("config:get", () => config());
ipcMain.handle("config:set", (_e, patch) => {
  const next = { ...config() };
  if (typeof patch?.cloud === "string" && /^https?:\/\/[^\s]+$/.test(patch.cloud)) next.cloud = patch.cloud.replace(/\/+$/, "");
  if (["system", "light", "dark"].includes(patch?.theme)) {
    next.theme = patch.theme;
    nativeTheme.themeSource = patch.theme;
  }
  writeJson(cfgPath(), next);
  return next;
});

ipcMain.handle("accounts:list", () => {
  const a = accounts();
  return { current: a.current, items: a.items.map(({ token, ...rest }) => rest) };
});
ipcMain.handle("accounts:current", () => {
  const a = accounts();
  const it = a.items.find((x) => x.aid === a.current);
  return it ? { aid: it.aid, token: unseal(it.token) } : null;
});
ipcMain.handle("accounts:save", (_e, { token, profile }) => {
  const a = accounts();
  const item = { aid: profile.aid, name: profile.name, phone: profile.phone, workspace: profile.workspace, token: seal(token), at: new Date().toISOString() };
  a.items = [item, ...a.items.filter((x) => x.aid !== profile.aid)].slice(0, 8);
  a.current = profile.aid;
  writeJson(acctPath(), a);
  return true;
});
ipcMain.handle("accounts:update", (_e, profile) => {
  const a = accounts();
  const it = a.items.find((x) => x.aid === profile.aid);
  if (it) Object.assign(it, { name: profile.name, phone: profile.phone, workspace: profile.workspace });
  writeJson(acctPath(), a);
  return true;
});
ipcMain.handle("accounts:switch", (_e, aid) => {
  const a = accounts();
  const it = a.items.find((x) => x.aid === aid);
  if (!it) return null;
  a.current = aid;
  writeJson(acctPath(), a);
  return { aid, token: unseal(it.token) };
});
ipcMain.handle("accounts:remove", (_e, aid) => {
  const a = accounts();
  a.items = a.items.filter((x) => x.aid !== aid);
  if (a.current === aid) a.current = null;
  writeJson(acctPath(), a);
  return true;
});

const safeName = (n) => String(n || "file").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").slice(0, 180);
ipcMain.handle("file:save", async (_e, { name, bytes }) => {
  const r = await dialog.showSaveDialog(win, { defaultPath: join(app.getPath("downloads"), safeName(name)) });
  if (r.canceled || !r.filePath) return null;
  fs.writeFileSync(r.filePath, Buffer.from(bytes));
  return r.filePath;
});
ipcMain.handle("file:open", async (_e, { name, bytes }) => {
  const dir = tmpDir();
  fs.mkdirSync(dir, { recursive: true });
  const p = join(dir, `${Date.now()}-${safeName(name)}`);
  fs.writeFileSync(p, Buffer.from(bytes));
  const err = await shell.openPath(p);
  return err ? { error: err } : { path: p };
});
// 本地存储（设置 → 数据与隐私）：打开产物时写入的临时文件可查看并一键清除
const tmpDir = () => join(app.getPath("temp"), "kimi-work-securities");
const dirStat = (d) => {
  let files = 0;
  let bytes = 0;
  try {
    for (const f of fs.readdirSync(d)) {
      const st = fs.statSync(join(d, f));
      if (st.isFile()) {
        files++;
        bytes += st.size;
      }
    }
  } catch {}
  return { files, bytes };
};
ipcMain.handle("storage:info", () => ({ user_data: userDir(), temp: tmpDir(), temp_stat: dirStat(tmpDir()), accounts: accounts().items.length, encrypted: safeStorage.isEncryptionAvailable() }));
ipcMain.handle("storage:clear-temp", () => {
  const before = dirStat(tmpDir());
  fs.rmSync(tmpDir(), { recursive: true, force: true });
  return before;
});
ipcMain.handle("preview:html", (_e, html) => {
  if (typeof html !== "string" || html.length > 20 * 1024 * 1024) return null;
  const id = randomUUID();
  htmlPreviews.set(id, html);
  while (htmlPreviews.size > 16) htmlPreviews.delete(htmlPreviews.keys().next().value);
  return `kws-preview://doc/${id}`;
});
ipcMain.handle("shell:reveal", (_e, p) => {
  if (typeof p === "string" && fs.existsSync(p)) shell.showItemInFolder(p);
});
ipcMain.handle("shell:external", (_e, url) => {
  if (typeof url === "string" && /^https:\/\//.test(url)) shell.openExternal(url);
});

// 开发期自动化截图：被遮挡的窗口也要持续合成帧（仅未打包 + 显式环境变量）
if (!app.isPackaged && process.env.KWS_AUTOMATION_PORT) {
  app.commandLine.appendSwitch("disable-backgrounding-occluded-windows");
  app.commandLine.appendSwitch("disable-renderer-backgrounding");
  app.commandLine.appendSwitch("disable-background-timer-throttling");
}

app.whenReady().then(() => {
  protocol.handle("kws-preview", (req) => {
    const html = htmlPreviews.get(new URL(req.url).pathname.slice(1));
    if (html === undefined) return new Response("not found", { status: 404 });
    return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "content-security-policy": PREVIEW_CSP, "x-content-type-options": "nosniff" } });
  });
  if (process.platform === "darwin") {
    Menu.setApplicationMenu(
      Menu.buildFromTemplate([
        { role: "appMenu", label: "Kimi Work 证券版" },
        { role: "editMenu", label: "编辑" },
        { label: "显示", submenu: [{ role: "reload", label: "重新载入" }, ...(app.isPackaged ? [] : [{ role: "toggleDevTools", label: "开发者工具" }]), { type: "separator" }, { role: "resetZoom", label: "实际大小" }, { role: "zoomIn", label: "放大" }, { role: "zoomOut", label: "缩小" }, { type: "separator" }, { role: "togglefullscreen", label: "全屏" }] },
        { role: "windowMenu", label: "窗口" },
      ]),
    );
  }
  createWindow();
  // 开发期自动化（截图评审与端到端测试）：仅未打包 + 显式环境变量时开启，只监听 127.0.0.1；安装包里不存在此入口
  if (!app.isPackaged && process.env.KWS_AUTOMATION_PORT) startAutomation(Number(process.env.KWS_AUTOMATION_PORT));
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

function startAutomation(port) {
  const http = require("node:http");
  http
    .createServer(async (req, res) => {
      try {
        const u = new URL(req.url, "http://x");
        const body = await new Promise((r) => {
          let d = "";
          req.on("data", (c) => (d += c));
          req.on("end", () => r(d));
        });
        if (!win) throw new Error("no window");
        if (u.pathname === "/eval") {
          const v = await win.webContents.executeJavaScript(body, true);
          res.end(JSON.stringify({ ok: true, v }));
        } else if (u.pathname === "/shot") {
          win.webContents.invalidate();
          await new Promise((r) => setTimeout(r, 400));
          const img = await win.webContents.capturePage(undefined, { stayHidden: true, stayAwake: true });
          const out = u.searchParams.get("out");
          fs.mkdirSync(require("node:path").dirname(out), { recursive: true });
          fs.writeFileSync(out, img.toPNG());
          res.end(JSON.stringify({ ok: true, out, size: img.getSize() }));
        } else if (u.pathname === "/size") {
          const w = Number(u.searchParams.get("w")), h = Number(u.searchParams.get("h"));
          if (w > 0 && h > 0) win.setSize(w, h);
          res.end(JSON.stringify({ ok: true, size: win.getSize() }));
        } else if (u.pathname === "/wheel") {
          const x = Number(u.searchParams.get("x")), y = Number(u.searchParams.get("y")), dy = Number(u.searchParams.get("dy"));
          win.webContents.sendInputEvent({ type: "mouseMove", x, y });
          win.webContents.sendInputEvent({ type: "mouseWheel", x, y, deltaX: 0, deltaY: -dy, canScroll: true });
          res.end(JSON.stringify({ ok: true }));
        } else res.end(JSON.stringify({ ok: false }));
      } catch (e) {
        res.statusCode = 500;
        res.end(JSON.stringify({ ok: false, error: String(e && e.message || e) }));
      }
    })
    .listen(port, "127.0.0.1");
}
