// Categories in Chinese (Phase 15): an answer starts with a letter when its
// first character's pinyin does (北京 for B). This writes the table the
// engine reads, packages/games/categories/content/zh-initials.json: the 6,763
// characters of GB2312, each under the first letter of its reading.
//
// The reading comes from the pinyin order of Unicode's collation data (CLDR,
// in Node's ICU): a character belongs to the last letter whose first
// character sorts at or before it. ICU gives a character with two readings
// its usual one, so the characters below, which start common words with
// their other reading (重庆, 长沙, 厦门), are listed under both letters.
//
// Run: node scripts/categories-pinyin.mjs
import { writeFileSync } from "node:fs";

const OUT = new URL("../packages/games/categories/content/zh-initials.json", import.meta.url);

/** The first character of each letter in pinyin order. */
const BOUNDS = "吖八嚓哒妸发旮哈讥咔垃妈拏噢妑七呥仨他屲夕丫帀";
const LETTERS = "abcdefghjklmnopqrstwxyz";

/** Characters that also start words with another reading: character → letters. */
const ALSO = {
  重: "c", // 重庆
  长: "c", // 长沙, 长春, 长颈鹿
  厦: "x", // 厦门
  朝: "cz", // 朝鲜, 朝阳
  秘: "b", // 秘鲁
  会: "k", // 会计
  茄: "q", // 茄子
  蛤: "h", // 蛤蟆
  行: "h", // 行长
  乐: "y", // 乐队
  藏: "z", // 藏獒
  校: "j", // 校对
  调: "d", // 调酒师
  解: "x", // 解 (surname)
  查: "z", // 查 (surname)
  曾: "z", // 曾 (surname)
  单: "s", // 单 (surname)
  盛: "c", // 盛饭
  番: "p", // 番禺
  卡: "q", // 卡子
  薄: "b", // 薄荷
  便: "p", // 便宜
  六: "l", // 六安
  蚌: "b", // 蚌埠
  枸: "g", // 枸杞
  柏: "b", // 柏林
  大: "d", // 大连
  石: "d", // 石 (a measure)
  叶: "x", // 叶公
  仇: "q", // 仇 (surname)
  沈: "s", // 沈阳
  蔓: "m", // 蔓越莓
};

const collator = new Intl.Collator("zh-u-co-pinyin");
const initial = (ch) => {
  let letter = null;
  for (let i = 0; i < BOUNDS.length; i++)
    if (collator.compare(ch, BOUNDS[i]) >= 0) letter = LETTERS[i];
  return letter;
};

const decoder = new TextDecoder("gbk");
const table = Object.fromEntries([...LETTERS].map((l) => [l, ""]));
let count = 0;
for (let row = 0xb0; row <= 0xf7; row++) {
  for (let cell = 0xa1; cell <= 0xfe; cell++) {
    const ch = decoder.decode(new Uint8Array([row, cell]));
    if (!/^\p{Script=Han}$/u.test(ch)) continue;
    const letter = initial(ch);
    if (letter === null) throw new Error(`no reading for ${ch}`);
    table[letter] += ch;
    count++;
  }
}
for (const [ch, letters] of Object.entries(ALSO)) {
  for (const letter of letters) if (!table[letter].includes(ch)) table[letter] += ch;
}
if (count !== 6763) throw new Error(`expected 6,763 characters, read ${String(count)}`);

writeFileSync(
  OUT,
  `${JSON.stringify(
    {
      source:
        "GB2312's 6,763 characters by the pinyin of their first reading (CLDR collation data, Unicode License v3), with common second readings added; written by scripts/categories-pinyin.mjs.",
      initials: table,
    },
    null,
    2,
  )}\n`,
);
console.log(
  `categories-pinyin: ${String(count)} characters`,
  Object.entries(table)
    .map(([l, s]) => `${l} ${String([...s].length)}`)
    .join(", "),
);
