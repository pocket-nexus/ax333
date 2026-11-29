import { KB_H, SCREEN_H, SCREEN_W } from "./metrics-ref.ts";

export interface KeySpec {
  readonly label: string;
  readonly ch?: string;
  readonly action?: "backspace" | "return";
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

const PAD = 4;
const GAP = 4;
const ROW_H = 34;

function buildRow(
  rowIndex: number,
  defs: ReadonlyArray<{ label: string; ch?: string; action?: "backspace" | "return"; flex?: number }>,
): KeySpec[] {
  const totalFlex = defs.reduce((acc, d) => acc + (d.flex ?? 1), 0);
  const availW = SCREEN_W - PAD * 2 - GAP * (defs.length - 1);
  const y = PAD + rowIndex * (ROW_H + GAP);
  let cursor = PAD;
  return defs.map((d) => {
    const w = Math.round((availW * (d.flex ?? 1)) / totalFlex);
    const spec: KeySpec = {
      label: d.label,
      ...(d.ch !== undefined ? { ch: d.ch } : {}),
      ...(d.action !== undefined ? { action: d.action } : {}),
      x: cursor,
      y,
      w,
      h: ROW_H,
    };
    cursor += w + GAP;
    return spec;
  });
}

export const KEYPAD_KEYS: readonly KeySpec[] = [
  ...buildRow(0, [..."qwertyuiop"].map((ch) => ({ label: ch, ch }))),
  ...buildRow(1, [..."asdfghjkl"].map((ch) => ({ label: ch, ch }))),
  ...buildRow(2, [
    ...[..."zxcvbnm"].map((ch) => ({ label: ch, ch })),
    { label: "Del", action: "backspace", flex: 1.8 },
  ]),
  ...buildRow(3, [
    { label: "Space", ch: " ", flex: 3 },
    { label: "Done", action: "return", flex: 1.6 },
  ]),
];

export const KEYPAD_TOP = SCREEN_H - KB_H;

export function keyCenterFor(predicate: (k: KeySpec) => boolean): readonly [number, number] {
  const key = KEYPAD_KEYS.find(predicate);
  if (!key) throw new Error("keypad-ref: key not found");
  return [Math.round(key.x + key.w / 2), Math.round(KEYPAD_TOP + key.y + key.h / 2)];
}
