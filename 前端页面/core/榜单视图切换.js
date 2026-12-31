import { t } from '../components/用户体验增强.js';

function cleanupView(view) {
    try { view._cleanup?.(); }
    catch { console.warn('Sidebar view cleanup failed'); }
}

// 业务视图仍负责自己的请求/事件；此边界负责原容器的挂载与代次。
export async function mountSidebarDomainView({
    contentArea, currentUser, keyword, getViewOptions, renderToken, getRenderToken,
    isMountCurrent = () => true, loadModule, factory, errorKey, afterMount,
}) {
    const isCurrent = () => renderToken === getRenderToken() && isMountCurrent();
    if (!isCurrent()) return;
    let cleaned = false;
    const cleanupOld = () => {
        if (cleaned) return;
        cleaned = true;
        Array.from(contentArea.children).forEach(cleanupView);
    };
    const load = async () => {
        if (!isCurrent()) return;
        let view;
        try {
            cleanupOld();
            if (!isCurrent()) return;
            const module = await loadModule();
            if (!isCurrent()) return;
            view = module[factory](currentUser, keyword, getViewOptions?.());
            if (!isCurrent()) {
                cleanupView(view);
                return;
            }
            contentArea.innerHTML = '';
            contentArea.appendChild(view);
            afterMount?.(module);
        } catch {
            if (!isCurrent()) return;
            cleanupOld();
            if (view) cleanupView(view);
            if (!isCurrent()) return;
            // 不输出异常原文，可能包含远端正文、路径或凭据。
            console.error('Sidebar view load failed');
            contentArea.innerHTML = '';
            const error = document.createElement('div');
            error.setAttribute('role', 'alert');
            error.className = 'sidebar-status-message sidebar-status-message--error';
            const message = document.createElement('span');
            message.textContent = `❌ ${t(errorKey)}`;
            const retry = document.createElement('button');
            retry.type = 'button';
            retry.className = 'sidebar-status-more';
            retry.textContent = t('common.retry');
            retry.addEventListener('click', () => {
                if (!isCurrent() || retry.disabled || !error.isConnected
                        || error.parentNode !== contentArea || !Array.from(contentArea.children).includes(error)) return;
                retry.disabled = true;
                void load();
            });
            error.append(message, document.createElement('br'), retry);
            contentArea.appendChild(error);
        }
    };
    await load();
}
