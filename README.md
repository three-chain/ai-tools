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
| 网络 | 能访问 github.com（必要时配代理） | `git ls-remote https://github.com/three-chain/ai-tools` |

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

### 2.1 登录 GitHub

TeamAI 用 GitHub 的登录态做认证，**不需要**单独申请 token。

```bash
gh auth login --web --git-protocol https
```

按提示在浏览器里输入一次性验证码并授权。装好 `gh` 后确认：

```bash
gh auth status
```

> Windows 注意：TeamAI 调用 `gh` 时要求它是 **gh.exe**，不能是 `npm`/`scoop` 生成的 `gh.cmd`
> 批处理包装（会报 `cmd.exe cannot pass an argument containing a newline`）。
> 让 `where gh` 指向 `...\gh.exe` 即可。

### 2.2 初始化（把团队仓库接到本机）

```bash
# 只给当前项目用（推荐，资源落在项目目录里）
cd <你的项目目录>
teamai init https://github.com/three-chain/ai-tools

# 或者：整台机器所有项目共享
teamai init https://github.com/three-chain/ai-tools --scope user
```

初始化时会问要为哪些 AI 工具装钩子，**已安装的工具全选**即可。
完成后自检：

```bash
teamai doctor
teamai hooks list
```

`doctor` 全部通过才算装好；它报出的每条问题都带修复建议，照做后重跑。

---

## 3. 日常同步（拉取团队资源）

```bash
teamai pull          # 立刻同步一次
teamai status        # 看本地和团队的差异
teamai list skills   # 看团队里有哪些技能
teamai list          # 看 skills / rules / docs / env 全部
```

- 装了 hook 的工具，**每次新开会话会自动 pull**，不用手动敲。
- 刚 init 完目录是空的属正常，开个新会话或手动 `pull` 一次即可。
- 拉下来的东西不要手改：要改就改完 `teamai push` 推回团队（见第 4 节）。

---

## 4. 把技能/规则/文档分享给团队

### 4.1 分享一个技能（skill）

技能就是一个带 `SKILL.md` 的目录：

```
my-skill/
  SKILL.md            # 必须，含 name / description frontmatter
  templates/...       # 可选，脚本、模板、参考资料
```

```bash
# 位置：团队仓库 skills/<技能名>/
teamai push --skill <本地技能目录的绝对路径或 ~ 路径>
```

- TeamAI 会把它推到分支并**开一个 Pull Request**（不会直接改主分支）。
- 打印出 PR 链接后，管理员在网页上 review 并合并；合并后才算真正进团队。
- 想放进某个角色/项目的命名空间：`teamai push --skill <路径> --role <命名空间>`；
  想明确放到共享根：`--shared`。

### 4.2 分享一条规则 / 一篇文档 / 一个学习

```bash
# 规则：写成 .claude/rules/ 下的纯 .md，然后
teamai push

# 一篇知识文档（learning）
teamai contribute --file ./note.md --title "一句话标题"
```

### 4.3 团队环境变量（env）

```bash
teamai env add KEY            # 声明
teamai env set KEY            # 由本人输入值，值不进仓库
teamai env list
teamai env exec -- <命令>     # 用本目录的团队变量跑命令
```

**secret 的值永远不要写进仓库、也不要贴到聊天里**，用 `teamai env set` 由本人输入。

---

## 5. 一次性看全：命令速查

| 目的 | 命令 |
|---|---|
| 加入团队 | `teamai init <仓库完整 URL>` |
| 立即同步 | `teamai pull` |
| 推送本地资源 | `teamai push` / `teamai push --skill <路径>` |
| 看差异 | `teamai status` |
| 看资源清单 | `teamai list [skills\|rules\|docs\|env]` |
| 自检 | `teamai doctor`、`teamai hooks list` |
| 成员 | `teamai members` |
| 角色/命名空间 | `teamai roles` |
| 打开看板 | `teamai dashboard`（默认 http://localhost:3721） |
| 卸载本机 TeamAI | `teamai uninstall` |

任何命令的完整参数以 `teamai <命令> --help` 为准，不要靠猜。

---

## 6. 本仓库结构

```
teamai.yaml          # 团队配置（共享开关、同步范围等）
skills/<名字>/       # 团队技能，每人 pull 后进入本机 AI 工具
rules/               # 团队规则
docs/                # 团队文档
env/                 # 团队环境变量声明（不含值）
members/             # 成员名录
.teamai/             # 各人本地的换出目录，不进仓库
```

---

## 7. 常见问题

| 现象 | 原因 / 处理 |
|---|---|
| `GitHub authentication unavailable` | 没登录：跑 `gh auth login --web`，再 `gh auth status` 确认 |
| `Authentication failed ... Password authentication is not supported` | 凭据助手指向了旧的 `gh.cmd`：`gh auth setup-git`，或把 `credential.https://github.com.helper` 设为 `!gh auth git-credential` |
| `cmd.exe cannot pass an argument containing a newline` | `gh` 是 `.cmd` 包装，换成 `gh.exe` |
| `git ls-remote` 超时 / connection reset | 网络到 github.com 不通：给 git 配代理 `git config --global http.proxy http://127.0.0.1:<端口>` |
| `push` 报 permission denied | 没有仓库 Write 权限，找管理员加 |
| 拉下来是空的 | 没开新会话：手动 `teamai pull` |
| 改了团队下发的技能，push 被拒 | 本地副本和团队最新版冲突：先 `teamai pull`，把改动合并进去再 push |
| `doctor` 报 DSH 钩子写不了状态 | DSH 沙箱限制：手动跑 `teamai pull`，或以 `DSH_PERMISSION_MODE=danger-full-access` 启动 |

---

## 8. 红线

1. 仓库里**只放** AI 用的 skills / rules / docs / env，不放业务代码。
2. 别人下发的资源不要手改后直接覆盖，改动请走 `teamai push`，由 PR 合并。
3. secret 的值不进仓库、不进聊天记录。
4. 合并 PR 前看一眼 diff，确认不是误推的个人文件。
