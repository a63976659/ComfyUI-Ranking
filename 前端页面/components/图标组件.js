// 前端页面/components/图标组件.js
// ==========================================
// 统一内联 SVG 图标
// ==========================================
// 作用：替代 Emoji 功能图标；继承 currentColor，装饰性图标对读屏隐藏。
// 关联文件：顶部导航组件.js、列表卡片组件.js、主题基础.css(.cr-icon)
// ==========================================

const ICON_PATHS = {
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.4 1.4-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V20h-2v-.5a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1-1.4-1.4.1-.1A1.7 1.7 0 0 0 8.4 15a1.7 1.7 0 0 0-1.5-1H6v-2h.9a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1 1.4-1.4.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.5V6h2v.5a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1 1.4 1.4-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.5 1H20v2h-.6a1.7 1.7 0 0 0-1.5 1Z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/>',
    key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.8-9.8"/><path d="m17 6 3 3"/><path d="m14 9 3 3"/>',
    download: '<path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M4 20h16"/>',
    fire: '<path d="M12 3c1.5 3.5 5 5.5 5 9.5a5 5 0 0 1-10 0c0-1.6.6-2.7 1.4-3.6.3 1.3 1 2.1 1.8 2.6.1-2.9.8-5.4 1.8-8.5Z"/>',
    thumbsUp: '<path d="M7 10v10H4V10h3Z"/><path d="M7 10l4-7a2 2 0 0 1 3 1.7V8h4.6a2 2 0 0 1 2 2.4l-1.3 6.6a2 2 0 0 1-2 1.6H7"/>',
    bookmark: '<path d="M6 4h12v16l-6-4-6 4V4Z"/>',
    comment: '<path d="M4 5h16v11H9l-5 4V5Z"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.6-4.6L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.6 4.6L20 16"/><path d="M20 20v-4h-4"/>',
};

export function crIcon(name, size = 16) {
    const body = ICON_PATHS[name];
    if (typeof body !== 'string') return '';
    const value = Number(size);
    const px = Number.isFinite(value) && value > 0 ? Math.min(64, Math.round(value)) : 16;
    return `<svg class="cr-icon cr-icon--${name}" width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}
