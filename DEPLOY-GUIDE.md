# 部署指南：Zhenghao 作品集 → GitHub Pages + 腾讯云域名 + 境外 CDN

> 适用域名：`zhongzhenghao.work`（个人站）｜`idlework.asia`（工作室站，后续）
> 路线：阶段一 纯 GitHub Pages（免备案）→ 阶段二 腾讯云 CDN 境外加速（含香港节点，免备案）
> 未来若需极致大陆速度：再切到境内主机/CDN + ICP 备案

---

## 0. 准备清单

- [ ] 一个 GitHub 账号（没有就去 github.com 注册）
- [ ] 已购买域名 `zhongzhenghao.work` 且状态为「正常」、已完成实名认证
- [ ] 本地 zhenghaowork 网站文件（index.html、css、js、data.js、images/、videos/ 等）
- [ ] 腾讯云账号（域名已在此购买，DNS 在 DNSPod 管理）

---

## 第一步：GitHub 建仓库 + 上传网站文件

### 方案 A（推荐，个人站用「用户页」）
1. 新建仓库，仓库名**必须**为：`你的GitHub用户名.github.io`
   - 例：用户名为 `zhangzh` → 仓库名 `zhangzh.github.io`
2. 仓库可见性选 **Public**（GitHub Pages 免费版要求公开仓库）。
3. 把 zhenghaowork 目录下的**全部文件**上传到仓库根目录，保持原有结构：
   ```
   index.html
   css/  js/  data.js  images/  videos/  ...（其余原样）
   ```
   - 方式一：GitHub 网页 → 仓库 → Add file → Upload files
   - 方式二（推荐，方便以后更新）：用 git 命令或 GitHub Desktop 推送

> 工作室站（`idlework.asia`）日后用「项目页」：新建任意名仓库（如 `studio`），同样上传文件，在它的 Pages 设置里单独绑 `idlework.asia`。

### 注意
- 确保所有资源用**相对路径**（如 `images/foo.jpg`、`data.js`），GitHub Pages 才能正确加载。
- 单文件不要超过 100MB（GitHub 限制）；视频若很大，阶段二可用对象存储兜底。

---

## 第二步：开启 GitHub Pages

1. 进入仓库 → **Settings → Pages**（左侧菜单）。
2. **Build and deployment → Source** 选 `Deploy from a branch`。
3. **Branch** 选 `main`（或 `master`），目录选 `/ (root)`，保存。
4. 等待 1–2 分钟，访问 `https://你的GitHub用户名.github.io` 应能打开网站。
   - 打不开先检查文件是否在根目录、仓库是否 Public。

---

## 第三步：腾讯云 DNS 解析（纯 GitHub Pages 阶段）

登录腾讯云 → **域名管理 → zhongzhenghao.work → 解析**。

添加以下记录：

| 主机记录 | 类型 | 线路 | 记录值 | 说明 |
|---|---|---|---|---|
| `@`（或留空） | A | 默认 | `185.199.108.153` | GitHub Pages 官方 IP |
| `@` | A | 默认 | `185.199.109.153` | 同上 |
| `@` | A | 默认 | `185.199.110.153` | 同上 |
| `@` | A | 默认 | `185.199.111.153` | 同上 |
| `www` | CNAME | 默认 | `你的GitHub用户名.github.io.` | 注意末尾的点 |

> 保存后 DNS 全球生效通常几分钟到几小时（受 TTL 影响）。

---

## 第四步：GitHub 绑定自定义域名 + 开启 HTTPS

1. 回到仓库 **Settings → Pages**。
2. **Custom domain** 填入 `zhongzhenghao.work`，点 Save。
3. 等待 GitHub 完成 DNS 校验（几分钟内变绿，显示 "DNS check successful"）。
4. 勾选 **Enforce HTTPS**（强制 HTTPS）。证书由 GitHub 自动签发，可能需 15 分钟–数小时。
5. 全部就绪后，访问 `https://zhongzhenghao.work` 即正常打开。

> 若 Enforce HTTPS 一直灰色：多半是 DNS 还没完全生效，等一会儿再点 Save 重试。

---

## 第五步（未来）：加腾讯云 CDN 境外加速（免备案）

当觉得纯 GitHub Pages 在国内偏慢时再做：

1. 腾讯云控制台 → **CDN → 域名管理 → 添加域名**。
2. 加速域名填 `www.zhongzhenghao.work`。
3. **加速区域：选「中国境外」**（含中国香港/澳门/台湾）→ 此选项**免备案**。
4. **源站配置**：源站类型「源站域名」，填 `你的GitHub用户名.github.io`（填 github.io 默认域，别填你自己的域名，避免回源死循环）。
5. 腾讯云会给一个 CNAME（如 `www.zhongzhenghao.work.cdn.dnsv1.com`）。
6. 回腾讯云 DNS：把 `www` 的 CNAME 从 `github.io` **改指**这个 CDN CNAME。
7. **HTTPS**：腾讯云控制台为 `zhongzhenghao.work` **免费申请 DV 证书**并部署到 CDN。
8. 裸域 `zhongzhenghao.work` 用 DNSPod「显性 URL 转发」跳到 `www` 即可。
9. 日后若要极致大陆速度：把加速区域切到「全球/中国境内」+ 做 ICP 备案即可。

---

## 日常更新内容的工作流

网站内容靠本地后台（admin.html）编辑 → 导出文件包（ZIP）→ 解压覆盖 `data.js` / `images/` / `videos/` → 重新上传/推送到 GitHub 仓库。GitHub Pages 会自动重新发布（通常几十秒到几分钟生效）。

> **编辑态 vs 部署态（必读）**：后台编辑时图片以 base64 内嵌在你的**浏览器本地**（编辑态），不会直接进 GitHub；只有「导出 ZIP」时，后台才会自动把图片拆成 `images/` 下的真实文件、`data.js` 只存路径（部署态），这才是线上运行的形态。  
> 所以**调整图片清晰度 / 采用"独立文件 + 路径引用"（即方案 B）不会影响 GitHub 部署或域名绑定**——部署态本来就是独立文件路径。真正需要注意的是：编辑态的 base64 图无法懒加载，而导出后的独立文件支持浏览器按需加载，反而更利于性能。

---

## 常见排查

| 现象 | 原因 / 解决 |
|---|---|
| 访问域名显示 GitHub 404 | 文件没放仓库根目录，或仓库名不对（用户页须 `用户名.github.io`） |
| Enforce HTTPS 灰色不可勾 | DNS 未生效或 CNAME/A 记录填错，等生效重试 |
| 国内打开很慢/偶发超时 | 纯 GitHub Pages 在美国，正常现象；套第五步境外 CDN 改善 |
| 改了内容网站没变 | GitHub Pages 有缓存，等 1–2 分钟；或强刷浏览器（⌘⇧R） |
| 裸域打不开但 www 可以 | 裸域需 A 记录或 URL 转发；建议以 www 为主入口 |
| 后台 admin 显示旧内容 / 清缓存后回退 | 后台数据存在浏览器本地（编辑态）；清缓存会回到 data.js 默认态。改动必须先「导出 ZIP」才算落到磁盘，否则会丢失。详见 GITHUB-DESKTOP-GUIDE 第 4 点 |
| 觉得方案 B（独立文件）会影响部署 | 不会。部署态本来就是独立文件路径模式，导出时已自动拆好，与 GitHub/域名无关 |

---

## 两步顺序回顾（关键）

1. ✅ GitHub 仓库 + 上传文件 + 开启 Pages（先让 `用户名.github.io` 能开）
2. ✅ 腾讯云 DNS 指向 GitHub（A + CNAME）
3. ✅ GitHub 绑自定义域名 + 开 HTTPS
4. （以后）腾讯云 CDN 境外加速
