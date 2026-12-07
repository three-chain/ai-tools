# 组件规范（Vant 2 + vxe-table 3.8）

设计稿里的每个模块都必须能落到下面白名单里的组件。**白名单外的组件不允许出现在稿里**，否则前端只能自研，工期和一致性都会崩。

## 1. 组件白名单

| 场景 | 组件 | 尺寸/用法 | 设计注意 |
|---|---|---|---|
| 顶部导航 | `van-nav-bar` | 高 44，标题 18/600 | 左侧返回图标点击区撑到 48×48；右侧最多 1 个文字按钮（「切换」「刷新」） |
| 扫码输入 | `van-field` + 右侧按钮 | 外框 56，输入 48 | 输入框常驻焦点；扫码枪回车即提交；右侧 56×56 主色方块放扫码图标 |
| 列表 | `van-cell` / `van-cell-group` | 单行 56，双行 72 | 左侧 4px 状态色条；右侧值右对齐、18px；不要放操作按钮在 cell 里 |
| 列表容器 | `van-list` | — | **不用无限滚动**，改「上一页/下一页」按钮，手套滑动易误触 |
| 分组标题 | `van-divider` 或自绘小标题 | 20/600 + 上下 16 | 同一屏最多 3 个分组 |
| 主/次按钮 | `van-button` | 主 56 全宽；次 48 | 主按钮 `type="info"`(主色)，危险 `type="danger"`；禁用必须写原因 |
| 数量加减 | `van-stepper` | `:button-size="48"` | 加减按钮 48×48，输入框可点数字键盘 |
| 数字键盘 | `van-number-keyboard` | 键高 ≥ 54 | 称重、数量场景必用；禁止调系统键盘 |
| 底部弹层 | `van-popup` | `round` `position="bottom"`，高 ≤ 80% | 顶部 44 拖拽条 + 标题；内部滚动，底部按钮固定 |
| 确认框 | `van-dialog` | 宽 320 | 确认按钮文案必须是动词（「确认入库」不是「确定」） |
| 选择器 | `van-picker` / `van-datetime-picker` | 弹层内 | 选项行高 48；仓库/库位/日期 |
| 轻提示 | `van-toast`（成功/失败）/ `van-notify`（顶部常驻） | — | 成功 1.5s 自动关；失败必须手动关并提供重试 |
| 加载 | `van-loading` / 骨架屏 | 居中 | > 300ms 才出现 |
| 空态 | `van-empty` | 插图 120×120 | 必须带一句话 + 一个主操作 |
| 状态标记 | `van-tag` / `van-badge` | 高 20/24 | 文字必须写全（「待检」不是「待」） |
| 进度/阈值 | `van-progress` | 高 8 | 称重上下限、任务完成度 |
| 开关/单选 | `van-switch` / `van-radio` | 点击区 48 | 单选项整行可点，行高 56 |
| 拍照/附件 | `van-uploader` | 80×80 缩略 | 质检、异常取证 |
| 顶部告警条 | `van-notice-bar` | 高 36 | 离线、打印机缺纸、待同步数量 |
| 底部导航 | `van-tabbar` | 56 + safe-bottom | 最多 4 个 tab |

## 2. 禁用组件（出现即打回）

| 组件/模式 | 原因 | 替代 |
|---|---|---|
| `van-swipe-cell` 滑动删除 | 手套滑不动，且与列表滚动冲突 | 行尾「删除」按钮 或 详情页删除 |
| `van-pull-refresh` 下拉刷新 | 与固定一屏布局、扫码枪输入冲突 | 顶部「刷新」按钮 |
| `van-calendar` / `van-tree-select` | 360 宽塞不下，点击目标过小 | 弹层 + `van-picker` 两级联动 |
| `van-grid`（3 列以上） | 格子 < 100 宽，手套点不准 | 列表 cell |
| `van-tabs` 超过 3 个 | 标签挤压、误触 | 下拉 `van-dropdown-menu` 或分段按钮 |
| 自定义富表格、拖拽排序、树形穿梭 | Vant 无实现，vxe-table 移动端不支持 | 卡片列表 + 弹层选择 |
| 长按 / 双击 / 拖拽 作为唯一入口 | 手套下全部失效 | 显式按钮 |

## 3. 表单规范

- **一律两行式**：标签在上（14px `--text-2`），值在下（16px `--text-1`），行高 72。360 宽放不下左右式（标签 80 + 值 200 会挤爆长值）。
- 必填项标签前加红色 `*`；只读项底色 `#F7F8FA`，右侧一个「修改」文字按钮。
- 校验错误：字段下方 12px `--c-danger` 提示，同时字段描边变红。**错误必须写清怎么改**（「数量必须大于 0」）。
- 键盘类型必须指定：数量 `type="digit"`，重量 `type="number"`，单号 `type="text"`（扫码枪走 text 才能收全字符）。
- 一屏表单最多 6 个字段；超过就分步（`van-steps` 只做只读进度，不做点击跳转）。
- 提交按钮固定底部，**永远可见**；提交中 loading + 禁用，防重复提交。

## 4. vxe-table 3.8（只在两种场景用）

**用**：明细 ≥ 4 列的只读展示；行内改数量/重量的批量录入。
**不用**：≤ 3 列（用 `van-cell` 卡片）；需要横向滚动的宽表（拆成卡片）；需要复杂表头合并的报表（回 PC）。

### 出稿约束

| 项 | 约束 |
|---|---|
| 列数 | ≤ 5 列，总宽必须 ≤ 328（360 - 边距 32），**禁止横向滚动** |
| 首列 | 物料/单号，左对齐，可冻结 |
| 数字列 | 右对齐 + 等宽数字 |
| 行高 | 48（480 档 56），可点行整行可点 |
| 表头 | 高 40，`#F7F8FA` 底，字号 14，不排序、不筛选、不拖拽列宽 |
| 分页 | 底部固定「上一页 / 第 n/m 页 / 下一页」，每页 10 行 |
| 空/加载 | 表格区域内 `van-empty` / 骨架，不要整页空 |
| 编辑 | 只允许单列行内编辑（数量），点格子进编辑态，失焦校验 |
| 合计行 | 需要时用固定底部一行 40 高，不用表格自带 footer |

### 前端配置参考（供设计师理解可实现边界）

```js
// 移动端唯一推荐形态：固定高、虚拟滚动、零装饰
<vxe-table
  ref="xTable"
  size="small"
  border
  round
  height="100%"
  :data="rows"
  :row-config="{ isHover: false, keyField: 'id', height: 48 }"
  :column-config="{ resizable: false }"
  :scroll-y="{ enabled: true, gt: 30 }"
  :show-overflow="true"
  :show-header-overflow="true"
>
  <vxe-column field="code" title="物料" width="120" fixed="left" />
  <vxe-column field="batch" title="批次" width="110" />
  <vxe-column field="qty" title="数量" width="70" align="right" />
  <vxe-column field="unit" title="单位" width="28" align="center" />
</vxe-table>
```

- 依赖：`vxe-table@3.8.x` + `xe-utils`，样式 `import 'vxe-table/lib/style.css'`。
- 移动端不要开 `edit-config` 全表编辑、`mouse-config`、`keyboard-config`、`context-menu`、`filter-config`、`sort-config`。
- `.vxe-table` 外层必须 `height: 100%` 且父容器 `min-height: 0`，否则虚拟滚动高度算不出来（这是最常见的「表格不显示」原因）。
- 表格样式覆盖统一放项目最后一个 less 文件，选择器以 `.vxe-` 开头，不要用 `!important` 堆叠。

## 5. 场景 → 组件映射表（设计师交付时必须填）

| 页面元素 | 组件 | 参数 |
|---|---|---|
| 页面标题栏 | `van-nav-bar` | `:title` `left-arrow` |
| 扫码输入 | `van-field` + `van-button` | 56 高，右侧方块 |
| 当前单据 | `van-cell-group` / 自绘卡片 | 圆角 8，内边距 16 |
| 称重读数 | 自绘（大数字） | 40px/500，tabular-nums |
| 稳定指示 | `van-tag` | 绿色「稳定」/ 橙色「波动中」 |
| 明细列表 | `van-cell` ×N | 行高 56/72 |
| 多列明细 | `vxe-table` | 见上 |
| 底部主操作 | `van-button` | `block` 56 |
| 打印机选择 | `van-action-sheet` | 行高 56 |
| 打印中 | `van-toast` loading | 不可关闭 |
| 打印失败 | `van-dialog` | 「重试」/「取消」 |
| 空态 | `van-empty` | 120 插图 + 主操作 |
| 离线 | `van-notice-bar` | 常驻顶部 |

## 6. 组件级交互约定（手套）

- 按压反馈：按下 100ms 内背景加深一档，**不用 hover、不用透明度动画**（车间反光看不清）。
- 点击区：视觉尺寸可以 24，热区必须外扩到 48（用 `padding` 或伪元素）。
- 连续点击防护：主操作点击后 800ms 内忽略重复点击。
- 危险操作（清空、作废、删除）必须二次确认，确认按钮放右侧，颜色用危险色。
- 键盘弹起时底部按钮跟随上移，内容区压缩而不是整页滚动。
