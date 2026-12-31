// 前端页面/social/私信提示音.js
// ==========================================
// 🔔 私信提示音检测
// ==========================================
// 作用：按会话列表快照识别新的来信并触发提示音。
// 顶部导航未读轮询与聊天面板轮询共享同一份快照，同一批新消息只响一次；
// 首次观察仅建立基线（登录后不因历史未读响铃），账号变化时重置基线。
// ==========================================

import { playMessageSound } from "../components/动画音效引擎.js";

let trackedAccount = null;
let initialized = false;
const conversations = new Map();

export function resetChatSoundState() {
    trackedAccount = null;
    initialized = false;
    conversations.clear();
}

/**
 * 观察一次会话列表；检测到新的来信时播放提示音并返回 true。
 * @param {string} account - 当前登录账号
 * @param {Array<object>} list - /api/chats/{account} 返回的会话数组
 */
export function observeChatListForSound(account, list) {
    if (typeof account !== 'string' || !account || !Array.isArray(list)) return false;
    if (trackedAccount !== account) {
        trackedAccount = account;
        initialized = false;
        conversations.clear();
    }
    let incoming = false;
    for (const chat of list) {
        if (!chat || typeof chat !== 'object' || Array.isArray(chat)) continue;
        const target = chat.target_account || chat.account || chat.receiver || chat.sender;
        if (typeof target !== 'string' || !target) continue;
        const unread = Number.isSafeInteger(chat.unread_count) && chat.unread_count >= 0 ? chat.unread_count : 0;
        const lastTime = Number.isFinite(chat.last_time) ? chat.last_time : 0;
        const lastSender = typeof chat.last_sender === 'string' ? chat.last_sender : null;
        const previous = conversations.get(target);
        conversations.set(target, { unread, lastTime });
        if (!initialized) continue;
        if (!previous) {
            if (unread > 0) incoming = true;
            continue;
        }
        if (unread > previous.unread) incoming = true;
        else if (unread > 0 && lastTime > previous.lastTime && lastSender !== null && lastSender !== account) incoming = true;
    }
    if (!initialized) {
        initialized = true;
        return false;
    }
    if (incoming) {
        void playMessageSound();
        return true;
    }
    return false;
}
