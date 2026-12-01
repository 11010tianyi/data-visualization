# DataViz Studio

一个数据可视化工具：原有通用图表仍走 AntV，另外加入生信常见图、页面级的静态图 / 交互图切换，以及可选的 DeepSeek 助手。

![图表预览](https://mdn.alipayobjects.com/one_clip/afts/img/92hOS6_61tYAAAAARdAAAAgAoEACAQFr/original)

## 功能特性

- 📊 **通用图表**：折线图、柱状图、饼图、散点图、雷达图、桑基图、漏斗图、地图等原有类型仍然可用
- 🧬 **生信图**：火山图、MA 图、表达热图、PCA、基因集韦恩图、UpSet、GO/KEGG 条形图和气泡图、表达量箱线、表达谱折线。上传后会按列名猜测 log2FC、padj、基因、样本等角色
- 🔀 **页面级出图模式**：页头在「静态图」和「交互图」之间切换，两套模式共用同一次上传、同一套模板和同一个图型选择。默认是静态图
- 📁 **多格式支持**：TSV、CSV、Excel (.xlsx/.xls)
- 🎨 **3 种主题**：默认浅色、学术风格、深色主题
- 📥 **模板下载**：通用模板和生信模板分两栏
- 💾 **导出**：静态图导出 PNG / PDF。交互图也可以把当前画面存成 PNG / PDF
- 🤖 **可选生信助手**：配置 `DEEPSEEK_API_KEY` 后出现。没有密钥时，页面上不显示助手

## 静态图和交互图

页头只有一个开关，不是每张图单独切换。

- **静态图**：PCA、富集条形、韦恩、箱线、表达谱以及原来的通用图仍请求 `/api/generate`。火山图和 MA 图在浏览器里绘制，虚线使用同一套 `|log2FC|` 和 `p` 阈值。热图带行列聚类树，UpSet 带集合大小，富集气泡按显著性上色。这些 AntV 画不出的几何导出为 PNG。
- **交互图**：同一份表格用 [Apache ECharts](https://echarts.apache.org/) 渲染，可以悬停、缩放和切换图例。火山图和 MA 图使用同样的阈值虚线。热图旁边画出同一棵聚类树。地图类没有加载地理底图，交互模式改为比较表里的数值。词云脚本加载失败时改为条形图。
- **热图 Z-score**：默认关闭。不勾选时按原始数值上色，几乎不变的基因不会被拉成强烈红蓝。勾选后才按行做 Z-score，聚类也改用标准化后的矩阵，图上会写明。

## 本地开发

### 1. 克隆项目

```bash
git clone https://github.com/yourusername/data-visualization.git
cd data-visualization
```

### 2. 启动本地服务器

```bash
node server.js
```

访问 http://localhost:8080

可以先下载侧栏里的「火山图」或「表达热图」模板，再上传，选中对应图型后点生成。页头切换「交互图」会用同一份数据重画。

```bash
npm test
```

`npm test` 只检查列识别、图数据形状、ECharts 配置和「没有密钥就不启用助手」，不会请求 DeepSeek，也不会部署。

### 3. 停止服务器

```bash
# 如果端口被占用，先杀掉进程
kill $(lsof -t -i:8080)
```

## 部署到 Vercel（推荐）

### 方案一：使用 Vercel CLI

#### 1. 安装 Vercel CLI

```bash
npm i -g vercel
```

#### 2. 登录 Vercel

```bash
vercel login
```

#### 3. 部署

```bash
vercel
```

按提示操作，Vercel 会自动识别 `api/` 目录下的 Serverless Functions。

### 方案二：GitHub 集成（自动部署）

#### 1. 推送代码到 GitHub

```bash
# 初始化 git（如果还没做）
git init
git add .
git commit -m "Initial commit"

# 创建 GitHub 仓库并推送
git remote add origin https://github.com/yourusername/data-visualization.git
git push -u origin main
```

#### 2. 连接 Vercel

1. 访问 [vercel.com](https://vercel.com)
2. 点击 "Add New Project"
3. 选择你的 GitHub 仓库
4. 点击 "Deploy"，Vercel 会自动配置好一切

#### 3. 自动更新

每次推送到 GitHub，Vercel 会自动重新部署。不要在仓库里保存密钥。

### DeepSeek 助手（可选）

助手默认调用 `https://api.deepseek.com/v1/chat/completions`，模型为 `deepseek-chat`。密钥只放在服务端环境变量 `DEEPSEEK_API_KEY`：

1. 打开 Vercel 项目的 **Settings → Environment Variables**
2. 新增 `DEEPSEEK_API_KEY`，值用你自己的 DeepSeek 密钥
3. 重新部署后，页面会请求 `GET /api/ai-status`。只有返回 `enabled: true` 时才显示「生信助手」

本地如果要试助手，在项目根目录新建 `.env`（这个文件已被忽略，不要提交）：

```bash
DEEPSEEK_API_KEY=
```

等号后面填密钥，然后重新运行 `node server.js`。`.env.example` 里只有空变量名，没有任何真实密钥。

没有配置这个变量时，助手卡片不会出现，静态图和交互图不受影响。助手不会把密钥写进浏览器、日志或接口响应。它只选择本页已有的图型和列，再由页面自己出图，最后根据算出的计数写解读，模型本身不画图。

单次模型请求限时 8 秒，并收紧表格摘要，避免在 Vercel Hobby 大约 10 秒的函数上限里被平台直接掐断。若仍超时，页面会显示中文说明。`vercel.json` 里 `api/ai-assist.js` 的 `maxDuration` 仍是 30 秒，给实际允许更长时间的计划留下余量；Hobby 往往会忽略这个值。不需要为了使用助手而升级付费计划。

## 项目结构

```
data-visualization/
├── index.html          # 前端页面
├── js/                 # 列识别、ECharts 配置、本地静态图、页面接线
├── server.js           # 本地开发服务器（AntV 代理 + 助手接口）
├── api/
│   ├── generate.js     # Vercel：代理 AntV
│   ├── ai-status.js    # Vercel：只返回助手是否已配置
│   └── ai-assist.js    # Vercel：用环境变量里的 DeepSeek 密钥规划出图并写解读
├── test/               # node 断言，不访问外部模型
├── vercel.json         # Vercel 配置
├── .env.example        # 只列出变量名
├── 相关性资源集/
│   └── DataViz_Studio_全网高相关性项目清单.md
└── README.md
```

相关性资源集说明：[`相关性资源集/DataViz_Studio_全网高相关性项目清单.md`](相关性资源集/DataViz_Studio_全网高相关性项目清单.md) 按现在的产品来打分：生信图、整页静态/交互切换，以及只规划本站图型的可选助手。链接在写入时核过；该目录仍只是文档，不参与构建。

## API 说明

### POST /api/generate

生成图表的 API 端点。

**请求体：**

```json
{
  "type": "line",
  "title": "月度销售趋势",
  "data": [
    {"time": "2024-01", "value": 120},
    {"time": "2024-02", "value": 150}
  ],
  "width": 800,
  "height": 500
}
```

**响应：**

```json
{
  "success": true,
  "resultObj": "https://mdn.alipayobjects.com/.../chart.png"
}
```

### GET /api/ai-status

返回 `{ "enabled": true }` 或 `{ "enabled": false }`。不返回密钥。前端只在 `enabled` 为 true 时显示助手。

### POST /api/ai-assist

`stage` 为 `plan` 或 `analyze`。服务端读取 `DEEPSEEK_API_KEY` 后调用 DeepSeek。未配置时返回 503，并且 `enabled` 为 false。

## 支持的图表类型

| 类别 | 图表 |
|------|------|
| 生信常用 | 火山图、MA 图、表达热图、PCA、基因集韦恩图、UpSet、GO/KEGG 条形图、GO/KEGG 气泡图、表达量箱线、表达谱折线 |
| 时间序列 | 折线图、面积图、双轴图 |
| 比较分析 | 条形图、柱状图、直方图、雷达图 |
| 占比分析 | 饼图、矩形树图、水波图 |
| 关系分析 | 散点图、桑基图、韦恩图、网络图 |
| 分布分析 | 箱线图、小提琴图 |
| 流程分析 | 漏斗图、流程图、鱼骨图 |
| 层级结构 | 组织架构图、思维导图 |
| 地理可视化 | 区域地图、标记地图、路径地图 |
| 其他 | 词云图、数据表格 |

生信模板的列名贴近常见差异分析和富集结果，例如 `gene`、`log2FoldChange`、`padj`、`baseMean`，或基因×样本的表达矩阵。页面会尽量自动对上这些列，生成前仍可以在下拉框里改。

## 数据格式

### 标准格式（TSV/CSV）

```tsv
time	value	group
2024-01	120	系列A
2024-02	150	系列A
```

### 特殊格式

- **直方图**：单列数值
- **水波图**：`metric` + `percent`（0-1）
- **双轴图**：`month` + 多列数值
- **桑基图**：`source` + `target` + `value`

更多格式请参考页面中的模板下载。

## 技术栈

- 前端：原生 HTML + CSS + JavaScript
- 静态图：[AntV/GPT-Vis](https://github.com/antvis/GPT-Vis)
- 交互图：[Apache ECharts](https://echarts.apache.org/)
- 可选助手：[DeepSeek](https://api.deepseek.com/) `deepseek-chat`，密钥只放在 `DEEPSEEK_API_KEY`
- 后端：Node.js / Vercel Serverless Function
- 字体：Google Fonts (Poppins + Lora)


## 相关性资源集

[`相关性资源集/DataViz_Studio_全网高相关性项目清单.md`](相关性资源集/DataViz_Studio_全网高相关性项目清单.md) 根据本工具的定位（AntV/GPT-Vis、多图表类型、表格导入与导出等）整理，便于调研与对照；该目录仅为文档，不影响 Vercel 构建与 `api/` 行为。

## License

MIT
