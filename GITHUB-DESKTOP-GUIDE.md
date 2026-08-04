# GitHub Desktop 上传与更新指南

> 适用项目：`zhenghaowork`（个人作品集网站）  
> 目标仓库：`chongchanhowl/chongchanhowl.github.io`  
> 最终网站：`https://zhongzhenghao.work`（自定义域名生效后）

---

## 〇、本地预览服务器（编辑内容前必看）

`admin.html` 后台编辑器必须靠一个本地服务器才能打开。这个服务器跑在你自己的 Mac 上，常驻运行后即可随时访问。

### 1. 启动服务器（在 Mac 自带的「终端.app」里粘贴这一行）

```bash
nohup python3 -m http.server 8090 --directory /Users/zhenghao/WorkBuddy/2026-07-28-16-00-27/zhenghaowork > /tmp/portfolio_server.log 2>&1 &
```

> 用 `--directory` 直接指定网站目录，不依赖 `cd`，避免服务器跑错目录（否则会 404）。  
> 用 `nohup ... &` 是为了让服务器在你关闭终端后依然运行。

### 2. 访问地址

| 用途 | 地址 |
|---|---|
| 网站前台预览 | http://localhost:8090/index.html |
| 后台内容编辑器 | http://localhost:8090/admin.html |

### 3. 验证是否启动成功

浏览器能打开上面地址即正常。若打不开，在终端执行下面命令确认端口在监听：

```bash
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8090/index.html
```

返回 `200` 表示正常；返回 `000` 表示服务器没在运行，重新跑第 1 步的启动命令即可。

### 4. 停止服务器（一般不需要）

```bash
lsof -ti:8090 | xargs kill -9
```

### 5. 注意事项

- 服务器进程属于你的 Mac 本地会话，WorkBuddy 对话窗口关闭**不会**影响它（前提是用第 1 步的 `nohup` 方式启动）。
- 重启电脑后服务器会停止，重新跑第 1 步两行命令即可恢复。
- 端口 `8090` 若被其他程序占用，把命令里的 `8090` 改成其他数字（如 `9000`），访问地址同步改掉。

---

## 一、先理解三个关键点

### 1. 你手上其实有两套工具

| 工具 | 作用 | 你用它来做什么 |
|---|---|---|
| `http://localhost:8090/admin.html` | 网站后台内容编辑器 | 改文字、换图片、添加/修改项目、调标题 |
| **GitHub Desktop** | 文件同步工具 | 把改好的文件上传到 GitHub 仓库 |

它们不是二选一，而是**接力关系**：

```
admin.html 编辑内容 → 导出 ZIP
        ↓
解压 ZIP，把 data.js + images/ + videos/ 复制到克隆文件夹
        ↓
GitHub Desktop：Commit + Push
        ↓
GitHub Pages 自动重新发布 → 线上网站更新
```

### 2. 「克隆」只做一次

克隆 = 把 GitHub 上的空仓库下载到你电脑。之后不需要再克隆，**直接在克隆出来的文件夹里改，然后 Commit + Push**。

### 3. 后台导出的 ZIP ≠ 整个网站

后台「导出文件包」只包含**内容**：
- `data.js`（所有文字、项目数据）
- `images/`（项目图片）
- `videos/`（若有上传视频）

它**不包含**网站框架文件：
- `index.html`、`about.html`、`work.html`、`project.html`、`contact.html`
- `style.css`、`main.js`、`store.js`、`zip.js`

所以：
- **第一次上传**：必须先传整套 `zhenghaowork` 网站框架，再用导出包覆盖最新内容。
- **以后更新**：只用导出包覆盖 `data.js` + `images/`（+ `videos/`）即可。

---

### 4. 认清「编辑态」与「部署态」的区别（很重要）

你在 `admin.html` 后台编辑时，网站数据存在**两种形态**。理解它能避免很多困惑（比如"为什么后台显示旧内容""为什么清缓存后回退了"）：

| | 编辑态（正在 admin.html 里编辑时） | 部署态（导出 ZIP → 上传 GitHub 后） |
|---|---|---|
| 图片存放 | 以 base64 编码内嵌在**浏览器本地**（IndexedDB / localStorage） | 被拆成 `images/xxx.jpg` 独立文件，`data.js` 只存相对路径 |
| 数据载体 | 你的浏览器本地，不在磁盘文件里 | 磁盘上的 `data.js` + `images/` 文件夹，随 GitHub 发布 |
| GitHub 能否加载 | 不能（它只是你本地的草稿） | 能（这才是线上真实运行的形态） |

**关键结论：**

1. **后台导出的 ZIP 会自动完成"图片拆分"**——把内嵌的 base64 转成 `images/` 下的真实图片文件、`data.js` 只保留路径引用。你**不需要额外改代码**来实现这一步，它已经内置在导出逻辑里。
2. **因此"升级图片方案（方案 B：独立文件 + 路径引用）"不会影响你之后上传 GitHub 或绑定域名**——因为部署态本来就是独立文件路径，而不是 base64 内嵌。反观"编辑态"的 base64 内嵌图无法真正懒加载（data.js 整体下载），那是本地预览的性能瓶颈；一旦导出部署，独立文件本身支持浏览器按需加载，性能更好。
3. **改后台 ≠ 改线上**：admin.html 的内容只存在你浏览器本地，必须走「导出 ZIP → 解压覆盖 → Push」才会同步到线上。
4. **清浏览器缓存会让后台回到默认态**：本地数据被清空后，admin 会重新读取磁盘上 `data.js` 的默认内容。如果你之前编辑过但没导出，改动会丢失——所以**重要修改记得及时导出 ZIP 备份**。

> 一句话记住：编辑态是你手里的草稿（base64 在内嵌浏览器），部署态是线上跑的成品（独立文件在磁盘/GitHub）。中间靠"导出 ZIP"这道工序转换。

---

## 二、第一次上传（完整步骤）

### 步骤 1：打开本地后台，导出最新内容

1. 在浏览器打开：`http://localhost:8090/admin.html`
2. 确认内容是你想要的最新版本。
3. 在后台里找到「导出文件包」按钮，点击导出。
4. 下载得到一个 `zhenghaowork-package.zip`，先留着，不要马上解压。

> 这一步保证 `data.js` 里的内容是你最新编辑的版本（后台的数据存在浏览器本地，不是实时写回磁盘文件）。

### 步骤 2：安装并登录 GitHub Desktop

1. 下载地址：https://desktop.github.com/
2. 安装后打开，用你的 GitHub 账号登录。

### 步骤 3：克隆仓库

1. 在 GitHub Desktop 里，你应该能在列表里看到 `chongchanhowl/chongchanhowl.github.io`。
2. 选中它，点「Clone chongchanhowl/chongchanhowl.github.io」。
3. 弹窗里确认：
   - Repository URL：`https://github.com/chongchanhowl/chongchanhowl.github.io.git`
   - Local Path：默认 `/Users/zhenghao/Documents/GitHub/chongchanhowl.github.io`
4. 直接点右下角 **Clone**。

克隆完成后，你的电脑里会多出一个空文件夹：

```
/Users/zhenghao/Documents/GitHub/chongchanhowl.github.io/
```

这就是以后要反复用到的「克隆文件夹」。

### 步骤 4：把完整网站复制进克隆文件夹

1. 打开本地项目文件夹：
   ```
   /Users/zhenghao/WorkBuddy/2026-07-28-16-00-27/zhenghaowork/
   ```
2. 把 `zhenghaowork` 里的**全部文件**复制（不是移动）到：
   ```
   /Users/zhenghao/Documents/GitHub/chongchanhowl.github.io/
   ```
3. 完成后，克隆文件夹里应该有 `index.html`、`admin.html`、`style.css`、`main.js`、`data.js`、`images/` 等。

### 步骤 5：用导出的 ZIP 覆盖最新内容

1. 解压步骤 1 得到的 `zhenghaowork-package.zip`。
2. 把解压出来的 `data.js` 和 `images/`（以及 `videos/`，如果有的话）复制到克隆文件夹里，**覆盖同名文件**。
3. 这一步确保 GitHub 上的版本包含你最新编辑的内容。

### 步骤 6：在 GitHub Desktop 里提交并上传

1. 回到 GitHub Desktop，左侧会显示你刚刚放进去的所有文件。
2. 下方 Summary 输入框里写一句说明，例如：
   ```
   init portfolio website
   ```
3. 点 **Commit to main**。
4. 点右上角 **Push origin**。
5. 等待上传完成。

### 步骤 7：开启 GitHub Pages

1. 打开浏览器：`https://github.com/chongchanhowl/chongchanhowl.github.io`
2. 点 **Settings** → 左侧 **Pages**。
3. Source 选择 `Deploy from a branch`。
4. Branch 选 `main`，目录选 `/(root)`，保存。
5. 等待 1–3 分钟，访问 `https://chongchanhowl.github.io` 应该能看到网站。

---

## 三、以后日常更新内容

之后每次你只改了内容（文字、图片、项目），只需要做三步：

1. 打开 `http://localhost:8090/admin.html` 编辑 → 点「导出文件包」。
2. 解压 ZIP，把 `data.js` + `images/`（+ `videos/`）复制到：
   ```
   /Users/zhenghao/Documents/GitHub/chongchanhowl.github.io/
   ```
   覆盖同名文件。
3. 在 GitHub Desktop 里：
   - 写 Summary，例如：`update project content`
   - 点 **Commit to main**
   - 点 **Push origin**

GitHub Pages 会在几分钟内自动重新发布。

---

## 四、常见问题

**Q：我可以直接把 `zhenghaowork` 整个文件夹拖进 GitHub Desktop 吗？**  
A：不要拖整个文件夹，要拖里面的文件。克隆文件夹的名字必须保持 `chongchanhowl.github.io`，GitHub Desktop 才能识别它。

**Q：Push 之后网站为什么没变化？**  
A：GitHub Pages 有 1–3 分钟缓存。另外注意：你只 Commit 还不行，必须点 **Push origin** 才真正上传到 GitHub。

**Q：为什么我看到的线上版本不是最新的？**  
A：确认你导出 ZIP 前在 admin.html 里看到的内容是最新的；确认覆盖进了克隆文件夹；确认 Push 成功。

**Q：以后换电脑了怎么办？**  
A：在新电脑安装 GitHub Desktop，登录后同样「Clone」这个仓库即可。但你的内容源始终应该是 `localhost:8090/admin.html` 里的编辑 + 导出。

**Q：我在后台换了一张图，为什么线上看起来还是模糊？**  
A：后台的图片压缩参数只对"之后**新上传**"的图生效。已经存在浏览器本地存储里的旧图（用的是旧压缩参数）不会自动变清晰——必须先在 admin 里**删除那张旧图、重新上传同一张**，再保存 → 导出 ZIP 覆盖 → 部署，才会变清晰。

**Q：上传高清长图会让网站变慢吗？**  
A：导出部署后，图片是独立文件（`images/` 下），浏览器按需加载，比编辑态的 base64 内嵌更友好。但单张图体积过大会拖慢该图本身加载；当前项目图已设为 **2000 宽 / 0.95 质量**（网页显示区约 1400px，肉眼与更高分辨率无差，但体积约减半），是"清晰 vs 体积"的折中值。若还不够清晰，可进一步提高宽度或切片上传。

---

## 五、后台按钮说明

后台 `admin.html` 顶部有四个按钮，各自的作用如下：

| 按钮 | 作用 | 什么时候用 |
|---|---|---|
| **预览网站** | 新标签打开前台首页，看编辑后的实际效果 | 改完内容想确认显示效果时 |
| **导入 data.js** | 从磁盘选一个 `data.js` 文件，把里面的内容加载到后台 | 拿到别人的导出包、或想恢复之前导出的版本时 |
| **恢复默认** | 清除浏览器中存储的所有编辑数据，恢复到磁盘 `data.js` 的原始内容 | 见下方详细说明 |
| **导出文件包** | 把当前后台编辑的内容打包成 ZIP（含 data.js + images/ + videos/） | 每次编辑完准备上传 GitHub 前必做 |

### 「恢复默认」按钮详解

**它做什么：**

点击后会弹出确认框，确认后执行以下操作：
1. **清除浏览器 IndexedDB** 中存储的网站数据（你在后台编辑的所有内容）
2. **清除浏览器 localStorage** 中的备份数据
3. **重新读取磁盘上 `data.js` 文件**的原始内容，作为后台的初始数据
4. 刷新后台界面，显示 `data.js` 里的默认内容

**什么时候需要用它：**

- **后台显示的内容和预期不一致**：比如你之前编辑过、清了浏览器缓存后后台显示旧版本，可以用「恢复默认」重置到 `data.js` 的干净状态，然后重新导入最新的导出包。
- **想从干净状态重新开始**：如果你做了大量实验性修改、想全部丢弃回到初始版本。
- **导入新的导出包前**：如果你拿到了一个最新的 `zhenghaowork-package.zip`，想确保后台干净后再导入，可以先「恢复默认」再「导入 data.js」。

**重要提醒：**

- 「恢复默认」**只清除浏览器本地数据，不会删除磁盘上的任何文件**。你的 `data.js`、`images/`、`videos/` 文件完全不受影响。
- 如果你之前在后台编辑过内容但**没有导出 ZIP 备份**，点「恢复默认」后这些编辑会**永久丢失**。所以养成习惯：每次编辑完先「导出文件包」备份，再做其他操作。
- 「恢复默认」恢复的是**磁盘 `data.js` 的内容**——也就是说，如果你之前用导出包覆盖过 `data.js`，恢复的就是那个覆盖后的版本；如果从没覆盖过，恢复的就是最初模板的默认内容。

---

## 六、路线总览

```
本地编辑（admin.html）
        │
        ▼
导出 zhenghaowork-package.zip（data.js + images/ + videos/）
        │
        ▼
解压 → 覆盖到 /Users/zhenghao/Documents/GitHub/chongchanhowl.github.io/
        │
        ▼
GitHub Desktop：Commit → Push origin
        │
        ▼
GitHub Pages 自动发布
        │
        ▼
线上访问：zhongzhenghao.work（自定义域名生效后）
```
