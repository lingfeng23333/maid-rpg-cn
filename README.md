# 女仆RPG 规则数据库

《MAID: The Role-Playing Game》中文规则与随机表在线查询站。

## 这是什么

一个**纯静态**单页网站，无框架、无构建、无依赖。全部数据打包在 `assets/data.js` 里，
浏览器直接打开即可使用。适合挂在 GitHub Pages、Vercel、Netlify 或任何静态托管上。

## 本地预览

直接双击 `index.html` 就能看。

如果要用本地服务器（推荐，搜索和路由更稳）：

```bash
# 任选其一
python -m http.server 8000
npx serve .
```

然后访问 <http://localhost:8000>。

## 部署到 GitHub Pages

```bash
# 1. 建仓库（或用已有仓库的 /docs 目录）
git init
git add .
git commit -m "init: 女仆RPG 规则数据库"
git branch -M main
git remote add origin https://github.com/<你的用户名>/<仓库名>.git
git push -u origin main
```

然后在 GitHub 仓库页面：

1. **Settings → Pages**
2. **Source** 选 `Deploy from a branch`
3. **Branch** 选 `main`，目录选 `/ (root)`（如果放在 `docs/` 里就选 `/docs`）
4. 保存，等一两分钟

访问 `https://<你的用户名>.github.io/<仓库名>/` 即可。

> 如果仓库根目录还有别的东西，把本站文件全部放进 `docs/` 再选 `/docs` 更干净。

## 文件结构

```
site/
├── index.html          页面外壳
└── assets/
    ├── style.css       样式（含深色模式、手机适配）
    ├── data.js         全部数据（约 380 KB）
    └── app.js          渲染与交互逻辑
```

## 功能

- **六个分区**：总览 / 角色创建 / 核心规则 / 追加规则 / 服装与道具 / 译注
- **全文搜索**：跨所有表检索，命中词高亮
- **折叠卡片**：长表格默认收起，点标题展开
- **深色模式**：跟随系统
- **手机适配**：表格可横向滚动，配色表双列
- **URL 路由**：每个分区有独立锚点，可直接分享

## 数据来源

- 日文原作：神谷凉（Ryo Kamiya）／Sunset Games
- 英文翻译：尤恩·克鲁尼（Ewen Cluney）／Kuroneko Designs
- 中文整理：由英文版规则书翻译，并据日文原版补充了配色表与口音副表

## 内容清单

| 类别 | 数量 |
| --- | --- |
| 特殊特质（主表 + 19 张副表） | 148 条 |
| 女仆类型 | 6 种 |
| 色彩组合 | 21 组（原版完整表） |
| 出身 | 18 条 |
| 压力爆发 | 18 条 |
| 女仆能力 | 36 条 |
| 女仆武器 | 36 条 |
| 心理创伤 | 36 条 |
| 情结 | 36 条 |
| 随机事件（三世界观） | 36 条 |
| 服装 | 72 件 |
| 道具 | 215 件 |

## 更新数据

本站由 Python 脚本生成，源数据在上级目录的 `work/` 中：

```bash
python _tools/build_site_data.py   # 重新打包数据
```

改完直接刷新页面即可（记得给 `index.html` 里的资源加上版本号查询串来绕过缓存）。

## 版权

规则著作权归原作者与出版方所有。本站为非商业性质的个人跑团辅助工具。
