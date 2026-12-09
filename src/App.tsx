import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, bridge, setAuthLost, setBase, setToken, type Catalog, type ChatMeta, type Me, type Task } from "./api";
import { Auth } from "./pages/Auth";
import { Sidebar } from "./components/Sidebar";
import { Home } from "./pages/Home";
import { TaskView } from "./pages/TaskView";
import { ChatView } from "./pages/Chat";
import { Skills } from "./pages/Skills";
import { Plugins } from "./pages/Plugins";
import { TaskCenter } from "./pages/TaskCenter";
import { Artifacts } from "./pages/Artifacts";
import { Settings } from "./pages/Settings";
import { SearchDialog } from "./components/Search";
import { ToastHost } from "./components/ui";

export type Route =
  | { p: "home"; scenario?: string; prefill?: string; chat?: boolean }
  | { p: "task"; id: string }
  | { p: "chat"; id?: string }
  | { p: "skills" }
  | { p: "plugins"; chat?: boolean }
  | { p: "tasks"; chat?: boolean }
  | { p: "artifacts" };

interface AppCtx {
  me: Me;
  catalog: Catalog;
  tasks: Task[];
  chats: ChatMeta[];
  route: Route;
  mode: "work" | "chat";
  go: (r: Route) => void;
  setMode: (m: "work" | "chat") => void;
  refreshTasks: () => Promise<void>;
  refreshChats: () => Promise<void>;
  refreshMe: () => Promise<void>;
  setMe: (m: Me) => void;
  openSettings: (tab?: string) => void;
  openSearch: () => void;
  logout: () => Promise<void>;
  switchAccount: (aid: string) => Promise<void>;
  addAccount: () => void;
  sidebar: boolean;
  setSidebar: (v: boolean) => void;
}
const Ctx = createContext<AppCtx>(null as any);
export const useApp = () => useContext(Ctx);

export function App() {
  return (
    <ToastHost>
      <Root />
    </ToastHost>
  );
}

function Root() {
  const [boot, setBoot] = useState<"loading" | "auth" | "ready">("loading");
  const [me, setMe] = useState<Me | null>(null);
  const [adding, setAdding] = useState(false);

  const enter = useCallback(async () => {
    const cfg = await bridge.config.get();
    setBase(cfg.cloud);
    document.documentElement.dataset.theme = cfg.theme === "dark" ? "dark" : cfg.theme === "light" ? "light" : matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    const cur = await bridge.accounts.current();
    if (!cur?.token) return setBoot("auth");
    setToken(cur.token);
    try {
      const m = await api<Me>("GET", "/v1/auth/me");
      setMe(m);
      setBoot("ready");
    } catch (e: any) {
      if (e.status === 401) {
        setToken(null);
        setBoot("auth");
      } else {
        // 网络问题：留在登录页并提示
        setBoot("auth");
      }
    }
  }, []);

  useEffect(() => {
    void enter();
    setAuthLost(() => {
      setToken(null);
      setMe(null);
      setBoot("auth");
    });
  }, [enter]);

  if (boot === "loading") return <div className="center-msg" style={{ height: "100vh" }}><span className="spinner" /></div>;
  if (boot === "auth" || !me || adding)
    return (
      <Auth
        adding={adding}
        onCancel={adding ? () => setAdding(false) : undefined}
        onDone={(m) => {
          setMe(m);
          setAdding(false);
          setBoot("ready");
        }}
      />
    );
  return <Shell key={me.account.aid + me.workspace.oid} me={me} setMe={setMe} onLogout={() => { setMe(null); setBoot("auth"); }} onAdd={() => setAdding(true)} onSwitched={enter} />;
}

function Shell({ me, setMe, onLogout, onAdd, onSwitched }: { me: Me; setMe: (m: Me) => void; onLogout: () => void; onAdd: () => void; onSwitched: () => Promise<void> }) {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [chats, setChats] = useState<ChatMeta[]>([]);
  const [route, setRoute] = useState<Route>({ p: "home" });
  const [mode, setMode] = useState<"work" | "chat">("work");
  const [settings, setSettings] = useState<string | null>(null);
  const [search, setSearch] = useState(false);
  const [sidebar, setSidebar] = useState(true);

  const refreshTasks = useCallback(async () => {
    const r = await api<{ items: Task[] }>("GET", "/v1/tasks");
    setTasks(r.items);
  }, []);
  const refreshChats = useCallback(async () => {
    const r = await api<{ items: ChatMeta[] }>("GET", "/v1/chats");
    setChats(r.items);
  }, []);
  const refreshMe = useCallback(async () => {
    const m = await api<Me>("GET", "/v1/auth/me");
    setMe(m);
    void bridge.accounts.update({ aid: m.account.aid, name: m.account.name, phone: m.account.phone, workspace: m.workspace.name });
  }, [setMe]);

  useEffect(() => {
    api<Catalog>("GET", "/v1/catalog").then(setCatalog).catch(() => {});
    void refreshTasks().catch(() => {});
    void refreshChats().catch(() => {});
  }, [refreshTasks, refreshChats]);

  // 有进行中的任务时定期刷新侧栏状态
  const anyRunning = tasks.some((t) => t.status === "running" || t.status === "queued" || t.status === "waiting");
  useEffect(() => {
    if (!anyRunning) return;
    const id = setInterval(() => void refreshTasks().catch(() => {}), 5000);
    return () => clearInterval(id);
  }, [anyRunning, refreshTasks]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (mode === "chat") setRoute({ p: "chat" });
        else setRoute({ p: "home" });
      } else if (mod && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setSearch(true);
      } else if (mod && e.key === ",") {
        e.preventDefault();
        setSettings("account");
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [mode]);

  const ctx = useMemo<AppCtx | null>(
    () =>
      catalog && {
        me,
        catalog,
        tasks,
        chats,
        route,
        mode,
        go: (r) => {
          setRoute(r);
          // Chat 模式下打开的原厂入口（插件、任务中心、文档 / PPT 等办公技能）保持在 Chat 模式
          if (r.p === "chat" || ("chat" in r && r.chat)) setMode("chat");
          else setMode("work");
        },
        setMode: (m) => {
          setMode(m);
          setRoute(m === "chat" ? { p: "chat" } : { p: "home" });
        },
        refreshTasks,
        refreshChats,
        refreshMe,
        setMe,
        openSettings: (tab) => setSettings(tab ?? "account"),
        openSearch: () => setSearch(true),
        logout: async () => {
          try {
            await api("POST", "/v1/auth/logout");
          } catch {}
          await bridge.accounts.remove(me.account.aid);
          setToken(null);
          onLogout();
        },
        switchAccount: async (aid) => {
          const r = await bridge.accounts.switchTo(aid);
          if (r?.token) setToken(r.token);
          await onSwitched();
        },
        addAccount: onAdd,
        sidebar,
        setSidebar,
      },
    [catalog, me, tasks, chats, route, mode, refreshTasks, refreshChats, refreshMe, setMe, onLogout, onAdd, onSwitched, sidebar],
  );
  if (!ctx) return <div className="center-msg" style={{ height: "100vh" }}><span className="spinner" /> 正在载入…</div>;

  return (
    <Ctx.Provider value={ctx}>
      {/* 设置为整页视图（原厂：侧栏换成设置导航，左上“‹ 返回”） */}
      {settings ? (
        <Settings tab={settings} onTab={setSettings} onClose={() => setSettings(null)} />
      ) : (
        <div className={`app${sidebar ? "" : " sb-collapsed"}`}>
          {sidebar && <Sidebar />}
          <main className="main">
            {route.p === "home" && <Home key={`home-${route.scenario ?? ""}-${route.prefill ?? ""}`} scenarioId={route.scenario} prefill={route.prefill} chat={route.chat} />}
            {route.p === "task" && <TaskView key={route.id} id={route.id} />}
            {route.p === "chat" && <ChatView key={route.id ?? "new"} id={route.id} />}
            {route.p === "skills" && <Skills />}
            {route.p === "plugins" && <Plugins />}
            {route.p === "tasks" && <TaskCenter />}
            {route.p === "artifacts" && <Artifacts />}
          </main>
        </div>
      )}
      {search && <SearchDialog onClose={() => setSearch(false)} />}
    </Ctx.Provider>
  );
}

/** 主区标题栏（可拖动窗口；侧栏收起时给红绿灯留位）。 */
export function TitleBar({ children, right }: { children?: React.ReactNode; right?: React.ReactNode }) {
  const { sidebar, setSidebar } = useApp();
  return (
    <div className="titlebar">
      {!sidebar && (
        <button className="icon-btn" onClick={() => setSidebar(true)} aria-label="展开导航" title="展开导航" style={{ marginLeft: -40 }}>
          <SidebarIcon />
        </button>
      )}
      {children}
      <div className="drag-fill" />
      {right}
    </div>
  );
}
function SidebarIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="M9 4v16" />
    </svg>
  );
}
