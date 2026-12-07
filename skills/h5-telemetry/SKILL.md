---
name: h5-telemetry
description: 把 MOM H5 工程的全局埋点（前端异常监控）统一到 @m7/h5-core：删除工程自建的 telemetry.js / 埋点插件，改为在 main.js 里 Vue.use(TelemetryPlugin, { project, router }) 一次接入（租户 / 数据集编码默认从原生登录下发的 user_info 读取，特殊项目可按需覆盖）；并升级依赖、跑扫描脚本、验证上报链路。用户要求"把全局埋点做成公共能力""埋点下沉到组件库""新工程接入埋点""前端异常监控统一处理""照 startup 工程加埋点"时使用。
---

# H5 全局埋点统一接入（@m7/h5-core）

把各 H5 工程"各写一份"的前端异常监控收敛到 `@m7/h5-core`。改造后工程侧只剩 `main.js` 里一次 `Vue.use(TelemetryPlugin, ...)`，监听、去重、队列、上报全部由库负责。

## 0. 先决条件

- 工程是 Vue 2 + Vue CLI 的 MOM H5（PAD / PDA / PC 均可）；
- 依赖 `@m7/h5-core` **≥ 0.0.59**（0.0.59 起才有 `utils/telemetry.js` 与 `plugins/telemetry/index.js`）；
- 上报接口 `/api/CDS/Frontend/FrontendLog` 可访问；
- 租户 / 数据集编码默认从原生登录下发的 `user_info` 读取（`cTenantCode` / `cAccountID`），工程一般不用传；特殊项目可覆盖。

## 1. 先扫描，再动手

脚本在本 skill 目录的 `templates/scan-telemetry.js`，在**工程根目录**执行：

```bash
node <skill-base-dir>/templates/scan-telemetry.js
```

输出：

- `ERROR`：必须处理（本地埋点文件、从本地文件 import、版本过低、注册顺序错误）；
- `REVIEW`：人工确认（自建 `addEventListener('error')`、自拼 `FrontendLog` 上报、自建 response 拦截器、`Vue.config.errorHandler` 赋值）；
- 依赖检查：`@m7/h5-core` 版本、`utils/telemetry.js` 与 `plugins/telemetry` 是否存在。

有 `ERROR` 时退出码为 1。

## 2. 升级依赖

```bash
npm i @m7/h5-core@latest
# 或 pnpm add @m7/h5-core@latest
```

确认以下文件存在，且 `node_modules/@m7/h5-core/package.json` 版本 ≥ 0.0.59：

- `node_modules/@m7/h5-core/utils/telemetry.js`
- `node_modules/@m7/h5-core/plugins/telemetry/index.js`

> workspace / pnpm 工程要确认最终只有**一份** `@m7/h5-core` 被解析（`pnpm why @m7/h5-core` 或 `npm ls @m7/h5-core`），多份副本会导致拦截器挂到另一个 axios 实例上。

## 3. 删除工程里的自建实现

| 出现位置 | 特征 | 处理 |
| --- | --- | --- |
| `src/utils/telemetry.js`（或类似文件） | 导出 `report/reportError/installErrorCapture/installApiErrorCapture` | **整文件删除**，改从 `@m7/h5-core` 导入 |
| `src/plugins/telemetry.js`（或类似文件） | `install(Vue)` 里包 `Vue.config.errorHandler`、给 axios 挂拦截器 | **整文件删除**，改用 core 的 `TelemetryPlugin` |
| `src/main.js` | `Vue.use(TelemetryPlugin)` 从本地文件导入 | 改成从 `@m7/h5-core` 导入并传 `{ project, router }` |
| 自封装请求层 | 自己 `interceptors.response.use` 里上报 4xx/5xx | 删除，core 插件已对 `api/request.js` 实例挂好 |
| 任意页面 / 组件 | `window.addEventListener('error' / 'unhandledrejection')` 做上报 | 删除，core 已统一注册 |
| 任意页面 / 组件 | 自己 `sendBeacon` / `fetch` 打 `FrontendLog` | 删除，改 `report(...)` / `reportError(...)` |

**判定标准**：只要这段代码在做「注册全局错误监听 / 包装 `Vue.config.errorHandler` / 给 axios 挂接口错误拦截 / 拼装 `FrontendLog` 请求体」中的任意一件，就删；改由库统一处理。

保留：业务自定义的**成功埋点 / 操作埋点**（如"点击提交"），把发送实现换成 `report` 即可，见第 5 节。

## 4. 入口注册（每个工程只做一次）

```js
// src/main.js
import Vue from 'vue';
import router from './router';
import { TelemetryPlugin } from '@m7/h5-core';

// 必须在 new Vue(...) 之前，且在业务组件注册之前
Vue.use(TelemetryPlugin, {
  project: require('../package.json').name, // 多工程共用一个上报源时靠它区分来源
  router,
});
```

- **`tenantCode` / `dataSetCode` 默认不用传**：库会从 `localStorage.user_info` 读取
  `cTenantCode`（租户）和 `cAccountID`（数据集），这正是原生登录后下发的字段；
- 插件内部已 try/catch 兜底，工程侧不需要再包一层；包了也不影响；
- **不要**在页面、路由守卫、`mounted` 里重复注册（重复调用是幂等的，但没必要）；
- `project` 不传时回落到 `window.__M7_PROJECT__`，再取不到就是空串，报表里无法区分工程；
- `router` 不传时回落到 `window.$router` / `window.__M7_ROUTER__`，通常都拿不到，建议显式传。

### 租户 / 数据集编码从哪来

默认从原生登录下发的 `localStorage.user_info` 读取，工程不需要干预：

| 上报字段 | 默认来源 |
| --- | --- |
| `BussData.cTenCode` | `user_info.cTenantCode` |
| `BussData.cDataSetCode` | `user_info.cAccountID` |

登录完成前 `user_info` 还不存在，这段时间的异常会被跳过（不会用空租户上报），登录后正常上报。

只有项目 / 客户另有约定时才覆盖：

```js
Vue.use(TelemetryPlugin, {
  project: require('../package.json').name,
  tenantCode: 'Z1', // 覆盖默认的 user_info.cTenantCode
  dataSetCode: 'D1', // 覆盖默认的 user_info.cAccountID
  router,
});
```

也支持 `tenantCode: () => '...'` / `dataSetCode: () => '...'` 的函数写法，发送时解析。

### 非 Vue 入口 / 老工程

只有 Vue 2 入口才用插件。非 Vue 环境（纯 H5 页面、微前端子应用手动初始化）直接用底层能力：

```js
import {
  configureTelemetry,
  installErrorCapture,
  installApiErrorCapture,
  reportError,
} from '@m7/h5-core';
import Axios from '@m7/h5-core/api/request';

// 租户 / 数据集默认取 user_info.cTenantCode、user_info.cAccountID
configureTelemetry({
  project: 'CDS_XXX',
});

installErrorCapture();
installApiErrorCapture(Axios);
```

## 5. 业务代码换成新写法

```js
import { report, reportError } from '@m7/h5-core';

// 操作 / 业务埋点
report({ type: 'biz', level: 'info', action: 'submit-order', orderNo });

// 异常上报（catch、错误分支、自定义校验失败）
reportError('biz-error', error, { module: 'order' });
```

组件内也可以用 `this.$telemetry.report(...)` / `this.$telemetry.reportError(...)`。

| 旧写法 | 新写法 |
| --- | --- |
| `import { reportError } from '@/utils/telemetry'` | `import { reportError } from '@m7/h5-core'` |
| `import TelemetryPlugin from '@/plugins/telemetry'` | `import { TelemetryPlugin } from '@m7/h5-core'` |
| 自己 `JSON.stringify` + `BussData` + `sendBeacon` | `report(content)`（字段自动带项目、路由、用户、UA） |
| `console.error` 当作监控 | `reportError('xxx', error)` |

**不要动**：`user_info`、`m7_token`、加密、`cOperID` 等请求层逻辑；core 的埋点走原生请求，和这些无关。

## 6. 配置项（有差异时才传）

| 字段 | 默认值 | 说明 |
| --- | --- | --- |
| `project` | `''` | 项目标识，建议传 `package.json` 的 `name` |
| `url` | `/api/CDS/Frontend/FrontendLog` | 上报地址，不带 baseURL 前缀 |
| `tenantCode` / `dataSetCode` | `user_info.cTenantCode` / `user_info.cAccountID` | 对应 `BussData.cTenCode` / `cDataSetCode`；可按项目覆盖（字符串或 `() => string`） |
| `router` | `null` | 用于上报 `routePath` / `routeName` |
| `getUserId` | 读 `user_info.userId` | 用户 ID 存储位置不同时覆盖 |
| `extra` | `{}` | 每条都带的固定字段，如 `{ appVersion, clientType }` |
| `beforeSend` | `null` | 发送前钩子：返回 `false` 丢弃，返回对象替换 payload（可做采样、脱敏） |
| `enabled` | `true` | 关闭后 `report` 直接丢弃（监听仍在） |
| `maxQueueSize` / `maxContentLength` | `50` / `8000` | 队列上限、单条 `cContent` 上限 |
| `dedupeWindow` | `3000` | 相同异常去重窗口（ms） |

采样示例（只上报 10%）：

```js
Vue.use(TelemetryPlugin, {
  project: require('../package.json').name,
  router,
  beforeSend: (payload) => (Math.random() < 0.1 ? payload : false),
});
```

## 7. 验证

```bash
# 1. 扫描应为干净（只剩已确认的 review 项）
node <skill-base-dir>/templates/scan-telemetry.js

# 2. 静态检查 + 构建
npm run lint
npm run build
```

构建产物里应能搜到 `FrontendLog`（确认埋点没有被 tree-shaking 掉、也没被打进别的 chunk 后丢失）。

运行时在**测试环境**按顺序验证（打开 Network，筛 `FrontendLog`）：

1. 控制台 `setTimeout(() => { throw new Error('telemetry-test') })` → 上报 `js-error`；
2. `Promise.reject(new Error('telemetry-rej'))` → 上报 `unhandledrejection`；
3. 动态插入一个 404 图片 → 上报 `resource-error`；
4. 调一个返回 500 的接口（或在 DevTools 里 block 后改状态码）→ 上报 `api-http-error`；
5. 点一个会触发组件异常的入口 → 上报 `vue-component-error`，且页面原行为不变。

检查请求体：`BussData.cContent` 是 **JSON 字符串**，解析后应含 `project`、`routePath`、`userId`、`timestamp`；
`BussData.cTenCode` / `cDataSetCode` 应等于登录用户 `user_info` 里的 `cTenantCode` / `cAccountID`。

如果一条都没有：看控制台是否有 `[h5-core] 埋点缺少 tenantCode / dataSetCode`。有的话说明还没登录
（`user_info` 不存在），或 `user_info` 里没有 `cTenantCode` / `cAccountID`；登录完成后应恢复正常。

真机（多 WebView 场景）再确认一条：连续进入两个不同模块，两边都各自上报一次、`project` 正确，没有因为注册两次导致同一异常重复上报。

## 8. 常见问题

- **上报里没有 `project`**：没传 `project`，且 `window.__M7_PROJECT__` 也没定义；显式传 `package.json` 的 `name`。
- **一条上报都没有，控制台提示 `[h5-core] 埋点缺少 tenantCode / dataSetCode`**：当前还没登录（`user_info` 不存在），或 `user_info` 里没有 `cTenantCode` / `cAccountID`。登录后再触发一次；如果登录后仍提示，检查原生下发的 `user_info` 字段名是否一致。
- **`routePath` 恒等于当前 URL 或为空**：没传 `router`；在 `Vue.use` 时把路由实例传进去。
- **接口错误没上报**：
  - 网络错误 / 超时是**已知盲区**——core 的请求拦截器把它们转成了 `resolve(undefined)`，response 拦截器收不到；需要时在业务 `catch` 里 `reportError`；
  - 3xx、HTTP 200 但 `code != 200` 的**业务错误**也不会触发 `api-http-error`（那是业务层错误，按需手动上报）；
  - 工程用的是自己 `axios.create()` 的实例，不是 core 的 `api/request.js`：给插件传 `{ axios: 你的实例 }`。
- **重复上报 / 上报量异常**：确认没有同时保留旧本地埋点；同一异常 3 秒内本来就会去重；多份 `@m7/h5-core` 副本会导致多处安装。
- **`sendBeacon` 发不出去**：HTTPS/跨域/浏览器限制时会自动降级 `fetch keepalive`，再降级 XHR；Network 里看最终请求即可。
- **请求体被截断 / 服务端 413**：调小 `maxContentLength`，或用 `beforeSend` 丢掉大字段（堆栈超长时库会先丢 `stack`）。
- **生产环境不想上报**：`enabled: false`，或按环境变量决定是否 `Vue.use`。
- **`Vue.config.errorHandler` 被别的库覆盖**：埋点安装后不要再整体赋值 `Vue.config.errorHandler`，否则会丢掉埋点；需要追加逻辑请在自己的 handler 里调用 `reportError`。

## 9. 汇报格式

改造完成后按这个格式回复用户：

| 文件 | 动作 | 说明 |
| --- | --- | --- |
| `src/utils/telemetry.js` | 删除 | 逻辑已进 `@m7/h5-core/utils/telemetry.js` |
| `src/plugins/telemetry.js` | 删除 | 改用 `@m7/h5-core` 的 `TelemetryPlugin` |
| `src/main.js` | 改为 `Vue.use(TelemetryPlugin, { project, router })` | 从 core 导入，早于 `new Vue`；租户/数据集默认取 `user_info` |
| `src/xxx.vue` | `import { reportError } from '@/utils/telemetry'` → `@m7/h5-core` | 统一出口 |

并附：扫描结果、lint/build 结果、运行时 5 项验证结论、真机（多 WebView）结论。

## 10. 模板文件

- `templates/scan-telemetry.js`：扫描工程遗留埋点与依赖版本；
- `templates/main.snippet.js`：入口注册片段，可直接粘到 `main.js`。
