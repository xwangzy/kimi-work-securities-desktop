import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { marked } from "marked";
import DOMPurify from "dompurify";
import { I } from "./Icons";

marked.setOptions({ gfm: true, breaks: false });

/** CommonMark 规则下「**数据核查：**14」这类紧贴全角标点的粗体不生效，预先转成 <strong>（跳过代码块与行内代码）。 */
const FW = /[\u3000-\u303F\uFF00-\uFFEF]/;
export function cjkStrong(src: string): string {
  return src
    .split(/(```[\s\S]*?```|`[^`\n]*`)/)
    .map((part, i) =>
      i % 2
        ? part
        : part.replace(/\*\*([^*\n]+?)\*\*/g, (m, inner: string) => (FW.test(inner.at(-1) ?? "") || FW.test(inner[0] ?? "") ? `<strong>${inner}</strong>` : m)),
    )
    .join("");
}

export function Markdown({ text, streaming = false }: { text: string; streaming?: boolean }) {
  const html = useMemo(() => DOMPurify.sanitize(marked.parse(cjkStrong(text ?? ""), { async: false }) as string, { ADD_ATTR: ["target"] }), [text]);
  return <div className={`md${streaming ? " cursor" : ""}`} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function Modal({ children, onClose, wide }: { children: ReactNode; onClose?: () => void; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="modal-layer" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="modal" style={wide ? { width: 640 } : undefined} role="dialog" aria-modal="true">
        {children}
      </div>
    </div>
  );
}

// ─── toast ───
type Toast = { id: number; text: string; err?: boolean };
const ToastCtx = createContext<(text: string, err?: boolean) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastHost({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const seq = useRef(0);
  const push = useCallback((text: string, err?: boolean) => {
    const id = ++seq.current;
    setList((l) => [...l, { id, text, err }]);
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), err ? 5000 : 2600);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {list.map((t) => (
          <div key={t.id} className={`toast${t.err ? " err" : ""}`}>
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function Popover({ open, onClose, children, style, className = "" }: { open: boolean; onClose: () => void; children: ReactNode; style?: React.CSSProperties; className?: string }) {
  if (!open) return null;
  return (
    <>
      <div className="backdrop" onMouseDown={onClose} />
      <div className={`menu ${className}`} style={style} role="menu">
        {children}
      </div>
    </>
  );
}

export function ErrorText({ error }: { error: unknown }) {
  if (!error) return null;
  const msg = error instanceof Error ? error.message : String(error);
  return (
    <div className="err" role="alert">
      <I.warn size={14} style={{ flex: "none", marginTop: 2 }} />
      <span>{msg}</span>
    </div>
  );
}

// ─── 格式化 ───
export const fmtSize = (n: number) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
export const fmtMoney = (n: number) => `¥${(Math.round(n * 100) / 100).toFixed(2)}`;
export const fmtTokens = (n: number) => (n >= 10000 ? `${(n / 10000).toFixed(1)} 万` : String(n));
export function fmtTime(iso: string | null | undefined, withDate = true) {
  if (!iso) return "";
  const d = new Date(iso);
  const now = new Date();
  const hm = d.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false });
  if (!withDate) return hm;
  if (d.toDateString() === now.toDateString()) return `今天 ${hm}`;
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return `昨天 ${hm}`;
  return `${d.getMonth() + 1}月${d.getDate()}日 ${hm}`;
}
/** 列表按日期分组的标题：今天 / 昨天 / 近 7 天 / 更早。 */
export function dayGroup(iso: string) {
  const d = new Date(iso);
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const diff = (start.getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86400000;
  return diff <= 0 ? "今天" : diff === 1 ? "昨天" : diff < 7 ? "近 7 天" : "更早";
}
export const fmtDuration = (s: number) => (s < 60 ? `${Math.max(0, Math.round(s))} 秒` : s < 3600 ? `${Math.floor(s / 60)} 分 ${Math.round(s % 60)} 秒` : `${Math.floor(s / 3600)} 小时 ${Math.round((s % 3600) / 60)} 分`);
export const STATUS_TEXT: Record<string, string> = { queued: "准备中", running: "进行中", waiting: "等你确认", done: "已完成", failed: "失败", stopped: "已停止" };
export const CLASS_TEXT: Record<string, string> = { public: "公开", internal: "内部", sensitive: "敏感" };

export function useNow(active: boolean, ms = 1000) {
  const [t, setT] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setT(Date.now()), ms);
    return () => clearInterval(id);
  }, [active, ms]);
  return t;
}

export function initials(name: string) {
  const s = (name || "?").trim();
  return /^[一-龥]/.test(s) ? s.slice(-2) : s.slice(0, 2).toUpperCase();
}
