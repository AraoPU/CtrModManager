'use strict';

(function () {
  const api = window.ctr;

  const SVG_OPEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">';

  const ICONS = {
    search: `${SVG_OPEN}<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg>`,
    arrowLeft: `${SVG_OPEN}<path d="M19 12H5"/><path d="M11 6l-6 6 6 6"/></svg>`,
    star: `${SVG_OPEN}<path d="M12 3.8l2.6 5.3 5.8.85-4.2 4.1 1 5.75L12 17.1l-5.2 2.7 1-5.75-4.2-4.1 5.8-.85z"/></svg>`,
    starFill:
      '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M12 3.8l2.6 5.3 5.8.85-4.2 4.1 1 5.75L12 17.1l-5.2 2.7 1-5.75-4.2-4.1 5.8-.85z"/></svg>',
    plus: `${SVG_OPEN}<path d="M12 5v14M5 12h14"/></svg>`,
    folder: `${SVG_OPEN}<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h5a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2z"/></svg>`,
    external: `${SVG_OPEN}<path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>`,
    reveal: `${SVG_OPEN}<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h5a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2z"/><path d="M10.3 14.7l4.4-4.4"/><path d="M11.6 10.3h3.1v3.1"/></svg>`,
    desktop: `${SVG_OPEN}<rect x="3.5" y="4.5" width="17" height="12" rx="2"/><path d="M9 20h6"/><path d="M12 16.5V20"/></svg>`,
    trash: `${SVG_OPEN}<path d="M4 7h16"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7"/><path d="M6.5 7l.8 12.1A1.5 1.5 0 0 0 8.8 20.5h6.4a1.5 1.5 0 0 0 1.5-1.4L17.5 7"/><path d="M10 11v5.5M14 11v5.5"/></svg>`,
    edit: `${SVG_OPEN}<path d="M4.5 19.5l4.3-1L19 8.3a2 2 0 0 0 0-2.8l-.5-.5a2 2 0 0 0-2.8 0L5.5 15.2z"/><path d="M14.2 6.7l3.1 3.1"/></svg>`,
    refresh: `${SVG_OPEN}<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 5.5V11h-5.5"/></svg>`,
    copy: `${SVG_OPEN}<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 5.5A1.5 1.5 0 0 0 13.5 4h-8A1.5 1.5 0 0 0 4 5.5v8A1.5 1.5 0 0 0 5.5 15H6"/></svg>`,
    chevronDown: `${SVG_OPEN}<path d="M6 9.5l6 6 6-6"/></svg>`,
    chevronLeft: `${SVG_OPEN}<path d="M15 5.5L8.5 12l6.5 6.5"/></svg>`,
    chevronRight: `${SVG_OPEN}<path d="M9 5.5l6.5 6.5L9 18.5"/></svg>`,
    alert: `${SVG_OPEN}<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5"/><path d="M12 16.5h.01"/></svg>`,
    info: `${SVG_OPEN}<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><path d="M12 7.5h.01"/></svg>`,
    bilibili:
      '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M17.813 4.653h.854c1.51.054 2.769.578 3.773 1.574 1.004.995 1.524 2.249 1.56 3.76v7.36c-.036 1.51-.556 2.769-1.56 3.773s-2.262 1.524-3.773 1.56H5.333c-1.51-.036-2.769-.556-3.773-1.56S.036 18.858 0 17.347v-7.36c.036-1.511.556-2.765 1.56-3.76 1.004-.996 2.262-1.52 3.773-1.574h.774l-1.174-1.12a1.234 1.234 0 0 1-.373-.906c0-.356.124-.658.373-.907l.027-.027c.267-.249.573-.373.92-.373.347 0 .653.124.92.373L9.653 4.44c.071.071.134.142.187.213h4.267a.836.836 0 0 1 .16-.213l2.853-2.747c.267-.249.573-.373.92-.373.347 0 .662.151.929.4.267.249.391.551.391.907 0 .355-.124.657-.373.906zM5.333 7.24c-.746.018-1.373.276-1.88.773-.506.498-.769 1.13-.786 1.894v7.52c.017.764.28 1.395.786 1.893.507.498 1.134.756 1.88.773h13.334c.746-.017 1.373-.275 1.88-.773.506-.498.769-1.129.786-1.893v-7.52c-.017-.765-.28-1.396-.786-1.894-.507-.497-1.134-.755-1.88-.773zM8 11.107c.373 0 .684.124.933.373.25.249.383.569.4.96v1.173c-.017.391-.15.711-.4.96-.249.25-.56.374-.933.374s-.684-.125-.933-.374c-.25-.249-.383-.569-.4-.96V12.44c0-.373.129-.689.386-.947.258-.257.574-.386.947-.386zm8 0c.373 0 .684.124.933.373.25.249.383.569.4.96v1.173c-.017.391-.15.711-.4.96-.249.25-.56.374-.933.374s-.684-.125-.933-.374c-.25-.249-.383-.569-.4-.96V12.44c.017-.391.15-.711.4-.96.249-.249.56-.373.933-.373Z"/></svg>',
    github:
      '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>',
    adrarl:
      '<svg viewBox="0 0 48 48" fill="none"><defs><linearGradient id="ctrAdrarlBg" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse"><stop stop-color="#863bff"/><stop offset="1" stop-color="#6366f1"/></linearGradient></defs><rect width="48" height="48" rx="12" fill="url(#ctrAdrarlBg)"/><path fill-rule="evenodd" d="M24 12 L35 36 L30 36 L28 30 L20 30 L18 36 L13 36 Z M24 20 L26.5 28 L21.5 28 Z" fill="#ffffff"/></svg>',
    thunderstore:
      '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="m.322 13.174 4.706 8.192L7.2 16.855 4.824 12.72a1.416 1.416 0 0 1 0-1.444l2.965-5.16c.265-.46.718-.723 1.245-.723h1.595l-3.086 6.953h3.812L6.171 22.403 16.583 9.914h-3.201l2.184-4.52h6.052L24 1.25H7.175c-.86 0-1.598.428-2.028 1.174l-4.825 8.4a2.306 2.306 0 0 0 0 2.35m7.213 9.576h9.29a2.29 2.29 0 0 0 2.03-1.176l4.825-8.4a2.317 2.317 0 0 0 0-2.35l-1.93-3.36h-4.763l2.19 3.813c.262.46.262.987 0 1.444l-2.964 5.162a1.41 1.41 0 0 1-1.248.723h-2.154l-1.497-.017z"/></svg>',
    check: `${SVG_OPEN}<path d="M5 12.5l4.5 4.5L19 7"/></svg>`,
    close: `${SVG_OPEN}<path d="M6 6l12 12M18 6L6 18"/></svg>`,
    package: `${SVG_OPEN}<path d="M12 3.2l8 4.3v9L12 20.8l-8-4.3v-9z"/><path d="M4 7.5l8 4.3 8-4.3"/><path d="M12 11.8v9"/></svg>`,
    download: `${SVG_OPEN}<path d="M12 4v10"/><path d="M8 10.5l4 4 4-4"/><path d="M5 19h14"/></svg>`,
    play: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M8.5 5.3l10 6.7-10 6.7z"/></svg>',
    playOutline: `${SVG_OPEN}<path d="M8.5 5.3l10 6.7-10 6.7z"/></svg>`,
    gear: `${SVG_OPEN}<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>`,
    config: `${SVG_OPEN}<path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17" r="2"/></svg>`,
    grid: `${SVG_OPEN}<rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/></svg>`,
    cover: `${SVG_OPEN}<rect x="4.5" y="3.5" width="6.5" height="17" rx="1.6"/><rect x="13.5" y="3.5" width="6.5" height="17" rx="1.6"/></svg>`,
    heart: `${SVG_OPEN}<path d="M12 20l-1.2-1.1C6.2 14.9 4 12.8 4 10.2A4.2 4.2 0 0 1 8.2 6c1.5 0 2.9.7 3.8 1.9A4.7 4.7 0 0 1 15.8 6 4.2 4.2 0 0 1 20 10.2c0 2.6-2.2 4.7-6.8 8.7z"/></svg>`,
    wechat:
      '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M8.691 2.188C3.891 2.188 0 5.476 0 9.53c0 2.212 1.17 4.203 3.002 5.55a.59.59 0 0 1 .213.665l-.39 1.48c-.019.07-.048.141-.048.213 0 .163.13.295.29.295a.326.326 0 0 0 .167-.054l1.903-1.114a.864.864 0 0 1 .717-.098 10.16 10.16 0 0 0 2.837.403c.276 0 .543-.027.811-.05-.857-2.578.157-4.972 1.932-6.446 1.703-1.415 3.882-1.98 5.853-1.838-.576-3.583-4.196-6.348-8.596-6.348zM5.785 5.991c.642 0 1.162.529 1.162 1.18a1.17 1.17 0 0 1-1.162 1.178A1.17 1.17 0 0 1 4.623 7.17c0-.651.52-1.18 1.162-1.18zm5.813 0c.642 0 1.162.529 1.162 1.18a1.17 1.17 0 0 1-1.162 1.178 1.17 1.17 0 0 1-1.162-1.178c0-.651.52-1.18 1.162-1.18zm5.34 2.867c-1.797-.052-3.746.512-5.28 1.786-1.72 1.428-2.687 3.72-1.78 6.22.942 2.453 3.666 4.229 6.884 4.229.826 0 1.622-.12 2.361-.336a.722.722 0 0 1 .598.082l1.584.926a.272.272 0 0 0 .14.047c.134 0 .24-.111.24-.247 0-.06-.023-.12-.038-.177l-.327-1.233a.582.582 0 0 1-.023-.156.49.49 0 0 1 .201-.398C23.024 18.48 24 16.82 24 14.98c0-3.21-2.931-5.837-6.656-6.088V8.89c-.135-.01-.27-.027-.407-.03zm-2.53 3.274c.535 0 .969.44.969.982a.976.976 0 0 1-.969.983.976.976 0 0 1-.969-.983c0-.542.434-.982.97-.982zm4.844 0c.535 0 .969.44.969.982a.976.976 0 0 1-.969.983.976.976 0 0 1-.969-.983c0-.542.434-.982.969-.982z"/></svg>',
    afdian:
      '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M9 14.234a.567.567 0 1 0 0 1.134.567.567 0 0 0 0-1.134m5.351 1.705a.567.567 0 1 0 0 1.135.567.567 0 0 0 0-1.135m8.401 1.436c-.189.095-.461.1-.713.013-.169-.06-.352-.116-.534-.172-.339-.104-.904-.276-1.011-.407a.533.533 0 1 0-.853.643c.059.08.139.146.22.209-.816 1.131-4.398 3.382-9.464 2.273-2.283-.5-3.819-1.413-4.444-2.639-.451-.885-.348-1.797-.133-2.293.62-1.29 5.097-4.261 7.955-5.943a.537.537 0 0 0 .188-.733c-.149-.254-.49-.356-.73-.189-.231.135-1.015.601-2.015 1.236-.338-.227-.923-.508-1.86-.6-1.486-.148-4.92-.805-6.029-1.275C2.535 7.162.731 6.27 1.131 5.267c.092-.234.527-.613 1.47-.974a8.5 8.5 0 0 1 1.995-.492l-.212.103c-.642.312-1.343.662-1.813 1.075-.034-.022-.07-.044-.094-.069a.527.527 0 0 0-.754-.017.533.533 0 0 0-.017.756c.19.2.471.35.829.465l.039.014c1.245.383 3.458.336 6.578.211 1.345-.052 2.615-.102 3.674-.082 3.512.07 6.152 1.469 8.07 4.279 1.178 1.725.753 3.426.079 4.903a1.4 1.4 0 0 1-.231-.222.54.54 0 0 0-.75-.085.535.535 0 0 0-.086.751c.109.137.665.778 1.355.724l.037-.002c.021-.003.042.001.064-.003.472-.086.768-.063 1.045.111.367.232.547.37.511.485-.021.073-.076.125-.168.177M8.19 11.418l-.315.231a1.6 1.6 0 0 1-.243-.32c.123-.038.33.007.558.089m14.733 4.356a1.9 1.9 0 0 0-.81-.27c.632-1.544 1.034-3.565-.336-5.572-2.096-3.072-5.101-4.668-8.93-4.744-1.091-.022-2.377.029-3.737.083-1.58.063-3.683.145-5.112.027.285-.155.588-.304.851-.431 1.006-.49 1.797-.872 1.535-1.548-.137-.396-.547-.603-1.219-.618C3.748 2.669.688 3.489.138 4.872c-.31.779-.361 2.282 2.775 3.61 1.29.548 4.934 1.216 6.341 1.355.397.039.701.119.931.205a75 75 0 0 0-.986.664c-.577-.329-1.521-.718-2.226-.237a.94.94 0 0 0-.435.768c-.01.385.224.763.486 1.066-1.038.83-1.877 1.634-2.175 2.253-.332.762-.467 2.008.153 3.224.786 1.544 2.524 2.62 5.166 3.199 3.454.755 6.437.075 8.411-.966 1.099-.579 1.878-1.27 2.257-1.887l.356.113c.169.051.338.103.496.159.522.181 1.1.157 1.545-.068l.025-.013c.336-.177.577-.46.683-.803.285-.922-.528-1.432-1.018-1.74"/></svg>'
  };

  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
  const MODS_PAGE_SIZE = 20;

  const state = {
    settings: {
      favorites: [],
      defaultGame: null,
      activeProfiles: {},
      gamePaths: {},
      steamAppIds: {},
      launchArgs: {},
      modLaunchArgs: {},
      ignoredUpdates: {},
      collapsedSections: [],
      launchMode: 'steam',
      steamPath: '',
      customLaunchPath: '',
      customLaunchArgs: '',
      theme: 'system',
      showDownloadDialog: true,
      autoToggleDependencies: true,
      shortcutBadge: true
    },
    games: null,
    fetchedAt: null,
    // 最近 3 天在 Thunderstore 新出现的游戏（slug 集合）
    newGames: new Set(),
    // Thunderstore 按收录时间倒序返回的前几个游戏
    recentSlugs: [],
    loading: true,
    refreshing: false,
    error: null,
    query: '',
    view: 'home',
    gameView: 'icon',
    gameSlug: null,
    stage: 'profiles',
    section: 'mods',
    profiles: [],
    profileId: null,
    autoOpened: false,
    tabs: [],
    downloads: [],
    // 分享码后台上传：与下载队列分开，标题栏单独提示
    upload: null,
    // 工作区状态栏：进入配置时获取 Thunderstore 模组列表的进度
    modFetch: {
      game: null,
      active: false,
      percent: 0,
      label: '',
      error: null,
      updatedAt: 0
    },
    browser: {
      slug: null,
      packages: [],
      loading: false,
      refreshing: false,
      error: null,
      fetchedAt: null,
      query: '',
      page: 1,
      hideDeprecated: true,
      sort: 'default'
    },
    configs: {
      game: null,
      profileId: null,
      files: [],
      loading: false,
      loaded: false,
      error: null
    }
  };

  const els = {
    main: document.getElementById('main'),
    titlebar: document.querySelector('.titlebar'),
    homeTab: document.getElementById('home-tab'),
    tabStrip: document.getElementById('tab-strip'),
    toastRoot: document.getElementById('toast-root'),
    modalRoot: document.getElementById('modal-root'),
    downloadsBadge: document.getElementById('downloads-badge'),
    downloadsButton: document.getElementById('btn-downloads'),
    downloadsProgress: document.getElementById('downloads-progress'),
    downloadsProgressFill: document.getElementById('downloads-progress-fill'),
    uploadButton: document.getElementById('btn-upload'),
    uploadLabel: document.getElementById('upload-label')
  };

  let lastView = null;
  let lastPageKey = null;
  // 分享码弹窗当前绑定的上传任务：主进程进度回来时只更新对应的弹窗
  let activeProfileCodeModal = null;
  // 页面级切换动画（View Transitions）：点击的卡片放大成页面，关闭时页面缩回卡片
  const PAGE_HERO = 'page-hero';
  let activeViewTransition = null;
  let heroElement = null;
  let pendingPageTransition = null;
  // 过渡期间锁住 render：异步数据回来后若立刻 replaceChildren，会赶在浏览器捕获新快照前
  // 把打了 view-transition-name 的新页面节点换掉，过渡就退化成整体淡入淡出。
  let pageTransitionLock = false;
  let pendingPageRender = false;
  // 按视图记住滚动位置：主区 + 视图内所有可滚动容器（工作区侧栏、列表面板等）
  const viewScrollMemory = new Map();

  // 收集当前视图里所有滚动过的容器，按「类名 + 出现顺序」作为键
  function captureScrollPositions() {
    const items = [];
    for (const el of els.main.querySelectorAll('*')) {
      if (!el.scrollTop && !el.scrollLeft) continue;
      if (el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth) continue;
      items.push({ key: String(el.className || el.tagName), top: el.scrollTop, left: el.scrollLeft });
    }
    return items;
  }

  // 渲染完成后按同样的键把位置还回去；同一类名出现多次时按顺序一一对应
  // 返回成功恢复的个数（内容还没铺开时会被浏览器钳成 0，调用方据此重试）
  function restoreScrollPositions(items) {
    if (!items || !items.length) return 0;
    const byKey = new Map();
    for (const item of items) {
      if (!byKey.has(item.key)) byKey.set(item.key, []);
      byKey.get(item.key).push(item);
    }
    let applied = 0;
    for (const el of els.main.querySelectorAll('*')) {
      const list = byKey.get(String(el.className || el.tagName));
      if (!list || !list.length) continue;
      const item = list.shift();
      el.scrollTop = item.top;
      el.scrollLeft = item.left;
      if (Math.abs(el.scrollTop - item.top) < 2) applied += 1;
    }
    return applied;
  }
  let activePicker = null;
  let dragSlug = null;
  let browserView = null;
  let browserSearchTimer = null;
  let downloadsView = null;
  let downloadsNav = null;
  let workspaceStatus = null;
  let activeDownloadModal = null;
  let downloadsOverview = null;
  let modPicker = null;
  // 正在自动检测路径的游戏，避免重复请求
  const pathDetectionInFlight = new Set();
  let steamPathDetectionInFlight = false;
  let updateModal = null;
  let modUpdateConfirm = null;
  let configEditor = null;
  let launchingGame = false;
  let appVersion = '';
  const collapsedSections = new Set();
  const modsView = { query: '', sort: 'default' };
  const configsView = { query: '' };

  /* ---------- Theme ---------- */

  const THEME_KEY = 'ctr-theme';
  const darkModeQuery = window.matchMedia('(prefers-color-scheme: dark)');
  let themePreference = 'system';
  let themePreviewToken = 0;

  function resolveTheme(pref) {
    if (pref === 'light' || pref === 'dark') return pref;
    return darkModeQuery.matches ? 'dark' : 'light';
  }

  function applyTheme(pref) {
    themePreference = pref === 'light' || pref === 'dark' ? pref : 'system';
    document.documentElement.dataset.theme = resolveTheme(themePreference);
    try {
      localStorage.setItem(THEME_KEY, themePreference);
    } catch {
      // localStorage 不可用时忽略，主题只在本次运行生效
    }
  }

  // 预览主题：先让主进程切换 nativeTheme，再按系统实际深浅色渲染。
  // 否则「跟随系统」会被之前保存的 themeSource 影响，只能保存后才生效。
  async function previewTheme(pref) {
    themePreviewToken += 1;
    const token = themePreviewToken;
    const value = pref === 'light' || pref === 'dark' ? pref : 'system';
    themePreference = value;
    try {
      localStorage.setItem(THEME_KEY, value);
    } catch {
      // 忽略未持久化的预览状态
    }

    try {
      const resolved = await api.app.previewTheme(value);
      if (token !== themePreviewToken) return;
      if (resolved === 'light' || resolved === 'dark') {
        document.documentElement.dataset.theme = resolved;
        return;
      }
    } catch {
      // 主进程不可用时退回 matchMedia 判断
    }

    if (token !== themePreviewToken) return;
    document.documentElement.dataset.theme = resolveTheme(value);
  }

  if (darkModeQuery.addEventListener) {
    darkModeQuery.addEventListener('change', () => {
      if (themePreference === 'system') applyTheme('system');
    });
  }

  // 先用上次的主题渲染，避免启动时闪一下浅色
  try {
    applyTheme(localStorage.getItem(THEME_KEY) || 'system');
  } catch {
    applyTheme('system');
  }

  init();

  async function init() {
    wireWindowControls();
    wireTabs();
    wireEvents();
    // 窗口材质：Windows 11 用系统 Mica，其它环境保持本地实色样式
    api.app
      .windowMaterial()
      .then((material) => {
        document.documentElement.dataset.material = material === 'mica' ? 'mica' : 'solid';
      })
      .catch(() => {
        document.documentElement.dataset.material = 'solid';
      });
    render();

    const [settings, cache, version] = await Promise.all([
      api.settings.get().catch(() => null),
      api.games.cache().catch(() => null),
      api.app.version().catch(() => '')
    ]);

    appVersion = String(version || '');

    if (settings) {
      state.settings = settings;
      state.gameView = settings.gameView === 'cover' ? 'cover' : 'icon';
      applyTheme(settings.theme || 'system');
      collapsedSections.clear();
      for (const key of settings.collapsedSections || []) collapsedSections.add(key);
    }

    // 启动时没有 Steam 路径就静默检测一次，成功失败都不提示
    if (settings && !String(settings.steamPath || '').trim()) {
      maybeAutoDetectSteamPath();
    }

    if (cache && Array.isArray(cache.games) && cache.games.length > 0) {
      state.games = cache.games;
      state.fetchedAt = cache.fetchedAt || null;
      state.newGames = new Set(Array.isArray(cache.newGames) ? cache.newGames : []);
      state.recentSlugs = Array.isArray(cache.recentSlugs) ? cache.recentSlugs : [];
      state.loading = false;
    }

    render();
    maybeAutoOpen();
    maybeAutoCheckUpdate();
    refreshGames();
  }

  // 首次启动静默检测 Steam 安装路径：只写配置，成功失败都不弹提示
  async function maybeAutoDetectSteamPath() {
    if (steamPathDetectionInFlight) return;
    if (String((state.settings && state.settings.steamPath) || '').trim()) return;

    steamPathDetectionInFlight = true;
    try {
      const detected = await api.settings.detectSteamPath();
      if (!detected) return;
      // 检测期间用户可能已经在设置里手动填了
      if (String((state.settings && state.settings.steamPath) || '').trim()) return;

      state.settings = await api.settings.update({ steamPath: detected });
    } catch {
      // 静默失败，用户仍可在设置里手动选择
    } finally {
      steamPathDetectionInFlight = false;
    }
  }

  function wireWindowControls() {
    const MAXIMIZE_ICON =
      '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.1"><rect x="2.2" y="2.2" width="7.6" height="7.6" rx="1"/></svg>';
    const RESTORE_ICON =
      '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.1"><rect x="2.2" y="3.8" width="6" height="6" rx="1"/><path d="M4 2.2h4.6a1.2 1.2 0 0 1 1.2 1.2V8"/></svg>';

    const maxButton = document.getElementById('btn-max');
    const syncMaximizeIcon = (maximized) => {
      maxButton.innerHTML = maximized ? RESTORE_ICON : MAXIMIZE_ICON;
      maxButton.title = maximized ? '还原' : '最大化';
      maxButton.setAttribute('aria-label', maximized ? '还原' : '最大化');
    };

    maxButton.addEventListener('click', async () => {
      try {
        syncMaximizeIcon(Boolean(await api.window.toggleMaximize()));
      } catch {
        // 忽略窗口状态查询失败
      }
    });

    const unsubscribeMaximize = api.window.onMaximizeChange(syncMaximizeIcon);
    window.addEventListener('beforeunload', () => unsubscribeMaximize(), { once: true });
    api.window
      .isMaximized()
      .then(syncMaximizeIcon)
      .catch(() => {});

    document.getElementById('btn-min').addEventListener('click', () => api.window.minimize());
    document.getElementById('btn-close').addEventListener('click', () => api.window.close());
    document.getElementById('btn-settings').addEventListener('click', openGlobalSettings);
    document.getElementById('btn-downloads').addEventListener('click', openDownloadsOverview);
    document.getElementById('btn-upload').addEventListener('click', () => {
      if (state.upload) openProfileCodeModal(state.upload);
    });
  }

  function wireTabs() {
    els.homeTab.addEventListener('click', goHome);
    els.tabStrip.addEventListener(
      'wheel',
      (event) => {
        if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
        els.tabStrip.scrollLeft += event.deltaY;
        event.preventDefault();
      },
      { passive: false }
    );
  }

  function wireEvents() {
    // 过渡伪元素在顶层会拦截鼠标：在捕获阶段先一步接管，结束动画再把这一下点击补发给真实控件
    window.addEventListener(
      'pointerdown',
      (event) => {
        if (!activeViewTransition || event.button !== 0) return;
        const x = event.clientX;
        const y = event.clientY;
        const hadQueuedRender = pendingPageRender;
        interruptPageTransition();
        requestAnimationFrame(() => {
          if (hadQueuedRender) render();
          const target = document.elementFromPoint(x, y);
          if (!target || target === document.documentElement || target === document.body) return;
          // 只补发点击，避免重复触发 pointerdown 相关逻辑
          target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y }));
        });
      },
      true
    );

    // preload 的 subscribe 会返回取消订阅函数，统一存起来，页面卸载时清理。
    const subscriptions = [
      api.downloads.onUpdate((tasks) => {
        state.downloads = Array.isArray(tasks) ? tasks : [];
        onDownloadsUpdated();
      }),
      api.profiles.onUpdated((info) => {
        handleProfileUpdated(info);
      })
    ];
    if (typeof api.profiles.onUploadUpdate === 'function') {
      subscriptions.push(
        api.profiles.onUploadUpdate((task) => {
          handleUploadUpdate(task);
        })
      );
    }
    // 旧版 preload 没有这个订阅时不影响其余功能
    if (typeof api.mods.onProgress === 'function') {
      subscriptions.push(
        api.mods.onProgress((info) => {
          handleModFetchProgress(info);
        })
      );
    }
    if (typeof api.app.onUpdateProgress === 'function') {
      subscriptions.push(
        api.app.onUpdateProgress((progress) => handleUpdateProgress(progress)),
        api.app.onUpdateDownloaded((payload) => handleUpdateDownloaded(payload)),
        api.app.onUpdateError((payload) => handleUpdateError(payload))
      );
    }

    window.addEventListener('beforeunload', () => {
      for (const unsubscribe of subscriptions) {
        try {
          unsubscribe();
        } catch {
          // 忽略重复取消订阅
        }
      }
      subscriptions.length = 0;
    });

    api.downloads
      .list()
      .then((tasks) => {
        state.downloads = Array.isArray(tasks) ? tasks : [];
        onDownloadsUpdated();
      })
      .catch(() => {});

    if (typeof api.profiles.profileCodeUploadState === 'function') {
      api.profiles
        .profileCodeUploadState()
        .then((task) => {
          if (task) handleUploadUpdate(task);
        })
        .catch(() => {});
    }

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !configEditor) return;
      if (els.modalRoot.childElementCount > 0) return;
      closeConfigEditor();
    });

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      if (els.modalRoot.childElementCount > 0 || configEditor) return;
      const tab = currentTab();
      if (tab && tab.launchNotice) {
        tab.launchNotice = null;
        render();
      }
    });
  }

  /* ---------- State helpers ---------- */

  function findGame(slug) {
    return (state.games || []).find((game) => game.identifier === slug) || null;
  }

  function sortedGames(list) {
    return [...list].sort((a, b) => collator.compare(a.name, b.name));
  }

  // 备注名优先；没有备注时用游戏原名
  function gameDisplayName(game) {
    if (!game) return '';
    const remark = (state.settings && state.settings.gameRemarks
      ? state.settings.gameRemarks[game.identifier]
      : '') || '';
    return String(remark).trim() || game.name;
  }

  async function saveGameRemark(slug, value) {
    const remarks = { ...((state.settings && state.settings.gameRemarks) || {}) };
    const text = String(value || '').trim();
    if (text) remarks[slug] = text;
    else delete remarks[slug];
    state.settings = { ...state.settings, gameRemarks: remarks };
    try {
      // 清空时必须显式传 null，主进程才知道要删掉这一项
      const settings = await api.settings.update({ gameRemarks: { [slug]: text || null } });
      if (settings) state.settings = settings;
    } catch (error) {
      toast(`保存备注失败：${errorText(error)}`, true);
    }
  }

  // 记录最近打开的游戏（最新的在最前），收藏夹按这个顺序排
  function rememberRecentGame(slug) {
    if (!slug) return;
    const list = Array.isArray(state.settings.recentGames) ? state.settings.recentGames : [];
    if (list[0] === slug) return;
    const next = [slug, ...list.filter((item) => item !== slug)].slice(0, 100);
    state.settings = { ...state.settings, recentGames: next };
    api.settings
      .update({ recentGames: next })
      .then((settings) => {
        if (settings) state.settings = settings;
      })
      .catch(() => {});
  }

  // 点笔后把标题换成输入框：回车/点外面提交，Esc 取消，空白则还原原名
  function startGameRemarkEdit(game, row, options) {
    if (!row || row.querySelector('input')) return;
    const current = ((state.settings && state.settings.gameRemarks) || {})[game.identifier] || '';
    const extraClass = (options && options.inputClass) || '';
    const input = h('input', {
      type: 'text',
      class: `game-title-input${extraClass ? ` ${extraClass}` : ''}`,
      value: current,
      placeholder: game.name,
      autocomplete: 'off',
      spellcheck: 'false'
    });
    row.replaceChildren(input);
    input.focus();
    input.select();

    let settled = false;
    const commit = async () => {
      if (settled) return;
      settled = true;
      await saveGameRemark(game.identifier, input.value);
      render();
    };
    input.addEventListener('blur', () => {
      commit();
    });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        input.blur();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        settled = true;
        render();
      }
    });
  }

  function initialOf(name) {
    const trimmed = String(name || '').trim();
    return trimmed ? [...trimmed][0].toUpperCase() : '?';
  }

  function artUrl(slug, kind) {
    const size = kind === 'cover' ? 'cover-360x480' : 'icon-192x192';
    const encoded = encodeURIComponent(slug);
    return `https://ccdn.thunderstore.io/assets/${encoded}/${encoded}-${size}.webp`;
  }

  function bannerUrl(slug) {
    const encoded = encodeURIComponent(slug);
    return `https://ccdn.thunderstore.io/assets/${encoded}/${encoded}-bg-1920x620.webp`;
  }

  // 游戏页顶部横幅；不是每个社区都有，加载失败时直接移除不占位
  function buildGameBanner(game) {
    const banner = h('div', { class: 'game-banner', 'aria-hidden': 'true' });
    const image = h('img', {
      src: bannerUrl(game.identifier),
      alt: '',
      loading: 'lazy',
      decoding: 'async',
      referrerpolicy: 'no-referrer',
      draggable: 'false'
    });

    image.addEventListener('error', () => banner.remove());
    banner.append(image);
    return banner;
  }

  function buildGameArt(game, extraClass, kind = 'icon') {
    const fallbackKind = kind === 'cover' ? 'icon' : 'cover';
    const art = h('div', {
      class: `game-art ${extraClass || ''} ${kind}`.trim(),
      'aria-hidden': 'true'
    });

    const loader = h('span', { class: 'art-loader' });

    const image = h('img', {
      src: artUrl(game.identifier, kind),
      alt: '',
      loading: 'lazy',
      decoding: 'async',
      referrerpolicy: 'no-referrer',
      draggable: 'false'
    });

    image.addEventListener('load', () => loader.remove());

    image.addEventListener('error', () => {
      if (image.dataset.fallback !== fallbackKind) {
        image.dataset.fallback = fallbackKind;
        image.src = artUrl(game.identifier, fallbackKind);
        return;
      }
      art.replaceChildren(h('span', { class: 'art-fallback', text: initialOf(game.name) }));
    });

    art.append(image, loader);

    if (image.complete) {
      if (image.naturalWidth > 0) loader.remove();
      else image.dispatchEvent(new Event('error'));
    }

    return art;
  }

  function profileById(id) {
    return state.profiles.find((profile) => profile.id === id) || null;
  }

  const LOADER_LABELS = { bepinex: 'BepInEx', melonloader: 'MelonLoader' };

  function loaderLabel(id) {
    return LOADER_LABELS[id] || LOADER_LABELS.bepinex;
  }

  function installedModsByName() {
    const profile = profileById(state.profileId);
    const map = new Map();
    if (profile) {
      for (const mod of profile.mods) {
        map.set(String(mod.key || '').toLowerCase(), mod);
      }
    }
    return map;
  }

  function currentGame() {
    return findGame(state.gameSlug);
  }

  function errorText(error) {
    const raw = error && error.message ? String(error.message) : '操作失败';
    return raw
      .replace(/^Error invoking remote method '[^']*':\s*/i, '')
      .replace(/^Error:\s*/i, '');
  }

  function normalizeDriveLetter(value) {
    return String(value || '').replace(/^([a-z]):/, (_, letter) => `${letter.toUpperCase()}:`);
  }

  function formatDay(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
  }

  function formatDateTime(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function formatBytes(bytes) {
    const size = Number(bytes) || 0;
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
    return `${(size / 1024 / 1024).toFixed(1)} MB`;
  }

  /* ---------- DOM helpers ---------- */

  function h(tag, props, ...children) {
    const el = document.createElement(tag);
    const attributes = props || {};

    for (const [key, value] of Object.entries(attributes)) {
      if (value === undefined || value === null || value === false) continue;

      if (key === 'class') {
        el.className = value;
      } else if (key === 'text') {
        el.textContent = value;
      } else if (key === 'html') {
        el.innerHTML = value;
      } else if (key === 'dataset') {
        Object.assign(el.dataset, value);
      } else if (key === 'value') {
        el.value = value;
      } else if (key.startsWith('on') && typeof value === 'function') {
        el.addEventListener(key.slice(2).toLowerCase(), value);
      } else {
        el.setAttribute(key, value === true ? '' : value);
      }
    }

    // 递归展平子节点，避免 flat(Infinity) 在深层嵌套时产生大量临时数组
    const appendChildren = (parent, nodes) => {
      for (let i = 0; i < nodes.length; i += 1) {
        const child = nodes[i];
        if (child === undefined || child === null || child === false) continue;
        if (Array.isArray(child)) {
          appendChildren(parent, child);
        } else {
          parent.append(child instanceof Node ? child : document.createTextNode(String(child)));
        }
      }
    };

    appendChildren(el, children);

    return el;
  }

  function icon(name, cls) {
    const span = h('span', { class: `icon ${cls || ''}`.trim() });
    span.innerHTML = ICONS[name] || '';
    return span;
  }

  /* ---------- Page transitions（安卓式容器变换，View Transitions） ---------- */

  function requestOpenTransition(source) {
    interruptPageTransition();
    pendingPageTransition = { type: 'open', source: source || null, slug: null, profileId: null };
  }

  function requestCloseTransition(target) {
    interruptPageTransition();
    pendingPageTransition = {
      type: 'close',
      source: null,
      slug: (target && target.slug) || null,
      profileId: (target && target.profileId) || null
    };
  }

  // 动画进行中再次导航：立刻结束上一场过渡，解锁渲染，让新页面从当前画面接着动
  function interruptPageTransition() {
    if (!activeViewTransition) return;
    try {
      activeViewTransition.skipTransition();
    } catch (_) {
      // 上一场过渡已经结束，忽略
    }
    activeViewTransition = null;
    pageTransitionLock = false;
    pendingPageRender = false;
    clearHeroName();
  }

  function clearHeroName() {
    if (heroElement) {
      heroElement.style.viewTransitionName = '';
      heroElement = null;
    }
  }

  function escapeAttrValue(value) {
    if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') return CSS.escape(String(value));
    return String(value).replace(/["\\]/g, '\\$&');
  }

  function playPageTransition(request, view, applyView) {
    interruptPageTransition();
    clearHeroName();

    const isClose = !!(request && request.type === 'close');
    const source = !isClose && request ? request.source : null;

    // 旧状态打标记：打开时是点击的卡片，关闭时是当前页面根
    if (isClose) {
      const currentRoot = els.main.firstElementChild;
      if (currentRoot) {
        heroElement = currentRoot;
        currentRoot.style.viewTransitionName = PAGE_HERO;
      }
    } else if (source && source.isConnected) {
      heroElement = source;
      source.style.viewTransitionName = PAGE_HERO;
    }

    const transition = document.startViewTransition(() => {
      applyView();

      // 新状态打标记：打开时放大成新页面根，关闭时缩进目标卡片
      let target = null;
      if (isClose) {
        if (request.slug) {
          target = els.main.querySelector(
            `.game-card[data-slug="${escapeAttrValue(request.slug)}"]`
          );
        }
        if (!target && request.profileId) {
          target = els.main.querySelector(
            `.profile-card[data-profile-id="${escapeAttrValue(request.profileId)}"]`
          );
        }
      } else {
        target = view;
      }
      clearHeroName();
      if (target) {
        heroElement = target;
        target.style.viewTransitionName = PAGE_HERO;
      }
    });

    activeViewTransition = transition;
    pageTransitionLock = true;
    // 重名会让整个过渡被跳过；被打断/回调异常时 ready 会 reject，这里显式兜住
    transition.ready.catch(() => {});
    transition.updateCallbackDone.catch(() => {});
    transition.finished
      .finally(() => {
        if (activeViewTransition !== transition) return;
        activeViewTransition = null;
        pageTransitionLock = false;
        clearHeroName();
        // 过渡期间攒下的重绘现在补上（数据已就绪，页面不动画地原地更新）
        if (pendingPageRender) {
          pendingPageRender = false;
          render();
        }
      })
      .catch(() => {});
  }

  /* ---------- Rendering ---------- */

  function render() {
    // 过渡播放期间，异步数据触发的重绘排队到过渡结束后再执行
    if (pageTransitionLock) {
      pendingPageRender = true;
      return;
    }

    closeDefaultPicker();
    downloadsView = null;
    downloadsNav = null;
    workspaceStatus = null;

    if (state.view === 'game' && !currentGame()) {
      state.view = 'home';
      state.gameSlug = null;
      state.profiles = [];
      state.profileId = null;
    }

    const isGame = state.view === 'game';
    const game = currentGame();

    if (isGame && state.stage === 'workspace' && !profileById(state.profileId)) {
      state.stage = 'profiles';
      state.profileId = null;
    }

    const viewKey = isGame
      ? `game:${state.gameSlug}:${state.stage}${state.stage === 'workspace' ? `:${state.section}` : ''}`
      : 'home';
    const scrolled = els.main.scrollTop;
    const currentContent = els.main.querySelector('.workspace-content');
    const contentScrolled = (currentContent || {}).scrollTop || 0;
    const currentPanel = els.main.querySelector('.workspace-content > .content-panel');
    const panelScrolled = currentPanel ? currentPanel.scrollTop : 0;
    const currentDownloads = els.main.querySelector('.download-list');
    const downloadsScrolled = currentDownloads ? currentDownloads.scrollTop : 0;
    const viewChanged = lastView !== viewKey;
    // 离开当前视图前，把主区和视图内所有滚动容器的位置都记到这个视图名下
    if (viewChanged && lastView) {
      viewScrollMemory.set(lastView, {
        main: scrolled,
        inner: captureScrollPositions()
      });
    }
    // 只在真正的页面级切换（主页 / 游戏 / 配置选择 ~ 工作区）时做缩放动画，
    // 左侧切换分区不再重复播放，避免一直"缩小放大"。
    const pageKey = isGame ? `game:${state.gameSlug}:${state.stage}` : 'home';
    // 首次渲染（lastPageKey 为空）不做切换动画
    const animate = lastPageKey !== null && lastPageKey !== pageKey;
    // loading 只是过渡页：页面容器已在卡片点击时放大到位，内容就绪后原地换装，不再二次动画
    const loadingSwap = lastPageKey === `game:${state.gameSlug}:loading`;
    const view = isGame ? buildGamePage(game) : buildHomePage();
    const request = animate && !loadingSwap ? pendingPageTransition : null;
    pendingPageTransition = null;

    const applyView = () => {
      els.main.replaceChildren(view);
      lastPageKey = pageKey;
      if (viewChanged) {
        const saved = viewScrollMemory.get(viewKey);
        els.main.scrollTop = (saved && saved.main) || 0;
        lastView = viewKey;
        if (saved && saved.inner && saved.inner.length) {
          // 列表内容可能异步才铺开，恢复不完整就隔一小会儿再试几次
          const tryRestore = (tries) => {
            if (lastView !== viewKey) return;
            if (restoreScrollPositions(saved.inner) >= saved.inner.length) return;
            if (tries <= 0) return;
            setTimeout(() => tryRestore(tries - 1), 80);
          };
          tryRestore(15);
          if (saved.main) {
            requestAnimationFrame(() => {
              if (lastView === viewKey && els.main.scrollTop !== saved.main) {
                els.main.scrollTop = saved.main;
              }
            });
          }
        } else if (saved && saved.main) {
          // 新建的 DOM 高度可能还没稳定，下一帧再补一次，避免被钳制成 0
          requestAnimationFrame(() => {
            if (lastView === viewKey && els.main.scrollTop !== saved.main) {
              els.main.scrollTop = saved.main;
            }
          });
        }
      } else {
        els.main.scrollTop = scrolled;
        const content = els.main.querySelector('.workspace-content');
        if (content) content.scrollTop = contentScrolled;
        const panel = els.main.querySelector('.workspace-content > .content-panel');
        if (panel) panel.scrollTop = panelScrolled;
        const downloads = els.main.querySelector('.download-list');
        if (downloads) downloads.scrollTop = downloadsScrolled;
      }

      renderTabs();
      if (!isGame) filterGameCards();
      if (isGame && state.stage === 'workspace' && state.section === 'mods') applyModsFilter();
    };

    if (animate && !loadingSwap && typeof document.startViewTransition === 'function') {
      // 安卓式容器变换：点击的卡片放大成页面，关闭时缩回卡片；再次操作可打断
      playPageTransition(request, view, applyView);
    } else {
      applyView();
    }
  }

  function buildHomePage() {
    const page = h('div', { class: 'page home-page' });
    page.append(
      h(
        'div',
        { class: 'home-header' },
        h(
          'div',
          { class: 'title-block' },
          h('h1', { text: '游戏库' }),
          h('p', { text: '浏览 Thunderstore 社区，为每个游戏维护独立的 Mod 配置。' })
        ),
        h(
          'div',
          { class: 'home-tools' },
          h(
            'div',
            { class: 'search-box' },
            icon('search'),
            h('input', {
              id: 'game-search',
              type: 'text',
              placeholder: '搜索游戏…',
              autocomplete: 'off',
              spellcheck: 'false',
              value: state.query,
              oninput: (event) => {
                state.query = event.target.value;
                filterGameCards();
              },
              onkeydown: (event) => {
                if (event.key === 'Escape') {
                  event.target.value = '';
                  state.query = '';
                  filterGameCards();
                }
              }
            })
          ),
          h(
            'div',
            { class: 'view-toggle', role: 'group', 'aria-label': '游戏显示方式' },
            h(
              'button',
              {
                type: 'button',
                class: `view-toggle-btn${state.gameView === 'icon' ? ' is-active' : ''}`,
                title: '图标视图',
                'aria-pressed': String(state.gameView === 'icon'),
                onclick: () => setGameView('icon')
              },
              icon('grid', 'icon-sm')
            ),
            h(
              'button',
              {
                type: 'button',
                class: `view-toggle-btn${state.gameView === 'cover' ? ' is-active' : ''}`,
                title: '封面视图',
                'aria-pressed': String(state.gameView === 'cover'),
                onclick: () => setGameView('cover')
              },
              icon('cover', 'icon-sm')
            )
          )
        )
      )
    );

    if (state.loading && !state.games) {
      page.append(buildSkeletonSection());
      return page;
    }

    if (!state.games) {
      page.append(
        h(
          'div',
          { class: 'state-panel' },
          h('h2', { text: '无法加载游戏列表' }),
          h('p', { text: '请检查网络连接后重试。已收藏的游戏与本地配置不会受到影响。' }),
          h(
            'button',
            {
              type: 'button',
              class: 'btn primary',
              onclick: () => refreshGames()
            },
            '重新加载'
          )
        )
      );
      return page;
    }

    const games = sortedGames(state.games);
    const gameById = new Map(games.map((game) => [game.identifier, game]));
    const newIds = state.newGames instanceof Set ? state.newGames : new Set();
    // 收藏按「最近打开」排序：打开过的越近越靠前，没打开过的按名字
    const recentOrder = new Map(
      (Array.isArray(state.settings.recentGames) ? state.settings.recentGames : []).map(
        (slug, index) => [slug, index]
      )
    );
    const favorites = games
      .filter((game) => state.settings.favorites.includes(game.identifier))
      .sort((a, b) => {
        const rankA = recentOrder.has(a.identifier)
          ? recentOrder.get(a.identifier)
          : Number.MAX_SAFE_INTEGER;
        const rankB = recentOrder.has(b.identifier)
          ? recentOrder.get(b.identifier)
          : Number.MAX_SAFE_INTEGER;
        if (rankA !== rankB) return rankA - rankB;
        return collator.compare(a.name, b.name);
      });
    const favoriteIds = new Set(favorites.map((game) => game.identifier));

    // 最新上架：接口顺序前 12 个 + 本次新出现的游戏；收藏已经在最上面，这里不重复
    const recentGames = [];
    const recentIds = new Set();
    const pushRecent = (game) => {
      if (!game || favoriteIds.has(game.identifier) || recentIds.has(game.identifier)) return;
      recentIds.add(game.identifier);
      recentGames.push(game);
    };
    for (const slug of state.recentSlugs || []) pushRecent(gameById.get(slug));
    for (const game of games) {
      if (newIds.has(game.identifier)) pushRecent(game);
    }

    const others = games.filter(
      (game) => !favoriteIds.has(game.identifier) && !recentIds.has(game.identifier)
    );
    const defaultGame = state.settings.defaultGame ? findGame(state.settings.defaultGame) : null;

    const defaultTrigger = h(
      'button',
      {
        type: 'button',
        class: `default-trigger${defaultGame ? '' : ' is-empty'}`,
        'aria-haspopup': 'listbox',
        'aria-expanded': 'false',
        onclick: (event) => openDefaultPicker(event.currentTarget, games)
      },
      h('span', {
        class: 'default-trigger-label',
        text: defaultGame ? defaultGame.name : '不自动进入'
      }),
      icon('chevronDown', 'icon-sm')
    );

    page.append(
      h(
        'div',
        { class: 'default-row' },
        h('span', { class: 'default-label', text: '启动默认' }),
        h('div', { class: 'default-picker' }, defaultTrigger),
        h('span', { class: 'default-hint', text: '打开软件时直接进入所选游戏' })
      )
    );

    if (favorites.length > 0) {
      page.append(buildGameSection('favorites', '收藏', favorites));
    }

    if (recentGames.length > 0) {
      page.append(buildGameSection('recent', `新游戏（${recentGames.length}）`, recentGames));
    }

    if (others.length > 0) {
      page.append(buildGameSection('games', '游戏', others));
    }

    page.append(h('div', { class: 'no-results', id: 'no-results', text: '没有找到匹配的游戏。' }));

    return h(
      'div',
      { class: 'home-view' },
      page,
      h(
        'div',
        { class: 'home-statusbar' },
        h(
          'div',
          { class: 'home-statusbar-inner' },
          h('span', { class: 'home-status-text', text: syncLabel() }),
          h('span', { class: 'spacer' }),
          h(
            'button',
            {
              type: 'button',
              class: `ghost-inline refresh-btn${state.refreshing ? ' is-busy' : ''}`,
              disabled: state.refreshing,
              onclick: () => refreshGames()
            },
            icon('refresh', 'icon-sm'),
            '刷新'
          )
        )
      )
    );
  }

  function buildSkeletonSection() {
    const grid = h('div', { class: 'grid' });
    for (let index = 0; index < 12; index += 1) {
      grid.append(
        h(
          'div',
          { class: 'skeleton-card' },
          h('div', { class: 'skeleton-block skeleton-monogram' }),
          h(
            'div',
            { class: 'skeleton-lines' },
            h('div', { class: 'skeleton-line' }),
            h('div', { class: 'skeleton-line short' })
          )
        )
      );
    }
    return h(
      'section',
      { class: 'section' },
      h('div', { class: 'section-head' }, h('h2', { text: '正在获取游戏' })),
      grid
    );
  }

  function buildGameSection(key, title, games) {
    const collapsed = collapsedSections.has(key);
    const grid = h('div', {
      class: `grid${state.gameView === 'cover' ? ' is-cover' : ''}${collapsed ? ' is-hidden' : ''}`,
      dataset: { section: key }
    });
    for (const game of games) {
      grid.append(buildGameCard(game));
    }
    return h(
      'section',
      { class: 'section' },
      h(
        'div',
        {
          class: 'section-head is-clickable',
          role: 'button',
          tabindex: '0',
          'aria-expanded': String(!collapsed),
          onclick: () => toggleSection(key),
          onkeydown: (event) => {
            if (event.target !== event.currentTarget) return;
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              toggleSection(key);
            }
          }
        },
        icon('chevronDown', `icon-sm section-chevron${collapsed ? ' is-collapsed' : ''}`),
        h('h2', { text: title }),
        h('span', { class: 'section-count', text: `${games.length} 个` })
      ),
      grid
    );
  }

  function toggleSection(key) {
    if (collapsedSections.has(key)) collapsedSections.delete(key);
    else collapsedSections.add(key);
    filterGameCards();

    api.settings
      .update({ collapsedSections: [...collapsedSections] })
      .then((settings) => {
        state.settings = settings;
      })
      .catch(() => {});
  }

  function buildGameCard(game) {
    const isFavorite = state.settings.favorites.includes(game.identifier);
    const isDefault = state.settings.defaultGame === game.identifier;
    const isCover = state.gameView === 'cover';

    const card = h(
      'div',
      {
        class: `game-card${isCover ? ' is-cover' : ''}`,
        role: 'button',
        tabindex: '0',
        'aria-label': `打开 ${game.name}`,
        dataset: {
          slug: game.identifier,
          // 搜索同时匹配备注名、游戏原名和标识
          search: `${gameDisplayName(game)} ${game.name} ${game.identifier}`.toLowerCase()
        },
        onclick: () => {
          requestOpenTransition(card);
          openGame(game.identifier);
        },
        onkeydown: (event) => {
          if (event.target !== event.currentTarget) return;
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            requestOpenTransition(card);
            openGame(game.identifier);
          }
        }
      },
      buildGameArt(game, '', isCover ? 'cover' : 'icon'),
      h(
        'div',
        { class: 'game-info' },
        h('div', { class: 'game-name', text: gameDisplayName(game) }),
        h(
          'div',
          { class: 'game-id' },
          h('span', { text: game.identifier }),
          isDefault ? h('span', { class: 'tag-default', text: '默认' }) : null
        )
      )
    );

    card.append(
      h(
        'button',
        {
          type: 'button',
          class: `star-btn${isFavorite ? ' is-active' : ''}`,
          title: isFavorite ? '取消收藏' : '收藏',
          'aria-label': isFavorite ? '取消收藏' : '收藏',
          'aria-pressed': String(isFavorite),
          onclick: (event) => {
            event.stopPropagation();
            toggleFavorite(game.identifier);
          }
        },
        icon(isFavorite ? 'starFill' : 'star', 'icon-sm')
      )
    );

    if (state.newGames instanceof Set && state.newGames.has(game.identifier)) {
      card.append(
        h('span', { class: 'game-new-badge', text: 'NEW', title: '最近 3 天新增' })
      );
    }

    return card;
  }

  function buildGamePage(game) {
    // 进入配置后使用固定侧边栏布局，右侧内容独立滚动
    if (state.stage === 'workspace' && profileById(state.profileId)) {
      return buildWorkspace(game);
    }

    const page = h('div', { class: 'page game-page' });

    page.append(
      h(
        'div',
        { class: 'back-row' },
        h(
          'button',
          { type: 'button', class: 'back-btn', onclick: goHome },
          icon('arrowLeft', 'icon-sm'),
          '游戏库'
        )
      )
    );

    page.append(buildGameBanner(game));

    const isFavorite = state.settings.favorites.includes(game.identifier);
    const isDefault = state.settings.defaultGame === game.identifier;

    page.append(
      h(
        'div',
        { class: 'game-head' },
        buildGameArt(game, 'lg'),
        h(
          'div',
          { class: 'game-head-text' },
          h(
            'div',
            { class: 'game-title-row' },
            h('h1', { text: gameDisplayName(game) }),
            h(
              'button',
              {
                type: 'button',
                class: 'game-remark-btn',
                title: '编辑备注名',
                'aria-label': '编辑备注名',
                onclick: (event) => {
                  event.stopPropagation();
                  startGameRemarkEdit(game, event.currentTarget.closest('.game-title-row'));
                }
              },
              icon('edit', 'icon-sm')
            )
          ),
          h('div', {
            class: 'game-head-meta',
            text: `${game.identifier} · Thunderstore 社区`
          })
        ),
        h(
          'div',
          { class: 'game-head-actions' },
          h(
            'button',
            {
              type: 'button',
              class: `btn${isFavorite ? ' is-active' : ''}`,
              onclick: () => toggleFavorite(game.identifier)
            },
            icon(isFavorite ? 'starFill' : 'star', 'icon-sm'),
            isFavorite ? '已收藏' : '收藏'
          ),
          h(
            'button',
            {
              type: 'button',
              class: `btn${isDefault ? ' is-active' : ''}`,
              onclick: () => setDefaultGame(isDefault ? null : game.identifier)
            },
            isDefault ? '默认游戏' : '设为默认'
          )
        )
      )
    );

    if (state.stage === 'loading') {
      page.append(buildWorkspaceLoading());
    } else {
      page.append(buildProfileGate(game));
    }

    return page;
  }

  function buildWorkspaceLoading() {
    return h(
      'section',
      { class: 'panel gate-loading' },
      h('div', { class: 'content-empty' }, h('p', { text: '正在读取本地配置…' }))
    );
  }

  function buildProfileGate(game) {
    const section = h('section', { class: 'profile-gate' });
    section.append(
      h(
        'div',
        { class: 'gate-head' },
        h(
          'div',
          { class: 'gate-head-text' },
          h('h2', { text: '选择 Mod 配置' }),
          h('p', { text: '每个配置拥有独立的 Mod 列表，选择后再进入 Mod 管理。' })
        ),
        h(
          'div',
          { class: 'gate-actions' },
          h(
            'button',
            { type: 'button', class: 'btn small primary', onclick: createProfile },
            icon('plus', 'icon-sm'),
            '新建配置'
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'btn small',
              onclick: () => openProfileImportSource(game)
            },
            icon('package', 'icon-sm'),
            '导入配置'
          )
        )
      )
    );

    if (state.profiles.length === 0) {
      section.append(
        h(
          'div',
          { class: 'panel gate-empty' },
          h('h3', { text: '还没有配置' }),
          h('p', { text: '先创建一个配置，再开始为这个游戏添加 Mod。' }),
          h(
            'button',
            { type: 'button', class: 'btn primary', onclick: createProfile },
            icon('plus', 'icon-sm'),
            '新建配置'
          )
        )
      );
      return section;
    }

    const lastUsed = state.settings.activeProfiles[game.identifier];
    const grid = h('div', { class: 'profile-grid' });

    for (const profile of state.profiles) {
      const isLastUsed = profile.id === lastUsed;
      const card = h(
        'div',
        {
          class: 'profile-card',
          role: 'button',
          tabindex: '0',
          'aria-label': `进入配置 ${profile.name}`,
          dataset: { profileId: String(profile.id) },
          onclick: () => {
            requestOpenTransition(card);
            enterProfile(profile.id);
          },
          onkeydown: (event) => {
            if (event.target !== event.currentTarget) return;
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              requestOpenTransition(card);
              enterProfile(profile.id);
            }
          }
        },
          h(
            'div',
            { class: 'profile-card-top' },
            h('h3', { text: profile.name }),
            isLastUsed ? h('span', { class: 'tag-default', text: '上次使用' }) : null
          ),
          h('p', {
            class: 'profile-card-meta',
            text: `${profile.mods.length} 个 Mod · ${formatDay(profile.updatedAt)}`
          }),
          h(
            'div',
            { class: 'profile-card-foot' },
            h('span', { text: '进入配置' }),
            icon('chevronRight', 'icon-sm')
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'card-rename',
              title: '重命名配置',
              'aria-label': `重命名配置 ${profile.name}`,
              onmousedown: (event) => event.stopPropagation(),
              onclick: (event) => {
                event.stopPropagation();
                renameProfile(profile);
              }
            },
            icon('edit', 'icon-sm')
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'card-delete',
              title: '删除配置',
              'aria-label': `删除配置 ${profile.name}`,
              onmousedown: (event) => event.stopPropagation(),
              onclick: (event) => {
                event.stopPropagation();
                confirmDeleteProfile(profile);
              }
            },
            icon('trash', 'icon-sm')
          )
      );
      grid.append(card);
    }

    section.append(grid);
    return section;
  }

  function buildWorkspace(game) {
    const profile = profileById(state.profileId);
    if (!profile) return buildProfileGate(game);

    const profileDownloads = downloadsForCurrentProfile();
    // 数量元素始终保留（先渲染空字符串），列表加载/后台刷新完成后就地填充，
    // 使用派生计数，避免数字停留在上一次渲染的快照
    const browserCount =
      state.browser.slug === game.identifier && state.browser.packages.length > 0
        ? String(state.browser.packages.length)
        : '';
    const downloadsItem = buildNavItem('downloads', 'download', '下载', profileDownloads.length, {
      progress: true
    });
    downloadsNav = {
      button: downloadsItem,
      count: downloadsItem.querySelector('.nav-count'),
      progress: downloadsItem.querySelector('.nav-progress'),
      progressFill: downloadsItem.querySelector('.nav-progress-fill')
    };
    updateDownloadsNavProgress();

    const gamePath = (state.settings.gamePaths || {})[game.identifier] || '';
    const launchMode = state.settings.launchMode || 'steam';
    const launchModeLabel =
      launchMode === 'steam'
        ? '通过 Steam 启动'
        : launchMode === 'direct'
          ? '直接启动游戏'
          : '自定义程序启动';

    const isFavorite = state.settings.favorites.includes(game.identifier);
    const isDefault = state.settings.defaultGame === game.identifier;

    const sidebar = h(
      'aside',
      { class: 'panel sidebar workspace-sidebar' },
      h(
        'div',
        { class: 'sidebar-game' },
        h(
          'button',
          {
            type: 'button',
            class: 'back-btn compact',
            title: '返回配置选择',
            'aria-label': '返回配置选择',
            onclick: switchProfile
          },
          icon('arrowLeft', 'icon-sm')
        ),
        buildGameArt(game),
        h(
          'div',
          { class: 'sidebar-game-text' },
          h(
            'div',
            { class: 'sidebar-game-name-row' },
            h('strong', {
              class: 'sidebar-game-name',
              text: gameDisplayName(game),
              title: game.name
            }),
            h(
              'button',
              {
                type: 'button',
                class: 'sidebar-remark-btn',
                title: '编辑备注名',
                'aria-label': '编辑备注名',
                onclick: (event) => {
                  event.stopPropagation();
                  startGameRemarkEdit(
                    game,
                    event.currentTarget.closest('.sidebar-game-name-row'),
                    { inputClass: 'is-sidebar' }
                  );
                }
              },
              icon('edit', 'icon-sm')
            )
          ),
          h('span', { class: 'sidebar-game-meta', text: game.identifier })
        )
      ),
      h(
        'div',
        { class: 'sidebar-game-actions' },
        h(
          'button',
          {
            type: 'button',
            class: `chip${isFavorite ? ' is-active' : ''}`,
            onclick: () => toggleFavorite(game.identifier)
          },
          icon(isFavorite ? 'starFill' : 'star', 'icon-sm'),
          isFavorite ? '已收藏' : '收藏'
        ),
        h(
          'button',
          {
            type: 'button',
            class: `chip${isDefault ? ' is-active' : ''}`,
            onclick: () => setDefaultGame(isDefault ? null : game.identifier)
          },
          isDefault ? '默认游戏' : '设为默认'
        )
      ),
      h(
        'div',
        { class: 'sidebar-launch-card' },
        h(
          'div',
          { class: 'sidebar-profile' },
        h('div', { class: 'sidebar-label', text: '当前配置' }),
        h(
          'div',
          { class: 'sidebar-profile-row' },
          h('strong', { class: 'sidebar-profile-name', text: profile.name })
        ),
        h('div', {
          class: 'sidebar-profile-loader',
          text: `加载器：${loaderLabel(profile.loader)}`
        }),
        profile.loaderConflicts && profile.loaderConflicts.length
          ? h('div', {
              class: 'sidebar-profile-loader',
              text: `同时检测到 ${profile.loaderConflicts
                .map(loaderLabel)
                .join('、')}，只有 ${loaderLabel(profile.loader)} 会生效`
            })
          : null
      ),
      h(
        'div',
        { class: 'sidebar-launch' },
        h(
          'button',
          {
            type: 'button',
            class: 'btn primary small',
            title: launchMode === 'steam' ? '通过 Steam 启动（加载 Mod）' : '启动游戏（加载 Mod）',
            onclick: () => launchGame(true)
          },
          icon('play', 'icon-sm'),
          '以 Mod 启动'
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'btn small',
            title: launchMode === 'steam' ? '通过 Steam 启动（原版）' : '启动原版游戏',
            onclick: () => launchGame(false)
          },
          icon('playOutline', 'icon-sm'),
          '启动原版'
        ),
        h('span', { class: 'launch-hint', text: launchModeLabel })
      )
      ),
      h(
        'nav',
        { class: 'sidebar-nav' },
        buildNavItem('mods', 'package', '已安装模组', profile.mods.length),
        buildNavItem('download', 'download', '获取模组', browserCount),
        downloadsItem,
        buildNavItem('config', 'config', '配置文件', null),
        buildNavItem('settings', 'gear', '设置', null)
      ),
      h(
        'div',
        { class: 'sidebar-footer' },
        h(
          'div',
          { class: 'sidebar-actions' },
          h(
            'button',
            { type: 'button', class: 'ghost-inline', onclick: () => revealProfile(profile) },
            icon('folder', 'icon-sm'),
            '打开目录'
          ),
          h(
            'button',
            { type: 'button', class: 'ghost-inline', onclick: () => copyProfilePath(profile) },
            icon('copy', 'icon-sm'),
            '复制路径'
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'ghost-inline',
              onclick: () => openDesktopShortcutModal(game, profile)
            },
            icon('desktop', 'icon-sm'),
            '添加到桌面'
          )
        )
      )
    );

    let content;
    if (state.section === 'downloads') content = buildDownloadsPanel();
    else if (state.section === 'download') content = buildDownloadPanel(game);
    else if (state.section === 'config') content = buildConfigPanel();
    else if (state.section === 'settings') content = buildGameSettingsPanel(game, profile, gamePath);
    else content = buildModsPanel(profile);

    const shell = h(
      'div',
      { class: 'workspace-shell' },
      sidebar,
      h('div', { class: 'workspace-content' }, content),
      buildWorkspaceStatusBar()
    );

    // 该标签页的启动提示（切走再切回来仍然保留，直到手动关闭）
    const tab = currentTab();
    if (tab && tab.launchNotice) shell.append(buildLaunchNotice(tab));

    return shell;
  }

  function buildNavItem(key, iconName, label, count, options) {
    const active = state.section === key;
    const showProgress = Boolean(options && options.progress);
    return h(
      'button',
      {
        type: 'button',
        class: `nav-item${active ? ' is-active' : ''}${showProgress ? ' has-progress' : ''}`,
        dataset: { nav: key },
        onclick: () => setSection(key)
      },
      icon(iconName, 'icon-sm'),
      h('span', { class: 'nav-label', text: label }),
      showProgress
        ? h(
            'span',
            { class: 'nav-progress is-hidden' },
            h('span', { class: 'nav-progress-fill' })
          )
        : null,
      count === null || count === undefined ? null : h('span', { class: 'nav-count', text: String(count) })
    );
  }

  /* ---------- Workspace status bar ---------- */

  function buildWorkspaceStatusBar() {
    // 只展示正在进行的任务，其余隐藏；所有条目靠左排列
    const fetchText = h('span', { class: 'workspace-status-text' });
    const fetchFill = h('span', { class: 'workspace-status-fill' });
    const fetchTrack = h('span', { class: 'workspace-status-track' }, fetchFill);
    const fetchItem = h(
      'div',
      { class: 'workspace-status-item is-hidden' },
      h('span', { class: 'workspace-status-label', text: '模组列表' }),
      fetchText,
      fetchTrack
    );

    const downloadText = h('span', { class: 'workspace-status-text' });
    const downloadFill = h('span', { class: 'workspace-status-fill' });
    const downloadTrack = h('span', { class: 'workspace-status-track' }, downloadFill);
    const downloadItem = h(
      'div',
      { class: 'workspace-status-item is-hidden' },
      h('span', { class: 'workspace-status-label', text: '下载' }),
      downloadText,
      downloadTrack
    );

    const bar = h('div', { class: 'workspace-statusbar' }, fetchItem, downloadItem);

    workspaceStatus = {
      bar,
      fetchItem,
      fetchText,
      fetchFill,
      fetchTrack,
      downloadItem,
      downloadText,
      downloadFill,
      downloadTrack
    };
    updateWorkspaceStatus();
    return bar;
  }

  // 进入配置时强制向 Thunderstore 获取一次最新模组列表，并把百分比写进状态栏
  async function startWorkspaceModRefresh(slug) {
    if (!slug) return;
    if (state.modFetch.game === slug && state.modFetch.active) return;

    state.modFetch = {
      game: slug,
      active: true,
      percent: 0,
      label: '正在获取模组列表',
      error: null,
      updatedAt: 0
    };
    updateWorkspaceStatus();

    try {
      await remotePackagesFor(slug, { force: true });
      if (state.modFetch.game !== slug) return;
      const entry = remotePackageStore.get(slug);
      const failed = !entry || entry.stale;
      const failText = entry ? '获取失败，显示本地缓存' : '获取模组列表失败';
      state.modFetch = {
        game: slug,
        active: false,
        percent: failed ? state.modFetch.percent : 100,
        label: failed ? failText : '模组列表已更新',
        error: failed ? failText : null,
        updatedAt: Date.now()
      };
      updateWorkspaceStatus();

      // 刷新完成后重新比对已安装 Mod 的更新状态
      if (state.gameSlug === slug && state.stage === 'workspace' && state.section === 'mods') {
        render();
      }
    } catch (error) {
      if (state.modFetch.game !== slug) return;
      state.modFetch = {
        ...state.modFetch,
        active: false,
        error: errorText(error)
      };
      updateWorkspaceStatus();
    }
  }

  function handleModFetchProgress(info) {
    if (!info || !info.game || state.gameSlug !== info.game) return;
    const percent = Math.max(0, Math.min(1, Number(info.percent) || 0));
    state.modFetch = {
      game: info.game,
      active: percent < 1,
      percent,
      label: String(info.label || '正在获取模组列表'),
      error: null,
      updatedAt: percent >= 1 ? Date.now() : state.modFetch.updatedAt
    };
    updateWorkspaceStatus();
  }

  function updateWorkspaceStatus() {
    if (!workspaceStatus) return;

    const {
      fetchItem,
      fetchText,
      fetchFill,
      fetchTrack,
      downloadItem,
      downloadText,
      downloadFill,
      downloadTrack
    } = workspaceStatus;
    const fetch = state.modFetch;
    const fetchCurrent = fetch.game && fetch.game === state.gameSlug;
    const fetchActive = fetchCurrent && fetch.active;

    // 没有正在进行的获取任务就整项隐藏
    fetchItem.classList.toggle('is-hidden', !fetchActive);
    if (fetchActive) {
      const percent = Math.round((fetch.percent || 0) * 100);
      fetchText.textContent = `${fetch.label || '正在获取模组列表'} · ${percent}%`;
      fetchTrack.classList.remove('is-hidden');
      fetchFill.style.width = `${percent}%`;
    }

    const activeTasks = downloadsForCurrentProfile().filter((task) =>
      ACTIVE_DOWNLOAD_STATES.has(task.status)
    );
    const allPaused = activeTasks.every((task) => task.status === 'paused');

    // 没有进行中的下载就整项隐藏
    downloadItem.classList.toggle('is-hidden', activeTasks.length === 0);
    if (activeTasks.length > 0) {
      const total = activeTasks.reduce(
        (sum, task) => sum + Math.min(1, Math.max(0, task.progress || 0)),
        0
      );
      const percent = Math.round((total / activeTasks.length) * 100);
      downloadText.textContent = allPaused
        ? `已暂停 · ${percent}%（${activeTasks.length} 项）`
        : `下载中 · ${percent}%（${activeTasks.length} 项）`;
      downloadTrack.classList.remove('is-hidden');
      downloadFill.style.width = `${percent}%`;
    }
  }

  function buildModsPanel(profile) {
    const panel = h(
      'section',
      { class: 'panel content-panel page-panel' },
      h(
        'div',
        { class: 'content-head' },
        h('h2', { text: '已安装模组' }),
        h('span', { class: 'content-count', text: `${profile.mods.length} 个` })
      )
    );

    if (profile.mods.length === 0) {
      panel.append(
        h(
          'div',
          { class: 'page-body' },
          h(
            'div',
            { class: 'content-empty' },
            h('p', { text: '这个配置还没有安装 Mod。' }),
            h('span', { text: '从左侧「获取模组」开始添加，安装后会显示在这里。' })
          )
        )
      );
      return panel;
    }

    const list = h('div', { class: 'mod-list' });
    const installedByName = new Map(
      profile.mods.map((mod) => [String(mod.key || '').toLowerCase(), mod])
    );
    const deprecationFlags = [];
    const updateRows = [];

    // 搜索 + 排序工具栏
    const searchInput = h('input', {
      type: 'text',
      class: 'browser-input',
      placeholder: '搜索模组…',
      autocomplete: 'off',
      spellcheck: 'false',
      value: modsView.query,
      oninput: (event) => {
        modsView.query = event.target.value;
        applyModsFilter();
      },
      onkeydown: (event) => {
        if (event.key === 'Escape') {
          event.target.value = '';
          modsView.query = '';
          applyModsFilter();
        }
      }
    });

    const sortSelect = h(
      'select',
      {
        class: 'browser-sort',
        'aria-label': '模组排序方式',
        onchange: (event) => {
          modsView.sort = event.target.value;
          render();
        }
      },
      h('option', { value: 'default' }, '默认顺序'),
      h('option', { value: 'name-asc' }, '按名称排序'),
      h('option', { value: 'name-desc' }, '按名称倒序'),
      h('option', { value: 'recent' }, '最近安装')
    );
    sortSelect.value = modsView.sort;

    panel.append(
      h(
        'div',
        { class: 'browser-filters mods-toolbar page-toolbar' },
        h('div', { class: 'browser-search' }, icon('search', 'icon-sm'), searchInput),
        sortSelect
      )
    );

    const body = h('div', { class: 'page-body' });
    panel.append(body);

    // 模组更新提示：进入列表（或自动刷新）时和 Thunderstore 的最新版本比对一次
    const updateHost = h('div', { class: 'mods-update-host' });
    body.append(updateHost);
    const slug = state.gameSlug;

    // 先用已有缓存秒出更新状态，别让网络刷新拖着「更新」按钮不显示
    checkModUpdates(slug, profile).then((updates) => {
      // 异步返回时用户可能已经切走游戏/配置，直接丢弃，避免操作已卸载的 DOM
      if (state.gameSlug !== slug || state.profileId !== profile.id) return;
      if (!updateHost.isConnected) return;

      // 每个有更新的 Mod 在开关左边显示「更新」按钮
      const byKey = new Map(
        updates.map((item) => [String(item.mod.key || '').toLowerCase(), item])
      );
      for (const row of updateRows) {
        if (!row.button.isConnected) continue;
        const entry = byKey.get(row.key);
        if (!entry) continue;
        row.state.entry = entry;
        row.button.classList.remove('is-hidden');
      }

      if (updates.length === 0) return;
      const panelEl = updateHost.parentElement;
      const previousScroll = panelEl ? panelEl.scrollTop : 0;
      updateHost.replaceChildren(buildUpdateBanner(updates));
      // 提示卡是异步插入的，滚动时保持当前浏览位置，不要跳动
      if (panelEl && previousScroll > 0) {
        panelEl.scrollTop = previousScroll + updateHost.offsetHeight;
      }
    });

    // 缓存过期时后台拉一次列表（与打开游戏、切换页面共用同一个请求），完成后重绘，
    // 更新状态不会因为网络慢而延迟；缓存新鲜时完全不联网。
    remotePackagesAfterRefresh(slug)
      .then((refreshed) => {
        if (!refreshed) return;
        if (state.gameSlug !== slug || state.profileId !== profile.id) return;
        if (state.view === 'game' && state.stage === 'workspace' && state.section === 'mods') {
          render();
        }
      })
      .catch(() => {});

    for (const mod of sortInstalledMods(profile.mods, modsView.sort)) {
      const warningText = modDependencyWarning(mod, installedByName);
      const warning = warningText ? buildModWarning(warningText) : null;
      const missingDependencies = missingDependenciesFor(mod, installedByName);

      const dependencyCount = (mod.dependencies || []).length;
      const subParts = [];
      if (mod.author) subParts.push(mod.author);
      if (dependencyCount > 0) subParts.push(`${dependencyCount} 个依赖`);

      const deprecatedFlag = h('span', {
        class: 'mod-flag is-hidden',
        text: '已弃用'
      });
      deprecationFlags.push({ mod, flag: deprecatedFlag });

      // 有可用更新时才显示，点击选择要更新到的版本
      const rowUpdate = { entry: null };
      const updateButton = h(
        'button',
        {
          type: 'button',
          class: 'mod-update-btn is-hidden',
          title: '更新 Mod',
          onclick: (event) => {
            event.stopPropagation();
            if (rowUpdate.entry) openModUpdateConfirm(rowUpdate.entry);
          },
          onkeydown: (event) => event.stopPropagation()
        },
        icon('download', 'icon-sm'),
        '更新'
      );
      updateRows.push({
        key: String(mod.key || '').toLowerCase(),
        button: updateButton,
        state: rowUpdate
      });

      // 缺少依赖时在右侧提供下载入口；弹窗里列出缺少的包与版本
      const downloadDepsButton = missingDependencies.length
        ? h(
            'button',
            {
              type: 'button',
              class: 'mod-deps-btn',
              title: `下载缺失依赖：${missingDependencies
                .map((item) => item.packageName)
                .join('、')}`,
              onclick: (event) => {
                event.stopPropagation();
                openMissingDependenciesModal(mod, missingDependencies);
              },
              onkeydown: (event) => event.stopPropagation()
            },
            icon('download', 'icon-sm'),
            '下载依赖'
          )
        : null;

      // 简介先显示已有文本，缺失时再从社区包信息补一次
      const description = h('div', {
        class: 'installed-desc',
        text: mod.description || ''
      });
      if (!mod.description) {
        description.classList.add('is-empty');
        lookupRemotePackage(mod).then((pkg) => {
          if (!pkg || !pkg.description || !description.isConnected) return;
          description.textContent = pkg.description;
          description.classList.remove('is-empty');
        });
      }

      const websiteUrl = modWebsiteUrl(mod);
      const externalButton = websiteUrl
        ? h(
            'button',
            {
              type: 'button',
              class: 'installed-action',
              title: '打开 Thunderstore 页面',
              onclick: (event) => {
                event.stopPropagation();
                api.app.openExternal(websiteUrl).catch((error) => toast(errorText(error), true));
              },
              onkeydown: (event) => event.stopPropagation()
            },
            icon('thunderstore', 'icon-sm')
          )
        : null;

      const uninstallButton = h(
        'button',
        {
          type: 'button',
          class: 'installed-action danger',
          title: '卸载 Mod',
          onclick: (event) => {
            event.stopPropagation();
            startUninstall(mod);
          },
          onkeydown: (event) => event.stopPropagation()
        },
        icon('trash', 'icon-sm')
      );

      const row = h(
        'div',
        {
          class: `installed-mod is-clickable${mod.enabled ? '' : ' is-disabled'}`,
          role: 'button',
          tabindex: '0',
          title: '查看 Mod 详情',
          dataset: {
            search: `${mod.name || ''} ${mod.key || ''} ${mod.author || ''}`.toLowerCase(),
            modKey: String(mod.key || ''),
            modVersion: String(mod.version || '')
          },
          onclick: (event) => {
            if (event.target instanceof Element && event.target.closest('button, label, input, a')) {
              return;
            }
            openInstalledModDetails(mod);
          },
          onkeydown: (event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            openInstalledModDetails(mod);
          }
        },
        buildInstalledModIcon(mod, 'installed-icon'),
        h(
          'div',
          { class: 'installed-main' },
          h(
            'div',
            { class: 'installed-title-line' },
            h('span', { class: 'installed-name', text: mod.name || '未命名 Mod' }),
            mod.version ? h('span', { class: 'installed-version', text: `v${mod.version}` }) : null,
            deprecatedFlag
          ),
          subParts.length ? h('div', { class: 'installed-sub', text: subParts.join(' · ') }) : null,
          description
        ),
        warning,
        h(
          'div',
          { class: 'installed-actions' },
          downloadDepsButton,
          updateButton,
          externalButton,
          uninstallButton,
          buildModSwitch(mod)
        )
      );

      list.append(row);
    }
    body.append(list);
    body.append(
      h('div', {
        class: 'mods-no-results is-hidden',
        id: 'mods-no-results',
        text: '没有找到匹配的模组。'
      })
    );

    // 已安装的 Mod 是否被 Thunderstore 标记为弃用（异步查询，查到才显示红色标签）
    remotePackagesForGame().then((map) => {
      for (const { mod, flag } of deprecationFlags) {
        if (!flag.isConnected) continue;
        const pkg = map.get(String(mod.key || '').toLowerCase());
        if (pkg && pkg.deprecated) flag.classList.remove('is-hidden');
      }
    });

    return panel;
  }

  function parseDependencyEntry(value) {
    const fullName = String(value || '').trim();
    const lastDash = fullName.lastIndexOf('-');
    if (lastDash <= 0 || lastDash >= fullName.length - 1) {
      return { fullName, packageName: fullName, version: '' };
    }
    return {
      fullName,
      packageName: fullName.slice(0, lastDash),
      version: fullName.slice(lastDash + 1)
    };
  }

  // 缺失的直接依赖（已安装但被禁用 / 版本过旧不算缺失）
  function missingDependenciesFor(mod, installedByName) {
    const missing = [];
    const seen = new Set();

    for (const dependency of mod.dependencies || []) {
      const info = parseDependencyEntry(dependency);
      const key = info.packageName.toLowerCase();
      if (!key || seen.has(key) || installedByName.has(key)) continue;
      seen.add(key);
      missing.push(info);
    }

    return missing;
  }

  function modDependencyWarning(mod, installedByName) {
    const disabledDependencies = [];
    const outdatedDependencies = [];

    for (const dependency of mod.dependencies || []) {
      const info = parseDependencyEntry(dependency);
      const installed = installedByName.get(info.packageName.toLowerCase());
      if (!installed) continue;
      if (!installed.enabled) {
        disabledDependencies.push(installed);
        continue;
      }

      // 依赖比清单声明的版本还旧时也提示：管理器不会自动升级已安装的依赖
      if (
        info.version &&
        installed.version &&
        compareVersions(installed.version, info.version) < 0
      ) {
        outdatedDependencies.push(
          `${installed.name || installed.key}（需要 v${info.version}，当前 v${installed.version}）`
        );
      }
    }

    const uniqueDependencies = [
      ...new Map(disabledDependencies.map((item) => [item.key, item])).values()
    ];
    const missing = missingDependenciesFor(mod, installedByName);
    const missingNames = [...new Set(missing.map((item) => item.packageName))].join('、');
    const dependencyNames = uniqueDependencies.map((item) => item.name).join('、');

    if (missingNames) return `缺少依赖：${missingNames}`;
    if (uniqueDependencies.length) return `依赖已禁用：${dependencyNames}`;
    if (outdatedDependencies.length) {
      return `依赖版本过旧：${[...new Set(outdatedDependencies)].join('、')}`;
    }
    return '';
  }

  function buildModWarning(text) {
    return h(
      'span',
      {
        class: 'mod-warning',
        title: text,
        'aria-label': text
      },
      icon('alert', 'icon-sm')
    );
  }

  function sortInstalledMods(mods, sort) {
    const list = [...mods];
    if (sort === 'name-asc') {
      list.sort((a, b) => collator.compare(String(a.name || ''), String(b.name || '')));
    } else if (sort === 'name-desc') {
      list.sort((a, b) => collator.compare(String(b.name || ''), String(a.name || '')));
    } else if (sort === 'recent') {
      list.sort((a, b) => (Number(b.installedAtTime) || 0) - (Number(a.installedAtTime) || 0));
    }
    return list;
  }

  function applyModsFilter() {
    const query = modsView.query.trim().toLowerCase();
    let visible = 0;

    for (const row of els.main.querySelectorAll('.installed-mod')) {
      const match = !query || String(row.dataset.search || '').includes(query);
      row.classList.toggle('is-hidden', !match);
      if (match) visible += 1;
    }

    const empty = document.getElementById('mods-no-results');
    if (empty) empty.classList.toggle('is-hidden', !query || visible > 0);
  }

  // 只是启用/禁用变化时，就地更新列表行，避免整页重建导致滚动位置跳动
  function syncInstalledRows() {
    const profile = profileById(state.profileId);
    if (!profile) return false;

    const rows = els.main.querySelectorAll('.installed-mod');
    if (rows.length !== profile.mods.length) return false;

    const byKey = new Map(
      profile.mods.map((mod) => [String(mod.key || '').toLowerCase(), mod])
    );
    const installedByName = new Map(
      profile.mods.map((mod) => [String(mod.key || '').toLowerCase(), mod])
    );

    for (const row of rows) {
      const mod = byKey.get(String(row.dataset.modKey || '').toLowerCase());
      if (!mod) return false;
      // 版本变化（更新完成）需要整体重绘，才能刷新版本号和更新按钮
      if (String(row.dataset.modVersion || '') !== String(mod.version || '')) return false;

      row.classList.toggle('is-disabled', !mod.enabled);

      const input = row.querySelector('.switch input');
      if (input) {
        const switchTitle = modSwitchTitle(mod);
        input.disabled = isModBusy(mod.key);
        input.checked = mod.enabled;
        input.setAttribute('aria-label', switchTitle);
        const switchLabel = row.querySelector('.switch');
        if (switchLabel) switchLabel.title = switchTitle;
      }

      // 依赖的启用状态可能变化，同步依赖警告
      const warningText = modDependencyWarning(mod, installedByName);
      const warning = row.querySelector('.mod-warning');
      if (!warningText) {
        if (warning) warning.remove();
      } else if (warning) {
        warning.title = warningText;
        warning.setAttribute('aria-label', warningText);
      } else {
        const anchor = row.querySelector('.installed-actions') || row.querySelector('.switch');
        if (anchor) row.insertBefore(buildModWarning(warningText), anchor);
      }
    }

    return true;
  }

  function dependencyPackageName(value) {
    return parseDependencyEntry(value).packageName;
  }

  function modSwitchTitle(mod) {
    return `${mod.enabled ? '禁用' : '启用'} ${mod.name || '该 Mod'}`;
  }

  function buildModSwitch(mod) {
    const switchTitle = modSwitchTitle(mod);
    const input = h('input', {
      type: 'checkbox',
      'aria-label': switchTitle
    });
    input.checked = mod.enabled;
    // 下载/安装中切换开关会和落盘抢同一批文件，先把开关锁住
    input.disabled = isModBusy(mod.key);

    input.addEventListener('change', async () => {
      const enabled = input.checked;
      input.disabled = true;

      try {
        const result = await api.profiles.toggleMod(state.gameSlug, state.profileId, mod.key, enabled);
        input.disabled = isModBusy(mod.key);

        const affected = Array.isArray(result && result.affected) ? result.affected : [];
        if (affected.length > 0) {
          const names = affected
            .slice(0, 3)
            .map((item) => item.name || item.key)
            .join('、');
          const suffix = affected.length > 3 ? ` 等 ${affected.length} 个` : '';
          toast(`${enabled ? '已同时启用' : '已同时禁用'}：${names}${suffix}`);
        }
      } catch (error) {
        input.checked = !enabled;
        input.disabled = false;
        toast(errorText(error), true);
      }
    });

    return h(
      'label',
      {
        class: 'switch',
        title: switchTitle,
        onclick: (event) => event.stopPropagation(),
        onkeydown: (event) => event.stopPropagation()
      },
      input,
      h('span', { class: 'switch-track' })
    );
  }

  // 缺失依赖确认窗口：列出缺少的包与声明版本，确认后按对应版本逐个加入下载队列
  function openMissingDependenciesModal(mod, missingDependencies) {
    if (!missingDependencies || missingDependencies.length === 0) return;
    const game = state.gameSlug;
    const profileId = state.profileId;
    if (!game || !profileId) return;

    let closed = false;
    const rows = missingDependencies.map((dep) =>
      h(
        'div',
        { class: 'missing-dep-row' },
        h(
          'div',
          { class: 'missing-dep-info' },
          h('div', {
            class: 'missing-dep-name',
            text: dep.packageName,
            title: dep.fullName
          }),
          h('div', {
            class: 'missing-dep-version',
            text: dep.version ? `需要 v${dep.version}` : '未指定版本'
          })
        ),
        h('span', { class: 'missing-dep-state', text: '缺失' })
      )
    );

    const downloadButton = h(
      'button',
      { type: 'button', class: 'btn primary' },
      '下载依赖'
    );

    const overlay = h(
      'div',
      {
        class: 'modal-overlay',
        onmousedown: (event) => {
          if (event.target === overlay) close();
        }
      },
      h(
        'div',
        { class: 'modal missing-deps-modal' },
        h('h2', { text: '下载缺失依赖' }),
        h('p', {
          class: 'missing-deps-hint',
          text: `${mod.name || mod.key || '该 Mod'} 缺少以下依赖，是否按对应版本下载？`
        }),
        h('div', { class: 'missing-deps-list' }, ...rows),
        h(
          'div',
          { class: 'modal-actions' },
          h('button', { type: 'button', class: 'btn', onclick: () => close() }, '取消'),
          downloadButton
        )
      )
    );

    function close() {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKeyDown);
      overlay.remove();
    }

    const onKeyDown = (event) => {
      if (event.key === 'Escape') close();
    };

    async function startDownload() {
      downloadButton.disabled = true;
      downloadButton.textContent = '准备中…';

      let packageMap = new Map();
      try {
        packageMap = await remotePackagesForGame();
      } catch {
        // 下面会按每项逐个提示未找到
      }

      const versionsCache = new Map();
      const failures = [];
      let started = 0;
      let firstTaskId = null;

      for (const dep of missingDependencies) {
        const pkg = packageMap.get(dep.packageName.toLowerCase());
        if (!pkg || !pkg.uuid) {
          failures.push(`${dep.packageName}（未找到）`);
          continue;
        }

        let versionNumber = dep.version || String(pkg.version || '');
        if (!versionNumber) {
          failures.push(`${dep.packageName}（无可用版本）`);
          continue;
        }

        if (dep.version) {
          try {
            let data = versionsCache.get(pkg.uuid);
            if (!data) {
              data = await api.mods.versions(game, pkg.uuid);
              versionsCache.set(pkg.uuid, data);
            }
            const versions = Array.isArray(data && data.versions) ? data.versions : [];
            const match = versions.find(
              (version) => String(version.versionNumber) === String(dep.version)
            );
            if (!match) {
              failures.push(`${dep.packageName} v${dep.version}（版本不可用）`);
              continue;
            }
            versionNumber = match.versionNumber;
          } catch {
            failures.push(`${dep.packageName}（获取版本失败）`);
            continue;
          }
        }

        try {
          const task = await api.downloads.start({
            game,
            profileId,
            uuid: pkg.uuid,
            versionNumber,
            name: pkg.name || dep.packageName
          });
          if (!state.downloads.some((item) => item.id === task.id)) {
            state.downloads = [task, ...state.downloads];
          }
          if (!firstTaskId) firstTaskId = task.id;
          started += 1;
        } catch {
          failures.push(`${dep.packageName}（下载启动失败）`);
        }
      }

      close();
      onDownloadsUpdated();

      if (started === 1 && firstTaskId) {
        openDownloadUi(firstTaskId);
      } else if (started > 1 && state.settings.showDownloadDialog !== false) {
        openDownloadsOverview();
      }

      if (failures.length > 0) {
        const shown = failures.slice(0, 3).join('、');
        toast(
          `部分依赖无法下载：${shown}${failures.length > 3 ? ` 等 ${failures.length} 个` : ''}`,
          true
        );
      }
    }

    downloadButton.addEventListener('click', () => startDownload());
    document.addEventListener('keydown', onKeyDown);
    els.modalRoot.append(overlay);
  }

  // 已安装 Mod 详情：完整描述 + 依赖的名称、图标、描述和安装状态
  function openInstalledModDetails(mod) {
    const profile = profileById(state.profileId);
    if (!profile) return;

    const installedByName = new Map(
      profile.mods.map((item) => [String(item.key || '').toLowerCase(), item])
    );
    const dependencies = (mod.dependencies || [])
      .map(parseDependencyEntry)
      .filter((item) => item.packageName);

    const description = h('p', {
      class: 'installed-detail-desc',
      text: mod.description || ''
    });
    if (mod.description) {
      description.textContent = mod.description;
    } else {
      description.classList.add('is-loading');
      description.textContent = '正在加载描述…';
      lookupRemotePackage(mod)
        .then((pkg) => {
          if (!description.isConnected) return;
          description.classList.remove('is-loading');
          description.textContent = (pkg && pkg.description) || '暂无描述';
        })
        .catch(() => {
          if (!description.isConnected) return;
          description.classList.remove('is-loading');
          description.textContent = '暂无描述';
        });
    }

    const dependencyRows = dependencies.map((dep) => {
      const installed = installedByName.get(dep.packageName.toLowerCase()) || null;
      const nameEl = h('span', {
        class: 'installed-dep-name',
        text: installed ? installed.name || installed.key : dep.packageName
      });
      const neededEl = h('span', {
        class: 'installed-dep-needed',
        text: dep.version ? `需要 v${dep.version}` : '未指定版本'
      });
      const descEl = h('div', {
        class: 'installed-dep-desc',
        text: installed && installed.description ? installed.description : '正在加载描述…'
      });

      let statusText = '缺失';
      let statusClass = 'is-danger';
      if (installed) {
        if (!installed.enabled) {
          statusText = '已禁用';
          statusClass = 'is-muted';
        } else if (
          dep.version &&
          installed.version &&
          compareVersions(installed.version, dep.version) < 0
        ) {
          statusText = `需更新到 v${dep.version}`;
        } else {
          statusText = `已安装${installed.version ? ` v${installed.version}` : ''}`;
          statusClass = 'is-muted';
        }
      }

      const proxy = installed || { key: dep.packageName, name: dep.packageName, icon: null };
      const thunderstoreUrl = modWebsiteUrl({ key: dep.packageName });
      if (!installed || !installed.description) {
        lookupRemotePackage({ key: dep.packageName })
          .then((pkg) => {
            if (!pkg) {
              if (descEl.isConnected && descEl.textContent === '正在加载描述…') {
                descEl.textContent = '暂无描述';
              }
              return;
            }
            if (!installed && pkg.name && nameEl.isConnected) nameEl.textContent = pkg.name;
            if (descEl.isConnected) descEl.textContent = pkg.description || '暂无描述';
          })
          .catch(() => {
            if (descEl.isConnected && descEl.textContent === '正在加载描述…') {
              descEl.textContent = '暂无描述';
            }
          });
      }

      return h(
        'div',
        { class: 'installed-dep-row' },
        buildInstalledModIcon(proxy, 'installed-dep-icon'),
        h(
          'div',
          { class: 'installed-dep-info' },
          h('div', { class: 'installed-dep-title' }, nameEl, neededEl),
          descEl
        ),
        h('span', { class: `installed-dep-status ${statusClass}`, text: statusText }),
        // 每个依赖都能直接跳到它的 Thunderstore 页面
        thunderstoreUrl
          ? h(
              'button',
              {
                type: 'button',
                class: 'installed-dep-open',
                title: '在 Thunderstore 中打开',
                'aria-label': `在 Thunderstore 中打开 ${dep.packageName}`,
                onclick: () => {
                  api.app
                    .openExternal(thunderstoreUrl)
                    .catch((error) => toast(errorText(error), true));
                }
              },
              icon('external', 'icon-sm')
            )
          : null
      );
    });

    const metaParts = [];
    if (mod.version) metaParts.push(`v${mod.version}`);
    if (mod.author) metaParts.push(mod.author);
    const websiteUrl = modWebsiteUrl(mod);

    let closed = false;
    const overlay = h(
      'div',
      {
        class: 'modal-overlay',
        onmousedown: (event) => {
          if (event.target === overlay) close();
        }
      },
      h(
        'div',
        { class: 'modal installed-detail-modal' },
        h(
          'div',
          { class: 'installed-detail-head' },
          buildInstalledModIcon(mod, 'installed-detail-icon'),
          h(
            'div',
            { class: 'installed-detail-title' },
            h(
              'div',
              { class: 'installed-detail-name-line' },
              h('h2', { text: mod.name || '未命名 Mod' }),
              h('span', {
                class: `installed-detail-state ${mod.enabled ? 'is-enabled' : 'is-muted'}`,
                text: mod.enabled ? '已启用' : '已禁用'
              })
            ),
            metaParts.length > 0
              ? h('p', { class: 'installed-detail-sub', text: metaParts.join(' · ') })
              : null
          )
        ),
        h(
          'div',
          { class: 'installed-detail-body' },
          h(
            'section',
            { class: 'installed-detail-section' },
            h('div', { class: 'mod-detail-label', text: '描述' }),
            description
          ),
          h(
            'section',
            { class: 'installed-detail-section' },
            h('div', {
              class: 'mod-detail-label',
              text: `依赖 ${dependencies.length}`
            }),
            dependencies.length > 0
              ? h('div', { class: 'installed-deps' }, ...dependencyRows)
              : h('p', { class: 'installed-detail-empty', text: '该 Mod 没有声明依赖。' })
          )
        ),
        h(
          'div',
          { class: 'modal-actions' },
          websiteUrl
            ? h(
                'button',
                {
                  type: 'button',
                  class: 'btn',
                  onclick: () => {
                    api.app
                      .openExternal(websiteUrl)
                      .catch((error) => toast(errorText(error), true));
                  }
                },
                '打开 Thunderstore'
              )
            : null,
          h('button', { type: 'button', class: 'btn', onclick: () => close() }, '关闭')
        )
      )
    );

    function close() {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKeyDown);
      overlay.remove();
    }

    const onKeyDown = (event) => {
      if (event.key === 'Escape') close();
    };

    document.addEventListener('keydown', onKeyDown);
    els.modalRoot.append(overlay);
  }

  let startupUpdateCheckStarted = false;

  // 应用更新状态：弹窗只是这份状态的视图，关闭弹窗不会中断后台下载
  const updateState = {
    info: null,
    status: 'idle', // idle | downloading | ready | error
    percent: 0,
    transferred: 0,
    total: 0,
    bytesPerSecond: 0,
    version: '',
    message: '',
    modal: null
  };

  function resetUpdateProgress() {
    updateState.percent = 0;
    updateState.transferred = 0;
    updateState.total = 0;
    updateState.bytesPerSecond = 0;
  }

  // 更新状态变化时，同时刷新弹窗、标题栏下载进度和下载总览
  function syncUpdateViews() {
    if (updateState.modal) updateState.modal.sync();
    updateDownloadsBadge();
    updateDownloadsTitleProgress();
    renderDownloadsOverview();
  }

  async function startAppUpdateDownload() {
    updateState.status = 'downloading';
    updateState.message = '';
    resetUpdateProgress();
    syncUpdateViews();

    try {
      const result = await api.app.downloadUpdate();
      if (result && result.ready) {
        updateState.status = 'ready';
        updateState.percent = 100;
        updateState.version = String(result.version || updateState.version);
        syncUpdateViews();
      } else if (result && result.upToDate) {
        updateState.status = 'idle';
        syncUpdateViews();
        toast('当前已是最新版本');
      }
    } catch (error) {
      updateState.status = 'error';
      updateState.message = errorText(error);
      syncUpdateViews();
    }
  }

  async function installAppUpdate() {
    try {
      return await api.app.installUpdate();
    } catch (error) {
      updateState.status = 'error';
      updateState.message = errorText(error);
      syncUpdateViews();
      return null;
    }
  }

  function handleUpdateProgress(progress) {
    if (!progress) return;
    updateState.status = 'downloading';
    updateState.percent = Math.max(0, Math.min(100, Number(progress.percent) || 0));
    updateState.transferred = Number(progress.transferred) || 0;
    updateState.total = Number(progress.total) || 0;
    updateState.bytesPerSecond = Number(progress.bytesPerSecond) || 0;
    syncUpdateViews();
  }

  function handleUpdateDownloaded(payload) {
    updateState.status = 'ready';
    updateState.percent = 100;
    updateState.message = '';
    updateState.version = String((payload && payload.version) || updateState.version || '');
    // 不再强制重新弹窗：完成状态保留在标题栏「下载」里，用户自己选择何时安装
    syncUpdateViews();
  }

  function handleUpdateError(payload) {
    updateState.status = 'error';
    updateState.message = String((payload && payload.message) || '下载更新失败');
    syncUpdateViews();
    if (!updateState.modal) toast(updateState.message, true);
  }

  // 每次打开应用静默检查一次；只有发现新版本才弹窗，网络失败不打扰用户
  async function maybeAutoCheckUpdate() {
    if (startupUpdateCheckStarted) return;
    startupUpdateCheckStarted = true;
    if (typeof api.app.checkUpdate !== 'function') return;

    try {
      const info = await api.app.checkUpdate();
      if (info && info.available) openAppUpdateModal(info);
    } catch {
      // 启动检查失败时保持静默，用户可在「关于」页手动检查
    }
  }

  function markdownAnchor(url, label) {
    const anchor = h('a', {
      href: url,
      rel: 'noreferrer noopener',
      title: url
    });
    appendMarkdownInline(anchor, label);
    anchor.addEventListener('click', (event) => {
      event.preventDefault();
      api.app.openExternal(url).catch((error) => toast(errorText(error), true));
    });
    return anchor;
  }

  // 轻量 Markdown：只生成 DOM 节点，不解析原始 HTML，避免 Release 说明注入脚本
  function appendMarkdownInline(parent, value) {
    const pattern =
      /`[^`\n]+`|!?\[[^\]]*\]\(https?:\/\/[^)\s]+\)|\*\*[^*]+\*\*|__[^_]+__|~~[^~]+~~|\*[^*\s][^*]*\*|_[^_\s][^_]*_|<https?:\/\/[^>\s]+>/g;
    const text = String(value || '');
    let last = 0;
    let match;

    while ((match = pattern.exec(text))) {
      if (match.index > last) {
        parent.append(document.createTextNode(text.slice(last, match.index)));
      }

      const token = match[0];
      if (token.startsWith('`')) {
        parent.append(h('code', { text: token.slice(1, -1) }));
      } else if (/^!?\[[^\]]*\]\(https?:\/\//.test(token)) {
        const parsed = /^(!?)\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)$/.exec(token);
        if (parsed) parent.append(markdownAnchor(parsed[3], parsed[2] || parsed[3]));
        else parent.append(document.createTextNode(token));
      } else if (token.startsWith('**') || token.startsWith('__')) {
        const strong = h('strong');
        appendMarkdownInline(strong, token.slice(2, -2));
        parent.append(strong);
      } else if (token.startsWith('~~')) {
        const deleted = h('del');
        appendMarkdownInline(deleted, token.slice(2, -2));
        parent.append(deleted);
      } else if (token.startsWith('*') || token.startsWith('_')) {
        const emphasis = h('em');
        appendMarkdownInline(emphasis, token.slice(1, -1));
        parent.append(emphasis);
      } else if (token.startsWith('<')) {
        const url = token.slice(1, -1);
        parent.append(markdownAnchor(url, url));
      } else {
        parent.append(document.createTextNode(token));
      }

      last = pattern.lastIndex;
    }

    if (last < text.length) {
      parent.append(document.createTextNode(text.slice(last)));
    }
  }

  function buildMarkdown(source) {
    const root = h('div', { class: 'markdown-body' });
    const lines = String(source || '')
      .replace(/\r\n?/g, '\n')
      .split('\n');
    const unordered = /^\s*[-*+]\s+(.+)$/;
    const ordered = /^\s*\d+[.)]\s+(.+)$/;
    const isBlank = (line) => !line.trim();
    const isBlockStart = (line) =>
      /^\s*```/.test(line) ||
      /^(#{1,6})\s+/.test(line) ||
      /^\s*(?:---+|\*\*\*+|___+)\s*$/.test(line) ||
      /^\s*>/.test(line) ||
      unordered.test(line) ||
      ordered.test(line);

    let index = 0;
    while (index < lines.length) {
      const line = lines[index];
      if (isBlank(line)) {
        index += 1;
        continue;
      }

      if (/^\s*```/.test(line)) {
        index += 1;
        const codeLines = [];
        while (index < lines.length && !/^\s*```\s*$/.test(lines[index])) {
          codeLines.push(lines[index]);
          index += 1;
        }
        if (index < lines.length) index += 1;
        root.append(
          h('pre', { class: 'markdown-code' }, h('code', { text: codeLines.join('\n') }))
        );
        continue;
      }

      const heading = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
      if (heading) {
        const level = Math.min(heading[1].length, 4);
        const element = h(`h${level}`);
        appendMarkdownInline(element, heading[2]);
        root.append(element);
        index += 1;
        continue;
      }

      if (/^\s*(?:---+|\*\*\*+|___+)\s*$/.test(line)) {
        root.append(h('hr'));
        index += 1;
        continue;
      }

      if (/^\s*>/.test(line)) {
        const quoteLines = [];
        while (index < lines.length && /^\s*>/.test(lines[index])) {
          quoteLines.push(lines[index].replace(/^\s*>\s?/, ''));
          index += 1;
        }
        const quote = h('blockquote');
        const paragraph = h('p');
        appendMarkdownInline(paragraph, quoteLines.join(' '));
        quote.append(paragraph);
        root.append(quote);
        continue;
      }

      if (unordered.test(line) || ordered.test(line)) {
        const isOrdered = ordered.test(line);
        const list = h(isOrdered ? 'ol' : 'ul');
        while (index < lines.length) {
          const item = (isOrdered ? ordered : unordered).exec(lines[index]);
          if (!item) break;
          const listItem = h('li');
          appendMarkdownInline(listItem, item[1]);
          list.append(listItem);
          index += 1;
        }
        root.append(list);
        continue;
      }

      const paragraphLines = [];
      while (index < lines.length) {
        const current = lines[index];
        if (isBlank(current) || isBlockStart(current)) break;
        paragraphLines.push(current.trim());
        index += 1;
      }
      if (paragraphLines.length === 0) {
        index += 1;
        continue;
      }
      const paragraph = h('p');
      appendMarkdownInline(paragraph, paragraphLines.join(' '));
      root.append(paragraph);
    }

    return root;
  }

  // 发现新版本：展示 Release 说明，并在软件内下载、校验、覆盖安装
  function openAppUpdateModal(info) {
    if (!info || !info.available) return;

    updateState.info = { ...(updateState.info || {}), ...info };
    const data = updateState.info;
    if (!updateState.version && data.latestVersion) {
      updateState.version = String(data.latestVersion);
    }
    // 弹窗已经打开时只刷新内容，避免重复叠加
    if (updateState.modal) {
      syncUpdateModal();
      return;
    }

    const setupAsset =
      (data.assets || []).find(
        (asset) => /\.exe$/i.test(asset.name) && /setup|install/i.test(asset.name)
      ) ||
      (data.assets || []).find((asset) => /\.exe$/i.test(asset.name)) ||
      null;
    const notes = typeof data.notes === 'string' ? data.notes.trim() : '';
    const dateText = data.publishedAt ? formatDay(data.publishedAt) : '';
    let closed = false;

    const title = h('h2', { text: '发现新版本' });
    const hint = h('p', { class: 'app-update-hint' });
    const progressFill = h('div', { class: 'app-update-progress-fill' });
    const progressPercent = h('span', { text: '0%' });
    const progressDetail = h('span', { text: '' });
    const progress = h(
      'div',
      { class: 'app-update-progress is-hidden' },
      h('div', { class: 'app-update-progress-bar' }, progressFill),
      h('div', { class: 'app-update-progress-meta' }, progressDetail, progressPercent)
    );
    const laterButton = h(
      'button',
      { type: 'button', class: 'btn', onclick: () => close() },
      '稍后'
    );
    // 需要看完整 Release 说明（或手动下载）时，直接打开对应的 GitHub 发布页
    const releaseButton = data.releaseUrl
      ? h(
          'button',
          {
            type: 'button',
            class: 'btn small',
            title: data.releaseUrl,
            onclick: () => {
              api.app.openExternal(data.releaseUrl).catch((error) => toast(errorText(error), true));
            }
          },
          icon('github', 'icon-sm'),
          '打开 GitHub'
        )
      : null;
    const primaryButton = h('button', {
      type: 'button',
      class: 'btn primary',
      onclick: () => handlePrimaryAction()
    });

    async function handlePrimaryAction() {
      if (updateState.status === 'downloading') return;

      if (updateState.status === 'ready') {
        primaryButton.disabled = true;
        primaryButton.textContent = '正在启动安装程序…';
        await installAppUpdate();
        return;
      }

      await startAppUpdateDownload();
    }

    function sync() {
      const status = updateState.status;
      const latest = updateState.version || updateState.info.latestVersion || '';
      title.textContent = status === 'ready' ? '更新已就绪' : '发现新版本';
      hint.classList.toggle('is-error', status === 'error');
      progress.classList.toggle('is-hidden', status !== 'downloading');

      if (status === 'downloading') {
        const percent = Math.max(0, Math.min(100, updateState.percent));
        progressFill.style.width = `${percent}%`;
        progressPercent.textContent = `${Math.floor(percent)}%`;
        const speed =
          updateState.bytesPerSecond > 0
            ? `${formatBytes(updateState.bytesPerSecond)}/s`
            : '';
        progressDetail.textContent = updateState.total
          ? `${formatBytes(updateState.transferred)} / ${formatBytes(updateState.total)}${
              speed ? ` · ${speed}` : ''
            }`
          : '正在准备下载…';
        hint.textContent = `正在下载 v${latest} 安装包，点击空白处可关闭窗口，下载会在后台继续。`;
        primaryButton.textContent = '下载中…';
        primaryButton.disabled = true;
        laterButton.classList.add('is-hidden');
        return;
      }

      laterButton.classList.remove('is-hidden');

      if (status === 'ready') {
        hint.textContent = `v${latest} 已下载完成。点击「立即安装并重启」后应用会自动退出、覆盖安装并重新打开。`;
        primaryButton.textContent = '立即安装并重启';
        primaryButton.disabled = false;
        return;
      }

      if (status === 'error') {
        hint.textContent = updateState.message || '下载更新失败，请稍后重试。';
        primaryButton.textContent = '重试';
        primaryButton.disabled = false;
        return;
      }

      hint.textContent = setupAsset
        ? `安装包：${setupAsset.name}，下载完成后可直接在软件内安装。`
        : '将在软件内下载最新安装包，下载完成后可直接安装并重启。';
      primaryButton.textContent = '下载更新';
      primaryButton.disabled = false;
      laterButton.textContent = '稍后';
    }

    const overlay = h(
      'div',
      {
        class: 'modal-overlay',
        onmousedown: (event) => {
          if (event.target === overlay) close();
        }
      },
      h(
        'div',
        { class: 'modal app-update-modal' },
        title,
        h(
          'div',
          { class: 'app-update-versions' },
          h('span', { text: `当前 v${data.currentVersion}` }),
          icon('chevronRight', 'icon-sm'),
          h('span', {
            class: 'app-update-latest',
            text: `最新 v${data.latestVersion}`
          })
        ),
        dateText ? h('p', { class: 'app-update-date', text: `发布于 ${dateText}` }) : null,
        notes
          ? h('div', { class: 'app-update-notes' }, buildMarkdown(notes.slice(0, 12000)))
          : null,
        hint,
        progress,
        h(
          'div',
          { class: 'modal-actions' },
          releaseButton ? h('div', { class: 'modal-actions-tools' }, releaseButton) : null,
          laterButton,
          primaryButton
        )
      )
    );

    updateState.modal = { sync };

    function close() {
      if (closed) return;
      closed = true;
      if (updateState.modal) updateState.modal = null;
      document.removeEventListener('keydown', onKeyDown);
      overlay.remove();
    }

    const onKeyDown = (event) => {
      if (event.key === 'Escape') close();
    };

    document.addEventListener('keydown', onKeyDown);
    els.modalRoot.append(overlay);
    sync();
  }

  // ---------- 标题栏「下载」里的应用更新任务 ----------

  function appUpdateVisible() {
    return (
      updateState.status === 'downloading' ||
      updateState.status === 'ready' ||
      updateState.status === 'error'
    );
  }

  function appUpdatePercent() {
    return updateState.status === 'ready' ? 100 : Math.round(updateState.percent || 0);
  }

  function appUpdateStatusText() {
    if (updateState.status === 'downloading') {
      const speed =
        updateState.bytesPerSecond > 0 ? `${formatBytes(updateState.bytesPerSecond)}/s` : '';
      if (updateState.total > 0) {
        return `正在下载 ${formatBytes(updateState.transferred)} / ${formatBytes(
          updateState.total
        )}${speed ? ` · ${speed}` : ''}`;
      }
      return '正在准备下载…';
    }
    if (updateState.status === 'ready') return '下载完成，可以安装并重启';
    if (updateState.status === 'error') return '下载失败，可重试';
    return '';
  }

  function appUpdateCardKey() {
    return `${updateState.status}:${updateState.message ? updateState.message : ''}`;
  }

  function buildAppUpdateCard() {
    const percent = appUpdatePercent();
    const fill = h('div', { class: 'progress-fill' });
    fill.style.width = `${percent}%`;
    const version =
      updateState.version || (updateState.info && updateState.info.latestVersion) || '';

    let actions = null;
    if (updateState.status === 'ready') {
      actions = h(
        'div',
        { class: 'download-actions' },
        h(
          'button',
          {
            type: 'button',
            class: 'btn small primary',
            onclick: () => installAppUpdate()
          },
          '安装并重启'
        )
      );
    } else if (updateState.status === 'error') {
      actions = h(
        'div',
        { class: 'download-actions' },
        h(
          'button',
          {
            type: 'button',
            class: 'btn small primary',
            onclick: () => startAppUpdateDownload()
          },
          '重试'
        )
      );
    }

    return h(
      'div',
      {
        class: `download-card download-app-update download-${updateState.status}`,
        dataset: { taskId: 'app-update', structure: appUpdateCardKey() }
      },
      h(
        'div',
        { class: 'download-card-head' },
        h(
          'div',
          { class: 'download-card-title' },
          h('strong', { text: 'CtrModManager 应用更新' }),
          version ? h('span', { class: 'download-version', text: `v${version}` }) : null
        ),
        h('span', { class: 'download-percent', text: `${percent}%`, title: '总进度' })
      ),
      h('div', { class: 'download-status-line', text: appUpdateStatusText() }),
      h('div', { class: 'progress-track', title: '总进度' }, fill),
      updateState.status === 'error'
        ? h('div', { class: 'download-error', text: updateState.message })
        : null,
      actions
    );
  }

  function updateAppUpdateCard(card) {
    const percent = appUpdatePercent();
    const fill = card.querySelector('.progress-track > .progress-fill');
    if (fill) fill.style.width = `${percent}%`;
    const percentText = card.querySelector('.download-percent');
    if (percentText) percentText.textContent = `${percent}%`;
    const statusLine = card.querySelector('.download-status-line');
    if (statusLine) statusLine.textContent = appUpdateStatusText();
  }

  function buildAppUpdateGroup() {
    const label =
      updateState.status === 'ready'
        ? '可安装'
        : updateState.status === 'error'
          ? '下载失败'
          : '下载中';
    return h(
      'div',
      { class: 'overview-game download-app-update-group' },
      h(
        'div',
        { class: 'overview-game-head' },
        h('strong', { text: '应用更新' }),
        h('span', { class: 'overview-game-state', text: label })
      ),
      buildAppUpdateCard()
    );
  }

  function buildUpdateBanner(updates) {
    return h(
      'div',
      { class: 'update-banner' },
      icon('alert', 'icon-sm'),
      h('span', { class: 'update-banner-text', text: `有 ${updates.length} 个模组可用更新` }),
      h(
        'button',
        {
          type: 'button',
          class: 'update-banner-link',
          onclick: () => openUpdateModal(updates)
        },
        '更新'
      )
    );
  }

  function openUpdateModal(updates) {
    closeUpdateModal();
    if (updates.length === 0) return;

    const game = state.gameSlug;
    const profileId = state.profileId;
    const selected = new Set(updates.map((entry) => entry.mod.key));
    const rows = [];
    let activeCount = updates.length;

    const countLabel = h('span', { class: 'update-summary' });
    const updateButton = h(
      'button',
      { type: 'button', class: 'btn primary', onclick: () => runUpdates() },
      '更新'
    );
    const master = h('input', { type: 'checkbox', 'aria-label': '全选' });
    master.checked = true;

    const list = h('div', { class: 'update-list' });

    const syncSummary = () => {
      countLabel.textContent = `已选择 ${selected.size} / ${activeCount} 个`;
      master.checked = activeCount > 0 && selected.size === activeCount;
      master.indeterminate = selected.size > 0 && selected.size < activeCount;
      updateButton.disabled = selected.size === 0;
      updateButton.textContent = selected.size > 0 ? `更新 ${selected.size} 个` : '更新';
    };

    master.addEventListener('change', () => {
      for (const row of rows) {
        row.box.checked = master.checked;
        if (master.checked) selected.add(row.entry.mod.key);
        else selected.delete(row.entry.mod.key);
      }
      syncSummary();
    });

    for (const entry of updates) {
      const box = h('input', { type: 'checkbox', 'aria-label': `更新 ${entry.mod.name}` });
      box.checked = true;
      box.addEventListener('change', () => {
        if (box.checked) selected.add(entry.mod.key);
        else selected.delete(entry.mod.key);
        syncSummary();
      });

      const rowElement = h(
        'label',
        { class: 'update-row' },
        box,
        buildInstalledModIcon(entry.mod, 'update-icon'),
        h(
          'div',
          { class: 'update-info' },
          h('span', { class: 'update-name', text: entry.mod.name || entry.mod.key }),
          h(
            'span',
            { class: 'update-versions' },
            h('span', { class: 'update-version-old', text: `v${entry.mod.version || '?'}` }),
            icon('chevronRight', 'icon-sm'),
            h('span', { class: 'update-version-new', text: `v${entry.pkg.version}` })
          )
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'update-ignore-btn',
            title: '忽略这个 Mod 的更新',
            onclick: async (event) => {
              event.preventDefault();
              event.stopPropagation();
              const ok = await ignoreModUpdate(entry.mod.key);
              if (!ok) return;

              selected.delete(entry.mod.key);
              const index = rows.findIndex((item) => item.entry === entry);
              if (index >= 0) rows.splice(index, 1);
              rowElement.remove();
              activeCount -= 1;
              syncSummary();
              render();

              if (activeCount === 0) closeUpdateModal();
            }
          },
          '忽略'
        )
      );

      list.append(rowElement);
      rows.push({ entry, box });
    }

    const overlay = h(
      'div',
      {
        class: 'modal-overlay',
        onmousedown: (event) => {
          if (event.target === overlay) closeUpdateModal();
        }
      },
      h(
        'div',
        { class: 'modal update-modal' },
        h('h2', { text: '更新模组' }),
        h('p', {
          class: 'update-hint',
          text: '勾选要更新到最新版本的模组；依赖 Mod 如果也有更新会自动一并更新。'
        }),
        h(
          'div',
          { class: 'update-head' },
          h('label', { class: 'update-master' }, master, h('span', { text: '全选' })),
          countLabel
        ),
        list,
        h(
          'div',
          { class: 'modal-actions' },
          h('button', { type: 'button', class: 'btn', onclick: () => closeUpdateModal() }, '取消'),
          updateButton
        )
      )
    );

    const onKeyDown = (event) => {
      if (event.key === 'Escape') closeUpdateModal();
    };

    async function runUpdates() {
      const installed = profileById(profileId);
      const installedByKey = new Map(
        (installed ? installed.mods : []).map((mod) => [String(mod.key || '').toLowerCase(), mod])
      );
      const updatesByKey = new Map(
        updates.map((entry) => [String(entry.mod.key || '').toLowerCase(), entry])
      );

      const chosenKeys = new Set(
        updates
          .filter((entry) => selected.has(entry.mod.key))
          .map((entry) => String(entry.mod.key || '').toLowerCase())
      );
      if (chosenKeys.size === 0) return;

      // 依赖也有更新时一并更新，避免只升级主 Mod 后依赖版本不匹配
      const queue = [...chosenKeys];
      while (queue.length > 0) {
        const key = queue.pop();
        const entry = updatesByKey.get(key);
        const mod = entry ? entry.mod : installedByKey.get(key);
        for (const dependency of (mod && mod.dependencies) || []) {
          const dependencyKey = dependencyPackageName(dependency).toLowerCase();
          if (!updatesByKey.has(dependencyKey) || chosenKeys.has(dependencyKey)) continue;
          chosenKeys.add(dependencyKey);
          queue.push(dependencyKey);
        }
      }

      const chosen = updates.filter((entry) =>
        chosenKeys.has(String(entry.mod.key || '').toLowerCase())
      );

      updateButton.disabled = true;
      updateButton.textContent = '处理中…';

      let started = 0;
      let failed = 0;
      let firstTaskId = null;

      for (const entry of chosen) {
        try {
          const task = await api.downloads.start({
            game,
            profileId,
            uuid: entry.pkg.uuid,
            versionNumber: entry.pkg.version,
            name: entry.mod.name
          });
          if (!state.downloads.some((item) => item.id === task.id)) {
            state.downloads = [task, ...state.downloads];
          }
          if (!firstTaskId) firstTaskId = task.id;
          started += 1;
        } catch {
          failed += 1;
        }
      }

      closeUpdateModal();
      onDownloadsUpdated();
      if (started === 1 && firstTaskId) {
        openDownloadUi(firstTaskId);
      } else if (started > 1 && state.settings.showDownloadDialog !== false) {
        openDownloadsOverview();
      }

      if (failed > 0) toast(`${failed} 个模组更新启动失败`, true);
    }

    syncSummary();
    updateModal = { overlay, onKeyDown };
    els.modalRoot.append(overlay);
    document.addEventListener('keydown', onKeyDown);
  }

  function closeUpdateModal() {
    if (!updateModal) return;
    document.removeEventListener('keydown', updateModal.onKeyDown);
    updateModal.overlay.remove();
    updateModal = null;
  }

  // 单个 Mod 的更新确认：只展示将要更新到的最新版本，不提供版本选择（避免误降级）
  function openModUpdateConfirm(entry) {
    closeModUpdateConfirm();
    if (!entry) return;

    const game = state.gameSlug;
    const profileId = state.profileId;
    const { mod, pkg } = entry;

    const startButton = h(
      'button',
      { type: 'button', class: 'btn primary', onclick: () => start() },
      '更新'
    );

    const overlay = h(
      'div',
      {
        class: 'modal-overlay',
        onmousedown: (event) => {
          if (event.target === overlay) closeModUpdateConfirm();
        }
      },
      h(
        'div',
        { class: 'modal mod-update-modal' },
        h('h2', { text: '更新 Mod' }),
        h(
          'div',
          { class: 'mod-update-head' },
          buildInstalledModIcon(mod, 'update-icon'),
          h(
            'div',
            { class: 'mod-update-heading' },
            h('strong', { class: 'mod-update-name', text: mod.name || mod.key }),
            h('span', {
              class: 'mod-update-author',
              text: `by ${mod.author || pkg.owner || '未知作者'}`
            })
          )
        ),
        h(
          'div',
          { class: 'mod-update-versions' },
          h(
            'div',
            { class: 'mod-update-version' },
            h('span', { class: 'mod-update-version-label', text: '当前版本' }),
            h('span', { class: 'mod-update-version-value', text: `v${mod.version || '?'}` })
          ),
          icon('chevronRight', 'icon-sm'),
          h(
            'div',
            { class: 'mod-update-version is-new' },
            h('span', { class: 'mod-update-version-label', text: '最新版本' }),
            h('span', { class: 'mod-update-version-value', text: `v${pkg.version}` })
          )
        ),
        h('p', {
          class: 'mod-update-note',
          text: '将下载并替换为 Thunderstore 上的最新版本，已禁用的 Mod 更新后仍保持禁用。'
        }),
        h(
          'div',
          { class: 'modal-actions' },
          h(
            'button',
            { type: 'button', class: 'btn', onclick: () => ignore() },
            '忽略此更新'
          ),
          h(
            'button',
            { type: 'button', class: 'btn', onclick: () => closeModUpdateConfirm() },
            '取消'
          ),
          startButton
        )
      )
    );

    const onKeyDown = (event) => {
      if (event.key === 'Escape') closeModUpdateConfirm();
    };

    async function start() {
      if (startButton.disabled) return;
      startButton.disabled = true;
      startButton.textContent = '处理中…';

      try {
        const task = await api.downloads.start({
          game,
          profileId,
          uuid: pkg.uuid,
          versionNumber: pkg.version,
          name: mod.name
        });
        if (!state.downloads.some((item) => item.id === task.id)) {
          state.downloads = [task, ...state.downloads];
        }
        onDownloadsUpdated();
        closeModUpdateConfirm();
        openDownloadUi(task.id);
      } catch (error) {
        startButton.disabled = false;
        startButton.textContent = '更新';
        toast(errorText(error), true);
      }
    }

    async function ignore() {
      const ok = await ignoreModUpdate(mod.key);
      if (!ok) return;
      closeModUpdateConfirm();
      render();
    }

    modUpdateConfirm = { overlay, onKeyDown };
    els.modalRoot.append(overlay);
    document.addEventListener('keydown', onKeyDown);
  }

  function closeModUpdateConfirm() {
    if (!modUpdateConfirm) return;
    document.removeEventListener('keydown', modUpdateConfirm.onKeyDown);
    modUpdateConfirm.overlay.remove();
    modUpdateConfirm = null;
  }

  function buildGameSettingsPanel(game, profile, gamePath) {
    const launchArgs = String((state.settings.launchArgs || {})[game.identifier] || '');
    const modLaunchArgs = String((state.settings.modLaunchArgs || {})[game.identifier] || '');
    const launchParts = [];
    if (launchArgs) launchParts.push(launchArgs);
    if (modLaunchArgs) launchParts.push('Mod 启动命令已自定义');
    const launchOptionsText = launchParts.join('；');
    const ignoredCount = ignoredUpdatesFor(game.identifier, profile.id).length;

    return h(
      'section',
      { class: 'panel content-panel page-panel settings-panel' },
      h(
        'div',
        { class: 'content-head' },
        h('h2', { text: '设置' }),
        h('span', {
          class: 'page-context',
          text: `${gameDisplayName(game)} · ${profile.name}`
        })
      ),
      h(
        'div',
        { class: 'page-body' },
        h(
          'div',
          { class: 'settings-groups' },
          h(
            'section',
            { class: 'settings-group' },
            h('div', { class: 'settings-group-title', text: '游戏' }),
        h(
          'div',
          { class: 'settings-row' },
          h(
            'div',
            { class: 'settings-info' },
            h('div', { class: 'settings-label', text: '游戏路径' }),
            h('input', {
              type: 'text',
              class: 'settings-path-input',
              value: gamePath || '',
              placeholder: '可直接填写游戏 exe 的完整路径',
              autocomplete: 'off',
              spellcheck: 'false',
              onkeydown: (event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  saveGamePath(game, event.currentTarget);
                } else if (event.key === 'Escape') {
                  event.currentTarget.value = gamePath || '';
                  event.currentTarget.blur();
                }
              },
              onblur: (event) => {
                const next = event.currentTarget.value.trim();
                if (next === String(gamePath || '')) return;
                saveGamePath(game, event.currentTarget);
              }
            })
          ),
          h(
            'div',
            { class: 'settings-actions' },
            h(
              'button',
              {
                type: 'button',
                class: 'btn small',
                onclick: (event) => autoDetectGamePath(game, event.currentTarget)
              },
              gamePath ? '重新检测' : '自动检测'
            ),
            h(
              'button',
              { type: 'button', class: 'btn small', onclick: () => chooseGamePath() },
              '浏览'
            )
          )
        ),
        h(
          'div',
          { class: 'settings-row' },
          h(
            'div',
            { class: 'settings-info' },
            h('div', { class: 'settings-label', text: '启动选项' }),
            h('div', {
              class: `settings-value${launchOptionsText ? '' : ' is-empty'}`,
              text:
                launchOptionsText ||
                (profile.loader === 'melonloader' ? '默认（MelonLoader）' : '默认（内置）'),
              title: launchOptionsText
            })
          ),
          h(
            'div',
            { class: 'settings-actions' },
            h(
              'button',
              { type: 'button', class: 'btn small', onclick: () => promptLaunchOptions(game) },
              '设置'
            )
          )
        ),
        // Steam 启动参数范围为「按配置独立」时，每个配置有自己的开关
        state.settings.steamLaunchArgsScope === 'profile'
          ? buildProfileSteamArgsRow(game, profile)
          : null,
        buildConsoleLogRow(game, profile)
      ),
      h(
        'section',
        { class: 'settings-group' },
        h('div', { class: 'settings-group-title', text: 'Mod 与配置' }),
        h(
          'div',
          { class: 'settings-row' },
          h(
            'div',
            { class: 'settings-info' },
            h('div', { class: 'settings-label', text: '已忽略的更新' }),
            h('div', {
              class: `settings-value${ignoredCount ? '' : ' is-empty'}`,
              text: ignoredCount ? `${ignoredCount} 个 Mod 的更新已忽略` : '未忽略任何更新'
            })
          ),
          h(
            'div',
            { class: 'settings-actions' },
            h(
              'button',
              {
                type: 'button',
                class: 'btn small',
                onclick: () => openIgnoredUpdates(profile)
              },
              '管理'
            )
          )
        ),
        h(
          'div',
          { class: 'settings-row' },
          h(
            'div',
            { class: 'settings-info' },
            h('div', { class: 'settings-label', text: '配置' }),
            h('div', {
              class: 'settings-value',
              text: '导出配置、生成分享码，或从本地压缩包导入 Mod'
            })
          ),
          h(
            'div',
            { class: 'settings-actions' },
            h(
              'button',
              { type: 'button', class: 'btn small', onclick: exportProfile },
              icon('package', 'icon-sm'),
              '导出配置'
            ),
            h(
              'button',
              { type: 'button', class: 'btn small', onclick: () => openProfileCodeModal() },
              icon('copy', 'icon-sm'),
              '导出分享码'
            ),
            h(
              'button',
              { type: 'button', class: 'btn small primary', onclick: importLocalMod },
              icon('plus', 'icon-sm'),
              '导入本地 Mod'
            )
          )
        ),
        h(
          'div',
          { class: 'settings-row' },
          h(
            'div',
            { class: 'settings-info' },
            h('div', { class: 'settings-label', text: '配置目录' }),
            h('div', {
              class: 'settings-value settings-path',
              text: profile.dir,
              title: profile.dir
            })
          ),
          h(
            'div',
            { class: 'settings-actions' },
            h(
              'button',
              {
                type: 'button',
                class: 'btn small icon-only',
                title: '打开配置目录',
                'aria-label': '打开配置目录',
                onclick: () => revealProfile(profile)
              },
              icon('folder', 'icon-sm')
            ),
            h(
              'button',
              {
                type: 'button',
                class: 'btn small icon-only',
                title: '复制配置目录路径',
                'aria-label': '复制配置目录路径',
                onclick: () => copyProfilePath(profile)
              },
              icon('copy', 'icon-sm')
            )
          )
        )
        )
      )
    )
  );
  }

  // 按配置独立的 Steam 启动参数开关：键为 `${game}::${profileId}`，只保存开启项
  function buildProfileSteamArgsRow(game, profile) {
    const key = `${game.identifier}::${profile.id}`;
    const input = h('input', { type: 'checkbox', 'aria-label': '启动时包括 Steam 启动参数' });
    input.checked = Boolean((state.settings.profileSteamLaunchArgs || {})[key]);

    input.addEventListener('change', async () => {
      const next = input.checked;
      input.disabled = true;
      try {
        state.settings = await api.settings.update({
          profileSteamLaunchArgs: { [key]: next ? true : null }
        });
      } catch (error) {
        input.checked = !next;
        toast(errorText(error), true);
      } finally {
        input.disabled = false;
      }
    });

    return h(
      'div',
      { class: 'settings-row' },
      h(
        'div',
        { class: 'settings-info' },
        h('div', { class: 'settings-label', text: '启动时包括 Steam 启动参数' }),
        h('div', {
          class: 'settings-value',
          text: '以 Steam 启动时一并附加 Steam 客户端中为该游戏设置的启动选项'
        })
      ),
      h(
        'div',
        { class: 'settings-actions' },
        h(
          'label',
          { class: 'switch', title: '启动时包括 Steam 启动参数' },
          input,
          h('span', { class: 'switch-track' })
        )
      )
    );
  }

  // 控制台日志开关：自动识别配置的加载器，读写对应的 .cfg
  function buildConsoleLogRow(game, profile) {
    const desc = h('div', { class: 'settings-value', text: '正在读取加载器配置…' });
    const input = h('input', { type: 'checkbox', 'aria-label': '显示控制台日志' });
    input.disabled = true;
    // is-settling：异步回填初始状态期间关闭过渡动画，避免页面打开瞬间开关从关滑到开
    const toggle = h('label', {
      class: 'switch is-settling',
      title: '以 Mod 启动时显示加载器控制台窗口'
    }, input, h('span', { class: 'switch-track' }));

    const applyState = (info) => {
      if (!info || !info.supported) {
        input.checked = false;
        input.disabled = true;
        desc.textContent = '未检测到 BepInEx / MelonLoader，安装加载器后可设置';
        desc.classList.add('is-empty');
        desc.removeAttribute('title');
        return;
      }

      input.checked = Boolean(info.enabled);
      input.disabled = false;
      desc.classList.toggle('is-empty', !info.fileExists);
      desc.textContent = `${info.loaderName} · ${
        info.fileExists ? info.relativePath : `${info.relativePath}（首次启动后生成）`
      }`;
      desc.title = info.path || '';
      // 等浏览器以无过渡样式提交回填的状态后，再恢复开关的过渡动画
      requestAnimationFrame(() => {
        requestAnimationFrame(() => toggle.classList.remove('is-settling'));
      });
    };

    input.addEventListener('change', async () => {
      const next = input.checked;
      input.disabled = true;
      try {
        const info = await api.game.setConsoleEnabled(game.identifier, profile.id, next);
        applyState(info);
      } catch (error) {
        input.checked = !next;
        input.disabled = false;
        toast(errorText(error), true);
      }
    });

    api.game
      .consoleState(game.identifier, profile.id)
      .then(applyState)
      .catch((error) => {
        desc.textContent = '读取加载器配置失败';
        desc.title = errorText(error);
      });

    return h(
      'div',
      { class: 'settings-row' },
      h(
        'div',
        { class: 'settings-info' },
        h('div', { class: 'settings-label', text: '控制台日志' }),
        desc
      ),
      h('div', { class: 'settings-actions' }, toggle)
    );
  }

  // 启动选项：游戏启动参数与 Mod 启动参数命令合并在同一弹窗编辑
  async function promptLaunchOptions(game) {
    const currentArgs = String((state.settings.launchArgs || {})[game.identifier] || '');
    const currentModArgs = String((state.settings.modLaunchArgs || {})[game.identifier] || '');

    let defaultTemplate = '';
    let preloaderPath = '';

    try {
      const [template, preloader] = await Promise.all([
        api.game.modLaunchArgsDefault(game.identifier, state.profileId).catch(() => ''),
        state.profileId
          ? api.game.preloaderPath(game.identifier, state.profileId).catch(() => null)
          : Promise.resolve(null)
      ]);
      defaultTemplate = String(template || '');
      preloaderPath = String(preloader || '');
    } catch {
      // 读取默认命令失败时仍可查看已保存的值
    }

    // 展示用命令：把 {preloader} 占位符替换为当前配置的真实预加载器路径
    const resolvePreloader = (template) =>
      preloaderPath ? template.replace(/\{preloader\}/gi, preloaderPath) : template;

    const argsInput = h('textarea', {
      class: 'launch-args-input',
      rows: '3',
      placeholder: '例如 -windowed -screen-width 1920 -screen-height 1080',
      spellcheck: 'false'
    });
    argsInput.value = currentArgs;

    // Mod 启动参数命令仅用于展示和复制，不在这里编辑
    const modArgsInput = h('textarea', {
      class: 'launch-args-input',
      rows: '4',
      spellcheck: 'false',
      readonly: true
    });
    modArgsInput.value = resolvePreloader(currentModArgs || defaultTemplate);

    const overlay = h(
      'div',
      {
        class: 'modal-overlay',
        onmousedown: (event) => {
          if (event.target === overlay) close();
        }
      },
      h(
        'div',
        { class: 'modal launch-args-modal launch-options-modal' },
        h('h2', { text: '启动选项' }),
        h('div', { class: 'field-label launch-options-label', text: '启动参数' }),
        argsInput,
        h('p', {
          class: 'launch-args-hint',
          text: '每次启动该游戏（以 Mod 启动或启动原版）都会附加这些参数，多个参数用空格分隔。'
        }),
        h('div', { class: 'field-label launch-options-label', text: 'Mod 启动参数命令' }),
        modArgsInput,
        h(
          'div',
          { class: 'modal-actions' },
          h(
            'div',
            { class: 'modal-actions-tools' },
            h(
              'button',
              {
                type: 'button',
                class: 'btn small',
                onclick: async () => {
                  try {
                    await api.app.copyText(modArgsInput.value);
                    toast('已复制到剪贴板');
                  } catch (error) {
                    toast(errorText(error), true);
                  }
                }
              },
              icon('copy', 'icon-sm'),
              '复制'
            )
          ),
          h('button', { type: 'button', class: 'btn', onclick: () => close() }, '取消'),
          h('button', { type: 'button', class: 'btn primary', onclick: () => save() }, '保存')
        )
      )
    );

    const onKeyDown = (event) => {
      if (event.key === 'Escape') close();
    };

    function close() {
      document.removeEventListener('keydown', onKeyDown);
      overlay.remove();
    }

    async function save() {
      const argsValue = argsInput.value.trim();

      try {
        const settings = await api.settings.update({
          launchArgs: { [game.identifier]: argsValue || null }
        });
        state.settings = settings;
        close();
        render();
      } catch (error) {
        toast(errorText(error), true);
      }
    }

    els.modalRoot.append(overlay);
    document.addEventListener('keydown', onKeyDown);
    argsInput.focus();
  }

  function openIgnoredUpdates(profile) {
    const game = state.gameSlug;
    if (!game) return;

    let query = '';
    const selected = new Set();
    let visibleKeys = [];
    const boxes = new Map();

    const body = h('div', { class: 'ignored-list' });

    const searchInput = h('input', {
      type: 'text',
      class: 'browser-input',
      placeholder: '搜索已忽略的模组…',
      autocomplete: 'off',
      spellcheck: 'false',
      oninput: (event) => {
        query = event.target.value;
        rebuild();
      },
      onkeydown: (event) => {
        if (event.key !== 'Escape') return;
        event.stopPropagation();
        event.target.value = '';
        query = '';
        rebuild();
      }
    });

    const countLabel = h('span', { class: 'update-summary' });
    const restoreButton = h(
      'button',
      {
        type: 'button',
        class: 'btn primary',
        disabled: true,
        onclick: () => restoreSelected()
      },
      '恢复选中'
    );
    const master = h('input', { type: 'checkbox', 'aria-label': '全选已忽略的模组' });

    const syncSummary = () => {
      const count = visibleKeys.filter((key) => selected.has(key)).length;
      countLabel.textContent = `已选择 ${count} / ${visibleKeys.length} 个`;
      master.disabled = visibleKeys.length === 0;
      master.checked = visibleKeys.length > 0 && count === visibleKeys.length;
      master.indeterminate = count > 0 && count < visibleKeys.length;
      restoreButton.disabled = selected.size === 0;
      restoreButton.textContent = selected.size > 0 ? `恢复选中（${selected.size}）` : '恢复选中';
    };

    master.addEventListener('change', () => {
      for (const key of visibleKeys) {
        if (master.checked) selected.add(key);
        else selected.delete(key);
        const box = boxes.get(key);
        if (box) box.checked = master.checked;
      }
      syncSummary();
    });

    async function restoreSelected() {
      if (selected.size === 0) return;

      const current = ignoredUpdatesFor(game, profile.id);
      const remaining = current.filter((key) => !selected.has(key));
      const removed = current.length - remaining.length;
      if (removed === 0) return;

      const ok = await updateIgnoredUpdates(game, profile.id, remaining);
      if (!ok) return;

      selected.clear();
      rebuild();
      render();
    }

    const rebuild = () => {
      const list = ignoredUpdatesFor(game, profile.id);
      const byKey = new Map(
        profile.mods.map((mod) => [String(mod.key || '').toLowerCase(), mod])
      );
      const keyword = query.trim().toLowerCase();
      const deprecatedFlags = [];

      boxes.clear();
      body.replaceChildren();

      if (list.length === 0) {
        visibleKeys = [];
        body.append(
          h('div', {
            class: 'ignored-empty',
            text: '没有忽略任何更新。在模组列表的更新提示里点「忽略」会出现在这里。'
          })
        );
        syncSummary();
        return;
      }

      visibleKeys = list.filter((key) => {
        if (!keyword) return true;
        const mod = byKey.get(String(key).toLowerCase());
        const name = mod ? mod.name : key;
        return `${name} ${key}`.toLowerCase().includes(keyword);
      });

      if (visibleKeys.length === 0) {
        body.append(h('div', { class: 'ignored-empty', text: '没有找到匹配的模组。' }));
        syncSummary();
        return;
      }

      for (const key of visibleKeys) {
        const mod = byKey.get(String(key).toLowerCase());
        const name = mod ? mod.name : key;
        const displayMod = mod || { key, name, icon: null };
        const deprecatedFlag = h('span', { class: 'mod-flag is-hidden', text: '已弃用' });
        deprecatedFlags.push({ key, flag: deprecatedFlag });

        const box = h('input', { type: 'checkbox', 'aria-label': `恢复 ${name}` });
        box.checked = selected.has(key);
        box.addEventListener('change', () => {
          if (box.checked) selected.add(key);
          else selected.delete(key);
          syncSummary();
        });
        boxes.set(key, box);

        body.append(
          h(
            'div',
            { class: 'ignored-row' },
            box,
            buildInstalledModIcon(displayMod, 'ignored-icon'),
            h(
              'div',
              { class: 'ignored-info' },
              h(
                'div',
                { class: 'ignored-name-line' },
                h('span', { class: 'ignored-name', text: name }),
                deprecatedFlag
              ),
              h('span', { class: 'ignored-key', text: key })
            )
          )
        );
      }

      remotePackagesForGame().then((map) => {
        for (const item of deprecatedFlags) {
          if (!item.flag.isConnected) continue;
          const pkg = map.get(String(item.key).toLowerCase());
          if (pkg && pkg.deprecated) item.flag.classList.remove('is-hidden');
        }
      });

      syncSummary();
    };

    const overlay = h(
      'div',
      {
        class: 'modal-overlay',
        onmousedown: (event) => {
          if (event.target === overlay) close();
        }
      },
      h(
        'div',
        { class: 'modal ignored-updates-modal' },
        h('h2', { text: '已忽略的更新' }),
        h('p', {
          class: 'ignored-hint',
          text: '这些 Mod 不会出现在更新提示里，勾选后点「恢复选中」重新参与更新检查。'
        }),
        h('div', { class: 'browser-search ignored-search' }, icon('search', 'icon-sm'), searchInput),
        h(
          'div',
          { class: 'update-head' },
          h('label', { class: 'update-master' }, master, h('span', { text: '全选' })),
          countLabel
        ),
        body,
        h(
          'div',
          { class: 'modal-actions' },
          restoreButton,
          h('button', { type: 'button', class: 'btn', onclick: () => close() }, '关闭')
        )
      )
    );

    const onKeyDown = (event) => {
      if (event.key === 'Escape') close();
    };

    function close() {
      document.removeEventListener('keydown', onKeyDown);
      overlay.remove();
    }

    els.modalRoot.append(overlay);
    document.addEventListener('keydown', onKeyDown);
    rebuild();
  }

  async function exportProfile() {
    if (!state.gameSlug || !state.profileId) return;
    return exportProfileFor(state.gameSlug, state.profileId);
  }

  async function exportProfileFor(game, profileId) {
    try {
      const result = await api.profiles.exportProfile(game, profileId);
      if (result && result.path) toast('配置已导出');
    } catch (error) {
      toast(errorText(error), true);
    }
  }

  function isActiveUpload(task) {
    return Boolean(task && (task.status === 'preparing' || task.status === 'uploading'));
  }

  // 主进程推送的上传进度：同步到标题栏提示和当前打开的分享码弹窗
  function handleUploadUpdate(task) {
    if (!task || !task.id) return;

    state.upload = task.status === 'cancelled' ? null : task;
    renderUploadIndicator();

    if (activeProfileCodeModal && activeProfileCodeModal.id === task.id) {
      activeProfileCodeModal.update(task);
    }

    if (
      task.status === 'done' &&
      (!activeProfileCodeModal || activeProfileCodeModal.id !== task.id)
    ) {
      toast('分享码已生成，点击标题栏上传图标查看');
    }
  }

  function renderUploadIndicator() {
    const task = state.upload;
    if (!task || task.status === 'cancelled') {
      els.uploadButton.classList.add('is-hidden');
      return;
    }

    const target = [task.gameName, task.profileName].filter(Boolean).join(' · ');
    const percent = Math.round((task.progress || 0) * 100);
    let label = task.status === 'preparing' ? '打包' : `${percent}%`;
    let title = task.status === 'preparing' ? '正在打包配置' : `正在上传配置（${percent}%）`;

    if (task.status === 'done') {
      label = '分享码';
      title = target ? `分享码已生成：${target}` : '分享码已生成，点击查看';
    } else if (task.status === 'error') {
      label = '失败';
      title = target ? `上传失败：${target}` : '配置上传失败，点击查看';
    } else if (target) {
      title =
        task.status === 'preparing'
          ? `正在打包：${target}`
          : `正在上传：${target}（${percent}%）`;
    }

    els.uploadButton.classList.remove('is-hidden', 'is-done', 'is-error');
    if (task.status === 'done') els.uploadButton.classList.add('is-done');
    if (task.status === 'error') els.uploadButton.classList.add('is-error');
    els.uploadLabel.textContent = label;
    els.uploadButton.title = title;
    els.uploadButton.setAttribute('aria-label', title);
  }

  // 导出分享码：后台上传，弹窗只负责展示进度 / 结果。
  // 关闭弹窗不会中断上传，标题栏会保留独立的上传提示。
  function openProfileCodeModal(taskOverride) {
    const game = taskOverride ? taskOverride.game : state.gameSlug;
    const profileId = taskOverride ? taskOverride.profileId : state.profileId;
    if (!game || !profileId) return;

    if (
      !taskOverride &&
      isActiveUpload(state.upload) &&
      (state.upload.game !== game || state.upload.profileId !== profileId)
    ) {
      toast('已有配置正在上传，请点击标题栏的上传图标查看');
      return;
    }

    let task = taskOverride || null;
    if (
      !task &&
      isActiveUpload(state.upload) &&
      state.upload.game === game &&
      state.upload.profileId === profileId
    ) {
      task = state.upload;
    }

    let closed = false;
    let viewKey = '';
    let blockOutsideClose = false;
    let progressFill = null;
    let progressText = null;
    let busyHint = null;

    const targetGame = findGame(game);
    const targetProfile = profileById(profileId);
    const fallbackTarget = [
      targetGame ? gameDisplayName(targetGame) : game,
      targetProfile ? targetProfile.name : ''
    ]
      .filter(Boolean)
      .join(' · ');

    function targetLabel(current) {
      if (current && (current.gameName || current.profileName)) {
        return [current.gameName || current.game, current.profileName || '']
          .filter(Boolean)
          .join(' · ');
      }
      return fallbackTarget;
    }

    function targetLine(current, options) {
      const label = targetLabel(current);
      if (!label) return null;
      const showOpen = !options || options.open !== false;
      return h(
        'div',
        { class: 'upload-target' },
        h('span', { class: 'upload-target-name', text: label, title: label }),
        showOpen
          ? h('button', { type: 'button', class: 'ghost-inline', onclick: openTarget }, '打开配置')
          : null
      );
    }

    async function openTarget() {
      const nextGame = (task && task.game) || game;
      const nextProfileId = (task && task.profileId) || profileId;
      close();
      try {
        await openGame(nextGame);
        if (state.gameSlug !== nextGame) return;
        if (!profileById(nextProfileId)) {
          toast('该配置已不存在', true);
          return;
        }
        enterProfile(nextProfileId);
        setSection('settings');
      } catch (error) {
        toast(`打开配置失败：${errorText(error)}`, true);
      }
    }

    const body = h('div', { class: 'modal import-source-modal' });
    const overlay = h(
      'div',
      {
        class: 'modal-overlay',
        onmousedown: (event) => {
          if (event.target !== overlay || blockOutsideClose) return;
          close();
        }
      },
      body
    );

    const onKeyDown = (event) => {
      if (event.key === 'Escape') close();
    };

    function close() {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKeyDown);
      overlay.remove();
      activeProfileCodeModal = null;

      // 上传中关闭只隐藏弹窗；已经出结果时关闭视为用户处理完毕，收掉标题栏提示
      if (
        task &&
        task.id &&
        state.upload &&
        task.id === state.upload.id &&
        (task.status === 'done' || task.status === 'error')
      ) {
        state.upload = null;
        renderUploadIndicator();
      }
    }

    async function startUpload() {
      try {
        const started = await api.profiles.startProfileCodeUpload(game, profileId);
        state.upload = started;
        renderUploadIndicator();
        if (closed) return;

        task = started;
        if (activeProfileCodeModal) activeProfileCodeModal.id = started.id;
        render();
      } catch (error) {
        if (closed) return;
        task = {
          id: '',
          game,
          profileId,
          status: 'error',
          progress: 0,
          code: '',
          error: errorText(error)
        };
        render();
      }
    }

    async function cancelUpload() {
      const id = task && task.id;
      if (id) {
        try {
          await api.profiles.cancelProfileCodeUpload(id);
        } catch {
          // 取消失败也按取消处理，避免弹窗卡在上传中
        }
      }
      state.upload = null;
      task = null;
      renderUploadIndicator();
      close();
    }

    async function copyCode(code) {
      try {
        await api.app.copyText(code);
        toast('分享码已复制');
      } catch {
        toast('复制失败，请手动选择复制', true);
      }
    }

    function render() {
      const key = !task
        ? 'intro'
        : task.status === 'preparing' || task.status === 'uploading'
          ? 'busy'
          : task.status;

      if (key === viewKey) {
        if (key === 'busy') updateBusy(task);
        return;
      }
      viewKey = key;
      // 分享码已经生成时禁止点空白关闭，避免误触后丢掉刚生成的码
      blockOutsideClose = key === 'done';
      body.textContent = '';

      if (key === 'intro') {
        body.append(
          h('h2', { text: '导出分享码' }),
          targetLine(null, { open: false }),
          h('p', {
            class: 'import-source-hint',
            text: '会把当前配置的 Mod 清单和配置文件上传到 Thunderstore，并生成一段可分享的短码。'
          }),
          h('p', {
            class: 'import-source-hint',
            text: '配置文件可能包含服务器地址、密钥等隐私内容，分享前请确认。'
          }),
          h(
            'div',
            { class: 'modal-actions' },
            h('button', { type: 'button', class: 'btn primary', onclick: startUpload }, '生成分享码'),
            h('button', { type: 'button', class: 'btn', onclick: close }, '取消')
          )
        );
        return;
      }

      if (key === 'busy') {
        progressFill = h('span', { class: 'upload-progress-fill' });
        progressText = h('span', { class: 'upload-progress-value' });
        busyHint = h('p', { class: 'import-source-hint' });
        body.append(
          h('h2', { text: '正在生成分享码' }),
          targetLine(task),
          busyHint,
          h('div', { class: 'upload-progress' }, progressFill),
          h('div', { class: 'upload-progress-meta' }, progressText),
          h('p', {
            class: 'import-source-hint',
            text: '可以关闭窗口，上传会在后台继续；完成后点击标题栏的上传图标查看。'
          }),
          h(
            'div',
            { class: 'modal-actions' },
            h('button', { type: 'button', class: 'btn primary', onclick: close }, '后台运行'),
            h('button', { type: 'button', class: 'btn', onclick: cancelUpload }, '取消上传')
          )
        );
        updateBusy(task);
        return;
      }

      if (key === 'done') {
        const code = task.code;
        body.append(
          h('h2', { text: '分享码已生成' }),
          targetLine(task),
          h('p', {
            class: 'import-source-desc',
            text: '把下面的代码发给朋友，对方在「导入配置」里粘贴即可还原 Mod 清单和配置文件。'
          }),
          h(
            'div',
            { class: 'field' },
            h('label', { text: '分享码' }),
            h('input', {
              type: 'text',
              readonly: true,
              value: code,
              onfocus: (event) => event.target.select()
            })
          ),
          h('p', {
            class: 'import-source-hint',
            text: '分享码由 Thunderstore 托管，可能会过期；失效后重新生成即可。'
          }),
          h(
            'div',
            { class: 'modal-actions' },
            h(
              'button',
              { type: 'button', class: 'btn', onclick: () => copyCode(code) },
              icon('copy', 'icon-sm'),
              '复制'
            ),
            h('button', { type: 'button', class: 'btn primary', onclick: close }, '完成')
          )
        );
        // 与 r2modman 一致：生成后直接放进剪贴板
        copyCode(code);
        return;
      }

      if (key === 'error') {
        body.append(
          h('h2', { text: '生成分享码失败' }),
          targetLine(task),
          h('p', { class: 'import-source-hint is-error', text: task.error || '上传配置失败' }),
          h(
            'div',
            { class: 'modal-actions' },
            h(
              'button',
              {
                type: 'button',
                class: 'btn',
                onclick: () => {
                  close();
                  exportProfileFor(game, profileId);
                }
              },
              '改为导出 .r2z'
            ),
            h('button', { type: 'button', class: 'btn primary', onclick: startUpload }, '重试'),
            h('button', { type: 'button', class: 'btn', onclick: close }, '关闭')
          )
        );
        return;
      }

      close();
    }

    function updateBusy(current) {
      const percent = Math.round((current.progress || 0) * 100);
      if (progressFill) progressFill.style.width = `${percent}%`;
      if (progressText) progressText.textContent = `${percent}%`;
      if (busyHint) {
        busyHint.textContent =
          current.status === 'preparing' ? '正在打包配置…' : '正在上传到 Thunderstore…';
      }
    }

    activeProfileCodeModal = {
      id: task ? task.id : null,
      update: (next) => {
        if (next) task = next;
        render();
      }
    };

    els.modalRoot.append(overlay);
    document.addEventListener('keydown', onKeyDown);
    render();
  }

  async function importLocalMod() {
    if (!state.gameSlug || !state.profileId) return;

    try {
      const picked = await api.profiles.chooseModArchive();
      if (!picked) return;

      const metadata = await promptLocalModMetadata(picked);
      if (!metadata) return;

      const task = await api.profiles.importLocalMod(
        state.gameSlug,
        state.profileId,
        picked.path,
        metadata
      );

      if (!state.downloads.some((item) => item.id === task.id)) {
        state.downloads = [task, ...state.downloads];
      }
      onDownloadsUpdated();
      openDownloadUi(task.id);
    } catch (error) {
      toast(errorText(error), true);
    }
  }

  function promptLocalModMetadata(suggested) {
    return new Promise((resolve) => {
      let settled = false;
      const hint = suggested || {};
      const nameInput = h('input', {
        type: 'text',
        value: hint.name || '',
        placeholder: '例如 MyLocalMod',
        autocomplete: 'off',
        spellcheck: 'false'
      });
      const authorInput = h('input', {
        type: 'text',
        value: hint.author || '',
        placeholder: '例如 LocalAuthor',
        autocomplete: 'off',
        spellcheck: 'false'
      });
      const versionInput = h('input', {
        type: 'text',
        value: hint.version || '1.0.0',
        autocomplete: 'off',
        spellcheck: 'false'
      });

      const finish = (value) => {
        if (settled) return;
        settled = true;
        document.removeEventListener('keydown', onKeyDown);
        overlay.remove();
        resolve(value);
      };

      const form = h(
        'form',
        {
          class: 'modal local-mod-modal',
          onsubmit: (event) => {
            event.preventDefault();
            const name = nameInput.value.trim();
            const author = authorInput.value.trim();
            const version = versionInput.value.trim();

            if (!name) {
              nameInput.focus();
              return;
            }
            if (!author) {
              authorInput.focus();
              return;
            }
            if (!/^\d+(\.\d+){0,3}([+-][0-9A-Za-z.-]+)?$/.test(version)) {
              toast('版本号格式无效，例如 1.0.0', true);
              versionInput.focus();
              return;
            }

            finish({ name, author, version });
          }
        },
        h('h2', { text: '导入本地 Mod' }),
        h('p', { text: '填写 Mod 信息，压缩包会解压到当前配置目录。' }),
        h('div', { class: 'field' }, h('label', { text: 'Mod 名称' }), nameInput),
        h('div', { class: 'field' }, h('label', { text: '作者名称' }), authorInput),
        h('div', { class: 'field' }, h('label', { text: '版本号' }), versionInput),
        h(
          'div',
          { class: 'modal-actions' },
          h('button', { type: 'button', class: 'btn', onclick: () => finish(null) }, '取消'),
          h('button', { type: 'submit', class: 'btn primary' }, '导入')
        )
      );

      // 不响应点击遮罩关闭：填写 Mod 信息时误点窗口外会丢掉已输入的内容
      const overlay = h('div', { class: 'modal-overlay' }, form);

      const onKeyDown = (event) => {
        if (event.key === 'Escape') finish(null);
      };

      els.modalRoot.append(overlay);
      document.addEventListener('keydown', onKeyDown);
      setTimeout(() => nameInput.focus(), 30);
    });
  }

  /* ---------- Config files ---------- */

  function buildConfigPanel() {
    if (configEditor) {
      if (
        configEditor.game === state.gameSlug &&
        configEditor.profileId === state.profileId
      ) {
        return buildConfigEditorPanel();
      }
      configEditor = null;
    }

    const configs = state.configs;
    // 计数元素要能被搜索就地更新，先保留引用
    const countEl = h('span', {
      class: 'content-count',
      text: configs.loading && !configs.loaded ? '加载中' : `${configs.files.length} 个`
    });

    const head = h(
      'div',
      { class: 'content-head' },
      h('h2', { text: '配置文件' }),
      countEl,
      h('span', { class: 'spacer' }),
      h(
        'button',
        {
          type: 'button',
          class: 'btn small icon-only',
          title: '刷新',
          onclick: () => {
            prepareConfigs(true);
            render();
          }
        },
        icon('refresh', 'icon-sm')
      )
    );

    const panel = h('section', { class: 'panel content-panel page-panel config-panel' }, head);

    if (configs.loading && !configs.loaded) {
      panel.append(
        h(
          'div',
          { class: 'page-body' },
          h(
            'div',
            { class: 'browser-state' },
            h('span', { class: 'loading-ring' }),
            h('p', { text: '正在读取配置文件…' })
          )
        )
      );
      return panel;
    }

    if (configs.error) {
      panel.append(
        h(
          'div',
          { class: 'page-body' },
          h(
            'div',
            { class: 'browser-state' },
            h('p', { text: '配置文件读取失败' }),
            h('span', { text: configs.error }),
            h(
              'button',
              {
                type: 'button',
                class: 'btn small',
                onclick: () => {
                  prepareConfigs(true);
                  render();
                }
              },
              '重试'
            )
          )
        )
      );
      return panel;
    }

    if (configs.files.length === 0) {
      panel.append(
        h(
          'div',
          { class: 'page-body' },
          h(
            'div',
            { class: 'content-empty' },
            h('p', { text: '还没有 .cfg 配置文件' }),
            h('span', { text: '安装带配置文件的 Mod 后会显示在这里。' })
          )
        )
      );
      return panel;
    }

    const searchInput = h('input', {
      type: 'text',
      class: 'browser-input',
      placeholder: '搜索配置文件…',
      autocomplete: 'off',
      spellcheck: 'false',
      value: configsView.query,
      oninput: (event) => {
        configsView.query = event.target.value;
        applyConfigsFilter(countEl, list);
      },
      onkeydown: (event) => {
        if (event.key === 'Escape') {
          event.target.value = '';
          configsView.query = '';
          applyConfigsFilter(countEl, list);
        }
      }
    });

    const body = h('div', { class: 'page-body' });
    panel.append(
      h(
        'div',
        { class: 'page-toolbar' },
        h('div', { class: 'browser-search' }, icon('search', 'icon-sm'), searchInput)
      ),
      body
    );

    const list = h('div', { class: 'config-list' });
    for (const file of configs.files) {
      list.append(
        h(
          'div',
          {
            class: 'config-row',
            // 文件名和相对路径都参与搜索，方便按目录定位
            dataset: { search: `${file.name} ${file.path}`.toLowerCase() }
          },
          h(
            'div',
            { class: 'config-row-info' },
            h('div', { class: 'config-row-name', text: file.name }),
            h('div', { class: 'config-row-path', text: file.path }),
            h('div', {
              class: 'config-row-meta',
              text: `${formatBytes(file.size)} · ${formatDateTime(file.modifiedAt)}`
            })
          ),
          h(
            'div',
            { class: 'config-row-actions' },
            h(
              'button',
              { type: 'button', class: 'btn small', onclick: () => openConfigEditor(file) },
              icon('config', 'icon-sm'),
              '编辑'
            ),
            h(
              'button',
              {
                type: 'button',
                class: 'btn small icon-only',
                title: '用默认程序打开',
                'aria-label': '用默认程序打开',
                onclick: () => openConfigExternal(file)
              },
              icon('external', 'icon-sm')
            ),
            h(
              'button',
              {
                type: 'button',
                class: 'btn small icon-only',
                title: '在文件夹中显示',
                'aria-label': '在文件夹中显示',
                onclick: () => revealConfigExternal(file)
              },
              icon('reveal', 'icon-sm')
            )
          )
        )
      );
    }
    body.append(list);
    body.append(
      h('div', {
        class: 'mods-no-results is-hidden',
        id: 'configs-no-results',
        text: '没有找到匹配的配置文件。'
      })
    );
    // 切回来时沿用上次的搜索词，直接显示过滤后的结果
    applyConfigsFilter(countEl, list);
    return panel;
  }

  function applyConfigsFilter(countEl, list) {
    const query = configsView.query.trim().toLowerCase();
    let visible = 0;

    for (const row of list.querySelectorAll('.config-row')) {
      const match = !query || String(row.dataset.search || '').includes(query);
      row.classList.toggle('is-hidden', !match);
      if (match) visible += 1;
    }

    const empty = document.getElementById('configs-no-results');
    if (empty) empty.classList.toggle('is-hidden', !query || visible > 0);

    if (countEl) {
      countEl.textContent = query
        ? `${visible} 个`
        : `${(state.configs.files || []).length} 个`;
    }
  }

  async function openConfigExternal(file) {
    try {
      await api.configs.open(state.gameSlug, state.profileId, file.path);
    } catch (error) {
      toast(errorText(error), true);
    }
  }

  async function revealConfigExternal(file) {
    try {
      await api.configs.reveal(state.gameSlug, state.profileId, file.path);
    } catch (error) {
      toast(errorText(error), true);
    }
  }

  async function openConfigEditor(file) {
    const game = state.gameSlug;
    const profileId = state.profileId;
    if (!game || !profileId) return;

    configEditor = {
      game,
      profileId,
      name: file.name,
      path: file.path,
      items: [],
      query: '',
      loading: true,
      error: null,
      saving: false
    };
    const tab = currentTab();
    if (tab) tab.editor = configEditor;
    render();

    try {
      const data = await api.configs.read(game, profileId, file.path);
      if (
        !configEditor ||
        configEditor.game !== game ||
        configEditor.profileId !== profileId ||
        configEditor.path !== file.path
      ) {
        return;
      }
      configEditor.items = parseConfigItems(data.content);
      configEditor.loading = false;
    } catch (error) {
      if (!configEditor) return;
      configEditor.loading = false;
      configEditor.error = errorText(error);
    }

    render();
  }

  function closeConfigEditor() {
    if (!configEditor) return;
    const tab = currentTab();
    if (tab) tab.editor = null;
    configEditor = null;
    render();
  }

  async function saveConfigEditor() {
    if (!configEditor || configEditor.loading || configEditor.error || configEditor.saving) {
      return;
    }

    const editor = configEditor;
    editor.saving = true;
    render();

    try {
      const content = serializeConfigItems(editor.items);
      await api.configs.write(editor.game, editor.profileId, editor.path, content);
      const tab = currentTab();
      if (tab) tab.editor = null;
      configEditor = null;
      prepareConfigs(true);
      render();
    } catch (error) {
      editor.saving = false;
      toast(errorText(error), true);
      render();
    }
  }

  function buildConfigEditorPanel() {
    const editor = configEditor;
    const head = h(
      'div',
      { class: 'config-editor-head' },
      h('h2', { text: editor.name }),
      h('p', { text: editor.path })
    );

    const body = h('div', { class: 'config-editor-body' });
    const entryGroups = [];

    const searchInput = h('input', {
      type: 'text',
      class: 'browser-input',
      placeholder: '搜索配置项或说明…',
      'aria-label': '搜索配置项',
      autocomplete: 'off',
      spellcheck: 'false',
      value: editor.query || '',
      disabled: Boolean(editor.loading || editor.error),
      oninput: (event) => {
        editor.query = event.target.value;
        applyConfigEntryFilter();
      },
      onkeydown: (event) => {
        if (event.key === 'Escape') {
          event.target.value = '';
          editor.query = '';
          applyConfigEntryFilter();
        }
      }
    });

    const toolbar = h(
      'div',
      { class: 'browser-search-row config-editor-toolbar' },
      h('div', { class: 'browser-search' }, icon('search', 'icon-sm'), searchInput)
    );

    const noResults = h('div', {
      class: 'mods-no-results is-hidden',
      text: '没有找到匹配的配置项。'
    });

    if (editor.loading) {
      body.append(
        h(
          'div',
          { class: 'browser-state' },
          h('span', { class: 'loading-ring' }),
          h('p', { text: '正在读取配置文件…' })
        )
      );
    } else if (editor.error) {
      body.append(
        h(
          'div',
          { class: 'browser-state' },
          h('p', { text: '配置文件读取失败' }),
          h('span', { text: editor.error })
        )
      );
    } else {
      const groups = groupConfigItems(editor.items);
      let entryCount = 0;

      for (const group of groups) {
        const title = group.name
          ? h('h3', { class: 'config-section-title', text: group.name })
          : null;
        if (title) body.append(title);

        const entries = [];
        for (const entry of group.entries) {
          entryCount += 1;
          // 分组名、键、值和说明都参与搜索
          const search = [group.name, entry.item.key, entry.item.value, entry.comments]
            .join(' ')
            .toLowerCase();
          const row = h(
            'div',
            { class: 'config-entry', dataset: { search } },
            h(
              'div',
              { class: 'config-entry-info' },
              h('div', { class: 'config-key', text: entry.item.key }),
              entry.comments ? h('div', { class: 'config-help', text: entry.comments }) : null
            ),
            h(
              'div',
              { class: 'config-entry-control' },
              buildConfigControl(entry.item, entry.acceptableValues)
            )
          );
          body.append(row);
          entries.push(row);
        }

        entryGroups.push({
          title,
          entries,
          name: String(group.name || '').toLowerCase()
        });
      }

      if (entryCount === 0) {
        body.append(
          h(
            'div',
            { class: 'content-empty' },
            h('p', { text: '没有可编辑的配置项' }),
            h('span', { text: '该文件只包含注释或无法识别的行。' })
          )
        );
      } else {
        body.append(noResults);
      }
    }

    function applyConfigEntryFilter() {
      const query = String(editor.query || '').trim().toLowerCase();
      let visible = 0;

      for (const group of entryGroups) {
        const sectionMatch = Boolean(query) && group.name.includes(query);
        let groupVisible = 0;

        for (const row of group.entries) {
          const match =
            !query || sectionMatch || String(row.dataset.search || '').includes(query);
          row.classList.toggle('is-hidden', !match);
          if (match) groupVisible += 1;
        }

        if (group.title) {
          group.title.classList.toggle('is-hidden', Boolean(query) && groupVisible === 0);
        }
        visible += groupVisible;
      }

      noResults.classList.toggle('is-hidden', !query || visible > 0);
    }

    applyConfigEntryFilter();

    const footer = h(
      'div',
      { class: 'config-editor-footer' },
      h(
        'button',
        { type: 'button', class: 'btn', onclick: () => closeConfigEditor() },
        '取消'
      ),
      h(
        'button',
        {
          type: 'button',
          class: 'btn primary',
          disabled: Boolean(editor.loading || editor.error || editor.saving),
          onclick: () => saveConfigEditor()
        },
        editor.saving ? '保存中…' : '保存'
      )
    );

    return h(
      'section',
      { class: 'panel content-panel config-editor-panel' },
      head,
      toolbar,
      body,
      footer
    );
  }

  function parseConfigItems(content) {
    const lines = String(content).split(/\r?\n/);
    const items = [];
    let section = '';

    for (const line of lines) {
      const sectionMatch = line.match(/^\s*\[(.+?)\]\s*$/);
      if (sectionMatch) {
        section = sectionMatch[1];
        items.push({ type: 'section', name: section, raw: line });
        continue;
      }

      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith(';')) {
        items.push({ type: 'raw', text: line });
        continue;
      }

      const equalsIndex = line.indexOf('=');
      if (equalsIndex > 0) {
        const key = line.slice(0, equalsIndex).trim();
        if (key) {
          items.push({
            type: 'entry',
            section,
            key,
            value: line.slice(equalsIndex + 1).trim(),
            raw: line
          });
          continue;
        }
      }

      items.push({ type: 'raw', text: line });
    }

    return items;
  }

  function groupConfigItems(items) {
    const groups = [];
    let current = { name: '', entries: [] };
    let pendingComments = [];
    groups.push(current);

    for (const item of items) {
      if (item.type === 'section') {
        if (current.entries.length > 0 || current.name) {
          current = { name: item.name, entries: [] };
          groups.push(current);
        } else {
          current.name = item.name;
        }
        pendingComments = [];
        continue;
      }

      if (item.type === 'entry') {
        current.entries.push({
          item,
          comments: pendingComments.join('\n'),
          acceptableValues: parseAcceptableValues(pendingComments)
        });
        pendingComments = [];
        continue;
      }

      const trimmed = item.text.trim();
      if (trimmed.startsWith('#') || trimmed.startsWith(';')) {
        pendingComments.push(trimmed.replace(/^[#;]+\s?/, ''));
      }
    }

    return groups.filter((group) => group.name || group.entries.length > 0);
  }

  // BepInEx ConfigurationManager 生成的注释里会带「Acceptable values: a, b, c」。
  // 纯数值范围（0 - 100 / [0, 100]）不是候选项，不能拆成下拉框。
  function parseAcceptableValues(comments) {
    for (const comment of comments || []) {
      const match = String(comment).match(/^acceptable values?\s*:\s*(.*)$/i);
      if (!match) continue;

      const text = match[1].trim();
      if (!text) return null;
      if (/^-?\d+(?:\.\d+)?\s*(?:-|~|to)\s*-?\d+(?:\.\d+)?$/i.test(text)) return null;
      if (/^[[(]\s*-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?\s*[\])]$/.test(text)) return null;

      const values = [...new Set(text.split(',').map((value) => value.trim()).filter(Boolean))];
      return values.length > 0 ? values : null;
    }
    return null;
  }

  function configValueKind(value) {
    const text = String(value || '').trim();
    if (/^(true|false)$/i.test(text)) return 'boolean';
    if (/^-?\d+$/.test(text) || /^-?\d*\.\d+$/.test(text)) return 'number';
    if (/^#[0-9a-f]{6}$/i.test(text)) return 'color';
    return 'text';
  }

  function buildConfigControl(item, acceptableValues) {
    const kind = configValueKind(item.value);

    // 有候选值时用下拉框（布尔值仍用开关，更直观）
    if (kind !== 'boolean' && Array.isArray(acceptableValues) && acceptableValues.length > 0) {
      const current = String(item.value || '').trim();
      const options = [...acceptableValues];
      // 当前值不在候选项里时保留它，避免打开编辑器后旧配置被强制改成第一项
      if (!options.includes(current)) options.unshift(current);

      const select = h(
        'select',
        { class: 'config-select', 'aria-label': item.key },
        ...options.map((value) =>
          h('option', { value, text: value === '' ? '（空）' : value })
        )
      );
      select.value = current;
      select.addEventListener('change', () => {
        item.value = select.value;
      });
      return select;
    }

    if (kind === 'boolean') {
      const input = h('input', { type: 'checkbox', 'aria-label': item.key });
      input.checked = /^true$/i.test(item.value.trim());
      input.addEventListener('change', () => {
        item.value = input.checked ? 'true' : 'false';
      });
      return h('label', { class: 'switch' }, input, h('span', { class: 'switch-track' }));
    }

    if (kind === 'number') {
      const input = h('input', { type: 'number', step: 'any', value: item.value.trim() });
      input.addEventListener('input', () => {
        item.value = input.value;
      });
      return input;
    }

    if (kind === 'color') {
      const colorInput = h('input', { type: 'color', value: item.value.trim() });
      const textInput = h('input', { type: 'text', value: item.value.trim() });

      colorInput.addEventListener('input', () => {
        textInput.value = colorInput.value;
        item.value = colorInput.value;
      });
      textInput.addEventListener('input', () => {
        item.value = textInput.value;
        if (/^#[0-9a-f]{6}$/i.test(textInput.value.trim())) {
          colorInput.value = textInput.value.trim();
        }
      });

      return h('div', { class: 'config-color-control' }, colorInput, textInput);
    }

    const input = h('input', { type: 'text', value: item.value });
    input.addEventListener('input', () => {
      item.value = input.value;
    });
    return input;
  }

  function serializeConfigItems(items) {
    return items
      .map((item) => {
        if (item.type === 'entry') return `${item.key} = ${item.value}`;
        if (item.type === 'section') return item.raw;
        return item.text;
      })
      .join('\n');
  }

  function buildDownloadsPanel() {
    const tasks = downloadsForCurrentProfile();
    const count = h('span', {
      class: 'content-count',
      text: `${tasks.length} 个`
    });
    const list = h('div', { class: 'download-list' });
    downloadsView = { list, count };
    renderDownloadsList(list);

    return h(
      'section',
      { class: 'panel content-panel page-panel downloads-panel' },
      h('div', { class: 'content-head' }, h('h2', { text: '下载' }), count),
      list
    );
  }

  // 结构签名：标题/版本/状态/错误/子项状态变化时才需要重建卡片，
  // 高频的进度刷新必须走原地更新，避免销毁重建导致进度条动画重置。
  function downloadStructureKey(task) {
    const steps = task.steps
      .map((step) => `${step.status}:${step.error ? 1 : 0}`)
      .join(',');
    return [task.title, task.version, task.status, task.error ? 1 : 0, steps].join('|');
  }

  function downloadStatusText(task) {
    if (task.status === 'downloading') {
      return task.currentLabel ? `正在处理 ${task.currentLabel}` : '准备中…';
    }
    return downloadStatusLabel(task.status);
  }

  function renderDownloadsList(list) {
    const scrollTop = list.scrollTop;
    const tasks = downloadsForCurrentProfile();
    const cards = new Map();
    for (const card of list.querySelectorAll('.download-card')) {
      cards.set(card.dataset.taskId, card);
    }

    if (tasks.length === 0) {
      list.replaceChildren(
        h(
          'div',
          { class: 'content-empty' },
          h('p', { text: '没有正在下载的内容。' }),
          h('span', { text: '从「下载模组」选择一个 Mod 开始安装。' })
        )
      );
      return;
    }

    const empty = list.querySelector('.content-empty');
    if (empty) empty.remove();

    const currentIds = new Set(tasks.map((task) => task.id));

    // 1. 移除已经不在队列里的卡片
    for (const [id, card] of cards) {
      if (!currentIds.has(id)) card.remove();
    }

    // 2. 局部更新或追加新卡片
    for (const task of tasks) {
      const card = cards.get(task.id);
      if (!card) list.append(buildDownloadCard(task));
      else updateDownloadCard(card, task);
    }

    if (scrollTop > 0) list.scrollTop = scrollTop;
  }

  function updateDownloadCard(card, task, options) {
    // 结构变了（状态切换、出错、子项增减）才重建，否则原地更新保住 transition。
    // options 必须沿用原卡片的设置：下载弹窗里的卡片不显示卡片级操作，重建时不能加回来。
    if (card.dataset.structure !== downloadStructureKey(task)) {
      const next = buildDownloadCard(task, options);
      card.replaceWith(next);
      return next;
    }

    const percent = Math.round((task.progress || 0) * 100);
    const fill = card.querySelector('.progress-track > .progress-fill');
    if (fill) fill.style.width = `${percent}%`;

    const percentText = card.querySelector('.download-percent');
    if (percentText) percentText.textContent = `${percent}%`;

    const statusLine = card.querySelector('.download-status-line');
    if (statusLine) statusLine.textContent = downloadStatusText(task);

    const stepEls = card.querySelectorAll('.download-step');
    task.steps.forEach((step, index) => {
      const stepEl = stepEls[index];
      if (!stepEl) return;
      const operation =
        typeof step.operationProgress === 'number' ? step.operationProgress : step.progress;
      const stepPercent = Math.round((operation || 0) * 100);
      const stepFill = stepEl.querySelector('.progress-fill');
      if (stepFill) stepFill.style.width = `${stepPercent}%`;
      const stepPercentEl = stepEl.querySelector('.download-step-percent');
      if (stepPercentEl) stepPercentEl.textContent = `${stepPercent}%`;
    });

    return card;
  }

  function buildDownloadCard(task, options) {
    // 大进度条：整个任务（含所有子 Mod）的总进度
    const percent = Math.round((task.progress || 0) * 100);
    const fill = h('div', { class: 'progress-fill' });
    fill.style.width = `${percent}%`;
    const showActions = !options || options.showActions !== false;
    const active = ACTIVE_DOWNLOAD_STATES.has(task.status);

    // 卡片底部动作：进行中 → 暂停 / 继续 + 取消；失败 → 重试 + 移除；已取消 → 移除。
    // 实现方法：取消按钮调 downloads:cancel，主进程会中断下载 / 解压并回滚已写入的文件。
    let actions = null;
    if (showActions && active) {
      actions = h(
        'div',
        { class: 'download-actions' },
        task.status === 'paused'
          ? buildDownloadResumeButton(task)
          : PAUSABLE_DOWNLOAD_STATES.has(task.status)
            ? buildDownloadPauseButton(task)
            : null,
        buildDownloadCancelButton(task)
      );
    } else if (showActions && (task.status === 'error' || task.status === 'cancelled')) {
      actions = h(
        'div',
        { class: 'download-actions' },
        task.status === 'error' ? buildDownloadRetryButton(task) : null,
        h(
          'button',
          {
            type: 'button',
            class: 'btn small icon-only',
            title: '移除下载任务',
            'aria-label': '移除下载任务',
            onclick: () => dismissDownload(task.id)
          },
          icon('close', 'icon-sm')
        )
      );
    }

    return h(
      'div',
      {
        class: `download-card download-${task.status}`,
        dataset: { taskId: task.id, structure: downloadStructureKey(task) }
      },
      h(
        'div',
        { class: 'download-card-head' },
        h(
          'div',
          { class: 'download-card-title' },
          h('strong', { text: task.title }),
          task.version ? h('span', { class: 'download-version', text: `v${task.version}` }) : null
        ),
        h('span', { class: 'download-percent', text: `${percent}%`, title: '总进度' })
      ),
      h('div', { class: 'download-status-line', text: downloadStatusText(task) }),
      h('div', { class: 'progress-track', title: '总进度' }, fill),
      buildDownloadSteps(task),
      task.error ? h('div', { class: 'download-error', text: task.error }) : null,
      actions
    );
  }

  // 暂停任务：排队中的直接挂在队列外；正在下载的停在下一个数据块，解压停在下一个文件
  function buildDownloadPauseButton(task) {
    const button = h(
      'button',
      { type: 'button', class: 'btn small', title: '暂停下载，已下载的进度会保留' },
      '暂停'
    );
    button.addEventListener('click', async (event) => {
      event.stopPropagation();
      button.disabled = true;
      button.textContent = '暂停中…';
      try {
        await api.downloads.pause(task.id);
      } catch (error) {
        button.disabled = false;
        button.textContent = '暂停';
        toast(errorText(error), true);
      }
    });
    return button;
  }

  function buildDownloadResumeButton(task) {
    const button = h(
      'button',
      { type: 'button', class: 'btn small primary', title: '继续下载' },
      '继续'
    );
    button.addEventListener('click', async (event) => {
      event.stopPropagation();
      button.disabled = true;
      button.textContent = '继续中…';
      try {
        await api.downloads.resume(task.id);
      } catch (error) {
        button.disabled = false;
        button.textContent = '继续';
        toast(errorText(error), true);
      }
    });
    return button;
  }

  // 取消进行中的任务：主进程中断下载 / 解压并回滚已写入的文件
  function buildDownloadCancelButton(task, label) {
    const text = label || '取消';
    const button = h(
      'button',
      { type: 'button', class: 'btn small', title: '取消这次下载并清理已写入的文件' },
      text
    );
    button.addEventListener('click', async (event) => {
      event.stopPropagation();
      button.disabled = true;
      button.textContent = '取消中…';
      try {
        await api.downloads.cancel(task.id);
      } catch (error) {
        button.disabled = false;
        button.textContent = text;
        toast(errorText(error), true);
      }
    });
    return button;
  }

  // 失败任务的重试（重新跑整个任务，已装好的部分会自动跳过）
  function buildDownloadRetryButton(task) {
    const button = h('button', { type: 'button', class: 'btn small primary' }, '重试');
    button.addEventListener('click', async (event) => {
      event.stopPropagation();
      button.disabled = true;
      button.textContent = '重试中…';
      try {
        await api.downloads.retry(task.id);
      } catch (error) {
        button.disabled = false;
        button.textContent = '重试';
        toast(errorText(error), true);
      }
    });
    return button;
  }

  // 单个子 Mod 失败时只重试这一项，不提供取消（由整个任务统一移除）
  function buildStepRetryButton(task, step) {
    const button = h('button', { type: 'button', class: 'btn small' }, '重试');
    button.addEventListener('click', async (event) => {
      event.stopPropagation();
      button.disabled = true;
      button.textContent = '重试中…';
      try {
        await api.downloads.retry(task.id, step.key);
      } catch (error) {
        button.disabled = false;
        button.textContent = '重试';
        toast(errorText(error), true);
      }
    });
    return button;
  }

  function buildDownloadSteps(task) {
    if (!task.steps.length) return null;

    const wrap = h('div', { class: 'download-steps' });
    for (const step of task.steps) {
      // 小进度条：当前这个子项本次操作的进度（下载/解压），不是任务总进度
      const operation = typeof step.operationProgress === 'number' ? step.operationProgress : step.progress;
      const percent = Math.round((operation || 0) * 100);
      const fill = h('div', { class: 'progress-fill' });
      fill.style.width = `${percent}%`;
      const showProgress =
        step.status === 'downloading' ||
        step.status === 'extracting' ||
        step.status === 'done' ||
        step.status === 'error';
      // .r2z 导入等含多个子项的任务：允许单独取消正在下载 / 等待中的某一项
      const canCancelStep =
        task.kind === 'import' &&
        ACTIVE_DOWNLOAD_STATES.has(task.status) &&
        PENDING_STEP_STATES.has(step.status);

      wrap.append(
        h(
          'div',
          { class: `download-step${step.status === 'error' ? ' has-error' : ''}` },
          h(
            'div',
            { class: 'download-step-head' },
            h('span', { class: 'download-step-name', text: step.name }),
            h('span', {
              class: 'download-step-version',
              text: step.version ? `v${step.version}` : ''
            }),
            h('span', {
              class: 'download-step-status',
              text:
                task.status === 'paused' && PENDING_STEP_STATES.has(step.status)
                  ? '已暂停'
                  : stepStatusLabel(step.status)
            }),
            showProgress
              ? h('span', { class: 'download-step-percent', text: `${percent}%` })
              : null
          ),
          step.status === 'downloading' || step.status === 'extracting'
            ? h('div', { class: 'progress-track tiny', title: '当前操作进度' }, fill)
            : null,
          step.error ? h('div', { class: 'download-step-error', text: step.error }) : null,
          step.status === 'error' && task.kind !== 'local'
            ? h('div', { class: 'download-step-actions' }, buildStepRetryButton(task, step))
            : null,
          canCancelStep
            ? h('div', { class: 'download-step-actions' }, buildStepCancelButton(task, step))
            : null
        )
      );
    }
    return wrap;
  }

  // 只取消导入任务里的某一项：待下载的直接跳过，正在下载的中断该项并清理临时文件
  function buildStepCancelButton(task, step) {
    const button = h('button', { type: 'button', class: 'btn small' }, '取消该项');
    button.addEventListener('click', async (event) => {
      event.stopPropagation();
      button.disabled = true;
      button.textContent = '取消中…';
      try {
        await api.downloads.cancelStep(task.id, step.key);
      } catch (error) {
        button.disabled = false;
        button.textContent = '取消该项';
        toast(errorText(error), true);
      }
    });
    return button;
  }

  function downloadStatusLabel(status) {
    if (status === 'queued') return '等待中';
    if (status === 'downloading') return '下载并安装中';
    if (status === 'extracting') return '正在解压';
    if (status === 'paused') return '已暂停';
    if (status === 'done') return '已完成';
    if (status === 'error') return '安装失败';
    if (status === 'cancelled') return '已取消';
    return status;
  }

  function stepStatusLabel(status) {
    if (status === 'pending') return '等待';
    if (status === 'downloading') return '下载中';
    if (status === 'extracting') return '解压中';
    if (status === 'done') return '完成';
    if (status === 'skipped') return '已安装';
    if (status === 'error') return '失败';
    if (status === 'cancelled') return '已取消';
    return status;
  }

  async function dismissDownload(id) {
    try {
      await api.downloads.dismiss(id);
    } catch (error) {
      toast(errorText(error), true);
    }
  }

  function buildDownloadPanel(game) {
    const browser = state.browser;
    const count = h('span', { class: 'content-count' });
    const list = h('div', { class: 'browser-list' });
    const pager = h('div', { class: 'pager' });
    const searchInput = h('input', {
      type: 'text',
      class: 'browser-input',
      placeholder: '搜索 Mod 或作者…',
      autocomplete: 'off',
      spellcheck: 'false'
    });
    const refreshButton = h(
      'button',
      {
        type: 'button',
        class: `btn small icon-only${browser.refreshing ? ' is-busy' : ''}`,
        title: '刷新列表',
        disabled: browser.loading || browser.refreshing,
        onclick: () => {
          prepareBrowser(true);
          render();
        }
      },
      icon('refresh', 'icon-sm')
    );

    const sortSelect = h(
      'select',
      {
        class: 'browser-sort',
        'aria-label': '排序方式'
      },
      h('option', { value: 'default', text: '默认排序' }),
      h('option', { value: 'downloads', text: '下载量最高' }),
      h('option', { value: 'updated', text: '最近更新' }),
      h('option', { value: 'name', text: '按名称排序' })
    );
    sortSelect.value = browser.sort || 'default';

    const deprecatedChip = h(
      'button',
      {
        type: 'button',
        class: `chip${browser.hideDeprecated ? ' is-active' : ''}`,
        title: '过滤掉 Thunderstore 上已弃用的 Mod'
      },
      icon('alert', 'icon-sm'),
      '隐藏已弃用'
    );

    const filters = h(
      'div',
      { class: 'browser-filters page-toolbar' },
      h('div', { class: 'browser-search' }, icon('search'), searchInput),
      deprecatedChip,
      sortSelect
    );

    const footerTotal = h('span', { class: 'page-footer-total', text: '加载中' });

    const panel = h(
      'section',
      { class: 'panel content-panel page-panel browser-panel' },
      h(
        'div',
        { class: 'content-head' },
        h('h2', { text: '获取模组' }),
        count,
        h('span', { class: 'spacer' }),
        h('div', { class: 'browser-tools' }, refreshButton)
      ),
      filters,
      list,
      h('div', { class: 'page-footer' }, footerTotal, pager)
    );

    if (browser.slug !== game.identifier || browser.loading) {
      count.textContent = '加载中';
      searchInput.disabled = true;
      refreshButton.disabled = true;
      list.append(
        h(
          'div',
          { class: 'browser-state' },
          h('span', { class: 'loading-ring' }),
          h('p', { text: '正在获取 Mod 列表…' }),
          h('span', { text: '首次加载需要几秒，之后会使用本地缓存。' })
        )
      );
      pager.append(h('span', { class: 'pager-info', text: '正在获取列表' }));
      return panel;
    }

    if (browser.error && browser.packages.length === 0) {
      count.textContent = '—';
      footerTotal.textContent = '—';
      searchInput.disabled = true;
      list.append(
        h(
          'div',
          { class: 'browser-state' },
          h('p', { text: 'Mod 列表加载失败' }),
          h('span', { text: browser.error }),
          h(
            'button',
            {
              type: 'button',
              class: 'btn small',
              onclick: () => {
                prepareBrowser(true);
                render();
              }
            },
            '重试'
          )
        )
      );
      return panel;
    }

    searchInput.value = browser.query;
    searchInput.addEventListener('input', () => {
      state.browser.query = searchInput.value;
      clearTimeout(browserSearchTimer);

      // 防抖：停止输入一会儿后再全量过滤，避免每敲一个字都遍历整份列表
      browserSearchTimer = setTimeout(() => {
        if (!list.isConnected) return;
        state.browser.page = 1;
        list.scrollTop = 0;
        updateBrowserResults(state.browser, count, list, pager);
      }, 220);
    });

    deprecatedChip.addEventListener('click', () => {
      state.browser.hideDeprecated = !state.browser.hideDeprecated;
      deprecatedChip.classList.toggle('is-active', state.browser.hideDeprecated);
      state.browser.page = 1;
      list.scrollTop = 0;
      updateBrowserResults(state.browser, count, list, pager);
    });

    sortSelect.addEventListener('change', () => {
      state.browser.sort = sortSelect.value;
      state.browser.page = 1;
      list.scrollTop = 0;
      updateBrowserResults(state.browser, count, list, pager);
    });

    browserView = {
      slug: game.identifier,
      list,
      pager,
      count,
      searchInput,
      refreshButton
    };

    updateBrowserResults(browser, count, list, pager);
    return panel;
  }

  function sortBrowserPackages(packages, sort) {
    if (!sort || sort === 'default') return packages;

    const list = [...packages];
    if (sort === 'downloads') {
      list.sort((a, b) => (Number(b.downloads) || 0) - (Number(a.downloads) || 0));
    } else if (sort === 'updated') {
      list.sort(
        (a, b) => new Date(b.updated || 0).getTime() - new Date(a.updated || 0).getTime()
      );
    } else if (sort === 'name') {
      list.sort((a, b) => collator.compare(a.name, b.name));
    }
    return list;
  }

  function updateBrowserResults(browser, count, list, pager) {
    // 按空格/下划线拆分关键词，包名去掉空格和下划线后再做包含匹配
    const keys = browser.query
      .trim()
      .toLowerCase()
      .split(/[ |_]+/)
      .filter(Boolean);

    let filtered = browser.packages;

    if (browser.hideDeprecated) {
      filtered = filtered.filter((mod) => !mod.deprecated);
    }

    if (keys.length) {
      filtered = filtered.filter((mod) =>
        keys.every(
          (key) =>
            (mod.searchName || '').includes(key) ||
            (mod.searchText || '').includes(key)
        )
      );
    }

    filtered = sortBrowserPackages(filtered, browser.sort);

    const totalPages = Math.max(1, Math.ceil(filtered.length / MODS_PAGE_SIZE));
    const page = Math.min(Math.max(1, browser.page), totalPages);
    browser.page = page;
    count.textContent = `${filtered.length} 个`;
    const footerTotal = list.closest('.browser-panel')?.querySelector('.page-footer-total');
    if (footerTotal) footerTotal.textContent = `共 ${filtered.length} 个`;

    list.replaceChildren();
    const slice = filtered.slice((page - 1) * MODS_PAGE_SIZE, page * MODS_PAGE_SIZE);

    if (slice.length === 0) {
      list.append(
        h(
          'div',
          { class: 'browser-state' },
          h('p', { text: '没有找到匹配的 Mod' }),
          h('span', { text: '换个关键词试试。' })
        )
      );
    } else {
      const installedMap = installedModsByName();
      for (const mod of slice) list.append(buildModCard(mod, installedMap));
    }

    pager.replaceChildren();
    pager.append(
      h(
        'button',
        {
          type: 'button',
          class: 'pager-btn',
          disabled: page <= 1,
          'aria-label': '上一页',
          onclick: () => {
            if (page <= 1) return;
            browser.page = page - 1;
            updateBrowserResults(browser, count, list, pager);
            list.scrollTop = 0;
          }
        },
        icon('chevronLeft', 'icon-sm')
      )
    );

    for (const item of buildPageSequence(page, totalPages)) {
      if (item === 'ellipsis') {
        pager.append(h('span', { class: 'pager-ellipsis', text: '…' }));
        continue;
      }
      pager.append(
        h(
          'button',
          {
            type: 'button',
            class: `pager-btn${item === page ? ' is-active' : ''}`,
            'aria-current': item === page ? 'page' : 'false',
            onclick: () => {
              if (item === page) return;
              browser.page = item;
              updateBrowserResults(browser, count, list, pager);
              list.scrollTop = 0;
            }
          },
          String(item)
        )
      );
    }

    pager.append(
      h(
        'button',
        {
          type: 'button',
          class: 'pager-btn',
          disabled: page >= totalPages,
          'aria-label': '下一页',
          onclick: () => {
            if (page >= totalPages) return;
            browser.page = page + 1;
            updateBrowserResults(browser, count, list, pager);
            list.scrollTop = 0;
          }
        },
        icon('chevronRight', 'icon-sm')
      )
    );
  }

  function buildPageSequence(current, total) {
    if (total <= 7) {
      return Array.from({ length: total }, (_, index) => index + 1);
    }

    const pages = new Set([1, total, current - 1, current, current + 1]);
    if (current <= 3) {
      pages.add(2);
      pages.add(3);
      pages.add(4);
      pages.add(5);
    }
    if (current >= total - 2) {
      pages.add(total - 1);
      pages.add(total - 2);
      pages.add(total - 3);
      pages.add(total - 4);
    }

    const sorted = [...pages].filter((page) => page >= 1 && page <= total).sort((a, b) => a - b);
    const result = [];
    let previous = 0;
    for (const page of sorted) {
      if (previous && page - previous > 1) result.push('ellipsis');
      result.push(page);
      previous = page;
    }
    return result;
  }

  function buildModCard(mod, installedMap) {
    const installedMod = installedMap
      ? installedMap.get(String(mod.fullName || '').toLowerCase())
      : null;

    return h(
      'div',
      {
        class: 'mod-card is-clickable',
        role: 'button',
        tabindex: '0',
        'aria-label': `查看 ${mod.name}`,
        onclick: () => openModPicker(mod),
        onkeydown: (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openModPicker(mod);
          }
        }
      },
      buildModIcon(mod),
      h(
        'div',
        { class: 'mod-card-body' },
        h(
          'div',
          { class: 'mod-card-title' },
          h('span', { class: 'mod-card-name', text: mod.name }),
          installedMod
            ? h(
                'span',
                {
                  class: 'mod-installed-badge',
                  title: `已安装${installedMod.version ? ` v${installedMod.version}` : ''}`,
                  'aria-label': '已安装'
                },
                icon('check', 'icon-sm')
              )
            : null,
          h('span', { class: 'mod-card-owner', text: `by ${mod.owner}` }),
          mod.deprecated ? h('span', { class: 'mod-flag', text: '已弃用' }) : null
        ),
        h('p', { class: 'mod-card-desc', text: mod.description || '暂无描述' }),
        h(
          'div',
          { class: 'mod-card-meta' },
          h('span', { text: `v${mod.version}` }),
          h('span', { text: `${formatCompact(mod.downloads)} 次下载` }),
          h('span', { text: `${formatDay(mod.updated)} 更新` })
        )
      )
    );
  }

  function buildModIcon(mod) {
    const wrap = h('div', { class: 'mod-icon', 'aria-hidden': 'true' });

    if (!mod.icon) {
      wrap.append(h('span', { class: 'mod-icon-fallback', text: initialOf(mod.name) }));
      return wrap;
    }

    const loader = h('span', { class: 'art-loader' });
    const image = h('img', {
      src: mod.icon,
      alt: '',
      loading: 'lazy',
      decoding: 'async',
      referrerpolicy: 'no-referrer',
      draggable: 'false'
    });

    image.addEventListener('load', () => loader.remove());
    image.addEventListener('error', () => {
      wrap.replaceChildren(h('span', { class: 'mod-icon-fallback', text: initialOf(mod.name) }));
    });

    wrap.append(image, loader);
    if (image.complete) {
      if (image.naturalWidth > 0) loader.remove();
      else wrap.replaceChildren(h('span', { class: 'mod-icon-fallback', text: initialOf(mod.name) }));
    }
    return wrap;
  }

  /* ---------- Thunderstore 包列表（单一缓存 + revision 协议） ---------- */

  const REMOTE_CACHE_TTL = 10 * 60 * 1000;
  // 只保留最近几个社区：单个大社区的列表就有几万个对象，缓存太多会白占内存
  const REMOTE_CACHE_LIMIT = 6;
  // 每个社区只保留一份数据：原始包数组（已就地补上搜索字段）、按包名索引、revision、是否过期。
  // 实现方法：主进程返回的列表带 revision，渲染层下次请求时把它回传；
  // 数据没有变化时主进程不再传输（几 MB 的列表），打开游戏 / 切换页面都不会重复搬运。
  const remotePackageStore = new Map();
  const remotePackageRequests = new Map();

  function trimRemoteStore() {
    while (remotePackageStore.size > REMOTE_CACHE_LIMIT) {
      const oldest = remotePackageStore.keys().next().value;
      if (oldest === undefined) break;
      remotePackageStore.delete(oldest);
    }
  }

  // 给包补上搜索字段。实现方法：就地修改收到的对象，不再为每个包创建副本——
  // 5 万个包时复制一份会多占几十 MB 内存，并让每次刷新多花上百毫秒。
  function decoratePackageList(packages) {
    for (const pkg of packages) {
      if (pkg.searchName !== undefined) continue;
      pkg.searchName = `${pkg.name} ${pkg.fullName}`.replace(/[ _]/g, '').toLowerCase();
      pkg.searchText = `${pkg.owner} ${pkg.description}`.toLowerCase();
    }
    return packages;
  }

  function buildPackageMap(packages) {
    const map = new Map();
    for (const pkg of packages) map.set(String(pkg.fullName || '').toLowerCase(), pkg);
    return map;
  }

  // 主进程传过来的是列表 JSON 的字节（ArrayBuffer / Uint8Array）
  function decodePackagePayload(result) {
    if (!result || !result.data) return null;
    try {
      const bytes = result.data instanceof Uint8Array ? result.data : new Uint8Array(result.data);
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      return null;
    }
  }

  function storeRemotePackages(slug, result) {
    const previous = remotePackageStore.get(slug);
    const decoded = decodePackagePayload(result);
    const list = decoratePackageList(
      decoded ? decoded.packages || [] : previous ? previous.list : []
    );

    const entry = {
      revision: result.revision || (previous && previous.revision) || null,
      list,
      map: buildPackageMap(list),
      fetchedAt: result.fetchedAt || (previous && previous.fetchedAt) || Date.now(),
      stale: Boolean(result.stale),
      checkedAt: Date.now(),
      failedAt: 0
    };

    remotePackageStore.delete(slug);
    remotePackageStore.set(slug, entry);
    trimRemoteStore();
    return entry;
  }

  function remotePackagesFor(slug, options) {
    if (!slug) return Promise.resolve(new Map());

    const force = Boolean(options && options.force);
    const cached = remotePackageStore.get(slug);

    // 10 分钟内且没有被标记过期：直接复用（不再发请求、也不再传输数据）
    if (!force && cached && !cached.stale && Date.now() - cached.checkedAt < REMOTE_CACHE_TTL) {
      return Promise.resolve(cached.map);
    }

    const requestKey = `${slug}:${force ? 'refresh' : 'auto'}`;
    const pending = remotePackageRequests.get(requestKey);
    if (pending) return pending;

    // 请求时带上已知 revision：缓存没变化时主进程只回 revision，不回数据
    const request = (force
      ? api.mods.refresh(slug, cached && cached.revision)
      : api.mods.list(slug, cached && cached.revision)
    )
      .then((result) => {
        const entry = storeRemotePackages(slug, result);
        // 极端情况：本地缓存刚被 LRU 淘汰，而主进程认为数据没变化、没有回传数据。
        // 这时补一次「不带 revision」的请求把列表取回来，避免界面显示成空列表。
        if (entry.list.length === 0 && !result.data) {
          return api.mods
            .list(slug)
            .then((full) => storeRemotePackages(slug, full).map)
            .catch(() => entry.map);
        }
        return entry.map;
      })
      // 网络失败时退回旧缓存；把检查时间后移一分钟，避免连续失败时反复请求
      .catch(() => {
        const entry = remotePackageStore.get(slug);
        if (!entry) return new Map();
        entry.stale = true;
        entry.failedAt = Date.now();
        entry.checkedAt = Date.now() - REMOTE_CACHE_TTL + 60 * 1000;
        return entry.map;
      })
      .finally(() => remotePackageRequests.delete(requestKey));

    remotePackageRequests.set(requestKey, request);
    return request;
  }

  function remotePackagesForGame() {
    return remotePackagesFor(state.gameSlug);
  }

  // 缓存过期时在后台刷新一次，返回是否真的刷新成功。
  // 实现方法：只看「数据是否过期」决定要不要联网，不再每次进入模组列表都强制整表下载；
  // 同一社区的并发请求由 remotePackagesFor 内部的请求表合并；
  // 刷新失败后 60 秒内不再重试，避免「重绘 → 再刷新 → 失败」的循环。
  async function remotePackagesAfterRefresh(slug) {
    const before = remotePackageStore.get(slug);
    if (before && !before.stale) return false;
    if (before && before.failedAt && Date.now() - before.failedAt < 60 * 1000) return false;

    await remotePackagesFor(slug, { force: Boolean(before) });

    const after = remotePackageStore.get(slug);
    return Boolean(after && !after.stale);
  }

  function ignoredUpdateKey(game, profileId) {
    return `${game}::${profileId}`;
  }

  function ignoredUpdatesFor(game, profileId) {
    if (!game || !profileId) return [];
    const all = state.settings.ignoredUpdates || {};
    const list = all[ignoredUpdateKey(game, profileId)];
    return Array.isArray(list) ? list : [];
  }

  async function updateIgnoredUpdates(game, profileId, list) {
    try {
      state.settings = await api.settings.update({
        ignoredUpdates: { [ignoredUpdateKey(game, profileId)]: list.length ? list : null }
      });
      return true;
    } catch (error) {
      toast(errorText(error), true);
      return false;
    }
  }

  async function ignoreModUpdate(modKey) {
    const game = state.gameSlug;
    const profileId = state.profileId;
    if (!game || !profileId) return false;

    const current = ignoredUpdatesFor(game, profileId);
    const target = String(modKey || '');
    if (!target) return false;
    if (current.some((key) => key.toLowerCase() === target.toLowerCase())) return true;

    return updateIgnoredUpdates(game, profileId, [...current, target]);
  }

  async function checkModUpdates(slug, profile) {
    const map = await remotePackagesFor(slug);
    const ignored = new Set(
      ignoredUpdatesFor(slug, profile.id).map((key) => String(key).toLowerCase())
    );

    const updates = [];
    for (const mod of profile.mods) {
      const key = String(mod.key || '').toLowerCase();
      if (ignored.has(key)) continue;
      const pkg = map.get(key);
      if (!pkg || !pkg.uuid || !pkg.version) continue;
      if (compareVersions(pkg.version, mod.version) <= 0) continue;
      updates.push({ mod, pkg });
    }
    return updates;
  }

  function compareVersions(left, right) {
    const parse = (value) => {
      const match = String(value || '')
        .trim()
        .match(/^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:[-+](.+))?$/i);
      if (!match) return null;
      return {
        parts: [Number(match[1] || 0), Number(match[2] || 0), Number(match[3] || 0)],
        pre: match[4] || ''
      };
    };

    const a = parse(left);
    const b = parse(right);
    if (!a || !b) return String(left) === String(right) ? 0 : 1;

    for (let index = 0; index < 3; index += 1) {
      if (a.parts[index] !== b.parts[index]) return a.parts[index] > b.parts[index] ? 1 : -1;
    }

    // 正式版本高于同号的预发布版本（1.2.0 > 1.2.0-beta.1）
    if (!a.pre && !b.pre) return 0;
    if (!a.pre) return 1;
    if (!b.pre) return -1;
    return comparePreRelease(a.pre, b.pre);
  }

  // 预发布标识逐段比较，数字段按数值比：beta.10 > beta.2
  function comparePreRelease(left, right) {
    const a = String(left).split(/[.-]/);
    const b = String(right).split(/[.-]/);

    for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
      const x = a[index];
      const y = b[index];
      if (x === undefined) return -1;
      if (y === undefined) return 1;

      const xNumeric = /^\d+$/.test(x);
      const yNumeric = /^\d+$/.test(y);
      if (xNumeric && yNumeric) {
        const diff = Number(x) - Number(y);
        if (diff !== 0) return diff > 0 ? 1 : -1;
        continue;
      }
      // 语义化版本里数字标识低于字母标识
      if (xNumeric !== yNumeric) return xNumeric ? -1 : 1;

      const cmp = x.localeCompare(y);
      if (cmp !== 0) return cmp > 0 ? 1 : -1;
    }

    return 0;
  }

  async function resolveModIcon(mod) {
    const icon = typeof mod.icon === 'string' ? mod.icon : '';
    if (/^https?:\/\//i.test(icon)) return icon;

    if (icon) {
      const dataUrl = await api.icons.read(icon).catch(() => null);
      if (dataUrl) return dataUrl;
    }

    const map = await remotePackagesForGame();
    const pkg = map.get(String(mod.key || '').toLowerCase());
    return (pkg && pkg.icon) || null;
  }

  function buildInstalledModIcon(mod, extraClass) {
    const wrap = h(
      'div',
      { class: `mod-icon ${extraClass || ''}`.trim(), 'aria-hidden': 'true' },
      h('span', { class: 'mod-icon-fallback', text: initialOf(mod.name) })
    );

    resolveModIcon(mod).then((src) => {
      if (!src || !wrap.isConnected) return;

      const image = h('img', {
        src,
        alt: '',
        decoding: 'async',
        referrerpolicy: 'no-referrer',
        draggable: 'false'
      });

      image.addEventListener('load', () => {
        const fallback = wrap.querySelector('.mod-icon-fallback');
        if (fallback) fallback.remove();
      });
      image.addEventListener('error', () => image.remove());

      wrap.append(image);
    });

    return wrap;
  }

  function formatCompact(value) {
    const number = Number(value) || 0;
    try {
      return new Intl.NumberFormat('zh-CN', {
        notation: 'compact',
        maximumFractionDigits: 1
      }).format(number);
    } catch {
      return String(number);
    }
  }

  /* ---------- Search filter ---------- */

  function setGameView(view) {
    if (state.gameView === view) return;
    state.gameView = view;
    render();

    api.settings
      .update({ gameView: view })
      .then((settings) => {
        state.settings = settings;
      })
      .catch(() => {});
  }

  function filterGameCards() {
    const query = state.query.trim().toLowerCase();
    let visible = 0;

    for (const card of els.main.querySelectorAll('.game-card')) {
      const match = !query || card.dataset.search.includes(query);
      card.classList.toggle('is-hidden', !match);
      if (match) visible += 1;
    }

    for (const section of els.main.querySelectorAll('.section')) {
      if (!section.querySelector('.game-card')) continue;
      const hasVisible = [...section.querySelectorAll('.game-card')].some(
        (card) => !card.classList.contains('is-hidden')
      );
      section.classList.toggle('is-hidden', !hasVisible);
    }

    for (const grid of els.main.querySelectorAll('.grid[data-section]')) {
      const collapsed = !query && collapsedSections.has(grid.dataset.section);
      grid.classList.toggle('is-hidden', collapsed);

      const head = grid.parentElement ? grid.parentElement.querySelector('.section-head') : null;
      if (head) head.setAttribute('aria-expanded', String(!collapsed));

      const chevron = grid.parentElement
        ? grid.parentElement.querySelector('.section-chevron')
        : null;
      if (chevron) chevron.classList.toggle('is-collapsed', collapsed);
    }

    const empty = document.getElementById('no-results');
    if (empty) empty.classList.toggle('is-visible', visible === 0);
  }

  function syncLabel() {
    if (state.refreshing) return '正在同步 Thunderstore…';
    if (state.error) return '同步失败，当前显示本地缓存';
    if (!state.fetchedAt) return `共 ${(state.games || []).length} 个游戏`;
    const time = new Date(state.fetchedAt).toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit'
    });
    return `已同步 ${state.games.length} 个游戏 · 更新于 ${time}`;
  }

  /* ---------- Actions ---------- */

  async function refreshGames() {
    if (state.refreshing) return;
    state.refreshing = true;
    if (state.view === 'home') render();

    try {
      const cache = await api.games.refresh();
      state.games = cache.games;
      state.fetchedAt = cache.fetchedAt;
      state.newGames = new Set(Array.isArray(cache.newGames) ? cache.newGames : []);
      state.recentSlugs = Array.isArray(cache.recentSlugs) ? cache.recentSlugs : [];
      state.error = null;
      state.loading = false;
    } catch (error) {
      state.error = errorText(error);
      state.loading = false;
    } finally {
      state.refreshing = false;
      if (state.view === 'home') render();
      maybeAutoOpen();
    }
  }

  function maybeAutoOpen() {
    if (state.autoOpened || !state.games) return;
    const defaultSlug = state.settings.defaultGame;
    if (!defaultSlug) return;
    if (!findGame(defaultSlug)) return;
    state.autoOpened = true;
    openGame(defaultSlug);
  }

  function goHome() {
    if (state.view === 'home') return;
    // 关闭动画：页面缩回游戏库里这张游戏的卡片
    requestCloseTransition({ slug: state.gameSlug });
    stashTabState();
    state.view = 'home';
    state.gameSlug = null;
    state.stage = 'profiles';
    state.section = 'mods';
    state.profiles = [];
    state.profileId = null;
    configEditor = null;
    render();
  }

  function currentTab() {
    return state.tabs.find((tab) => tab.slug === state.gameSlug) || null;
  }

  // 把当前标签页的界面状态（配置、分区、正在编辑的 cfg）存回标签，切走再切回来能原样恢复。
  function stashTabState() {
    if (state.view !== 'game') return;
    const tab = currentTab();
    if (!tab) return;

    tab.section = state.section;
    if (state.profileId) {
      tab.profileId = state.profileId;
      tab.entered = state.stage === 'workspace';
    }
    tab.editor = configEditor;
  }

  async function openGame(slug) {
    const game = findGame(slug);
    if (!game) {
      pendingPageTransition = null;
      return;
    }
    // 动画中切标签/切游戏也立即响应（skip 旧过渡，不做套装动画）
    interruptPageTransition();

    rememberRecentGame(slug);

    // 新游戏还没配置路径时静默检测一次：成功直接写入，失败不打扰用户
    maybeAutoDetectGamePath(game);

    stashTabState();

    let tab = state.tabs.find((item) => item.slug === slug);
    if (!tab) {
      tab = { slug, entered: false, profileId: null, section: 'mods', editor: null };
      state.tabs.push(tab);
    }

    state.view = 'game';
    state.gameSlug = slug;
    state.profiles = [];
    state.profileId = null;
    state.stage = 'loading';
    state.section = tab.section || 'mods';
    configEditor = null;
    // 打开游戏只发一次列表请求。
    // 实现方法：remotePackagesFor 内部去重并带 revision——缓存命中时主进程只回 revision（不传数据）；
    // 数据过期才在后台刷新一次，刷新完成后再把列表画出来。旧实现是 list → prefetch → list 三次整表传输。
    const applyGamePackages = () => {
      if (state.gameSlug !== slug) return;
      const entry = remotePackageStore.get(slug);
      if (!entry) return;
      const sameGame = state.browser.slug === slug;
      if (sameGame && state.browser.packages.length > 0) {
        // 已经有旧缓存：只替换数据并同步列表/数量，不重置搜索和分页
        applyBrowserData(entry.list, entry.fetchedAt);
        if (state.section === 'download' && browserView && browserView.slug === slug) {
          updateBrowserResults(
            state.browser,
            browserView.count,
            browserView.list,
            browserView.pager
          );
        }
        return;
      }

      state.browser = {
        slug,
        packages: [],
        loading: false,
        refreshing: false,
        error: null,
        fetchedAt: sameGame ? state.browser.fetchedAt : null,
        query: sameGame ? state.browser.query : '',
        page: sameGame ? state.browser.page : 1,
        hideDeprecated: sameGame ? state.browser.hideDeprecated : true,
        sort: sameGame ? state.browser.sort : 'default'
      };
      applyBrowserData(entry.list, entry.fetchedAt);
      render();
    };

    remotePackagesFor(slug)
      .then(() => {
        applyGamePackages();
        const entry = remotePackageStore.get(slug);
        if (!entry || !entry.stale || state.gameSlug !== slug) return null;
        // 过期数据先用着，后台刷新完成后再更新列表
        return remotePackagesFor(slug, { force: true }).then(() => applyGamePackages());
      })
      .catch(() => {});
    render();

    try {
      const profiles = await api.profiles.list(slug);
      if (state.view !== 'game' || state.gameSlug !== slug) return;

      const activeTab = currentTab();
      if (!activeTab) return;

      state.profiles = profiles;
      if (
        activeTab.entered &&
        activeTab.profileId &&
        profiles.some((profile) => profile.id === activeTab.profileId)
      ) {
        state.profileId = activeTab.profileId;
        state.stage = 'workspace';
        state.section = activeTab.section || 'mods';

        // 恢复该标签页之前打开的配置文件编辑器
        configEditor =
          activeTab.editor &&
          activeTab.editor.game === slug &&
          activeTab.editor.profileId === state.profileId
            ? activeTab.editor
            : null;

        if (state.section === 'download') prepareBrowser();
        if (state.section === 'config') prepareConfigs();
        // 每次回到工作区都获取一次最新模组列表，进度显示在底部状态栏
        startWorkspaceModRefresh(slug);
      } else {
        activeTab.entered = false;
        activeTab.profileId = null;
        activeTab.editor = null;
        state.profileId = null;
        state.stage = 'profiles';
      }
    } catch (error) {
      if (state.view === 'game' && state.gameSlug === slug) {
        toast(`读取配置失败：${errorText(error)}`, true);
        state.stage = 'profiles';
      }
    } finally {
      if (state.view === 'game' && state.gameSlug === slug) render();
    }
  }

  // 打开游戏时静默检测安装路径：只写配置，不弹提示
  async function maybeAutoDetectGamePath(game) {
    if (!game || !game.identifier) return;

    const slug = game.identifier;
    if (String((state.settings.gamePaths || {})[slug] || '').trim()) return;
    if (pathDetectionInFlight.has(slug)) return;

    pathDetectionInFlight.add(slug);
    try {
      const result = await api.game.detectPath(slug, game.name || '');
      if (!result || !result.path) return;

      // 检测期间用户可能已经手动设置，别覆盖
      if (String((state.settings.gamePaths || {})[slug] || '').trim()) return;

      state.settings = await api.settings.update({ gamePaths: { [slug]: result.path } });
      if (state.view === 'game' && state.gameSlug === slug) render();
    } catch {
      // 自动检测失败时保持静默，用户仍可在设置里手动选择
    } finally {
      pathDetectionInFlight.delete(slug);
    }
  }

  async function refreshProfiles(game) {
    if (!game) return null;

    try {
      const profiles = await api.profiles.list(game);
      if (state.view !== 'game' || state.gameSlug !== game) return null;
      state.profiles = profiles;
      return profiles;
    } catch (error) {
      toast(`读取配置失败：${errorText(error)}`, true);
      return null;
    }
  }

  function enterProfile(id) {
    const profile = profileById(id);
    if (!profile) return;

    const tab = currentTab();
    if (tab) {
      tab.entered = true;
      tab.profileId = id;
      tab.section = 'mods';
      tab.editor = null;
    }

    configEditor = null;
    state.profileId = id;
    state.stage = 'workspace';
    state.section = 'mods';
    persistActiveProfile(id);
    render();

    // 进入工作区先获取一次最新模组列表（进度显示在状态栏）
    startWorkspaceModRefresh(state.gameSlug);

    // 进入配置后重新读一次磁盘，拿到最新的已安装 Mod 列表
    const game = state.gameSlug;
    refreshProfiles(game).then((profiles) => {
      if (!profiles) return;
      if (state.view !== 'game' || state.gameSlug !== game || state.profileId !== id) return;

      if (!profiles.some((item) => item.id === id)) {
        const activeTab = currentTab();
        if (activeTab) {
          activeTab.entered = false;
          activeTab.profileId = null;
        }
        state.profileId = null;
        state.stage = 'profiles';
      }

      render();
    });
  }

  function switchProfile() {
    // 关闭动画：工作区缩回配置选择页里这张配置的卡片
    requestCloseTransition({ profileId: state.profileId });
    const tab = currentTab();
    if (tab) {
      tab.entered = false;
      tab.editor = null;
    }
    configEditor = null;
    state.profileId = null;
    state.stage = 'profiles';
    render();

    // 每次回到配置选择页都重新获取配置列表
    const game = state.gameSlug;
    refreshProfiles(game).then((profiles) => {
      if (!profiles) return;
      if (state.view === 'game' && state.gameSlug === game && state.stage === 'profiles') {
        render();
      }
    });
  }

  function setSection(section) {
    if (state.section === section) return;
    // 动画中切分区立即响应
    interruptPageTransition();
    if (configEditor && section !== 'config') {
      const tab = currentTab();
      if (tab) tab.editor = null;
      configEditor = null;
    }
    state.section = section;
    const tab = currentTab();
    if (tab) tab.section = section;
    if (section === 'download') prepareBrowser();
    if (section === 'config') prepareConfigs();
    render();
  }

  function prepareConfigs(force = false) {
    const game = state.gameSlug;
    const profileId = state.profileId;
    if (!game || !profileId) return;

    const current = state.configs;
    if (
      !force &&
      current.game === game &&
      current.profileId === profileId &&
      (current.loading || current.loaded || current.error)
    ) {
      return;
    }

    state.configs = {
      game,
      profileId,
      files: [],
      loading: true,
      loaded: false,
      error: null
    };

    loadConfigs(game, profileId);
  }

  async function loadConfigs(game, profileId) {
    try {
      const files = await api.configs.list(game, profileId);
      if (state.configs.game !== game || state.configs.profileId !== profileId) return;
      state.configs.files = Array.isArray(files) ? files : [];
      state.configs.loading = false;
      state.configs.loaded = true;
      state.configs.error = null;
    } catch (error) {
      if (state.configs.game !== game || state.configs.profileId !== profileId) return;
      state.configs.loading = false;
      state.configs.loaded = true;
      state.configs.error = errorText(error);
    }

    if (state.section === 'config' && state.gameSlug === game) render();
  }

  async function chooseGamePath() {
    const slug = state.gameSlug;
    if (!slug) return null;

    try {
      const result = await api.game.chooseExecutable(slug);
      if (result && result.path) {
        state.settings.gamePaths = {
          ...(state.settings.gamePaths || {}),
          [slug]: normalizeDriveLetter(result.path)
        };
        render();
        return result.path;
      }
    } catch (error) {
      toast(errorText(error), true);
    }

    return null;
  }

  // 手动编辑游戏路径：Enter 或失焦时保存
  async function saveGamePath(game, input) {
    const slug = game.identifier;
    const next = String((input && input.value) || '').trim();

    try {
      if (!next) {
        // store 只接受 null 来删除键，空字符串会被忽略
        state.settings = await api.settings.update({ gamePaths: { [slug]: null } });
        render();
        return;
      }

      if (!/\.exe$/i.test(next)) {
        toast('请填写游戏可执行文件（.exe）的完整路径', true);
        return;
      }

      const exists = await api.game.pathExists(next).catch(() => false);
      if (!exists) {
        toast('路径不存在，请检查后重试', true);
        return;
      }

      state.settings = await api.settings.update({ gamePaths: { [slug]: next } });
      render();
    } catch (error) {
      toast(errorText(error), true);
    }
  }

  async function autoDetectGamePath(game, button) {
    const slug = game && game.identifier;
    if (!slug) return;

    const originalText = button ? button.textContent : '';
    if (button) {
      button.disabled = true;
      button.textContent = '检测中…';
    }

    try {
      const result = await api.game.detectPath(slug, game.name || '');
      if (result && result.path) {
        state.settings = await api.settings.update({ gamePaths: { [slug]: result.path } });
        render();
        return;
      }

      toast('未找到游戏安装路径，请手动选择');
    } catch (error) {
      toast(errorText(error), true);
    }

    if (button && button.isConnected) {
      button.disabled = false;
      button.textContent = originalText;
    }
  }

  async function ensureSteamAppId(slug) {
    let detected = null;
    try {
      detected = await api.game.detectSteamAppId(slug);
    } catch {
      // Fall back to configured value.
    }

    const configured = (state.settings.steamAppIds || {})[slug] || '';
    const found = String(detected || configured || '').trim();

    if (/^\d+$/.test(found)) {
      if (found !== configured) {
        // 等持久化完成再返回：写盘失败时 UI 与设置文件不会不一致
        try {
          state.settings = await api.settings.update({ steamAppIds: { [slug]: found } });
        } catch {
          // 保存失败不阻塞本次启动，下次会重新检测
          state.settings.steamAppIds = {
            ...(state.settings.steamAppIds || {}),
            [slug]: found
          };
        }
      }
      return found;
    }

    const entered = await promptModal({
      title: '需要 Steam App ID',
      label: 'Steam App ID（商店页地址中的数字）',
      placeholder: '例如 1966720',
      confirmText: '保存并启动'
    });

    if (entered === null) return null;

    const appId = entered.trim();
    if (!/^\d+$/.test(appId)) {
      toast('Steam App ID 只能是数字', true);
      return null;
    }

    try {
      state.settings = await api.settings.update({ steamAppIds: { [slug]: appId } });
    } catch (error) {
      toast(errorText(error), true);
      return null;
    }

    return appId;
  }

  async function launchGame(modded) {
    if (launchingGame) return;

    const slug = state.gameSlug;
    if (!slug || !state.profileId) return;

    const exePath = (state.settings.gamePaths || {})[slug];
    if (!exePath) {
      setSection('settings');
      toast('请先在设置中配置游戏路径', true);
      return;
    }

    // 立刻上锁：后面可能要等用户输入 Steam App ID，
    // 如果等输入完再置位，期间重复点击会弹出第二个对话框并启动两次
    launchingGame = true;

    try {
      const launchMode = state.settings.launchMode || 'steam';
      if (launchMode === 'steam') {
        const appId = await ensureSteamAppId(slug);
        if (!appId) return;
      }

      const result = await api.game.launch({
        game: slug,
        profileId: state.profileId,
        modded
      });
      showLaunchNotice(slug, modded);
      if (result && Array.isArray(result.notices) && result.notices.length > 0) {
        toast(result.notices.join('；'));
      }
      if (result && Array.isArray(result.warnings) && result.warnings.length > 0) {
        toast(result.warnings.join('；'), true);
      }
    } catch (error) {
      toast(errorText(error), true);
    } finally {
      launchingGame = false;
    }
  }

  // 添加到桌面：快捷方式只记录游戏、配置和启动方式，双击时再读取当前 Mod 状态
  function openDesktopShortcutModal(game, profile) {
    if (!game || !profile) return;
    if (typeof api.app.createDesktopShortcut !== 'function') {
      toast('当前版本不支持创建桌面快捷方式', true);
      return;
    }

    const currentMode = ['steam', 'direct', 'custom'].includes(state.settings.launchMode)
      ? state.settings.launchMode
      : 'steam';
    let mode = currentMode;
    let closed = false;

    const radioGroup = h('div', { class: 'radio-group' });
    for (const [value, title, description] of [
      ['steam', 'Steam 启动', '通过 Steam 启动游戏，并加载当前配置的 Mod'],
      ['direct', '直接启动', '直接运行游戏程序，并加载当前配置的 Mod'],
      ['custom', '自定义程序', '使用设置里的自定义启动程序']
    ]) {
      const radio = h('input', {
        type: 'radio',
        name: 'desktop-launch-mode',
        value,
        checked: mode === value
      });
      radio.addEventListener('change', () => {
        if (radio.checked) mode = value;
      });

      radioGroup.append(
        h(
          'label',
          { class: 'radio-row' },
          radio,
          h(
            'span',
            { class: 'radio-text' },
            h('span', { class: 'radio-title', text: title }),
            h('span', { class: 'radio-desc', text: description })
          )
        )
      );
    }

    const addButton = h(
      'button',
      {
        type: 'button',
        class: 'btn primary',
        onclick: async () => {
          addButton.disabled = true;
          addButton.textContent = '正在添加…';
          try {
            const shortcutPath = await api.app.createDesktopShortcut({
              game: game.identifier,
              profileId: profile.id,
              launchMode: mode
            });
            const fileName = String(shortcutPath || '').split(/[\\/]/).pop();
            toast(fileName ? `已添加到桌面：${fileName}` : '已添加到桌面');
            close();
          } catch (error) {
            addButton.disabled = false;
            addButton.textContent = '添加';
            toast(errorText(error), true);
          }
        }
      },
      '添加'
    );

    const overlay = h(
      'div',
      {
        class: 'modal-overlay',
        onmousedown: (event) => {
          if (event.target === overlay) close();
        }
      },
      h(
        'div',
        { class: 'modal desktop-shortcut-modal' },
        h('h2', { text: '添加到桌面' }),
        h('p', {
          class: 'desktop-shortcut-desc',
          text: `为「${gameDisplayName(game)}」的配置「${profile.name}」创建桌面快捷方式。`
        }),
        h('div', { class: 'field-label', text: '双击快捷方式时使用' }),
        radioGroup,
        h('p', {
          class: 'desktop-shortcut-hint',
          text: '启动方式按这里的选择；Mod 启用状态和启动参数会在双击时读取最新设置。'
        }),
        h(
          'div',
          { class: 'modal-actions' },
          h('button', { type: 'button', class: 'btn', onclick: () => close() }, '取消'),
          addButton
        )
      )
    );

    function close() {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKeyDown);
      overlay.remove();
    }

    const onKeyDown = (event) => {
      if (event.key === 'Escape') close();
    };

    document.addEventListener('keydown', onKeyDown);
    els.modalRoot.append(overlay);
  }

  function showLaunchNotice(slug, modded) {
    const tab = state.tabs.find((item) => item.slug === slug);
    if (!tab) return;

    tab.launchNotice = { modded };
    if (state.view === 'game' && state.gameSlug === slug) render();
  }

  function closeLaunchNotice() {
    const tab = currentTab();
    if (!tab || !tab.launchNotice) return;
    tab.launchNotice = null;
    render();
  }

  // 启动提示只覆盖当前标签页的内容区，标题栏和标签仍然可以操作。
  function buildLaunchNotice(tab) {
    const game = findGame(tab.slug);
    const modded = Boolean(tab.launchNotice && tab.launchNotice.modded);
    const mode = state.settings.launchMode || 'steam';
    const modeText =
      mode === 'steam' ? 'Steam' : mode === 'direct' ? '直接启动' : '自定义程序';

    const overlay = h(
      'div',
      {
        class: 'launch-tab-overlay',
        onmousedown: (event) => {
          if (event.target === overlay) closeLaunchNotice();
        }
      },
      h(
        'div',
        { class: 'modal launch-modal' },
        h('div', { class: 'launch-modal-icon' }, icon('play')),
        h('h2', { text: '游戏已启动' }),
        h('p', {
          text: `${game ? game.name : tab.slug} 已${modded ? '加载 Mod' : '以原版'}启动（${modeText}）。`
        }),
        h('span', { class: 'launch-modal-hint', text: '点击窗口外任意位置关闭此窗口' })
      )
    );

    return overlay;
  }

  function prepareBrowser(force = false) {
    const slug = state.gameSlug;
    if (!slug) return;

    const current = state.browser;
    const sameGame = current.slug === slug;

    if (!force && sameGame && (current.loading || current.refreshing)) return;

    const hasData = sameGame && current.packages.length > 0;

    state.browser = {
      slug,
      packages: sameGame ? current.packages : [],
      loading: !hasData,
      refreshing: hasData,
      error: null,
      fetchedAt: sameGame ? current.fetchedAt : null,
      query: sameGame ? current.query : '',
      page: sameGame ? current.page : 1,
      hideDeprecated: sameGame ? current.hideDeprecated : true,
      sort: sameGame ? current.sort : 'default'
    };

    fetchBrowser(slug, force);
  }

  // 把 store 里的列表接到界面状态上。
  // 实现方法：直接引用缓存里的数组（搜索字段已由 decoratePackageList 就地补齐），
  // 不再为每个包创建副本。
  function applyBrowserData(packages, fetchedAt) {
    state.browser.packages = decoratePackageList(Array.isArray(packages) ? packages : []);
    state.browser.fetchedAt = fetchedAt || Date.now();
    state.browser.error = null;
    syncBrowserNavCount();
  }

  // 侧边栏「获取模组」的数量始终跟随 state.browser，后台静默刷新后数字也要一起变，
  // 不能等下一次整页渲染才更新
  function syncBrowserNavCount() {
    if (state.view !== 'game' || state.stage !== 'workspace') return;
    const countEl = els.main.querySelector('.nav-item[data-nav="download"] .nav-count');
    if (!countEl) return;
    const hasData =
      state.browser.slug === state.gameSlug && state.browser.packages.length > 0;
    countEl.textContent = hasData ? String(state.browser.packages.length) : '';
  }

  async function fetchBrowser(slug, force) {
    try {
      // 统一走 remotePackagesFor：按社区去重、带 revision、过期才联网
      await remotePackagesFor(slug, { force });
      if (state.browser.slug !== slug) return;

      const entry = remotePackageStore.get(slug);
      if (!entry) throw new Error('Mod 列表加载失败');

      applyBrowserData(entry.list, entry.fetchedAt);
      state.browser.loading = false;

      const needsBackgroundRefresh = !force && entry.stale;
      state.browser.refreshing = Boolean(needsBackgroundRefresh);
      render();

      if (needsBackgroundRefresh) refreshBrowserSilently(slug);
    } catch (error) {
      if (state.browser.slug !== slug) return;
      state.browser.loading = false;
      state.browser.refreshing = false;
      state.browser.error = errorText(error);
      if (force && state.browser.packages.length > 0) {
        toast('刷新失败，当前显示缓存数据', true);
      }
      render();
    }
  }

  async function refreshBrowserSilently(slug) {
    try {
      await remotePackagesFor(slug, { force: true });
      if (state.browser.slug !== slug) return;
      const entry = remotePackageStore.get(slug);
      if (entry) applyBrowserData(entry.list, entry.fetchedAt);
    } catch {
      // Keep the cached list if a background refresh fails.
    }

    if (state.browser.slug !== slug) return;
    state.browser.refreshing = false;

    if (
      state.section === 'download' &&
      state.gameSlug === slug &&
      browserView &&
      browserView.slug === slug
    ) {
      updateBrowserResults(state.browser, browserView.count, browserView.list, browserView.pager);
      browserView.refreshButton.classList.remove('is-busy');
      browserView.refreshButton.disabled = false;
    }
  }

  function renderTabs() {
    els.titlebar.classList.toggle('has-tabs', state.tabs.length > 0);
    els.homeTab.classList.toggle('is-active', state.view === 'home');
    els.tabStrip.replaceChildren();

    for (const tab of state.tabs) {
      const game = findGame(tab.slug);
      if (!game) continue;
      const active = state.view === 'game' && state.gameSlug === tab.slug;

      const element = h(
        'div',
        {
          class: `tab${active ? ' is-active' : ''}`,
          role: 'tab',
          tabindex: '0',
          draggable: 'true',
          'aria-selected': String(active),
          title: game.name,
          onmousedown: (event) => {
            if (event.button === 1) event.preventDefault();
          },
          onclick: () => activateTab(tab.slug),
          onauxclick: (event) => {
            if (event.button !== 1) return;
            event.preventDefault();
            closeTab(tab.slug);
          },
          onkeydown: (event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              activateTab(tab.slug);
            }
          },
          ondragstart: (event) => {
            dragSlug = tab.slug;
            event.dataTransfer.effectAllowed = 'move';
            event.dataTransfer.setData('text/plain', tab.slug);
            element.classList.add('is-dragging');
          },
          ondragend: () => {
            dragSlug = null;
            clearTabDropClasses();
          },
          ondragover: (event) => {
            if (!dragSlug || dragSlug === tab.slug) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = 'move';
            const rect = element.getBoundingClientRect();
            const after = event.clientX > rect.left + rect.width / 2;
            element.classList.toggle('drop-before', !after);
            element.classList.toggle('drop-after', after);
          },
          ondragleave: () => {
            element.classList.remove('drop-before', 'drop-after');
          },
          ondrop: (event) => {
            event.preventDefault();
            moveTab(dragSlug, tab.slug, element, event.clientX);
          }
        },
        buildGameArt(game, 'sm'),
        h('span', { class: 'tab-label', text: gameDisplayName(game) }),
        h(
          'button',
          {
            type: 'button',
            class: 'tab-close',
            title: '关闭',
            'aria-label': `关闭 ${game.name}`,
            onmousedown: (event) => event.stopPropagation(),
            onclick: (event) => {
              event.stopPropagation();
              closeTab(tab.slug);
            }
          },
          icon('close', 'icon-sm')
        )
      );

      els.tabStrip.append(element);
    }

    const activeElement = els.tabStrip.querySelector('.tab.is-active');
    if (activeElement) {
      const left = activeElement.offsetLeft;
      const right = left + activeElement.offsetWidth;
      if (left < els.tabStrip.scrollLeft) {
        els.tabStrip.scrollLeft = Math.max(0, left - 4);
      } else if (right > els.tabStrip.scrollLeft + els.tabStrip.clientWidth) {
        els.tabStrip.scrollLeft = right - els.tabStrip.clientWidth + 4;
      }
    }
  }

  function activateTab(slug) {
    if (state.view === 'game' && state.gameSlug === slug) return;
    openGame(slug);
  }

  function closeTab(slug) {
    const index = state.tabs.findIndex((tab) => tab.slug === slug);
    if (index < 0) return;

    const wasActive = state.view === 'game' && state.gameSlug === slug;
    state.tabs.splice(index, 1);

    if (!wasActive) {
      renderTabs();
      return;
    }

    const next = state.tabs[index] || state.tabs[index - 1] || null;
    if (next) openGame(next.slug);
    else goHome();
  }

  function moveTab(sourceSlug, targetSlug, targetElement, clientX) {
    const from = state.tabs.findIndex((tab) => tab.slug === sourceSlug);
    const targetIndex = state.tabs.findIndex((tab) => tab.slug === targetSlug);
    dragSlug = null;
    clearTabDropClasses();

    if (from < 0 || targetIndex < 0 || sourceSlug === targetSlug) return;

    const rect = targetElement.getBoundingClientRect();
    const after = clientX > rect.left + rect.width / 2;
    const [moved] = state.tabs.splice(from, 1);
    let insertAt = targetIndex + (after ? 1 : 0);
    if (from < insertAt) insertAt -= 1;
    insertAt = Math.max(0, Math.min(insertAt, state.tabs.length));
    state.tabs.splice(insertAt, 0, moved);
    renderTabs();
  }

  function clearTabDropClasses() {
    for (const element of els.tabStrip.querySelectorAll('.tab')) {
      element.classList.remove('drop-before', 'drop-after');
    }
  }

  function persistActiveProfile(id) {
    const slug = state.gameSlug;
    if (!slug) return;
    const next = { ...state.settings.activeProfiles };
    if (id) next[slug] = id;
    else delete next[slug];
    state.settings.activeProfiles = next;
    api.settings.update({ activeProfiles: { [slug]: id || null } }).catch((error) => {
      toast(errorText(error), true);
    });
  }

  // 统一追加/更新配置列表，按 id 去重，避免列表里出现两张同名同 id 的卡片
  function upsertProfile(profile) {
    if (!profile) return;
    state.profiles = [
      ...state.profiles.filter((item) => item.id !== profile.id),
      profile
    ].sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  }

  async function createProfile() {
    const name = await promptModal({
      title: '新建配置',
      label: '配置名称',
      placeholder: '例如：原版增强',
      confirmText: '创建'
    });
    if (name === null) return;

    try {
      const profile = await api.profiles.create(state.gameSlug, name);
      upsertProfile(profile);
      enterProfile(profile.id);
    } catch (error) {
      toast(errorText(error), true);
    }
  }

  async function renameProfile(profile) {
    const name = await promptModal({
      title: '重命名配置',
      label: '配置名称',
      placeholder: '例如：原版增强',
      confirmText: '保存',
      value: profile.name,
      warning:
        '如果已经为这个配置创建了桌面快捷方式，重命名后需要重新创建快捷方式，否则旧快捷方式会提示找不到配置。'
    });
    if (name === null || name === profile.name) return;

    try {
      const updated = await api.profiles.rename(state.gameSlug, profile.id, name);
      const oldId = profile.id;
      const newId = updated.id;
      const slug = state.gameSlug;

      // 目录也会被重命名，id 可能变化，相关引用一起更新
      if (oldId !== newId) {
        if (state.profileId === oldId) state.profileId = newId;

        const tab = currentTab();
        if (tab) {
          if (tab.profileId === oldId) tab.profileId = newId;
          if (tab.editor && tab.editor.profileId === oldId) tab.editor.profileId = newId;
        }

        if (state.settings.activeProfiles && state.settings.activeProfiles[slug] === oldId) {
          state.settings.activeProfiles = {
            ...state.settings.activeProfiles,
            [slug]: newId
          };
        }

        state.downloads = state.downloads.map((task) =>
          task.game === slug && task.profileId === oldId
            ? { ...task, profileId: newId }
            : task
        );
      }

      state.profiles = state.profiles.map((item) =>
        item.id === oldId ? { ...item, ...updated } : item
      );
      render();
    } catch (error) {
      toast(errorText(error), true);
    }
  }

  // 导入入口：先选来源（本地 .r2z 文件 / r2modman 配置代码）
  function openProfileImportSource(game) {
    let closed = false;

    const codeInput = h('input', {
      type: 'text',
      placeholder: '输入分享码',
      autocomplete: 'off',
      spellcheck: 'false'
    });

    const hint = h('p', {
      class: 'import-source-hint',
      text: '打开配置 → 设置 → 导出分享码，把得到的分享码粘贴到这里，支持 r2modman、Thunderstore Mod Manager、Gale'
    });

    const codeButton = h(
      'button',
      { type: 'submit', class: 'btn primary' },
      '导入代码'
    );

    const form = h(
      'form',
      {
        class: 'modal import-source-modal',
        onsubmit: (event) => {
          event.preventDefault();
          submitCode();
        }
      },
      h('h2', { text: '导入配置' }),
      h('p', {
        class: 'import-source-desc',
        text: '可以从本地 .r2z 文件导入，也可以粘贴 r2modman 分享的配置代码。'
      }),
      h(
        'div',
        { class: 'modal-actions' },
        h(
          'button',
          {
            type: 'button',
            class: 'btn',
            onclick: () => {
              close();
              importProfileArchive(game);
            }
          },
          icon('package', 'icon-sm'),
          '选择 .r2z 文件'
        ),
        h('button', { type: 'button', class: 'btn', onclick: () => close() }, '取消')
      ),
      h('div', { class: 'import-source-divider', text: '或使用配置代码' }),
      h('div', { class: 'field' }, h('label', { text: '配置代码' }), codeInput),
      hint,
      h('div', { class: 'modal-actions' }, codeButton)
    );

    const overlay = h(
      'div',
      {
        class: 'modal-overlay',
        onmousedown: (event) => {
          if (event.target === overlay) close();
        }
      },
      form
    );

    const onKeyDown = (event) => {
      if (event.key === 'Escape') close();
    };

    function close() {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKeyDown);
      overlay.remove();
    }

    async function submitCode() {
      const code = codeInput.value.trim();
      if (!code) {
        codeInput.focus();
        return;
      }

      codeButton.disabled = true;
      codeButton.textContent = '正在下载…';
      try {
        const data = await api.profiles.importProfileCode(game.identifier, code);
        close();
        if (data) openProfileImportModal(data);
      } catch (error) {
        codeButton.disabled = false;
        codeButton.textContent = '导入代码';
        hint.textContent = errorText(error);
        hint.classList.add('is-error');
      }
    }

    els.modalRoot.append(overlay);
    document.addEventListener('keydown', onKeyDown);
    setTimeout(() => codeInput.focus(), 30);
  }

  async function importProfileArchive(game) {
    const slug = game.identifier;
    let data = null;

    try {
      data = await api.profiles.chooseProfileArchive(slug);
    } catch (error) {
      alertModal('导入失败', errorText(error));
      return;
    }

    if (!data) return;
    openProfileImportModal(data);
  }

  function buildR2zIcon(mod) {
    const wrap = h(
      'div',
      { class: 'mod-icon r2z-icon', 'aria-hidden': 'true' },
      h('span', { class: 'mod-icon-fallback', text: initialOf(mod.name || mod.packageName) })
    );

    const src = typeof mod.icon === 'string' ? mod.icon : '';
    if (!src) return wrap;

    const image = h('img', {
      src,
      alt: '',
      loading: 'lazy',
      decoding: 'async',
      referrerpolicy: 'no-referrer',
      draggable: 'false'
    });
    image.addEventListener('load', () => {
      const fallback = wrap.querySelector('.mod-icon-fallback');
      if (fallback) fallback.remove();
    });
    image.addEventListener('error', () => image.remove());
    wrap.append(image);
    return wrap;
  }

  function openProfileImportModal(data) {
    const matched = data.mods.filter((mod) => mod.matched);
    const missing = data.mods.filter((mod) => !mod.matched);
    const targetProfile = data.targetProfile || null;
    const installedMods = matched.filter((mod) => mod.installed);
    // 只有「已安装且 .r2z 里版本更高」的 Mod 才需要用户选择是否更新
    const updatableMods = installedMods.filter(
      (mod) => compareVersions(mod.version, mod.installedVersion) > 0
    );
    // 新 Mod 始终安装，不提供勾选框；已安装且无更新 / 版本更高时保持原样
    const newMods = matched.filter((mod) => !mod.installed);
    const installedCount = installedMods.length;
    const updatableCount = updatableMods.length;
    const newCount = newMods.length;
    // 有更新行时给其它行留出同样的缩进，保证图标左边对齐
    const reserveCheckSpace = updatableCount > 0;
    const selectedUpdates = new Set(
      updatableMods.map((mod) => String(mod.packageName || mod.name))
    );
    const checkboxes = [];
    let closed = false;

    const list = h('div', { class: 'r2z-list' });
    for (const mod of data.mods) {
      const key = String(mod.packageName || mod.name);
      const subParts = [];
      if (mod.owner) subParts.push(`by ${mod.owner}`);
      if (mod.version) subParts.push(`v${mod.version}`);
      if (!mod.enabled) subParts.push('已禁用');

      const needsUpdate =
        mod.matched && mod.installed && compareVersions(mod.version, mod.installedVersion) > 0;
      let checkbox = null;
      if (needsUpdate) {
        checkbox = h('input', {
          type: 'checkbox',
          class: 'r2z-check',
          checked: selectedUpdates.has(key),
          'aria-label': `更新 ${mod.name}`
        });
        checkbox.checked = selectedUpdates.has(key);
        checkbox.addEventListener('change', () => {
          if (checkbox.checked) selectedUpdates.add(key);
          else selectedUpdates.delete(key);
          updateImportSummary();
        });
        checkboxes.push({ key, checkbox });
      } else if (reserveCheckSpace) {
        checkbox = h('span', { class: 'r2z-check-spacer' });
      }

      const stateEl = !mod.matched
        ? h('span', { class: 'r2z-missing' }, icon('alert', 'icon-sm'), '未找到')
        : mod.installed
          ? h(
              'span',
              {
                class: `r2z-state is-installed${needsUpdate ? ' is-update' : ''}`,
                title: `${mod.name} 已安装${mod.installedVersion ? ` v${mod.installedVersion}` : ''}`
              },
              needsUpdate
                ? `已安装 v${mod.installedVersion} · 可更新`
                : `已安装${mod.installedVersion ? ` v${mod.installedVersion}` : ''}`
            )
          : h('span', { class: 'r2z-state', text: '将安装' });

      list.append(
        h(
          'div',
          { class: `r2z-row${mod.matched ? '' : ' is-missing'}` },
          checkbox,
          buildR2zIcon(mod),
          h(
            'div',
            { class: 'r2z-info' },
            h('div', {
              class: 'r2z-name',
              text: mod.matched ? mod.name : mod.packageName,
              title: mod.packageName
            }),
            h('div', { class: 'r2z-sub', text: subParts.join(' · ') })
          ),
          stateEl
        )
      );
    }

    if (data.mods.length === 0) {
      list.append(
        h(
          'div',
          { class: 'content-empty' },
          h('p', { text: '这个配置里没有 Mod' }),
          h('span', { text: '只会导入配置文件。' })
        )
      );
    }

    const targetBanner = targetProfile
      ? h(
          'div',
          { class: 'r2z-banner is-info' },
          icon('info', 'icon-sm'),
          h('span', {
            text: `检测到同名配置「${targetProfile.name}」，本次导入会直接更新该配置；已安装 Mod 只有勾选更新时才会改动。`
          })
        )
      : null;

    const warning = missing.length
      ? h(
          'div',
          { class: 'r2z-banner' },
          icon('alert', 'icon-sm'),
          h('span', {
            text: `${missing.map((mod) => mod.packageName).join('、')} 未在 Thunderstore 找到，将不会被安装。`
          })
        )
      : null;

    const summary = h('div', { class: 'r2z-summary' });
    const selectAllButton = h('button', {
      type: 'button',
      class: 'ghost-inline',
      onclick: () => {
        for (const item of checkboxes) {
          item.checkbox.checked = true;
          selectedUpdates.add(item.key);
        }
        updateImportSummary();
      }
    }, '全选');
    const selectNoneButton = h('button', {
      type: 'button',
      class: 'ghost-inline',
      onclick: () => {
        for (const item of checkboxes) {
          item.checkbox.checked = false;
          selectedUpdates.delete(item.key);
        }
        updateImportSummary();
      }
    }, '全不选');

    const importButton = h('button', { type: 'button', class: 'btn primary' });

    function updateImportSummary() {
      const selectedUpdateCount = updatableMods.filter((mod) =>
        selectedUpdates.has(String(mod.packageName || mod.name))
      ).length;
      const installCount = newCount + selectedUpdateCount;
      const parts = [
        `${data.mods.length} 个 Mod`,
        newCount > 0 ? `新增 ${newCount} 个` : '',
        updatableCount > 0 ? `可更新 ${updatableCount} 个` : '',
        updatableCount > 0 ? `已选更新 ${selectedUpdateCount} 个` : ''
      ].filter(Boolean);
      summary.textContent = parts.join(' · ');
      importButton.textContent =
        installCount > 0 ? `导入（${installCount} 个 Mod）` : '仅导入配置';
    }
    updateImportSummary();

    const toolbar =
      updatableCount > 0
        ? h(
            'div',
            { class: 'r2z-toolbar' },
            h('span', { class: 'r2z-toolbar-label', text: '选择要更新的 Mod' }),
            h('span', { class: 'spacer' }),
            selectAllButton,
            selectNoneButton
          )
        : null;

    const overlay = h(
      'div',
      {
        class: 'modal-overlay',
        onmousedown: (event) => {
          if (event.target === overlay) close();
        }
      },
      h(
        'div',
        { class: 'modal r2z-modal' },
        h('h2', { text: targetProfile ? '导入并更新配置' : '导入配置' }),
        h('p', { class: 'r2z-profile-name', text: `配置名称：${data.profileName}` }),
        h('p', {
          class: 'import-source-hint',
          text: data.exportedBy
            ? `来自 ${data.exportedBy}`
            : '来源未标记：r2modman / Thunderstore Mod Manager 不写来源信息，无法区分'
        }),
        targetBanner,
        warning,
        summary,
        toolbar,
        list,
        h(
          'div',
          { class: 'modal-actions' },
          h('button', { type: 'button', class: 'btn', onclick: () => close() }, '取消'),
          importButton
        )
      )
    );

    function close() {
      if (closed) return;
      closed = true;
      overlay.remove();
    }

    importButton.addEventListener('click', async () => {
      importButton.disabled = true;
      importButton.textContent = '正在导入…';

      // 新 Mod 始终导入；已安装 Mod 只导入用户勾选且有更高版本的更新
      const mods = data.mods.filter((mod) => {
        if (!mod.matched) return false;
        if (!mod.installed) return true;
        return (
          compareVersions(mod.version, mod.installedVersion) > 0 &&
          selectedUpdates.has(String(mod.packageName || mod.name))
        );
      });

      try {
        const result = await api.profiles.importProfile(state.gameSlug, data.path, {
          profileName: data.profileName,
          targetProfileId: targetProfile ? targetProfile.id : null,
          mods
        });

        close();
        upsertProfile(result.profile);
        enterProfile(result.profile.id);

        if (result.task) {
          if (!state.downloads.some((item) => item.id === result.task.id)) {
            state.downloads = [result.task, ...state.downloads];
          }
          onDownloadsUpdated();
          openDownloadUi(result.task.id);
        }
      } catch (error) {
        importButton.disabled = false;
        updateImportSummary();
        alertModal('导入失败', errorText(error));
      }
    });

    els.modalRoot.append(overlay);
  }

  function alertModal(title, message) {
    const overlay = h(
      'div',
      {
        class: 'modal-overlay',
        onmousedown: (event) => {
          if (event.target === overlay) close();
        }
      },
      h(
        'div',
        { class: 'modal' },
        h('h2', { text: title }),
        h('p', { class: 'modal-text-block', text: message }),
        h(
          'div',
          { class: 'modal-actions' },
          h('button', { type: 'button', class: 'btn primary', onclick: () => close() }, '知道了')
        )
      )
    );

    function close() {
      overlay.remove();
    }

    els.modalRoot.append(overlay);
    setTimeout(() => {
      const button = overlay.querySelector('.btn.primary');
      if (button) button.focus();
    }, 30);
  }

  async function confirmDeleteProfile(profile) {
    // 还有任务在写这个配置时不能删
    const active = state.downloads.some(
      (task) =>
        task.game === state.gameSlug &&
        task.profileId === profile.id &&
        ACTIVE_DOWNLOAD_STATES.has(task.status)
    );
    if (active) {
      toast('该配置还有下载任务，完成后再删除', true);
      return;
    }

    const confirmed = await confirmModal({
      title: '删除配置',
      message: `确定要删除「${profile.name}」吗？该配置的文件会从本地移除，此操作无法撤销。`,
      confirmText: '删除'
    });
    if (!confirmed) return;

    const slug = state.gameSlug;

    try {
      await api.profiles.remove(slug, profile.id);
      state.profiles = state.profiles.filter((item) => item.id !== profile.id);

      const tab = currentTab();
      if (tab && tab.profileId === profile.id) tab.profileId = null;

      if (state.profileId === profile.id) {
        state.profileId = null;
        state.stage = 'profiles';
      }

      if (state.settings.activeProfiles[slug] === profile.id) {
        const next = { ...state.settings.activeProfiles };
        delete next[slug];
        state.settings.activeProfiles = next;
        api.settings.update({ activeProfiles: { [slug]: null } }).catch((error) => {
          toast(errorText(error), true);
        });
      }

      render();
    } catch (error) {
      toast(errorText(error), true);
    }
  }

  async function toggleFavorite(slug) {
    const favorites = new Set(state.settings.favorites);
    if (favorites.has(slug)) favorites.delete(slug);
    else favorites.add(slug);

    try {
      state.settings = await api.settings.update({ favorites: [...favorites] });
      render();
    } catch (error) {
      toast(errorText(error), true);
    }
  }

  async function setDefaultGame(slug) {
    try {
      state.settings = await api.settings.update({ defaultGame: slug });
      render();
    } catch (error) {
      toast(errorText(error), true);
    }
  }

  function openDefaultPicker(trigger, games) {
    if (activePicker && activePicker.trigger === trigger) {
      closeDefaultPicker();
      return;
    }
    closeDefaultPicker();

    const options = [
      { slug: '', name: '不自动进入' },
      ...games.map((game) => ({ slug: game.identifier, name: game.name }))
    ];
    const selectedSlug = state.settings.defaultGame || '';

    const list = h('div', { class: 'picker-list' });
    for (const option of options) {
      const selected = option.slug === selectedSlug;
      list.append(
        h(
          'button',
          {
            type: 'button',
            class: `picker-option${selected ? ' is-selected' : ''}`,
            role: 'option',
            'aria-selected': String(selected),
            dataset: {
              search: `${option.name} ${option.slug}`.toLowerCase(),
              none: option.slug ? '0' : '1'
            },
            onclick: () => chooseDefault(option.slug)
          },
          h('span', { class: 'picker-option-name', text: option.name }),
          selected ? icon('check', 'icon-sm') : null
        )
      );
    }

    const empty = h('div', { class: 'picker-empty is-hidden', text: '没有找到匹配的游戏。' });
    list.append(empty);

    const searchInput = h('input', {
      type: 'text',
      class: 'picker-input',
      placeholder: '搜索游戏…',
      autocomplete: 'off',
      spellcheck: 'false'
    });

    function filterOptions() {
      const query = searchInput.value.trim().toLowerCase();
      let visible = 0;
      for (const option of list.querySelectorAll('.picker-option')) {
        const isNone = option.dataset.none === '1';
        const match = query ? !isNone && option.dataset.search.includes(query) : true;
        option.classList.toggle('is-hidden', !match);
        if (match) visible += 1;
      }
      empty.classList.toggle('is-hidden', visible > 0);
    }

    searchInput.addEventListener('input', filterOptions);
    searchInput.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        closeDefaultPicker();
        return;
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        const first = list.querySelector('.picker-option:not(.is-hidden)');
        if (first) first.click();
      }
    });

    const popover = h(
      'div',
      { class: 'picker-popover', role: 'listbox', 'aria-label': '选择启动默认游戏' },
      h('div', { class: 'picker-search' }, icon('search'), searchInput),
      list
    );

    const onDocDown = (event) => {
      const wrapper = trigger.parentElement;
      if (wrapper && wrapper.contains(event.target)) return;
      closeDefaultPicker();
    };
    const onDocKey = (event) => {
      if (event.key === 'Escape') closeDefaultPicker();
    };

    trigger.setAttribute('aria-expanded', 'true');
    trigger.parentElement.append(popover);

    activePicker = {
      trigger,
      popover,
      cleanup() {
        document.removeEventListener('mousedown', onDocDown, true);
        document.removeEventListener('keydown', onDocKey);
        trigger.setAttribute('aria-expanded', 'false');
      }
    };

    document.addEventListener('mousedown', onDocDown, true);
    document.addEventListener('keydown', onDocKey);

    const selectedOption = list.querySelector('.picker-option.is-selected');
    if (selectedOption) {
      list.scrollTop = Math.max(
        0,
        selectedOption.offsetTop - list.clientHeight / 2 + selectedOption.offsetHeight / 2
      );
    }

    filterOptions();
    setTimeout(() => searchInput.focus(), 30);
  }

  function closeDefaultPicker() {
    if (!activePicker) return;
    const picker = activePicker;
    activePicker = null;
    picker.cleanup();
    picker.popover.remove();
  }

  function chooseDefault(slug) {
    closeDefaultPicker();
    const next = slug || null;
    if ((state.settings.defaultGame || null) === next) return;
    setDefaultGame(next);
  }

  async function copyProfilePath(profile) {
    try {
      await api.profiles.copyPath(state.gameSlug, profile.id);
      toast('路径已复制到剪贴板');
    } catch (error) {
      toast(errorText(error), true);
    }
  }

  async function revealProfile(profile) {
    try {
      await api.profiles.reveal(state.gameSlug, profile.id);
    } catch (error) {
      toast(errorText(error), true);
    }
  }

  /* ---------- Sponsor ---------- */

  const SPONSOR_AFDIAN_URL = 'https://ifdian.net/a/AraoPU2';

  const SPONSOR_NOTICE = [
    '赞助是自愿的赠与行为，不构成购买任何商品或服务。',
    '赞助不会解锁额外功能、特权或优先支持，软件功能对所有用户一致。',
    '本项目以 MIT 协议开源，赞助不影响任何人使用、修改或分发它的权利。',
    '赞助款不予退还，请量力而行。'
  ];

  function openSponsorNotice(kind) {
    const isWechat = kind === 'wechat';
    let closed = false;

    const titleEl = h('h2', { class: 'sponsor-modal-title', text: '重要声明' });
    const body = h('div', { class: 'sponsor-notice-body' });
    const actions = h('div', { class: 'modal-actions' });

    const overlay = h(
      'div',
      {
        class: 'modal-overlay',
        onmousedown: (event) => {
          if (event.target === overlay) close();
        }
      },
      h('div', { class: 'modal sponsor-modal' }, titleEl, body, actions)
    );

    const onKeyDown = (event) => {
      if (event.key === 'Escape') close();
    };

    function close() {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKeyDown);
      overlay.remove();
    }

    function renderNotice() {
      const agree = h('input', { type: 'checkbox', class: 'sponsor-agree-input' });
      const nextButton = h(
        'button',
        {
          type: 'button',
          class: 'btn primary',
          disabled: true,
          onclick: () => proceed()
        },
        '下一步'
      );

      agree.addEventListener('change', () => {
        nextButton.disabled = !agree.checked;
      });

      body.replaceChildren(
        h(
          'ul',
          { class: 'sponsor-notice-list' },
          SPONSOR_NOTICE.map((text) => h('li', { class: 'sponsor-notice-item', text }))
        ),
        h(
          'label',
          { class: 'sponsor-agree' },
          agree,
          h('span', { text: '我已阅读并同意以上声明' })
        )
      );

      actions.replaceChildren(
        h('button', { type: 'button', class: 'btn', onclick: () => close() }, '取消'),
        nextButton
      );
    }

    function renderWechatQr() {
      titleEl.textContent = '微信';
      body.replaceChildren(
        h(
          'div',
          { class: 'sponsor-qr' },
          h('img', {
            class: 'sponsor-qr-image',
            src: 'assets/wechat-reward.png',
            alt: '微信赞赏码',
            draggable: 'false'
          }),
          h('p', {
            class: 'sponsor-qr-hint',
            text: '打开微信「扫一扫」，识别二维码完成赞赏。'
          })
        )
      );
      actions.replaceChildren(
        h('button', { type: 'button', class: 'btn primary', onclick: () => close() }, '关闭')
      );
    }

    async function proceed() {
      // 微信是扫码，留在应用内展示二维码；爱发电需要到浏览器完成
      if (isWechat) {
        renderWechatQr();
        return;
      }

      try {
        await api.app.openExternal(SPONSOR_AFDIAN_URL);
        close();
        toast('已在浏览器中打开爱发电');
      } catch (error) {
        toast(errorText(error), true);
      }
    }

    renderNotice();
    els.modalRoot.append(overlay);
    document.addEventListener('keydown', onKeyDown);
  }

  /* ---------- Global settings ---------- */

  function openGlobalSettings() {
    let closed = false;
    let settled = false;

    const draft = {
      launchMode: state.settings.launchMode || 'steam',
      steamPath: state.settings.steamPath || '',
      customLaunchPath: state.settings.customLaunchPath || '',
      customLaunchArgs: state.settings.customLaunchArgs || '',
      includeSteamLaunchArgs: state.settings.includeSteamLaunchArgs === true,
      steamLaunchArgsScope:
        state.settings.steamLaunchArgsScope === 'profile' ? 'profile' : 'global',
      theme: state.settings.theme || 'system',
      showDownloadDialog: state.settings.showDownloadDialog !== false,
      autoToggleDependencies: state.settings.autoToggleDependencies !== false,
      shortcutBadge: state.settings.shortcutBadge !== false
    };

    const steamInput = h('input', {
      type: 'text',
      value: draft.steamPath,
      placeholder: '可直接填写，例如 D:\\Steam\\steam.exe',
      autocomplete: 'off',
      spellcheck: 'false'
    });
    const customInput = h('input', {
      type: 'text',
      value: draft.customLaunchPath,
      placeholder: '可直接填写启动程序路径',
      autocomplete: 'off',
      spellcheck: 'false'
    });
    const argsInput = h('input', {
      type: 'text',
      value: draft.customLaunchArgs,
      placeholder: '可选，空格分隔'
    });

    const steamFields = h(
      'div',
      { class: `settings-fields${draft.launchMode === 'steam' ? '' : ' is-hidden'}` },
      h('label', { class: 'field-label', text: 'Steam 路径' }),
      h(
        'div',
        { class: 'path-input-row' },
        steamInput,
        h(
          'button',
          {
            type: 'button',
            class: 'btn small',
            onclick: async () => {
              try {
                const path = await api.settings.detectSteamPath();
                if (path) {
                  steamInput.value = normalizeDriveLetter(path);
                } else {
                  toast('未检测到 Steam，请手动选择', true);
                }
              } catch (error) {
                toast(errorText(error), true);
              }
            }
          },
          '自动检测'
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'btn small',
            onclick: async () => {
              try {
                const path = await api.settings.chooseSteamPath();
                if (path) steamInput.value = normalizeDriveLetter(path);
              } catch (error) {
                toast(errorText(error), true);
              }
            }
          },
          '选择'
        )
      ),
      h('div', { class: 'field-hint', text: '留空时启动会自动检测 Steam 安装位置。' })
    );

    const directHint = h(
      'div',
      { class: `settings-fields${draft.launchMode === 'direct' ? '' : ' is-hidden'}` },
      h('div', {
        class: 'field-hint',
        text: '直接运行游戏程序，不经过 Steam，可能没有 Steam 覆层和帧率显示。'
      })
    );

    const customFields = h(
      'div',
      { class: `settings-fields${draft.launchMode === 'custom' ? '' : ' is-hidden'}` },
      h('label', { class: 'field-label', text: '启动程序' }),
      h(
        'div',
        { class: 'path-input-row' },
        customInput,
        h(
          'button',
          {
            type: 'button',
            class: 'btn small',
            onclick: async () => {
              try {
                const path = await api.settings.chooseLaunchProgram();
                if (path) customInput.value = normalizeDriveLetter(path);
              } catch (error) {
                toast(errorText(error), true);
              }
            }
          },
          '选择'
        )
      ),
      h('label', { class: 'field-label', text: '启动参数' }),
      argsInput,
      h('div', { class: 'field-hint', text: '会使用该程序启动游戏，适合其他启动器或脚本。' })
    );

    // Steam 启动参数范围：全局一个开关，或每个游戏配置独立开关
    const steamArgsScopeGroup = h('div', { class: 'radio-group choices-row' });
    for (const [value, label, description] of [
      ['global', '全局生效', '所有游戏和配置共用同一个开关'],
      ['profile', '按配置独立', '在各游戏配置的设置里单独开关，默认关闭']
    ]) {
      const radio = h('input', {
        type: 'radio',
        name: 'steam-args-scope',
        value,
        checked: draft.steamLaunchArgsScope === value
      });
      radio.addEventListener('change', () => {
        if (!radio.checked) return;
        draft.steamLaunchArgsScope = value;
        updateSteamArgsVisibility();
      });

      steamArgsScopeGroup.append(
        h(
          'label',
          { class: 'radio-row' },
          radio,
          h(
            'span',
            { class: 'radio-text' },
            h('span', { class: 'radio-title', text: label }),
            h('span', { class: 'radio-desc', text: description })
          )
        )
      );
    }

    const steamArgsScopeLabel = h('div', { class: 'field-label', text: 'Steam 启动参数范围' });

    // 仅 Steam 启动方式 + 全局范围时显示：开启后把 Steam 客户端里为游戏设置的启动选项一并附加
    const includeSteamArgsToggle = h('input', {
      type: 'checkbox',
      'aria-label': '启动时包括 Steam 启动参数'
    });
    includeSteamArgsToggle.checked = draft.includeSteamLaunchArgs;
    includeSteamArgsToggle.addEventListener('change', () => {
      draft.includeSteamLaunchArgs = includeSteamArgsToggle.checked;
    });

    const includeSteamArgsRow = h(
      'div',
      { class: 'settings-toggle-row settings-launch-toggle' },
      h(
        'div',
        { class: 'radio-text' },
        h('span', { class: 'radio-title', text: '启动时包括 Steam 启动参数' }),
        h('span', {
          class: 'radio-desc',
          text: '一并附加 Steam 客户端中为该游戏设置的启动选项'
        })
      ),
      h(
        'label',
        { class: 'switch' },
        includeSteamArgsToggle,
        h('span', { class: 'switch-track' })
      )
    );

    const updateSteamArgsVisibility = () => {
      const isSteam = draft.launchMode === 'steam';
      steamArgsScopeLabel.classList.toggle('is-hidden', !isSteam);
      steamArgsScopeGroup.classList.toggle('is-hidden', !isSteam);
      includeSteamArgsRow.classList.toggle(
        'is-hidden',
        !isSteam || draft.steamLaunchArgsScope !== 'global'
      );
    };

    const updateVisibility = (mode) => {
      steamFields.classList.toggle('is-hidden', mode !== 'steam');
      directHint.classList.toggle('is-hidden', mode !== 'direct');
      customFields.classList.toggle('is-hidden', mode !== 'custom');
      updateSteamArgsVisibility();
    };

    updateSteamArgsVisibility();

    const radioGroup = h('div', { class: 'radio-group choices-row' });
    const modeOptions = [
      ['steam', 'Steam', '通过 Steam 启动'],
      ['direct', '直接启动', '直接运行游戏程序'],
      ['custom', '其他', '使用自定义启动程序']
    ];

    for (const [value, label, description] of modeOptions) {
      const radio = h('input', {
        type: 'radio',
        name: 'launch-mode',
        value,
        checked: draft.launchMode === value
      });
      radio.addEventListener('change', () => {
        if (!radio.checked) return;
        draft.launchMode = value;
        updateVisibility(value);
      });

      radioGroup.append(
        h(
          'label',
          { class: 'radio-row' },
          radio,
          h(
            'span',
            { class: 'radio-text' },
            h('span', { class: 'radio-title', text: label }),
            h('span', { class: 'radio-desc', text: description })
          )
        )
      );
    }

    const themeGroup = h('div', { class: 'radio-group choices-row' });
    const themeOptions = [
      ['light', '浅色', '始终使用浅色界面'],
      ['dark', '深色', '始终使用深色界面'],
      ['system', '跟随系统', '跟随 Windows 的深浅色设置']
    ];

    for (const [value, label, description] of themeOptions) {
      const radio = h('input', {
        type: 'radio',
        name: 'theme-mode',
        value,
        checked: draft.theme === value
      });
      radio.addEventListener('change', () => {
        if (!radio.checked) return;
        draft.theme = value;
        // 先预览，取消时恢复原主题
        previewTheme(value);
      });

      themeGroup.append(
        h(
          'label',
          { class: 'radio-row' },
          radio,
          h(
            'span',
            { class: 'radio-text' },
            h('span', { class: 'radio-title', text: label }),
            h('span', { class: 'radio-desc', text: description })
          )
        )
      );
    }

    const downloadGroup = h('div', { class: 'radio-group choices-row' });
    const downloadOptions = [
      [true, '弹出下载窗口', '开始下载时显示正在下载的进度窗口'],
      [false, '进入后台下载', '不弹窗，进入后台下载']
    ];

    for (const [value, label, description] of downloadOptions) {
      const radio = h('input', {
        type: 'radio',
        name: 'download-dialog',
        checked: draft.showDownloadDialog === value
      });
      radio.addEventListener('change', () => {
        if (!radio.checked) return;
        draft.showDownloadDialog = value;
      });

      downloadGroup.append(
        h(
          'label',
          { class: 'radio-row' },
          radio,
          h(
            'span',
            { class: 'radio-text' },
            h('span', { class: 'radio-title', text: label }),
            h('span', { class: 'radio-desc', text: description })
          )
        )
      );
    }

    const dependencyToggle = h('input', {
      type: 'checkbox',
      'aria-label': '启用/禁用时自动处理依赖'
    });
    dependencyToggle.checked = draft.autoToggleDependencies;
    dependencyToggle.addEventListener('change', () => {
      draft.autoToggleDependencies = dependencyToggle.checked;
    });

    const dependencyRow = h(
      'div',
      { class: 'settings-toggle-row' },
      h(
        'div',
        { class: 'radio-text' },
        h('span', { class: 'radio-title', text: '启用/禁用时自动处理依赖' }),
        h('span', {
          class: 'radio-desc',
          text: '启用时一并启用依赖，禁用时一并禁用依赖它的 Mod'
        })
      ),
      h('label', { class: 'switch' }, dependencyToggle, h('span', { class: 'switch-track' }))
    );

    const shortcutBadgeToggle = h('input', {
      type: 'checkbox',
      'aria-label': '快捷方式显示管理器角标'
    });
    shortcutBadgeToggle.checked = draft.shortcutBadge;
    shortcutBadgeToggle.addEventListener('change', () => {
      draft.shortcutBadge = shortcutBadgeToggle.checked;
    });

    const shortcutBadgeRow = h(
      'div',
      { class: 'settings-toggle-row' },
      h(
        'div',
        { class: 'radio-text' },
        h('span', { class: 'radio-title', text: '快捷方式显示管理器小图标' }),
        h('span', {
          class: 'radio-desc',
          text: '在游戏快捷方式图标的左下角叠加管理器标志，重新添加或覆盖快捷方式后生效'
        })
      ),
      h(
        'label',
        { class: 'switch' },
        shortcutBadgeToggle,
        h('span', { class: 'switch-track' })
      )
    );

    const generalPanel = h(
      'div',
      { class: 'settings-tab-panel' },
      h('div', { class: 'field-label', text: '启动方式' }),
      radioGroup,
      steamFields,
      directHint,
      customFields,
      steamArgsScopeLabel,
      steamArgsScopeGroup,
      includeSteamArgsRow,
      h('div', { class: 'field-label', text: '外观' }),
      themeGroup,
      h('div', { class: 'field-label', text: '下载' }),
      downloadGroup,
      h('div', { class: 'field-label', text: '模组' }),
      dependencyRow,
      h('div', { class: 'field-label', text: '快捷方式' }),
      shortcutBadgeRow
    );

    const openAboutLink = (url) => {
      api.app.openExternal(url).catch((error) => toast(errorText(error), true));
    };

    const linkButton = (iconName, label, url, title) =>
      h(
        'button',
        {
          type: 'button',
          class: 'btn small',
          title,
          onclick: () => openAboutLink(url)
        },
        icon(iconName),
        label
      );

    const updateStatus = h('span', {
      class: 'about-update-status',
      text: '检查是否有新版本'
    });
    const checkUpdateLabel = h('span', { text: '检查更新' });
    const checkUpdateButton = h(
      'button',
      {
        type: 'button',
        class: 'btn small',
        onclick: () => checkAppUpdate()
      },
      icon('refresh', 'icon-sm'),
      checkUpdateLabel
    );

    async function checkAppUpdate() {
      checkUpdateButton.disabled = true;
      checkUpdateLabel.textContent = '检查中…';
      updateStatus.className = 'about-update-status';
      updateStatus.textContent = '正在连接 GitHub…';

      try {
        const info = await api.app.checkUpdate();
        if (info && info.available) {
          updateStatus.classList.add('is-available');
          updateStatus.textContent = `发现新版本 v${info.latestVersion}`;
          openAppUpdateModal(info);
        } else if (info && info.reason === 'no-release') {
          updateStatus.textContent = 'GitHub 暂无发布版本';
        } else if (info) {
          updateStatus.textContent = `已是最新版本（v${info.currentVersion}）`;
        } else {
          updateStatus.textContent = '已是最新版本';
        }
      } catch (error) {
        updateStatus.classList.add('is-error');
        updateStatus.textContent = `检查失败：${errorText(error)}`;
      } finally {
        checkUpdateButton.disabled = false;
        checkUpdateLabel.textContent = '检查更新';
      }
    }

    const aboutPanel = h(
      'div',
      { class: 'settings-tab-panel is-hidden' },
      h(
        'div',
        { class: 'about-hero' },
        h('img', {
          class: 'about-icon',
          src: '../../build/icon.png',
          alt: '',
          draggable: 'false'
        }),
        h(
          'div',
          { class: 'about-title' },
          h('span', { class: 'about-product', text: 'CtrModManager' }),
          h('span', {
            class: 'about-version',
            text: appVersion ? `v${appVersion}` : '版本未知'
          })
        ),
        h('div', { class: 'about-update' }, checkUpdateButton, updateStatus)
      ),
      h(
        'div',
        { class: 'about-list' },
        h(
          'div',
          { class: 'about-row' },
          h('span', { class: 'about-label', text: '作者' }),
          h('span', { class: 'about-value', text: 'AraoPU2' })
        ),
        h(
          'div',
          { class: 'about-row' },
          h('span', { class: 'about-label', text: '版权' }),
          h('span', {
            class: 'about-value',
            text: 'Copyright (c) 2026 Ar Studio'
          })
        ),
        h(
          'div',
          { class: 'about-row' },
          h('span', { class: 'about-label', text: '源' }),
          h(
            'span',
            { class: 'about-value about-source' },
            icon('thunderstore', 'icon-sm'),
            h('span', { text: '资源来自 Thunderstore' })
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'btn small',
              title: '打开 Thunderstore',
              onclick: () => openAboutLink('https://thunderstore.io/')
            },
            '打开'
          )
        )
      ),
      h(
        'div',
        { class: 'about-loaders' },
        h('div', { class: 'field-label', text: '支持的模组加载器' }),
        h(
          'div',
          { class: 'about-loader-list' },
          h(
            'span',
            { class: 'about-loader' },
            h('img', {
              class: 'about-loader-icon',
              src: 'assets/bepinex.svg',
              alt: '',
              'aria-hidden': 'true',
              draggable: 'false'
            }),
            h('span', { text: 'BepInEx' })
          ),
          h(
            'span',
            { class: 'about-loader' },
            h('img', {
              class: 'about-loader-icon',
              src: 'assets/melonloader.png',
              alt: '',
              'aria-hidden': 'true',
              draggable: 'false'
            }),
            h('span', { text: 'MelonLoader' })
          )
        )
      ),
      h('div', { class: 'field-label', text: '项目' }),
      h(
        'div',
        { class: 'about-links' },
        linkButton(
          'github',
          '项目仓库',
          'https://github.com/AraoPU/CtrModManager',
          'Github 仓库'
        )
      ),
      h('div', { class: 'field-label', text: '作者主页' }),
      h(
        'div',
        { class: 'about-links' },
        linkButton('bilibili', 'Bilibili', 'https://space.bilibili.com/1371161115', 'Bilibili 主页'),
        linkButton('github', 'GitHub', 'https://github.com/AraoPU', 'GitHub 主页')
      ),
      h(
        'div',
        { class: 'about-extra' },
        h('div', { class: 'field-label', text: '其他' }),
        h(
          'div',
          { class: 'about-links' },
          linkButton('adrarl', 'Adrarl', 'https://adrarl.pages.dev/', 'Adrarl 网站')
        ),
        h('div', {
          class: 'field-hint',
          text: 'Adrarl 是独立的账号管理网站，可用于登录 Ar Studio 的应用，也可在网站中加好友社交聊天，点击打开网站立即体验！'
        })
      )
    );

    const sponsorOption = (iconName, title, description, toneClass, kind) =>
      h(
        'button',
        {
          type: 'button',
          class: `sponsor-option ${toneClass}`,
          onclick: () => openSponsorNotice(kind)
        },
        h('span', { class: 'sponsor-option-icon' }, icon(iconName)),
        h(
          'span',
          { class: 'sponsor-option-text' },
          h('span', { class: 'sponsor-option-title', text: title }),
          h('span', { class: 'sponsor-option-desc', text: description })
        ),
        icon('chevronRight', 'icon-sm sponsor-option-arrow')
      );

    const sponsorPanel = h(
      'div',
      { class: 'settings-tab-panel is-hidden' },
      h(
        'div',
        { class: 'sponsor-intro' },
        h('div', { class: 'sponsor-heading', text: '支持 CtrModManager' }),
        h('p', {
          class: 'sponsor-desc',
          text: '如果这个工具帮你省下了折腾 Mod 的时间，欢迎请我喝一杯。赞助完全出于自愿，不影响任何功能。'
        })
      ),
      h(
        'div',
        { class: 'sponsor-options' },
        sponsorOption('wechat', '微信', '使用微信扫码', 'is-wechat', 'wechat'),
        sponsorOption('afdian', '爱发电', '在爱发电主页持续支持', 'is-afdian', 'afdian')
      ),
      h('div', {
        class: 'field-hint',
        text: '赞助不会解锁额外功能，也不会影响后续更新。'
      })
    );

    const modalTitle = h('h2', { class: 'settings-modal-title', text: '设置' });
    const nav = h('nav', { class: 'settings-modal-nav' });
    const navButtons = new Map();

    const saveActions = h(
      'div',
      { class: 'settings-footer-actions' },
      h('button', { type: 'button', class: 'btn', onclick: () => finish(true) }, '取消'),
      h('button', { type: 'submit', class: 'btn primary' }, '保存')
    );
    const closeActions = h(
      'div',
      { class: 'settings-footer-actions is-hidden' },
      h('button', { type: 'button', class: 'btn primary', onclick: () => finish(true) }, '关闭')
    );

    const panels = new Map([
      ['general', generalPanel],
      ['about', aboutPanel],
      ['sponsor', sponsorPanel]
    ]);
    const panelTitles = { general: '设置', about: '关于', sponsor: '赞助' };

    const switchTab = (key) => {
      for (const [name, button] of navButtons) {
        button.classList.toggle('is-active', name === key);
      }
      for (const [name, panel] of panels) {
        panel.classList.toggle('is-hidden', name !== key);
      }
      modalTitle.textContent = panelTitles[key] || '设置';
      saveActions.classList.toggle('is-hidden', key !== 'general');
      closeActions.classList.toggle('is-hidden', key === 'general');
    };

    for (const [key, label, iconName] of [
      ['general', '常规', 'gear'],
      ['about', '关于', 'info'],
      ['sponsor', '赞助', 'heart']
    ]) {
      const button = h(
        'button',
        {
          type: 'button',
          class: `settings-nav-item${key === 'general' ? ' is-active' : ''}`,
          onclick: () => switchTab(key)
        },
        icon(iconName, 'icon-sm'),
        h('span', { text: label })
      );
      navButtons.set(key, button);
      nav.append(button);
    }

    const form = h(
      'form',
      {
        class: 'modal global-settings-modal',
        onsubmit: async (event) => {
          event.preventDefault();

          const mode = draft.launchMode;
          const steamPath = normalizeDriveLetter(steamInput.value.trim());
          const customLaunchPath = normalizeDriveLetter(customInput.value.trim());
          const customLaunchArgs = argsInput.value;

          if (mode === 'custom' && !customLaunchPath) {
            toast('请选择或填写自定义启动程序路径', true);
            return;
          }

          try {
            state.settings = await api.settings.update({
              launchMode: mode,
              steamPath,
              customLaunchPath,
              customLaunchArgs,
              includeSteamLaunchArgs: draft.includeSteamLaunchArgs,
              steamLaunchArgsScope: draft.steamLaunchArgsScope,
              theme: draft.theme,
              showDownloadDialog: draft.showDownloadDialog,
              autoToggleDependencies: draft.autoToggleDependencies,
              shortcutBadge: draft.shortcutBadge
            });
            await previewTheme(state.settings.theme || 'system');
            finish(false);
            render();
          } catch (error) {
            toast(errorText(error), true);
          }
        }
      },
      h(
        'div',
        { class: 'settings-modal-header' },
        modalTitle,
        h(
          'button',
          {
            type: 'button',
            class: 'btn small icon-only',
            title: '关闭',
            'aria-label': '关闭',
            onclick: () => finish(true)
          },
          icon('close', 'icon-sm')
        )
      ),
      h(
        'div',
        { class: 'settings-modal-main' },
        h('aside', { class: 'settings-modal-sidebar' }, nav),
        h('div', { class: 'settings-modal-body' }, generalPanel, aboutPanel, sponsorPanel)
      ),
      h('div', { class: 'settings-modal-footer' }, saveActions, closeActions)
    );

    const overlay = h(
      'div',
      {
        class: 'modal-overlay',
        onmousedown: (event) => {
          if (event.target === overlay) finish(true);
        }
      },
      form
    );

    const onKeyDown = (event) => {
      // 上层还叠着赞助声明等子弹窗时，ESC 只关最上层，不要把设置一起关掉
      if (els.modalRoot.lastElementChild !== overlay) return;
      if (event.key === 'Escape') finish(true);
    };

    function finish(revertTheme) {
      if (settled) return;
      settled = true;
      closed = true;
      document.removeEventListener('keydown', onKeyDown);
      overlay.remove();
      // 取消时把预览中的主题恢复成已保存的设置
      if (revertTheme) previewTheme(state.settings.theme || 'system');
    }

    els.modalRoot.append(overlay);
    document.addEventListener('keydown', onKeyDown);

    // 已经配置过 Steam 路径就不必再探测：探测会异步调用 reg.exe，没必要时不做
    if (!draft.steamPath) {
      api.settings
        .detectSteamPath()
        .then((path) => {
          if (!closed && path && !steamInput.value) steamInput.value = normalizeDriveLetter(path);
        })
        .catch(() => {});
    }
  }

  /* ---------- Download & install UI ---------- */

  const ACTIVE_DOWNLOAD_STATES = new Set(['queued', 'downloading', 'extracting', 'paused']);
  const PENDING_STEP_STATES = new Set(['pending', 'downloading', 'extracting']);
  // 可以暂停 / 继续的任务状态
  const PAUSABLE_DOWNLOAD_STATES = new Set(['queued', 'downloading', 'extracting']);

  function downloadsForCurrentProfile() {
    if (!state.gameSlug || !state.profileId) return [];
    return state.downloads.filter(
      (task) => task.game === state.gameSlug && task.profileId === state.profileId
    );
  }

  // 该 Mod（或这次安装里的某个子项）是否正在下载/安装
  function isModBusy(modKey) {
    const key = String(modKey || '').toLowerCase();
    if (!key) return false;

    return downloadsForCurrentProfile().some(
      (task) =>
        ACTIVE_DOWNLOAD_STATES.has(task.status) &&
        (task.steps || []).some(
          (step) =>
            PENDING_STEP_STATES.has(step.status) &&
            // 普通安装的 step.key 是带版本号的 fullName（Author-Mod-1.2.3）；
            // 本地导入任务的 step.key 是不带版本的包名（Author-Mod），需要精确匹配
            (String(step.key || '').toLowerCase() === key ||
              String(step.key || '')
                .toLowerCase()
                .startsWith(`${key}-`))
        )
    );
  }

  function activeDownloadCount() {
    let count = 0;

    for (const task of state.downloads) {
      if (!ACTIVE_DOWNLOAD_STATES.has(task.status)) continue;
      const pending = (task.steps || []).filter((step) =>
        PENDING_STEP_STATES.has(step.status)
      ).length;
      count += pending > 0 ? pending : 1;
    }

    // 应用更新也作为一条任务显示在标题栏「下载」里（下载中 / 可安装 / 失败待重试）
    return count + (appUpdateVisible() ? 1 : 0);
  }

  function updateDownloadsBadge() {
    if (!els.downloadsBadge) return;
    const count = activeDownloadCount();
    els.downloadsBadge.classList.toggle('is-hidden', count === 0);
    els.downloadsBadge.textContent = count > 99 ? '99+' : String(count);
  }

  // 标题栏下载按钮下方的综合进度条：统计所有正在进行的任务（全局）
  function updateDownloadsTitleProgress() {
    if (!els.downloadsProgress || !els.downloadsProgressFill) return;

    const active = state.downloads.filter((task) =>
      ACTIVE_DOWNLOAD_STATES.has(task.status)
    );
    const updateActive = updateState.status === 'downloading';

    if (active.length === 0 && !updateActive) {
      els.downloadsProgress.classList.add('is-hidden');
      if (els.downloadsButton) els.downloadsButton.title = '下载';
      return;
    }

    const total =
      active.reduce(
        (sum, task) => sum + Math.min(1, Math.max(0, task.progress || 0)),
        0
      ) + (updateActive ? Math.min(1, Math.max(0, updateState.percent / 100)) : 0);
    const percent = Math.round((total / (active.length + (updateActive ? 1 : 0))) * 100);

    els.downloadsProgress.classList.remove('is-hidden');
    els.downloadsProgressFill.style.width = `${percent}%`;
    if (els.downloadsButton) els.downloadsButton.title = `下载 · 总进度 ${percent}%`;
  }

  // 侧边栏「下载」项的总体进度：只统计正在进行的任务
  function updateDownloadsNavProgress() {
    if (!downloadsNav || !downloadsNav.progress || !downloadsNav.progressFill) return;

    const active = downloadsForCurrentProfile().filter((task) =>
      ACTIVE_DOWNLOAD_STATES.has(task.status)
    );

    if (active.length === 0) {
      downloadsNav.progress.classList.add('is-hidden');
      downloadsNav.progress.removeAttribute('title');
      return;
    }

    const total = active.reduce((sum, task) => sum + Math.min(1, Math.max(0, task.progress || 0)), 0);
    const percent = Math.round((total / active.length) * 100);

    downloadsNav.progress.classList.remove('is-hidden');
    downloadsNav.progressFill.style.width = `${percent}%`;
    downloadsNav.progress.title = `总体进度 ${percent}%`;
  }

  function onDownloadsUpdated() {
    updateDownloadsBadge();
    updateDownloadsTitleProgress();
    updateDownloadsNavProgress();
    updateWorkspaceStatus();
    if (downloadsOverview) renderDownloadsOverview();

    const count = downloadsForCurrentProfile().length;

    if (downloadsNav) {
      if (downloadsNav.count) downloadsNav.count.textContent = String(count);
    }

    if (state.view === 'game' && state.stage === 'workspace' && state.section === 'downloads') {
      if (downloadsView) {
        downloadsView.count.textContent = `${count} 个`;
        renderDownloadsList(downloadsView.list);
      } else {
        render();
      }
    }

    updateDownloadModal();
  }

  async function handleProfileUpdated(info) {
    if (!info || !state.gameSlug || info.game !== state.gameSlug) return;

    try {
      const list = await api.profiles.list(info.game);
      state.profiles = list;
      let needsRender = false;

      if (state.profileId && !list.some((profile) => profile.id === state.profileId)) {
        const tab = currentTab();
        if (tab) tab.editor = null;
        configEditor = null;
        state.profileId = null;
        state.stage = 'profiles';
        needsRender = true;
      }

      if (state.stage === 'profiles') needsRender = true;
      if (state.view === 'game' && state.stage === 'workspace' && state.section === 'mods') {
        // 只有启用/禁用变化时就地更新列表，避免整页重绘让滚动位置跳动
        needsRender = needsRender || !syncInstalledRows();
      }

      // 非「模组」页时也同步侧边栏的模组数量，避免装完后数字还是旧值
      if (state.view === 'game' && state.stage === 'workspace') {
        const profile = profileById(state.profileId);
        const countEl = els.main.querySelector('.nav-item[data-nav="mods"] .nav-count');
        if (profile && countEl) countEl.textContent = String(profile.mods.length);
      }

      if (
        state.view === 'game' &&
        state.stage === 'workspace' &&
        state.section === 'download' &&
        browserView &&
        browserView.slug === state.gameSlug
      ) {
        updateBrowserResults(state.browser, browserView.count, browserView.list, browserView.pager);
      }

      if (needsRender) render();
    } catch {
      // Ignore refresh failures; the next profile load will retry.
    }
  }

  function openModPicker(mod) {
    if (!state.gameSlug || !state.profileId) return;
    closeModPicker();

    const profile = profileById(state.profileId);
    const installedMod = profile
      ? profile.mods.find(
          (item) =>
            String(item.key || '').toLowerCase() === String(mod.fullName || '').toLowerCase()
        )
      : null;
    const installedVersion = installedMod ? String(installedMod.version || '') : '';
    const pickerWebsiteUrl = modWebsiteUrl(mod);

    let selectedVersion = null;
    let closed = false;

    const versionsArea = h(
      'div',
      { class: 'version-list' },
      h('div', { class: 'version-loading' }, '正在获取版本列表…')
    );
    const versionLabel = h('div', {
      class: 'version-label',
      text: installedVersion ? '切换版本' : '选择版本'
    });
    const startButton = h(
      'button',
      {
        type: 'button',
        class: 'btn primary',
        disabled: true
      },
      installedVersion ? '切换版本' : '开始下载'
    );

    function updateStartButton() {
      if (!selectedVersion) {
        startButton.disabled = true;
        return;
      }

      if (installedVersion && selectedVersion.versionNumber === installedVersion) {
        startButton.disabled = true;
        startButton.textContent = '当前版本';
      } else {
        startButton.disabled = false;
        startButton.textContent = installedVersion ? '切换版本' : '开始下载';
      }
    }

    const overlay = h(
      'div',
      {
        class: 'modal-overlay',
        onmousedown: (event) => {
          if (event.target === overlay) closePicker();
        }
      },
      h(
        'div',
        { class: 'modal mod-picker-modal' },
        h(
          'div',
          { class: 'mod-picker-head' },
          buildModIcon(mod),
          h(
            'div',
            { class: 'mod-picker-title' },
            h('h2', { text: mod.name }),
            h('p', { text: `by ${mod.owner}` })
          )
        ),
        h('p', { class: 'mod-picker-desc', text: mod.description || '暂无描述' }),
        versionLabel,
        versionsArea,
        h(
          'div',
          { class: 'modal-actions' },
          pickerWebsiteUrl
            ? h(
                'button',
                {
                  type: 'button',
                  class: 'btn',
                  onclick: () => {
                    api.app
                      .openExternal(pickerWebsiteUrl)
                      .catch((error) => toast(errorText(error), true));
                  }
                },
                '打开 Thunderstore'
              )
            : null,
          h('button', { type: 'button', class: 'btn', onclick: () => closePicker() }, '取消'),
          startButton
        )
      )
    );

    const onKeyDown = (event) => {
      if (event.key === 'Escape') closePicker();
    };

    function closePicker() {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKeyDown);
      overlay.remove();
      modPicker = null;
    }

    modPicker = { overlay, close: closePicker };
    document.addEventListener('keydown', onKeyDown);
    els.modalRoot.append(overlay);

    api.mods
      .versions(state.gameSlug, mod.uuid)
      .then((data) => {
        if (closed) return;
        const versions = Array.isArray(data.versions) ? data.versions : [];
        if (versions.length === 0) {
          versionsArea.replaceChildren(h('div', { class: 'version-loading', text: '没有可用版本' }));
          return;
        }

        selectedVersion = versions[0];
        versionsArea.replaceChildren();

        if (installedVersion) {
          const currentSelect = h(
            'select',
            { class: 'version-select', disabled: true },
            h('option', { value: installedVersion }, `v${installedVersion}`)
          );

          const targetSelect = h(
            'select',
            { class: 'version-select' },
            versions.map((version, index) =>
              h(
                'option',
                { value: version.versionNumber },
                `v${version.versionNumber}${index === 0 ? '（最新）' : ''}`
              )
            )
          );

          const targetMeta = h('div', { class: 'version-meta version-target-meta' });
          targetSelect.value = selectedVersion.versionNumber;

          const updateTargetMeta = () => {
            if (!selectedVersion) return;
            targetMeta.textContent = `${formatDay(selectedVersion.dateCreated)} · ${formatCompact(
              selectedVersion.downloads
            )} 次下载`;
          };

          targetSelect.addEventListener('change', () => {
            const match = versions.find(
              (version) => version.versionNumber === targetSelect.value
            );
            if (!match) return;
            selectedVersion = match;
            updateTargetMeta();
            updateStartButton();
          });

          versionsArea.append(
            h(
              'div',
              { class: 'version-switch' },
              h(
                'div',
                { class: 'version-field' },
                h('span', { class: 'version-field-label', text: '当前版本' }),
                currentSelect
              ),
              icon('chevronRight', 'icon-sm'),
              h(
                'div',
                { class: 'version-field' },
                h('span', { class: 'version-field-label', text: '目标版本' }),
                targetSelect
              )
            ),
            targetMeta
          );

          updateTargetMeta();
          updateStartButton();
          return;
        }

        versions.forEach((version, index) => {
          const row = h(
            'button',
            {
              type: 'button',
              class: `version-option${version === selectedVersion ? ' is-selected' : ''}`
            },
            h(
              'div',
              { class: 'version-main' },
              h('span', { class: 'version-number', text: `v${version.versionNumber}` }),
              index === 0 ? h('span', { class: 'tag-default', text: '最新' }) : null
            ),
            h('div', {
              class: 'version-meta',
              text: `${formatDay(version.dateCreated)} · ${formatCompact(version.downloads)} 次下载`
            })
          );

          row.addEventListener('click', () => {
            selectedVersion = version;
            for (const option of versionsArea.querySelectorAll('.version-option')) {
              option.classList.toggle('is-selected', option === row);
            }
            updateStartButton();
          });

          versionsArea.append(row);
        });

        updateStartButton();
      })
      .catch((error) => {
        if (closed) return;
        versionsArea.replaceChildren(
          h('div', { class: 'version-loading', text: `版本获取失败：${errorText(error)}` })
        );
      });

    startButton.addEventListener('click', async () => {
      if (!selectedVersion || startButton.disabled) return;

      const previousLabel = startButton.textContent;
      startButton.disabled = true;
      startButton.textContent = '处理中…';

      try {
        const task = await api.downloads.start({
          game: state.gameSlug,
          profileId: state.profileId,
          uuid: mod.uuid,
          versionNumber: selectedVersion.versionNumber,
          name: mod.name
        });

        closePicker();
        if (!state.downloads.some((item) => item.id === task.id)) {
          state.downloads = [task, ...state.downloads];
        }
        onDownloadsUpdated();
        openDownloadUi(task.id);
      } catch (error) {
        startButton.disabled = false;
        startButton.textContent = previousLabel;
        toast(errorText(error), true);
      }
    });
  }

  function closeModPicker() {
    if (modPicker) modPicker.close();
  }

  // 统一打开 Thunderstore 的 Mod 页面（manifest 里的 website_url 经常是 GitHub）
  function modWebsiteUrl(mod) {
    const key = String(mod.key || mod.fullName || '');
    const dash = key.indexOf('-');

    if (dash > 0 && state.gameSlug) {
      const owner = encodeURIComponent(key.slice(0, dash));
      const name = encodeURIComponent(key.slice(dash + 1));
      return `https://thunderstore.io/c/${encodeURIComponent(state.gameSlug)}/p/${owner}/${name}/`;
    }

    return mod.websiteUrl || null;
  }

  function lookupRemotePackage(mod) {
    const target = String(mod.key || '').toLowerCase();
    if (!target) return Promise.resolve(null);

    const match = (list) =>
      (Array.isArray(list) ? list : []).find(
        (pkg) => String(pkg.fullName || '').toLowerCase() === target
      ) || null;

    const cached = match(state.browser.packages);
    if (cached) return Promise.resolve(cached);

    return remotePackagesForGame().then((map) => map.get(target) || null);
  }

  // 查询某个 Mod 与其它 Mod 共享的文件（主进程按安装记录聚合）
  async function sharedInfoFor(modKey) {
    if (!modKey || !state.gameSlug || !state.profileId) return null;
    try {
      const map = await api.profiles.sharedFiles(state.gameSlug, state.profileId);
      if (!map) return null;
      const target = String(modKey).toLowerCase();
      const hit = Object.entries(map).find(([key]) => String(key).toLowerCase() === target);
      return hit ? hit[1] : null;
    } catch {
      return null;
    }
  }

  async function startUninstall(mod) {
    if (isModBusy(mod.key)) {
      toast('该 Mod 正在下载或安装，请稍后再卸载', true);
      return;
    }

    let plan = null;
    try {
      plan = await api.profiles.uninstallPlan(state.gameSlug, state.profileId, mod.key);
    } catch (error) {
      toast(errorText(error), true);
      return;
    }

    const dependents = Array.isArray(plan && plan.dependents) ? plan.dependents : [];
    const dependencies = Array.isArray(plan && plan.dependencies) ? plan.dependencies : [];
    const selected = new Set();

    const message = dependents.length
      ? `确定卸载 ${mod.name}？文件会从当前配置中删除。依赖它的 Mod（${dependents
          .map((item) => item.name)
          .join('、')}）可能无法正常工作。`
      : `确定卸载 ${mod.name}？文件会从当前配置中删除。`;

    const shared = await sharedInfoFor(mod.key);
    const sharedText =
      shared && shared.count > 0
        ? ` 其中 ${shared.count} 个文件与（${shared.packages.join('、')}）共享，卸载时会保留。`
        : '';

    const body = [h('p', { class: 'modal-text-block', text: message + sharedText })];

    if (dependencies.length > 0) {
      const rows = dependencies.map((dependency) => {
        const box = h('input', {
          type: 'checkbox',
          'aria-label': `一并卸载 ${dependency.name}`
        });
        box.checked = false;
        box.disabled = !dependency.removable;
        box.addEventListener('change', () => {
          if (box.checked) selected.add(dependency.key);
          else selected.delete(dependency.key);
        });

        return h(
          'label',
          { class: `uninstall-dep${dependency.removable ? '' : ' is-locked'}` },
          box,
          h(
            'span',
            { class: 'uninstall-dep-text' },
            h('span', { class: 'uninstall-dep-name', text: dependency.name }),
            h('span', {
              class: 'uninstall-dep-meta',
              text: dependency.removable
                ? `v${dependency.version || '未知'}`
                : `v${dependency.version || '未知'} · 仍被 ${dependency.requiredBy.join('、')} 使用`
            })
          )
        );
      });

      body.push(
        h(
          'div',
          { class: 'uninstall-deps' },
          h('div', { class: 'mod-detail-label', text: `依赖 ${dependencies.length} 个` }),
          h('p', {
            class: 'uninstall-hint',
            text: '勾选后一并卸载；仍被其它 Mod 使用的依赖会保留。'
          }),
          ...rows
        )
      );
    }

    const uninstallButton = h(
      'button',
      { type: 'button', class: 'btn small danger', onclick: () => runUninstall() },
      '卸载'
    );

    const overlay = h(
      'div',
      {
        class: 'modal-overlay',
        onmousedown: (event) => {
          if (event.target === overlay) close();
        }
      },
      h(
        'div',
        { class: 'modal uninstall-modal' },
        h('h2', { text: '卸载 Mod' }),
        ...body,
        h(
          'div',
          { class: 'modal-actions' },
          h('button', { type: 'button', class: 'btn small', onclick: () => close() }, '取消'),
          uninstallButton
        )
      )
    );

    const syncButtonLabel = () => {
      uninstallButton.textContent =
        selected.size > 0 ? `卸载（含 ${selected.size} 个依赖）` : '卸载';
    };
    overlay.addEventListener('change', syncButtonLabel);

    let running = false;

    async function runUninstall() {
      if (running) return;
      running = true;
      uninstallButton.disabled = true;

      try {
        await api.profiles.uninstallMods(state.gameSlug, state.profileId, [
          mod.key,
          ...selected
        ]);
        close();

        if (state.configs.game === state.gameSlug && state.configs.profileId === state.profileId) {
          state.configs = {
            game: state.gameSlug,
            profileId: state.profileId,
            files: [],
            loading: false,
            loaded: false,
            error: null
          };
        }
      } catch (error) {
        running = false;
        uninstallButton.disabled = false;
        toast(errorText(error), true);
      }
    }

    const onKeyDown = (event) => {
      if (event.key === 'Escape') close();
    };

    function close() {
      document.removeEventListener('keydown', onKeyDown);
      overlay.remove();
    }

    els.modalRoot.append(overlay);
    document.addEventListener('keydown', onKeyDown);
    overlay.querySelector('input')?.focus?.();
  }

  function openDownloadUi(taskId) {
    if (state.settings.showDownloadDialog === false) return;
    openDownloadModal(taskId);
  }

  function openDownloadModal(taskId) {
    closeDownloadModal();

    const body = h('div', { class: 'download-modal-body' });
    const overlay = h(
      'div',
      {
        class: 'modal-overlay',
        onmousedown: (event) => {
          if (event.target === overlay) closeDownloadModal();
        }
      },
      h('div', { class: 'modal download-modal' }, body)
    );

    const onKeyDown = (event) => {
      if (event.key === 'Escape') closeDownloadModal();
    };

    document.addEventListener('keydown', onKeyDown);
    els.modalRoot.append(overlay);

    activeDownloadModal = {
      id: taskId,
      overlay,
      body,
      onKeyDown,
      snapshot: null
    };

    updateDownloadModal();
  }

  function closeDownloadModal() {
    if (!activeDownloadModal) return;
    document.removeEventListener('keydown', activeDownloadModal.onKeyDown);
    activeDownloadModal.overlay.remove();
    activeDownloadModal = null;
  }

  // 下载弹窗的原地更新。
  // 实现方法：标题、卡片、底部动作各自只创建一次，之后每次进度回调只改文字 / 进度条宽度；
  // 旧实现每次回调都把整个 body replaceChildren，8 次/秒的重建会让进度条动画一直重置、GC 抖动。
  function updateDownloadModal() {
    if (!activeDownloadModal) return;

    const task =
      state.downloads.find((item) => item.id === activeDownloadModal.id) ||
      activeDownloadModal.snapshot;

    if (!task) {
      closeDownloadModal();
      return;
    }

    activeDownloadModal.snapshot = task;

    const action = task.kind === 'install' ? '下载' : '导入';
    const scrolled = activeDownloadModal.body.scrollTop;

    if (!activeDownloadModal.title) {
      activeDownloadModal.title = h('h2');
      activeDownloadModal.body.append(activeDownloadModal.title);
    }
    activeDownloadModal.title.textContent =
      task.status === 'done'
        ? `${action}完成`
        : task.status === 'error'
          ? `${action}失败`
          : task.status === 'cancelled'
            ? `已取消${action}`
            : `正在${action}`;

    // 已取消：切换到单独的「已取消下载」窗口，不保留卡片和任何按钮，点空白处关闭
    if (task.status === 'cancelled') {
      if (activeDownloadModal.card) {
        activeDownloadModal.card.remove();
        activeDownloadModal.card = null;
      }
      if (activeDownloadModal.actions) {
        activeDownloadModal.actions.remove();
        activeDownloadModal.actions = null;
        activeDownloadModal.actionKey = null;
      }
      if (!activeDownloadModal.cancelledNote) {
        activeDownloadModal.cancelledNote = h(
          'div',
          { class: 'download-cancelled-note' },
          h('p', { text: `本次${action}已取消，未下载完的文件已清理。` }),
          h('span', { text: '点击空白处关闭。' })
        );
        activeDownloadModal.body.append(activeDownloadModal.cancelledNote);
      }
      return;
    }

    if (activeDownloadModal.cancelledNote) {
      activeDownloadModal.cancelledNote.remove();
      activeDownloadModal.cancelledNote = null;
    }

    if (!activeDownloadModal.card) {
      activeDownloadModal.card = buildDownloadCard(task, { showActions: false });
      activeDownloadModal.body.append(activeDownloadModal.card);
    } else {
      const next = updateDownloadCard(activeDownloadModal.card, task, { showActions: false });
      if (next && next !== activeDownloadModal.card) activeDownloadModal.card = next;
    }

    // 下载弹窗：进行中可暂停 / 继续 + 取消下载，失败可重试；取消后切换到已取消窗口
    const actionKey =
      task.status === 'error'
        ? 'error'
        : ACTIVE_DOWNLOAD_STATES.has(task.status)
          ? `active:${task.status}`
          : 'none';

    if (actionKey !== 'none') {
      if (!activeDownloadModal.actions) {
        activeDownloadModal.actions = h('div', { class: 'modal-actions' });
        activeDownloadModal.body.append(activeDownloadModal.actions);
      }
      if (activeDownloadModal.actionKey !== actionKey) {
        activeDownloadModal.actionKey = actionKey;
        const cancelLabel = action === '下载' ? '取消下载' : '取消导入';
        const controls =
          task.status === 'error'
            ? [buildDownloadRetryButton(task)]
            : [
                task.status === 'paused'
                  ? buildDownloadResumeButton(task)
                  : PAUSABLE_DOWNLOAD_STATES.has(task.status)
                    ? buildDownloadPauseButton(task)
                    : null,
                buildDownloadCancelButton(task, cancelLabel)
              ];
        activeDownloadModal.actions.replaceChildren(...controls.filter(Boolean));
      }
    } else if (activeDownloadModal.actions) {
      activeDownloadModal.actions.remove();
      activeDownloadModal.actions = null;
      activeDownloadModal.actionKey = null;
    }

    if (scrolled > 0) activeDownloadModal.body.scrollTop = scrolled;

    // 下载完成后立即关闭，不需要用户再点确认
    if (task.status === 'done') closeDownloadModal();
  }

  function openDownloadsOverview() {
    closeDownloadsOverview();

    const body = h('div', { class: 'downloads-overview-body' });
    const overlay = h(
      'div',
      {
        class: 'modal-overlay',
        onmousedown: (event) => {
          if (event.target === overlay) closeDownloadsOverview();
        }
      },
      h(
        'div',
        { class: 'modal downloads-overview' },
        h('h2', { text: '下载' }),
        body,
        h(
          'div',
          { class: 'modal-actions' },
          h('button', { type: 'button', class: 'btn', onclick: () => closeDownloadsOverview() }, '关闭')
        )
      )
    );

    const onKeyDown = (event) => {
      if (event.key === 'Escape') closeDownloadsOverview();
    };

    downloadsOverview = { overlay, body, onKeyDown };
    els.modalRoot.append(overlay);
    document.addEventListener('keydown', onKeyDown);
    renderDownloadsOverview();
  }

  function closeDownloadsOverview() {
    if (!downloadsOverview) return;
    document.removeEventListener('keydown', downloadsOverview.onKeyDown);
    downloadsOverview.overlay.remove();
    downloadsOverview = null;
  }

  // 下载总览的原地更新。
  // 实现方法：按「游戏分组 + 任务 id」判断结构是否变化——变化时才整体重建；
  // 否则只对每张卡片调 updateDownloadCard 原地刷新进度，避免 8 次/秒重建整棵 DOM。
  function renderDownloadsOverview() {
    if (!downloadsOverview) return;

    const body = downloadsOverview.body;
    const scrollTop = body.scrollTop;
    const cards = downloadsOverview.cards || (downloadsOverview.cards = new Map());
    const hasAppUpdate = appUpdateVisible();

    if (state.downloads.length === 0 && !hasAppUpdate) {
      downloadsOverview.signature = '';
      cards.clear();
      body.replaceChildren(
        h(
          'div',
          { class: 'content-empty' },
          h('p', { text: '没有下载任务' }),
          h('span', { text: '从游戏里的「下载模组」开始添加 Mod。' })
        )
      );
      return;
    }

    const signature = [
      hasAppUpdate ? `app:${appUpdateCardKey()}` : 'app:none',
      ...state.downloads.map((task) => `${task.game}:${task.id}`)
    ].join('|');
    if (downloadsOverview.signature !== signature) {
      downloadsOverview.signature = signature;
      cards.clear();
      body.replaceChildren();

      if (hasAppUpdate) body.append(buildAppUpdateGroup());

      const groups = new Map();
      for (const task of state.downloads) {
        if (!groups.has(task.game)) groups.set(task.game, []);
        groups.get(task.game).push(task);
      }

      for (const [slug, tasks] of groups) {
        const game = findGame(slug);
        const downloading = tasks.some((task) => ACTIVE_DOWNLOAD_STATES.has(task.status));
        const groupCards = tasks.map((task) => {
          const card = buildDownloadCard(task);
          cards.set(task.id, card);
          return card;
        });

        body.append(
          h(
            'div',
            { class: 'overview-game' },
            h(
              'div',
              { class: 'overview-game-head' },
              h('strong', { text: game ? game.name : slug }),
              downloading ? h('span', { class: 'overview-game-state', text: '下载中' }) : null,
              h('span', { class: 'spacer' }),
              h(
                'button',
                {
                  type: 'button',
                  class: 'ghost-inline',
                  onclick: () => openGameDownloads(slug, tasks[0].profileId)
                },
                '打开界面'
              )
            ),
            ...groupCards
          )
        );
      }
    } else {
      const appCard = body.querySelector('.download-app-update');
      if (appCard) updateAppUpdateCard(appCard);

      for (const task of state.downloads) {
        const card = cards.get(task.id);
        if (!card) continue;
        const next = updateDownloadCard(card, task);
        if (next && next !== card) cards.set(task.id, next);
      }
    }

    if (scrollTop > 0) body.scrollTop = scrollTop;
  }

  async function openGameDownloads(slug, profileId) {
    closeDownloadsOverview();

    if (!(state.view === 'game' && state.gameSlug === slug)) {
      await openGame(slug);
    }

    if (state.gameSlug !== slug) return;

    if (state.stage === 'profiles' && state.profiles.some((profile) => profile.id === profileId)) {
      enterProfile(profileId);
    }

    if (state.stage === 'workspace' && state.profileId === profileId) {
      setSection('downloads');
    }
  }

  /* ---------- Modal & toast ---------- */

  function promptModal(options) {
    return new Promise((resolve) => {
      let settled = false;

      const input = h('input', {
        type: 'text',
        placeholder: options.placeholder || '',
        autocomplete: 'off',
        spellcheck: 'false',
        value: options.value || ''
      });

      const finish = (value) => {
        if (settled) return;
        settled = true;
        document.removeEventListener('keydown', onKeyDown);
        overlay.remove();
        resolve(value);
      };

      const form = h(
        'form',
        {
          class: 'modal',
          onsubmit: (event) => {
            event.preventDefault();
            const value = input.value.trim();
            if (!value) {
              input.focus();
              return;
            }
            finish(value);
          }
        },
        h('h2', { text: options.title }),
        h('div', { class: 'field' }, h('label', { text: options.label }), input),
        options.warning
          ? h(
              'div',
              { class: 'modal-warning' },
              icon('alert', 'icon-sm'),
              h('span', { text: options.warning })
            )
          : null,
        h(
          'div',
          { class: 'modal-actions' },
          h(
            'button',
            { type: 'button', class: 'btn', onclick: () => finish(null) },
            '取消'
          ),
          h('button', { type: 'submit', class: 'btn primary', text: options.confirmText || '确定' })
        )
      );

      const overlay = h(
        'div',
        {
          class: 'modal-overlay',
          onmousedown: (event) => {
            if (event.target === overlay) finish(null);
          }
        },
        form
      );

      const onKeyDown = (event) => {
        if (event.key === 'Escape') finish(null);
      };

      els.modalRoot.append(overlay);
      document.addEventListener('keydown', onKeyDown);
      setTimeout(() => {
        input.focus();
        if (input.value) input.select();
      }, 30);
    });
  }

  function confirmModal(options) {
    return new Promise((resolve) => {
      let settled = false;

      const finish = (value) => {
        if (settled) return;
        settled = true;
        document.removeEventListener('keydown', onKeyDown);
        overlay.remove();
        resolve(value);
      };

      const overlay = h(
        'div',
        {
          class: 'modal-overlay',
          onmousedown: (event) => {
            if (event.target === overlay) finish(false);
          }
        },
        h(
          'div',
          { class: 'modal' },
          h('h2', { text: options.title }),
          h('p', { text: options.message }),
          h(
            'div',
            { class: 'modal-actions' },
            h(
              'button',
              { type: 'button', class: 'btn', onclick: () => finish(false) },
              '取消'
            ),
            h(
              'button',
              {
                type: 'button',
                class: 'btn danger',
                onclick: () => finish(true)
              },
              options.confirmText || '确定'
            )
          )
        )
      );

      const onKeyDown = (event) => {
        if (event.key === 'Escape') finish(false);
      };

      els.modalRoot.append(overlay);
      document.addEventListener('keydown', onKeyDown);
      setTimeout(() => {
        // 默认焦点放在「取消」上：确认框多用于删除 / 卸载，不能让回车直接执行危险操作
        const button = overlay.querySelector('.btn:not(.danger)');
        if (button) button.focus();
      }, 30);
    });
  }

  function toast(message, isError) {
    const item = h('div', { class: `toast${isError ? ' error' : ''}`, text: message });
    els.toastRoot.append(item);
    setTimeout(() => {
      item.classList.add('is-leaving');
      setTimeout(() => item.remove(), 220);
    }, 2600);
  }
})();
