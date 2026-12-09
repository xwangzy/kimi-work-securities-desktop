/** 侧栏（对齐 Kimi Work：搜索 / 收起、品牌标识、Work·Chat 分段、新建任务 ⌘K、功能入口、任务分组、用户卡与菜单）。
 * Work：技能（证券专业工作流）/ 插件（授权与可调用状态）/ 任务中心 / 成果库；Chat：插件 / 任务中心 / 深度研究 / 文档 / PPT / 表格 / 设计（原厂 Chat 入口）。 */
import { useEffect, useState } from "react";
import { useApp } from "../App";
import { api, bridge, type Me, type SavedAccount } from "../api";
import { BrandLockup } from "./Brand";
import { I, ScenarioIcon } from "./Icons";
import { fmtMoney, initials, Popover, STATUS_TEXT } from "./ui";

/** Chat 模式下的通用办公入口（对应原厂 Chat 侧栏的 深度研究 / 文档 / PPT / 表格 / 设计）。 */
export const OFFICE_ENTRIES: [string, string][] = [
  ["research", "深度研究"],
  ["doc", "文档"],
  ["ppt", "PPT"],
  ["sheet", "表格"],
  ["design", "设计"],
];

export function Sidebar() {
  const app = useApp();
  const { route, mode, tasks, chats, me, catalog } = app;
  const [tasksOpen, setTasksOpen] = useState(true);
  const [menu, setMenu] = useState(false);
  const isMac = navigator.platform.toLowerCase().includes("mac");
  const mod = isMac ? "⌘" : "Ctrl";
  const waiting = tasks.filter((t) => t.status === "waiting").length;
  const running = tasks.filter((t) => t.status === "running" || t.status === "queued").length;
  const unreviewed = tasks.reduce((n, t) => n + t.artifacts.filter((a) => !a.review).length, 0);
  const office = OFFICE_ENTRIES.filter(([id]) => catalog.scenarios.some((s) => s.id === id));

  return (
    <aside className="sidebar" aria-label="导航">
      <div className="sb-top">
        <button className="icon-btn" onClick={app.openSearch} aria-label="全局搜索" title={`全局搜索（${mod}F）`}>
          <I.search size={16} />
        </button>
        <button className="icon-btn" onClick={() => app.setSidebar(false)} aria-label="收起导航" title="收起导航">
          <I.sidebar size={16} />
        </button>
      </div>
      <div className="sb-brand">
        <BrandLockup />
      </div>
      <div className="sb-seg" role="tablist" aria-label="模式">
        <button role="tab" aria-selected={mode === "work"} className={mode === "work" ? "on" : ""} onClick={() => app.setMode("work")}>
          <I.box size={15} /> Work
        </button>
        <button role="tab" aria-selected={mode === "chat"} className={mode === "chat" ? "on" : ""} onClick={() => app.setMode("chat")}>
          <I.chat size={15} /> Chat
        </button>
      </div>

      {mode === "work" ? (
        <>
          <button className={`nav nav-new${route.p === "home" && !route.scenario ? " active" : ""}`} onClick={() => app.go({ p: "home" })}>
            <I.newTask size={17} />
            <span className="nav-label">新建任务</span>
            <span className="kbd">
              <kbd>{mod}</kbd>
              <kbd>K</kbd>
            </span>
          </button>
          <button className={`nav${route.p === "skills" || (route.p === "home" && route.scenario) ? " active" : ""}`} onClick={() => app.go({ p: "skills" })}>
            <I.skill size={17} />
            <span className="nav-label">技能</span>
          </button>
          <button className={`nav${route.p === "plugins" ? " active" : ""}`} onClick={() => app.go({ p: "plugins" })}>
            <I.plug size={17} />
            <span className="nav-label">插件</span>
          </button>
          <button className={`nav${route.p === "tasks" ? " active" : ""}`} onClick={() => app.go({ p: "tasks" })}>
            <I.tasks size={17} />
            <span className="nav-label">任务中心</span>
            {(running > 0 || waiting > 0) && <span className="count">{waiting > 0 ? `${waiting} 待确认` : `${running} 进行中`}</span>}
          </button>
          <button className={`nav${route.p === "artifacts" ? " active" : ""}`} onClick={() => app.go({ p: "artifacts" })}>
            <I.file size={17} />
            <span className="nav-label">成果库</span>
            {unreviewed > 0 && <span className="count">{unreviewed} 待复核</span>}
          </button>

          <div className="sb-group">
            <button className="gtitle" onClick={() => setTasksOpen(!tasksOpen)} aria-expanded={tasksOpen}>
              任务 {tasksOpen ? <I.chevronDown size={14} /> : <I.chevronRight size={14} />}
            </button>
            <button className="icon-btn" onClick={() => app.go({ p: "home" })} aria-label="新建任务" title="新建任务">
              <I.plus size={15} />
            </button>
          </div>
          <div className="sb-list">
            {tasksOpen &&
              (tasks.length ? (
                tasks.slice(0, 30).map((t) => (
                  <button key={t.id} className={`sb-item${route.p === "task" && route.id === t.id ? " active" : ""}`} onClick={() => app.go({ p: "task", id: t.id })} title={`${t.title} · ${STATUS_TEXT[t.status]}`}>
                    {t.status !== "done" && <span className={`dot dot-${t.status === "queued" ? "running" : t.status}`} aria-label={STATUS_TEXT[t.status]} />}
                    <span className="t">{t.title}</span>
                  </button>
                ))
              ) : (
                <div className="sb-empty">还没有任务</div>
              ))}
          </div>
        </>
      ) : (
        <>
          <button className={`nav nav-new${route.p === "chat" && !route.id ? " active" : ""}`} onClick={() => app.go({ p: "chat" })}>
            <I.newTask size={17} />
            <span className="nav-label">新建会话</span>
            <span className="kbd">
              <kbd>{mod}</kbd>
              <kbd>K</kbd>
            </span>
          </button>
          <button className={`nav${route.p === "plugins" ? " active" : ""}`} onClick={() => app.go({ p: "plugins", chat: true })}>
            <I.plug size={17} />
            <span className="nav-label">插件</span>
          </button>
          <button className={`nav${route.p === "tasks" ? " active" : ""}`} onClick={() => app.go({ p: "tasks", chat: true })}>
            <I.tasks size={17} />
            <span className="nav-label">任务中心</span>
            {(running > 0 || waiting > 0) && <span className="count">{waiting > 0 ? `${waiting} 待确认` : `${running} 进行中`}</span>}
          </button>
          {office.map(([id, name]) => {
            const s = catalog.scenarios.find((x) => x.id === id)!;
            return (
              <button key={id} className={`nav${route.p === "home" && route.scenario === id ? " active" : ""}`} onClick={() => app.go({ p: "home", scenario: id, chat: true })}>
                <ScenarioIcon name={s.icon} size={17} />
                <span className="nav-label">{name}</span>
              </button>
            );
          })}
          <div className="sb-group">
            <span>历史会话</span>
          </div>
          <div className="sb-list">
            {chats.length ? (
              chats.map((c) => (
                <button key={c.id} className={`sb-item${route.p === "chat" && route.id === c.id ? " active" : ""}`} onClick={() => app.go({ p: "chat", id: c.id })} title={c.title}>
                  <span className="t">{c.title}</span>
                </button>
              ))
            ) : (
              <div className="sb-empty">还没有会话</div>
            )}
          </div>
        </>
      )}

      <div style={{ position: "relative" }}>
        <button className={`user-card${menu ? " open" : ""}`} onClick={() => setMenu(true)} aria-haspopup="menu" aria-expanded={menu}>
          <span className="avatar">{initials(me.account.name)}</span>
          <span className="who">
            <b>{me.account.name}</b>
            <small>{me.workspace.name}</small>
          </span>
          {me.workspace.plan && <span className="plan-badge">{me.workspace.plan.name}</span>}
        </button>
        <UserMenu open={menu} onClose={() => setMenu(false)} />
      </div>
    </aside>
  );
}

function UserMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const app = useApp();
  const { me } = app;
  const [accounts, setAccounts] = useState<SavedAccount[]>([]);
  useEffect(() => {
    if (open) bridge.accounts.list().then((r) => setAccounts(r.items.filter((x) => x.aid !== me.account.aid)));
  }, [open, me.account.aid]);
  const q = me.quota;
  const pct = Math.round(Math.min(1, q.used_ratio) * 100);
  const act = (f: () => void) => () => {
    onClose();
    f();
  };
  return (
    <Popover open={open} onClose={onClose} style={{ left: 0, bottom: "calc(100% + 6px)", width: 280 }}>
      <div className="menu-head row">
        <span className="avatar">{initials(me.account.name)}</span>
        <span style={{ minWidth: 0 }}>
          <b style={{ display: "block" }}>{me.account.name}</b>
          <small className="muted">{me.account.phone ?? me.account.email}</small>
        </span>
      </div>
      <button className="menu-item" onClick={act(() => app.openSettings("usage"))}>
        <I.chart size={16} />
        <span style={{ flex: 1 }}>
          本月额度已用 {pct}%
          <div className={`bar${pct >= 90 ? " danger" : pct >= 70 ? " warn" : ""}`} style={{ marginTop: 6 }}>
            <i style={{ width: `${pct}%` }} />
          </div>
        </span>
        <span className="sub">{fmtMoney(q.remaining)}</span>
      </button>
      <div className="menu-sep" />
      {me.workspaces.length > 1 && (
        <>
          <div className="menu-label">工作空间</div>
          {me.workspaces.map((w) => (
            <button
              key={w.oid}
              className="menu-item"
              onClick={act(async () => {
                const m = await api<Me>("POST", "/v1/auth/switch", { oid: w.oid });
                app.setMe(m);
              })}
            >
              <I.users size={16} />
              <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{w.name}</span>
              {w.oid === me.workspace.oid ? <I.check size={15} /> : <span className="sub">{w.role_name}</span>}
            </button>
          ))}
          <div className="menu-sep" />
        </>
      )}
      <button className="menu-item" onClick={act(() => app.openSettings("help"))}>
        <I.qa size={16} /> 帮助与反馈
      </button>
      <button className="menu-item" onClick={act(() => app.openSettings("about"))}>
        <I.info size={16} /> 关于
      </button>
      <button className="menu-item" onClick={act(() => app.openSettings("account"))}>
        <I.settings size={16} /> 设置 <span className="sub">{navigator.platform.toLowerCase().includes("mac") ? "⌘," : "Ctrl+,"}</span>
      </button>
      <div className="menu-label">切换账号</div>
      {accounts.map((a) => (
        <button key={a.aid} className="menu-item" onClick={act(() => void app.switchAccount(a.aid))}>
          <span className="avatar" style={{ width: 22, height: 22, fontSize: 10 }}>{initials(a.name)}</span>
          <span style={{ flex: 1, minWidth: 0 }}>
            {a.name} <small className="muted">{a.phone}</small>
          </span>
          <I.swap size={14} />
        </button>
      ))}
      <button className="menu-item" onClick={act(app.addAccount)}>
        <I.plus size={16} /> 添加账号
      </button>
      <div className="menu-sep" />
      <button className="menu-item" onClick={act(() => void app.logout())}>
        <I.logout size={16} /> 退出登录
      </button>
    </Popover>
  );
}
