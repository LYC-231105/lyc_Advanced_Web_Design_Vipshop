/* 唯品会移动端商城 · 公网演示服务
 * lyc_0817 · 2026-12-09 11:40:00 · DeepSeek-V4.1-Flash
 * 说明：把 data/*.json 当作只读数据源，按 /api/shop/* 的约定返回 {code,message,data}，
 *       使静态站点在公网可直接浏览商品列表、详情、搜索与评价；写操作（后台/登录）不提供。
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = __dirname;
const PORT = process.env.PORT || 3000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8'
};

function readJSON(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(path.join(ROOT, 'data', file), 'utf8'));
  } catch (e) {
    return fallback;
  }
}

const DB = {
  products: readJSON('products.json', { data: [] }).data || [],
  comments: readJSON('comments.json', { data: [] }).data || [],
  categories: readJSON('categories.json', { data: [] }).data || []
};

function ok(res, data) {
  send(res, 200, { code: 0, message: '成功', msg: '成功', data: data });
}

function fail(res, status, message) {
  send(res, status, { code: status, message: message, msg: message, data: null });
}

function send(res, status, payload, type) {
  const body = typeof payload === 'string' ? payload : JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': type || 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*'
  });
  res.end(body);
}

function paged(list, query) {
  const size = Math.max(1, Math.min(100, parseInt(query.get('size') || '10', 10) || 10));
  const total = list.length;
  const maxPage = Math.max(1, Math.ceil(total / size));
  const page = Math.max(1, Math.min(maxPage, parseInt(query.get('page') || '1', 10) || 1));
  const start = (page - 1) * size;
  return { list: list.slice(start, start + size), total: total, page: page, size: size };
}

function filterProducts(query) {
  let list = DB.products.slice();
  const q = (query.get('q') || '').trim().toLowerCase();
  const category = (query.get('category') || '').trim();
  if (q) {
    list = list.filter(function (p) {
      return [p.name, p.brand, p.category].join(' ').toLowerCase().indexOf(q) > -1;
    });
  }
  if (category) list = list.filter(function (p) { return p.category === category; });
  return list;
}

function handleAPI(req, res, pathname, query) {
  /* 商品列表 / 搜索：带 page 参数时返回分页对象，否则返回数组（与后端一致） */
  if (pathname === '/api/shop/products' || pathname === '/api/shop/search') {
    const list = filterProducts(query);
    return ok(res, query.has('page') ? paged(list, query) : list);
  }

  /* 商品详情 */
  const m = pathname.match(/^\/api\/shop\/products\/(\d+)$/);
  if (m) {
    const id = parseInt(m[1], 10);
    const one = DB.products.find(function (p) { return Number(p.id) === id; });
    if (!one) return fail(res, 404, '商品不存在');
    return ok(res, one);
  }

  /* 分类 */
  if (pathname === '/api/shop/categories') return ok(res, DB.categories);

  /* 评价：按商品过滤，带 page 时返回分页对象 */
  if (pathname === '/api/shop/comments') {
    const pid = parseInt(query.get('productId') || '0', 10);
    const list = pid ? DB.comments.filter(function (c) { return Number(c.productId) === pid; }) : DB.comments.slice();
    return ok(res, query.has('page') ? paged(list, query) : list);
  }

  /* 页面文案配置：演示环境不提供覆盖值，前端会自动回落到 HTML 原文 */
  if (/^\/api\/shop\/content\/[\w-]+$/.test(pathname)) return ok(res, { values: {} });

  /* 其余写接口与后台接口：演示环境不开放 */
  if (pathname === '/api/auth/me') return fail(res, 401, '请先登录');
  if (pathname === '/api/auth/logout') return ok(res, null);
  if (pathname.indexOf('/api/admin/') === 0) return fail(res, 403, '演示环境不开放后台写入');
  if (pathname.indexOf('/api/ai/') === 0) return fail(res, 503, '演示环境未接入模型服务');
  return fail(res, 404, '接口不存在');
}

const server = http.createServer(function (req, res) {
  const url = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch (e) {
    return send(res, 400, 'Bad Request', 'text/plain; charset=utf-8');
  }

  if (pathname.indexOf('/api/') === 0) return handleAPI(req, res, pathname, url.searchParams);

  if (pathname === '/') pathname = '/index.html';

  const filePath = path.normalize(path.join(ROOT, pathname));
  if (filePath.indexOf(ROOT) !== 0) return send(res, 403, 'Forbidden', 'text/plain; charset=utf-8');

  fs.stat(filePath, function (err, stat) {
    if (err || !stat.isFile()) return send(res, 404, '404 Not Found', 'text/plain; charset=utf-8');
    const type = MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'public, max-age=300' });
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(PORT, '0.0.0.0', function () {
  console.log('商城演示服务已启动 http://0.0.0.0:' + PORT);
});
