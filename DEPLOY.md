# 部署到 GitHub Pages

## 一、准备

确保 `site/` 目录里有这些文件：

```
index.html
README.md
assets/style.css
assets/data.js
assets/app.js
```

## 二、推送到 GitHub

在 `site/` 目录下打开终端：

```bash
git init
git add .
git commit -m "女仆RPG 规则数据库"
git branch -M main
git remote add origin https://github.com/<用户名>/<仓库名>.git
git push -u origin main
```

如果已有仓库，并且想把本站放在子目录（推荐，干净）：

```bash
# 假设你的仓库 clone 在 D:\my-repo
mkdir D:\my-repo\docs
copy /Y index.html   D:\my-repo\docs\
copy /Y README.md    D:\my-repo\docs\
xcopy /E /I /Y assets D:\my-repo\docs\assets

cd D:\my-repo
git add docs
git commit -m "add: 女仆RPG 规则数据库"
git push
```

## 三、开启 Pages

1. 打开仓库页面 → **Settings**
2. 左侧栏 → **Pages**
3. **Source**：`Deploy from a branch`
4. **Branch**：`main`
5. **Folder**：
   - 站点在仓库根目录 → `/ (root)`
   - 站点在 `docs/` → `/docs`
6. 点 **Save**

等 1–2 分钟，页面顶部会出现绿色的站点地址：

```
https://<用户名>.github.io/<仓库名>/
```

## 四、常见问题

**404 打不开**
- 确认 `index.html` 在所选目录的**根**，不是子目录
- 确认仓库是 public（免费账号的 Pages 不支持私有库）

**样式没生效 / 一直旧版**
- 浏览器缓存。改 `index.html` 里的引用：

```html
<link rel="stylesheet" href="assets/style.css?v=2">
<script src="assets/data.js?v=2"></script>
<script src="assets/app.js?v=2"></script>
```

每次更新把 `v=2` 往上加。

**想用自己的域名**
- Settings → Pages → Custom domain 填域名
- 在域名服务商加一条 CNAME 记录指向 `<用户名>.github.io`

**更新内容**
```bash
cd site
python ..\_tools\build_site_data.py   # 重新打包数据
git add -A && git commit -m "update data" && git push
```

## 五、其他托管方式

不想用 Pages 的话，这些也都行，且都是免费：

| 平台 | 做法 |
| --- | --- |
| **Netlify** | 把 `site/` 文件夹直接拖进 app.netlify.com 的 Deploy 区域 |
| **Vercel** | `npx vercel --prod`，或导入 GitHub 仓库 |
| **Cloudflare Pages** | 连仓库，Build command 留空，Output directory 填 `site` |

三者都不需要改任何配置——纯静态文件直接能跑。
