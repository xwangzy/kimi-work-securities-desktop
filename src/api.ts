/** 云端 API 客户端：Bearer 令牌、JSON、SSE（fetch 流）、上传。 */

export interface Bridge {
  info(): Promise<{ version: string; platform: string; arch: string; os: string; device: string }>;
  config: { get(): Promise<{ cloud: string; theme: string }>; set(p: Partial<{ cloud: string; theme: string }>): Promise<{ cloud: string; theme: string }> };
  accounts: {
    list(): Promise<{ current: string | null; items: SavedAccount[] }>;
    current(): Promise<{ aid: string; token: string | null } | null>;
    save(token: string, profile: SavedAccount): Promise<boolean>;
    update(profile: SavedAccount): Promise<boolean>;
    switchTo(aid: string): Promise<{ aid: string; token: string | null } | null>;
    remove(aid: string): Promise<boolean>;
  };
  file: { save(name: string, bytes: Uint8Array): Promise<string | null>; open(name: string, bytes: Uint8Array): Promise<{ path?: string; error?: string }>; reveal(p: string): Promise<void> };
  external(url: string): Promise<void>;
  /** 仅桌面端：返回 kws-preview:// 地址；网页调试环境没有 */
  previewHtml?(html: string): Promise<string | null>;
  /** 仅桌面端：本地数据目录、临时文件统计与清除 */
  storage?: {
    info(): Promise<{ user_data: string; temp: string; temp_stat: { files: number; bytes: number }; accounts: number; encrypted: boolean }>;
    clearTemp(): Promise<{ files: number; bytes: number }>;
  };
}
export interface SavedAccount {
  aid: string;
  name: string;
  phone: string | null;
  workspace: string;
  at?: string;
}

/** 浏览器里调试（无 Electron）时的替身：只用于开发预览，令牌放 sessionStorage。 */
function webBridge(): Bridge {
  const ls = window.sessionStorage;
  const get = <T,>(k: string, d: T): T => {
    try {
      return JSON.parse(ls.getItem(k) ?? "") as T;
    } catch {
      return d;
    }
  };
  const set = (k: string, v: unknown) => ls.setItem(k, JSON.stringify(v));
  const cfg = () => get("kws.cfg", { cloud: (import.meta as any).env?.VITE_CLOUD ?? "http://127.0.0.1:8787", theme: "light" });
  type Acc = SavedAccount & { token: string };
  const accs = () => get<{ current: string | null; items: Acc[] }>("kws.accts", { current: null, items: [] });
  const download = (name: string, bytes: Uint8Array) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([bytes as BlobPart]));
    a.download = name;
    a.click();
  };
  return {
    info: async () => ({ version: "1.0.0", platform: "web", arch: "", os: navigator.platform, device: "browser" }),
    config: { get: async () => cfg(), set: async (p) => (set("kws.cfg", { ...cfg(), ...p }), cfg()) },
    accounts: {
      list: async () => ({ current: accs().current, items: accs().items.map(({ token, ...r }) => r) }),
      current: async () => {
        const a = accs();
        const it = a.items.find((x) => x.aid === a.current);
        return it ? { aid: it.aid, token: it.token } : null;
      },
      save: async (token, profile) => {
        const a = accs();
        a.items = [{ ...profile, token }, ...a.items.filter((x) => x.aid !== profile.aid)];
        a.current = profile.aid;
        set("kws.accts", a);
        return true;
      },
      update: async (p) => {
        const a = accs();
        const it = a.items.find((x) => x.aid === p.aid);
        if (it) Object.assign(it, p);
        set("kws.accts", a);
        return true;
      },
      switchTo: async (aid) => {
        const a = accs();
        const it = a.items.find((x) => x.aid === aid);
        if (!it) return null;
        a.current = aid;
        set("kws.accts", a);
        return { aid, token: it.token };
      },
      remove: async (aid) => {
        const a = accs();
        a.items = a.items.filter((x) => x.aid !== aid);
        if (a.current === aid) a.current = null;
        set("kws.accts", a);
        return true;
      },
    },
    file: { save: async (n, b) => (download(n, b), n), open: async (n, b) => (download(n, b), {}), reveal: async () => {} },
    external: async (u) => void window.open(u, "_blank"),
  };
}

export const bridge: Bridge = (window as any).kws ?? webBridge();

export class ApiError extends Error {
  status: number;
  code: string;
  extra: Record<string, any>;
  constructor(status: number, code: string, message: string, extra: Record<string, any> = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

let BASE = "http://127.0.0.1:8787";
let TOKEN: string | null = null;
let onAuthLost: (() => void) | null = null;
export const setBase = (b: string) => (BASE = b.replace(/\/+$/, ""));
export const getBase = () => BASE;
export const setToken = (t: string | null) => (TOKEN = t);
export const setAuthLost = (f: () => void) => (onAuthLost = f);

async function handle(r: Response) {
  if (r.ok) return r;
  let body: any = null;
  try {
    body = await r.json();
  } catch {}
  const e = body?.error ?? {};
  if (r.status === 401 && TOKEN && onAuthLost) onAuthLost();
  throw new ApiError(r.status, e.code ?? "http_" + r.status, e.message ?? `请求失败（${r.status}）`, e);
}

export async function api<T = any>(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let r: Response;
  try {
    r = await fetch(BASE + path, {
      method,
      headers: { ...(TOKEN ? { authorization: `Bearer ${TOKEN}` } : {}), ...(body !== undefined ? { "content-type": "application/json" } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (e: any) {
    if (e?.name === "AbortError") throw e;
    throw new ApiError(0, "network", "连不上云端服务，请检查网络或在设置里核对服务地址");
  }
  await handle(r);
  return r.json() as Promise<T>;
}

export async function bytes(path: string): Promise<{ data: Uint8Array; sha256: string | null }> {
  const r = await fetch(BASE + path, { headers: TOKEN ? { authorization: `Bearer ${TOKEN}` } : {} });
  await handle(r);
  return { data: new Uint8Array(await r.arrayBuffer()), sha256: r.headers.get("x-sha256") };
}

export async function upload(file: File, classification: string): Promise<FileMeta> {
  const r = await fetch(BASE + "/v1/files", {
    method: "POST",
    headers: { authorization: `Bearer ${TOKEN}`, "x-file-name": encodeURIComponent(file.name), "x-classification": classification, "content-type": file.type || "application/octet-stream" },
    body: file,
  });
  await handle(r);
  return r.json();
}

/** SSE（POST 或 GET）：逐帧回调 (event, data)。返回时流已结束。 */
export async function sse(method: "GET" | "POST", path: string, body: unknown, onEvent: (ev: string, data: any) => void, signal?: AbortSignal): Promise<void> {
  const r = await fetch(BASE + path, {
    method,
    headers: { authorization: `Bearer ${TOKEN}`, accept: "text/event-stream", ...(body !== undefined ? { "content-type": "application/json" } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  });
  await handle(r);
  const reader = r.body!.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i: number;
    while ((i = buf.indexOf("\n\n")) >= 0) {
      const frame = buf.slice(0, i);
      buf = buf.slice(i + 2);
      let ev = "message";
      const data: string[] = [];
      for (const line of frame.split("\n")) {
        if (line.startsWith("event: ")) ev = line.slice(7);
        else if (line.startsWith("data: ")) data.push(line.slice(6));
      }
      if (!data.length) continue;
      try {
        onEvent(ev, JSON.parse(data.join("\n")));
      } catch {}
    }
  }
}

// ─── 类型 ───
export interface Quota {
  month: string;
  limit: number;
  used: number;
  remaining: number;
  used_ratio: number;
  mine: number;
  member_cap: number | null;
  resets_at: string;
  blocked: string | null;
}
export interface Workspace {
  oid: string;
  name: string;
  kind: "personal" | "enterprise";
  role: string;
  role_name: string;
}
export interface Me {
  account: { aid: string; name: string; phone: string | null; email: string | null; has_password: boolean; created_at: string; platform_roles: string[]; prefs: TaskOptions };
  workspace: Workspace & { plan: { id: string; name: string } | null; seats: number; members: number; policy: Policy; expires_at: string | null };
  workspaces: Workspace[];
  session: { sid: string; kind: string };
  quota: Quota;
}
export interface Policy {
  outbound: "confirm" | "public_only" | "open";
  restricted: { code: string; name: string; reason: string; until: string | null }[];
  disabled_scenarios: string[];
  data_sources_off: string[];
  retention_days: number;
  require_review: boolean;
  allow_auto?: boolean;
}
export interface TaskOptions {
  model: string;
  effort: "auto" | "low" | "high" | "max";
  approval: "manual" | "default" | "auto";
}
export interface Opt {
  id: string;
  name: string;
  note?: string;
}
export interface Field {
  key: string;
  label: string;
  placeholder?: string;
  required?: boolean;
  kind?: string;
  options?: string[];
}
export interface Scenario {
  id: string;
  group: string;
  name: string;
  short: string;
  description: string;
  icon: string;
  official: boolean;
  fields: Field[];
  deliverables: string[];
  minutes: [number, number];
  sources: string[];
  research_product: boolean;
  examples: string[];
  plugins: string[];
  web_search: boolean;
  needs_files: boolean;
}
export interface DataSource {
  key: string;
  name: string;
  status: string;
  note: string;
  enabled: boolean;
  [k: string]: any;
}
export interface Catalog {
  groups: { id: string; name: string; note?: string }[];
  task_models: Opt[];
  efforts: Opt[];
  approvals: Opt[];
  scenarios: Scenario[];
  data_sources: DataSource[];
  models: { id: string; name: string; note?: string }[];
}
export interface Artifact {
  id: string;
  name: string;
  path: string;
  mime: string;
  size: number;
  version: string;
  sha256: string | null;
  delivered_at: string;
  review: { by: string; name: string; at: string; note: string } | null;
}
export interface Task {
  id: string;
  scenario: string;
  scenario_name: string;
  title: string;
  status: "queued" | "running" | "waiting" | "done" | "failed" | "stopped";
  error: string | null;
  created_at: string;
  updated_at: string;
  started_at: string | null;
  ended_at: string | null;
  run_seconds: number;
  artifacts: Artifact[];
  usage: { tokens: number; cost: number; plugin_calls: Record<string, number> };
  input?: { fields: Record<string, string>; text: string; files: string[] };
  owner?: string;
  options?: TaskOptions | null;
}
export interface DataCall {
  tool_use_id: string;
  source: string;
  source_name: string;
  api: string | null;
  params: string | null;
  at: string;
  ok: boolean | null;
  preview: string | null;
  tier?: "licensed" | "disclosure" | "free_web" | "derived" | "search" | "unknown";
  warnings?: string[];
}
export interface FileMeta {
  fid: string;
  name: string;
  size: number;
  mime: string;
  classification: "public" | "internal" | "sensitive";
  sha256: string;
}
export interface ChatMeta {
  id: string;
  title: string;
  model: string;
  created_at: string;
  updated_at: string;
  messages: number;
}
