const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 8080;
const ANT_V_API = 'https://antv-studio.alipay.com/api/gpt-vis';

function loadDotEnv() {
    const envPath = path.join(__dirname, '.env');
    if (!fs.existsSync(envPath)) return;
    fs.readFileSync(envPath, 'utf8').split(/\r?\n/).forEach(function (line) {
        if (!line || line.trim().startsWith('#')) return;
        const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
        if (!match || process.env[match[1]] != null) return;
        let value = match[2].trim();
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
            value = value.slice(1, -1);
        }
        process.env[match[1]] = value;
    });
}
loadDotEnv();

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
};

function proxyToAntV(res, body) {
    const url = new URL(ANT_V_API);
    const options = {
        hostname: url.hostname,
        port: 443,
        path: url.pathname,
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(body),
        },
    };

    const apiReq = https.request(options, function (apiRes) {
        let data = '';
        apiRes.on('data', function (chunk) { data += chunk; });
        apiRes.on('end', function () {
            res.writeHead(apiRes.statusCode, {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
            });
            res.end(data);
        });
    });

    apiReq.on('error', function (err) {
        console.error('Proxy error:', err.message);
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, errorMessage: '代理请求失败: ' + err.message }));
    });

    apiReq.write(body);
    apiReq.end();
}

function serveStatic(filePath, res) {
    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    fs.readFile(filePath, function (err, data) {
        if (err) {
            res.writeHead(err.code === 'ENOENT' ? 404 : 500);
            res.end(err.code === 'ENOENT' ? 'Not Found' : 'Server Error');
            return;
        }
        res.writeHead(200, { 'Content-Type': contentType });
        res.end(data);
    });
}

function callHandler(handler, req, res, bodyText) {
    let parsed = {};
    if (bodyText) {
        try { parsed = JSON.parse(bodyText); }
        catch (e) { parsed = {}; }
    }
    const fakeReq = { method: req.method, headers: req.headers, body: parsed, url: req.url };
    let statusCode = 200;
    const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' };
    const fakeRes = {
        setHeader: function (key, value) { headers[key] = value; },
        status: function (code) { statusCode = code; return this; },
        json: function (obj) {
            res.writeHead(statusCode, headers);
            res.end(JSON.stringify(obj));
        },
        end: function (data) {
            res.writeHead(statusCode, headers);
            res.end(data || '');
        }
    };
    Promise.resolve(handler(fakeReq, fakeRes)).catch(function () {
        if (!res.headersSent) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: '服务器错误' }));
        }
    });
}

const server = http.createServer(function (req, res) {
    if (req.method === 'OPTIONS') {
        res.writeHead(204, {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type',
        });
        res.end();
        return;
    }

    const pathname = decodeURIComponent((req.url || '/').split('?')[0]);

    if (req.method === 'POST' && (pathname === '/api/generate' || pathname === '/api/ai-assist')) {
        let body = '';
        req.on('data', function (chunk) {
            body += chunk;
            if (body.length > 2_000_000) req.destroy();
        });
        req.on('end', function () {
            if (pathname === '/api/generate') {
                console.log('[API] Generating chart...');
                proxyToAntV(res, body);
                return;
            }
            console.log('[API] AI assist');
            callHandler(require('./api/ai-assist'), req, res, body);
        });
        return;
    }

    if (req.method === 'GET' && pathname === '/api/ai-status') {
        callHandler(require('./api/ai-status'), req, res, '');
        return;
    }

    const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const filePath = path.normalize(path.join(__dirname, rel));
    if (filePath !== __dirname && !filePath.startsWith(__dirname + path.sep)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
    }
    serveStatic(filePath, res);
});

server.listen(PORT, function () {
    console.log('Server running at http://localhost:' + PORT);
});
