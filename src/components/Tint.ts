/**
 * 业务分组的强调色（只用于图标底座与细节点缀，低饱和、与中性主色调共存）。
 * 色相取值在浅色 / 深色两套主题下都经过对比度检查：底座为强调色 10–14% 混入背景色。
 */
import type { CSSProperties } from "react";

const HUE: Record<string, number> = {
  company: 217, // 公司研究：蓝
  industry: 174, // 行业研究：青绿
  macro: 245, // 宏观策略：靛
  invest: 268, // 投资研究：紫
  ib: 32, // 投资银行：琥珀
  market: 196, // 市场跟踪：天蓝
  compliance: 152, // 合规风控：绿
  office: 220, // 通用办公：灰蓝（低饱和）
};

export function tint(group: string | undefined): CSSProperties {
  const h = HUE[group ?? ""] ?? 220;
  const s = group === "office" || !group ? 18 : 62;
  return { ["--tint" as string]: `hsl(${h} ${s}% 48%)` } as CSSProperties;
}
