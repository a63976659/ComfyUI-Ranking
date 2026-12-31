import { API, UI, normalizeProfileImageUrl } from "../core/全局配置.js";

function normalizePrivateDisputeMediaURL(value, serviceBaseUrl) {
    if (typeof value !== "string" || !value || value.length > API.PROFILE_MEDIA_URL_MAX_BYTES
        || /[\u0000-\u0020\u007f\\]/.test(value)) return "";
    try {
        const base = new URL(serviceBaseUrl);
        if (!/^https?:$/i.test(base.protocol) || !base.hostname || base.username || base.password) return "";
        const parsed = new URL(value);
        if (/^https?:$/i.test(parsed.protocol) === false || parsed.protocol !== base.protocol
            || parsed.username || parsed.password || parsed.hash
            || parsed.hostname.toLowerCase() !== base.hostname.toLowerCase() || parsed.port !== base.port) return "";
        const prefix = base.pathname.replace(/\/$/, "") + "/api/dispute_media/";
        if (!parsed.pathname.startsWith(prefix)) return "";
        const mediaId = parsed.pathname.slice(prefix.length);
        if (!/^[0-9a-f]{32}$/.test(mediaId)) return "";
        const entries = [...parsed.searchParams.entries()];
        const keys = entries.map(([key]) => key);
        if (entries.length !== 3 || new Set(keys).size !== 3
            || !["expires", "scope", "signature"].every(key => keys.includes(key))) return "";
        const expires = parsed.searchParams.get("expires");
        const scope = parsed.searchParams.get("scope");
        const signature = parsed.searchParams.get("signature");
        if (!/^[0-9]{1,12}$/.test(expires) || !/^[0-9a-f]{64}$/.test(signature)
            || !/^(?:dispute|owner):[^\u0000-\u001f\u007f]{1,200}$/.test(scope)) return "";
        return value;
    } catch (_) {
        return "";
    }
}

export function disputeImageURL(value, serviceBaseUrl = API.BASE_URL) {
    if (typeof value !== "string" || !value || value.trim() !== value) return "";
    let input = value;
    if (input.startsWith("private_dispute_media/") || input.startsWith("dispute_media/")
        || /^(?:https?:\/\/|\/)[^#]*\/api\/dispute_media(?:\/|$|\?)/i.test(input)
        || input.startsWith("/api/dispute_media/")) {
        return normalizePrivateDisputeMediaURL(input, serviceBaseUrl);
    }
    if (/^uploads\/[a-zA-Z0-9_./-]+$/.test(input) && !input.split('/').includes('..')) {
        input = `${serviceBaseUrl.replace(/\/$/, "")}${API.IMAGE_PROXY_PATH}?path=${encodeURIComponent(input)}`;
    }
    if (/^(?:data:|blob:)/i.test(input)) return "";
    return normalizeProfileImageUrl(input, false, serviceBaseUrl);
}

export function normalizeDisputeEvidence(value, serviceBaseUrl = API.BASE_URL) {
    return Array.isArray(value)
        ? value.map(image => disputeImageURL(image, serviceBaseUrl)).filter(Boolean).slice(0, UI.MAX_DISPUTE_EVIDENCE) : [];
}

export function normalizeDispute(value, expectedId) {
    if (!value || typeof value !== "object" || Array.isArray(value) || value.id !== expectedId
        || !["pending", "responded", "resolved"].includes(value.status)
        || !["publisher", "assignee"].includes(value.initiator_role)
        || !["publisher", "assignee", "initiator"].every(key => typeof value[key] === "string" && value[key].trim())
        || value.initiator !== value[value.initiator_role]) return null;
    const result = { ...value };
    for (const key of ["task_id", "task_title", "publisher_name", "assignee_name", "reason", "response", "resolution_note"]) {
        result[key] = typeof value[key] === "string" ? value[key] : "";
    }
    for (const key of ["evidence", "response_evidence"]) {
        result[key] = normalizeDisputeEvidence(value[key]);
    }
    for (const key of ["publisher_avatar", "assignee_avatar"]) result[key] = normalizeProfileImageUrl(value[key]);
    for (const key of ["created_at", "responded_at", "resolved_at"]) {
        result[key] = typeof value[key] === "number" && Number.isFinite(value[key]) && value[key] >= 0 ? value[key] : null;
    }
    result.resolution_ratio = typeof value.resolution_ratio === "number" && Number.isFinite(value.resolution_ratio)
        && value.resolution_ratio >= 0 && value.resolution_ratio <= 100 ? value.resolution_ratio : null;
    return result;
}
