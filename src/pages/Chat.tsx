/** Chat 模式：直接与 Kimi 模型对话（流式、思考过程、模型切换、附件抽取、复制、停止）。 */
import { useEffect, useRef, useState } from "react";
import { TitleBar, useApp } from "../App";
import { api, ApiError, sse, type ChatMeta, type FileMeta } from "../api";
import { Composer, OutboundConfirm } from "../components/Composer";
import { FileIcon, I, ScenarioIcon } from "../components/Icons";
import { OFFICE_ENTRIES } from "../components/Sidebar";
import { ErrorText, Markdown, Popover, useToast } from "../components/ui";
import logotype from "../brand/Logotype_Light.svg";
import logotypeDark from "../brand/Logotype_Dark.svg";

type Msg = { role: "user" | "assistant"; content: string; at?: string; model?: string; files?: { fid: string; name: string }[]; thinking?: string; stopped?: boolean; error?: string };

export function ChatView({ id }: { id?: string }) {
  const app = useApp();
  const toast = useToast();
  const [chat, setChat] = useState<ChatMeta | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [files, setFiles] = useState<FileMeta[]>([]);
  const [model, setModel] = useState(app.catalog.models[0]?.id ?? "kimi-k3.1-pro");
  const [modelMenu, setModelMenu] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const ctl = useRef<AbortController | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const dark = document.documentElement.dataset.theme === "dark";

  useEffect(() => {
    if (!id) return;
    api<ChatMeta & { messages: Msg[] }>("GET", `/v1/chats/${id}`)
      .then((c) => {
        setChat(c);
        setMsgs(c.messages);
        setModel(c.model);
      })
      .catch(setErr);
    return () => ctl.current?.abort();
  }, [id]);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs]);

  const send = async (confirmOutbound = false, retry?: { text: string; files: FileMeta[] }) => {
    const t = retry?.text ?? text.trim();
    const fs = retry?.files ?? files;
    if (!t) return;
    setErr(null);
    let c = chat;
    try {
      if (!c) {
        c = await api<ChatMeta>("POST", "/v1/chats", { model });
        setChat(c);
      }
    } catch (e) {
      setErr(e);
      return;
    }
    if (!retry) {
      setText("");
      setFiles([]);
    }
    setMsgs((m) => [...m, { role: "user", content: t, files: fs.map((f) => ({ fid: f.fid, name: f.name })) }, { role: "assistant", content: "", model, thinking: "" }]);
    setStreaming(true);
    const ac = new AbortController();
    ctl.current = ac;
    const patch = (f: (m: Msg) => Msg) => setMsgs((list) => [...list.slice(0, -1), f(list[list.length - 1]!)]);
    try {
      await sse(
        "POST",
        `/v1/chats/${c.id}/messages`,
        { text: t, model, files: fs.map((f) => f.fid), confirm_outbound: confirmOutbound },
        (ev, d) => {
          if (ev === "delta") patch((m) => ({ ...m, content: m.content + (d.text ?? "") }));
          else if (ev === "thinking") patch((m) => ({ ...m, thinking: (m.thinking ?? "") + (d.text ?? "") }));
          else if (ev === "error") patch((m) => ({ ...m, error: d.message }));
          else if (ev === "done") {
            patch((m) => ({ ...m, stopped: d.stopped }));
            if (d.title) setChat((x) => (x ? { ...x, title: d.title } : x));
          }
        },
        ac.signal,
      );
      if (!id) app.go({ p: "chat", id: c.id });
    } catch (e) {
      setMsgs((list) => list.slice(0, -2));
      if (e instanceof ApiError && e.code === "outbound_confirm") {
        setConfirm(e.message);
        setText(t);
        setFiles(fs);
      } else if ((e as any)?.name === "AbortError") {
        // 用户停止
      } else {
        setErr(e);
        setText(t);
        setFiles(fs);
      }
    } finally {
      setStreaming(false);
      void app.refreshChats();
      void app.refreshMe();
    }
  };

  const cur = app.catalog.models.find((m) => m.id === model);
  const empty = msgs.length === 0;

  const composer = (
    <Composer
      value={text}
      onChange={setText}
      onSubmit={() => void send(false)}
      running={streaming}
      onStop={() => ctl.current?.abort()}
      files={files}
      onFiles={setFiles}
      outboundPolicy={app.me.workspace.policy.outbound}
      autoFocus
      compact={!empty}
      placeholder="尽管问，或做个 Agent 任务..."
      right={
        <div className="chat-model">
          <button className="chip" onClick={() => setModelMenu(true)} aria-haspopup="menu" aria-label="选择模型">
            {cur?.name ?? model} <I.chevronDown size={14} />
          </button>
          <Popover open={modelMenu} onClose={() => setModelMenu(false)} className="model-menu" style={{ width: 260 }}>
            {app.catalog.models.map((m) => (
              <button
                key={m.id}
                className="menu-item"
                onClick={() => {
                  setModel(m.id);
                  setModelMenu(false);
                }}
              >
                <span style={{ flex: 1 }}>
                  {m.name}
                  <small>{m.note}</small>
                </span>
                {m.id === model && <I.check size={15} />}
              </button>
            ))}
          </Popover>
        </div>
      }
    />
  );

  return (
    <>
      <TitleBar>{chat && !empty && <span className="title">{chat.title}</span>}</TitleBar>
      {empty ? (
        <div className="page" style={{ display: "flex", flexDirection: "column" }}>
          <div className="home">
            <div className="home-center">
              <div className="wordmark">
                <img src={dark ? logotypeDark : logotype} alt="Kimi" />
              </div>
              {composer}
              <ErrorText error={err} />
              {/* 原厂 Chat 首页的能力胶囊：进入对应的办公技能（云端智能体真实执行并交付文件） */}
              <div className="pills" role="toolbar" aria-label="办公能力">
                {OFFICE_ENTRIES.filter(([sid]) => app.catalog.scenarios.some((x) => x.id === sid)).map(([sid, name]) => {
                  const sc = app.catalog.scenarios.find((x) => x.id === sid)!;
                  return (
                    <button key={sid} className="pill" onClick={() => app.go({ p: "home", scenario: sid, chat: true })}>
                      <ScenarioIcon name={sc.icon} size={15} /> {name}
                    </button>
                  );
                })}
              </div>
              <div className="ex-row">
                <span className="muted small">试试：</span>
                {["解释可转债的转股溢价率和纯债溢价率", "港股 18C 章特专科技公司上市有哪些硬性条件？", "比较 PE、PB、EV/EBITDA 分别适合什么行业"].map((e) => (
                  <button key={e} className="ex-chip" onClick={() => setText(e)}>
                    {e}
                  </button>
                ))}
              </div>
            </div>
            <div className="home-foot">内容由 AI 生成，仅供参考，不构成投资建议</div>
          </div>
        </div>
      ) : (
        <div className="task-main" style={{ flex: 1, minHeight: 0 }}>
          <div className="thread" ref={ref}>
            <div className="thread-inner">
              {msgs.map((m, i) =>
                m.role === "user" ? (
                  <div className="msg-user" key={i}>
                    <div className="bubble">
                      {m.content}
                      {m.files && m.files.length > 0 && (
                        <div className="attach-list" style={{ margin: "8px 0 0" }}>
                          {m.files.map((f) => (
                            <span key={f.fid} className="attach">
                              <FileIcon name={f.name} size={18} />
                              <span className="nm">
                                <b>{f.name}</b>
                              </span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="msg-ai" key={i}>
                    {m.thinking && (
                      <details className="thinking" open={streaming && i === msgs.length - 1 && !m.content}>
                        <summary>
                          <I.brain size={13} /> 思考过程 <I.chevronDown size={12} />
                        </summary>
                        <div className="tb">{m.thinking}</div>
                      </details>
                    )}
                    {m.content ? <Markdown text={m.content} streaming={streaming && i === msgs.length - 1} /> : streaming && i === msgs.length - 1 ? <div className="status-line"><span className="spinner" /> {m.thinking ? "思考中…" : "正在连接模型…"}</div> : null}
                    {m.error && <div className="error-box">{m.error}</div>}
                    {m.stopped && <div className="muted xs">已停止生成</div>}
                    {!(streaming && i === msgs.length - 1) && m.content && (
                      <div className="msg-actions">
                        <button
                          className="icon-btn"
                          aria-label="复制"
                          title="复制"
                          onClick={() => {
                            void navigator.clipboard.writeText(m.content);
                            toast("已复制");
                          }}
                        >
                          <I.copy size={14} />
                        </button>
                        <span className="muted xs" style={{ alignSelf: "center", marginLeft: 6 }}>
                          {app.catalog.models.find((x) => x.id === m.model)?.name ?? m.model}
                        </span>
                      </div>
                    )}
                  </div>
                ),
              )}
              <ErrorText error={err} />
            </div>
          </div>
          <div className="task-foot">{composer}</div>
        </div>
      )}
      {confirm && (
        <OutboundConfirm
          message={confirm}
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            setConfirm(null);
            const t = text.trim();
            const fs = files;
            setText("");
            setFiles([]);
            void send(true, { text: t, files: fs });
          }}
        />
      )}
    </>
  );
}
