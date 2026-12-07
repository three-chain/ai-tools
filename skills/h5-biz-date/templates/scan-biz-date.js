#!/usr/bin/env node
/**
 * 扫描 H5 工程里遗留的业务日期处理。
 *
 * 用法（在工程根目录）：
 *   node <skill-base-dir>/templates/scan-biz-date.js
 *
 * 退出码：发现 error 级问题时为 1，否则为 0。
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'src');
const CORE = path.join(ROOT, 'node_modules', '@m7', 'h5-core');
const EXT = new Set(['.js', '.vue', '.ts']);

const RULES = [
  {
    level: 'error',
    re: /localStorage\s*\.\s*(?:getItem|setItem|removeItem)\s*\(\s*['"]biz_date(?:_day)?['"]/,
    msg: '直接读写 localStorage.biz_date，应改用 getBizDate() / saveBizDate()',
  },
  {
    level: 'error',
    re: /from\s+['"]@\/utils\/bizDate['"]|require\(\s*['"]@\/utils\/bizDate['"]\s*\)/,
    msg: '引用工程本地的 bizDate 工具，应改为 from "@m7/h5-core"（逻辑已进组件库）',
  },
  {
    level: 'error',
    re: /getDataFromCache\(\s*['"]cusBizDate['"]\s*\)/,
    msg: "getDataFromCache('cusBizDate') 永远读不到：Hawk 的 key 是 <ServerIP>cusBizDate",
  },
  {
    level: 'error',
    re: /\bsaveBizDate\s*\(/,
    msg: '工程侧手工调用 saveBizDate，core 的 ready / appResume 同步已覆盖',
  },
  {
    level: 'review',
    re: /toISOString\(\)\s*\.\s*split\(\s*['"]T['"]\s*\)\s*\[\s*0\s*\]/,
    msg: 'UTC 取日期（东八区 0~8 点会算成昨天）；若与业务日期有关，改 getBizDate()',
  },
  {
    level: 'review',
    re: /cusBizDate/,
    msg: '出现 cusBizDate，确认是否还需要手工读（应走 getBizDate）',
  },
  {
    level: 'review',
    re: /addEventListener\(\s*['"]visibilitychange['"]/,
    msg: '自定义 visibilitychange，确认是否与 core 的同步重复',
  },
];

const hits = [];
const skipped = [];

function walk(dir) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (e) {
    return;
  }
  for (const ent of entries) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (['node_modules', 'dist', '.git', 'unpackage'].includes(ent.name)) {
        skipped.push(full);
        continue;
      }
      walk(full);
    } else if (EXT.has(path.extname(ent.name))) {
      scanFile(full);
    }
  }
}

function scanFile(file) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, i) => {
    for (const rule of RULES) {
      if (rule.re.test(line)) {
        hits.push({
          level: rule.level,
          file: path.relative(ROOT, file).replace(/\\/g, '/'),
          line: i + 1,
          msg: rule.msg,
          code: line.trim().slice(0, 120),
        });
      }
    }
  });
}

function readVersion() {
  try {
    return JSON.parse(fs.readFileSync(path.join(CORE, 'package.json'), 'utf8')).version || '';
  } catch (e) {
    return '';
  }
}

function compare(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i += 1) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
  }
  return 0;
}

if (!fs.existsSync(SRC)) {
  console.error(`[scan-biz-date] 没找到 ${SRC}，请在 H5 工程根目录执行`);
  process.exit(2);
}

walk(SRC);

// ---- 依赖检查 ----
const problems = [];
const installed = readVersion();
const hasBizDate = fs.existsSync(path.join(CORE, 'utils', 'bizDate.js'));
const hasPlugin = fs.existsSync(path.join(CORE, 'plugins', 'bizDate', 'index.js'));

if (!installed) problems.push('未安装 @m7/h5-core');
else if (compare(installed, '0.0.57') < 0)
  problems.push(`@m7/h5-core 版本 ${installed} < 0.0.57，先升级（没有 getBizDate）`);
if (installed && !hasBizDate) problems.push('@m7/h5-core 缺少 utils/bizDate.js');
if (installed && !hasPlugin) problems.push('@m7/h5-core 缺少 plugins/bizDate/index.js');

// ---- 输出 ----
const errors = hits.filter((h) => h.level === 'error');
const reviews = hits.filter((h) => h.level === 'review');

console.log(`\n=== @m7/h5-core ===`);
console.log(`installed: ${installed || '(未安装)'}   utils/bizDate.js: ${hasBizDate}   plugins/bizDate: ${hasPlugin}`);
problems.forEach((p) => console.log(`  [error] ${p}`));

for (const [label, list] of [['ERROR', errors], ['REVIEW', reviews]]) {
  if (!list.length) continue;
  console.log(`\n=== ${label} (${list.length}) ===`);
  for (const h of list) {
    console.log(`${h.file}:${h.line}  ${h.msg}`);
    console.log(`    ${h.code}`);
  }
}

if (!errors.length && !reviews.length && !problems.length) {
  console.log('\n干净：工程里没有遗留的业务日期处理。');
}

console.log(
  `\n小结：error ${errors.length}，review ${reviews.length}，依赖问题 ${problems.length}` +
    (errors.length || problems.length ? ' → 需要改造' : ''),
);

process.exit(errors.length || problems.length ? 1 : 0);
