// 统一错误码与错误构造（对应 docs/SDD.md §5.2）
export const ERROR_TEXT = {
  "E-001": "参数包加载失败",
  "E-002": "参数包 schema 或出处分级非法",
  "E-003": "非法路线或未达标路线被选择",
  "E-004": "存档版本不兼容",
  "E-005": "族力分配或当前阶段不允许该操作",
  "E-006": "本地存储不可用，已降级为内存态",
};

export class GameError extends Error {
  constructor(code, detail = "") {
    const base = ERROR_TEXT[code] || "未知错误";
    super(detail ? `[${code}] ${base}：${detail}` : `[${code}] ${base}`);
    this.name = "GameError";
    this.code = code;
    this.detail = detail;
  }
}
