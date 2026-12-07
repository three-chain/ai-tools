---
name: h5-biz-date
description: 把 MOM H5 工程的业务日期（biz_date / dLoginDate）统一到 @m7/h5-core：删除各工程自己写的跨天判断、visibilitychange 同步、localStorage 读写，改用库里的 getBizDate()；并升级依赖、跑扫描脚本、验证构建。用户要求"把业务日期改成组件库统一处理""跨天业务日期改造""清理本地 biz_date 逻辑""新工程接入业务日期"时使用。
---

# H5 业务日期统一改造（@m7/h5-core）

把一个 H5 工程里"各自为政"的业务日期处理，收敛到 `@m7/h5-core`。改造后工程侧**只保留一句** `getBizDate()`，跨天、时区、与原生同步全部由库负责。

## 0. 先决条件

- 工程是 Vue 2 + Vue CLI 的 MOM H5（PDA / PAD / PC 均可）；
- 依赖 `@m7/h5-core` **≥ 0.0.57**（0.0.57 起才有 `utils/bizDate.js`、`plugins/bizDate`、请求层自动注入）；
- 原生侧（PDA）已带 `BizDateHelper` 与 `appResume` 通知。纯 PC 工程没有原生也能用（业务日期恒为当天）。

## 1. 先扫描，再动手

脚本在本 skill 目录的 `templates/scan-biz-date.js`，在**工程根目录**执行：

```bash
node <skill-base-dir>/templates/scan-biz-date.js
```

输出三类信息：`error`（必须改）、`review`（人工确认）、以及依赖版本检查结果。有 `error` 时退出码为 1。

## 2. 升级依赖

```bash
npm i @m7/h5-core@latest
```

确认 `node_modules/@m7/h5-core/utils/bizDate.js`、`node_modules/@m7/h5-core/plugins/bizDate/index.js` 存在，且 `node_modules/@m7/h5-core/package.json` 版本 ≥ 0.0.57。

## 3. 删除本地实现

先把项目里的旧实现找出来（扫描脚本的 `error` 就是线索），按下面这张表处理：

| 出现位置 | 特征 | 处理 |
| --- | --- | --- |
| `src/utils/bizDate.js`（或类似自建工具） | 导出 `getBizDate/saveBizDate/localToday` | **整文件删除**，改从 `@m7/h5-core` 导入 |
| `src/App.vue` | `document.addEventListener('visibilitychange', ...)` + `syncBizDateFromNative` + `getDataFromCache('cusBizDate')` | 整段删除（core 已统一同步） |
| `src/main.js` | `saveBizDate(...)`、`localStorage.setItem('biz_date', ...)` | 整行删除（core 的 `ready` 回调已做） |
| 自封装 `request.js` / `http.js` | 自己算 `dLoginDate`、读 `localStorage.biz_date`、`new Date().toISOString()` | 改成 `const dLoginDate = getBizDate()`（若直接用 core 的请求库，则无需改） |
| 页面组件 | `getDataFromCache('cusBizDate')`、`Hawk` 相关桥调用 | 删除 |
| 页面组件 | `localStorage.getItem('biz_date')` | 改为 `getBizDate()` |

**删除的判定标准**：只要这段代码在做「跨天判断 / 同步原生日期 / 读写 `biz_date` / 拼 `dLoginDate`」中的任意一件，就删；改由库统一处理。

## 4. 业务代码换成新写法

```js
import { getBizDate } from '@m7/h5-core';

const dLoginDate = getBizDate(); // 永远返回 yyyy-MM-dd，拿不到就是本地当天
```

| 旧写法 | 新写法 |
| --- | --- |
| `localStorage.getItem('biz_date') \|\| 兜底` | `getBizDate()` |
| `new Date().toISOString().split('T')[0]` | `getBizDate()`（只要日期用 `localToday()`） |
| `userInfo.cusBizDate \|\| userInfo.bizDate` 传给接口 | `getBizDate()` |
| `this.$NativeBridge.getDataFromCache('cusBizDate')` | 删除，`getBizDate()` 已覆盖 |
| 页面展示业务日期 | `getBizDate()`；需要跟随熄屏/亮屏刷新时，在 `visibilitychange` 或 `$NativeBridge.$mitt.on('appResume')` 里重新取一次再赋值 |

**不要动**（除非扫描提示）：

- `user_info` 里的 `bizDate` 字段：那是登录时的快照，只做展示可以保留；若参与业务计算，改成 `getBizDate()`；
- `request.js` 里的 `cOperID`、加密、`AuthToken` 等逻辑；
- `node_modules` 里的任何文件（升级依赖会覆盖，改了就丢）。

## 5. 验证

```bash
# 1. 扫描应为干净（只剩 review 项且已确认）
node <skill-base-dir>/templates/scan-biz-date.js

# 2. 静态检查 + 构建
npm run lint
npm run build

# 3. 全局搜一遍，确认没有残留
rg -n "biz_date|cusBizDate|toISOString\(\)\s*\.\s*split" src
```

真机（有原生时）三条必验：

1. 登录页选一个历史日期 → 登录 → 任意单据查询，抓包 `dLoginDate` = 所选日期；
2. 23:59 停在单据页 → 过 0 点 → 直接查询，`dLoginDate` = 次日；
3. 熄屏 → 亮屏（或切到原生页再回来）→ `dLoginDate` 仍正确；同一天内反复切换不应变。

## 6. 常见问题

- **`getBizDate` 报未定义**：core 版本低于 0.0.57，先升级。
- **浏览器里拿不到用户选的日期**：正常。没有 bridge 就没有 `cusBizDate`，`getBizDate()` 返回本地当天。
- **`dLoginDate` 变成昨天/UTC 日期**：检查是不是还有地方在用 `toISOString()`。
- **跨天后第一次请求还是旧日期**：确认工程没有把 `biz_date` 写死，且 `@m7/h5-core` 的 `request.js` 没被本地覆盖（别名/复制）。
- **某个产品线不想要自动同步**：`new NativeBridge(Pkg, router, { bizDateSync: false })`，但 `getBizDate()` 仍会兜底当天。
- **页面显示的业务日期不刷新**：`getBizDate()` 是同步函数，需要在同步事件后重新调用；不要缓存成组件 `data` 的初始值。

## 7. 汇报格式

改造完成后按这个格式回复用户：

| 文件 | 动作 | 说明 |
| --- | --- | --- |
| `src/utils/bizDate.js` | 删除 | 逻辑已进 `@m7/h5-core` |
| `src/App.vue` | 删除 `visibilitychange` 同步 | core 统一处理 |
| `src/main.js` | 删除 `saveBizDate` | core `ready` 回调已做 |
| `src/views/xxx.vue` | `localStorage.biz_date` → `getBizDate()` | 业务日期统一出口 |

并附：扫描结果、lint/build 结果、真机验证结论。
