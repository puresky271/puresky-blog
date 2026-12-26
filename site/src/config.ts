/**
 * config.ts — 站点级配置。
 *
 * 换人、换账号、换歌单都只改这一个文件。
 * 页面和组件不应该自己写死任何个人信息。
 */

export const SITE = {
  /** 站点名。出现在导航、标题后缀和 RSS 里。 */
  title: 'puresky',
  description:
    '青空的个人博客。',
  lang: 'zh-CN',
  locale: 'zh_CN',
  /** 作者所在时区。日期格式化和时钟的「作者本地时间」都用它。 */
  timeZone: 'Asia/Shanghai',
  /** 博客开始的年份，页脚版权用。 */
  since: 2026,
} as const;

export const AUTHOR = {
  name: 'puresky',
  /** 名片和关于页用的一句话身份。 */
  role: '大二在读，个人开发者',
  /** 首页 hero 的一句话自我介绍。控制在 20 字左右。 */
  intro: '“即使迷茫，也要继续前进”',
  /** 名片背面和关于页的关注方向。 */
  focus: ['记忆系统', '角色模拟', '地理与时空', 'Agent开发'],
  /** 公开联系邮箱。留空则名片和关于页不显示邮箱。 */
  email: '',
  location: '',
} as const;

export interface TechStackItem {
  name: string;
  /** 图标路径（相对 public/）。 */
  icon: string;
  /** 暗色主题专用的图标路径，缺省时沿用 icon。 */
  darkIcon?: string;
  /** 组合条目（如 HTML / CSS）的第二个图标。 */
  secondIcon?: string;
  /** 纯黑单色官方 SVG，在暗色模式下反相保证对比度。 */
  invertDark?: boolean;
  /** 简短的用途说明。 */
  note: string;
}

export interface TechStackGroup {
  id: string;
  label: string;
  items: readonly TechStackItem[];
}

/** 关于页展示的个人技术栈，按领域分组，官方彩色 SVG 存放在 public/tech/icons/。 */
export const TECH_STACK: readonly TechStackGroup[] = [
  {
    id: 'languages',
    label: '编程语言',
    items: [
      { name: 'Python', icon: '/tech/icons/python.svg', note: '主力语言与 Agent 工程' },
      { name: 'JavaScript', icon: '/tech/icons/javascript.svg', note: '前端交互与工具脚本' },
      { name: 'HTML / CSS', icon: '/tech/icons/html5.svg', secondIcon: '/tech/icons/css.svg', note: '语义结构与样式系统' },
      { name: 'SQL', icon: '/tech/icons/sql.svg', note: '关系建模与查询' },
      { name: 'Java', icon: '/tech/icons/java.svg', note: '面向对象与课程工程' },
      { name: 'C / C++', icon: '/tech/icons/cpp.svg', note: '底层基础与算法实现' },
      { name: 'LaTeX', icon: '/tech/icons/latex.svg', invertDark: true, note: '论文与数学排版' },
    ],
  },
  {
    id: 'frontend',
    label: '前端与交互',
    items: [
      { name: 'Astro', icon: '/tech/icons/astro.svg', darkIcon: '/tech/icons/astro-dark.svg', note: '内容站点与岛屿架构' },
      { name: 'Next.js', icon: '/tech/icons/nextjs.svg', note: '全栈 React 应用' },
      { name: 'Vite', icon: '/tech/icons/vite.svg', note: '前端构建与开发服务' },
      { name: 'Vue', icon: '/tech/icons/vue.svg', note: '组件化界面开发' },
      { name: 'Live2D', icon: '/tech/icons/live2d.svg', note: '角色立绘与交互驱动' },
    ],
  },
  {
    id: 'backend',
    label: '后端与数据',
    items: [
      { name: 'FastAPI', icon: '/tech/icons/fastapi.svg', note: 'Python 异步接口服务' },
      { name: 'SQLite', icon: '/tech/icons/sqlite.svg', note: 'FTS5 与本地记忆存储' },
      { name: 'Neo4j', icon: '/tech/icons/neo4j.svg', note: '角色关系与知识图谱' },
      { name: 'PostgreSQL', icon: '/tech/icons/postgresql.svg', note: '关系型数据服务' },
      { name: '向量检索', icon: '/tech/icons/vector-search.svg', note: 'bge-m3 / Embedding / Rerank' },
    ],
  },
  {
    id: 'ai',
    label: 'AI 与编码工具',
    items: [
      { name: 'PyTorch', icon: '/tech/icons/pytorch.svg', note: '深度学习与实验' },
      { name: 'MCP', icon: '/tech/icons/mcp.svg', invertDark: true, note: '模型工具协议接入' },
      { name: 'Claude Code', icon: '/tech/icons/claude-code.svg', note: '终端自主编码 Agent' },
      { name: 'Codex', icon: '/tech/icons/codex.svg', note: '沙箱代码生成与协作' },
      { name: 'Antigravity', icon: '/tech/icons/antigravity.svg', note: '日常对话与全栈协作' },
      { name: 'Ollama', icon: '/tech/icons/ollama.svg', invertDark: true, note: '本地模型运行与调试' },
    ],
  },
  {
    id: 'infra',
    label: '云与工程工具',
    items: [
      { name: 'Cloudflare', icon: '/tech/icons/cloudflare.svg', note: 'Workers / D1 / KV / R2' },
      { name: 'Git', icon: '/tech/icons/git.svg', note: '版本管理与分支协作' },
      { name: 'GitHub', icon: '/tech/icons/github.svg', invertDark: true, note: '代码托管与开源项目' },
      { name: 'GitHub Actions', icon: '/tech/icons/github-actions.svg', note: '持续构建与定时同步' },
      { name: 'Docker', icon: '/tech/icons/docker.svg', note: '容器化开发与部署' },
      { name: 'Linux', icon: '/tech/icons/linux.svg', note: '服务器环境与命令行' },
      { name: 'Playwright', icon: '/tech/icons/playwright.svg', note: '浏览器自动化与视觉验收' },
    ],
  },
] as const;

/**
 * GitHub 账号。首页面板、动态页、项目页的实时数据都从这里取。
 * repo 用于在文章底部生成「查看源文件 / 修改历史」链接。
 */
export const GITHUB = {
  username: 'puresky271',
  repo: 'puresky271/puresky-blog',
  branch: 'main',
  /** 文章源文件相对仓库根的目录。 */
  contentPath: 'site/src/content/posts',
} as const;

/** 力扣账号与快照配置。用户名用于公开 GraphQL 查询，不保存登录态。 */
export const LEETCODE = {
  username: 'puresky271',
  profileUrl: 'https://leetcode.cn/u/puresky271/',
} as const;

/**
 * 网易云音乐歌单。
 * 打开歌单网页，地址里 playlist?id= 后面那串数字就是 id。
 * 默认值是网易云官方的「飙升榜」，换成自己的歌单即可。
 */
export const MUSIC = {
  playlistId: '8385925605',
  /** 播放器默认音量，0 到 1。 */
  defaultVolume: 0.6,
} as const;

/**
 * 首页天色与天气跟着这个地点走：hero 的天空底色、粒子形态、插画昼夜版本、时钟卡的天气。
 * 一天的四段（破晓 / 白天 / 黄昏 / 夜晚）按这里的日出日落划分，所以访客看到的是作者那边的天。
 */
export const WEATHER = {
  name: '沈阳',
  latitude: 41.81,
  longitude: 123.43,
  /** 天气接口拿不到时，按这个时区的钟点估算时段。 */
  timeZone: 'Asia/Shanghai',
} as const;

/** 后端 API 根地址。评论、浏览数、GitHub 刷新、歌词都走这里。 */
export const API_BASE: string = import.meta.env.PUBLIC_API_BASE ?? 'https://api.pureskyblog.dpdns.org';

export const NAV_LINKS = [
  { href: '/tags/', label: '分类', match: ['/tags/', '/categories/', '/posts/'] },
  { href: '/archive/', label: '归档', match: ['/archive/'] },
  { href: '/projects/', label: '项目', match: ['/projects/'] },
  { href: '/gallery/', label: '画廊', match: ['/gallery/'] },
  { href: '/about/', label: '关于', match: ['/about/', '/activity/', '/friends/', '/card/'] },
] as const;

export const SOCIAL_LINKS: readonly { label: string; href: string; icon: string }[] = [
  { label: 'GitHub', href: `https://github.com/${GITHUB.username}`, icon: 'github' },
  { label: 'RSS', href: '/rss.xml', icon: 'rss' },
];

/** 文章一级分类。id 进 URL，改了会断链，只增不改。 */
export const CATEGORIES = [
  { id: 'technology', label: '技术', blurb: '在 AI 时代，我想重新学一次计算机' },
  { id: 'algorithms', label: '算法解题', blurb: '算法题的思路、证明、复杂度和实现。代码风格因人而异，题解代码以力扣官方题解为准。' },
  { id: 'papers', label: '论文解读', blurb: '论文的问题、方法、实验与局限，以及读完之后自己的判断。' },
  { id: 'curation', label: '精选收录', blurb: '收录值得一读的外部文章，附上自己的解析和判断。' },
  { id: 'essays', label: '随笔', blurb: '学习、生活和 AI 时代里的一些想法。' },
  { id: 'literature', label: '文学创作', blurb: '小说、诗歌、散文与其他文学创作。' },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]['id'];
export const CATEGORY_IDS = /* @__PURE__ */ CATEGORIES.map((c) => c.id) as [CategoryId, ...CategoryId[]];

/** 二级分类。技术区按这里的路线顺序展示，已有 id 保留给旧链接和筛选参数。 */
export const SUBCATEGORIES = [
  { id: 'programming-basics', category: 'technology', label: '编程基础', blurb: '从一个字符到一份配置文件，理解程序怎样表示、读写和交换数据。' },
  { id: 'data-structures', category: 'technology', label: '数据结构', blurb: '从数组和链表读到树与图，再看查找和排序如何利用数据的组织方式。' },
  { id: 'databases', category: 'technology', label: '数据库', blurb: '从关系模型出发，跟着一条 SQL 看数据库怎样存储、查询和更新数据。' },
  { id: 'relearn-python', category: 'technology', label: '你应该重新学python了', blurb: '写一个聊天器，搭一套数据库应用，再用 Python 分析数据和加密文件。' },
  { id: 'frontend-tools', category: 'technology', label: '前端与工具', blurb: '从前端界面到 Git 和 GitHub，记录开发时用到的工具与工作流。' },
  { id: 'system-engineering', category: 'technology', label: '系统工程', blurb: '从部署一个服务开始，记录项目中的设计取舍、性能瓶颈与并发问题。' },
  { id: 'before-learning-ai', category: 'technology', label: '在正式学AI之前', blurb: '从走迷宫到对弈和任务分配，学习怎样建模、搜索和做决策。' },
  { id: 'ai-llm', category: 'technology', label: 'AI 与大模型', blurb: '从 PyTorch 入门，逐步理解神经网络的训练、推理和服务部署。' },
  { id: 'context-prompt', category: 'technology', label: 'Agent 开发', blurb: '从角色对话出发，研究怎样组织上下文、检索记忆，让智能体感知周围的世界。' },
  { id: 'technology-unclassified', category: 'technology', label: '待归类', blurb: '暂时无法确定子类的技术文章。' },
  { id: 'arrays-strings', category: 'algorithms', label: '数组与字符串', blurb: '数组、字符串和双指针问题。' },
  { id: 'linked-lists-trees', category: 'algorithms', label: '链表与树', blurb: '链表、二叉树和递归结构。' },
  { id: 'hash-stack-queue', category: 'algorithms', label: '哈希与栈队列', blurb: '哈希表、栈、队列和单调结构。' },
  { id: 'binary-search-sorting', category: 'algorithms', label: '二分与排序', blurb: '二分答案、排序和区间处理。' },
  { id: 'dynamic-programming', category: 'algorithms', label: '动态规划', blurb: '状态设计、转移和优化。' },
  { id: 'graph-theory', category: 'algorithms', label: '图论', blurb: '图遍历、最短路、并查集和拓扑排序。' },
  { id: 'greedy-backtracking', category: 'algorithms', label: '贪心与回溯', blurb: '贪心证明、搜索和剪枝。' },
  { id: 'algorithm-exam', category: 'algorithms', label: '入试真题', blurb: '竞赛与入学考试的整题拆解，从读题到可运行的实现。' },
  { id: 'mathematics', category: 'algorithms', label: '数学', blurb: '数论、组合、几何和模拟。' },
  { id: 'algorithms-unclassified', category: 'algorithms', label: '待归类', blurb: '暂时无法确定子类的算法文章。' },
  { id: 'paper-llm', category: 'papers', label: '大模型', blurb: '预训练、对齐、推理与智能体方向的论文。' },
  { id: 'paper-rl', category: 'papers', label: '强化学习与世界模型', blurb: '模型基强化学习、世界模型与决策规划。' },
  { id: 'paper-systems', category: 'papers', label: '系统与工程', blurb: '训练与推理基础设施、分布式系统和工程实践。' },
  { id: 'paper-theory', category: 'papers', label: '算法与理论', blurb: '算法、数据结构、复杂度与理论证明。' },
  { id: 'paper-hci', category: 'papers', label: '人机交互', blurb: '交互设计、可用性、用户研究与 Human-AI Interaction 的论文。' },
  { id: 'papers-unclassified', category: 'papers', label: '待归类', blurb: '暂时无法确定子类的论文解读。' },
  { id: 'curation-tech', category: 'curation', label: '技术文章', blurb: '技术博客、工程实践与架构经验。' },
  { id: 'curation-opinion', category: 'curation', label: '观点与方法', blurb: '行业判断、学习方法与工作方式。' },
  { id: 'curation-tools', category: 'curation', label: '工具与资源', blurb: '值得收藏的工具、项目与资料。' },
  { id: 'curation-unclassified', category: 'curation', label: '待归类', blurb: '暂时无法确定子类的精选收录。' },
  { id: 'learning-growth', category: 'essays', label: '学习成长', blurb: '学习方法、成长和学生生活。' },
  { id: 'ai-and-people', category: 'essays', label: 'AI 与人', blurb: 'AI 时代里人的位置、责任和关系。' },
  { id: 'life-observation', category: 'essays', label: '生活观察', blurb: '日常生活里的观察和记录。' },
  { id: 'essays-unclassified', category: 'essays', label: '待归类', blurb: '暂时无法确定子类的随笔。' },
  { id: 'literature-unclassified', category: 'literature', label: '待归类', blurb: '暂时无法确定子类的文学创作。' },
] as const;

export type SubcategoryId = (typeof SUBCATEGORIES)[number]['id'];
export const SUBCATEGORY_IDS = /* @__PURE__ */ SUBCATEGORIES.map((c) => c.id) as [SubcategoryId, ...SubcategoryId[]];
export const SUBCATEGORIES_BY_CATEGORY = /* @__PURE__ */ Object.fromEntries(
  /* @__PURE__ */ CATEGORIES.map((category) => [category.id, SUBCATEGORIES.filter((item) => item.category === category.id)])
) as unknown as Record<CategoryId, readonly (typeof SUBCATEGORIES)[number][]>;

/*
 * 标签：受控词表。
 *
 * 分类回答「这篇属于哪个大方向」（一篇只有一个），标签回答「这篇涉及哪些具体的东西」（一篇三到五个）。
 * 文章只能用这里声明过的标签，写了未声明的标签构建直接失败（见 content.config.ts）：
 * 自由标签迟早会长出「prompt / 提示词 / Prompt」三个并存的版本，词表能把这件事挡在构建期。
 * 新增标签：在对应分组里加一条，slug 进 URL，只增不改。
 */
export const TAG_GROUPS = [
  { id: 'topic', label: '主题', blurb: '文章在讨论的对象。' },
  { id: 'tech', label: '技术', blurb: '用到的方法、模型和工具。' },
  { id: 'algo', label: '算法', blurb: '解题的技法与题型，给题解文章用。' },
  { id: 'dsa', label: '数据结构', blurb: '数据结构本身的概念与实现，给知识讲解文章用，和算法技法分开。' },
  { id: 'kind', label: '体裁', blurb: '文章是怎么写的：复盘、实验、踏查还是随想。' },
  { id: 'essay', label: '随笔', blurb: '随笔里常写的生活与想法：校园、日常、饮食、阅读和情绪。' },
  { id: 'model', label: '模型印象', blurb: '模型榜单用的标签：这个模型擅长什么、哪里不行。文章里也能用。' },
  { id: 'source', label: '出处', blurb: '精选收录用：文章转自哪里，作者是谁。' },
] as const;

export type TagGroupId = (typeof TAG_GROUPS)[number]['id'];

export const TAGS = [
  // 主题
  { name: '角色扮演', slug: 'roleplay', group: 'topic', blurb: 'AI RP：让角色成为能延续下去的个体，而不是一问一答的聊天框。' },
  { name: '记忆系统', slug: 'memory-system', group: 'topic', blurb: '长期记忆的写入、召回、整理与遗忘。' },
  { name: '多智能体', slug: 'multi-agent', group: 'topic', blurb: '多个角色之间的信息流动、传话与协作。' },
  { name: '世界模拟', slug: 'world-sim', group: 'topic', blurb: '世界状态、日程与时间推进，角色活在一个会自己转的世界里。' },
  { name: '地理', slug: 'geography', group: 'topic', blurb: '位置、路线与空间关系。' },
  { name: '时间', slug: 'time', group: 'topic', blurb: '时段、日程与角色对时间的感知。' },
  { name: '环境感知', slug: 'perception', group: 'topic', blurb: '角色怎么知道自己周围是什么：天气、室内外、声音与光。' },
  { name: '人格一致性', slug: 'persona', group: 'topic', blurb: '同一个角色在长对话、多轮重建之后还是她自己。' },
  { name: 'AI 与人', slug: 'ai-and-people', group: 'topic', blurb: 'AI 时代里人的位置：工作、学习、陪伴与责任。' },
  { name: '学习', slug: 'learning', group: 'topic', blurb: '作为学生，在答案触手可及的时代怎么学。' },
  { name: '设计系统', slug: 'design-system', group: 'topic', blurb: '设计令牌、组件规范与界面语言。' },
  { name: '软件工程', slug: 'software-engineering', group: 'topic', blurb: '把软件做对做稳的设计、流程与质量约束。' },
  { name: '数据交换', slug: 'data-interchange', group: 'topic', blurb: '系统之间把数据写成文本再读回来：JSON、XML 与二进制。' },
  { name: '世界模型', slug: 'world-model', group: 'topic', blurb: '让智能体在内部预测世界里学习和行动的模型。' },
  { name: 'AGI', slug: 'agi', group: 'topic', blurb: '通用人工智能的界定、到达之后的世界与继续前进的路径。' },
  { name: '超级智能', slug: 'superintelligence', group: 'topic', blurb: '超过人类专家集体的系统：能力上限、实现路径与路上的摩擦。' },
  { name: 'MyGO!!!!!', slug: 'mygo', group: 'topic', blurb: '迷子们的音乐、故事与旅途。' },
  { name: '人机交互', slug: 'hci', group: 'topic', blurb: '人与计算机交互的研究：交互设计、用户研究与 Human-AI Interaction。' },
  { name: '交互设计', slug: 'interaction-design', group: 'topic', blurb: '界面、交互方式与设计指南。' },
  { name: '空间智能', slug: 'spatial-intelligence', group: 'topic', blurb: '从二维视觉输入中感知，推理并理解三维空间结构与几何关系。' },
  // 技术
  { name: 'LLM', slug: 'llm', group: 'tech', blurb: '大语言模型本身的行为与边界。' },
  { name: '提示词', slug: 'prompt', group: 'tech', blurb: '提示词的装配、版本与调试。' },
  { name: '上下文工程', slug: 'context-engineering', group: 'tech', blurb: '有限的上下文窗口里放什么、怎么放。' },
  { name: '检索', slug: 'retrieval', group: 'tech', blurb: '召回、排序、分词与向量检索。' },
  { name: '推理模型', slug: 'reasoning', group: 'tech', blurb: '带显式推理通道的模型，以及怎么用好它。' },
  { name: '评测', slug: 'evaluation', group: 'tech', blurb: '怎么量化「好了没有」：指标、对照实验与回归测试。' },
  { name: '可观测性', slug: 'observability', group: 'tech', blurb: '日志、追踪与审计：看见系统实际在做什么。' },
  { name: '性能', slug: 'performance', group: 'tech', blurb: '延迟、吞吐与成本。' },
  { name: '并发', slug: 'concurrency', group: 'tech', blurb: '多个写入者、锁与数据一致性。' },
  { name: '缓存', slug: 'cache', group: 'tech', blurb: '缓存什么、何时失效、谁是权威数据源。' },
  { name: 'Python', slug: 'python', group: 'tech', blurb: 'Python 生态与运行环境。' },
  { name: 'Go', slug: 'go', group: 'tech', blurb: 'Go 语言、工具链与运行时。' },
  { name: '前端', slug: 'frontend', group: 'tech', blurb: '界面、交互与浏览器。' },
  { name: 'Qt', slug: 'qt', group: 'tech', blurb: '用 Qt 开发跨平台应用，理解窗口、控件和事件怎样协作。' },
  { name: 'QML', slug: 'qml', group: 'tech', blurb: '从属性绑定和组件入手，用 QML 和 Qt Quick 编写交互界面。' },
  { name: '版本管理', slug: 'version-control', group: 'tech', blurb: '开发时的文件/环境等的版本管理' },
  { name: 'git', slug: 'git', group: 'tech', blurb: '关于git的各种知识' },
  { name: 'github', slug: 'github', group: 'tech', blurb: 'github的各种知识' },
  { name: '规范性', slug: 'normative', group: 'tech', blurb: '开发时的规范性标准' },
  { name: 'JSON', slug: 'json', group: 'tech', blurb: '这个数据交换格式本身：语法、序列化与跨语言解析。' },
  { name: '自动化', slug: 'automation', group: 'tech', blurb: '' },
  { name: 'TypeScript', slug: 'typescript', group: 'tech', blurb: 'TypeScript 语言与类型工程。' },
  { name: 'Astro', slug: 'astro', group: 'tech', blurb: 'Astro 框架与岛屿架构。' },
  { name: 'Svelte', slug: 'svelte', group: 'tech', blurb: 'Svelte 组件与响应式。' },
  { name: 'CSS', slug: 'css', group: 'tech', blurb: '样式、布局与设计令牌。' },
  { name: 'HTML', slug: 'html', group: 'tech', blurb: '网页结构、语义化标记与静态页面。' },
  { name: 'SVG', slug: 'svg', group: 'tech', blurb: '可缩放矢量图形的坐标系、路径语法、样式与工程实践。' },
  { name: '字符编码', slug: 'character-encoding', group: 'tech', blurb: 'ASCII、GBK、Unicode、UTF-8 与 Base64 等字符与二进制编码规范。' },
  { name: '密码学', slug: 'cryptography', group: 'tech', blurb: '对称与非对称加密、哈希函数、消息认证与数字签名等密码学原理与工程实践。' },
  { name: '哈希函数', slug: 'hash-function', group: 'tech', blurb: '单向摘要、雪崩效应、抗碰撞性以及从 MD5 到 SHA-3 与 BLAKE2 的演进。' },
  { name: 'Node.js', slug: 'nodejs', group: 'tech', blurb: 'Node.js 运行时与工具链。' },
  { name: 'Cloudflare', slug: 'cloudflare', group: 'tech', blurb: 'Workers、KV、D1、R2 等边缘平台能力。' },
  { name: 'GitHub Actions', slug: 'github-actions', group: 'tech', blurb: 'workflow、定时任务与 CI/CD 实践。' },
  { name: 'Docker', slug: 'docker', group: 'tech', blurb: '容器与镜像。' },
  { name: 'Linux', slug: 'linux', group: 'tech', blurb: 'Linux 系统与服务器运维。' },
  { name: '命令行', slug: 'cli', group: 'tech', blurb: '终端、shell 与命令行工具。' },
  { name: '数据库', slug: 'database', group: 'tech', blurb: 'SQL、索引与数据建模。' },
  { name: '关系模型', slug: 'relational-model', group: 'tech', blurb: '用关系（表）组织数据：Codd 在 1970 年提出的模型。' },
  { name: 'SQL', slug: 'sql', group: 'tech', blurb: '关系数据库的查询语言与它的方言。' },
  { name: 'SQLite', slug: 'sqlite', group: 'tech', blurb: '零配置嵌入式关系数据库，Python 标准库内置 sqlite3 直接驱动。' },
  { name: 'CMU 15-445', slug: 'cmu-15-445', group: 'tech', blurb: '卡内基梅隆大学的数据库系统公开课。' },
  { name: 'CS50AI', slug: 'cs50ai', group: 'tech', blurb: '哈佛大学人工智能导论公开课，覆盖搜索，知识表示，概率，优化与学习。' },
  { name: 'AI 搜索', slug: 'ai-search', group: 'tech', blurb: '状态空间建模，无信息搜索，启发式搜索，对抗博弈与蒙特卡洛树搜索。' },
  { name: '启发式搜索', slug: 'heuristic-search', group: 'tech', blurb: '借助估计函数 h(n) 引导前沿展开的搜索范式，代表算法是 GBFS 与 A*。' },
  { name: '对抗搜索', slug: 'adversarial-search', group: 'tech', blurb: '双人零和博弈树上的 Minimax 极小极大推演，Alpha-Beta 剪枝与深度受限评估。' },
  { name: '蒙特卡洛树搜索', slug: 'mcts', group: 'tech', blurb: '结合多臂老虎机 UCB1 与随机模拟的非对称树搜索，也是 AlphaGo 与 AlphaZero 的核心规划引擎。' },
  { name: '分支限界', slug: 'branch-and-bound', group: 'tech', blurb: '在状态空间树上借助可采纳下界剪除劣质子树的精确优化搜索框架，其最佳优先形态等价于树上的 A*。' },
  { name: '群智能', slug: 'swarm-intelligence', group: 'tech', blurb: '由大量简单个体通过局部交互与间接通信涌现出全局寻优能力的计算范式，代表算法是蚁群算法与粒子群算法。' },
  { name: '蚁群算法', slug: 'ant-colony-optimization', group: 'tech', blurb: '受蚂蚁觅食信息素正反馈启发，在离散构造图上求解 TSP，车辆路径与网络路由等组合优化问题的群智能算法。' },
  { name: '元启发式优化', slug: 'metaheuristics', group: 'tech', blurb: '面向 NP-hard 大规模优化问题的高层启发式搜索框架，在有限算力下平衡全局探索与局部开发以逼近最优解。' },
  { name: '测试', slug: 'testing', group: 'tech', blurb: '单元测试、集成测试与断言设计。' },
  { name: 'MCP', slug: 'mcp', group: 'tech', blurb: 'Model Context Protocol 的配置与接入。' },
  { name: 'Agent', slug: 'agent', group: 'tech', blurb: '编码 Agent 与自主任务执行。' },
  { name: 'Claude Code', slug: 'claude-code', group: 'tech', blurb: 'Claude Code 的配置与用法。' },
  { name: 'Codex', slug: 'codex', group: 'tech', blurb: 'Codex 的配置与用法。' },
  { name: 'AI 编程', slug: 'ai-coding', group: 'tech', blurb: '用 AI 辅助写代码的工作流。' },
  { name: 'MATLAB', slug: 'matlab', group: 'tech', blurb: 'MATLAB 语言与工具箱。' },
  { name: 'Simulink', slug: 'simulink', group: 'tech', blurb: 'Simulink 建模与仿真。' },
  { name: 'NumPy', slug: 'numpy', group: 'tech', blurb: '多维数组 ndarray、向量化计算与广播机制，Python 科学计算的底层底座。' },
  { name: 'Pandas', slug: 'pandas', group: 'tech', blurb: '以 Series 与 DataFrame 为核心的表格数据清洗、索引、分组聚合与时间序列分析库。' },
  { name: 'Matplotlib', slug: 'matplotlib', group: 'tech', blurb: 'Python 可视化基石，通过三层架构与 Figure/Axes 面向对象接口构建统计图表。' },
  { name: '数据分析', slug: 'data-analysis', group: 'tech', blurb: '从数据读取、清洗治理、分组聚合到指标提炼的完整表格分析流程。' },
  { name: '数据可视化', slug: 'data-visualization', group: 'tech', blurb: '围绕视觉编码、多子图布局与审美调优将统计规律清晰呈现。' },
  { name: 'PyTorch', slug: 'pytorch', group: 'tech', blurb: '关于PyTorch的相关知识' },
  { name: '强化学习', slug: 'reinforcement-learning', group: 'tech', blurb: '智能体通过试错与奖励信号学习策略。' },
  { name: '生成模型', slug: 'generative-model', group: 'tech', blurb: '学习数据分布并采样生成新样本的模型。' },
  { name: '可解释性', slug: 'interpretability', group: 'tech', blurb: '看进模型内部：激活、回路与内部表征。' },
  { name: 'AI 安全', slug: 'ai-safety', group: 'tech', blurb: '模型行为对齐、失准与监测。' },
  { name: '具身智能', slug: 'embodied-ai', group: 'tech', blurb: '机器人、操作与在物理世界里行动的策略。' },
  { name: '学术写作', slug: 'academic-writing', group: 'tech', blurb: '研究论文的写作、投稿与评审。' },
  { name: '用户研究', slug: 'user-study', group: 'tech', blurb: '访谈、问卷、可用性测试与启发式评估这些研究方法。' },
  // 算法
  { name: '双指针', slug: 'two-pointers', group: 'algo', blurb: '对撞、快慢与分离指针。' },
  { name: '滑动窗口', slug: 'sliding-window', group: 'algo', blurb: '可变与定长窗口的维护。' },
  { name: '前缀和', slug: 'prefix-sum', group: 'algo', blurb: '前缀和与差分。' },
  { name: '二分查找', slug: 'binary-search', group: 'algo', blurb: '二分位置与二分答案。' },
  { name: '排序', slug: 'sorting', group: 'algo', blurb: '排序作为前置处理或问题本身。' },
  { name: '贪心', slug: 'greedy', group: 'algo', blurb: '局部最优与交换论证。' },
  { name: '回溯', slug: 'backtracking', group: 'algo', blurb: '搜索、剪枝与撤销。' },
  { name: '分治', slug: 'divide-and-conquer', group: 'algo', blurb: '拆分、递归与合并。' },
  { name: '动态规划', slug: 'dynamic-programming', group: 'algo', blurb: '状态设计、转移与优化。' },
  { name: '深度优先搜索', slug: 'dfs', group: 'algo', blurb: 'DFS 遍历与其变形。' },
  { name: '广度优先搜索', slug: 'bfs', group: 'algo', blurb: 'BFS 分层与最短路。' },
  { name: '记忆化搜索', slug: 'memoization', group: 'algo', blurb: '自顶向下的 DP 写法。' },
  { name: '位运算', slug: 'bit-manipulation', group: 'algo', blurb: '位掩码与状态压缩。' },
  { name: '单调栈', slug: 'monotonic-stack', group: 'algo', blurb: '下一个更大元素这一类。' },
  { name: '拓扑排序', slug: 'topological-sort', group: 'algo', blurb: '入度、出度与依赖顺序。' },
  { name: '最短路', slug: 'shortest-path', group: 'algo', blurb: 'Dijkstra、Bellman-Ford 与 Floyd。' },
  { name: '数学', slug: 'math', group: 'algo', blurb: '数论、组合与数学观察。' },
  { name: '模拟', slug: 'simulation', group: 'algo', blurb: '按题意直接实现过程。' },
  { name: '复杂度分析', slug: 'complexity', group: 'algo', blurb: '时间与空间复杂度的估算。' },
  { name: '递归', slug: 'recursion', group: 'algo', blurb: '用递归思想求解算法题的方法' },
  { name: '字符串匹配', slug: 'string-matching', group: 'algo', blurb: 'KMP 等在主串中查找模式串的算法。' },
  // 数据结构
  { name: '数组', slug: 'array', group: 'dsa', blurb: '连续存储与随机访问。' },
  { name: '字符串', slug: 'string', group: 'dsa', blurb: '字符串的表示与处理。' },
  { name: '链表', slug: 'linked-list', group: 'dsa', blurb: '指针串联的线性结构。' },
  { name: '栈', slug: 'stack', group: 'dsa', blurb: '后进先出。' },
  { name: '队列', slug: 'queue', group: 'dsa', blurb: '先进先出与双端队列。' },
  { name: '哈希表', slug: 'hash-table', group: 'dsa', blurb: '散列、冲突与查找。' },
  { name: '堆', slug: 'heap', group: 'dsa', blurb: '优先队列与堆化。' },
  { name: '树', slug: 'tree', group: 'dsa', blurb: '父子关系、遍历与树高。' },
  { name: '二叉树', slug: 'binary-tree', group: 'dsa', blurb: '遍历、递归与树的形态。' },
  { name: '二叉搜索树', slug: 'bst', group: 'dsa', blurb: '有序性与查找维护。' },
  { name: 'B 树', slug: 'b-tree', group: 'dsa', blurb: '多路平衡查找树。' },
  { name: 'B+ 树', slug: 'b-plus-tree', group: 'dsa', blurb: '数据落在叶子的多路查找树。' },
  { name: '红黑树', slug: 'red-black-tree', group: 'dsa', blurb: '自平衡与旋转。' },
  { name: '字典树', slug: 'trie', group: 'dsa', blurb: '前缀树与逐位存储。' },
  { name: '图', slug: 'graph', group: 'dsa', blurb: '邻接表、邻接矩阵与图的表示。' },
  { name: '并查集', slug: 'union-find', group: 'dsa', blurb: '路径压缩与按秩合并。' },
  { name: '树状数组', slug: 'fenwick-tree', group: 'dsa', blurb: '区间和的轻量维护。' },
  { name: '线段树', slug: 'segment-tree', group: 'dsa', blurb: '区间查询与懒惰标记。' },
  { name: '迭代', slug: 'iteration', group: 'dsa', blurb: '按步推进、循环求解，和递归互为对照。' },
  { name: '排序算法', slug: 'sorting-algorithms', group: 'dsa', blurb: '把无序序列变成有序序列的做法，以及各自的时间和空间代价。' },
  { name: '比较排序', slug: 'comparison-sort', group: 'dsa', blurb: '只靠两两比较决定先后，下界是 n log n。' },
  { name: '非比较排序', slug: 'non-comparison-sort', group: 'dsa', blurb: '计数排序和基数排序这类绕开比较的做法。' },
  { name: '排序稳定性', slug: 'sorting-stability', group: 'dsa', blurb: '相等元素在排序后是否保持原来的相对顺序。' },
  { name: '插值查找', slug: 'interpolation-search', group: 'dsa', blurb: '按值离两端的远近估一个下标，数据均匀时平均只需 log log n 次比较。' },
  // 体裁
  { name: '排障复盘', slug: 'postmortem', group: 'kind', blurb: '一个具体问题从发现、定位到修好的完整过程。' },
  { name: '实验', slug: 'experiment', group: 'kind', blurb: '带对照和数字的实验记录。' },
  { name: '踏查', slug: 'fieldwork', group: 'kind', blurb: '去现场看、记、再写进系统。' },
  { name: '方法论', slug: 'methodology', group: 'kind', blurb: '从多次踩坑里沉淀下来的做法。' },
  { name: '反思', slug: 'reflection', group: 'kind', blurb: '不那么技术的想法。' },
  // 随笔
  { name: '天文', slug: 'astronomy', group: 'essay', blurb: '星空、星座、行星与宇宙尺度的观测与遐想。' },
  { name: '校园生活', slug: 'campus', group: 'essay', blurb: '课程、考试、社团和学生组织里的事。' },
  { name: '日常记录', slug: 'daily-life', group: 'essay', blurb: '日常的近况、琐事和小变化。' },
  { name: '饮食', slug: 'food', group: 'essay', blurb: '吃过的店、吃法和饮食文化。' },
  { name: '外国文化', slug: 'foreign-culture', group: 'essay', blurb: '国外的语言、风物和生活方式。' },
  { name: '阅读', slug: 'reading', group: 'essay', blurb: '读过的书和文章，以及读完留下的想法。' },
  { name: '情绪', slug: 'emotion', group: 'essay', blurb: '焦虑、疲惫、开心这些说不清的状态。' },
  { name: '人际关系', slug: 'relationships', group: 'essay', blurb: '和朋友、家人、同学怎么相处。' },
  { name: '消费', slug: 'consumption', group: 'essay', blurb: '买东西时的判断和花钱之后的感受。' },
  { name: '音乐', slug: 'music', group: 'essay', blurb: '听过的歌、现场演出和旋律背后的故事。' },
  { name: '翻译', slug: 'translation', group: 'essay', blurb: '跨语种转换时的字词推敲、语感得失与意境还原。' },
  // 模型印象
  { name: '日常主力', slug: 'daily-driver', group: 'model', blurb: '会长期留在默认入口里的那种。' },
  { name: '代码', slug: 'coding', group: 'model', blurb: '写代码、改仓库、读报错这类活。' },
  { name: '中文', slug: 'chinese', group: 'model', blurb: '中文表达自然，不是翻译腔。' },
  { name: '写作', slug: 'writing', group: 'model', blurb: '文字表达自然，长文读起来不端着。' },
  { name: '长上下文', slug: 'long-context', group: 'model', blurb: '塞进去一大坨材料还能记住。' },
  { name: '工具调用', slug: 'tool-use', group: 'model', blurb: '函数调用、结构化输出稳定。' },
  { name: '多模态', slug: 'multimodal', group: 'model', blurb: '看图、截图、图表读得懂。' },
  { name: '强推理', slug: 'strong-reasoning', group: 'model', blurb: '难题肯想、步骤站得住。' },
  { name: '便宜', slug: 'cheap', group: 'model', blurb: '价格低到可以随手用。' },
  { name: '快', slug: 'fast', group: 'model', blurb: '首字和出字都利索。' },
  { name: '慢', slug: 'slow', group: 'model', blurb: '等它出结果要有点耐心。' },
  { name: '贵', slug: 'pricey', group: 'model', blurb: '用之前要先算一下账。' },
  { name: '稳定', slug: 'stable', group: 'model', blurb: '同样的提示词，结果不会一天一个样。' },
  { name: '创意', slug: 'creative', group: 'model', blurb: '写东西的时候敢往意外处走。' },
  // 出处
  { name: 'Anthropic团队·Addy Osmani 等', slug: 'anthropic-addy-osmani', group: 'source', blurb: 'Anthropic 官方工程博客，作者是 Addy Osmani，Morgan Westlee Lunt 和 Qing Wang。' },
  { name: 'Anthropic团队·Addy Osmani', slug: 'anthropic-addy-osmani-solo', group: 'source', blurb: 'Anthropic 官方博客 claude.dev 的工程文章，作者是 Addy Osmani。' },
  { name: 'Anthropic团队·Prithvi Rajasekaran 等', slug: 'anthropic-prithvi-rajasekaran', group: 'source', blurb: 'Anthropic 研究博客，作者是应用 AI 团队的 Prithvi Rajasekaran，Ethan Dixon，Carly Ryan 和 Jeremy Hadfield。' },
  { name: 'Cognition团队·Walden Yan', slug: 'cognition-walden-yan', group: 'source', blurb: 'Cognition 官方博客，作者是 Walden Yan。' },
  { name: 'Anthropic团队·Wes Gurnee 等', slug: 'anthropic-wes-gurnee', group: 'source', blurb: 'Anthropic 可解释性研究，配套论文的作者是 Wes Gurnee 和 Nicholas Sofroniew 等十六人。' },
  { name: '斯坦福团队·Joon Sung Park 等', slug: 'stanford-joonsung-park', group: 'source', blurb: '斯坦福大学人机交互方向，作者是 Joon Sung Park，Joseph C. O’Brien，Carrie J. Cai 等六人。' },
  { name: 'DeepSeek团队·Yujia Qiao 等', slug: 'deepseek-yujia-qiao', group: 'source', blurb: 'DeepSeek 产品团队，文章由 Yujia Qiao 执笔，团队共同实践与审阅。' },
  { name: 'MIT CSAIL·Rikiya Takehi 等', slug: 'mit-csail-rikiya-takehi', group: 'source', blurb: 'MIT CSAIL 的研究博客文章，作者是 Rikiya Takehi，Jayden Teoh，Alex Zhang 和 Omar Khattab。' },
  { name: '帝国理工·Zexi Zhang 等', slug: 'imperial-zexi-zhang', group: 'source', blurb: '伦敦帝国理工学院 SWIRL 实验室的项目页，作者是 Zexi Zhang，Zecheng Zhu，Zidong Chen，Zulkhuu Tuya 和 Stephen James。' },
  { name: '纽约大学·Thomas Hikaru Clark 等', slug: 'nyu-thomas-clark', group: 'source', blurb: '纽约大学与得克萨斯大学奥斯汀分校的语言学研究，作者是 Thomas Hikaru Clark，Matias B. Martin 和 Kyle Mahowald。' },
  { name: 'Google DeepMind团队·Tim Genewein 等', slug: 'deepmind-tim-genewein', group: 'source', blurb: 'Google DeepMind 的 AGI 到 ASI 报告，作者是 Tim Genewein，Matija Franklin，Alexander Lerchner 等十四人。' },
  { name: 'Google DeepMind团队·Alexander Sasha Vezhnevets 等', slug: 'deepmind-vezhnevets', group: 'source', blurb: 'Google DeepMind 的 Concordia 生成式智能体建模库论文，作者是 Alexander Sasha Vezhnevets，John P. Agapiou，Avia Aharon 等十人。' },
  { name: 'Tianyu Ding 等四人', slug: 'tianyu-ding', group: 'source', blurb: 'arXiv 综述《Always-On Agents》，作者是 Tianyu Ding，Aditya Nannapaneni，Bingfan Liu 和 Ling Zhang。' },
  { name: 'Vercel设计团队·Geist', slug: 'vercel-geist', group: 'source', blurb: 'Vercel 的 Geist 设计系统公开文档，由 Vercel 设计团队维护，配套组件包和字体都在 geist 名下。' },
  { name: 'Anthropic团队·Thariq Shihipar', slug: 'anthropic-thariq-shihipar', group: 'source', blurb: 'Anthropic 官方博客 claude.dev，作者是 Claude Code 团队的 Thariq Shihipar。' },
  { name: 'Anthropic团队·Vivek Nair', slug: 'anthropic-vivek-nair', group: 'source', blurb: 'Anthropic 官方博客 claude.dev 的工程文章，作者是 Claude Docs 服务团队的 Vivek Nair。' },
  { name: 'Anthropic团队·Lance Martin', slug: 'anthropic-lance-martin', group: 'source', blurb: 'Anthropic 研究博客，作者是 Lance Martin，配图由 Monika Tuchowska 绘制。' },
  { name: '华盛顿大学·Jacob O. Wobbrock 与 Julie A. Kientz', slug: 'uw-wobbrock-kientz', group: 'source', blurb: '华盛顿大学人机交互方向的两位作者 Jacob O. Wobbrock 与 Julie A. Kientz，文章发表于 ACM Interactions。' },
  { name: 'Lisa Anthony', slug: 'lisa-anthony', group: 'source', blurb: '人机交互研究者，CHI 的长期作者与程序委员会成员，博客写 CHI 投稿与论文写作。' },
  { name: '微软研究院·Saleema Amershi 等', slug: 'msr-amershi', group: 'source', blurb: '微软研究院的人机交互团队，作者是 Saleema Amershi，Dan Weld，Mihaela Vorvoreanu 等十三人。' },
  { name: 'KAIST·Yewon Kim 等', slug: 'kaist-yewon-kim', group: 'source', blurb: 'KAIST 与卡内基梅隆大学的人机交互与音乐计算团队，作者是 Yewon Kim，Sung-Ju Lee 和 Chris Donahue。' },
  { name: '复旦团队·Jiangjie Chen 等', slug: 'fudan-jiangjie-chen', group: 'source', blurb: '复旦大学的角色扮演语言智能体综述，作者是 Jiangjie Chen，Xintao Wang，Rui Xu 等十八人，发表于 TMLR 2024。' },
  { name: 'Google DeepMind团队·Chao Zhang 等', slug: 'deepmind-chao-zhang', group: 'source', blurb: 'Google DeepMind 与康奈尔大学的人机交互研究，作者是 Chao Zhang，Abe Davis，Chih-Wei Chen 和 Chin-Chia Hsu。' },
  { name: 'OpenAI团队', slug: 'openai-team', group: 'source', blurb: 'OpenAI 官方博客 openai.com/index 的安全与研究报告，按 OpenAI 统一署名，没有个人作者。' },
  { name: 'Anthropic团队·Runjin Chen 等', slug: 'anthropic-runjin-chen', group: 'source', blurb: 'Anthropic 团队与合作者的 Persona Vectors 研究，作者是 Runjin Chen，Andy Arditi，Henry Sleight，Owain Evans 和 Jack Lindsey。' },
  { name: '清华团队·Diankun Wu 等', slug: 'thu-diankun-wu', group: 'source', blurb: '清华大学空间智能方向的研究，作者是 Diankun Wu，Fangfu Liu，Yi-Hsin Hung 和 Yueqi Duan，发表于 NeurIPS 2025。' },
  { name: '斯坦福与NVIDIA·Yunfan Jiang 等', slug: 'stanford-nvidia-yunfan-jiang', group: 'source', blurb: '斯坦福大学与 NVIDIA 等机构的 VIMA 多模态机器人操作研究，作者是 Yunfan Jiang，Agrim Gupta，Zichen Zhang，Guanzhi Wang 等十人，发表于 ICML 2023。' },
] as const satisfies readonly { name: string; slug: string; group: TagGroupId; blurb: string }[];

export type TagName = (typeof TAGS)[number]['name'];
export const TAG_NAMES = /* @__PURE__ */ TAGS.map((t) => t.name) as [TagName, ...TagName[]];

/*
 * 系列：半受控词表。
 *
 * 文章 frontmatter 的 series 还是自由字符串（新建系列直接在文章里写名字），
 * 这里登记的名字会进编辑器的自动补全，防止「热题100 / 热题 100」这种漂移。
 * 技术区先按 SUBCATEGORIES 的方向排列，同方向按下方顺序读，系列内的篇目按 seriesOrder 排列。
 * 系列满两篇自动上架。跨方向的系列共用篇目编号，独立文章只填方向即可。
 */
export const SERIES = [
  { name: 'AI 时代手记', blurb: 'AI 时代里学习、工作和生活的一些记录。' },
  { name: '力扣热题 100', blurb: '力扣热题 100 的题解。' },
  { name: '东大创造情报入试', blurb: '东京大学情報理工学系研究科 創造情報学専攻 入试真题的完整拆解与实现。' },

  // 编程基础
  { name: '编程知识扫盲', blurb: '读懂 JSON、YAML 和 TOML，看看 SVG 怎样用文本描述图形。' },

  // 数据结构
  { name: '线性结构笔记', blurb: '从指针操作和链表归并入手，实现栈和队列，再用栈求表达式的值。' },
  { name: '稀疏矩阵笔记', blurb: '从数组寻址和特殊矩阵压缩，到稀疏矩阵的转置与链式存储。' },
  { name: '字符串匹配笔记', blurb: '从 KMP 入手，理解模式串失配时可以跳过哪些比较。' },
  { name: '树与二叉树笔记', blurb: '从二叉树的存储、遍历和还原，读到森林转换、线索二叉树与哈夫曼树。' },
  { name: '图与集合笔记', blurb: '从顶点和边出发，学习图的表示、遍历和连通性判断。' },
  { name: '有序表查找笔记', blurb: '对照二分查找和插值查找，看每一步该怎样选择探测位置、缩小区间。' },
  { name: '平衡树与索引笔记', blurb: '看平衡树如何控制高度，B 树如何减少读盘次数，树状数组如何维护区间和。' },
  { name: '哈希表笔记', blurb: '从哈希函数出发，理解键如何映射到存储位置，以及冲突怎样处理。' },
  { name: '排序', blurb: '从比较排序的下界讲到非比较排序，以及标准库里的混合策略。' },

  // 数据库
  { name: '数据库基础', blurb: '从 CMU 15-445 的关系模型入门，走进 SQLite 的存储页、索引和事务。' },

  // 你应该重新学python了
  { name: 'python网络编程', blurb: '从 IP、网卡与端口出发，用 UDP 和 TCP 写出可以多人聊天的程序。' },
  { name: 'python数据库编程', blurb: '用 sqlite3 建表、查询和管理事务，给角色记忆管理系统接上图形界面。' },
  { name: 'python数值分析', blurb: '用 NumPy 做数组运算，用 Pandas 清洗和汇总表格，再用 Matplotlib 画出结果。' },
  { name: 'python密码学编程', blurb: '从文件摘要和消息认证到 AES 加密，最后做一个带图形界面的文件加密工具。' },

  // 前端与工具
  { name: 'Git 原理与实践', blurb: '理解工作树和变基如何处理文件与提交，再复盘一次变基事故。' },
  { name: 'GitHub Actions 笔记', blurb: '从第一份 CI 工作流到访问令牌，最后用 Actions 自动更新个人主页。' },

  // 系统工程
  { name: '从零到一的全栈', blurb: '从安装 Nginx 和管理进程开始，部署静态站点，配置 HTTPS、反向代理和负载均衡。' },
  { name: '性能与并发笔记', blurb: '同一份世界账本，先查一次对话为什么要等 55 秒，再查多个进程如何覆盖彼此的改动。' },

  // 在正式学AI之前
  { name: '经典AI搜索算法', blurb: '从迷宫里的 A* 到对抗博弈和任务分配，最后看看搜索在深度学习中的应用。' },
  { name: '群智能算法', blurb: '从蚂蚁觅食出发，研究个体间的局部互动如何帮助群体寻找更好的解。' },

  // AI 与大模型
  { name: '从零手写GPT之PyTorch入门', blurb: '从安装 PyTorch 开始，为动手实现神经网络做准备。' },

  // Agent 开发
  { name: '上下文与提示词', blurb: '从角色的内心独白实验到提示词的版本对比，追踪每次改动怎样影响模型输出。' },
  { name: '记忆系统工程笔记', blurb: '把对话整理成事实卡片，检查召回质量，再追踪一条消息能否传到另一个角色。' },
  { name: '环境感知笔记', blurb: '从实地踏查一条电车线开始，推敲角色能看到什么，以及怎样判断两人是否相遇。' },
] as const;

/** 文章摘要长度，构建校验、编辑器提示和保存检查共用。 */
export const POST_DESCRIPTION_LENGTH = { min: 10, max: 300 } as const;

/** 中文平均阅读速度，字/分钟。 */
export const CJK_CHARS_PER_MINUTE = 380;
/** 西文平均阅读速度，词/分钟。 */
export const LATIN_WORDS_PER_MINUTE = 220;
