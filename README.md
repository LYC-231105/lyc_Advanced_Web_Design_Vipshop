# 唯品会特卖商城（移动端仿站）· lyc_Advanced_Web_Design_Vipshop

> 高级网页设计 I 课程实践 · 选题「唯品会」
> 作者：梁钰承 · 学号 24001010817 · 选择器 / 变量统一前缀 `lyc_0817`

本项目是唯品会移动端商城（m.vip.com）的 1:1 布局还原，纯 HTML + CSS + 原生 JS，
无框架、无构建工具、无外部 CDN，图片全部本地化。

## 在线预览（GitHub Pages）

启用 Pages 后访问：

```
https://lyc-231105.github.io/lyc_Advanced_Web_Design_Vipshop/
```

本站是**只读浏览版**：商品列表、搜索、分类、详情、评价、优惠券、频道页全部可用；
注册登录、下单、后台增删改、AI 导购因没有后端服务，按演示策略返回提示。

## 页面清单

| 文件 | 说明 |
| --- | --- |
| `index.html` | 首页：大促顶区、三栏补贴橱窗、今日特卖、频道十宫格、品牌专场流 |
| `category.html` | 分类页：左侧栏 + 右侧分区商品 |
| `seckill.html` | 限时秒杀：分场次倒计时 |
| `detail.html?id=1` | 商品详情：图集、价格、SKU、评价、加购 |
| `cart.html` | 购物车：满减、优惠券、结算（localStorage 持久化） |
| `profile.html` | 个人中心 |
| `settings.html` | 设置 |
| `login.html` / `register.html` | 登录 / 注册 |
| `messages.html` | 消息中心 |
| `admin.html` | 后台管理界面 |
| `frontend/` | 频道页、领券中心、订单、收藏、评价分析与 AI 导购 |

## 目录结构

```
.
├── *.html              页面
├── css/                全局样式（Flexbox + CSS 变量）
├── js/                 页面脚本 + 公共工具 liang-common.js
│   └── gh-static-api.js  GitHub Pages 静态接口垫片（见下）
├── frontend/           频道 / 会员相关页面与脚本
├── img/                本地图片资源（webp / svg / ico）
├── data/               本地 JSON 数据源（商品 51 条、分类、评价、秒杀、横幅）
└── server.js           零依赖演示服务（本地运行用）
```

## GitHub Pages 上为什么能读到数据

原项目的页面统一通过 `fetch('/api/...')` 请求后端。GitHub Pages 只能托管静态文件，
无法运行 Node 后端，因此新增 `js/gh-static-api.js`：

- 在页面最早期接管 `window.fetch`，拦截所有含 `/api/` 的请求；
- 用 `data/products.json`、`data/categories.json`、`data/comments.json` 就地合成
  与后端完全一致的 `{code, message, data}` 响应（含 `q` / `category` / `page` / `size` 分页语义）；
- 站点根目录由脚本自身 `src` 反推，因此同时兼容
  `https://<user>.github.io/<repo>/` 与本地根域两种部署；
- 登录、注册、下单、后台写入、AI 接口统一返回失败，前端原有容错逻辑会保留「未登录 / 只读」状态，不会白屏。

## 本地运行

带接口的完整演示（推荐，零依赖）：

```bash
node server.js          # http://localhost:3000
```

只跑静态文件也可以（此时自动走上面的静态垫片）：

```bash
python -m http.server 8080
```

> 直接用 `file://` 打开时，浏览器会拦截 `fetch`，页面回退到 `js/liang-mock.js` 内嵌快照。

## 部署状态（GitHub Pages）

仓库 **Settings → Pages** 已配置为：

| 项 | 值 |
| --- | --- |
| Source | Deploy from a branch |
| Branch | `gh-pages` |
| Folder | `/(root)` |
| 站点地址 | https://lyc-231105.github.io/lyc_Advanced_Web_Design_Vipshop/ |

`main` 保存源码，`gh-pages` 是发布镜像（内容相同）。改完代码后同步推送两个分支即可更新线上站点：

```bash
git push origin main
git push origin main:gh-pages   # 触发 Pages 重新构建
```

仓库根目录已放置 `.nojekyll`，关闭 Jekyll 处理，保证 `js/`、`data/` 等目录原样发布。
