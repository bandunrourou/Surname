// 幕次口径：幕数一律由档案 acts 长度推得，不再在文案里写死「五幕」
// 中文数字覆盖 0—99，供「十九幕」「幕十九」等文案统一写法
const DIGITS = ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九"];

/** 阿拉伯数字转中文（0—99）；超范围回退阿拉伯数字，绝不臆造 */
export function cnNum(value) {
  const n = Math.trunc(Number(value));
  if (!Number.isFinite(n) || n < 0) return DIGITS[0];
  if (n < 10) return DIGITS[n];
  if (n === 10) return "十";
  if (n < 20) return `十${DIGITS[n - 10]}`;
  if (n < 100) {
    const tens = Math.floor(n / 10);
    const ones = n % 10;
    return `${DIGITS[tens]}十${ones ? DIGITS[ones] : ""}`;
  }
  return String(n);
}

/** 「十九幕」式幕数标签；幕数未知时给空串，调用方据此省略 */
export function actCountLabel(count) {
  const n = Math.trunc(Number(count));
  if (!Number.isFinite(n) || n <= 0) return "";
  return `${cnNum(n)}幕`;
}
