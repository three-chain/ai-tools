#!/usr/bin/env node
/**
 * 扫描 H5 工程里的自建埋点，以及 @m7/h5-core 埋点的接入情况。
 *
 * 用法（在工程根目录）：
 *   node <skill-base-dir>/templates/scan-telemetry.js
 *
 * 退出码：发现 error 级问题时为 1，否则为 0。
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'src');
const CORE = path.join(ROOT, 'node_modules', '@m7', 'h5-core');
const REQUIRED_VERSION = '0.0.59';
const EXT = new Set(['.js', '.vue', '.ts']);
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', 'unpackage', '.dsh-tmp']);

const RULES = [
  {
    level: 'error',
    re: /['"](?:@\/utils\/telemetry|(?:\.{1,2}\/)+(?:[\w-]+\/)*utils\/telemetry)(?:\.js)?['"]/,
    msg: '引用工程本地的 telemetry 工具，应改为 from "@m7/h5-core"（逻辑已进组件库）',
  },
  {
    level: 'error',
    re: /['"](?:@\/plugins\/telemetry|(?:\.{1,2}\/)+(?:[\w-]+\/)*plugins\/telemetry)(?:\.js)?['"]/,
    msg: '引用工程本地的埋点插件，应改为 from "@m7/h5-core" 的 TelemetryPlugin',
  },
  {
    level: 'review',
    re: /addEventListener\(\s*['"](?:error|unhandledrejection)['"]/,
    msg: '自建全局错误监听，确认是否与 core 的 installErrorCapture 重复',
  },
  {
    level: 'review',
    re: /Vue\.config\.errorHandler\s*=/,
    msg: '自建 Vue errorHandler，确认是否与 core 的 TelemetryPlugin 重复（重复会丢埋点）',
  },
  {
    level: 'review',
    re: /interceptors\.response\.use/,
    msg: '自建 response 拦截器，确认里面是否夹带接口错误上报（core 已挂 4xx/5xx）',
  },
  {
    level: 'review',
    re: /FrontendLog|sendBeacon\s*\(/,
    msg: '自建上报请求，确认是否应改为 report() / reportError()',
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
      if (SKIP_DIRS.has(ent.name)) {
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
  const lines = readText(file).split(/\r?\n/);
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

// 有些工程文件带 BOM（Windows 编辑器保存），直接 JSON.parse 会失败
function readText(file) {
  return fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
}

function readJsonVersion() {
  try {
    return JSON.parse(readText(path.join(CORE, 'package.json'))).version || '';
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

function findFile(base) {
  for (const name of ['main.js', 'main.ts']) {
    const full = path.join(base, 'src', name);
    if (fs.existsSync(full)) return full;
  }
  return null;
}

if (!fs.existsSync(SRC)) {
  console.error(`[scan-telemetry] 没找到 ${SRC}，请在 H5 工程根目录执行`);
  process.exit(2);
}

walk(SRC);

// ---- 本地遗留文件 ----
const localFiles = [
  'src/utils/telemetry.js',
  'src/plugins/telemetry.js',
  'src/utils/telemetry/index.js',
  'src/plugins/telemetry/index.js',
]
  .filter((rel) => fs.existsSync(path.join(ROOT, rel)))
  .map((rel) => rel.replace(/\\/g, '/'));

// ---- 依赖检查 ----
const problems = [];
const installed = readJsonVersion();
const hasUtil = fs.existsSync(path.join(CORE, 'utils', 'telemetry.js'));
const hasPlugin = fs.existsSync(path.join(CORE, 'plugins', 'telemetry', 'index.js'));

if (!installed) {
  problems.push('未安装 @m7/h5-core');
} else if (compare(installed, REQUIRED_VERSION) < 0) {
  problems.push(
    `@m7/h5-core 版本 ${installed} < ${REQUIRED_VERSION}，先升级（版本里还没有 telemetry）`,
  );
}
if (installed && !hasUtil) problems.push('@m7/h5-core 缺少 utils/telemetry.js');
if (installed && !hasPlugin) problems.push('@m7/h5-core 缺少 plugins/telemetry/index.js');

// ---- 入口检查 ----
const entry = findFile(ROOT);
const entryReview = [];
if (entry) {
  const code = readText(entry);
  const importedFromCore =
    /import\s*\{[^}]*\bTelemetryPlugin\b[^}]*\}\s*from\s*['"]@m7\/h5-core['"]/.test(code);
  const used = /Vue\.use\(\s*TelemetryPlugin\b/.test(code);
  const useIndex = code.search(/Vue\.use\(\s*TelemetryPlugin\b/);
  const vueIndex = code.search(/new\s+Vue\s*\(/);
  const uses = (code.match(/Vue\.use\(\s*TelemetryPlugin\b/g) || []).length;

  if (used && !importedFromCore) {
    problems.push(
      `${path.relative(ROOT, entry).replace(/\\/g, '/')} 使用了 TelemetryPlugin，但没有从 @m7/h5-core 导入`,
    );
  }
  if (used && vueIndex >= 0 && useIndex > vueIndex) {
    problems.push('TelemetryPlugin 注册晚于 new Vue(...)，之前创建的组件异常会漏报');
  }
  if (uses > 1) {
    entryReview.push({
      file: path.relative(ROOT, entry).replace(/\\/g, '/'),
      line: code.slice(0, useIndex).split(/\r?\n/).length,
      msg: `TelemetryPlugin 注册了 ${uses} 次，确认是否重复`,
      code: 'Vue.use(TelemetryPlugin...)',
    });
  }
  if (!used) {
    entryReview.push({
      file: path.relative(ROOT, entry).replace(/\\/g, '/'),
      line: 1,
      msg: '尚未在入口注册全局埋点（新工程接入时按 skill 第 4 节添加）',
      code: '',
    });
  }
} else {
  problems.push('没找到 src/main.js 或 src/main.ts');
}

// ---- 输出 ----
const errors = hits.filter((h) => h.level === 'error');
const reviews = hits.filter((h) => h.level === 'review').concat(entryReview);

console.log('\n=== @m7/h5-core ===');
console.log(
  `installed: ${installed || '(未安装)'}   utils/telemetry.js: ${hasUtil}   plugins/telemetry: ${hasPlugin}`,
);
problems.forEach((p) => console.log(`  [error] ${p}`));

if (localFiles.length) {
  console.log('\n=== 本地遗留埋点文件（应删除） ===');
  localFiles.forEach((f) => console.log(`  ${f}`));
}

for (const [label, list] of [
  ['ERROR', errors],
  ['REVIEW', reviews],
]) {
  if (!list.length) continue;
  console.log(`\n=== ${label} (${list.length}) ===`);
  for (const h of list) {
    console.log(`${h.file}:${h.line}  ${h.msg}`);
    if (h.code) console.log(`    ${h.code}`);
  }
}

if (!errors.length && !reviews.length && !problems.length && !localFiles.length) {
  console.log('\n干净：工程里没有遗留的自建埋点，入口已从 @m7/h5-core 接入。');
}

const errorCount = errors.length + problems.length + localFiles.length;
console.log(
  `\n小结：error ${errors.length}，review ${reviews.length}，依赖/入口 ${problems.length}，本地遗留文件 ${localFiles.length}` +
    (errorCount ? ' → 需要改造' : ''),
);

// 本地遗留文件必须删除，否则会与 core 重复注册
process.exit(errorCount ? 1 : 0);
