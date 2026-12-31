import { captureListRead } from "../core/榜单数据来源.js";
// ==========================================
// 🧩 提示词组件（小红书风格瀑布流列表）
// ==========================================
// 功能：图像/视频/音乐三模块、分类筛选、瀑布流展示提示词封面
//       （分类的添加/删除由云端管理界面统一管理）
// 性能优化：
//   - 本地缓存优先读取
//   - 骨架屏加载动画
//   - 动态分页加载
// 关联文件：
//   - 提示词详情组件.js (点击进入详情)
//   - 发布提示词组件.js (发布入口)
//   - 网络请求API.js (数据获取)
//   - 性能优化工具.js (缓存/骨架屏)
// ==========================================

import { createPromptCategorySync, isPromptCategoryList } from "./提示词分类同步.js";
import { getPromptPriceState } from "./价格校验.js";
import { createCardNavigationScope } from "../components/卡片导航生命周期.js";
import { api, proxyImages, captureRequestSession } from "../core/网络请求API.js";
import { showToast } from "../components/UI交互提示组件.js";
// 📦 列表缓存走 readListCache/writeListCache 统一口径；分类缓存形态不同（空数组也是
// 有效缓存态），仍用底层 setCache/getCacheWithMeta
import { setCache, getCacheWithMeta, readListCache, isEmptyListRefreshWithExistingData, createPaginationLoader, lazyLoadImages, renderListLoadError, renderListSearchMessage, getListRefreshFailureMessage } from "../components/性能优化工具.js";
import { applyViewportAnimations, stopViewportAnimations } from "../components/动画音效引擎.js";
import { t, tIfExists } from "../components/用户体验增强.js";
import { API, CACHE, getCachedProfile, getProfileWithSWR, normalizeProfileImageUrl } from "../core/全局配置.js";
import { escapeHtml, formatTime, getCacheTTL } from "../components/互动工具函数.js";  // 🧹 P2归一：局部副本已移除

// 缓存配置
const CACHE_KEY_PREFIX = CACHE.PUBLIC_LISTS.prompts.prefix.slice(0, -1);
const CATEGORIES_CACHE_PREFIX = "PromptsCategoriesCache";  // 📴 分类缓存键前缀（离线容灾）
const PAGE_SIZE = 20;

function promptListCacheKey(type, category, sort) {
    const filter = category ? `category_${JSON.stringify([category, sort])}` : `all_${sort}`;
    return `${CACHE_KEY_PREFIX}_${type}_${filter}`;
}

function readPromptListCache(type, category, sort) {
    const cached = readListCache(promptListCacheKey(type, category, sort));
    if (cached || !category) return cached;
    const legacy = readListCache(`${CACHE_KEY_PREFIX}_${type}_${category}_${sort}`);
    if (!legacy || legacy.some(item => item.category !== category ||
        (item.prompt_type != null && item.prompt_type !== type))) return null;
    return legacy;
}

// 缓存当前用户
let currentUserCache = null;

/**
 * 📴 读取本地分类缓存（含过期缓存，离线容灾）
 */
function _loadCategoriesCache(type) {
    try {
        const { value, found } = getCacheWithMeta(`${CATEGORIES_CACHE_PREFIX}_${type}`, true);
        return (found && isPromptCategoryList(value)) ? value : null;
    } catch {
        return null;
    }
}

/**
 * 📴 持久化分类缓存
 */
function _saveCategoriesCache(type, list) {
    setCache(`${CATEGORIES_CACHE_PREFIX}_${type}`, list, getCacheTTL(), true);
}

// 🔧 修复内存泄漏：保存当前筛选事件监听器引用，以便在重新创建时移除
let currentFilterHandler = null;

// 当前视图清理入口；分页器由各视图实例持有。
let activeViewCleanup = null;

// 分类数据缓存（避免重复请求）
let categoriesCache = null;

/**
 * 🔍 判断提示词是否匹配搜索关键词
 */
function _matchesSearch(prompt, keyword) {
    if (!keyword) return true;
    const tagsStr = Array.isArray(prompt.tags) ? prompt.tags.join(' ') : '';
    const text = `${prompt.title||''} ${prompt.content||''} ${prompt.category||''} ${prompt.author||''} ${tagsStr}`.toLowerCase();
    return text.includes(keyword);
}

/**
 * 🏷️ 分类双语显示（内置分类翻译，自定义分类原样）
 */
function _catLabel(name) {
    return tIfExists('promptcat.' + name, name);
}

/**
 * 📭 渲染空状态 HTML（无提示词时的占位内容）
 */
function _renderEmptyState() {
    return `
        <div class="prompt-board__empty" role="status">
            <div class="prompt-board__empty-icon" aria-hidden="true">🧩</div>
            <div class="prompt-board__empty-title">${t('prompt.no_prompts')}</div>
            <div class="prompt-board__empty-hint">${t('prompt.be_first')}</div>
        </div>
    `;
}

/**
 * 🖼️ 生成头像 HTML 字符串
 */
function _generateAvatarHtml(avatar, name) {
    avatar = normalizeProfileImageUrl(avatar);
    const initial = (name || 'U')[0].toUpperCase();
    // 🔒 XSS防护：avatar / name 均来自他人可修改的资料（昵称首字母可能是 < ），写入 HTML 前必须转义
    if (avatar) {
        return `<img class="swr-avatar prompt-card__avatar" alt="" src="${escapeHtml(avatar)}">`;
    }
    return `<div class="swr-avatar prompt-card__avatar prompt-card__avatar--initial" aria-hidden="true">${escapeHtml(initial)}</div>`;
}

/**
 * 🧩 创建提示词视图
 */
export function createPromptsView(currentUser, keyword = "", { sort: initialSort = "latest", type: initialType = "image", category: initialCategory = null, onFiltersChange, force: initialForce = false, isReadCurrent = () => true, captureReadCurrent = () => isReadCurrent } = {}) {
    const initialReadCurrent = captureReadCurrent();
    const canStartInitialRead = () => isReadCurrent() || initialReadCurrent();
    if (activeViewCleanup) activeViewCleanup();

    currentUserCache = currentUser;
    const searchKeyword = (keyword || "").substring(0, 100).toLowerCase();

    const container = document.createElement("div");
    container.className = "prompt-board";
    container.innerHTML = `
        <!-- 🎨 模块切换（图像/视频/音乐） -->
        <div id="prompt-type-tabs" class="prompt-board__types" role="group" aria-label="${escapeHtml(t('prompt.type_label'))}">
            <button type="button" class="prompt-type-tab" data-type="image">
                🎨 ${t('prompt.tab_image')}
            </button>
            <button type="button" class="prompt-type-tab" data-type="video">
                🎬 ${t('prompt.tab_video')}
            </button>
            <button type="button" class="prompt-type-tab" data-type="music">
                🎵 ${t('prompt.tab_music')}
            </button>
        </div>

        <!-- 🏷️ 分类选择条（换行自适应侧边栏宽度） -->
        <div id="prompt-category-bar" class="prompt-board__categories" role="group" aria-label="${escapeHtml(t('prompt.category_label'))}">
            <div class="prompt-board__category-loading" aria-hidden="true">⏳</div>
        </div>

        <!-- 🎯 瀑布流容器 -->
        <div id="prompts-grid" class="prompt-board__grid">
            <div id="prompts-loading" class="prompt-board__loading" role="status">
                <div class="prompt-board__loading-icon" aria-hidden="true">⏳</div>
                ${t('prompt.loading')}
            </div>
        </div>

        <!-- 加载更多 -->
        <div id="load-more-wrapper" class="prompt-board__pagination" style="display: none;">
            <button type="button" id="btn-load-more" class="prompt-board__more">
                ${t('post.load_more')}
            </button>
        </div>
    `;

    // 🔌 状态与元素引用
    let currentSort = initialSort;
    let currentType = initialType;
    let currentCategory = initialCategory;
    const notifyFilters = () => onFiltersChange?.({ type: currentType, category: currentCategory });
    let allPromptsData = [];        // 全量数据缓存
    let isLoadingFromNetwork = false;
    let listViewGeneration = 0;
    let networkRequestGeneration = 0;
    let currentPaginator = null;
    let searchPagePending = false;
    let disposed = false;
    let firstPageReady = false;
    let forceRefreshPending = initialForce === true;
    const cardNavigation = createCardNavigationScope(window, () => !disposed, {
        captureSession: captureRequestSession,
        storageKeys: [CACHE.LEGACY_KEYS.TOKEN, CACHE.LEGACY_KEYS.USER]
    });

    const promptsGrid = container.querySelector("#prompts-grid");
    const loadMoreWrapper = container.querySelector("#load-more-wrapper");
    const loadMoreBtn = container.querySelector("#btn-load-more");
    const categoryBar = container.querySelector("#prompt-category-bar");

    const continueSearchPagination = () => {
        if (disposed) return;
        if (!searchKeyword || allPromptsData.some(prompt => _matchesSearch(prompt, searchKeyword))) {
            searchPagePending = false;
            return;
        }
        if (!isReadCurrent()) {
            searchPagePending = true;
            return;
        }
        if (isLoadingFromNetwork || !currentPaginator) {
            searchPagePending = true;
            return;
        }
        searchPagePending = false;
        currentPaginator.load();
    };

    // 获取缓存Key（包含模块/分类/排序参数）
    const getCacheKey = () => `${CACHE_KEY_PREFIX}_${currentType}_${currentCategory || 'all'}_${currentSort}`;

    // 🎨 模块切换样式
    const syncTypeTabState = () => {
        container.querySelectorAll(".prompt-type-tab").forEach(btn => {
            const active = btn.dataset.type === currentType;
            btn.setAttribute("aria-pressed", String(active));
        });
    };

    // 🏷️ 渲染分类选择条（全部 + 分类；增删由云端管理界面管理）
    const renderCategoryBar = (categories) => {
        const focused = document.activeElement;
        const focusedCategory = focused && categoryBar.contains(focused) ? focused._categoryValue : undefined;
        categoryBar.innerHTML = "";
        const allChip = _createCategoryChip(t('prompt.category_all'), null, currentCategory === null);
        categoryBar.appendChild(allChip);

        (categories || []).forEach(cat => {
            categoryBar.appendChild(_createCategoryChip(_catLabel(cat), cat, currentCategory === cat));
        });
        if (focusedCategory !== undefined) {
            const replacement = [...categoryBar.children].find(chip => chip._categoryValue === focusedCategory) || allChip;
            replacement.focus({ preventScroll: true });
        }
    };

    // 🏷️ 单个分类 chip
    const _createCategoryChip = (label, value, active) => {
        const chip = document.createElement("button");
        chip.textContent = label;
        chip.type = "button";
        chip.className = "prompt-board__category";
        chip._categoryValue = value;
        chip.setAttribute("aria-pressed", String(active));
        chip.onclick = () => {
            if (disposed || !isReadCurrent() || currentCategory === value) return;
            currentCategory = value;
            notifyFilters();
            allPromptsData = [];
            resetPagination();
            loadCategoriesAndReload();
        };
        return chip;
    };

    // 📥 后台同步分类（静默，不阻塞首屏；失败保留旧缓存）
    const syncCategoriesInBackground = createPromptCategorySync({
        isCurrent: () => !disposed && isReadCurrent(),
        captureCurrent: () => {
            const readCurrent = captureReadCurrent();
            return () => !disposed && readCurrent();
        },
        getType: () => currentType,
        fetchCategories: type => api.getPromptCategories(type),
        save: (type, list) => {
            _saveCategoriesCache(type, list);
            categoriesCache = { type, list };
        },
        render: renderCategoryBar,
        onError: () => console.warn("后台更新提示词分类失败（保留本地缓存）")
    });

    // 📥 加载分类并刷新列表
    // ⚡ 完全不阻塞首屏：按"内存缓存 → localStorage 缓存 → 空分类占位"取数，
    // 立即渲染分类栏 + 立即加载列表，分类网络请求一律退到后台静默拉取，
    // 保证断网/云端不通时首屏与子界面切换与其他榜单一样秒开
    // （与插件榜/工作流/推荐榜/任务榜/讨论区的四态策略一致）
    const loadCategoriesAndReload = ({ initial = false } = {}) => {
        if (disposed || !(initial ? canStartInitialRead() : isReadCurrent())) return;
        let list = null;
        // 1. 优先内存缓存（同模块重复进入/切换）
        if (categoriesCache && categoriesCache.type === currentType) {
            list = categoriesCache.list;
        } else {
            // 2. 其次 localStorage 缓存（重启后离线可用）
            const stored = _loadCategoriesCache(currentType);
            if (stored) {
                categoriesCache = { type: currentType, list: stored };
                list = stored;
            }
        }
        // 3. 无任何缓存：先渲染仅含"全部"的分类栏占位，后台拉取到分类后自动补全
        if (!list) {
            categoriesCache = { type: currentType, list: [] };
            list = [];
        }
        renderCategoryBar(list);
        loadPrompts(1, false, false, { initial });
        syncCategoriesInBackground();
    };

    // 🚀 自动分页加载回调
    const loadMorePrompts = async (page, pageSize, { isCurrent = () => true, reportFailure } = {}) => {
        if (disposed || !isCurrent() || !isReadCurrent()) return [];
        const readCurrent = captureReadCurrent();
        try {
            const readResponse = captureListRead(promptListCacheKey(currentType, currentCategory, currentSort));
            const res = await api.getPrompts(currentType, currentCategory, page, pageSize, currentSort, {
                isResponseCurrent: () => !disposed && isCurrent() && readCurrent()
            });
            if (disposed || !isCurrent()) return [];
            if (!readCurrent()) {
                currentPaginator?.invalidate();
                continueSearchPagination();
                return [];
            }
            const responseData = readResponse(res);
            const prompts = responseData.data;

            if (prompts.length === 0) {
                if (searchKeyword && !allPromptsData.some(prompt => _matchesSearch(prompt, searchKeyword))) {
                    renderListSearchMessage(promptsGrid, t('pagination.search_empty'));
                } else {
                    promptsGrid.querySelector('.list-search-message')?.remove();
                }
                return [];
            }

            allPromptsData = [...allPromptsData, ...proxyImages(prompts)];

            // 搜索过滤
            let displayPrompts = prompts.filter(p => _matchesSearch(p, searchKeyword));

            // 渲染卡片
            const newCards = [];
            displayPrompts.forEach(p => {
                promptsGrid.querySelector('.list-search-message')?.remove();
                const card = createPromptCard(p, currentUser, () => !disposed, cardNavigation.capture);
                newCards.push(card);
                promptsGrid.appendChild(card);
            });

            // ✨ 视口感知动画：追加卡片复用同一观察器
            if (newCards.length > 0) {
                applyViewportAnimations(promptsGrid, newCards, 'tetris', false);
            }

            // 图片懒加载
            lazyLoadImages(promptsGrid);

            const confirmedEnd = prompts.length < pageSize && Number.isSafeInteger(res.total)
                && res.total >= (page - 1) * pageSize + prompts.length
                && page * pageSize >= res.total;
            if (confirmedEnd && searchKeyword && !allPromptsData.some(prompt => _matchesSearch(prompt, searchKeyword))) {
                renderListSearchMessage(promptsGrid, t('pagination.search_empty'));
            }
            if (confirmedEnd) loadMoreWrapper.style.display = "none";
            return confirmedEnd ? [] : prompts;
        } catch (err) {
            if (disposed || !isCurrent()) return [];
            if (!readCurrent()) {
                currentPaginator?.invalidate();
                continueSearchPagination();
                return [];
            }
            console.error("分页加载提示词失败");
            promptsGrid.querySelector('.list-search-message')?.remove();
            reportFailure?.(err);
            return null;
        }
    };

    // 隐藏预加载也需保留分页器；实际加载由 canLoad 复核导航代次。
    const startAutoPagination = () => {
        if (disposed) return;
        if (currentPaginator) {
            currentPaginator.stop();
        }

        const scrollContainer = container.closest('.sidebar-scroll-container') || container;

        currentPaginator = createPaginationLoader({
            container: scrollContainer,
            focusContainer: promptsGrid,
            canLoad: () => !disposed && isReadCurrent() && firstPageReady && allPromptsData.length > 0 && !isLoadingFromNetwork,
            loadMore: loadMorePrompts,
            pageSize: PAGE_SIZE,
            threshold: 200,
            autoFill: () => Boolean(searchKeyword) && !allPromptsData.some(prompt => _matchesSearch(prompt, searchKeyword)),
            t
        });

        currentPaginator.start();
    };

    // 🚀 重置分页器（切换模块/分类/排序时）
    const resetPagination = () => {
        if (disposed) return;
        if (currentPaginator) {
            currentPaginator.reset();
        }
    };

    // 排序字段映射（简单字段排序）
    const SORT_FIELDS = {
        likes: 'likes', favorites: 'favorites', views: 'views', daily_views: 'daily_views'
    };

    // 🔄 本地排序函数
    const sortPromptsLocally = (prompts, sortBy) => {
        const sorted = [...prompts]; // 不修改原数组
        const field = SORT_FIELDS[sortBy];
        if (field) {
            sorted.sort((a, b) => (b[field] || 0) - (a[field] || 0));
            return sorted;
        }
        // latest
        sorted.sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
        return sorted;
    };

    // 🎯 监听外部筛选变化事件（侧边栏排序下拉）
    const handleFilterChange = (e) => {
        if (disposed || !isReadCurrent()) return;
        const { sort } = e.detail;
        if (sort) {
            listViewGeneration++;
            currentSort = sort;
            firstPageReady = false;

            // 🚀 重置分页器
            resetPagination();

            // 🚀 本地排序优先：已有数据时直接本地排序渲染
            if (allPromptsData.length > 0) {
                const cached = readPromptListCache(currentType, currentCategory, currentSort);
                if (cached) {
                    allPromptsData = proxyImages(cached);
                    firstPageReady = true;
                }
                renderPromptsFromCache(cached ? allPromptsData : sortPromptsLocally(allPromptsData, currentSort), true);
                // 后台静默刷新最新数据
                silentRefresh();
            } else {
                // 无数据时走正常网络加载
                loadPrompts(1, false);
            }
        }
    };

    // 🔧 修复内存泄漏：先移除旧的监听器，再添加新的
    if (currentFilterHandler) {
        window.removeEventListener("comfy-prompts-filter-change", currentFilterHandler);
    }
    currentFilterHandler = handleFilterChange;
    window.addEventListener("comfy-prompts-filter-change", handleFilterChange);

    // 监听外部刷新事件（详情页互动后通知列表刷新）
    const refreshHandler = () => {
        if (disposed || !isReadCurrent()) return;
        listViewGeneration++;
        if (currentPaginator?.isLoading) {
            currentPaginator.stop();
            currentPaginator.start();
        }
        silentRefresh();
    };
    window.addEventListener("comfy-prompts-refresh", refreshHandler);

    // 显示骨架屏
    const showSkeleton = () => {
        promptsGrid.innerHTML = `<div class="prompt-board__loading prompt-board__loading--skeleton" role="status">${t('prompt.loading')}</div>`;
        for (let i = 0; i < 4; i++) {
            const skeletonCard = document.createElement("div");
            skeletonCard.className = "prompt-board__skeleton";
            skeletonCard.setAttribute("aria-hidden", "true");
            skeletonCard.innerHTML = `
                <div class="prompt-board__skeleton-cover"></div>
                <div class="prompt-board__skeleton-body">
                    <div class="prompt-board__skeleton-line"></div>
                    <div class="prompt-board__skeleton-line prompt-board__skeleton-line--short"></div>
                </div>
            `;
            promptsGrid.appendChild(skeletonCard);
        }
    };

    const loadPrompts = async (page = 1, append = false, forceRequest = false, { initial = false } = {}) => {
        if (disposed || !(initial ? canStartInitialRead() : isReadCurrent())) return;
        const readCurrent = captureReadCurrent();
        const forceRefresh = !append && page === 1 && (forceRefreshPending || forceRequest === true);
        if (forceRefresh) forceRefreshPending = false;
        if (!append && page === 1) firstPageReady = false;
        const viewGeneration = !append && page === 1 ? ++listViewGeneration : listViewGeneration;
        const requestedType = currentType;
        const requestedCategory = currentCategory;
        const requestedSort = currentSort;
        const cacheKey = promptListCacheKey(requestedType, requestedCategory, requestedSort);

        // ✅ 优先从本地缓存读取（含过期缓存：离线容灾，与插件榜/工作流/推荐榜策略一致）
        if (!append && page === 1) {
            const cachedData = readPromptListCache(requestedType, requestedCategory, requestedSort);
            if (cachedData) {
                firstPageReady = true;
                allPromptsData = proxyImages(cachedData);
                renderPromptsFromCache(allPromptsData, true);
                // 后台静默更新
                silentRefresh({ notifyFailure: forceRefresh, useBackgroundBudget: !forceRefresh }).finally(() => {
                    if (disposed || viewGeneration !== listViewGeneration) return;
                    continueSearchPagination();
                });
                return;
            }
        }

        let requestGeneration = null;
        try {
            if (!append) {
                showSkeleton();
            }

            requestGeneration = ++networkRequestGeneration;
            isLoadingFromNetwork = true;
            const readResponse = captureListRead(cacheKey);
            let requestOptions = null;
            if (forceRefresh) requestOptions = { noCache: true };
            else if (!append && page === 1) requestOptions = { cacheEmpty: false };
            const res = await api.getPrompts(requestedType, requestedCategory, page, PAGE_SIZE, requestedSort, {
                ...requestOptions,
                isResponseCurrent: () => !disposed && readCurrent()
            });
            if (!readCurrent()) {
                if (requestGeneration !== networkRequestGeneration) return;
                isLoadingFromNetwork = false;
                return;
            }
            if (viewGeneration !== listViewGeneration || requestGeneration !== networkRequestGeneration) {
                if (requestGeneration === networkRequestGeneration) {
                    isLoadingFromNetwork = false;
                    silentRefresh();
                }
                return;
            }
            const responseData = readResponse(res);
            const prompts = responseData.data;
            if (page === 1) firstPageReady = true;
            const total = res.total || 0;
            isLoadingFromNetwork = false;

            // 缓存第一页数据
            if (page === 1) {
                allPromptsData = proxyImages(prompts);
                responseData.write(getCacheTTL());  // 存原始数据，离线时经图片代理后可展示
            } else {
                allPromptsData = [...allPromptsData, ...proxyImages(prompts)];
            }

            if (!append) {
                promptsGrid.innerHTML = "";
            }

            // 🔍 搜索过滤
            let displayPrompts = prompts.filter(p => _matchesSearch(p, searchKeyword));

            if (displayPrompts.length === 0 && page === 1) {
                if (searchKeyword) {
                    promptsGrid.innerHTML = "";
                    renderListSearchMessage(promptsGrid, total > PAGE_SIZE ? t('pagination.searching') : t('pagination.search_empty'));
                    if (total > PAGE_SIZE) {
                        startAutoPagination();
                        continueSearchPagination();
                    } else {
                        loadMoreWrapper.style.display = "none";
                    }
                } else {
                    promptsGrid.innerHTML = _renderEmptyState();
                    loadMoreWrapper.style.display = "none";
                }
                return;
            }

            // 渲染卡片
            const cards = [];
            displayPrompts.forEach(p => {
                const card = createPromptCard(p, currentUser, () => !disposed, cardNavigation.capture);
                cards.push(card);
                promptsGrid.appendChild(card);
            });

            // ✨ 应用视口感知动画（prompts-grid 的 overflow-y:auto 会裁剪坠落起始段，卡片从容器上沿内侧滑入）；滚动/分页进入视口的卡片自动补播
            applyViewportAnimations(promptsGrid, cards, 'tetris', !append);

            // 🚀 图片懒加载
            lazyLoadImages(promptsGrid);

            // 🚀 启动自动分页（首屏加载完成后）
            if (!append && page === 1) {
                startAutoPagination();
            }

            // 显示/隐藏加载更多（基于过滤后的数据）
            const loadedCount = page * PAGE_SIZE;
            if (loadedCount < total) {
                loadMoreWrapper.style.display = "block";
            } else {
                loadMoreWrapper.style.display = "none";
            }

        } catch (err) {
            if (disposed) return;
            if (!readCurrent()) {
                if (requestGeneration !== networkRequestGeneration) return;
                isLoadingFromNetwork = false;
                return;
            }
            if (viewGeneration !== listViewGeneration || requestGeneration !== networkRequestGeneration) {
                if (requestGeneration !== networkRequestGeneration) return;
                isLoadingFromNetwork = false;
                silentRefresh();
                return;
            }
            isLoadingFromNetwork = false;
            console.error("加载提示词失败");
            // 网络失败时尝试从缓存读取（包括过期缓存，离线容灾）
            if (!append) {
                const cachedData = readPromptListCache(requestedType, requestedCategory, requestedSort);
                if (cachedData) {
                    firstPageReady = true;
                    allPromptsData = proxyImages(cachedData);
                    renderPromptsFromCache(allPromptsData);
                    showToast(getListRefreshFailureMessage(err, t, 'feedback.load_failed_cached'), "warning");
                } else {
                    renderListLoadError(promptsGrid, t('prompt.load_failed'), () => {
                        if (disposed || isLoadingFromNetwork || requestedType !== currentType || requestedCategory !== currentCategory || requestedSort !== currentSort) return;
                        return loadPrompts(1, false, forceRefresh);
                    }, t, err);
                }
            }
        }
    };

    // 从缓存渲染提示词列表
    const renderPromptsFromCache = (prompts, deferSearchScan = false) => {
        const restoreFocus = cardNavigation.captureListFocus(promptsGrid);
        promptsGrid.innerHTML = "";

        // 🔍 搜索过滤
        const filteredPrompts = prompts.filter(p => _matchesSearch(p, searchKeyword));

        if (filteredPrompts.length === 0) {
            if (searchKeyword) {
                renderListSearchMessage(promptsGrid, t(prompts.length ? 'pagination.searching' : 'pagination.search_empty'));
                if (prompts.length) startAutoPagination();
                loadMoreWrapper.style.display = "none";
                if (prompts.length && !deferSearchScan) continueSearchPagination();
                else if (prompts.length && !isReadCurrent()) searchPagePending = true;
            } else {
                promptsGrid.innerHTML = _renderEmptyState();
                loadMoreWrapper.style.display = "none";
            }
            restoreFocus();
            return;
        }

        // 渲染第一页
        const firstPage = filteredPrompts.slice(0, PAGE_SIZE);
        const cards = [];
        firstPage.forEach(p => {
            const card = createPromptCard(p, currentUser, () => !disposed, cardNavigation.capture);
            cards.push(card);
            promptsGrid.appendChild(card);
        });

        // ✨ 应用视口感知动画
        applyViewportAnimations(promptsGrid, cards, 'tetris', true);

        // 🚀 图片懒加载
        lazyLoadImages(promptsGrid);

        // 🚀 启动自动分页
        startAutoPagination();

        // 显示加载更多
        if (firstPageReady && (prompts.length >= PAGE_SIZE || filteredPrompts.length > PAGE_SIZE)) {
            loadMoreWrapper.style.display = "block";
        } else {
            loadMoreWrapper.style.display = "none";
        }
        restoreFocus();
    };

    // 后台静默更新
    const silentRefresh = async ({ notifyFailure = false, useBackgroundBudget = true } = {}) => {
        if (disposed || isLoadingFromNetwork || !isReadCurrent()) return;
        const readCurrent = captureReadCurrent();
        const viewGeneration = listViewGeneration;
        const requestedType = currentType;
        const requestedCategory = currentCategory;
        const requestedSort = currentSort;
        const cacheKey = promptListCacheKey(requestedType, requestedCategory, requestedSort);
        const requestGeneration = ++networkRequestGeneration;
        try {
            isLoadingFromNetwork = true;
            const readResponse = captureListRead(cacheKey);
            const res = await api.getPrompts(requestedType, requestedCategory, 1, PAGE_SIZE, requestedSort, {
                noCache: true,
                isResponseCurrent: () => !disposed && readCurrent(),
                ...(useBackgroundBudget ? {
                    timeout: API.BACKGROUND_TIMEOUT,
                    retries: API.BACKGROUND_RETRIES
                } : {})
            });
            if (!readCurrent()) {
                if (requestGeneration !== networkRequestGeneration) return;
                isLoadingFromNetwork = false;
                if (!disposed && isReadCurrent() && (!firstPageReady || viewGeneration !== listViewGeneration)) silentRefresh();
                return;
            }
            if (viewGeneration !== listViewGeneration || requestGeneration !== networkRequestGeneration) {
                if (requestGeneration === networkRequestGeneration) {
                    isLoadingFromNetwork = false;
                    silentRefresh();
                }
                return;
            }
            const responseData = readResponse(res);
            const prompts = responseData.data;
            isLoadingFromNetwork = false;

            if (isEmptyListRefreshWithExistingData(prompts, allPromptsData)) {
                console.warn(`🛡️ 提示词 ${requestedType}/${requestedSort} 后台返回空列表，保留当前数据与缓存`);
                if (!firstPageReady && searchKeyword && !allPromptsData.some(prompt => _matchesSearch(prompt, searchKeyword))) {
                    renderListSearchMessage(promptsGrid, t('pagination.search_empty'));
                    loadMoreWrapper.style.display = "none";
                    searchPagePending = false;
                    return;
                }
            } else {
                // 更新缓存
                responseData.write(getCacheTTL());

                // 对比新旧数据，有变化时重新渲染
                if (!firstPageReady || _promptsDataChanged(allPromptsData.slice(0, PAGE_SIZE), prompts)) {
                    firstPageReady = true;
                    console.log(`✅ 提示词 ${currentType}/${currentSort} 检测到新数据，执行静默更新`);
                    allPromptsData = proxyImages(prompts);
                    renderPromptsFromCache(allPromptsData);
                } else {
                    allPromptsData = [...proxyImages(prompts), ...allPromptsData.slice(PAGE_SIZE)];
                }
            }
        } catch (err) {
            if (!readCurrent()) {
                if (requestGeneration !== networkRequestGeneration) return;
                isLoadingFromNetwork = false;
                if (!disposed && isReadCurrent() && (!firstPageReady || viewGeneration !== listViewGeneration)) silentRefresh();
                return;
            }
            if (viewGeneration !== listViewGeneration || requestGeneration !== networkRequestGeneration) {
                if (requestGeneration === networkRequestGeneration) {
                    isLoadingFromNetwork = false;
                    silentRefresh();
                }
                return;
            }
            isLoadingFromNetwork = false;
            console.warn("后台更新提示词失败（保留当前内容）");
            if (!firstPageReady && allPromptsData.length) {
                promptsGrid.querySelector('.list-search-message')?.remove();
                renderListLoadError(promptsGrid, t('prompt.load_failed'), () => {
                    if (viewGeneration === listViewGeneration) return silentRefresh();
                }, t, err, { preserveContent: true, describeCache: false });
            }
            if (notifyFailure === true) showToast(getListRefreshFailureMessage(err, t), 'warning');
        }
        continueSearchPagination();
    };

    /** 对比提示词数据是否有变化 */
    const _promptsDataChanged = (oldData, newData) => {
        if (!oldData || !newData) return true;
        if (oldData.length !== newData.length) return true;
        const checkCount = oldData.length;
        const COMPARE_FIELDS = ['likes', 'favorites', 'views', 'daily_views', 'comments'];
        const contentFields = ["title", "content", "category", "prompt_type", "media_type", "price", "created_at", "author", "author_name"];
        const mediaFields = ["cover_image", "author_avatar"];
        const normalizedImage = value => typeof value === 'string'
            ? proxyImages({ cover_image: value }).cover_image : value;
        for (let i = 0; i < checkCount; i++) {
            if ((oldData[i].id) !== (newData[i].id)) return true;
            for (const field of contentFields) {
                if (!Object.is(oldData[i][field], newData[i][field])) return true;
            }
            for (const field of mediaFields) {
                if (!Object.is(normalizedImage(oldData[i][field]), normalizedImage(newData[i][field]))) return true;
            }
            const oldTags = Array.isArray(oldData[i].tags) ? oldData[i].tags : [];
            const newTags = Array.isArray(newData[i].tags) ? newData[i].tags : [];
            if (oldTags.length !== newTags.length || oldTags.some((value, index) => !Object.is(value, newTags[index]))) return true;
            for (const f of COMPARE_FIELDS) {
                if ((oldData[i][f] || 0) !== (newData[i][f] || 0)) return true;
            }
        }
        return false;
    };

    // 🎨 模块切换（图像/视频/音乐）
    container.querySelectorAll(".prompt-type-tab").forEach(btn => {
        btn.onclick = () => {
            if (disposed || !isReadCurrent() || btn.dataset.type === currentType) return;
            currentType = btn.dataset.type;
            currentCategory = null;
            notifyFilters();
            allPromptsData = [];
            syncTypeTabState();
            resetPagination();
            loadCategoriesAndReload();
        };
    });

    // 加载更多按钮
    loadMoreBtn.onclick = () => {
        if (disposed || !isReadCurrent()) return;
        currentPaginator?.load();
    };

    // 初始加载
    syncTypeTabState();
    queueMicrotask(() => {
        if (!disposed && canStartInitialRead()) loadCategoriesAndReload({ initial: true });
    });
    const resumePendingSearch = () => {
        if (searchPagePending) continueSearchPagination();
    };
    window.addEventListener("comfy-route-back", resumePendingSearch);

    // 🔧 组件生命周期清理方法
    container._cleanup = () => {
        if (disposed) return;
        disposed = true;
        cardNavigation.dispose();
        if (activeViewCleanup === container._cleanup) activeViewCleanup = null;
        listViewGeneration++;
        networkRequestGeneration++;
        stopViewportAnimations(promptsGrid);
        // 清理筛选事件监听器
        window.removeEventListener("comfy-prompts-filter-change", handleFilterChange);
        if (currentFilterHandler === handleFilterChange) currentFilterHandler = null;
        // 清理刷新事件监听器
        window.removeEventListener("comfy-prompts-refresh", refreshHandler);
        window.removeEventListener("comfy-route-back", resumePendingSearch);
        // 如果有分页器，停止它
        const stoppedPaginator = currentPaginator;
        currentPaginator = null;
        try { stoppedPaginator?.stop(); } catch { console.warn("榜单分页器清理失败"); }
    };

    activeViewCleanup = container._cleanup;
    return container;
}

/**
 * 🎴 创建单个提示词卡片（小红书风格）
 */
function createPromptCard(prompt, currentUser = currentUserCache, isCurrent = () => true, captureNavigation = () => isCurrent) {
    const card = document.createElement("div");
    card.className = "business-list-card prompt-card";
    if (typeof prompt.id === 'string' || (typeof prompt.id === 'number' && Number.isFinite(prompt.id))) {
        card._rankingListId = String(prompt.id);
    }

    // 格式化时间
    const timeStr = formatTime(prompt.created_at);

    // 判断是否为视频封面
    const isVideo = prompt.media_type === "video";
    const coverPlaceholder = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="200" height="200"%3E%3Crect fill="%23222" width="200" height="200"/%3E%3C/svg%3E';
    const initialAuthor = isCurrent() && typeof prompt.author === 'string' ? getCachedProfile(prompt.author) : null;
    const initialAuthorName = [initialAuthor?.name, prompt.author_name, prompt.author].find(value => typeof value === 'string' && value) || '';

    // 价格徽标
    const priceState = getPromptPriceState(prompt.price);
    const priceHtml = priceState !== 'free'
        ? `<span class="prompt-card__badge prompt-card__badge--paid">💎 ${escapeHtml(priceState === 'paid' ? prompt.price : t('common.unknown'))}</span>`
        : `<span class="prompt-card__badge prompt-card__badge--free">${t('prompt.free')}</span>`;

    card.innerHTML = `
        <!-- 封面图 -->
        <div class="prompt-card__cover">
            <img class="prompt-card__image" src="${escapeHtml(prompt.cover_image || coverPlaceholder)}" alt="">
            ${isVideo ? `
            <!-- 视频播放按钮 -->
            <div class="prompt-card__play">
                <div class="prompt-card__play-icon"></div>
            </div>
            ` : ''}
            <!-- 价格徽标 -->
            <div class="prompt-card__price">
                ${priceHtml}
            </div>
            <!-- 🔒 付费锁标识 -->
            ${priceState !== 'free' ? `
            <div class="prompt-card__lock">🔒</div>
            ` : ''}
        </div>

        <!-- 内容区 -->
        <div class="prompt-card__body">
            <!-- 标题 -->
            <button type="button" class="business-list-card__title">
                ${escapeHtml(prompt.title)}
            </button>

            <!-- 分类标签 -->
            <div class="prompt-card__tags">
                <span class="prompt-card__badge prompt-card__badge--category">${escapeHtml(_catLabel(prompt.category || ''))}</span>
                ${(Array.isArray(prompt.tags) && prompt.tags.length) ? prompt.tags.slice(0, 3).map(tag => `<span class="prompt-card__badge prompt-card__badge--tag">#${escapeHtml(tag)}</span>`).join('') : ''}
            </div>

            <!-- 作者信息（SWR 缓存头像） -->
            <div class="business-list-card__author prompt-card__author">${_generateAvatarHtml('', initialAuthorName)}<span class="swr-name prompt-card__name">${escapeHtml(initialAuthorName)}</span></div>

            <!-- 互动数据 -->
            <div class="prompt-card__stats">
                <span>❤️ ${escapeHtml(prompt.likes || 0)}</span>
                <span>🔖 ${escapeHtml(prompt.favorites || 0)}</span>
                <span>🔥 ${escapeHtml(prompt.views || 0)}</span>
                <span class="prompt-card__time">${escapeHtml(timeStr)}</span>
            </div>
        </div>
    `;

    // 🚀 SWR 头像渲染：先从缓存读取，后台静默校对
    setTimeout(() => {
        if (!isCurrent() || !card.isConnected) return;
        const authorContainer = card.querySelector(".business-list-card__author");
        if (!authorContainer) return;

        const account = prompt.author;
        const cached = initialAuthor;
        const avatar = normalizeProfileImageUrl(cached?.avatar) || normalizeProfileImageUrl(prompt.author_avatar);
        const name = initialAuthorName;

        if (avatar) {
            const avatarEl = authorContainer.querySelector('.swr-avatar');
            if (avatarEl) avatarEl.outerHTML = _generateAvatarHtml(avatar, name);
        }

        // 后台静默校对
        const updateAuthor = (profile) => {
            if (!isCurrent() || !card.isConnected) return;
            const avatarEl = authorContainer.querySelector('.swr-avatar');
            const nameEl = authorContainer.querySelector('.swr-name');
            const avatar = normalizeProfileImageUrl(profile?.avatar);
            if (avatarEl && avatar) {
                if (avatarEl.tagName === 'IMG') {
                    if (avatarEl.getAttribute('src') !== avatar) avatarEl.src = avatar;
                } else {
                    avatarEl.outerHTML = _generateAvatarHtml(avatar, typeof profile.name === 'string' && profile.name ? profile.name : name);
                }
            }
            if (nameEl && typeof profile.name === 'string' && profile.name && nameEl.textContent !== profile.name) {
                nameEl.textContent = profile.name;
            }
        };
        const latestCached = getProfileWithSWR(account, api.getUserProfile, updateAuthor);
        if (latestCached) updateAuthor(latestCached);
    }, 0);

    const cover = card.querySelector('.prompt-card__image');
    if (cover && prompt.cover_image) cover.onerror = () => {
        cover.onerror = null;
        cover.src = coverPlaceholder;
    };

    let opening = false;
    card.onclick = async () => {
        if (opening || !isCurrent() || !card.isConnected) return;
        const isNavigationCurrent = captureNavigation();
        if (!isNavigationCurrent()) { showToast(t('auth.reopen_list'), 'warning'); return; }
        opening = true;
        card.setAttribute('aria-busy', 'true');
        try {
            const module = await import("./提示词详情组件.js");
            if (!isNavigationCurrent() || !card.isConnected || !card.getClientRects().length) return;
            const view = module.createPromptDetailView(prompt.id, currentUser);
            if (!isNavigationCurrent() || !card.isConnected) { view._cleanup?.(); return; }
            const returnFocus = card.querySelector('.business-list-card__title');
            const entryFocus = view.querySelector("#btn-back-prompt-detail");
            window.dispatchEvent(new CustomEvent("comfy-route-view", { detail: { view, entryFocus, returnFocus } }));
        } catch {
            if (isNavigationCurrent() && card.isConnected && card.getClientRects().length) showToast(t('prompt.load_failed'), 'error');
        } finally {
            opening = false;
            card.removeAttribute('aria-busy');
        }
    };

    return card;
}
