---
title: "Windows 下 GitHub 网络不通的排查路径（代理 / 直连 / SSH 三条通路）"
author: rebitco
date: 2026-12-08
tags: [github, proxy, network, windows, git]
---

## 背景

在 Windows 上初始化 TeamAI 时，`teamai init` 反复卡在 Clone 阶段。报错分几类，容易误判成“仓库没权限”：

- `Failed to connect to 127.0.0.1 port 45863`
- `Recv failure: Connection was reset`
- `Password authentication is not supported for Git operations`

实际情况是**网络通路**问题，不是权限问题。

## 关键事实

1. `github.com:443` 和 `api.github.com:443` 的可用性可能**不一致**：本次就出现 `api.github.com` 返回 200、`github.com` 的 TCP 443 直接不通的情况，而 `github.com:22` 一直是通的。
2. git 不读 Windows 系统代理，只认自己的 `http.proxy` / `https.proxy`（或 `HTTPS_PROXY` 环境变量）。
3. 代理软件“在运行”不等于“能用”：Clash 配置为空（`proxies: []`，GLOBAL 组只有 DIRECT）时，流量等于直连。
4. 全局 `http.proxy` 的副作用很大：公司内网仓库、Gitee 也会被强行走代理，代理一关全挂。

## 解决步骤

```powershell
# 1. 先看 git 里配了什么
git config --global --get-regexp proxy

# 2. 看代理端口是否真的在监听
netstat -ano | findstr :<端口>

# 3. 清掉代理，测直连（很多人代理坏了还以为网断了）
git config --global --unset http.proxy
git config --global --unset https.proxy
git ls-remote https://github.com/<org>/<repo>

# 4. 必须走代理时，只对 GitHub 生效
git config --global http.https://github.com.proxy http://127.0.0.1:<端口>
```

如果 443 长期不通但 22 通，改用 SSH，一劳永逸：

```powershell
ssh-keygen -t ed25519 -C "you@team"
# 公钥加到 GitHub → Settings → SSH keys
ssh -T git@github.com
```

## 易踩的坑

- **凭据残留**：teamai 克隆出来的仓库可能在 `.git/config` 里记着旧的 `credential.helper`（例如指向已删除的 `gh.cmd`），导致 `Authentication failed`。修复：
  ```powershell
  git config --local credential.https://github.com.helper '!gh auth git-credential'
  ```
- **gh 必须是 exe**：TeamAI 调 `gh` 时若拿到 `.cmd` 包装，会因参数含换行而失败（`cmd.exe cannot pass an argument containing a newline`）。
- **api.github.com 可用时仍能干活**：当 `github.com:443` 不通但 API 通，可以用 `gh api` 直接提交文件（git/refs + git/blobs + git/trees + git/commits + pulls），不必等 git 通路恢复。

## 结论

先分清是 **DNS/端口/代理/凭据** 哪一层的问题，再决定修哪条通路；不要一上来就怀疑仓库权限。
