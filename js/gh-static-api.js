/* lyc_0817 · 2026-12-09 11:45:00 · DeepSeek-V4.1-Flash · GitHub Pages 静态接口垫片
 * 功能：GitHub Pages 只能托管静态文件，没有 Node 后端。本脚本在页面最早期接管 window.fetch，
 *       拦截所有 /api/* 请求，用 data/*.json 就地合成与原后端一致的 {code,message,data} 响应，
 *       使商品列表、搜索、详情、分类、评价、页面文案在纯静态环境下仍可完整浏览。
 * 说明：写接口（登录、注册、下单、后台增删改、AI）按演示策略统一返回失败，
 *       前端原有容错逻辑会把页面保留在「未登录 / 只读」状态，不会白屏。
 */
(function () {
    if (window.__lycStaticApiReady) return;
    window.__lycStaticApiReady = true;

    /* 以本脚本自身位置反推站点根目录，兼容 https://user.github.io/仓库名/ 与根域两种部署 */
    var lyc_self = document.currentScript;
    var LYC_ROOT = lyc_self && lyc_self.src ? new URL("../", lyc_self.src).href : new URL("./", location.href).href;

    var lyc_cache = {};

    function lycLoad(lyc_name) {
        if (!lyc_cache[lyc_name]) {
            lyc_cache[lyc_name] = fetch(LYC_ROOT + "data/" + lyc_name + ".json", { cache: "no-cache" })
                .then(function (lyc_res) {
                    if (!lyc_res.ok) throw new Error("无法读取 data/" + lyc_name + ".json");
                    return lyc_res.json();
                })
                .then(function (lyc_json) {
                    return Array.isArray(lyc_json.data) ? lyc_json.data : [];
                });
        }
        return lyc_cache[lyc_name];
    }

    function lycReply(lyc_status, lyc_packet) {
        return new Response(JSON.stringify(lyc_packet), {
            status: lyc_status,
            headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
        });
    }

    function lycOk(lyc_data) {
        return lycReply(200, { code: 0, message: "成功", msg: "成功", data: lyc_data });
    }

    function lycFail(lyc_status, lyc_msg) {
        return lycReply(lyc_status, { code: lyc_status, message: lyc_msg, msg: lyc_msg, data: null });
    }

    /* 分页对象：与后端 paged() 的字段完全一致 */
    function lycPaged(lyc_list, lyc_query) {
        var lyc_size = Math.max(1, Math.min(100, parseInt(lyc_query.get("size") || "10", 10) || 10));
        var lyc_total = lyc_list.length;
        var lyc_maxPage = Math.max(1, Math.ceil(lyc_total / lyc_size));
        var lyc_page = Math.max(1, Math.min(lyc_maxPage, parseInt(lyc_query.get("page") || "1", 10) || 1));
        var lyc_start = (lyc_page - 1) * lyc_size;
        return {
            list: lyc_list.slice(lyc_start, lyc_start + lyc_size),
            total: lyc_total,
            page: lyc_page,
            size: lyc_size
        };
    }

    async function lycRoute(lyc_url, lyc_method) {
        var lyc_u = new URL(lyc_url, location.origin);
        var lyc_at = lyc_u.pathname.indexOf("/api/");
        var lyc_path = lyc_at > -1 ? lyc_u.pathname.slice(lyc_at) : lyc_u.pathname;
        var lyc_q = lyc_u.searchParams;

        /* ---------- 只读接口：商品 ---------- */
        if (lyc_path === "/api/shop/products" || lyc_path === "/api/shop/search") {
            var lyc_list = (await lycLoad("products")).slice();
            var lyc_kw = (lyc_q.get("q") || "").trim().toLowerCase();
            var lyc_cat = (lyc_q.get("category") || "").trim();
            var lyc_brand = (lyc_q.get("brand") || "").trim();
            if (lyc_kw) {
                lyc_list = lyc_list.filter(function (lyc_p) {
                    return [lyc_p.name, lyc_p.brand, lyc_p.category].join(" ").toLowerCase().indexOf(lyc_kw) > -1;
                });
            }
            if (lyc_cat) lyc_list = lyc_list.filter(function (lyc_p) { return lyc_p.category === lyc_cat; });
            if (lyc_brand) lyc_list = lyc_list.filter(function (lyc_p) { return lyc_p.brand === lyc_brand; });
            return lycOk(lyc_q.has("page") ? lycPaged(lyc_list, lyc_q) : lyc_list);
        }

        /* ---------- 商品详情 ---------- */
        var lyc_detail = lyc_path.match(/^\/api\/shop\/products\/(\d+)$/);
        if (lyc_detail) {
            var lyc_id = parseInt(lyc_detail[1], 10);
            var lyc_all = await lycLoad("products");
            var lyc_one = lyc_all.find(function (lyc_p) { return Number(lyc_p.id) === lyc_id; });
            return lyc_one ? lycOk(lyc_one) : lycFail(404, "商品不存在");
        }

        /* ---------- 分类 ---------- */
        if (lyc_path === "/api/shop/categories") return lycOk(await lycLoad("categories"));

        /* ---------- 评价 ---------- */
        if (lyc_path === "/api/shop/comments") {
            var lyc_pid = parseInt(lyc_q.get("productId") || "0", 10);
            var lyc_cmts = await lycLoad("comments");
            var lyc_pick = lyc_pid ? lyc_cmts.filter(function (lyc_c) { return Number(lyc_c.productId) === lyc_pid; }) : lyc_cmts.slice();
            return lycOk(lyc_q.has("page") ? lycPaged(lyc_pick, lyc_q) : lyc_pick);
        }

        /* ---------- 页面文案配置：静态版不提供覆盖值，前端自动回落到 HTML 原文 ---------- */
        if (/^\/api\/shop\/content\/[\w-]+$/.test(lyc_path)) return lycOk({ values: {} });

        /* ---------- 会话与写接口：静态演示站一律不开放 ---------- */
        if (lyc_path === "/api/auth/me") return lycFail(401, "演示站点未开放登录");
        if (lyc_path === "/api/auth/logout") return lycOk(null);
        if (/^\/api\/auth\/(login|register)$/.test(lyc_path)) return lycFail(403, "静态演示站不开放注册登录，请在本机运行 node server.js 体验");
        if (lyc_path.indexOf("/api/admin/") === 0) return lycFail(403, "静态演示站不开放后台写入");
        if (lyc_path.indexOf("/api/ai/") === 0) return lycFail(503, "静态演示站未接入模型服务");

        return lycFail(404, "接口不存在");
    }

    var lyc__fetch = window.fetch ? window.fetch.bind(window) : null;

    window.fetch = function (lyc_input, lyc_init) {
        var lyc_url = typeof lyc_input === "string" ? lyc_input : (lyc_input && lyc_input.url) || "";
        var lyc_method = ((lyc_init && lyc_init.method) || (lyc_input && lyc_input.method) || "GET").toUpperCase();
        var lyc_isApi = false;
        try {
            lyc_isApi = new URL(lyc_url, location.origin).pathname.indexOf("/api/") > -1;
        } catch (lyc_e) {
            lyc_isApi = lyc_url.indexOf("/api/") > -1;
        }
        if (lyc_isApi) {
            if (lyc_method !== "GET" && lyc_method !== "HEAD" && lyc_url.indexOf("/api/auth/logout") === -1) {
                return Promise.resolve(lycFail(503, "静态演示站为只读浏览版，写操作不开放"));
            }
            return Promise.resolve(lycRoute(lyc_url, lyc_method)).catch(function (lyc_err) {
                console.error("[lyc-static-api]", lyc_err);
                return lycFail(500, lyc_err.message || "静态数据读取失败");
            });
        }
        if (lyc__fetch) return lyc__fetch(lyc_input, lyc_init);
        return Promise.reject(new Error("当前环境不支持 fetch"));
    };

    console.log("[lyc-static-api] 已启用静态接口垫片，站点根目录：" + LYC_ROOT);
})();
