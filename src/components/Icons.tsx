/** 线性图标（1.6 描边，24 栅格），与 Kimi 客户端的图标重量一致。 */
import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement> & { size?: number };
const S = ({ size = 18, children, ...p }: P & { children: React.ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>
    {children}
  </svg>
);

export const I = {
  image: (p: P) => <S {...p}><rect x="3.5" y="4.5" width="17" height="15" rx="2.5" /><circle cx="9" cy="10" r="1.6" /><path d="m20.5 15.5-4.5-4.5-8.5 8.5" /></S>,
  plug: (p: P) => <S {...p}><path d="M9 3v4M15 3v4M7 7h10v4a5 5 0 0 1-10 0Z" /><path d="M12 16v5" /></S>,
  skill: (p: P) => <S {...p}><path d="M5 4.5h10.5a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3Z" /><path d="M5 17a3 3 0 0 1 3-3h10.5" /><path d="M9 8.5h5" /></S>,
  compliance: (p: P) => <S {...p}><path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6Z" /><path d="M9 11.5h6M9 15h4" /></S>,
  plus: (p: P) => <S {...p}><path d="M12 5v14M5 12h14" /></S>,
  newTask: (p: P) => <S {...p}><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></S>,
  search: (p: P) => <S {...p}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></S>,
  sidebar: (p: P) => <S {...p}><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M9 4v16" /></S>,
  panelRight: (p: P) => <S {...p}><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M15 4v16" /></S>,
  agents: (p: P) => <S {...p}><rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="3" width="7" height="7" rx="2" /><rect x="3" y="14" width="7" height="7" rx="2" /><rect x="14" y="14" width="7" height="7" rx="2" /></S>,
  database: (p: P) => <S {...p}><ellipse cx="12" cy="5.5" rx="7.5" ry="2.8" /><path d="M4.5 5.5v6.5c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8V5.5" /><path d="M4.5 12v6.5c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8V12" /></S>,
  tasks: (p: P) => <S {...p}><path d="M9 6h11M9 12h11M9 18h11" /><path d="m3.5 6 1.2 1.2L7 5M3.5 12l1.2 1.2L7 11M3.5 18l1.2 1.2L7 17" /></S>,
  box: (p: P) => <S {...p}><path d="M21 8 12 3 3 8v8l9 5 9-5Z" /><path d="m3 8 9 5 9-5M12 13v8" /></S>,
  chat: (p: P) => <S {...p}><path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.1A8 8 0 1 1 20 12Z" /></S>,
  chevronDown: (p: P) => <S {...p}><path d="m6 9 6 6 6-6" /></S>,
  chevronRight: (p: P) => <S {...p}><path d="m9 6 6 6-6 6" /></S>,
  chevronLeft: (p: P) => <S {...p}><path d="m15 6-6 6 6 6" /></S>,
  arrowUp: (p: P) => <S {...p} strokeWidth={2}><path d="M12 19V5M6 11l6-6 6 6" /></S>,
  stop: (p: P) => <S {...p}><rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" stroke="none" /></S>,
  close: (p: P) => <S {...p}><path d="M6 6l12 12M18 6 6 18" /></S>,
  check: (p: P) => <S {...p} strokeWidth={2}><path d="m5 12.5 4.5 4.5L19 7.5" /></S>,
  x: (p: P) => <S {...p}><path d="M7 7l10 10M17 7 7 17" /></S>,
  copy: (p: P) => <S {...p}><rect x="8" y="8" width="12" height="12" rx="2.5" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></S>,
  download: (p: P) => <S {...p}><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></S>,
  external: (p: P) => <S {...p}><path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" /></S>,
  paperclip: (p: P) => <S {...p}><path d="m20 11.5-7.8 7.8a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4L15 6.8" /></S>,
  file: (p: P) => <S {...p}><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" /><path d="M14 3v5h5" /></S>,
  settings: (p: P) => <S {...p}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></S>,
  logout: (p: P) => <S {...p}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></S>,
  user: (p: P) => <S {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></S>,
  users: (p: P) => <S {...p}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 7.4M21.5 20a6.5 6.5 0 0 0-4-6" /></S>,
  swap: (p: P) => <S {...p}><path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" /></S>,
  shield: (p: P) => <S {...p}><path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6Z" /><path d="m9 12 2 2 4-4" /></S>,
  lock: (p: P) => <S {...p}><rect x="4.5" y="10.5" width="15" height="10" rx="2.5" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /></S>,
  chart: (p: P) => <S {...p}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></S>,
  clock: (p: P) => <S {...p}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></S>,
  sparkle: (p: P) => <S {...p}><path d="M12 3.5 13.8 9a2 2 0 0 0 1.3 1.3l5.4 1.7-5.4 1.7a2 2 0 0 0-1.3 1.3L12 20.5 10.2 15a2 2 0 0 0-1.3-1.3L3.5 12l5.4-1.7A2 2 0 0 0 10.2 9Z" /></S>,
  terminal: (p: P) => <S {...p}><path d="m5 8 4 4-4 4M12 16h7" /></S>,
  globe: (p: P) => <S {...p}><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.3 2.4 3.5 5.3 3.5 8.5s-1.2 6.1-3.5 8.5c-2.3-2.4-3.5-5.3-3.5-8.5S9.7 5.9 12 3.5Z" /></S>,
  edit: (p: P) => <S {...p}><path d="M4 20h4L19 9l-4-4L4 16Z" /><path d="m13.5 6.5 4 4" /></S>,
  eye: (p: P) => <S {...p}><path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z" /><circle cx="12" cy="12" r="3" /></S>,
  info: (p: P) => <S {...p}><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5M12 8h.01" /></S>,
  warn: (p: P) => <S {...p}><path d="M10.3 4 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 4a2 2 0 0 0-3.4 0Z" /><path d="M12 9.5v4M12 17h.01" /></S>,
  trash: (p: P) => <S {...p}><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13" /></S>,
  more: (p: P) => <S {...p}><circle cx="5" cy="12" r="1.2" fill="currentColor" /><circle cx="12" cy="12" r="1.2" fill="currentColor" /><circle cx="19" cy="12" r="1.2" fill="currentColor" /></S>,
  brain: (p: P) => <S {...p}><path d="M9 4.5a3 3 0 0 0-3 3 3 3 0 0 0-2 5.2A3 3 0 0 0 6 17.5a3 3 0 0 0 6 .5V6a1.5 1.5 0 0 0-3-1.5ZM15 4.5a3 3 0 0 1 3 3 3 3 0 0 1 2 5.2 3 3 0 0 1-2 4.8 3 3 0 0 1-6 .5" /></S>,
  refresh: (p: P) => <S {...p}><path d="M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4" /></S>,
  // 场景图标
  doc: (p: P) => <S {...p}><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></S>,
  ppt: (p: P) => <S {...p}><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M12 16v4M8 20h8M8 12V9M12 12V7M16 12v-2" /></S>,
  sheet: (p: P) => <S {...p}><rect x="3.5" y="4" width="17" height="16" rx="2" /><path d="M3.5 9.5h17M3.5 15h17M9.5 4v16" /></S>,
  research: (p: P) => <S {...p}><circle cx="10.5" cy="10.5" r="6" /><path d="m20 20-5-5M8 10.5h5M10.5 8v5" /></S>,
  design: (p: P) => <S {...p}><path d="M12 21a9 9 0 1 1 9-9c0 2-1.5 3-3 3h-2a2 2 0 0 0-1.5 3.3A1.6 1.6 0 0 1 12 21Z" /><circle cx="7.5" cy="11" r="1" fill="currentColor" /><circle cx="10.5" cy="7" r="1" fill="currentColor" /><circle cx="15" cy="7.5" r="1" fill="currentColor" /></S>,
  earnings: (p: P) => <S {...p}><path d="M3 20h18M6 16V11M10 16V8M14 16v-5M18 16V5" /></S>,
  company: (p: P) => <S {...p}><path d="M4 21V6l8-3 8 3v15M9 21v-4h6v4M8 9h.01M12 9h.01M16 9h.01M8 13h.01M12 13h.01M16 13h.01" /></S>,
  model: (p: P) => <S {...p}><rect x="3" y="3.5" width="18" height="17" rx="2" /><path d="M7 8h4M7 12h10M7 16h6M15 8h2" /></S>,
  multi: (p: P) => <S {...p}><circle cx="12" cy="6" r="2.5" /><circle cx="5.5" cy="17" r="2.5" /><circle cx="18.5" cy="17" r="2.5" /><path d="M10.6 8.2 7 14.8M13.4 8.2l3.6 6.6M8 17h8" /></S>,
  industry: (p: P) => <S {...p}><path d="M3 21V11l5 3V11l5 3V8l8-4v17Z" /></S>,
  chain: (p: P) => <S {...p}><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></S>,
  qa: (p: P) => <S {...p}><circle cx="12" cy="12" r="8.5" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14M12 17h.01" /></S>,
  morning: (p: P) => <S {...p}><path d="M4 18h16M6.3 13.5a6 6 0 0 1 11.4 0M12 4v2M4.9 7.4l1.4 1.4M19.1 7.4l-1.4 1.4M3 21h18" /></S>,
  macro: (p: P) => <S {...p}><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5v17" /></S>,
  dd: (p: P) => <S {...p}><path d="M9 4H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3" /><rect x="9" y="2.5" width="6" height="3.5" rx="1" /><path d="m8.5 13 2.5 2.5L16 10" /></S>,
  ipo: (p: P) => <S {...p}><path d="M4 20 10 13l4 3 6-8" /><path d="M15 8h5v5" /></S>,
  law: (p: P) => <S {...p}><path d="M12 3v18M5 7h14M8 21h8M5 7l-3 7a3.5 3.5 0 0 0 6 0ZM19 7l-3 7a3.5 3.5 0 0 0 6 0Z" /></S>,
  portfolio: (p: P) => <S {...p}><path d="M12 3a9 9 0 1 0 9 9h-9Z" /><path d="M14.5 3.3A9 9 0 0 1 20.7 9.5H14.5Z" /></S>,
};

const ALIAS: Record<string, string> = { deep: "company", graph: "chain", news: "morning", report: "earnings" };

export function ScenarioIcon({ name, size = 18 }: { name: string; size?: number }) {
  const C = (I as any)[ALIAS[name] ?? name] ?? I.sparkle;
  return <C size={size} />;
}

export function FileIcon({ name, size = 32 }: { name: string; size?: number }) {
  const ext = (name.split(".").pop() ?? "").toLowerCase();
  const map: Record<string, [string, string]> = {
    docx: ["W", "var(--file-word)"],
    doc: ["W", "var(--file-word)"],
    xlsx: ["X", "var(--file-excel)"],
    xls: ["X", "var(--file-excel)"],
    csv: ["X", "var(--file-excel)"],
    pptx: ["P", "var(--file-ppt)"],
    ppt: ["P", "var(--file-ppt)"],
    pdf: ["PDF", "var(--file-pdf)"],
    html: ["</>", "var(--file-code)"],
    md: ["MD", "var(--file-code)"],
    png: ["IMG", "var(--file-img)"],
    jpg: ["IMG", "var(--file-img)"],
    jpeg: ["IMG", "var(--file-img)"],
    svg: ["SVG", "var(--file-img)"],
  };
  const [label, color] = map[ext] ?? [ext.slice(0, 3).toUpperCase() || "FILE", "var(--file-other)"];
  // 文档轮廓 + 折角（与插件目录里 Word / Excel / PDF 官方图标同一造型语言），类型色填充、白字标签。
  const fs = label.length > 2 ? 10.5 : label.length > 1 ? 13 : 17;
  return (
    <svg className="file-icon" width={size} height={size * 1.2} viewBox="0 0 40 48" aria-hidden="true">
      <path d="M5 0h21l14 14v29a5 5 0 0 1-5 5H5a5 5 0 0 1-5-5V5a5 5 0 0 1 5-5Z" fill={color} />
      <path d="M26 0l14 14h-9a5 5 0 0 1-5-5Z" fill="#fff" fillOpacity={0.38} />
      <text x="20" y={label.length > 2 ? 36 : 37} textAnchor="middle" fontSize={fs} fontWeight={700} fill="#fff" letterSpacing={-0.3} fontFamily="var(--font-sans)">
        {label}
      </text>
    </svg>
  );
}
