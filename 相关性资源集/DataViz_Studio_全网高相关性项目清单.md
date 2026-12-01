# DataViz Studio（本仓库）— 全网高相关性项目集合

> **说明**：本文档按当前产品重新锚定，不再只按早期「26 种通用 AntV 图」来打分。当前产品是：浏览器里上传 CSV/TSV/Excel，选择或让助手选择站点已经实现的图，在整页「静态图 / 交互图」之间切换，并导出 PNG/PDF。静态图里，通用图和一部分生信图走 AntV / GPT-Vis；火山图、MA 图、带聚类树的热图、UpSet 和富集气泡由浏览器绘制。交互图用 ECharts。可选的 DeepSeek 助手只根据列摘要选择本站已有图型，再根据程序算出的计数写解读，模型本身不画图。没有配置 `DEEPSEEK_API_KEY` 时助手不出现。  
> **排序规则**：按 **与本产品当前定位的相关性得分（10 分制，高→低）** 降序排列；同分大致按「浏览器里上传就能出图 → 专用生信图库 → 需要在 R/Python 里计算的包」分组。

**相关性打分维度（综合）**

1. **生信图覆盖**：火山 / MA、表达热图与聚类、PCA、基因集韦恩或 UpSet、GO/KEGG 条形或气泡是否是一等能力。  
2. **浏览器内导入—配置—导出**：是否用表格直接出图并带走 PNG/PDF 或可交互画面，而不是先写脚本。  
3. **静态与交互**：是否同时照顾投稿用静态图和可悬停、缩放的交互图。  
4. **助手只规划、站点自己出图**：若有 AI，它是不是选择已有图并解释结果，而不是另造一张图或假装做完统计检验。没有 AI 不扣到零分，但和本仓库的可选助手越像，这项越高。

本仓库不做的事会压低「表面相似、实际是另一类产品」的分数：差异表达、通路富集和多重检验如果必须由对方计算，而本站只消费已经算好的表，就不当作同一产品。

---

## 相关性排序总表（含链接直达）

| 排序 | 相关性 | 名称 | 类型 | 链接直达 | 一句话定位 |
|:---:|:---:|:---|:---|:---|:---|
| 1 | **10/10** | **DataViz Studio（本仓库线上页）** | 网页 | https://data-visualization-sage.vercel.app | 通用图加生信图，整页静态/交互切换，助手可选 |
| 2 | **9.5/10** | **SRplot** | 网页 | https://www.bioinformatics.com.cn/srplot | 生信科研图在线绘制，上传表后出火山、富集、热图等 |
| 3 | **9.5/10** | **ImageGP** | 网页 | https://www.bic.ac.cn/ImageGP/ | 免代码生信作图，覆盖差异、富集和热图一类常见图 |
| 4 | **9.5/10** | **Hiplot** | 网页 | https://hiplot.com.cn/ · https://hiplot.cn/ | 基础统计图和生信图都有，火山图等可在浏览器里配 |
| 5 | **9/10** | **ChiPlot** | 网页 | https://www.chiplot.online/ | 中文生信绘图站，图种多，工作流是上传后出图 |
| 6 | **9/10** | **iDEP** | 网页 | https://bioinformatics.sdstate.edu/idep/ | 表达矩阵进站后做探索、热图、PCA 和富集，计算比本站深 |
| 7 | **8.5/10** | **Morpheus** | 网页 | https://software.broadinstitute.org/morpheus/ | Broad 的交互热图，聚类、缩放和矩阵探索是标杆 |
| 8 | **8.5/10** | **VolcaNoseR** | 网页 / R | https://huygens.science.uva.nl/VolcaNoseR2/ · https://github.com/JoachimGoedhart/VolcaNoseR | 专门把差异表画成可调阈值的火山图 |
| 9 | **8.5/10** | **ComplexHeatmap** | R 包 | https://bioconductor.org/packages/ComplexHeatmap/ · https://github.com/jokergoo/ComplexHeatmap | 行列表聚类、注释和热图语法的事实标准 |
| 10 | **8.5/10** | **Apache ECharts** | 开源库 | https://echarts.apache.org/ · https://github.com/apache/echarts | 本仓库交互图引擎；悬停、缩放、热图和散点都靠它 |
| 11 | **8/10** | **AntV GPT-Vis** | 开源库 | https://github.com/antvis/GPT-Vis | 本仓库静态通用图和一部分生信散点/条形/韦恩的出图引擎 |
| 12 | **8/10** | **EnhancedVolcano** | R 包 | https://github.com/kevinblighe/EnhancedVolcano | 火山图的阈值线、上下调配色和基因标签约定 |
| 13 | **8/10** | **enrichplot** | R 包 | https://bioconductor.org/packages/enrichplot/ · https://github.com/YuLab-SMU/enrichplot | GO/KEGG 气泡图：点大小表基因数，颜色表显著性 |
| 14 | **8/10** | **UpSetR** | R 包 | https://github.com/hms-dbmi/UpSetR · https://github.com/cran/UpSetR | 多于三个集合时用交集条和集合大小，而不是硬画韦恩 |
| 15 | **8/10** | **UpSet（交互）** | 网页 | https://upset.app/ · https://vcg.github.io/upset/ | 浏览器里的 UpSet，可用来对照集合矩阵怎么排 |
| 16 | **8/10** | **jvenn** | 网页 | https://jvenn.toulouse.inrae.fr/app/index.html | 基因列表的韦恩图，区域上标数量 |
| 17 | **8/10** | **InteractiVenn** | 网页 | https://www.interactivenn.net/ | 交互韦恩，适合 2–6 个集合的列表重叠 |
| 18 | **8/10** | **InteractiveComplexHeatmap** | R / Shiny | https://github.com/jokergoo/InteractiveComplexHeatmap | 把 ComplexHeatmap 接到可点选的热图上 |
| 19 | **7.5/10** | **pheatmap** | R 包 | https://github.com/raivokolde/pheatmap | 行缩放可选、聚类树默认出现，热图习惯大多从这里来 |
| 20 | **7.5/10** | **Intervene** | 命令行 / Shiny | https://github.com/asntech/intervene | 韦恩、UpSet 等集合图的批处理；另有 Shiny 入口 |
| 21 | **7.5/10** | **pcaExplorer** | R / Shiny | https://bioconductor.org/packages/pcaExplorer/ · https://github.com/federicomarini/pcaExplorer | 样本 PCA、方差解释和分组上色 |
| 22 | **7.5/10** | **GEO2R** | 网页 | https://www.ncbi.nlm.nih.gov/geo/geo2r/ | NCBI 上从 GEO 计数做到火山/MA，本站只接它后面的结果表 |
| 23 | **7.5/10** | **NetworkAnalyst** | 网页 | https://www.networkanalyst.ca/ | 表达、富集和网络的在线分析，比单页出图重 |
| 24 | **7/10** | **RAWGraphs** | 网页 | https://rawgraphs.io/ | 表格映射到图再导出，形态近，但是通用图不是生信图 |
| 25 | **7/10** | **Plotly 图形库** | 开源 / 网页 | https://plotly.com/graphing-libraries/ | 科学用户常用的交互图；本站交互层选择了 ECharts |
| 26 | **7/10** | **clusterProfiler** | R 包 | https://github.com/YuLab-SMU/clusterProfiler | 富集计算本身；本站只画已经算好的通路表，不跑这个检验 |
| 27 | **6.5/10** | **AntV G2** | 开源库 | https://github.com/antvis/G2 | GPT-Vis 底下的语法，用来理解静态图能画到哪 |
| 28 | **6.5/10** | **Vega-Lite Editor** | 网页 | https://vega.github.io/editor/ | 声明式「数据 → 图」对照，不带生信模板 |
| 29 | **6.5/10** | **Morpheus.js** | 开源库 | https://github.com/cmap/morpheus.js | Morpheus 热图的前端实现，聚类交互可对照 |
| 30 | **6.5/10** | **DESeq2** | R 包 | https://bioconductor.org/packages/DESeq2/ | 产出 log2FC、padj、baseMean 的常用来源，不是绘图站 |
| 31 | **6/10** | **GSEA** | 网页 / 桌面 | https://www.gsea-msigdb.org/gsea/index.jsp | 基因集富集的经典入口，图是分析结果的一部分 |
| 32 | **6/10** | **Datawrapper** | 网页 | https://www.datawrapper.de/ | 出版向通用图和导出，几乎不覆盖生信几何 |
| 33 | **6/10** | **Seurat** | R 包 | https://satijalab.org/seurat/ · https://github.com/satijalab/seurat | 单细胞流程，热图和降维只是其中一步 |
| 34 | **6/10** | **Scanpy** | Python 包 | https://scanpy.readthedocs.io/ · https://github.com/scverse/scanpy | Python 单细胞栈，和「上传一张表出一张图」不是同一层 |
| 35 | **5.5/10** | **Cytoscape** | 桌面 / 应用 | https://cytoscape.org/ · https://apps.cytoscape.org/ | 网络图很强，不负责火山图或表达热图这条主路径 |

---

## 分项链接与备忘

### 浏览器里上传就能出图

| 项目 | 主要入口（2026-12-01 核过能打开） |
|:---|:---|
| DataViz Studio | https://data-visualization-sage.vercel.app |
| SRplot | https://www.bioinformatics.com.cn/srplot |
| 生信绘图平台首页 | https://www.bioinformatics.com.cn/ |
| ImageGP | https://www.bic.ac.cn/ImageGP/ |
| Hiplot | https://hiplot.com.cn/ |
| Hiplot 另一域名 | https://hiplot.cn/ |
| Hiplot 火山图入口 | https://hiplot.com.cn/basic/volcano |
| ChiPlot | https://www.chiplot.online/ |
| iDEP | https://bioinformatics.sdstate.edu/idep/ |
| Morpheus | https://software.broadinstitute.org/morpheus/ |
| VolcaNoseR | https://huygens.science.uva.nl/VolcaNoseR2/ |
| UpSet 应用 | https://upset.app/ |
| UpSet 可嵌页面 | https://vcg.github.io/upset/ |
| jvenn | https://jvenn.toulouse.inrae.fr/app/index.html |
| InteractiVenn | https://www.interactivenn.net/ |
| GEO2R | https://www.ncbi.nlm.nih.gov/geo/geo2r/ |
| GEO2R 说明 | https://www.ncbi.nlm.nih.gov/geo/info/geo2r.html |
| NetworkAnalyst | https://www.networkanalyst.ca/ |
| RAWGraphs | https://rawgraphs.io/ |
| ECharts | https://echarts.apache.org/ |
| Vega-Lite Editor | https://vega.github.io/editor/ |
| Datawrapper | https://www.datawrapper.de/ |

旧的 ImageGP 域名 `https://www.ehbio.com/ImageGP/` 这次访问返回 403，GitHub 上同名仓库路径返回 404，因此表中只保留生物信息中心的 https://www.bic.ac.cn/ImageGP/ 。

### 图的约定从这些包来，但它们不是本站这种单页工具

| 项目 | 备忘 |
|:---|:---|
| ComplexHeatmap | 说明：https://jokergoo.github.io/ComplexHeatmap-reference/book/ ；源码：https://github.com/jokergoo/ComplexHeatmap |
| InteractiveComplexHeatmap | https://github.com/jokergoo/InteractiveComplexHeatmap |
| EnhancedVolcano | https://github.com/kevinblighe/EnhancedVolcano |
| enrichplot | https://github.com/YuLab-SMU/enrichplot |
| pheatmap | https://github.com/raivokolde/pheatmap |
| UpSetR | https://github.com/hms-dbmi/UpSetR |
| Intervene | 源码：https://github.com/asntech/intervene 。Shiny：https://asntech.shinyapps.io/intervene/ |
| VolcaNoseR 源码 | https://github.com/JoachimGoedhart/VolcaNoseR |
| pcaExplorer | https://github.com/federicomarini/pcaExplorer |
| Morpheus.js | https://github.com/cmap/morpheus.js |
| clusterProfiler | https://github.com/YuLab-SMU/clusterProfiler |
| DESeq2 | https://bioconductor.org/packages/DESeq2/ |
| GPT-Vis | https://github.com/antvis/GPT-Vis |
| G2 | https://github.com/antvis/G2 |
| Plotly | https://plotly.com/graphing-libraries/ |

UpSetR 还有一个 Shiny 地址 https://gehlenborglab.shinyapps.io/upsetr/ 。这次请求返回 202，像是实例在启动，不稳定，所以总表以 GitHub 和 https://upset.app/ 为准。

---

## 重点条目：和本站现在怎么对应

### 生信在线作图（SRplot、ImageGP、Hiplot、ChiPlot）

这些站和本仓库最像的地方是：用户拿着一张表，在浏览器里选火山、热图、富集或集合图，再把图带走。它们通常图种更多，也常常在服务端真正跑统计。本站不把统计搬进来，只把已经算好的列画出来，并让同一张表能在静态图和交互图之间切换。

### 热图（ComplexHeatmap、pheatmap、Morpheus）

热图的习惯是：行列都可以聚类，树和色块对齐，按行 Z-score 是选项而不是默认。本站静态图和交互图都使用平均连接、欧氏距离，并在图上写明聚类用的是原始数值还是 Z-score 之后的矩阵。

### 火山图和 MA 图（EnhancedVolcano、VolcaNoseR、GEO2R）

约定是上下调颜色分开、标出最极端的基因，并用虚线表示 `|log2FC|` 和 p 值阈值。MA 图的虚线画在 y = 0 和正负 log2FC 上。阈值来自页面上的同一组选项。GEO2R 负责从表达矩阵算出这张表，本站从 `log2FoldChange`、`padj`、`baseMean` 接着画。

### 集合与富集（jvenn、InteractiVenn、UpSetR、enrichplot）

两个或三个基因集用韦恩图并标出数量；更多集合改 UpSet，并画出集合大小。富集气泡的横轴可以是 GeneRatio，点的大小是基因数，颜色表示显著性。本站不计算富集背景，也不做多重检验校正。

### 降维（pcaExplorer、iDEP）

有 PC1/PC2 就直接散点。没有坐标、但是基因×样本矩阵时，本站在浏览器里算前两个主成分，并在标题里写方差解释。方向可以翻转。iDEP 和 pcaExplorer 还会做更多下游，本站停在这张图。

### 通用图引擎（GPT-Vis、ECharts、RAWGraphs、Plotly）

GPT-Vis 仍负责静态通用图，以及 PCA、富集条形、韦恩、箱线、表达谱这类能映射过去的生信图。ECharts 负责交互。RAWGraphs 和 Plotly 说明「表格进、图出」这条路是成立的，但它们不提供上述生信约定，所以分数低于生信作图站。

### 助手

没有找到一个公开、可核验、并且和本站一样「只选站点自己的图、再解释程序算出的摘要」的生信绘图助手，因此没有单列一个 AI 产品。本站的助手如果没配密钥就完全不显示。它不能代替 DESeq2、clusterProfiler 或 GSEA。

---

## 使用建议

- 要对一下火山图阈值、基因标签和 MA 图虚线：看 **EnhancedVolcano** 和 **VolcaNoseR**。  
- 要对热图聚类树和「Z-score 是否打开」：看 **ComplexHeatmap**、**pheatmap** 和 **Morpheus**。  
- 要对集合图：三个及以下用 **jvenn** 或 **InteractiVenn**，再多看 **UpSetR** 和 https://upset.app/ 。  
- 要对富集气泡的大小和颜色：看 **enrichplot**。样本散点的方差解释看 **pcaExplorer**。  
- 要扩展通用图或检查 AntV 还能不能画：看 **GPT-Vis** 和 **G2**。交互行为看 **ECharts**。  
- 用户如果只有原始计数、还没有 log2FC 或通路表：应先用 **GEO2R**、**DESeq2** 或 **iDEP** 算出表，再上传到本站。本站不会假装已经做完这些检验。

---

## 与本仓库实现的关系

已经收进页面、而不是只写在本文里的约定：

- 火山图和 MA 图的阈值虚线，静态和交互使用同一组 `fcThreshold` / `pThreshold`。  
- 火山图和 MA 图标出上下调里最靠前的基因名。  
- 热图做行、列平均连接聚类，并画出树；Z-score 默认关闭。  
- UpSet 增加集合大小条。富集气泡按显著性渐变上色。  
- 由表达矩阵计算的 PCA 在静态图标题中写出 PC1/PC2 方差解释。

仍明确不做：通路富集的背景基因检验、p 值校正、差异分析模型、单细胞流程和用户登录。

---

*整理说明：条目和链接在 2026-12-01 用公开页面实际请求核过。打不开或返回 404 的地址没有放进总表。产品形态以后可能变，以各项目自己的页面为准。*
