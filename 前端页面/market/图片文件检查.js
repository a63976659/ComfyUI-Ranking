/** 有界文件头检查；仅确认格式/尺寸，不代替浏览器解码和服务端审核。 */
import { IMAGE_PROCESS } from "../core/全局配置.js";

const ISO_MEDIA_BRANDS = new Set(['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1']);
const ISO_MEDIA_CONTAINERS = new Set(['meta', 'iprp', 'ipco']);

export function readImageDimensions(buffer) {
    const b = new Uint8Array(buffer), v = new DataView(buffer);
    const text = (offset, count) => String.fromCharCode(...b.subarray(offset, offset + count));
    const requireBytes = end => { if (end > b.length) throw new Error('Truncated image header'); };
    let width, height, type;
    if (b.length >= 8 && b[0] === 137 && text(1, 3) === 'PNG' && text(4, 4) === '\r\n\x1a\n') {
        requireBytes(33);
        if (v.getUint32(8) !== 13 || text(12, 4) !== 'IHDR') throw new Error('Invalid PNG header');
        width = v.getUint32(16); height = v.getUint32(20); type = 'image/png';
    } else if (text(0, 6) === 'GIF87a' || text(0, 6) === 'GIF89a') {
        requireBytes(13); width = v.getUint16(6, true); height = v.getUint16(8, true); type = 'image/gif';
    } else if (text(0, 4) === 'RIFF' && text(8, 4) === 'WEBP') {
        requireBytes(20); const chunk = text(12, 4), size = v.getUint32(16, true);
        if (v.getUint32(4, true) < size + 12) throw new Error('Invalid WebP container');
        if (chunk === 'VP8X' && size === 10) {
            requireBytes(30); width = 1 + b[24] + (b[25] << 8) + (b[26] << 16);
            height = 1 + b[27] + (b[28] << 8) + (b[29] << 16);
        } else if (chunk === 'VP8L' && size >= 5) {
            requireBytes(25); if (b[20] !== 47 || (b[24] >> 5) !== 0) throw new Error('Invalid lossless header');
            const bits = v.getUint32(21, true); width = 1 + (bits & 16383); height = 1 + ((bits >>> 14) & 16383);
        } else if (chunk === 'VP8 ' && size >= 10) {
            requireBytes(30);
            if ((b[20] & 1) || b[23] !== 157 || b[24] !== 1 || b[25] !== 42) throw new Error('Invalid VP8 frame');
            width = v.getUint16(26, true) & 16383; height = v.getUint16(28, true) & 16383;
        } else throw new Error('Unsupported WebP header');
        type = 'image/webp';
    } else if (b[0] === 255 && b[1] === 216) {
        let offset = 2;
        while (offset < b.length) {
            if (b[offset++] !== 255) throw new Error('Invalid JPEG marker');
            while (b[offset] === 255) offset++;
            requireBytes(offset + 1); const marker = b[offset++];
            if (marker === 1) continue;
            if (marker === 0 || marker === 216 || marker === 217 || marker === 218 || (marker >= 208 && marker <= 215)) break;
            requireBytes(offset + 2); const length = v.getUint16(offset);
            if (length < 2) throw new Error('Invalid JPEG segment');
            requireBytes(offset + length);
            if (marker >= 192 && marker <= 207 && ![196, 200, 204].includes(marker)) {
                if (length < 8 || b[offset + 7] === 0 || length !== 8 + 3 * b[offset + 7]) throw new Error('Invalid JPEG frame');
                height = v.getUint16(offset + 3); width = v.getUint16(offset + 5); type = 'image/jpeg'; break;
            }
            offset += length;
        }
    } else if (text(0, 2) === 'BM') {
        requireBytes(18);
        const header = v.getUint32(14, true);
        if (header === 12) { requireBytes(22); width = v.getUint16(18, true); height = v.getUint16(20, true); }
        else if (header >= 40) { requireBytes(26); width = v.getInt32(18, true); height = Math.abs(v.getInt32(22, true)); }
        else throw new Error('Invalid BMP header');
        type = 'image/bmp';
    } else if (text(4, 4) === 'ftyp') {
        const ftypSize = v.getUint32(0);
        if (ftypSize < 16 || ftypSize > b.length) throw new Error('Invalid ftyp box');
        let avif = false, heif = false;
        for (let offset = 8; offset + 4 <= ftypSize; offset += 4) {
            if (offset === 12) continue;
            const brand = text(offset, 4);
            if (brand === 'avif' || brand === 'avis') avif = true;
            else if (ISO_MEDIA_BRANDS.has(brand)) heif = true;
        }
        if (!avif && !heif) throw new Error('Unsupported media brand');
        width = height = 0;
        const visit = (start, end, depth) => {
            let offset = start;
            while (offset + 8 <= end) {
                const size = v.getUint32(offset), kind = text(offset + 4, 4);
                let header = 8, boxSize = size;
                if (size === 1) { if (offset + 16 > end) throw new Error('Truncated image header'); boxSize = Number(v.getBigUint64(offset + 8)); header = 16; }
                else if (size === 0) boxSize = end - offset;
                if (!Number.isSafeInteger(boxSize) || boxSize < header) throw new Error('Invalid media box');
                const boxEnd = offset + boxSize;
                if (boxEnd > end) {
                    if (ISO_MEDIA_CONTAINERS.has(kind)) throw new Error('Truncated image header');
                    return;
                }
                if (kind === 'ispe') {
                    if (boxSize < header + 12) throw new Error('Invalid ispe box');
                    const w = v.getUint32(offset + header + 4), h = v.getUint32(offset + header + 8);
                    if (w * h > width * height) { width = w; height = h; }
                } else if (depth < 3 && ISO_MEDIA_CONTAINERS.has(kind)) {
                    visit(offset + header + (kind === 'meta' ? 4 : 0), boxEnd, depth + 1);
                }
                offset = boxEnd;
            }
        };
        visit(0, b.length, 0);
        if (!width || !height) throw new Error('Unsupported image or dimensions exceed budget');
        type = avif ? 'image/avif' : 'image/heif';
    }
    if (!type || !Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width <= 0 || height <= 0
        || Math.max(width, height) > IMAGE_PROCESS.MAX_SOURCE_EDGE || width * height > IMAGE_PROCESS.MAX_PIXELS) {
        throw new Error('Unsupported image or dimensions exceed budget');
    }
    return { width, height, type };
}

export async function validateImageFile(file, { signal } = {}) {
    if (!Number.isSafeInteger(file?.size) || file.size <= 0 || file.size > IMAGE_PROCESS.MAX_INPUT_BYTES
        || typeof file.slice !== 'function') throw new Error('Invalid image file');
    let timer, abort;
    const aborted = () => Object.assign(new Error('Image header read aborted'), { name: 'AbortError' });
    if (signal?.aborted) throw aborted();
    try {
        const cancellation = new Promise((_, reject) => {
            abort = () => reject(aborted());
            signal?.addEventListener('abort', abort, { once: true });
        });
        const buffer = await Promise.race([
            cancellation,
            file.slice(0, IMAGE_PROCESS.HEADER_BYTES).arrayBuffer(),
            new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Image header read timed out')), IMAGE_PROCESS.TIMEOUT); })
        ]);
        return readImageDimensions(buffer);
    } finally { clearTimeout(timer); signal?.removeEventListener('abort', abort); }
}
