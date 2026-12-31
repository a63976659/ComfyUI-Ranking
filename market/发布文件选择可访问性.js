const bindings = new WeakMap();

/** onclick属性变化不触发MutationObserver，渲染时显式同步空态语义。 */
export function setPublishFilePickerAction(area, action) {
    area.onclick = action;
    bindings.get(area)?.();
}

/** 上传区域只在空态作为一个按钮；已有媒体中的原生控件保留独立语义。 */
export function bindPublishFilePicker(area, input, label, signal) {
    let disposed = false;
    input.setAttribute('aria-label', label);
    const sync = () => {
        if (disposed) return;
        const active = typeof area.onclick === 'function';
        if (active) {
            area.setAttribute('role', 'button'); area.tabIndex = 0;
            area.setAttribute('aria-label', label);
            area.setAttribute('aria-disabled', String(input.disabled));
            if (input.getAttribute('aria-busy') === 'true') area.setAttribute('aria-busy', 'true');
            else area.removeAttribute('aria-busy');
        } else {
            for (const name of ['role', 'tabindex', 'aria-label', 'aria-disabled', 'aria-busy']) area.removeAttribute(name);
        }
        for (const button of area.querySelectorAll('[data-file-picker-button]')) button.disabled = input.disabled;
    };
    const onKey = event => {
        if (disposed || signal?.aborted || input.disabled || event.target !== area || typeof area.onclick !== 'function'
            || event.isComposing || event.repeat || !['Enter', ' '].includes(event.key)) return;
        event.preventDefault(); event.stopPropagation(); area.click();
    };
    const observer = new MutationObserver(sync);
    const dispose = () => {
        if (disposed) return;
        disposed = true; observer.disconnect();
        if (bindings.get(area) === sync) bindings.delete(area); area.removeEventListener('keydown', onKey);
        signal?.removeEventListener('abort', dispose);
    };
    if (signal?.aborted) { dispose(); return dispose; }
    observer.observe(area, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });
    observer.observe(input, { attributes: true, attributeFilter: ['disabled', 'aria-busy'] });
    area.addEventListener('keydown', onKey); signal?.addEventListener('abort', dispose, { once: true });
    bindings.set(area, sync); sync(); return dispose;
}

/** 发布上传的本地文件分类；扩展名兜底覆盖浏览器未给出 MIME 的拖入文件。 */
export function publishFileKind(file) {
    const type = typeof file?.type === 'string' ? file.type.toLowerCase() : '';
    const name = typeof file?.name === 'string' ? file.name.toLowerCase() : '';
    if (type.startsWith('image/') || /\.(png|jpe?g|jfif|gif|webp|bmp|avif|heic|heif)$/.test(name)) return 'image';
    if (type.startsWith('video/') || /\.(mp4|webm|mov)$/.test(name)) return 'video';
    if (type.startsWith('audio/') || /\.(mp3|wav|m4a|ogg)$/.test(name)) return 'audio';
    if (type === 'application/json' || /\.json$/.test(name)) return 'json';
    return '';
}

/** 发布页整页接收本地文件拖入：捕获阶段阻止默认打开，按当前可用路由分发且每个文件只交给首个匹配入口。 */
export function bindPublishDropZone(area, routes, signal) {
    let disposed = false;
    const hasFiles = event => Array.from(event.dataTransfer?.types || []).includes('Files')
        || (event.type === 'drop' && event.dataTransfer?.files?.length > 0);
    const enabled = () => !disposed && !signal?.aborted && area.isConnected
        && area.getClientRects().length > 0 && routes.some(route => route.canAccept());
    const onDrag = event => {
        if (!hasFiles(event)) return;
        event.preventDefault(); event.stopImmediatePropagation();
        if (event.dataTransfer) event.dataTransfer.dropEffect = enabled() ? 'copy' : 'none';
    };
    const onDrop = event => {
        if (!hasFiles(event)) return;
        event.preventDefault(); event.stopImmediatePropagation();
        if (disposed || signal?.aborted || !area.isConnected || area.getClientRects().length === 0) return;
        const files = Array.from(event.dataTransfer?.files || []);
        if (!files.length) return;
        const buckets = new Map();
        for (const file of files) {
            for (const route of routes) {
                if (!route.canAccept() || !route.accept(file)) continue;
                if (!buckets.has(route)) buckets.set(route, []);
                buckets.get(route).push(file);
                break;
            }
        }
        for (const [route, matched] of buckets) route.onFiles(matched);
    };
    const dispose = () => {
        if (disposed) return;
        disposed = true;
        area.removeEventListener('dragenter', onDrag, true);
        area.removeEventListener('dragover', onDrag, true);
        area.removeEventListener('drop', onDrop, true);
        signal?.removeEventListener('abort', dispose);
    };
    if (signal?.aborted) { dispose(); return dispose; }
    area.addEventListener('dragenter', onDrag, true);
    area.addEventListener('dragover', onDrag, true);
    area.addEventListener('drop', onDrop, true);
    signal?.addEventListener('abort', dispose, { once: true });
    return dispose;
}
