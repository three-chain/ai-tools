# 前端落地：从 360 设计稿到真机

## 1. postcss-px-to-viewport 配置

设计稿按 360 画板出 px，`viewportWidth: 360`，尺寸自动转 vw。

```js
// postcss.config.js（项目根目录，Vue CLI 3+ 自动读取）
module.exports = {
  plugins: {
    autoprefixer: {},
    'postcss-px-to-viewport': {
      unitToConvert: 'px',
      viewportWidth: 360,          // 设计稿宽度
      unitPrecision: 5,
      // 白名单：只转换"尺寸类"属性
      propList: [
        'width', 'height', 'min-width', 'min-height', 'max-width', 'max-height',
        'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
        'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
        'top', 'right', 'bottom', 'left', 'inset',
        'gap', 'row-gap', 'column-gap',
        'border-radius', 'flex-basis', 'letter-spacing'
      ],
      viewportUnit: 'vw',
      fontViewportUnit: 'vw',      // 仅当你想让字号也缩放时才生效（默认不生效，见下）
      selectorBlackList: ['van-', 'vxe-', 'no-vw'],
      minPixelValue: 1,            // 1px 描边不转换
      mediaQuery: false,           // 关键！true 会把 @media 里的 px 也转 vw，断点全废
      replace: true,
      exclude: [/node_modules/],   // Vant / vxe-table 自身的样式不转
      landscape: false             // PDA 锁竖屏
    }
  }
}
```

### 为什么用白名单而不是 `['*']`

| 写法 | 结果 |
|---|---|
| `propList: ['*']` | 所有 px 转 vw，**包括 font-size / line-height / border**。字号在 480 上变 21.3px、1px 描边变 1.33px 发虚、行高错乱 |
| 白名单（推荐） | 只有尺寸和间距缩放，字号、描边、行高保持 px，可控 |
| `['*', '!font-size', '!line-height']` | 可行，但 `border*` 通配容易漏，不如白名单确定 |

### 三个必须知道的取舍

1. **Vant 2 的样式不转换**（`exclude: [/node_modules/]`）。Vant 2 的 px 是按 375 宽设计的，在 360 上相当于放大 1.04 倍，可接受；好处是 Vant 组件在 480 设备上不会被拉到 1.33 倍变得巨大，触摸目标稳定。
2. **字号固定 px**，所以 480 档看起来字相对小 → 加一个断点补 1px：
   ```css
   @media (min-width: 420px) {
     :root { --fs-body: 17px; --fs-sub: 15px; }
   }
   ```
   断点能生效的前提就是 `mediaQuery: false`。
3. **同一个项目里的 .vue 文件不需要任何改造**，按 360 设计稿写 px 即可；只有需要"绝对不缩放"的地方（如 1px 线、字号）加 `no-vw` class 或直接写在不参与转换的属性里。

## 2. 换算对照（自查用）

```
1px@360 → 0.27778vw
480 设备：0.27778vw = 1.3333px
```

| 设计稿 | vw | 480 实机 | 备注 |
|---|---|---|---|
| 16 | 4.444vw | 21.3px | 边距 |
| 48 | 13.333vw | 64px | 点击区 |
| 56 | 15.556vw | 74.7px | 行高/按钮 |
| 328 | 91.111vw | 437px | 内容宽（360-32） |
| 562 | 156.111vw | 749px | 内容区高 |

## 3. 全屏与安全区（混合开发）

### viewport

```html
<meta name="viewport"
      content="width=device-width, initial-scale=1, maximum-scale=1,
               user-scalable=no, viewport-fit=cover">
```

### 安全区由 native 注入（不依赖 env 的机型兼容）

```js
// native 启动 h5 时注入，env() 在部分定制 WebView 返回 0
window.PDA.setSafeArea({ top: 24, bottom: 34 })
// 前端
document.documentElement.style.setProperty('--safe-top', top + 'px')
document.documentElement.style.setProperty('--safe-bottom', bottom + 'px')
```

```css
:root {
  --safe-top: env(safe-area-inset-top, 24px);
  --safe-bottom: env(safe-area-inset-bottom, 34px);
  --vh: 1vh;
}
html, body, #app { height: 100%; overflow: hidden; -webkit-text-size-adjust: 100%; }
.page { display: flex; flex-direction: column; height: 100%; }
.page__hd { flex: 0 0 auto; padding-top: var(--safe-top); }
.page__bd { flex: 1 1 auto; min-height: 0; overflow: auto; -webkit-overflow-scrolling: touch; }
.page__ft {
  flex: 0 0 auto;
  padding-bottom: var(--safe-bottom);
  background: #fff;
  box-shadow: 0 -1px 0 var(--line);
}
```

`min-height: 0` 缺失是「内容区不滚动、整页被撑破」的第一原因。

### 高度兜底

```js
// 沉浸式下 innerHeight 更准；地址栏/导航栏变化时更新
const syncVh = () => document.documentElement.style.setProperty('--vh', innerHeight * 0.01 + 'px')
syncVh()
matchMedia('(orientation: portrait)').addEventListener('change', syncVh)
```

## 4. native bridge 约定（前后端一起定，别各写各的）

统一挂在 `window.PDA`，全部是"native 主动回调 + h5 注册"的形式，避免同步阻塞：

| 能力 | h5 调用 | native 回调 |
|---|---|---|
| 扫码（硬件扫描键 / 摄像头） | `PDA.scan()` | `PDA.onScan(code)` |
| 扫码枪（HID 键盘模式） | 输入框直接收字符 + Enter | — |
| 称重 | `PDA.connectScale()` | `PDA.onWeight({ value, unit, stable })` |
| 打印 | `PDA.print({ templateId, data, copies })` | `PDA.onPrintResult({ ok, msg })` |
| 震动 | `PDA.vibrate(50)` | — |
| 安全区 | — | `PDA.setSafeArea({ top, bottom })` |
| 设备信息 | `PDA.getDeviceInfo()` | `{ model, dpr, screenW, screenH }` |
| 常亮 | `PDA.keepScreenOn(true)` | — |
| 返回键 | — | `PDA.onBack()` → h5 处理路由/关闭弹层 |

必须做的兜底：

```js
const hasBridge = typeof window.PDA !== 'undefined'
if (!hasBridge) { /* 浏览器调试：用 mock 数据 */ }
```

**扫码两种模式都要支持**：HID 键盘模式（输入框收字符 + 回车）和 native 广播模式（`onScan` 回调）。设计稿的输入框要能同时承接这两者——常驻焦点 + 回车提交。

## 5. 键盘与弹层

- Android：`android:windowSoftInputMode="adjustResize"`，让 WebView 高度随键盘收缩。
- 底部固定按钮：监听 `visualViewport.resize`，键盘弹起时按钮上移到 `visualViewport.height` 上方，**不要让整页滚动**。
- `van-popup` 高度用 `max-height: 80%`，内部 `overflow: auto`，底部按钮单独固定，键盘弹起时只压缩弹层中部。
- `van-number-keyboard` 打开时隐藏系统键盘：`<van-field readonly clickable @click="showKeyboard = true">`。

## 6. 表格（vxe-table 3.8）落地要点

```js
import Vue from 'vue'
import VXETable from 'vxe-table'
import 'vxe-table/lib/style.css'
Vue.use(VXETable)
```

- 依赖：`vxe-table@3.8.x` + `xe-utils`（版本要匹配 3.8）。
- 容器链必须 `height` 有值：
  ```css
  .page__bd { min-height: 0; }
  .table-wrap { height: 100%; }
  .table-wrap .vxe-table { height: 100%; }
  ```
  缺任何一环，虚拟滚动算不出高度 → 表格空白（最高频的坑）。
- 移动端关掉 `edit-config` 全表编辑、`mouse-config`、`keyboard-config`、`context-menu`、`filter-config`、`sort-config`、`column-config.resizable`。
- 只开 `:scroll-y="{ enabled: true, gt: 30 }"`。
- 行高：`:row-config="{ height: 48 }"`（480 档用 56），表头 40。
- 列宽总和 ≤ 328（360 画板内容宽），**禁止出现横向滚动**；超了就改 `van-cell` 卡片。

## 7. 验收清单（前端自测 + 设计师复核共用）

| # | 检查项 | 通过标准 |
|---|---|---|
| 1 | 高度闭合 | 360×720 与 480×800 下，`documentElement.scrollHeight <= clientHeight` |
| 2 | 无横向滚动 | `scrollWidth <= clientWidth` |
| 3 | 主操作常驻 | 底栏按钮首屏可见、可点，滚动列表不带走 |
| 4 | 点击区 | 所有 button 的 `getBoundingClientRect()` ≥ 48×48 |
| 5 | 字号 | 实测最小 ≥ 12px，正文 ≥ 16px（480 档 ≥ 17px） |
| 6 | 安全区 | 状态栏、手势条区域无内容被遮挡 |
| 7 | 键盘 | 输入时输入框与底部按钮都可见，无整页滚动 |
| 8 | 扫码 | HID 键盘模式 + native 广播模式都能入库 |
| 9 | 称重 | 稳定/波动切换正确，断开时有提示 |
| 10 | 打印 | 成功/失败/超时三态齐全，失败可重试 |
| 11 | 离线 | 顶部提示可见，操作进本地队列 |
| 12 | 返回键 | 弹层优先关闭，再退路由，最后退 native |
| 13 | 手套 | 连续点击主按钮不重复提交（800ms 防抖） |
| 14 | 强光 | 关键文字对背景对比度 ≥ 7:1（用取色器抽查） |

## 8. 常见问题速查

| 现象 | 原因 | 处理 |
|---|---|---|
| 480 上字特别小 | 字号没参与缩放且没做断点 | 加 `@media (min-width: 420px)` 升 1px |
| 1px 线发虚/变粗 | 参与 vw 转换了 | 白名单不含 `border`，或加 `no-vw` |
| 断点不生效 | `mediaQuery: true` 把断点 px 转了 vw | 改 `false` |
| Vant 组件大小不一致 | 混用了 vw 与 px 两套 | Vant 保持 px，尺寸由布局 vw 承担 |
| 表格空白 | 容器高度链断了 | 补 `min-height: 0` 和 `height: 100%` |
| 弹层被键盘顶飞 | 用了 `100vh` | 改 `--vh` 变量 + visualViewport |
| 用户改系统字体后错位 | WebView 字体缩放 | `-webkit-text-size-adjust: 100%` |
| 双指缩放破坏布局 | viewport 未禁缩放 | `maximum-scale=1, user-scalable=no` |
