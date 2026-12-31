// 前端页面/components/动画音效引擎.js
// ==========================================
// ✨ 榜单切换动画与音效引擎
// ==========================================
// 功能：为各榜单提供科技感的切换动画和音效
// 动画类型：
//   - cascade: 工具/应用/推荐榜 - 瀑布式从上到下依次从左往右载入
//   - fan: 创作者榜 - 从下到上扇形载入
//   - abyss: 讨论区 - 伪3D效果，从深渊中汇聚
//   - dataflow: 任务榜 - 数据流效果，左右交替滑入
//   - tetris: 提示词 - 俄罗斯方块式逐个下坠堆积
// ==========================================

import { getSettings } from "../core/全局配置.js";

function prefersReducedMotion() {
    try { return window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true; }
    catch { return false; }
}

export function scrollCardIntoView(card) {
    const instant = !getSettings().enableAnimations || prefersReducedMotion();
    card.scrollIntoView({ behavior: instant ? 'instant' : 'smooth', block: 'center' });
}

// ==========================================
// 🔊 音效管理
// ==========================================

// 音效类型定义（使用 Web Audio API 合成科技感音效）
let audioContext = null;

// 音效参数配置表
const SOUND_CONFIGS = {
    whoosh: { type: 'sine', freqStart: 800, freqEnd: 200, duration: 0.15, gain: 0.12 },
    blip:   { type: 'sine', freqStart: 800, freqEnd: 400, duration: 0.08, gain: 0.15 },
    charge: { type: 'sine', freqStart: 150, freqEnd: 450, duration: 0.45, gain: 0.03,
               gainMid: 0.06, gainMidTime: 0.25, stopTime: 0.45 },
    pop:    { type: 'sine', freqStart: 600, freqEnd: 400, duration: 0.08, gain: 0.1 },
};

// 私信提示音：上扬双频滑音，独立于榜单动画音效开关
const MESSAGE_SOUND_CONFIG = { type: 'sine', freqStart: 880, freqEnd: 1320, duration: 0.22, gain: 0.14 };

// 通用音效合成播放函数
function _playSynthSound(ctx, config) {
    let oscillator = null;
    let gainNode = null;
    let started = false;
    let released = false;
    const release = () => {
        if (released) return;
        released = true;
        if (oscillator) {
            oscillator.onended = null;
            try { oscillator.disconnect(); } catch {}
        }
        if (gainNode) {
            try { gainNode.disconnect(); } catch {}
        }
    };
    try {
        oscillator = ctx.createOscillator();
        gainNode = ctx.createGain();
        oscillator.onended = release;
        oscillator.connect(gainNode);
        gainNode.connect(ctx.destination);
        const now = ctx.currentTime;
        const dur = config.stopTime || config.duration;
        oscillator.type = config.type;
        oscillator.frequency.setValueAtTime(config.freqStart, now);
        oscillator.frequency.exponentialRampToValueAtTime(config.freqEnd, now + config.duration);
        gainNode.gain.setValueAtTime(config.gain, now);
        if (config.gainMid !== undefined) {
            gainNode.gain.linearRampToValueAtTime(config.gainMid, now + config.gainMidTime);
        }
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + dur);
        oscillator.start(now);
        started = true;
        oscillator.stop(now + dur);
    } catch (error) {
        if (started) {
            try { oscillator.stop(); } catch {}
        }
        release();
        throw error;
    }
}

// 🔧 懒加载 AudioContext（确保在用户交互后创建）
function getAudioContext() {
    if (!audioContext && typeof AudioContext !== 'undefined') {
        try {
            audioContext = new AudioContext();
        } catch (e) {
            console.warn('AudioContext 创建失败');
            return null;
        }
    }
    return audioContext;
}

// 🔒 恢复被挂起的 AudioContext（浏览器安全策略需要用户交互）
async function resumeAudioContext() {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
        try {
            await ctx.resume();
        } catch (e) {
            console.warn('AudioContext resume 失败');
            return null;
        }
    }
    return ctx;
}

/**
 * 播放科技感音效
 * @param {string} type - 音效类型：'whoosh' | 'blip' | 'charge' | 'pop'
 */
export async function playSound(type = 'whoosh') {
    const settings = getSettings();
    if (!settings.enableSoundEffects) return;
    
    // 🔒 确保 AudioContext 已恢复（浏览器安全策略）
    const ctx = await resumeAudioContext();
    if (!ctx) return;
    
    try {
        switch (type) {
            case 'whoosh':
            case 'blip':
            case 'charge':
            case 'pop':
                if (SOUND_CONFIGS[type]) _playSynthSound(ctx, SOUND_CONFIGS[type]);
                break;
        }
    } catch (e) {
        console.warn('音效播放失败');
    }
}

/**
 * 播放新私信提示音（受 enableMessageSound 设置控制，首次交互后 AudioContext 已预热）
 */
export async function playMessageSound() {
    if (getSettings().enableMessageSound === false) return;
    const ctx = await resumeAudioContext();
    if (!ctx) return;
    try {
        _playSynthSound(ctx, MESSAGE_SOUND_CONFIG);
    } catch (e) {
        console.warn('音效播放失败');
    }
}

// ==========================================
// 🎬 动画样式注入
// ==========================================

let stylesInjected = false;

function injectAnimationStyles() {
    if (stylesInjected) return;
    stylesInjected = true;
    
    const style = document.createElement('style');
    style.id = 'comfy-animation-engine-styles';
    
    // 深渊方向动画配置（name: 方向名, tx: x偏移, ty: y偏移）
    const ABYSS_DIRS = [
        { name: 'tl', tx: -100, ty: -100 },
        { name: 'tr', tx:  100, ty: -100 },
        { name: 'bl', tx: -100, ty:  100 },
        { name: 'br', tx:  100, ty:  100 },
    ];
    const abyssKeyframes = ABYSS_DIRS.map(d =>
        `@keyframes abyss-in-${d.name} { 0% { transform: perspective(800px) translateZ(-300px) translate(${d.tx}px, ${d.ty}px) scale(0.3); opacity: 0; filter: blur(8px); } 100% { transform: perspective(800px) translateZ(0) translate(0, 0) scale(1); opacity: 1; filter: blur(0); } }`
    ).join('\n        ');
    const abyssClasses = ABYSS_DIRS.map(d =>
        `.anim-abyss-${d.name} { animation: abyss-in-${d.name} 0.6s cubic-bezier(0.23, 1, 0.32, 1) forwards; opacity: 0; }`
    ).join('\n        ');
    
    style.textContent = `
        /* ==========================================
         * 🌊 瀑布式动画 (工具/应用/推荐榜)
         * 从上到下依次从左往右载入
         * ========================================== */
        @keyframes cascade-in {
            0% {
                opacity: 0;
                transform: translateX(-30px) translateY(-20px) scale(0.9);
                filter: blur(4px);
            }
            60% {
                opacity: 0.8;
                transform: translateX(5px) translateY(0) scale(1.02);
                filter: blur(0);
            }
            100% {
                opacity: 1;
                transform: translateX(0) translateY(0) scale(1);
                filter: blur(0);
            }
        }
        
        .anim-cascade {
            animation: cascade-in 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
            opacity: 0;
        }
        
        /* ==========================================
         * 🌀 扇形动画 (创作者榜)
         * 从下到上扇形展开载入
         * ========================================== */
        @keyframes fan-in {
            0% {
                opacity: 0;
                transform: translateY(60px) rotate(-15deg) scale(0.8);
                transform-origin: center bottom;
            }
            50% {
                opacity: 0.7;
                transform: translateY(10px) rotate(5deg) scale(1.05);
            }
            100% {
                opacity: 1;
                transform: translateY(0) rotate(0) scale(1);
            }
        }
        
        .anim-fan {
            animation: fan-in 0.5s cubic-bezier(0.25, 0.8, 0.25, 1) forwards;
            opacity: 0;
        }
        
        /* ==========================================
         * 🕳️ 深渊汇聚动画 (讨论区)
         * 伪3D效果，从四面八方汇聚
         * ========================================== */
        @keyframes abyss-in {
            0% {
                opacity: 0;
                transform: perspective(800px) translateZ(-300px) scale(0.3);
                filter: blur(8px) brightness(2);
            }
            40% {
                opacity: 0.6;
                filter: blur(2px) brightness(1.2);
            }
            100% {
                opacity: 1;
                transform: perspective(800px) translateZ(0) scale(1);
                filter: blur(0) brightness(1);
            }
        }
        
        /* 不同方向的起点 */
        @keyframes abyss-in-center { 0% { transform: perspective(800px) translateZ(-400px) scale(0.1); opacity: 0; filter: blur(10px) brightness(3); } 100% { transform: perspective(800px) translateZ(0) scale(1); opacity: 1; filter: blur(0) brightness(1); } }
        ${abyssKeyframes}
        
        .anim-abyss { animation: abyss-in 0.6s cubic-bezier(0.23, 1, 0.32, 1) forwards; opacity: 0; }
        ${abyssClasses}
        .anim-abyss-center { animation: abyss-in-center 0.7s cubic-bezier(0.23, 1, 0.32, 1) forwards; opacity: 0; }
        
        /* ==========================================
         * ⚡ 数据流动画 (任务榜)
         * 电路板效果，左右交替滑入带电流
         * ========================================== */
        @keyframes dataflow-left {
            0% {
                opacity: 0;
                transform: translateX(-100%) skewX(-5deg);
                box-shadow: -20px 0 30px rgba(33, 150, 243, 0.5);
            }
            50% {
                box-shadow: 0 0 20px rgba(33, 150, 243, 0.8), 0 0 40px rgba(33, 150, 243, 0.3);
            }
            100% {
                opacity: 1;
                transform: translateX(0) skewX(0);
                box-shadow: none;
            }
        }
        
        @keyframes dataflow-right {
            0% {
                opacity: 0;
                transform: translateX(100%) skewX(5deg);
                box-shadow: 20px 0 30px rgba(255, 152, 0, 0.5);
            }
            50% {
                box-shadow: 0 0 20px rgba(255, 152, 0, 0.8), 0 0 40px rgba(255, 152, 0, 0.3);
            }
            100% {
                opacity: 1;
                transform: translateX(0) skewX(0);
                box-shadow: none;
            }
        }
        
        /* 扫描线效果 */
        @keyframes scanline {
            0% { background-position: 0 -100%; }
            100% { background-position: 0 200%; }
        }
        
        .anim-dataflow-left {
            animation: dataflow-left 0.45s cubic-bezier(0.25, 0.8, 0.25, 1) forwards;
            opacity: 0;
        }
        
        .anim-dataflow-right {
            animation: dataflow-right 0.45s cubic-bezier(0.25, 0.8, 0.25, 1) forwards;
            opacity: 0;
        }
        
        /* 任务榜扫描线叠加效果 */
        .anim-dataflow-left::before,
        .anim-dataflow-right::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: linear-gradient(
                180deg,
                transparent 0%,
                rgba(33, 150, 243, 0.1) 50%,
                transparent 100%
            );
            background-size: 100% 200%;
            animation: scanline 0.8s linear forwards;
            pointer-events: none;
            border-radius: inherit;
        }
        
        /* ==========================================
         * 🧱 俄罗斯方块堆积下坠动画 (提示词界面)
         * 重力加速坠落 → 落地挤压回弹 → lock 闪光
         * ========================================== */
        @keyframes tetris-drop {
            0% {
                opacity: 0;
                transform: translateY(-130px) scaleY(1.06) scaleX(0.96);
                box-shadow: 0 0 0 0 rgba(0, 188, 212, 0);
                animation-timing-function: cubic-bezier(0.55, 0, 1, 0.45); /* 重力加速 */
            }
            12% { opacity: 1; }
            55% {
                opacity: 1;
                transform: translateY(0) scaleY(1) scaleX(1);
                animation-timing-function: ease-out;
            }
            68% {
                /* 落地挤压 squash */
                transform: translateY(3px) scaleY(0.93) scaleX(1.05);
                box-shadow: 0 0 0 2px rgba(0, 188, 212, 0.55), 0 10px 22px rgba(0, 0, 0, 0.45);
            }
            82% {
                /* 轻微回弹 */
                transform: translateY(-4px) scaleY(1.02) scaleX(0.99);
                box-shadow: 0 0 0 1px rgba(0, 188, 212, 0.3), 0 8px 18px rgba(0, 0, 0, 0.4);
            }
            100% {
                opacity: 1;
                transform: none;
                box-shadow: none;
            }
        }
        
        /* 落定瞬间顶部高光（lock flash） */
        @keyframes tetris-flash {
            0%, 55% { opacity: 0; }
            66% { opacity: 1; }
            100% { opacity: 0; }
        }
        
        .anim-tetris {
            animation: tetris-drop 0.62s forwards;
            opacity: 0;
        }
        
        .anim-tetris::after {
            content: '';
            position: absolute;
            left: 0;
            right: 0;
            top: 0;
            height: 3px;
            background: linear-gradient(90deg, transparent, rgba(77, 208, 225, 0.9), transparent);
            opacity: 0;
            animation: tetris-flash 0.62s forwards;
            animation-delay: inherit; /* 与主体动画的逐卡阶梯延迟同步 */
            pointer-events: none;
        }
    `;
    document.head.appendChild(style);
}

// ==========================================
// 🎮 动画应用函数
// ==========================================

/**
 * 为卡片应用动画
 * @param {HTMLElement} card - 卡片元素
 * @param {string} animationType - 动画类型：'cascade' | 'fan' | 'abyss' | 'dataflow' | 'tetris'
 * @param {number} index - 卡片索引（用于计算延迟）
 * @param {number} totalVisible - 可见卡片总数
 * @param {boolean} silent - 是否静默（不播放音效），滚动补播场景使用
 */
export function applyCardAnimation(card, animationType, index, totalVisible = 10, silent = false) {
    const settings = getSettings();
    if (!settings.enableAnimations || prefersReducedMotion()) return;
    
    // 确保样式已注入
    injectAnimationStyles();
    
    // 只对可见范围内的卡片应用动画
    if (index >= totalVisible) {
        card.style.opacity = '1';
        return;
    }
    
    // 计算延迟时间（错开动画）
    const baseDelay = 50; // 基础延迟 50ms
    const delay = index * baseDelay;
    
    // 设置延迟
    card.style.animationDelay = `${delay}ms`;
    
    switch (animationType) {
        case 'cascade':
            // 瀑布式动画
            card.classList.add('anim-cascade');
            if (!silent && index === 0) playSound('whoosh');
            break;
            
        case 'fan':
            // 扇形动画（从下往上，索引越小延迟越长，形成从下到上效果）
            const fanDelay = (totalVisible - 1 - index) * baseDelay;
            card.style.animationDelay = `${fanDelay}ms`;
            card.classList.add('anim-fan');
            if (!silent && index === totalVisible - 1) playSound('whoosh');
            break;
            
        case 'abyss':
            // 深渊汇聚动画（分配不同方向）
            const directions = ['anim-abyss-tl', 'anim-abyss-tr', 'anim-abyss-bl', 'anim-abyss-br', 'anim-abyss-center'];
            const direction = directions[index % directions.length];
            card.classList.add(direction);
            if (!silent && index === 0) playSound('charge');
            break;
            
        case 'dataflow':
            // 数据流动画（左右交替）
            const isLeft = index % 2 === 0;
            card.style.position = 'relative'; // 为扫描线效果
            card.classList.add(isLeft ? 'anim-dataflow-left' : 'anim-dataflow-right');
            if (!silent && index < 3) setTimeout(() => playSound('blip'), delay);
            break;
            
        case 'tetris':
            // 俄罗斯方块堆积下坠动画（逐个坠落 + 落地挤压回弹 + lock 闪光）
            card.style.position = 'relative'; // 为 lock 闪光伪元素
            card.style.animationDelay = `${index * 90}ms`; // 90ms 逐卡间隔，堆积节奏感
            card.classList.add('anim-tetris');
            if (!silent && index < 3) setTimeout(() => playSound('blip'), index * 90 + 340); // 对齐落地瞬间
            break;
    }
    
    // 动画结束后清理类名
    card.addEventListener('animationend', () => {
        card.classList.remove(
            'anim-cascade', 'anim-fan', 
            'anim-abyss', 'anim-abyss-tl', 'anim-abyss-tr', 'anim-abyss-bl', 'anim-abyss-br', 'anim-abyss-center',
            'anim-dataflow-left', 'anim-dataflow-right', 'anim-tetris'
        );
        card.style.animationDelay = '';
    }, { once: true });
}

// ==========================================
// 👁️ 视口感知动画（滚动进入视口时补播）
// ==========================================

// 容器 -> 观察器映射（同一视图的首次渲染与分页追加复用同一观察器）
const _viewportObservers = new WeakMap();

export function stopViewportAnimations(container) {
    const observer = _viewportObservers.get(container);
    _viewportObservers.delete(container);
    observer?.disconnect();
}

/**
 * ✨ 视口感知卡片动画：
 * - 已在视口内的卡片立即依次错开播放载入动画
 * - 屏幕外的卡片在滚动进入视口时自动补播动画（每张只播一次）
 * - 基于原生 IntersectionObserver，无滚动监听开销，同一时刻仅少量卡片在动画，保证流畅度
 * @param {HTMLElement} container - 卡片容器（首次渲染与分页追加须为同一容器）
 * @param {HTMLElement[]} cards - 待观察的卡片列表
 * @param {string} animationType - 动画类型
 * @param {boolean} isFirstBatch - 是否首次渲染批次（为 true 时清理旧视图残留的观察器）
 */
export function applyViewportAnimations(container, cards, animationType, isFirstBatch = false) {
    const settings = getSettings();
    if (!settings.enableAnimations || prefersReducedMotion()) {
        stopViewportAnimations(container);
        return;
    }

    // 确保样式已注入
    injectAnimationStyles();

    // 视图重建：停止上一批残留卡片的补播观察
    if (isFirstBatch) {
        stopViewportAnimations(container);
    }

    let observer = _viewportObservers.get(container);
    if (!observer) {
        observer = new IntersectionObserver((entries) => {
            if (_viewportObservers.get(container) !== observer) return;
            // 本批进入视口的卡片，按文档顺序（从上到下）排列后错开播放
            const entering = entries
                .filter(e => e.isIntersecting)
                .sort((a, b) =>
                    (a.target.compareDocumentPosition(b.target) & Node.DOCUMENT_POSITION_FOLLOWING) ? -1 : 1
                );
            if (entering.length === 0) return;

            entering.forEach((entry, i) => {
                observer.unobserve(entry.target);
                // 仅入视图后首批播放音效，避免滚动时音效刷屏
                applyCardAnimation(entry.target, animationType, i, entering.length, observer._introPlayed);
            });
            observer._introPlayed = true;
        }, { threshold: 0.1 });
        _viewportObservers.set(container, observer);
    }

    cards.forEach(card => observer.observe(card));
}

/**
 * 获取榜单类型对应的动画类型
 * @param {string} tabId - 标签页ID
 * @returns {string} 动画类型
 */
export function getAnimationTypeForTab(tabId) {
    const animationMap = {
        'tools': 'cascade',      // 工具榜
        'skills': 'cascade',     // Skill榜
        'apps': 'cascade',       // 应用榜
        'recommends': 'cascade', // 推荐榜
        'creators': 'fan',       // 创作者榜
        'posts': 'abyss',        // 讨论区
        'tasks': 'dataflow',     // 任务榜
        'prompts': 'tetris'      // 提示词界面
    };
    return animationMap[tabId] || 'cascade';
}

/**
 * 初始化动画引擎（在应用启动时调用）
 */
export function initAnimationEngine() {
    injectAnimationStyles();
    
    // 🔒 在用户首次交互时预热 AudioContext
    const warmupAudio = () => {
        if (getSettings().enableSoundEffects || getSettings().enableMessageSound !== false) resumeAudioContext();
        document.removeEventListener('click', warmupAudio);
        document.removeEventListener('keydown', warmupAudio);
    };
    document.addEventListener('click', warmupAudio, { once: true });
    document.addEventListener('keydown', warmupAudio, { once: true });
}

// 自动初始化
initAnimationEngine();
