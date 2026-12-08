# TeamAI 团队仓库 · 使用说明

> 仓库地址：https://github.com/three-chain/ai-tools
>
> **给 AI 的说明**：把这份文档整份交给你的 AI 编码助手（DSH / Claude Code / Codex / Cursor 等），
> 然后说一句「按 README 帮我把团队 TeamAI 装好」。文档里的命令都可以由 AI 直接执行，
> 只有需要网页授权、或在两个方案之间做选择时，才需要人来操作。

TeamAI 把团队的 **skills / rules / docs / env** 同步到每个成员本机的 AI 工具里。
本仓库就是团队共享内容唯一的存放地：**不要放业务代码，只放 AI 的团队知识**。

---

## 0. 前置条件

| 项 | 要求 | 检查命令 |
|---|---|---|
| Node.js | ≥ 20 | `node -v` |
| Git | 任意较新版本 | `git --version` |
| GitHub 账号 | 已被管理员加入本仓库（Write 权限） | 打开仓库页面能看到 Code 按钮 |
| 网络 | 能访问 github.com | `git ls-remote https://github.com/three-chain/ai-tools` |

没有仓库权限时，后面 `teamai init` / `pull` / `push` 一定会报 permission denied —— 先找管理员加权限。

---

## 1. 安装 TeamAI CLI

```bash
npm install -g teamai-cli@latest
teamai --version
```

Windows 上如果全局安装被 Volta 拦截（报 `Could not create shared environment`），改用：

```powershell
npm install -g teamai-cli@latest --prefix "$env:USERPROFILE\.local"
# 然后把 C:\Users\<你>\.local 加入 PATH，重开终端
teamai --version
```

---

## 2. 加入团队（首次）

### 2.0 先决定作用域（很重要）

| 作用域 | 命令 | 配置位置 | 适用 |
|---|---|---|---|
| **workspace（推荐）** | `teamai init <URL>` | `<项目目录>\.teamai\` | 团队资源只服务这个项目 |
| user | `teamai init <URL> --scope user` | `C:\Users\<你>\.teamai\` | 任何目录都能执行 teamai 命令 |

**关键行为**：teamai 只会**从当前目录向上查找** `.teamai`，找不到再退回用户级配置。所以在项目内任意子目录都能用；一旦跑到项目外（比如桌面），就只有装了 user 作用域才不会报 `teamai is not initialized`。

> 两者可以共存：进项目时 workspace 优先，出了项目用 user。

### 2.1 登录 GitHub

TeamAI 用 GitHub 的登录态做认证，**不需要**单独申请 token。

```bash
gh auth login --web --git-protocol https
gh auth status            # 确认 Logged in as <你>
```

> Windows 注意：TeamAI 要求 `gh` 是 **gh.exe**，不能是 npm/scoop 生成的 `gh.cmd`（会报 `cmd.exe cannot pass an argument containing a newline`）。`where gh` 指向 `...\gh.exe` 即可。

### 2.2 初始化

```bash
cd <你的项目目录>
teamai init https://github.com/three-chain/ai-tools            # 项目级
# 或
teamai init https://github.com/three-chain/ai-tools --scope user   # 整机级
```

初始化会问要为哪些 AI 工具装钩子，**已安装的全选**。完成后自检：

```bash
teamai doctor
teamai hooks list
```

`doctor` 全部通过才算装好。**注意**：如果你装了 user 作用域但故意不铺技能（常见做法），`doctor` 会有一条 `✖ Skills delivered to dsh`，那是预期状态，不影响项目内的同步。

---

## 3. 日常同步

```bash
teamai pull          # 立刻同步一次
teamai status        # 看本地和团队的差异
teamai list skills   # 看团队里有哪些技能
teamai list          # 看 skills / rules / docs / env 全部
```

- 装了 hook 的工具，**每次新开会话会自动 pull**，不用手动敲。
- 刚 init 完目录是空的属正常，开个新会话或手动 `pull` 一次即可。
- **拉下来的东西不要手改**：要改就改完 `teamai push` 推回团队（见第 4 节）。

---

## 4. 把技能/规则/文档分享给团队

### 4.1 技能（skill）

技能是一个带 `SKILL.md` 的目录：

```
my-skill/
  SKILL.md            # 必须；frontmatter 里 name 必须与目录名一致
  templates/...       # 可选：脚本、模板
  references/...      # 可选：细分的参考资料
  assets/...          # 可选：图片、配置样例
```

```bash
teamai push --skill <本地技能目录的绝对路径或 ~ 路径>
```

- 推到分支并**开一个 Pull Request**，不会直接改主分支；管理员 review 合并后才进团队。
- 想放进某个角色/项目的命名空间：`--role <命名空间>`；想明确放到共享根：`--shared`。

### 4.2 规则（rule）

一条规则 = 一个 Markdown 文件，放在 `rules/<命名空间>/<名字>.md`，靠 frontmatter 的 `paths` 限定生效范围：

```markdown
---
title: 前端接口调用规范
paths:
  - "src/api/**/*.ts"
  - "src/services/**/*.ts"
---

- 所有接口调用必须走 src/api/http.ts 的统一封装，不要直接 axios。
- 错误码统一由拦截器处理，业务层不再 try/catch。
```

TeamAI 会把它**自动转换成各工具自己的规则格式**（Cursor 的 `.mdc`、Copilot 的 `applyTo`、Kiro 的 `inclusion`……）。所以**你只写一份普通的 `.md` 就行**，不需要为每个 AI 工具准备不同格式。

### 4.3 文档（doc）

团队文档是普通的 Markdown，放在仓库 `docs/<命名空间>/` 下，`teamai pull` 会把它镜像到本地 `.teamai/docs/`（隐藏目录，直接按路径找）。

```markdown
---
title: 部署流程
author: <你的名字>
tags: [deploy, ops]
---

## 背景
...
```

> 实测提醒：`teamai push` **不会**把 `.teamai/docs/` 里新加的文件当成团队文档（那是 pull 的镜像目录）。新增文档请直接在仓库 `docs/` 下加（让 AI 帮你开 PR 即可）。

### 4.4 一条经验（learning）

```bash
teamai contribute --file ./note.md --title "一句话标题"
```

### 4.5 团队环境变量（env）

```bash
teamai env add KEY            # 声明
teamai env set KEY            # 由本人输入值，值不进仓库
teamai env list
teamai env exec -- <命令>     # 用本目录的团队变量跑命令
```

**secret 的值永远不要写进仓库、也不要贴到聊天里**。

---

## 5. 命令速查

| 目的 | 命令 |
|---|---|
| 加入团队 | `teamai init <仓库完整 URL>` |
| 立即同步 | `teamai pull` |
| 推送本地资源 | `teamai push` / `teamai push --skill <路径>` |
| 看差异 | `teamai status` |
| 看资源清单 | `teamai list [skills\|rules\|docs\|env]` |
| 自检 | `teamai doctor`、`teamai hooks list` |
| 成员 | `teamai members` |
| 角色 / 命名空间 | `teamai roles list`、`teamai roles set <id>` |
| 项目 | `teamai projects list` |
| 标签订阅 | `teamai tags list`、`teamai tags subscribe <tag>` |
| 打开看板 | `teamai dashboard`（默认 http://localhost:3721） |
| 卸载本机 TeamAI | `teamai uninstall` |

参数一律以 `teamai <命令> --help` 为准，不要靠猜。

---

## 6. 仓库结构

```
teamai.yaml              # 团队配置（共享开关、同步范围）
manifest/roles.yaml      # 角色定义（谁拿到哪些命名空间）
manifest/projects.yaml   # 项目定义（按项目分发）
skills/<ns>/<名字>/      # 团队技能
rules/<ns>/<名字>.md     # 团队规则（按 paths 生效）
docs/<ns>/<名字>.md      # 团队文档（pull 后镜像到 .teamai/docs/）
env/                     # 团队环境变量声明（不含值）
members/                 # 成员名录
tags.yaml                # 技能/规则的标签（可选）
```

---

## 7. 团队怎么分类：角色 / 命名空间 / 项目

**TeamAI 不会替你分类**。它只提供三套“分区”机制，分区怎么划由你定：

| 机制 | 解决什么问题 | 命令 |
|---|---|---|
| **命名空间（namespace）** | 资源放哪个目录 | 就是 `skills/<ns>/` 这种子目录名 |
| **角色（role）** | 谁该收到哪些命名空间 | `teamai roles add <id> --namespaces a,b` |
| **项目（project）** | 同一套角色下，按产品/客户再分 | `teamai projects add <id> --namespaces x,y` |
| **标签（tag）** | 更细粒度的订阅过滤（可选） | `teamai tags add skills <名> <tag>` |

### 推荐划法（研发 / 售前 / 测试 / 实施 / 运维）

1. **先定命名空间**，按“谁需要”而不是按“内容类型”切：

   ```
   rules/
     common/        # 全员：提交规范、代码风格、AI 使用约定
     rd/            # 研发：分层架构、接口、单测要求
     qa/            # 测试：用例设计、缺陷描述规范
     impl/          # 实施：现场部署、客户环境、数据初始化
     ops/           # 运维：发布、回滚、监控、应急
     presales/      # 售前：方案模板、POC 话术、报价纪律
   ```

2. **再建角色**，把命名空间绑上去（`common` 给所有角色）：

   ```bash
   teamai roles add common --namespaces common
   teamai roles add rd     --namespaces common,rd
   teamai roles add qa     --namespaces common,qa
   teamai roles add impl   --namespaces common,impl
   teamai roles add ops    --namespaces common,ops
   teamai roles add presales --namespaces common,presales
   ```

3. **每个成员设自己的主角色**：

   ```bash
   teamai roles set ops
   ```

4. **放共享根 vs 命名空间**：
   - 所有角色都该有的 → 放仓库根（`skills/xxx`、`rules/xxx.md`），即“共享”
   - 只有某岗位需要的 → 放该命名空间（`skills/ops/xxx`）

5. **只有当“岗位相同但项目不同”时再上 projects**（比如 ops 要分 A 客户、B 客户两套部署脚本）。

**不建议**按“前端/后端”再切一层角色：前后端是同一岗位内的分工，用 `rd` 命名空间 + 技能名区分（`rd-fe-*`、`rd-be-*`）即可，否则角色会爆炸。

---

## 8. 常见问题（含真实踩坑记录）

### 8.1 网络/代理类

| 现象 | 原因 | 处理 |
|---|---|---|
| `Failed to connect to 127.0.0.1 port xxxxx` | git 全局配了 `http.proxy`，但代理没开 / 端口变了 | 见下方「代理排查」 |
| `Recv failure: Connection was reset`、clone 卡住 | 直连 github.com 被重置 | 见下方「三种通路」 |
| `api.github.com` 能通但 `github.com` 不通 | 两者 IP/策略不同，属常见现象 | 走代理或 SSH |
| 代理软件显示在跑，但流量没生效 | 客户端里**没有节点**（如 Clash 空配置、GLOBAL 只有 DIRECT） | 导入订阅/选节点，或换通路 |

**代理排查三步**：

```powershell
# 1. 看 git 里到底配了什么
git config --global --get-regexp proxy

# 2. 看代理端口是否真的在监听
netstat -ano | findstr :8990

# 3. 清掉代理后测直连（很多人代理坏了还以为网断了）
git config --global --unset http.proxy
git config --global --unset https.proxy
git ls-remote https://github.com/three-chain/ai-tools
```

> **建议只给 GitHub 配代理**，不要全局配，否则公司内网仓库、Gitee 也会被强行走代理，代理一关全挂：
> ```powershell
> git config --global http.https://github.com.proxy http://127.0.0.1:8990
> ```

**三种通路（按优先级）**：

1. **直连**——能通就别配代理，最省事
2. **HTTP 代理**——Clash/v2ray 等，注意端口要和 git 配置一致
3. **SSH**（一劳永逸，不受代理开关注释）：
   ```powershell
   ssh-keygen -t ed25519 -C "you@team"
   # 把 ~/.ssh/id_ed25519.pub 的内容加到 GitHub → Settings → SSH keys
   ssh -T git@github.com          # 看到 Hi <你>! 即成功
   ```

### 8.2 初始化/作用域类

| 现象 | 原因 | 处理 |
|---|---|---|
| 桌面下 `teamai is not initialized` | 只装了 workspace 作用域，且当前目录不在项目内 | `cd` 进项目，或补 `--scope user` |
| 项目里正常、换目录就报未初始化 | 同上（teamai 只向上找 `.teamai`） | 同上 |
| `init` 在 Clone 阶段失败 | 网络/认证问题，**配置未写入**，无需清理 | 修好网络后原命令重跑 |
| 同一个技能出现两份 | 同时装了 user 和 workspace 作用域并各自 pull | 只在一个作用域铺资源（推荐项目级） |

### 8.3 认证/凭据类

| 现象 | 原因 | 处理 |
|---|---|---|
| `GitHub authentication unavailable` | 没登录 gh | `gh auth login --web` |
| `Password authentication is not supported` | teamai 克隆出来的仓库里残留了指向旧 `gh.cmd` 的凭据助手 | 在该仓库内执行 `git config --local credential.https://github.com.helper '!gh auth git-credential'` |
| `cmd.exe cannot pass an argument containing a newline` | `gh` 是 `.cmd` 包装 | 换成 `gh.exe` |
| `push` 报 permission denied | 没有仓库 Write 权限 | 找管理员加 Collaborator |

### 8.4 同步/看板类

| 现象 | 原因 | 处理 |
|---|---|---|
| 拉下来是空的 | 没开新会话 | 手动 `teamai pull` |
| 改了团队下发的技能，push 被拒 | 本地副本与团队最新版冲突 | 先 `teamai pull`，合并后再 push |
| 看板“作者”显示 unknown | 技能条目没有 author 元数据；且 teamai 读不到 DSH 的会话数据 | 属已知显示缺口，看仓库 `CONTRIBUTORS` 更准 |
| `doctor` 报 DSH 钩子写不了状态 | DSH 沙箱限制钩子只能写启动目录 | 手动 `teamai pull`，或以 `DSH_PERMISSION_MODE=danger-full-access` 启动 |

---

## 9. 红线

1. 仓库里**只放** AI 用的 skills / rules / docs / env，不放业务代码。
2. 别人下发的资源不要手改后直接覆盖，改动请走 `teamai push`，由 PR 合并。
3. secret 的值不进仓库、不进聊天记录。
4. 合并 PR 前看一眼 diff，确认不是误推的个人文件。
