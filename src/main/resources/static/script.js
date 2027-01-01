/* =====================================================
   VEYRA — CHAT SYSTEM
   ===================================================== */

/* =====================================================
   CONFIG
   ===================================================== */

const API_BASE =
    window.VEYRA_API_BASE ||
    (location.protocol === "file:"
        ? "http://localhost:8080"
        : "");

/* =====================================================
   EXPLORE STORIES
   ===================================================== */

const exploreBtn =
    document.getElementById("exploreBtn");

if (exploreBtn) {

    exploreBtn.addEventListener("click", () => {

        window.location.hash = "#stories";

    });

}

/* =====================================================
   CREATE STORY
   ===================================================== */

const createStoryBtn =
    document.getElementById("createStoryBtn");

if (createStoryBtn) {

    createStoryBtn.addEventListener("click", () => {

        window.location.hash = "#create";

    });

}

/* =====================================================
   CHAT ELEMENTS
   ===================================================== */

const chatScreen =
    document.getElementById("chatScreen");

const chatHeader =
    document.querySelector(".chat-header h2");

const chatStatus =
    document.querySelector(".chat-user p");

const chatAvatar =
    document.querySelector(".chat-avatar");

const moodPill =
    document.getElementById("moodPill");

const chatMessages =
    document.querySelector(".chat-messages");

const scrollBottomBtn =
    document.getElementById("scrollBottomBtn");

const chatProfileTrigger =
    document.getElementById("chatProfileTrigger");

const profileSheet =
    document.getElementById("profileSheet");

const profileBackdrop =
    document.getElementById("profileBackdrop");

const profileClose =
    document.getElementById("profileClose");

const profileAvatar =
    document.getElementById("profileAvatar");

const profileTitle =
    document.getElementById("profileTitle");

const profileSection =
    document.getElementById("profileSection");

const profileStatus =
    document.getElementById("profileStatus");

const profileHook =
    document.getElementById("profileHook");

const profileGenres =
    document.getElementById("profileGenres");

const profileAboutBlock =
    document.getElementById("profileAboutBlock");

const profileAboutHeading =
    document.getElementById("profileAboutHeading");

const profileAbout =
    document.getElementById("profileAbout");

const profileSettingBlock =
    document.getElementById("profileSettingBlock");

const profileSetting =
    document.getElementById("profileSetting");

const profileScenarioBlock =
    document.getElementById("profileScenarioBlock");

const profileScenario =
    document.getElementById("profileScenario");

const profileNoDetails =
    document.getElementById("profileNoDetails");

const profileSave =
    document.getElementById("profileSave");

const profileContinue =
    document.getElementById("profileContinue");

const backBtn =
    document.getElementById("backBtn");

const messageInput =
    document.getElementById("messageInput");

const sendBtn =
    document.getElementById("sendBtn");

const languageSelect =
    document.getElementById("languageSelect");

const lengthSelect =
    document.getElementById("lengthSelect");

const moreBtn =
    document.getElementById("moreBtn");

const chatMenu =
    document.getElementById("chatMenu");

const moodTrail =
    document.getElementById("moodTrail");

const chatSearchBtn =
    document.getElementById("chatSearchBtn");

const chatSearchBar =
    document.getElementById("chatSearchBar");

const chatSearchInput =
    document.getElementById("chatSearchInput");

const chatSearchCount =
    document.getElementById("chatSearchCount");

const chatSearchPrev =
    document.getElementById("chatSearchPrev");

const chatSearchNext =
    document.getElementById("chatSearchNext");

const chatSearchClose =
    document.getElementById("chatSearchClose");

const suggestionChips =
    document.getElementById("suggestionChips");

const toneSelect =
    document.getElementById("toneSelect");

const micBtn =
    document.getElementById("micBtn");

const memoryPanel =
    document.getElementById("memoryPanel");

const memoryList =
    document.getElementById("memoryList");

const memoryEmpty =
    document.getElementById("memoryEmpty");

const memoryClear =
    document.getElementById("memoryClear");

const recapPanel =
    document.getElementById("recapPanel");

const recapBody =
    document.getElementById("recapBody");

const recapClose =
    document.getElementById("recapClose");

/* =====================================================
   CHAT STATE
   ===================================================== */

let currentStoryId = null;
let isWaitingForAI = false;
let pendingMessage = "";
let pendingHistory = [];

/* Hash of the page the current chat was opened from, and whether that
   navigation added a history entry we can safely step back to. */
let chatOriginHash = "#home";
let chatOpenedFromPage = false;

/* Which element gets focus back when a dialog closes. */
let profileReturnFocus = null;
let recapReturnFocus = null;

/* =====================================================
   STORY DATA
   ===================================================== */

const storiesData = {};

const SECTION_ORDER = [
    "Top 5",
    "Romance",
    "Mystery",
    "Drama",
    "Thriller",
    "Late Night"
];

function groupStoriesBySection(stories) {

    const groups = new Map();

    SECTION_ORDER.forEach(title => {
        groups.set(title, []);
    });

    stories.forEach(story => {

        const title =
            story.section || "More";

        if (!groups.has(title)) {
            groups.set(title, []);
        }

        groups.get(title).push(story);

    });

    const top = groups.get("Top 5");

    if (top) {
        top.sort(
            (a, b) =>
                (a.featuredRank || 99) -
                (b.featuredRank || 99)
        );
    }

    /* Today's new persona goes first, without leaving its own section. */
    groups.forEach((matches, title) => {
        if (title !== "Top 5") {
            matches.sort(
                (a, b) =>
                    (b.newToday ? 1 : 0) -
                    (a.newToday ? 1 : 0)
            );
        }
    });

    return groups;

}

/* =====================================================
   CHAT HISTORY — LOCAL STORAGE
   ===================================================== */

function getChatHistory(storyId) {

    const saved =
        localStorage.getItem(
            `veyra_chat_${storyId}`
        );

    if (!saved) {
        return [];
    }

    try {

        const parsed =
            JSON.parse(saved);

        return Array.isArray(parsed)
            ? parsed
            : [];

    } catch (error) {

        console.error(
            "VEYRA: Could not read chat history.",
            error
        );

        return [];

    }

}

/* =====================================================
   SAVE CHAT HISTORY
   ===================================================== */

function saveChatHistory(
    storyId,
    messages,
    options = {}
) {

    if (!storyId) {
        return;
    }

    const stamp = new Date().toISOString();

    localStorage.setItem(
        `veyra_chat_${storyId}`,
        JSON.stringify(messages)
    );

    /* Seeding the opening line must not count as activity. */

    if (options.touch !== false) {
        localStorage.setItem(
            `veyra_chat_ts_${storyId}`,
            stamp
        );
    }

    if (!options.silent) {
        scheduleChatSync(storyId);
    }

}

/* =====================================================
   CHAT PERSISTENCE — SERVER COPY
   ===================================================== */

const CHAT_SYNC_DELAY = 700;
const chatSyncTimers = {};

function localChatStamp(storyId) {

    const value = Date.parse(
        localStorage.getItem(`veyra_chat_ts_${storyId}`) || ""
    );

    return Number.isNaN(value) ? 0 : value;

}

function scheduleChatSync(storyId) {

    if (!storyId) {
        return;
    }

    clearTimeout(chatSyncTimers[storyId]);

    chatSyncTimers[storyId] = setTimeout(
        () => syncChatToServer(storyId),
        CHAT_SYNC_DELAY
    );

}

async function syncChatToServer(storyId) {

    try {

        const messages = getChatHistory(storyId);

        if (!messages.length) {
            return;
        }

        await fetch(
            `${API_BASE}/chats/${encodeURIComponent(storyId)}`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ messages })
            }
        );

    } catch (error) {

        /* Offline: the localStorage copy stays the source of truth. */

    }

}

/**
 * Loads the saved conversation from the server and merges it with the
 * local copy, so closing the browser (or clearing site data) no longer
 * restarts the chat from the opening line.
 */
async function hydrateChatFromServer(storyId) {

    if (!storyId) {
        return;
    }

    const stampAtStart = localChatStamp(storyId);

    let data;

    try {

        const response = await fetch(
            `${API_BASE}/chats/${encodeURIComponent(storyId)}`
        );

        if (!response.ok) {
            return;
        }

        data = await response.json();

    } catch (error) {

        /* Offline: keep using localStorage only. */

        return;

    }

    const serverMessages = Array.isArray(data.messages)
        ? data.messages
        : [];

    adoptServerMemories(
        storyId,
        Array.isArray(data.memories) ? data.memories : [],
        data.memoriesUpdatedAt
    );

    const localMessages = getChatHistory(storyId);
    const localReal = localMessages.filter(message => !message.provisional);
    const serverStamp = Date.parse(data.updatedAt || "") || 0;
    const localStamp = localChatStamp(storyId);
    const changedLocally = localStamp > stampAtStart;

    if (!serverMessages.length) {

        /* Nothing saved yet, push what this browser already has. */

        if (localMessages.length) {
            scheduleChatSync(storyId);
        }

        return;

    }

    let merged;

    if (serverMessages.length && localReal.length === 0) {

        /*
         * The local copy only holds the provisional opening line that
         * openStory() seeds for a brand-new chat, so the saved server
         * conversation is the real one.
         */

        merged = serverMessages;

    }

    else if (serverStamp > localStamp && !changedLocally) {

        /* Server is newer (e.g. another device), it wins. */

        merged = serverMessages;

    }

    else {

        /*
         * Local is newer or changed mid-request: keep server order and
         * append anything only this browser knows about.
         */

        const known = new Set(
            serverMessages.map(message => message.id).filter(Boolean)
        );

        merged = [
            ...serverMessages,
            ...localReal.filter(message => !known.has(message.id))
        ];

    }

    let touched = false;

    merged.forEach(message => {

        if (!message.id) {
            message.id = newMessageId();
            touched = true;
        }

    });

    const differs = merged !== localMessages || touched;

    if (!differs) {
        return;
    }

    saveChatHistory(storyId, merged, { silent: true, touch: false });

    if (storyId === currentStoryId) {

        renderChatHistory();

        chatMessages.scrollTop = chatMessages.scrollHeight;

    }

    refreshStoryCardMeta(storyId);

    if (localStamp >= serverStamp || changedLocally) {
        scheduleChatSync(storyId);
    }

}

/* =====================================================
   UNSENT DRAFTS
   Drafts are kept per story so switching stories or
   closing the tab does not throw away half-typed lines.
   ===================================================== */

function draftKey(storyId) {

    return `veyra_draft_${storyId}`;

}

function getDraft(storyId) {

    if (!storyId) {
        return "";
    }

    try {
        return localStorage.getItem(draftKey(storyId)) || "";
    } catch (error) {
        return "";
    }

}

function hasSavedDraft(storyId) {

    if (!storyId) {
        return false;
    }

    try {
        return Boolean(
            (localStorage.getItem(draftKey(storyId)) || "").trim()
        );
    } catch (error) {
        /* Private mode: no drafts can be read. */
        return false;
    }

}

function refreshStoryDraftUI(storyId) {

    if (!storyId) {
        return;
    }

    const hasDraft = hasSavedDraft(storyId);

    document
        .querySelectorAll(".story-card[data-story-id]")
        .forEach(card => {

            if (card.dataset.storyId !== storyId) {
                return;
            }

            card.classList.toggle("has-draft", hasDraft);

            const badge = card.querySelector(".story-draft-badge");

            if (badge) {
                badge.hidden = !hasDraft;
            }

        });

    document
        .querySelectorAll(".home-pick[data-story-id]")
        .forEach(pick => {

            if (pick.dataset.storyId !== storyId) {
                return;
            }

            const tag = pick.querySelector(".home-pick-tag");

            if (!tag) {
                return;
            }

            const base = tag.dataset.baseTag || "";

            tag.textContent = hasDraft
                ? (base ? `${base} · Draft` : "Draft")
                : base;

        });

}

function saveDraft(storyId, text) {

    if (!storyId) {
        return;
    }

    try {

        const value = String(text || "");

        if (value.trim() === "") {
            localStorage.removeItem(draftKey(storyId));
        } else {
            localStorage.setItem(draftKey(storyId), value);
        }

    } catch (error) {
        /* Private mode or full storage: drafts are a convenience only. */
    }

    refreshStoryDraftUI(storyId);

}

function clearDraft(storyId) {

    if (!storyId) {
        return;
    }

    try {
        localStorage.removeItem(draftKey(storyId));
    } catch (error) {
        /* ignore */
    }

    refreshStoryDraftUI(storyId);

}

/* =====================================================
   GET CURRENT TIME
   ===================================================== */

function getCurrentTime() {

    return new Date().toLocaleTimeString(
        [],
        {
            hour: "2-digit",
            minute: "2-digit"
        }
    );

}

function messageDayKey(ts) {

    const date = ts ? new Date(Number(ts)) : new Date();
    const safe = Number.isNaN(date.getTime()) ? new Date() : date;

    return `${safe.getFullYear()}-${safe.getMonth()}-${safe.getDate()}`;

}

function messageDayLabel(ts) {

    const date = ts ? new Date(Number(ts)) : new Date();

    if (Number.isNaN(date.getTime())) {
        return "Today";
    }

    const today = new Date();
    const startToday = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate()
    ).getTime();
    const startDay = new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate()
    ).getTime();
    const daysAgo = Math.round((startToday - startDay) / 86400000);

    if (daysAgo <= 0) {
        return "Today";
    }

    if (daysAgo === 1) {
        return "Yesterday";
    }

    if (daysAgo < 7) {
        return date.toLocaleDateString([], { weekday: "long" });
    }

    return date.toLocaleDateString(
        [],
        date.getFullYear() === today.getFullYear()
            ? { day: "numeric", month: "short" }
            : { day: "numeric", month: "short", year: "numeric" }
    );

}

/**
 * Adds a fresh day divider before a live message when the chat has rolled
 * over midnight (or was left open from an earlier day).
 */
function ensureTodayDivider() {

    if (!chatMessages) {
        return;
    }

    const labels = chatMessages.querySelectorAll(".chat-date");
    const lastLabel = labels.length
        ? labels[labels.length - 1].textContent
        : "";
    const label = messageDayLabel(Date.now());

    if (lastLabel === label) {
        return;
    }

    const date = document.createElement("div");
    date.classList.add("chat-date");
    date.textContent = label;
    chatMessages.appendChild(date);

}

/* =====================================================
   ADD MESSAGE TO HISTORY
   ===================================================== */

function newMessageId() {
    return "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function addMessageToHistory(
    type,
    text,
    action = "",
    emotion = "",
    storyId = currentStoryId,
    messageId = newMessageId()
) {

    if (!storyId || !text) {
        return "";
    }

    const history =
        getChatHistory(
            storyId
        );

    history.push({

        id:
            messageId,

        type:
            type,

        text:
            text,

        action:
            action,

        emotion:
            emotion,

        time:
            getCurrentTime(),

        ts:
            Date.now()

    });

    saveChatHistory(
        storyId,
        history
    );

    /* Keep the story card and header trail in sync. */

    refreshStoryCardMeta(storyId);

    if (storyId === currentStoryId) {
        renderMoodTrail();
    }

    return messageId;

}

/* =====================================================
   EMOTION CHIP
   ===================================================== */

const EMOTION_EMOJI = {
    happy: "😊",
    playful: "😏",
    teasing: "😏",
    warm: "🥰",
    affectionate: "💗",
    shy: "😳",
    embarrassed: "😳",
    nervous: "😬",
    worried: "😟",
    sad: "😢",
    hurt: "💔",
    lonely: "🌙",
    guilty: "😔",
    angry: "😠",
    annoyed: "😤",
    jealous: "😒",
    hopeful: "🌟",
    excited: "🤩",
    surprised: "😲",
    calm: "😌",
    proud: "😌",
    curious: "🤔"
};

function emotionLabel(emotion) {
    const key = String(emotion || "").toLowerCase().trim();

    if (!key) {
        return "";
    }

    return `${EMOTION_EMOJI[key] || "💭"} ${key}`;
}

/* =====================================================
   MOOD PALETTE + AMBIENCE
   ===================================================== */

const EMOTION_COLOR = {
    happy: "#e8cb95",
    playful: "#dca7b4",
    teasing: "#d7a2ae",
    warm: "#d78f92",
    affectionate: "#de9aa4",
    shy: "#d3a3b8",
    embarrassed: "#c99cad",
    nervous: "#a9a7c4",
    worried: "#a3a0be",
    sad: "#91a6c2",
    hurt: "#96a3bf",
    lonely: "#8d9bb0",
    guilty: "#a79bb8",
    angry: "#ce8080",
    annoyed: "#d29279",
    jealous: "#a2b394",
    hopeful: "#86bca6",
    excited: "#d9a86f",
    surprised: "#d8b57c",
    calm: "#8fb6b2",
    proud: "#c9ae8c",
    curious: "#a8bcd8"
};

const DEFAULT_MOOD_COLOR = "#d9b4be";

function emotionColor(emotion) {
    const key = String(emotion || "").toLowerCase().trim();

    return EMOTION_COLOR[key] || DEFAULT_MOOD_COLOR;
}

function hexToRgba(hex, alpha) {
    const clean = String(hex || "").replace("#", "");

    if (clean.length !== 6) {
        return `rgba(217, 180, 190, ${alpha})`;
    }

    const r = parseInt(clean.substring(0, 2), 16);
    const g = parseInt(clean.substring(2, 4), 16);
    const b = parseInt(clean.substring(4, 6), 16);

    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function setMood(emotion) {
    if (!chatScreen) {
        return;
    }

    const key = String(emotion || "").toLowerCase().trim();
    const color = emotionColor(key);

    chatScreen.style.setProperty("--mood-color", color);
    chatScreen.style.setProperty(
        "--mood-soft",
        hexToRgba(color, 0.14)
    );

    if (moodPill) {
        if (!key) {
            moodPill.hidden = true;
        }

        else {
            moodPill.hidden = false;
            moodPill.textContent = emotionLabel(key);
            moodPill.style.color = color;
            moodPill.style.borderColor = hexToRgba(color, 0.4);
            moodPill.style.background = hexToRgba(color, 0.12);
        }
    }

    if (key && chatAvatar) {
        chatAvatar.classList.remove("mood-bump");
        void chatAvatar.offsetWidth;
        chatAvatar.classList.add("mood-bump");
    }
}

function showToast(text) {
    let toast = document.getElementById("veyraToast");

    if (!toast) {
        toast = document.createElement("div");
        toast.id = "veyraToast";
        toast.className = "veyra-toast";
        document.body.appendChild(toast);
    }

    toast.textContent = text;
    toast.classList.add("show");

    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
        toast.classList.remove("show");
    }, 1600);
}

async function copyText(text) {
    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch (error) {
        /* fall through to the legacy path */
    }

    try {
        const helper = document.createElement("textarea");
        helper.value = text;
        helper.style.position = "fixed";
        helper.style.top = "-1000px";
        helper.style.opacity = "0";
        document.body.appendChild(helper);
        helper.select();

        const copied = document.execCommand("copy");
        helper.remove();

        return copied;
    } catch (error) {
        return false;
    }
}

/* =====================================================
   SAVED STORIES
   ===================================================== */

const SAVED_STORIES_KEY = "veyra_saved_stories";
const SAVED_TS_KEY = "veyra_saved_ts";

let bookmarkSyncTimer = null;

function getSavedStoryIds() {
    try {
        const parsed = JSON.parse(
            localStorage.getItem(SAVED_STORIES_KEY) || "[]"
        );

        return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
        return [];
    }
}

function savedStamp() {

    const value = Date.parse(
        localStorage.getItem(SAVED_TS_KEY) || ""
    );

    return Number.isNaN(value) ? 0 : value;

}

function persistSavedStoryIds(ids, options = {}) {

    localStorage.setItem(
        SAVED_STORIES_KEY,
        JSON.stringify(ids)
    );

    localStorage.setItem(
        SAVED_TS_KEY,
        new Date().toISOString()
    );

    if (!options.silent) {
        scheduleBookmarkSync();
    }

}

function isStorySaved(storyId) {
    return getSavedStoryIds().includes(storyId);
}

function toggleStorySaved(storyId) {
    const ids = getSavedStoryIds();
    const index = ids.indexOf(storyId);

    if (index >= 0) {
        ids.splice(index, 1);
    } else {
        ids.push(storyId);
    }

    persistSavedStoryIds(ids);

    return index < 0;
}

function scheduleBookmarkSync() {

    clearTimeout(bookmarkSyncTimer);

    bookmarkSyncTimer = setTimeout(
        syncBookmarksToServer,
        600
    );

}

async function syncBookmarksToServer() {

    try {

        await fetch(
            `${API_BASE}/bookmarks`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    storyIds: getSavedStoryIds()
                })
            }
        );

    } catch (error) {

        /* Offline: localStorage stays the source of truth. */

    }

}

/**
 * Restores saved stories after a browser reset. The newer copy (server or
 * local) wins, the same way conversations are merged.
 */
async function hydrateBookmarksFromServer() {

    const localIds = getSavedStoryIds();
    const localStamp = savedStamp();

    let data;

    try {

        const response = await fetch(`${API_BASE}/bookmarks`);

        if (!response.ok) {
            return;
        }

        data = await response.json();

    } catch (error) {

        return;

    }

    const serverIds = Array.isArray(data.storyIds) ? data.storyIds : [];
    const serverStamp = Date.parse(data.updatedAt || "") || 0;

    if (!data.updatedAt) {

        if (localIds.length) {
            scheduleBookmarkSync();
        }

        return;

    }

    if (localStamp === 0 || serverStamp > localStamp) {

        localStorage.setItem(
            SAVED_STORIES_KEY,
            JSON.stringify(serverIds)
        );

        localStorage.setItem(
            SAVED_TS_KEY,
            data.updatedAt
        );

        refreshSavedStoryUI();

        return;

    }

    if (localStamp > serverStamp) {
        scheduleBookmarkSync();
    }

}

function refreshSavedStoryUI() {

    document
        .querySelectorAll(".story-card[data-story-id]")
        .forEach(card => {

            const savedNow = isStorySaved(card.dataset.storyId);

            card.classList.toggle("saved", savedNow);

            const button = card.querySelector(".story-save");

            if (!button) {
                return;
            }

            button.textContent = savedNow ? "★" : "☆";
            button.title = savedNow
                ? "Remove from saved"
                : "Save story";
            button.setAttribute(
                "aria-pressed",
                savedNow ? "true" : "false"
            );

        });

    if (typeof applyRoute === "function") {
        applyRoute();
    }

}

/* =====================================================
   STORY CARD META (last activity)
   ===================================================== */

/* Filled from GET /chats so the rails still work after a browser reset. */

const serverChatIndex = {};

function relativeTime(stamp) {

    if (!stamp) {
        return "";
    }

    const diff = Date.now() - stamp;

    if (diff < 60 * 1000) {
        return "just now";
    }

    const minutes = Math.round(diff / (60 * 1000));

    if (minutes < 60) {
        return `${minutes}m ago`;
    }

    const hours = Math.round(minutes / 60);

    if (hours < 24) {
        return `${hours}h ago`;
    }

    const days = Math.round(hours / 24);

    if (days === 1) {
        return "yesterday";
    }

    if (days < 7) {
        return `${days}d ago`;
    }

    return new Date(stamp).toLocaleDateString(
        undefined,
        { month: "short", day: "numeric" }
    );

}

function newestChatStamp(storyId) {

    const server = serverChatIndex[storyId];

    return Math.max(
        localChatStamp(storyId),
        Date.parse(server && server.updatedAt || "") || 0
    );

}

function storyMetaText(storyId) {
    const history = getChatHistory(storyId)
    .filter(message => !message.provisional);

    const server = serverChatIndex[storyId];

    const serverCount = server
        ? Number(server.messageCount) || 0
        : 0;

    const count = Math.max(history.length, serverCount);

    if (count <= 1) {
        return "";
    }

    const label =
        `${count} ${count === 1 ? "message" : "messages"}`;

    const when = relativeTime(newestChatStamp(storyId));

    return when ? `${label} · ${when}` : label;
}

function refreshStoryCardMeta(storyId) {
    const card = document.querySelector(
        `.story-card[data-story-id="${storyId}"]`
    );

    if (!card) {
        return;
    }

    const info = card.querySelector(".story-info");

    if (!info) {
        return;
    }

    let meta = card.querySelector(".story-meta");
    const text = storyMetaText(storyId);

    if (!text) {
        if (meta) {
            meta.remove();
        }

        return;
    }

    if (!meta) {
        meta = document.createElement("p");
        meta.className = "story-meta";
        info.appendChild(meta);
    }

    meta.textContent = text;
}

function refreshAllStoryCardMeta() {

    document
        .querySelectorAll(".story-card[data-story-id]")
        .forEach(card => refreshStoryCardMeta(card.dataset.storyId));

}

/**
 * Pulls lightweight chat summaries once, then refreshes the home rails and
 * the per-card last-activity labels. Local chats still win when they are
 * newer; the server copy fills the gaps after site data is cleared.
 */
async function loadServerChatIndex() {

    try {

        const response = await fetch(`${API_BASE}/chats`);

        if (!response.ok) {
            return;
        }

        const summaries = await response.json();

        if (!Array.isArray(summaries)) {
            return;
        }

        summaries.forEach(summary => {

            if (summary && summary.storyId) {
                serverChatIndex[summary.storyId] = summary;
            }

        });

        renderHomeContinue();
        refreshAllStoryCardMeta();

    } catch (error) {

        /* Offline: local chats still drive the rails. */

    }

}

/* =====================================================
   CHAT TRANSCRIPT
   ===================================================== */

function buildTranscript(storyId) {
    const story = storiesData[storyId];
    const history = getChatHistory(storyId);
    const title = story ? story.title : "Chat";

    const lines = [
        `VEYRA — ${title}`,
        `Exported ${new Date().toLocaleString()}`,
        "".padEnd(42, "—")
    ];

    history.forEach(message => {
        const who =
            message.type === "user"
                ? "You"
                : `Her${message.emotion ? ` (${message.emotion})` : ""}`;

        const time =
            message.time ? `[${message.time}] ` : "";

        if (message.action && message.action.trim() !== "") {
            lines.push(`${time}${who} — ${message.action}`);
        }

        if (message.text && message.text.trim() !== "") {
            lines.push(`${time}${who}: ${message.text}`);
        }
    });

    return lines.join("\n");
}

function buildMarkdownTranscript(storyId) {
    const story = storiesData[storyId];
    const history = getChatHistory(storyId);
    const title = story ? story.title : "Chat";

    const blocks = [
        `# VEYRA — ${title}`,
        `_Exported ${new Date().toLocaleString()}_`,
        "---"
    ];

    history.forEach(message => {

        if (!message || typeof message.text !== "string") {
            return;
        }

        const text = message.text.trim();
        const action = (message.action || "").trim();

        if (!text && !action) {
            return;
        }

        const who =
            message.type === "user"
                ? "You"
                : `Her${message.emotion ? ` _(${message.emotion})_` : ""}`;

        const stamp = message.time ? ` · ${message.time}` : "";
        const lines = [`**${who}**${stamp}`];

        if (action) {
            lines.push(`_${action}_`);
        }

        if (text) {
            lines.push(text);
        }

        blocks.push(lines.join("\n\n"));

    });

    return blocks.join("\n\n") + "\n";
}

function transcriptFileName(storyId, extension = ".txt") {
    const story = storiesData[storyId];
    const slug = (story ? story.title : "chat")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

    const today = new Date()
        .toISOString()
        .slice(0, 10);

    return `veyra-${slug || "chat"}-${today}${extension}`;
}

function downloadTextFile(text, fileName, mimeType) {
    const blob = new Blob(
        [text],
        { type: `${mimeType};charset=utf-8` }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = fileName;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1200);
}

function downloadTranscript() {
    if (!currentStoryId) {
        return;
    }

    downloadTextFile(
        buildTranscript(currentStoryId),
        transcriptFileName(currentStoryId),
        "text/plain"
    );
}

function downloadMarkdownTranscript() {
    if (!currentStoryId) {
        return;
    }

    downloadTextFile(
        buildMarkdownTranscript(currentStoryId),
        transcriptFileName(currentStoryId, ".md"),
        "text/markdown"
    );
}

/* =====================================================
   RECENT MOOD TRAIL
   ===================================================== */

function renderMoodTrail() {
    if (!moodTrail) {
        return;
    }

    moodTrail.innerHTML = "";

    const moods = getChatHistory(currentStoryId)
        .filter(item => item.type === "ai" && item.emotion)
        .map(item => item.emotion)
        .slice(-6);

    moods.forEach(emotion => {
        const dot = document.createElement("span");
        const color = emotionColor(emotion);

        dot.style.background = color;
        dot.style.color = color;
        dot.title = emotion;

        moodTrail.appendChild(dot);
    });

    moodTrail.hidden = moods.length === 0;
}

/* =====================================================
   COMPOSER AUTO-GROW
   ===================================================== */

function resizeComposer() {
    if (!messageInput) {
        return;
    }

    messageInput.style.height = "auto";
    messageInput.style.height =
        Math.min(messageInput.scrollHeight, 120) + "px";

    /* Keep the newest message clear of a taller composer. */

    if (chatMessages) {

        const extra =
            Math.max(0, messageInput.offsetHeight - 44);

        chatMessages.style.paddingBottom =
            `${130 + extra}px`;

    }
}


function markLastAI() {
    if (!chatMessages) {
        return;
    }

    chatMessages
        .querySelectorAll(".ai-message.is-last-ai")
        .forEach(el => el.classList.remove("is-last-ai"));

    const messages =
        [...chatMessages.querySelectorAll(".message")];

    const last =
        messages[messages.length - 1];

    if (
        !last ||
        !last.classList.contains("ai-message") ||
        last.classList.contains("error-message")
    ) {
        return;
    }

    const hasUserBefore =
        messages
            .slice(0, -1)
            .some(el => el.classList.contains("user-message"));

    if (hasUserBefore) {
        last.classList.add("is-last-ai");
    }
}

function regenerateLastReply() {
    if (isWaitingForAI || !currentStoryId) {
        return;
    }

    const storyId = currentStoryId;
    const history = getChatHistory(storyId);

    if (!history.length) {
        return;
    }

    const last = history[history.length - 1];

    if (last.type !== "ai") {
        return;
    }

    /* Find the user message this reply belongs to. */

    let userIndex = -1;

    for (let i = history.length - 2; i >= 0; i--) {
        if (history[i].type === "user") {
            userIndex = i;
            break;
        }
    }

    if (userIndex === -1) {
        showToast("Pehla message regenerate nahi hota");
        return;
    }

    const userMessage = history[userIndex];

    /* Drop the old reply from storage and from the screen. */

    saveChatHistory(
        storyId,
        history.slice(0, history.length - 1)
    );

    /* The replaced reply no longer exists, so drop its pinned memory. */

    if (last.id && getMemories(storyId).some(item => item.id === last.id)) {

        saveMemories(
            getMemories(storyId).filter(item => item.id !== last.id),
            storyId
        );

        renderMemoryPanel();

    }

    const aiElements =
        [...chatMessages.querySelectorAll(
            ".ai-message:not(.error-message)"
        )];

    const oldReply =
        aiElements[aiElements.length - 1];

    if (oldReply) {
        oldReply.remove();
    }

    markLastAI();

    /* Ask the backend again with the same user message. */

    pendingMessage = userMessage.action
        ? `*${userMessage.action}* ${userMessage.text}`
        : userMessage.text;

    pendingHistory = history.slice(0, userIndex);

    sendDemoAIResponse();
}

/* =====================================================
   MESSAGE ICONS
   Monochrome inline SVG so the action buttons do not
   depend on platform emoji/replacement glyphs.
   ===================================================== */

const MSG_ICONS = {

    copy:
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<rect x="9" y="9" width="11" height="11" rx="2"/>' +
        '<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>' +
        "</svg>",

    regen:
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M21 12a9 9 0 1 1-2.6-6.4"/>' +
        '<path d="M21 3v6h-6"/>' +
        "</svg>",

    speak:
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M4 9v6h4l5 4V5L8 9H4z"/>' +
        '<path d="M16.5 9.5a4 4 0 0 1 0 5"/>' +
        '<path d="M19 7a7 7 0 0 1 0 10"/>' +
        "</svg>",

    stop:
        '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
        '<rect x="6" y="6" width="12" height="12" rx="2"/>' +
        "</svg>",

    react:
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<circle cx="12" cy="12" r="9.2"/>' +
        '<path d="M8 14.2c1 1.5 2.3 2.2 4 2.2s3-.7 4-2.2"/>' +
        '<path d="M8.6 9.4h.01M15.4 9.4h.01" stroke-width="2.2"/>' +
        "</svg>",

    pin:
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M12 17v5"/>' +
        '<path d="M9 3h6l-1 6 3 3v2H7v-2l3-3-1-6z"/>' +
        "</svg>"

};

function setMessageIcon(button, name) {

    if (button && MSG_ICONS[name]) {
        button.innerHTML = MSG_ICONS[name];
    }

}

/* =====================================================
   CREATE MESSAGE ELEMENT
   ===================================================== */

function createMessageElement(
    messageData
) {

    const message =
        document.createElement("div");

    message.classList.add(
        "message"
    );

    if (messageData.id) {
        message.dataset.msgId =
            messageData.id;
    }

    /* MESSAGE TYPE */

    if (
        messageData.type === "user"
    ) {

        message.classList.add(
            "user-message"
        );

    }

    else {

        message.classList.add(
            "ai-message"
        );

        if (messageData.error) {
            message.classList.add(
                "error-message"
            );
        }

    }

/* =================================================
   USER ACTION
   ================================================= */

if (
    messageData.type === "user" &&
    messageData.action &&
    messageData.action.trim() !== ""
) {
    const action = document.createElement("div");

    action.classList.add("user-action");
    action.textContent = messageData.action;

    message.appendChild(action);
}

    /* =================================================
       AI EMOTION CHIP
       ================================================= */

    if (
        messageData.type === "ai" &&
        messageData.emotion &&
        messageData.emotion.trim() !== ""
    ) {
        const chip = document.createElement("span");
        const chipColor = emotionColor(messageData.emotion);

        chip.classList.add("ai-emotion");
        chip.textContent = emotionLabel(messageData.emotion);
        chip.style.color = chipColor;
        chip.style.borderColor = hexToRgba(chipColor, 0.36);
        chip.style.background = hexToRgba(chipColor, 0.13);
        message.appendChild(chip);
    }

    /* =================================================
       AI ACTION / THOUGHT
       ================================================= */

    if (
        messageData.type === "ai" &&
        messageData.action &&
        messageData.action.trim() !== ""
    ) {

        const action =
            document.createElement("div");

        action.classList.add(
            "ai-action"
        );

        action.textContent =
            messageData.action;

        message.appendChild(
            action
        );

    }

    /* =================================================
       MESSAGE TEXT
       ================================================= */

    if (
        messageData.text &&
        messageData.text.trim() !== ""
    ) {

        const text =
            document.createElement("span");

           text.classList.add("message-text");

        renderMessageText(text, messageData.text);

        message.appendChild(
            text
        );

    }

    /* =================================================
       COPY REPLY
       ================================================= */

    if (
        messageData.type === "ai" &&
        !messageData.error &&
        messageData.text &&
        messageData.text.trim() !== ""
    ) {
        const copyBtn = document.createElement("button");

        copyBtn.type = "button";
        copyBtn.classList.add("msg-copy");
        setMessageIcon(copyBtn, "copy");
        copyBtn.title = "Copy reply";
        copyBtn.setAttribute("aria-label", "Copy reply");

        copyBtn.addEventListener("click", async event => {
            event.stopPropagation();

            const copied = await copyText(messageData.text);

            showToast(
                copied
                    ? "Reply copied ✓"
                    : "Copy failed"
            );
        });

        message.appendChild(copyBtn);

        /* REGENERATE (newest reply only, toggled by markLastAI) */

        const regenBtn = document.createElement("button");

        regenBtn.type = "button";
        regenBtn.classList.add("msg-regen");
        setMessageIcon(regenBtn, "regen");
        regenBtn.title = "Regenerate reply";
        regenBtn.setAttribute("aria-label", "Regenerate reply");

        regenBtn.addEventListener("click", event => {
            event.stopPropagation();
            regenerateLastReply();
        });

        message.appendChild(regenBtn);

        /* READ ALOUD */

        const speakBtn = document.createElement("button");

        speakBtn.type = "button";
        speakBtn.classList.add("msg-speak");
        setMessageIcon(speakBtn, "speak");
        speakBtn.title = "Read aloud";
        speakBtn.setAttribute("aria-label", "Read aloud");

        speakBtn.addEventListener("click", event => {

            event.stopPropagation();

            const spoken = messageData.action
                ? `${messageData.action}. ${messageData.text}`
                : messageData.text;

            readAloud(speakBtn, spoken);

        });

        message.appendChild(speakBtn);
    }

    /* =================================================
       REACTIONS
       ================================================= */

    if (
        messageData.id &&
        !messageData.error
    ) {
        const reactBtn = document.createElement("button");

        reactBtn.type = "button";
        reactBtn.classList.add("msg-react");
        setMessageIcon(reactBtn, "react");
        reactBtn.title = "React to this message";
        reactBtn.setAttribute(
            "aria-label",
            "React to this message"
        );

        const pop = document.createElement("div");

        pop.className = "reaction-pop";
        pop.hidden = true;

        MESSAGE_REACTIONS.forEach(reaction => {

            const option = document.createElement("button");

            option.type = "button";
            option.textContent = reaction;
            option.setAttribute(
                "aria-label",
                "React with " + reaction
            );

            option.addEventListener("click", event => {

                event.stopPropagation();

                const current = messageData.reaction || "";
                const next = current === reaction ? "" : reaction;

                messageData.reaction = next;

                setMessageReaction(messageData.id, next);
                paintReaction(message, next);

                closeReactionPops();

            });

            pop.appendChild(option);

        });

        reactBtn.addEventListener("click", event => {

            event.stopPropagation();

            const wasHidden = pop.hidden;

            closeReactionPops();

            pop.hidden = !wasHidden;

        });

        message.appendChild(reactBtn);
        message.appendChild(pop);

        paintReaction(message, messageData.reaction || "");
    }

    /* =================================================
       PIN TO STORY MEMORY
       ================================================= */

    if (
        messageData.id &&
        !messageData.error
    ) {
        const pinBtn = document.createElement("button");

        pinBtn.type = "button";
        pinBtn.classList.add("msg-pin");
        setMessageIcon(pinBtn, "pin");
        pinBtn.title = "Pin to memory";
        pinBtn.setAttribute("aria-label", "Pin to memory");
        pinBtn.setAttribute("aria-pressed", "false");

        pinBtn.addEventListener("click", event => {

            event.stopPropagation();
            togglePin(messageData, message);

        });

        message.appendChild(pinBtn);
        paintPin(message, isPinned(messageData.id));
    }

    /* =================================================
       TIMESTAMP
       ================================================= */

    const meta =
        document.createElement("span");

    meta.classList.add(
        "message-meta"
    );

    meta.textContent =
        messageData.time || "Now";

    /* READ RECEIPT */

    if (
        messageData.type === "user"
    ) {

        meta.textContent +=
            "  ✓✓";

    }

    message.appendChild(
        meta
    );

    return message;

}

/* =====================================================
   RENDER CHAT HISTORY
   ===================================================== */

function renderChatHistory() {

    if (!chatMessages) {
        return;
    }

    chatMessages.innerHTML = "";

    /* The old nodes are gone, so drop the stale search marks. */

    clearSearchMarks();

    /* HISTORY */

    const history =
        getChatHistory(
            currentStoryId
        );

    /* Older conversations predate message ids: give them one so that
       reactions and quotes keep working. */

    let idsAdded = false;

    history.forEach(messageData => {

        if (!messageData.id) {
            messageData.id = newMessageId();
            idsAdded = true;
        }

    });

    if (idsAdded) {
        saveChatHistory(currentStoryId, history);
    }

    /* DATE DIVIDERS — a new one whenever the day changes. */

    let lastDayKey = "";

    if (history.length === 0) {

        const date = document.createElement("div");
        date.classList.add("chat-date");
        date.textContent = "Today";
        chatMessages.appendChild(date);

    }

    history.forEach(
        messageData => {

            const dayKey = messageDayKey(messageData.ts);

            if (dayKey !== lastDayKey) {

                const date = document.createElement("div");

                date.classList.add("chat-date");
                date.textContent = messageDayLabel(messageData.ts);

                chatMessages.appendChild(date);
                lastDayKey = dayKey;

            }

            const message =
                createMessageElement(
                    messageData
                );

            chatMessages.appendChild(
                message
            );

        }
    );

    /* RESTORE THE LATEST MOOD */

    let lastMood = "";

    for (let i = history.length - 1; i >= 0; i--) {
        if (
            history[i].type === "ai" &&
            history[i].emotion
        ) {
            lastMood = history[i].emotion;
            break;
        }
    }

    setMood(lastMood);

    markLastAI();

    renderMoodTrail();

    requestAnimationFrame(() => {
    chatMessages.scrollTop = chatMessages.scrollHeight;
});

    /* SCROLL TO BOTTOM */

    chatMessages.scrollTop =
        chatMessages.scrollHeight;

}

/* =====================================================
   LOAD STORIES FROM BACKEND
   ===================================================== */

async function loadStories() {

    const container =
        document.getElementById("storySections");

    if (!container) {
        return;
    }

    try {

        const response =
            await fetch(`${API_BASE}/stories`);

        if (!response.ok) {
            throw new Error(
                "Stories request failed: " +
                response.status
            );
        }

        const stories =
            await response.json();

        stories.forEach(story => {
            storiesData[story.id] = story;
        });

        renderStorySections(stories, container);

        window.VEYRA_STORIES_LOADED = true;

        applyRoute();

        loadServerChatIndex();

    } catch (error) {

        console.error(
            "VEYRA: Could not load stories.",
            error
        );

        container.innerHTML = `
            <p class="stories-error">
                Stories load nahi ho paayi. Backend chalu hai?
            </p>
        `;

    }

}

/* =====================================================
   RENDER STORY SECTIONS
   ===================================================== */

function renderStorySections(stories, container) {

    container.innerHTML = "";

    const groups =
        groupStoriesBySection(stories);

    groups.forEach((matches, title) => {

        if (matches.length === 0) {
            return;
        }

        const block =
            document.createElement("section");

        block.className = "story-section";
        block.dataset.section = title;

        const heading =
            document.createElement("h2");

        heading.textContent = title;

        block.appendChild(heading);

        const row =
            document.createElement("div");

        row.className = "story-row";

        matches.forEach(story => {
            row.appendChild(createStoryCard(story));
        });

        block.appendChild(row);
        container.appendChild(block);

    });

}

/* =====================================================
   CREATE STORY CARD
   ===================================================== */

function createStoryCard(story) {

    const wrap =
        document.createElement("div");

    wrap.className = "story-card-wrap";

    const card =
        document.createElement("article");

    card.className = "story-card";
    card.dataset.storyId = story.id;
    card.tabIndex = 0;

    const image =
        document.createElement("img");

    image.src =
        story.avatar || "images/seat27.png";
    image.alt =
        story.title || "Story";
    image.loading = "lazy";

    card.appendChild(image);

    /* SAVE / BOOKMARK */

    const saveBtn =
        document.createElement("button");

    saveBtn.type = "button";
    saveBtn.className = "story-save";
    saveBtn.setAttribute("aria-label", "Save story");

    const markSaved = () => {
        const savedNow = isStorySaved(story.id);

        card.classList.toggle("saved", savedNow);
        saveBtn.textContent = savedNow ? "★" : "☆";
        saveBtn.title =
            savedNow ? "Remove from saved" : "Save story";
        saveBtn.setAttribute(
            "aria-pressed",
            savedNow ? "true" : "false"
        );
    };

    markSaved();

    saveBtn.addEventListener("click", event => {
        event.stopPropagation();

        toggleStorySaved(story.id);
        markSaved();

        showToast(
            isStorySaved(story.id)
                ? "Story saved ★"
                : "Removed from saved"
        );

        applyRoute();
    });

    card.appendChild(saveBtn);

    const info =
        document.createElement("div");

    info.className = "story-info";

    const title =
        document.createElement("h3");

    title.appendChild(
        document.createTextNode(
            story.title || "Untitled"
        )
    );

    const heart =
        document.createElement("span");

    heart.className = "story-title-heart";
    heart.setAttribute("aria-hidden", "true");
    heart.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
        'stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"/>' +
        "</svg>";

    title.appendChild(heart);

    if (story.newToday) {

        const badge =
            document.createElement("span");

        badge.className = "new-badge";
        badge.textContent = "NEW TODAY";

        title.appendChild(badge);

    }

    const draftBadge =
        document.createElement("span");

    draftBadge.className = "story-draft-badge";
    draftBadge.textContent = "DRAFT";
    draftBadge.title = "You have an unsent draft in this story";
    draftBadge.hidden = !hasSavedDraft(story.id);

    if (!draftBadge.hidden) {
        card.classList.add("has-draft");
    }

    title.appendChild(draftBadge);

    info.appendChild(title);

    const genres =
        document.createElement("div");

    genres.className = "genre story-tags";

    (story.genres || []).forEach(genreName => {

        const tag =
            document.createElement("span");

        tag.className = "story-tag";
        tag.textContent = genreName;

        genres.appendChild(tag);

    });

    info.appendChild(genres);

    const hook =
        document.createElement("p");

    hook.className = "hook";
    hook.textContent =
        story.hook || "";

    info.appendChild(hook);

    const doodle =
        document.createElement("span");

    doodle.className = "story-doodle";
    doodle.setAttribute("aria-hidden", "true");
    doodle.innerHTML =
        '<svg viewBox="0 0 64 38" fill="none" stroke="currentColor" ' +
        'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M4 6c13 21 35 26 54 10"/>' +
        '<path d="M48 12l10 3-3 11"/>' +
        "</svg>";

    info.appendChild(doodle);

    const metaText = storyMetaText(story.id);

    if (metaText) {
        const meta = document.createElement("p");
        meta.className = "story-meta";
        meta.textContent = metaText;
        info.appendChild(meta);
    }

    card.appendChild(info);

    wrap.appendChild(card);

    return wrap;

}

/* =====================================================
   OPEN STORY
   ===================================================== */

function openStory(storyId, options = {}) {

    const story =
        storiesData[storyId];

    if (!story) {
        return;
    }

    const fromRoute = Boolean(options.fromRoute);

    /*
     * Remember where the reader came from before the URL switches to the
     * chat hash, so Back can return to that exact page or section.
     */
    if (!fromRoute && currentRoute().page !== "chat") {
        const origin = window.location.hash;
        chatOriginHash = origin && origin !== "#" ? origin : "#home";
        chatOpenedFromPage = true;
    }

    /* CURRENT STORY */

    if (currentStoryId !== storyId) {

        pendingMessage = "";
        pendingHistory = [];

    }

    currentStoryId =
        storyId;

    /* RESET PER-CHAT UI */

    closeChatSearch();
    clearSuggestions();
    closeReactionPops();
    stopReading();
    closeProfile();
    setMemoryOpen(false);
    setRecapOpen(false);

    /* CHARACTER NAME */

    chatHeader.textContent =
        story.title;

    /* STATUS */

    setChatPresence(false);

    /* PROFILE IMAGE */

    chatAvatar.innerHTML = "";

    const avatarImage =
        document.createElement("img");

    avatarImage.src =
        story.avatar;

    avatarImage.alt =
        story.title;

    chatAvatar.appendChild(
        avatarImage
    );

    /* CHAT BACKGROUND */

    chatMessages.className =
        "chat-messages";

    if (story.backgroundClass) {

        chatMessages.classList.add(
            story.backgroundClass
        );

    }

    /* FIRST OPENING MESSAGE */

    let history =
        getChatHistory(
            storyId
        );

    if (history.length === 0) {

        history = [

            {

                type:
                    "ai",

                text:
                    story.openingMessage,

                time:
                    getCurrentTime(),

                ts:
                    Date.now(),

                provisional:
                    true

            }

        ];

        saveChatHistory(
            storyId,
            history,
            { touch: false }
        );

    }

    /* RENDER */

    renderChatHistory();

    /* Pull the server copy so a cleared browser still continues. */

    hydrateChatFromServer(storyId);

    /* BRING BACK ANY UNSENT DRAFT FOR THIS STORY */

    if (messageInput) {
        messageInput.value = getDraft(storyId);
        resizeComposer();
    }

    /* OPEN CHAT */

    chatScreen.style.display =
        "block";

    document.body.classList.add("chat-open");

    /* LINK THE OPEN CHAT SO A RELOAD RESTORES IT */

    if (!fromRoute) {
        const chatHash = `#chat/${encodeURIComponent(storyId)}`;

        if (window.location.hash !== chatHash) {
            window.location.hash = chatHash;
        }
    }

    /* FOCUS */

    if (messageInput) {

        setTimeout(() => {

            messageInput.focus();

        }, 100);

    }

}

/* =====================================================
   STORY CARD EVENTS
   ===================================================== */

const storySections =
    document.getElementById("storySections");

if (storySections) {

    storySections.addEventListener(
        "click",
        event => {

            if (event.target.closest(".story-save")) {
                return;
            }

            const card =
                event.target.closest(".story-card");

            if (card && card.dataset.storyId) {
                openStory(card.dataset.storyId);
            }

        }
    );

    storySections.addEventListener(
        "keydown",
        event => {

            if (
                event.key !== "Enter" &&
                event.key !== " "
            ) {
                return;
            }

            if (event.target.closest(".story-save")) {
                return;
            }

            const card =
                event.target.closest(".story-card");

            if (card && card.dataset.storyId) {
                event.preventDefault();
                openStory(card.dataset.storyId);
            }

        }
    );

}

/* =====================================================
   BACK BUTTON
   ===================================================== */

if (backBtn) {

    backBtn.addEventListener(
        "click",
        () => {

            closeChatSearch();
            clearSuggestions();
            closeReactionPops();
            closeProfile();

            if (currentRoute().page === "chat") {

                if (chatOpenedFromPage) {
                    window.history.back();
                } else {
                    window.location.hash =
                        chatOriginHash || "#home";
                }

                return;
            }

            chatScreen.style.display =
                "none";

            document.body.classList.remove("chat-open");

        }
    );

}

/* =====================================================
   VEYRA — CHARACTER PROFILE
   ===================================================== */

const storyProfiles = {};

let profileStoryId = null;

function paintSavedState(storyId) {

    const savedNow = isStorySaved(storyId);

    if (profileSave) {

        profileSave.textContent = savedNow
            ? "\u2605 Saved"
            : "\u2606 Save story";

        profileSave.setAttribute(
            "aria-pressed",
            savedNow ? "true" : "false"
        );

    }

    document
        .querySelectorAll(`.story-card[data-story-id="${storyId}"]`)
        .forEach(card => {

            card.classList.toggle("saved", savedNow);

            const button = card.querySelector(".story-save");

            if (!button) {
                return;
            }

            button.textContent = savedNow ? "\u2605" : "\u2606";
            button.title = savedNow
                ? "Remove from saved"
                : "Save story";
            button.setAttribute(
                "aria-pressed",
                savedNow ? "true" : "false"
            );

        });

}

function fillProfileBasics(story) {

    if (!story) {
        return;
    }

    if (profileAvatar) {
        profileAvatar.src = story.avatar || "";
        profileAvatar.alt = `${story.title || "Character"} portrait`;
    }

    if (profileTitle) {
        profileTitle.textContent = story.title || "Profile";
    }

    if (profileSection) {
        profileSection.textContent = story.section || "";
    }

    if (profileStatus) {
        profileStatus.textContent = story.status || "Online";
    }

    if (profileHook) {
        profileHook.textContent = story.hook || "";
    }

    if (profileGenres) {

        profileGenres.innerHTML = "";

        (story.genres || []).forEach(genre => {

            const chip = document.createElement("span");

            chip.className = "profile-genre";
            chip.textContent = genre;

            profileGenres.appendChild(chip);

        });

    }

    if (profileNoDetails) {
        profileNoDetails.hidden = true;
    }

    paintSavedState(story.id);

}

function fillProfileDetails(profile) {

    if (!profile) {
        return;
    }

    const who = [profile.characterName, profile.characterAge]
        .filter(Boolean)
        .join(", ");

    if (profileAboutBlock && profileAbout) {

        const hasAbout = Boolean(
            who || profile.personality
        );

        profileAboutBlock.hidden = !hasAbout;

        if (hasAbout) {

            profileAboutHeading.textContent = who
                ? `About ${who}`
                : "About";

            profileAbout.textContent =
                profile.personality || "";

        }

    }

    if (profileSettingBlock && profileSetting) {

        profileSettingBlock.hidden = !profile.setting;
        profileSetting.textContent = profile.setting || "";

    }

    if (profileScenarioBlock && profileScenario) {

        profileScenarioBlock.hidden = !profile.scenario;
        profileScenario.textContent = profile.scenario || "";

    }

    if (profileNoDetails) {
        profileNoDetails.hidden = Boolean(
            profile.personality ||
            profile.setting ||
            profile.scenario
        );
    }

}

const FOCUSABLE_SELECTOR = [
    "a[href]",
    "button:not([disabled])",
    "input:not([disabled])",
    "select:not([disabled])",
    "textarea:not([disabled])",
    "[tabindex]:not([tabindex='-1'])"
].join(",");

function isVisibleFocusTarget(element) {
    return Boolean(
        element &&
        document.contains(element) &&
        typeof element.focus === "function" &&
        element.getClientRects().length > 0
    );
}

function getFocusableElements(container) {

    if (!container) {
        return [];
    }

    return [...container.querySelectorAll(FOCUSABLE_SELECTOR)]
        .filter(isVisibleFocusTarget);

}

function rememberFocus(fallback) {

    const active = document.activeElement;

    if (
        active &&
        active !== document.body &&
        isVisibleFocusTarget(active)
    ) {
        return active;
    }

    return fallback || null;

}

function restoreFocus(target) {

    if (isVisibleFocusTarget(target)) {
        target.focus({ preventScroll: true });
    }

}

function trapFocus(container, event) {

    const focusables = getFocusableElements(container);

    if (!focusables.length) {
        event.preventDefault();
        return;
    }

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;
    const outside = !container.contains(active);

    if (event.shiftKey) {

        if (active === first || outside) {
            event.preventDefault();
            last.focus();
        }

        return;

    }

    if (active === last || outside) {
        event.preventDefault();
        first.focus();
    }

}

async function openProfile() {

    const story = storiesData[currentStoryId];

    if (!story || !profileSheet) {
        return;
    }

    profileStoryId = currentStoryId;
    profileReturnFocus = rememberFocus(chatProfileTrigger);

    fillProfileBasics(story);

    profileSheet.hidden = false;
    document.body.classList.add("profile-open");

    if (profileClose) {
        profileClose.focus();
    }

    if (storyProfiles[currentStoryId]) {
        fillProfileDetails(storyProfiles[currentStoryId]);
        return;
    }

    try {

        const response = await fetch(
            `${API_BASE}/stories/${encodeURIComponent(currentStoryId)}/profile`
        );

        if (!response.ok) {
            return;
        }

        const profile = await response.json();

        storyProfiles[currentStoryId] = profile;

        /* The reader may have closed the sheet while this was loading. */

        if (
            profileStoryId === currentStoryId &&
            profileSheet &&
            !profileSheet.hidden
        ) {
            fillProfileDetails(profile);
        }

    } catch (error) {

        if (profileNoDetails && profileStoryId === currentStoryId) {
            profileNoDetails.hidden = false;
        }

    }

}

function closeProfile() {

    if (!profileSheet) {
        return;
    }

    const wasOpen = !profileSheet.hidden;
    const returnTarget = profileReturnFocus || chatProfileTrigger;

    profileSheet.hidden = true;
    document.body.classList.remove("profile-open");

    profileStoryId = null;
    profileReturnFocus = null;

    if (wasOpen) {
        restoreFocus(returnTarget);
    }

}

if (chatProfileTrigger) {

    chatProfileTrigger.addEventListener(
        "click",
        openProfile
    );

    chatProfileTrigger.addEventListener(
        "keydown",
        event => {

            if (event.key === "Enter" || event.key === " ") {

                event.preventDefault();
                openProfile();

            }

        }
    );

}

if (profileClose) {
    profileClose.addEventListener("click", closeProfile);
}

if (profileBackdrop) {
    profileBackdrop.addEventListener("click", closeProfile);
}

if (profileContinue) {
    profileContinue.addEventListener("click", closeProfile);
}

if (profileSave) {

    profileSave.addEventListener("click", () => {

        if (!currentStoryId) {
            return;
        }

        const savedNow = toggleStorySaved(currentStoryId);

        paintSavedState(currentStoryId);

        showToast(
            savedNow
                ? "Story saved \u2605"
                : "Removed from saved"
        );

    });

}

document.addEventListener(
    "keydown",
    event => {

        if (profileSheet && !profileSheet.hidden) {

            if (event.key === "Escape") {
                event.preventDefault();
                closeProfile();
            } else if (event.key === "Tab") {
                trapFocus(
                    profileSheet.querySelector(".profile-card"),
                    event
                );
            }

            return;

        }

        if (recapPanel && !recapPanel.hidden) {

            if (event.key === "Escape") {
                event.preventDefault();
                setRecapOpen(false);
            } else if (event.key === "Tab") {
                trapFocus(recapPanel, event);
            }

        }

    }
);

/* =====================================================
   TYPING INDICATOR
   ===================================================== */

let presenceTyping = false;

/**
 * Shows "typing…" under her name while the reply is being written and
 * revealed, then returns to the story's own status.
 */
function setChatPresence(typing) {

    presenceTyping = Boolean(typing);

    if (!chatStatus) {
        return;
    }

    const story = storiesData[currentStoryId];

    chatStatus.textContent = presenceTyping
        ? "typing\u2026"
        : ((story && story.status) || "Online");

    chatStatus.classList.toggle("is-typing", presenceTyping);

}

function showTypingIndicator() {

    const typing =
        document.createElement("div");

    typing.classList.add(
        "typing-indicator"
    );

    typing.innerHTML = `

        <span class="typing-dot"></span>

        <span class="typing-dot"></span>

        <span class="typing-dot"></span>

    `;

    chatMessages.appendChild(
        typing
    );

    chatMessages.scrollTop =
        chatMessages.scrollHeight;

    return typing;

}

/* =====================================================
   HUMAN TIMING
   ===================================================== */

function wait(ms) {

    return new Promise(resolve => setTimeout(resolve, ms));

}

const reduceMotionQuery = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;

function prefersReducedMotion() {

    return Boolean(reduceMotionQuery && reduceMotionQuery.matches);

}

/**
 * A reply should not pop in the instant the server answers: she needs a beat
 * to read the message and type. Longer replies take a little longer, with a
 * small random jitter so the rhythm never feels mechanical.
 */
function humanThinkDelay(replyText) {

    if (prefersReducedMotion()) {
        return 0;
    }

    const length = String(replyText || "").length;
    const base = 560 + Math.min(1050, length * 3.4);

    return Math.round(base + Math.random() * 380);

}

/* =====================================================
   AI RESPONSE
   ===================================================== */

async function sendDemoAIResponse() {

    const storyId = currentStoryId;

    if (!storyId) {
        return;
    }
isWaitingForAI = true;

if (sendBtn) {
    sendBtn.disabled = true;
}
    const typing =
        showTypingIndicator();
    const thinkStartedAt = Date.now();

    setChatPresence(true);

    try {

        const story =
            storiesData[storyId];

        const response =
            await fetch(
                `${API_BASE}/chat`,
                {
                    method: "POST",

                    headers: {
                        "Content-Type":
                            "application/json"
                    },

                    body: JSON.stringify({
                        message: pendingMessage,
                        story: story.title,
                        storyId: storyId,
                        language:
                            languageSelect
                                ? languageSelect.value
                                : "hin",
                        length:
                            lengthSelect
                                ? lengthSelect.value
                                : "normal",
                        tone:
                            currentTone(),
                        memories:
                            getMemories(storyId).map(item =>
                                item.action
                                    ? `*${item.action}* ${item.text}`
                                    : item.text
                            ),
                        history: pendingHistory
                    })
                }
            );

        if (!response.ok) {
            if (typing) {
                typing.remove();
            }

            throw new Error(
                "AI server error: " +
                response.status
            );
        }

        const data =
            await response.json();

const replyText = data.reply || "";
const actionMatch = replyText.match(
    /^\s*\[Character action:\s*([\s\S]*?)\]\s*["']?\s*/i
);

if (actionMatch) {
    if (!data.action || !data.action.trim()) {
        data.action = actionMatch[1].trim();
    }

    data.reply = replyText.substring(actionMatch[0].length).trim();
}
data.reply = (data.reply || "").replace(/["']\s*$/, "").trim();

        /* Keep the typing indicator up for a human beat before she answers. */

        const remainingThink =
            humanThinkDelay(data.reply) - (Date.now() - thinkStartedAt);

        if (remainingThink > 0 && currentStoryId === storyId) {
            await wait(remainingThink);
        }

        if (typing) {
            typing.remove();
        }

            console.log("VEYRA raw response:", data);
console.log("Action:", data.action);
console.log("Reply:", data.reply);

        /*
         * The user may have opened another story while the reply was on
         * its way. Save it to the original conversation instead of
         * dropping it into whichever chat is open now.
         */
        if (currentStoryId !== storyId) {

            addMessageToHistory(
                "ai",
                data.reply || "",
                data.action || "",
                data.emotion || "",
                storyId
            );

            return;
        }

        /* =========================================
           AI ACTION + REPLY
           ========================================= */

        if (
            (data.action &&
                data.action.trim() !== "") ||
            (data.reply &&
                data.reply.trim() !== "")
        ) {

            const aiMessageId = newMessageId();

            const aiMessage =
                createMessageElement({

                    id:
                        aiMessageId,

                    type:
                        "ai",

                    text:
                        data.reply || "",

                    action:
                        data.action || "",

                    emotion:
                        data.emotion || "",

                    time:
                        getCurrentTime()

                });

            ensureTodayDivider();

            chatMessages.appendChild(
                aiMessage
            );

            addMessageToHistory(

                "ai",

                data.reply || "",

                data.action || "",

                data.emotion || "",

                currentStoryId,

                aiMessageId

            );

            /* LET THE ROOM FEEL HER MOOD */

            setMood(data.emotion || "");

            markLastAI();

            clearSuggestions();

            /* REVEAL THE REPLY LIKE A PERSON TYPING IT */

            typeOutMessage(
                aiMessage.querySelector(".message-text"),
                data.reply || "",
                () => {

                    if (currentStoryId === storyId) {
                        setChatPresence(false);
                        renderSuggestions(data.emotion || "");
                    }

                }
            );

        } else if (currentStoryId === storyId) {

            setChatPresence(false);

        }

        /* SCROLL */

        chatMessages.scrollTop =
            chatMessages.scrollHeight;

    }

catch (error) {
    if (typing) {
        typing.remove();
    }

    if (currentStoryId !== storyId) {
        return;
    }

    setChatPresence(false);

    console.error("VEYRA AI Error:", error);

    clearSuggestions();

    let errorText =
        "Hmm... connection thoda slow hai. Ek baar phir try karo 👀";

    if (error.message.startsWith("AI server error:")) {
        errorText =
            "VEYRA abhi reply nahi kar pa raha. Thodi der baad try karo 👀";
    }

    const errorMessage = createMessageElement({
        type: "ai",
        error: true,
        text: errorText,
        action: "",
        time: getCurrentTime()
    });

    chatMessages.appendChild(errorMessage);
    const retryButton = document.createElement("button");

retryButton.textContent = "Retry";
retryButton.className = "retry-button";

retryButton.addEventListener("click", () => {
    retryButton.remove();
    errorMessage.remove();
    sendDemoAIResponse();
});

chatMessages.appendChild(retryButton);

    markLastAI();

    // Error ko conversation history mein save nahi karna.

    chatMessages.scrollTop = chatMessages.scrollHeight;
}
finally {
    isWaitingForAI = false;

    if (sendBtn) {
        sendBtn.disabled = false;
    }
}
}
/* =====================================================
   SEND MESSAGE
   ===================================================== */

function sendMessage() {
    if (isWaitingForAI) {
    return;
}

    if (!messageInput) {
        return;
    }

    if (!currentStoryId) {
        return;
    }

    const messageText =
        messageInput.value.trim();

    pendingMessage = messageText;

    pendingHistory =
        getChatHistory(currentStoryId);

    /* EMPTY */

    if (messageText === "") {
        return;
    }

    clearSuggestions();

    /* =================================================
       USER MESSAGE
       ================================================= */

    const actionMatch = messageText.match(
    /^\*([^*]+)\*\s*([\s\S]*)$/
);

const userAction = actionMatch
    ? actionMatch[1].trim()
    : "";

const userDialogue = actionMatch
    ? actionMatch[2].trim()
    : messageText;

const userId = newMessageId();

    const userMessage = createMessageElement({
    id: userId,
    type: "user",
    text: userDialogue,
    action: userAction,
    time: getCurrentTime()
});

    ensureTodayDivider();

    chatMessages.appendChild(
        userMessage
    );

    /* SAVE */

    addMessageToHistory(
    "user",
    userDialogue,
    userAction,
    "",
    currentStoryId,
    userId
);

    /* The draft is now a sent message. */

    clearDraft(currentStoryId);

    /* CLEAR INPUT */

    messageInput.value = "";

    resizeComposer();

    /* =================================================
       DEMO AI TYPING
       ================================================= */

    sendDemoAIResponse();

    /* SCROLL */

    chatMessages.scrollTop =
        chatMessages.scrollHeight;

}

/* =====================================================
   SEND BUTTON
   ===================================================== */

if (sendBtn) {

    sendBtn.addEventListener(
        "click",
        sendMessage
    );

}

/* =====================================================
   ENTER KEY
   ===================================================== */

if (messageInput) {

    messageInput.addEventListener(
        "keydown",
        event => {

            if (
                event.key === "Enter" &&
                !event.shiftKey
            ) {

                event.preventDefault();

                sendMessage();

            }

        }
    );

}

/* =====================================================
   COMPOSER AUTO-GROW
   ===================================================== */

if (messageInput) {

    messageInput.addEventListener(
        "input",
        () => {

            resizeComposer();
            saveDraft(currentStoryId, messageInput.value);

        }
    );

    resizeComposer();

}

/* =====================================================
   LANGUAGE
   ===================================================== */

if (languageSelect) {

    const savedLanguage =
        localStorage.getItem("veyra_language");

    if (savedLanguage) {

        languageSelect.value =
            savedLanguage;

    }

    const applyLanguagePlaceholder = () => {

        if (!messageInput) {
            return;
        }

        if (languageSelect.value === "hi") {

            messageInput.placeholder =
                "अपना संदेश लिखें...";

        }

        else if (languageSelect.value === "hin") {

            messageInput.placeholder =
                "Kuch likho...";

        }

        else {

            messageInput.placeholder =
                "Type a message...";

        }

    };

    applyLanguagePlaceholder();

    languageSelect.addEventListener(
        "change",
        () => {

            localStorage.setItem(
                "veyra_language",
                languageSelect.value
            );

            applyLanguagePlaceholder();

        }
    );

}

/* =====================================================
   REPLY LENGTH
   ===================================================== */

if (lengthSelect) {

    const savedLength =
        localStorage.getItem("veyra_reply_length");

    if (
        savedLength === "short" ||
        savedLength === "long" ||
        savedLength === "normal"
    ) {
        lengthSelect.value = savedLength;
    }

    lengthSelect.addEventListener(
        "change",
        () => {

            localStorage.setItem(
                "veyra_reply_length",
                lengthSelect.value
            );

        }
    );

}

/* =====================================================
   CLEAR CURRENT CHAT
   ===================================================== */

async function clearCurrentChat() {

    if (!currentStoryId) {

        alert(
            "Pehle koi story open karo."
        );

        return;

    }

    const story =
        storiesData[currentStoryId];

    const confirmed =
        confirm(
            `Clear chat with "${story.title}"?\n\nThis will remove only this conversation.`
        );

    if (!confirmed) {
        return;
    }

    /* REMOVE SAVED CHAT */

    try {

        await fetch(
            `${API_BASE}/chats/${encodeURIComponent(currentStoryId)}`,
            { method: "DELETE" }
        );

    } catch (error) {

        /* Offline: still clear the local copy. */

    }

    localStorage.removeItem(
        `veyra_chat_${currentStoryId}`
    );

    delete serverChatIndex[currentStoryId];

    /* Pinned memories point at messages that no longer exist. */

    saveMemories([]);
    renderMemoryPanel();

    /* RESTORE OPENING MESSAGE */

    saveChatHistory(

        currentStoryId,

        [

            {

                type:
                    "ai",

                text:
                    story.openingMessage,

                time:
                    getCurrentTime(),

                ts:
                    Date.now(),

                provisional:
                    true

            }

        ]

    );

    /* RENDER */

    renderChatHistory();

    clearSuggestions();

    /* Start fresh: drop any half-typed draft from the old chat. */

    clearDraft(currentStoryId);

    if (messageInput) {
        messageInput.value = "";
        resizeComposer();
    }

    setChatPresence(false);

}

/* =====================================================
   MORE BUTTON + CHAT MENU
   ===================================================== */

if (moreBtn && chatMenu) {

    chatMenu.setAttribute("role", "menu");

    chatMenu.querySelectorAll("button").forEach(button => {
        button.setAttribute("role", "menuitem");
    });

    const menuItems = () =>
        [...chatMenu.querySelectorAll("button:not([disabled])")];

    const setMenuOpen = (open, options = {}) => {

        const wasOpen = !chatMenu.hidden;

        chatMenu.hidden = !open;

        moreBtn.setAttribute(
            "aria-expanded",
            open ? "true" : "false"
        );

        if (open) {

            const items = menuItems();

            if (!items.length) {
                return;
            }

            items[options.focusLast ? items.length - 1 : 0].focus();

            return;

        }

        if (wasOpen && options.restoreFocus) {
            moreBtn.focus({ preventScroll: true });
        }

    };

    moreBtn.addEventListener(
        "click",
        event => {

            event.stopPropagation();

            setMenuOpen(chatMenu.hidden);

        }
    );

    chatMenu.addEventListener(
        "keydown",
        event => {

            const items = menuItems();

            if (!items.length) {
                return;
            }

            const current = items.indexOf(document.activeElement);

            if (event.key === "ArrowDown") {
                event.preventDefault();
                items[(current + 1) % items.length].focus();
            } else if (event.key === "ArrowUp") {
                event.preventDefault();
                items[
                    (current - 1 + items.length) % items.length
                ].focus();
            } else if (event.key === "Home") {
                event.preventDefault();
                items[0].focus();
            } else if (event.key === "End") {
                event.preventDefault();
                items[items.length - 1].focus();
            } else if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                setMenuOpen(false, { restoreFocus: true });
            } else if (event.key === "Tab") {
                /* Close first so Tab continues from the trigger button. */
                setMenuOpen(false, { restoreFocus: true });
            }

        }
    );

    chatMenu.addEventListener(
        "click",
        event => {

            const button =
                event.target.closest("button");

            if (!button) {
                return;
            }

            const action = button.dataset.action;

            setMenuOpen(false, { restoreFocus: true });

            if (action === "memory") {

                setMemoryOpen(memoryPanel ? memoryPanel.hidden : false);

            }

            else if (action === "recap") {

                setRecapOpen(recapPanel ? recapPanel.hidden : false);

            }

            else if (action === "copy-transcript") {

                copyText(buildTranscript(currentStoryId))
                    .then(copied => {

                        showToast(
                            copied
                                ? "Transcript copied ✓"
                                : "Copy failed"
                        );

                    });

            }

            else if (action === "download") {

                downloadTranscript();
                showToast("Chat downloaded ⬇");

            }

            else if (action === "download-md") {

                downloadMarkdownTranscript();
                showToast("Markdown downloaded ⬇");

            }

            else if (action === "clear") {

                clearCurrentChat();

            }

        }
    );

    document.addEventListener(
        "click",
        event => {

            if (chatMenu.hidden) {
                return;
            }

            if (
                chatMenu.contains(event.target) ||
                moreBtn.contains(event.target)
            ) {
                return;
            }

            setMenuOpen(false);

        }
    );

    document.addEventListener(
        "keydown",
        event => {

            if (
                event.key === "Escape" &&
                !chatMenu.hidden
            ) {
                setMenuOpen(false, { restoreFocus: true });
            }

        }
    );

    if (backBtn) {

        backBtn.addEventListener(
            "click",
            () => setMenuOpen(false)
        );

    }

}

/* =====================================================
   SCROLL TO LATEST
   ===================================================== */

function updateScrollBottomButton() {
    if (!chatMessages || !scrollBottomBtn) {
        return;
    }

    const distance =
        chatMessages.scrollHeight -
        chatMessages.scrollTop -
        chatMessages.clientHeight;

    scrollBottomBtn.classList.toggle(
        "show",
        distance > 220
    );
}

if (chatMessages && scrollBottomBtn) {

    chatMessages.addEventListener(
        "scroll",
        updateScrollBottomButton,
        { passive: true }
    );

    scrollBottomBtn.addEventListener(
        "click",
        () => {

            chatMessages.scrollTo({
                top: chatMessages.scrollHeight,
                behavior: "smooth"
            });

        }
    );

    updateScrollBottomButton();

}

/* =====================================================
   INITIAL STATE
   ===================================================== */

if (chatScreen) {

    chatScreen.style.display =
        "none";

}

/* =====================================================
   VEYRA — EMOJI PICKER
   ===================================================== */

/* =====================================================
   VEYRA — EMOJI PICKER
   ===================================================== */

const emojiBtn =
    document.querySelector('.input-icon[title="Emoji"]');

const emojiList = [
    "😀", "😂", "🤣", "😊", "😍",
    "🥰", "😘", "😉", "😏", "😌",
    "😳", "🥺", "😭", "😤", "😒",
    "🙄", "😎", "🤭", "🤔", "👀",
    "❤️", "🖤", "💗", "💜", "🔥",
    "✨", "🤍", "🫶", "👍", "🙏"
];

if (emojiBtn && messageInput) {

    const emojiPicker =
        document.createElement("div");

    emojiPicker.className =
        "emoji-picker";

    emojiList.forEach(emoji => {

        const button =
            document.createElement("button");

        button.type = "button";

        button.textContent = emoji;

        button.addEventListener(
            "click",
            () => {

                messageInput.value += emoji;

                messageInput.focus();

                resizeComposer();
                saveDraft(currentStoryId, messageInput.value);

            }
        );

        emojiPicker.appendChild(
            button
        );

    });

    /* Picker ko chat input ke andar rakho */

    const chatInput =
        document.querySelector(".chat-input");

    if (chatInput) {

        /* The composer is already positioned; that anchors the picker. */

        chatInput.appendChild(
            emojiPicker
        );

    }

    /* Toggle */

    emojiBtn.addEventListener(
        "click",
        (event) => {

            event.preventDefault();

            event.stopPropagation();

            emojiPicker.classList.toggle(
                "show"
            );

        }
    );

    /* Outside click */

    document.addEventListener(
        "click",
        event => {

            if (
                !emojiPicker.contains(event.target) &&
                event.target !== emojiBtn
            ) {

                emojiPicker.classList.remove(
                    "show"
                );

            }

        }
    );

}

/* =====================================================
   PAGE ROUTING
   Home / Stories / About / Create + genre tabs
   ===================================================== */

const pageViews =
    Array.from(document.querySelectorAll(".page-view"));

const navLinks =
    Array.from(document.querySelectorAll("nav a[data-nav]"));

const sectionTabs =
    document.getElementById("sectionTabs");

function currentRoute() {

    let hash =
        window.location.hash.replace(/^#/, "");

    try {
        hash = decodeURIComponent(hash);
    } catch (error) {
        /* Keep the raw hash if someone typed a malformed escape. */
    }

    const parts =
        hash.split("/").filter(Boolean);

    const page = parts[0] || "home";

    if (page === "chat") {
        return {
            page: "chat",
            storyId: parts[1] || "",
            section: ""
        };
    }

    return {
        page,
        storyId: "",
        section: parts[1] || ""
    };

}

function buildSectionTabs() {

    if (!sectionTabs) {
        return;
    }

    ["All", "Saved"].concat(SECTION_ORDER).forEach(name => {

        const button =
            document.createElement("button");

        button.type = "button";
        button.textContent = name;
        button.dataset.section = name;

        button.addEventListener("click", () => {

            window.location.hash =
                name === "All"
                    ? "#stories"
                    : `#stories/${encodeURIComponent(name)}`;

        });

        sectionTabs.appendChild(button);

    });

}

const storySearch =
    document.getElementById("storySearch");

const storySearchEmpty =
    document.getElementById("storySearchEmpty");

const storySearchStatus =
    document.getElementById("storySearchStatus");

function matchesStorySearch(story, query) {

    if (!query) {
        return true;
    }

    const haystack = [
        story.title,
        story.hook,
        (story.genres || []).join(" ")
    ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

    return haystack.includes(query);

}

/**
 * Applies the active section tab and the search box together, so a section
 * disappears when nothing in it matches.
 */
function applyStoryFilters(selected) {

    const query = storySearch
        ? storySearch.value.trim().toLowerCase()
        : "";

    const savedOnly = selected === "Saved";

    let visibleCards = 0;

    document
        .querySelectorAll(".story-section")
        .forEach(block => {

            let matchingCards = 0;

            block
                .querySelectorAll(".story-card")
                .forEach(card => {

                    const story =
                        storiesData[card.dataset.storyId] || {};

                    const matches =
                        matchesStorySearch(story, query) &&
                        (!savedOnly ||
                            isStorySaved(card.dataset.storyId));

                    card.style.display =
                        matches ? "" : "none";

                    if (matches) {
                        matchingCards++;
                    }

                });

            const sectionMatches =
                selected === "All" ||
                savedOnly ||
                block.dataset.section === selected;

            const show =
                sectionMatches && matchingCards > 0;

            block.style.display =
                show ? "" : "none";

            if (show) {
                visibleCards += matchingCards;
            }

        });

    if (storySearchEmpty) {

        const showEmpty =
            visibleCards === 0 &&
            (query !== "" || savedOnly);

        storySearchEmpty.style.display =
            showEmpty ? "block" : "none";

        storySearchEmpty.textContent =
            savedOnly
                ? "Abhi koi story saved nahi hai. Kisi card ke corner pe ☆ dabao."
                : "Koi story nahi mili. Kuch aur try karo.";

    }

    if (storySearchStatus) {

        const rawQuery = storySearch
            ? storySearch.value.trim()
            : "";
        const noun = visibleCards === 1 ? "story" : "stories";
        let statusText = "";

        if (savedOnly) {
            statusText = rawQuery
                ? `${visibleCards} saved ${noun} for “${rawQuery}”`
                : `${visibleCards} saved ${noun}`;
        } else if (rawQuery) {
            statusText = selected === "All"
                ? `${visibleCards} ${noun} for “${rawQuery}”`
                : `${visibleCards} ${noun} for “${rawQuery}” in ${selected}`;
        } else if (selected !== "All") {
            statusText = `${visibleCards} ${noun} in ${selected}`;
        }

        storySearchStatus.textContent = statusText;
        storySearchStatus.hidden = !statusText;

    }

}

function applyRoute() {

    const route =
        currentRoute();

    if (route.page === "chat") {

        const storyId = route.storyId;

        if (!storyId) {
            window.location.replace("#stories");
            return;
        }

        if (!storiesData[storyId]) {

            /*
             * On a cold load the catalog is still on its way; wait for
             * loadStories() to call applyRoute() again. Once loaded, an
             * unknown id falls back to the library instead of a blank chat.
             */
            if (!window.VEYRA_STORIES_LOADED) {
                return;
            }

            window.location.replace("#stories");
            return;
        }

        pageViews.forEach(view => view.classList.remove("active"));
        navLinks.forEach(link => link.classList.remove("active"));

        if (currentStoryId !== storyId) {
            openStory(storyId, { fromRoute: true });
        } else if (chatScreen) {
            chatScreen.style.display = "block";
            document.body.classList.add("chat-open");
        }

        return;
    }

    const page =
        pageViews.some(view => view.dataset.page === route.page)
            ? route.page
            : "home";

    pageViews.forEach(view => {
        view.classList.toggle(
            "active",
            view.dataset.page === page
        );
    });

    navLinks.forEach(link => {
        link.classList.toggle(
            "active",
            link.dataset.nav === page
        );
    });

    if (chatScreen) {
        chatScreen.style.display = "none";
        document.body.classList.remove("chat-open");
    }

    if (page === "home" && window.VEYRA_HOME_READY) {
        renderHome();
    }

    if (page === "stories") {

        const selected =
            route.section &&
            ["All", "Saved"]
                .concat(SECTION_ORDER)
                .includes(route.section)
                ? route.section
                : "All";

        if (sectionTabs) {
            Array.from(sectionTabs.children).forEach(button => {
                button.classList.toggle(
                    "active",
                    button.dataset.section === selected
                );
            });
        }

        applyStoryFilters(selected);

    }

}

window.addEventListener("hashchange", applyRoute);

if (storySearch) {

    storySearch.addEventListener("input", applyRoute);

    storySearch.addEventListener("keydown", event => {

        if (event.key === "Escape" && storySearch.value) {
            event.preventDefault();
            storySearch.value = "";
            applyRoute();
        }

    });

}

document.addEventListener("keydown", event => {

    if (
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.key !== "/"
    ) {
        return;
    }

    if (currentRoute().page !== "stories" || !storySearch) {
        return;
    }

    const active = document.activeElement;

    if (
        active &&
        (
            active.tagName === "INPUT" ||
            active.tagName === "TEXTAREA" ||
            active.tagName === "SELECT" ||
            active.isContentEditable
        )
    ) {
        return;
    }

    event.preventDefault();
    storySearch.focus();
    storySearch.select();

});

buildSectionTabs();
applyRoute();

/* =====================================================
   LOCAL BACKUP — EXPORT / RESTORE
   ===================================================== */

const BACKUP_FORMAT = "veyra-backup";
const BACKUP_VERSION = 1;
const BACKUP_MAX_BYTES = 5 * 1024 * 1024;
const BACKUP_STORY_ID = /^[A-Za-z0-9_-]{1,64}$/;

const backupExportBtn =
    document.getElementById("backupExportBtn");

const backupImportBtn =
    document.getElementById("backupImportBtn");

const backupImportInput =
    document.getElementById("backupImportInput");

function isPlainObject(value) {
    return Boolean(value) &&
        typeof value === "object" &&
        !Array.isArray(value);
}

function backupStoryIdsFromStorage() {

    const ids = new Set();

    for (let i = 0; i < localStorage.length; i++) {

        const key = localStorage.key(i) || "";
        /* Longer timestamp prefixes first so ts keys do not read as ids. */
        const match = key.match(
            /^veyra_(?:chat_ts|memory_ts|chat|memory|draft)_(.+)$/
        );

        if (match && BACKUP_STORY_ID.test(match[1])) {
            ids.add(match[1]);
        }

    }

    return [...ids];

}

function buildBackupPayload() {

    const stories = {};

    backupStoryIdsFromStorage().forEach(storyId => {

        const entry = {};
        const messages = getChatHistory(storyId).filter(message =>
            message && typeof message.text === "string"
        );
        const memories = getMemories(storyId).filter(memory =>
            memory && typeof memory.text === "string"
        );
        const draft = getDraft(storyId);
        const chatStamp = localStorage.getItem(`veyra_chat_ts_${storyId}`);
        const memoryStamp = localStorage.getItem(`veyra_memory_ts_${storyId}`);

        if (messages.length) {
            entry.messages = messages;
        }

        if (chatStamp) {
            entry.updatedAt = chatStamp;
        }

        if (memories.length) {
            entry.memories = memories;
        }

        if (memoryStamp) {
            entry.memoriesUpdatedAt = memoryStamp;
        }

        if (draft.trim()) {
            entry.draft = draft;
        }

        if (Object.keys(entry).length) {
            stories[storyId] = entry;
        }

    });

    return {
        format: BACKUP_FORMAT,
        version: BACKUP_VERSION,
        exportedAt: new Date().toISOString(),
        savedStories: getSavedStoryIds(),
        savedAt: localStorage.getItem(SAVED_TS_KEY) || null,
        preferences: {
            language: localStorage.getItem("veyra_language"),
            replyLength: localStorage.getItem("veyra_reply_length"),
            tone: localStorage.getItem(TONE_KEY)
        },
        stories
    };

}

function exportBackup() {

    try {

        const payload = buildBackupPayload();
        const today = new Date().toISOString().slice(0, 10);

        downloadTextFile(
            JSON.stringify(payload, null, 2),
            `veyra-backup-${today}.json`,
            "application/json"
        );

        const chatCount = Object.keys(payload.stories).length;

        showToast(
            `Backup exported ✓ ${chatCount} ${chatCount === 1 ? "chat" : "chats"}`
        );

    } catch (error) {

        showToast("Backup export failed");

    }

}

function cleanBackupStamp(value) {

    if (typeof value !== "string" && typeof value !== "number") {
        return null;
    }

    const time = Date.parse(value);

    return Number.isNaN(time) ? null : new Date(time).toISOString();

}

function cleanBackupMessage(raw) {

    if (!isPlainObject(raw)) {
        return null;
    }

    const text = typeof raw.text === "string"
        ? raw.text.trim().slice(0, 4000)
        : "";

    if (!text) {
        return null;
    }

    const message = {
        id: typeof raw.id === "string" && raw.id.trim()
            ? raw.id.trim().slice(0, 80)
            : newMessageId(),
        type: raw.type === "user" ? "user" : "ai",
        text
    };

    if (typeof raw.action === "string" && raw.action.trim()) {
        message.action = raw.action.trim().slice(0, 600);
    }

    if (typeof raw.emotion === "string" && raw.emotion.trim()) {
        message.emotion = raw.emotion.trim().slice(0, 40);
    }

    if (typeof raw.reaction === "string" && raw.reaction.trim()) {
        message.reaction = raw.reaction.trim().slice(0, 16);
    }

    if (typeof raw.time === "string" && raw.time.trim()) {
        message.time = raw.time.trim().slice(0, 40);
    }

    if (Number.isFinite(raw.ts) && raw.ts > 0) {
        message.ts = raw.ts;
    }

    if (raw.provisional === true) {
        message.provisional = true;
    }

    return message;

}

function cleanBackupMemory(raw) {

    if (!isPlainObject(raw)) {
        return null;
    }

    const id = typeof raw.id === "string"
        ? raw.id.trim().slice(0, 80)
        : "";

    const text = typeof raw.text === "string"
        ? raw.text.trim().slice(0, 2000)
        : "";

    if (!id || !text) {
        return null;
    }

    const memory = {
        id,
        type: raw.type === "user" ? "user" : "ai",
        text
    };

    if (typeof raw.action === "string" && raw.action.trim()) {
        memory.action = raw.action.trim().slice(0, 600);
    }

    return memory;

}

function sanitizeBackup(raw) {

    if (
        !isPlainObject(raw) ||
        raw.format !== BACKUP_FORMAT ||
        raw.version !== BACKUP_VERSION ||
        !isPlainObject(raw.stories)
    ) {
        return null;
    }

    const stories = {};

    Object.keys(raw.stories).forEach(storyId => {

        if (!BACKUP_STORY_ID.test(storyId)) {
            return;
        }

        const source = raw.stories[storyId];

        if (!isPlainObject(source)) {
            return;
        }

        const messages = [];
        const messageIds = new Set();

        (Array.isArray(source.messages) ? source.messages : [])
            .forEach(item => {

                const message = cleanBackupMessage(item);

                if (!message || messageIds.has(message.id)) {
                    return;
                }

                messageIds.add(message.id);
                messages.push(message);

            });

        const memories = [];

        (Array.isArray(source.memories) ? source.memories : [])
            .forEach(item => {

                if (memories.length >= 20) {
                    return;
                }

                const memory = cleanBackupMemory(item);

                if (
                    !memory ||
                    memories.some(existing => existing.id === memory.id)
                ) {
                    return;
                }

                memories.push(memory);

            });

        const draft = typeof source.draft === "string"
            ? source.draft.slice(0, 4000)
            : "";

        if (!messages.length && !memories.length && !draft.trim()) {
            return;
        }

        stories[storyId] = {
            messages: messages.slice(-300),
            memories,
            draft,
            updatedAt: cleanBackupStamp(source.updatedAt),
            memoriesUpdatedAt: cleanBackupStamp(source.memoriesUpdatedAt)
        };

    });

    const savedStories = [
        ...new Set(
            (Array.isArray(raw.savedStories) ? raw.savedStories : [])
                .filter(id =>
                    typeof id === "string" && BACKUP_STORY_ID.test(id)
                )
        )
    ];

    const preferences = {};
    const prefSource = isPlainObject(raw.preferences)
        ? raw.preferences
        : {};

    if (["en", "hi", "hin"].includes(prefSource.language)) {
        preferences.language = prefSource.language;
    }

    if (["short", "normal", "long"].includes(prefSource.replyLength)) {
        preferences.replyLength = prefSource.replyLength;
    }

    if (
        ["auto", "flirty", "playful", "soft", "bold", "moody"]
            .includes(prefSource.tone)
    ) {
        preferences.tone = prefSource.tone;
    }

    return {
        stories,
        savedStories,
        preferences
    };

}

function applyBackupPreferences(preferences) {

    if (preferences.language) {
        localStorage.setItem("veyra_language", preferences.language);

        if (languageSelect) {
            languageSelect.value = preferences.language;
            languageSelect.dispatchEvent(new Event("change"));
        }
    }

    if (preferences.replyLength) {
        localStorage.setItem("veyra_reply_length", preferences.replyLength);

        if (lengthSelect) {
            lengthSelect.value = preferences.replyLength;
        }
    }

    if (preferences.tone) {
        localStorage.setItem(TONE_KEY, preferences.tone);

        if (toneSelect) {
            toneSelect.value = preferences.tone;
        }
    }

}

function applyRestoredBackup(backup) {

    const keysToRemove = [];

    for (let i = 0; i < localStorage.length; i++) {

        const key = localStorage.key(i) || "";

        if (
            key.startsWith("veyra_chat_") ||
            key.startsWith("veyra_memory_") ||
            key.startsWith("veyra_draft_") ||
            key === SAVED_STORIES_KEY ||
            key === SAVED_TS_KEY
        ) {
            keysToRemove.push(key);
        }

    }

    keysToRemove.forEach(key => localStorage.removeItem(key));

    const now = new Date().toISOString();
    const storyIds = Object.keys(backup.stories);

    storyIds.forEach(storyId => {

        const entry = backup.stories[storyId];

        if (entry.messages.length) {
            localStorage.setItem(
                `veyra_chat_${storyId}`,
                JSON.stringify(entry.messages)
            );
            localStorage.setItem(`veyra_chat_ts_${storyId}`, now);
        }

        if (entry.memories.length) {
            localStorage.setItem(
                `veyra_memory_${storyId}`,
                JSON.stringify(entry.memories)
            );
            localStorage.setItem(`veyra_memory_ts_${storyId}`, now);
        }

        if (entry.draft.trim()) {
            localStorage.setItem(`veyra_draft_${storyId}`, entry.draft);
        }

    });

    localStorage.setItem(
        SAVED_STORIES_KEY,
        JSON.stringify(backup.savedStories)
    );
    localStorage.setItem(SAVED_TS_KEY, now);

    applyBackupPreferences(backup.preferences);

    return now;

}

async function pushRestoredBackupToServer(backup, previousIds) {

    const tasks = [];
    const ids = new Set([...previousIds, ...Object.keys(backup.stories)]);

    ids.forEach(storyId => {

        const entry = backup.stories[storyId];
        const encoded = encodeURIComponent(storyId);

        if (entry && entry.messages.length) {

            tasks.push(fetch(
                `${API_BASE}/chats/${encoded}`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ messages: entry.messages })
                }
            ));

        } else {

            tasks.push(fetch(
                `${API_BASE}/chats/${encoded}`,
                { method: "DELETE" }
            ));

        }

        if (entry) {

            tasks.push(fetch(
                `${API_BASE}/chats/${encoded}/memories`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ memories: entry.memories })
                }
            ));

        }

    });

    tasks.push(syncBookmarksToServer());

    await Promise.race([
        Promise.allSettled(tasks),
        new Promise(resolve => setTimeout(resolve, 2500))
    ]);

}

function refreshAfterBackupRestore(backup) {

    setMemoryOpen(false);
    setRecapOpen(false);

    /*
     * Drop stale server summaries so restored local counts and timestamps
     * show immediately; the fresh index is loaded again after the push.
     */
    Object.keys(serverChatIndex).forEach(storyId => {
        delete serverChatIndex[storyId];
    });

    const draftIds = Object.keys(backup.stories);

    draftIds.forEach(storyId => refreshStoryDraftUI(storyId));

    if (
        currentRoute().page === "chat" &&
        currentStoryId &&
        storiesData[currentStoryId]
    ) {
        openStory(currentStoryId, { fromRoute: true });
    } else {
        refreshStoryCardMeta(currentStoryId);
    }

    refreshSavedStoryUI();
    refreshAllStoryCardMeta();

    if (window.VEYRA_HOME_READY) {
        renderHome();
    }

}

async function restoreBackupFile(file) {

    if (!file) {
        return;
    }

    if (file.size > BACKUP_MAX_BYTES) {
        showToast("Backup file is too large (max 5 MB)");
        return;
    }

    let raw;

    try {
        raw = JSON.parse(await file.text());
    } catch (error) {
        showToast("Backup file is not valid JSON");
        return;
    }

    const backup = sanitizeBackup(raw);

    if (!backup) {
        showToast("This file is not a VEYRA backup");
        return;
    }

    const storyIds = Object.keys(backup.stories);
    const messageCount = storyIds.reduce(
        (total, storyId) =>
            total + backup.stories[storyId].messages.length,
        0
    );

    const confirmed = confirm(
        `Restore ${storyIds.length} ${storyIds.length === 1 ? "chat" : "chats"} ` +
        `(${messageCount} ${messageCount === 1 ? "message" : "messages"}) from this backup?\n\n` +
        "This replaces local chats, pinned memories, drafts and saved stories on this device."
    );

    if (!confirmed) {
        return;
    }

    const previousIds = new Set([
        ...backupStoryIdsFromStorage(),
        ...Object.keys(serverChatIndex)
    ]);

    try {
        applyRestoredBackup(backup);
    } catch (error) {
        showToast("Restore failed: browser storage is full");
        return;
    }

    await pushRestoredBackupToServer(backup, previousIds);

    refreshAfterBackupRestore(backup);

    /* Refresh the server index in the background after the push. */
    if (typeof loadServerChatIndex === "function") {
        loadServerChatIndex();
    }

    showToast(
        `Backup restored ✓ ${messageCount} ${messageCount === 1 ? "message" : "messages"}`
    );

}

if (backupExportBtn) {
    backupExportBtn.addEventListener("click", exportBackup);
}

if (backupImportBtn && backupImportInput) {

    backupImportBtn.addEventListener("click", () => {
        backupImportInput.click();
    });

    backupImportInput.addEventListener("change", async () => {

        const file = backupImportInput.files &&
            backupImportInput.files[0];

        backupImportInput.value = "";

        await restoreBackupFile(file);

    });

}

/* =====================================================
   VEYRA — MESSAGE REACTIONS
   ===================================================== */

const MESSAGE_REACTIONS = [
    "\u2764\uFE0F",
    "\uD83D\uDE02",
    "\uD83D\uDE2E",
    "\uD83D\uDE22",
    "\uD83D\uDC4D",
    "\uD83D\uDD25"
];

function setMessageReaction(messageId, reaction) {

    if (!messageId || !currentStoryId) {
        return;
    }

    const history = getChatHistory(currentStoryId);
    const index = history.findIndex(item => item.id === messageId);

    if (index === -1) {
        return;
    }

    if (reaction) {
        history[index].reaction = reaction;
    } else {
        delete history[index].reaction;
    }

    saveChatHistory(currentStoryId, history);

}

function paintReaction(messageEl, reaction) {

    if (!messageEl) {
        return;
    }

    const previous = messageEl.querySelector(".message-reaction");

    if (previous) {
        previous.remove();
    }

    if (!reaction) {
        return;
    }

    const badge = document.createElement("button");

    badge.type = "button";
    badge.className = "message-reaction";
    badge.textContent = reaction;
    badge.title = "Remove reaction";
    badge.setAttribute("aria-label", "Remove reaction");

    badge.addEventListener("click", event => {

        event.stopPropagation();

        setMessageReaction(messageEl.dataset.msgId, "");
        paintReaction(messageEl, "");

    });

    messageEl.appendChild(badge);

}

function closeReactionPops() {

    document
        .querySelectorAll(".reaction-pop")
        .forEach(pop => {
            pop.hidden = true;
        });

}

document.addEventListener("click", () => closeReactionPops());

/* =====================================================
   VEYRA — IN-CHAT SEARCH
   ===================================================== */

let chatSearchHits = [];
let chatSearchIndex = -1;

function unwrapSearchMarks() {

    if (!chatMessages) {
        return;
    }

    chatMessages
        .querySelectorAll("mark.search-mark")
        .forEach(mark => {
            const parent = mark.parentNode;

            if (!parent) {
                return;
            }

            parent.replaceChild(
                document.createTextNode(mark.textContent || ""),
                mark
            );

            /* Merge the split text nodes back into one clean node. */
            parent.normalize();
        });

}

function highlightSearchInElement(element, query) {

    const walker = document.createTreeWalker(
        element,
        NodeFilter.SHOW_TEXT
    );

    const nodes = [];

    while (walker.nextNode()) {
        const node = walker.currentNode;

        if (
            node.nodeValue &&
            node.nodeValue.toLowerCase().includes(query)
        ) {
            nodes.push(node);
        }
    }

    let matches = 0;

    nodes.forEach(node => {
        const text = node.nodeValue;
        const lower = text.toLowerCase();
        const fragment = document.createDocumentFragment();

        let cursor = 0;
        let index = lower.indexOf(query);

        while (index !== -1) {
            if (index > cursor) {
                fragment.appendChild(
                    document.createTextNode(text.slice(cursor, index))
                );
            }

            const mark = document.createElement("mark");
            mark.className = "search-mark";
            mark.textContent = text.slice(index, index + query.length);
            fragment.appendChild(mark);

            matches++;
            cursor = index + query.length;
            index = lower.indexOf(query, cursor);
        }

        if (cursor < text.length) {
            fragment.appendChild(
                document.createTextNode(text.slice(cursor))
            );
        }

        node.parentNode.replaceChild(fragment, node);
    });

    return matches;

}

function clearSearchMarks() {

    unwrapSearchMarks();

    if (chatMessages) {
        chatMessages
            .querySelectorAll(".search-hit, .search-hit-active")
            .forEach(el => el.classList.remove(
                "search-hit",
                "search-hit-active"
            ));
    }

    chatSearchHits = [];
    chatSearchIndex = -1;

    if (chatSearchCount) {
        chatSearchCount.textContent = "0/0";
    }

}

function focusSearchHit(index) {

    if (!chatSearchHits.length) {
        return;
    }

    chatSearchHits.forEach(el => el.classList.remove("search-hit-active"));

    chatSearchIndex =
        (index + chatSearchHits.length) % chatSearchHits.length;

    const hit = chatSearchHits[chatSearchIndex];

    hit.classList.add("search-hit-active");
    hit.scrollIntoView({ block: "center", behavior: "smooth" });

    if (chatSearchCount) {
        chatSearchCount.textContent =
            `${chatSearchIndex + 1}/${chatSearchHits.length}`;
    }

}

function runChatSearch() {

    if (!chatMessages || !chatSearchInput) {
        return;
    }

    clearSearchMarks();

    const query = chatSearchInput.value.trim().toLowerCase();

    if (!query) {
        return;
    }

    const searchableSelector =
        ".message-text, .ai-action, .user-action";

    chatSearchHits = [...chatMessages.querySelectorAll(".message")]
        .filter(el => !el.classList.contains("error-message"))
        .filter(message => {

            /*
             * Search only what was said and narrated, not timestamps,
             * emotion badges, reaction glyphs or toolbar labels.
             */
            let matches = 0;

            message
                .querySelectorAll(searchableSelector)
                .forEach(element => {
                    matches += highlightSearchInElement(element, query);
                });

            if (matches > 0) {
                message.classList.add("search-hit");
                return true;
            }

            return false;

        });

    if (!chatSearchHits.length) {
        return;
    }

    focusSearchHit(0);

}

function stepChatSearch(direction) {

    if (!chatSearchHits.length) {
        runChatSearch();
        return;
    }

    focusSearchHit(chatSearchIndex + direction);

}

function openChatSearch() {

    if (!chatSearchBar) {
        return;
    }

    chatSearchBar.hidden = false;

    if (chatSearchInput) {
        chatSearchInput.focus();
        chatSearchInput.select();
    }

    runChatSearch();

}

function closeChatSearch() {

    if (chatSearchBar) {
        chatSearchBar.hidden = true;
    }

    clearSearchMarks();

}

if (chatSearchBtn) {
    chatSearchBtn.addEventListener("click", () => {

        if (chatSearchBar && !chatSearchBar.hidden) {
            closeChatSearch();
        } else {
            openChatSearch();
        }

    });
}

if (chatSearchClose) {
    chatSearchClose.addEventListener("click", closeChatSearch);
}

if (chatSearchNext) {
    chatSearchNext.addEventListener("click", () => stepChatSearch(1));
}

if (chatSearchPrev) {
    chatSearchPrev.addEventListener("click", () => stepChatSearch(-1));
}

if (chatSearchInput) {

    chatSearchInput.addEventListener("input", runChatSearch);

    chatSearchInput.addEventListener("keydown", event => {

        if (event.key === "Enter") {

            event.preventDefault();
            stepChatSearch(event.shiftKey ? -1 : 1);

        } else if (event.key === "Escape") {

            event.preventDefault();
            closeChatSearch();

        }

    });

}

document.addEventListener("keydown", event => {

    if (!(event.ctrlKey || event.metaKey)) {
        return;
    }

    if (event.key.toLowerCase() !== "f") {
        return;
    }

    if (!chatScreen || chatScreen.style.display === "none") {
        return;
    }

    event.preventDefault();
    openChatSearch();

});

/* =====================================================
   VEYRA — FOLLOW-UP SUGGESTIONS
   ===================================================== */

const SUGGESTION_SETS = {

    soft: [
        "Kya hua? mujhe batao na...",
        "Tum theek ho?",
        "Achha... chhodo, baad me batao",
        "Paas aao na, baat karo",
        "Itna chup kyun ho?",
        "Sach me? yeh toh mushkil hai"
    ],

    playful: [
        "Achha? phir kya hua?",
        "Tumhe sharam bhi nahi aati \uD83D\uDE0F",
        "Hmm... aur bolo",
        "Sach me? mujhe yakeen nahi",
        "Haww, ab toh maafi do \uD83D\uDE0C",
        "Achha ji, humse baat nahi?"
    ],

    warm: [
        "Aur sunao na",
        "Tumhari yaad aayi thi aaj",
        "Sach me? yeh achha laga",
        "Phir kya kiya tumne?",
        "Tum bhi na... hamesha aise hi ho",
        "Aaj thoda waqt saath guzaaro na"
    ],

    neutral: [
        "Phir kya hua?",
        "Sach me? aage batao",
        "Abhi kya kar rahe ho?",
        "Achha, phir?",
        "Hmm... batao na",
        "Aur phir? kuch hua?"
    ]

};

const SOFT_EMOTIONS = [
    "sad", "hurt", "lonely", "guilty", "worried",
    "nervous", "embarrassed", "shy"
];

const PLAYFUL_EMOTIONS = [
    "playful", "teasing", "jealous", "annoyed", "angry"
];

const WARM_EMOTIONS = [
    "warm", "affectionate", "happy", "excited",
    "hopeful", "proud", "calm", "surprised", "curious"
];

function suggestionSetFor(emotion) {

    const key = String(emotion || "").toLowerCase().trim();

    if (SOFT_EMOTIONS.includes(key)) {
        return SUGGESTION_SETS.soft;
    }

    if (PLAYFUL_EMOTIONS.includes(key)) {
        return SUGGESTION_SETS.playful;
    }

    if (WARM_EMOTIONS.includes(key)) {
        return SUGGESTION_SETS.warm;
    }

    return SUGGESTION_SETS.neutral;

}

function clearSuggestions() {

    if (!suggestionChips) {
        return;
    }

    suggestionChips.innerHTML = "";
    suggestionChips.hidden = true;

}

function renderSuggestions(emotion) {

    if (!suggestionChips) {
        return;
    }

    clearSuggestions();

    const set = suggestionSetFor(emotion);
    const offset = getChatHistory(currentStoryId).length % set.length;

    [0, 1, 2].forEach(step => {

        const text = set[(offset + step) % set.length];

        const chip = document.createElement("button");

        chip.type = "button";
        chip.className = "suggestion-chip";
        chip.textContent = text;

        chip.addEventListener("click", () => {

            if (isWaitingForAI || !messageInput) {
                return;
            }

            messageInput.value = text;
            messageInput.focus();
            resizeComposer();

            clearSuggestions();
            sendMessage();

        });

        suggestionChips.appendChild(chip);

    });

    suggestionChips.hidden = false;

}

/* =====================================================
   VEYRA — TYPEWRITER REVEAL
   ===================================================== */

/* =====================================================
   VEYRA — INLINE ACTIONS
   Bracketed or asterisk asides inside a reply get the
   same narration style as the action line above it.
   ===================================================== */

const INLINE_NOTE_PATTERN =
    /\[[^\[\]\n]*\]|\*[^*\n]+\*/g;

function splitInlineNotes(text) {

    const source = String(text || "");
    const parts = [];

    let lastIndex = 0;
    let match;

    INLINE_NOTE_PATTERN.lastIndex = 0;

    while ((match = INLINE_NOTE_PATTERN.exec(source)) !== null) {

        if (match.index > lastIndex) {
            parts.push({
                note: false,
                text: source.slice(lastIndex, match.index)
            });
        }

        parts.push({ note: true, text: match[0] });

        lastIndex = match.index + match[0].length;

    }

    if (lastIndex < source.length) {
        parts.push({
            note: false,
            text: source.slice(lastIndex)
        });
    }

    return parts;

}

function renderMessageText(textEl, text) {

    if (!textEl) {
        return;
    }

    textEl.textContent = "";

    splitInlineNotes(text).forEach(part => {

        if (!part.text) {
            return;
        }

        if (!part.note) {
            textEl.appendChild(document.createTextNode(part.text));
            return;
        }

        const note = document.createElement("span");

        note.className = "inline-action";
        note.textContent = part.text;

        textEl.appendChild(note);

    });

}

function typeOutMessage(textEl, fullText, onDone) {

    if (!textEl) {

        if (onDone) {
            onDone();
        }

        return;

    }

    const reduceMotion = prefersReducedMotion();

    if (reduceMotion || !fullText) {

        renderMessageText(textEl, fullText || "");

        if (onDone) {
            onDone();
        }

        return;

    }

    const chars = Array.from(fullText);
    const total = chars.length;

    /*
     * Aim for roughly 70-90 steps regardless of length, with a short breath
     * at commas and a longer one at sentence endings, the way a person types.
     */
    const advanceBy = Math.max(1, Math.ceil(total / 84));
    const tickBase = total > 240 ? 17 : total > 120 ? 20 : 23;

    let shown = 0;

    textEl.textContent = "";
    textEl.classList.add("is-typing");

    const step = () => {

        if (!textEl.isConnected) {
            textEl.classList.remove("is-typing");

            if (onDone) {
                onDone();
            }

            return;
        }

        shown = Math.min(total, shown + advanceBy);
        renderMessageText(textEl, chars.slice(0, shown).join(""));

        if (chatMessages) {
            chatMessages.scrollTop = chatMessages.scrollHeight;
        }

        if (shown < total) {

            const last = chars[shown - 1];
            let pause = tickBase + Math.random() * 7;

            if (".!?…".includes(last)) {
                pause += 85 + Math.random() * 95;
            } else if (",;:\u2014-".includes(last)) {
                pause += 28 + Math.random() * 34;
            }

            setTimeout(step, pause);
            return;
        }

        textEl.classList.remove("is-typing");

        if (onDone) {
            onDone();
        }

    };

    setTimeout(step, 70);

}

/* =====================================================
   VEYRA — QUOTE A MESSAGE (DOUBLE-CLICK)
   ===================================================== */

const QUOTE_LIMIT = 90;

function quoteMessageElement(messageEl) {

    if (!messageInput || !messageEl) {
        return;
    }

    const textEl = messageEl.querySelector(".message-text");
    const raw = (textEl ? textEl.textContent : "").trim();

    if (!raw) {
        return;
    }

    const snippet = raw.length > QUOTE_LIMIT
        ? raw.slice(0, QUOTE_LIMIT).trimEnd() + "\u2026"
        : raw;

    messageInput.value = `"${snippet}" \u2014 `;
    messageInput.focus();

    const end = messageInput.value.length;
    messageInput.setSelectionRange(end, end);

    resizeComposer();
    showToast("Quote added \u2014 edit aur bhejo");

}

if (chatMessages) {

    chatMessages.addEventListener("dblclick", event => {

        if (event.target.closest("button, a, input, select")) {
            return;
        }

        const messageEl = event.target.closest(".message");

        if (messageEl) {
            quoteMessageElement(messageEl);
        }

    });

}

/* =====================================================
   VEYRA — STORY MEMORY PINS
   ===================================================== */

function getMemories(storyId = currentStoryId) {

    if (!storyId) {
        return [];
    }

    try {

        const saved =
            JSON.parse(
                localStorage.getItem(`veyra_memory_${storyId}`) || "[]"
            );

        return Array.isArray(saved) ? saved : [];

    } catch (error) {

        return [];

    }

}

function saveMemories(
    memories,
    storyId = currentStoryId,
    options = {}
) {

    if (!storyId) {
        return;
    }

    localStorage.setItem(
        `veyra_memory_${storyId}`,
        JSON.stringify(memories)
    );

    localStorage.setItem(
        `veyra_memory_ts_${storyId}`,
        new Date().toISOString()
    );

    if (!options.silent) {
        scheduleMemorySync(storyId);
    }

}

/* =====================================================
   STORY MEMORY PINS — SERVER COPY
   ===================================================== */

const memorySyncTimers = {};

function localMemoryStamp(storyId) {

    const value = Date.parse(
        localStorage.getItem(`veyra_memory_ts_${storyId}`) || ""
    );

    return Number.isNaN(value) ? 0 : value;

}

function scheduleMemorySync(storyId) {

    if (!storyId) {
        return;
    }

    clearTimeout(memorySyncTimers[storyId]);

    memorySyncTimers[storyId] = setTimeout(
        () => syncMemoriesToServer(storyId),
        900
    );

}

async function syncMemoriesToServer(storyId) {

    try {

        await fetch(
            `${API_BASE}/chats/${encodeURIComponent(storyId)}/memories`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    memories: getMemories(storyId)
                })
            }
        );

    } catch (error) {

        /* Offline: localStorage stays the source of truth. */

    }

}

function adoptServerMemories(
    storyId,
    serverMemories,
    serverUpdatedAt
) {

    if (!storyId) {
        return;
    }

    const localMemories = getMemories(storyId);
    const serverStamp = Date.parse(serverUpdatedAt || "") || 0;
    const localStamp = localMemoryStamp(storyId);

    if (!serverMemories.length) {

        /* Nothing on the server yet, push this browser's pins once. */

        if (localMemories.length) {
            scheduleMemorySync(storyId);
        }

        return;

    }

    /*
     * A cleared localStorage has no stamp at all, so the server copy wins.
     * Otherwise the newer side wins; after removing every pin the local
     * stamp keeps the empty list from being overwritten.
     */

    const serverWins =
        localStamp === 0 ||
        (serverStamp > localStamp);

    if (!serverWins) {

        if (localStamp > serverStamp) {
            scheduleMemorySync(storyId);
        }

        return;

    }

    saveMemories(serverMemories, storyId, { silent: true });

    localStorage.setItem(
        `veyra_memory_ts_${storyId}`,
        serverUpdatedAt || new Date().toISOString()
    );

    if (storyId !== currentStoryId) {
        return;
    }

    renderMemoryPanel();

    if (chatMessages) {
        chatMessages
            .querySelectorAll(".message")
            .forEach(messageEl => {

                const pinned = serverMemories.some(
                    item => item.id === messageEl.dataset.msgId
                );

                paintPin(messageEl, pinned);

            });
    }

}

function isPinned(messageId) {

    return getMemories().some(item => item.id === messageId);

}

function togglePin(messageData, messageEl) {

    if (!messageData || !messageData.id || !currentStoryId) {
        return;
    }

    const memories = getMemories();
    const index = memories.findIndex(item => item.id === messageData.id);

    if (index === -1) {

        memories.push({
            id: messageData.id,
            type: messageData.type || "ai",
            text: messageData.text || "",
            action: messageData.action || ""
        });

        showToast("Memory me pin ho gaya 📌");

    } else {

        memories.splice(index, 1);
        showToast("Memory se hata diya");

    }

    saveMemories(memories);

    if (messageEl) {
        paintPin(messageEl, isPinned(messageData.id));
    }

    renderMemoryPanel();

}

function paintPin(messageEl, pinned) {

    if (!messageEl) {
        return;
    }

    const button = messageEl.querySelector(".msg-pin");

    if (!button) {
        return;
    }

    button.classList.toggle("is-pinned", pinned);
    button.setAttribute("aria-pressed", String(pinned));
    button.title = pinned ? "Remove from memory" : "Pin to memory";

}

function renderMemoryPanel() {

    if (!memoryPanel || !memoryList) {
        return;
    }

    memoryList.innerHTML = "";

    const memories = getMemories();

    if (memoryEmpty) {
        memoryEmpty.hidden = memories.length > 0;
    }

    memories.forEach(item => {

        const row = document.createElement("div");

        row.className = "memory-item";

        const text = document.createElement("button");

        text.type = "button";
        text.className = "memory-text memory-jump";
        text.title = "Jump to this message";

        if (item.action) {
            const action = document.createElement("span");
            action.className = "memory-action";
            action.textContent = item.action;
            text.appendChild(action);
            text.appendChild(document.createTextNode(" "));
        }

        text.appendChild(document.createTextNode(item.text || ""));

        text.addEventListener("click", () => {

            const target = chatMessages
                ? [...chatMessages.querySelectorAll(".message")]
                    .find(el => el.dataset.msgId === item.id)
                : null;

            if (!target) {
                showToast("Yeh message ab chat me nahi hai");
                return;
            }

            setMemoryOpen(false);
            target.scrollIntoView({
                block: "center",
                behavior: prefersReducedMotion() ? "auto" : "smooth"
            });
            target.classList.remove("memory-flash");
            void target.offsetWidth;
            target.classList.add("memory-flash");

            setTimeout(() => {
                target.classList.remove("memory-flash");
            }, 1400);

        });

        const remove = document.createElement("button");

        remove.type = "button";
        remove.className = "memory-remove";
        remove.textContent = "✕";
        remove.title = "Remove from memory";
        remove.setAttribute("aria-label", "Remove from memory");

        remove.addEventListener("click", () => {

            saveMemories(
                getMemories().filter(entry => entry.id !== item.id)
            );

            renderMemoryPanel();

            const el =
                chatMessages &&
                chatMessages.querySelector(
                    `.message[data-msg-id="${item.id}"]`
                );

            if (el) {
                paintPin(el, false);
            }

        });

        row.appendChild(text);
        row.appendChild(remove);
        memoryList.appendChild(row);

    });

}

function setMemoryOpen(open) {

    if (!memoryPanel) {
        return;
    }

    memoryPanel.hidden = !open;

    if (open) {

        if (recapPanel) {
            recapPanel.hidden = true;
        }

        renderMemoryPanel();

    }

}

/* =====================================================
   VEYRA — STORY RECAP
   ===================================================== */

function buildRecap(storyId) {

    const history = getChatHistory(storyId);
    const memories = getMemories(storyId);

    const userLines = history.filter(item => item.type === "user");
    const aiLines = history.filter(item => item.type === "ai" && !item.error);

    const moodCount = {};

    aiLines.forEach(item => {

        const key = (item.emotion || "").trim().toLowerCase();

        if (key) {
            moodCount[key] = (moodCount[key] || 0) + 1;
        }

    });

    const topMood = Object.entries(moodCount)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3);

    return {
        total: history.length,
        userCount: userLines.length,
        aiCount: aiLines.length,
        memories,
        topMood,
        lastUser: userLines.slice(-1)[0] || null,
        lastAi: aiLines.slice(-1)[0] || null
    };
}

function renderRecap() {

    if (!recapBody) {
        return;
    }

    recapBody.innerHTML = "";

    const recap = buildRecap(currentStoryId);

    const grid = document.createElement("div");

    grid.className = "recap-stats";

    [
        ["Messages", recap.total],
        ["You", recap.userCount],
        ["Her", recap.aiCount],
        ["Pinned", recap.memories.length]
    ].forEach(([label, value]) => {

        const stat = document.createElement("div");

        stat.className = "recap-stat";

        const strong = document.createElement("strong");

        strong.textContent = value;

        const span = document.createElement("span");

        span.textContent = label;

        stat.appendChild(strong);
        stat.appendChild(span);
        grid.appendChild(stat);

    });

    recapBody.appendChild(grid);

    if (!recap.total) {

        const empty = document.createElement("p");

        empty.className = "recap-empty";
        empty.textContent = "Abhi koi conversation nahi hai. Pehla message bhejo.";

        recapBody.appendChild(empty);

        return;
    }

    if (recap.topMood.length) {

        const moodRow = document.createElement("div");

        moodRow.className = "recap-moods";

        recap.topMood.forEach(([emotion, count]) => {

            const chip = document.createElement("span");

            chip.className = "recap-mood";
            chip.textContent = `${emotionLabel(emotion)} ${count}`;
            chip.style.color = emotionColor(emotion);

            moodRow.appendChild(chip);

        });

        recapBody.appendChild(moodRow);

    }

    if (recap.lastUser) {

        recapBody.appendChild(
            recapSection(
                "Your last line",
                recap.lastUser.text
            )
        );

    }

    if (recap.lastAi) {

        recapBody.appendChild(
            recapSection(
                "Her last reply",
                recap.lastAi.text
            )
        );

    }

    if (recap.memories.length) {

        const list = document.createElement("div");

        list.className = "recap-section";

        const heading = document.createElement("h4");

        heading.textContent = "Pinned memory";

        list.appendChild(heading);

        recap.memories.slice(0, 4).forEach(item => {

            const line = document.createElement("p");

            line.className = "recap-line";
            line.textContent = `• ${item.text}`;

            list.appendChild(line);

        });

        recapBody.appendChild(list);

    }

}

function recapSection(title, text) {

    const section = document.createElement("div");

    section.className = "recap-section";

    const heading = document.createElement("h4");

    heading.textContent = title;

    const line = document.createElement("p");

    line.className = "recap-line";
    line.textContent = text;

    section.appendChild(heading);
    section.appendChild(line);

    return section;

}

function setRecapOpen(open) {

    if (!recapPanel) {
        return;
    }

    const wasOpen = !recapPanel.hidden;

    if (open) {

        if (!wasOpen) {
            recapReturnFocus = rememberFocus(moreBtn || chatProfileTrigger);
        }

        recapPanel.hidden = false;

        if (memoryPanel) {
            memoryPanel.hidden = true;
        }

        renderRecap();

        if (recapClose) {
            recapClose.focus({ preventScroll: true });
        }

        return;

    }

    recapPanel.hidden = true;

    if (wasOpen) {
        restoreFocus(recapReturnFocus || moreBtn);
    }

    recapReturnFocus = null;

}

if (recapClose) {
    recapClose.addEventListener("click", () => setRecapOpen(false));
}

if (memoryClear) {

    memoryClear.addEventListener("click", () => {

        if (!currentStoryId || !getMemories().length) {
            return;
        }

        if (!confirm("Clear all pinned memories for this story?")) {
            return;
        }

        saveMemories([]);
        renderMemoryPanel();

        if (chatMessages) {
            chatMessages
                .querySelectorAll(".msg-pin.is-pinned")
                .forEach(button => paintPin(button.closest(".message"), false));
        }

        showToast("Memory cleared");

    });

}

/* =====================================================
   VEYRA — VOICE INPUT
   ===================================================== */

const SpeechRecognitionCtor =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

let voiceRecognition = null;
let voiceBaseText = "";
let isListening = false;

function voiceLang() {

    const code =
        languageSelect ? languageSelect.value : "hin";

    if (code === "en") {
        return "en-IN";
    }

    return "hi-IN";

}

function setListening(listening) {

    isListening = listening;

    if (!micBtn) {
        return;
    }

    micBtn.classList.toggle("is-listening", listening);
    micBtn.setAttribute("aria-pressed", String(listening));
    micBtn.title = listening ? "Stop voice input" : "Voice input";
    micBtn.setAttribute(
        "aria-label",
        listening ? "Stop voice input" : "Start voice input"
    );

}

function stopVoiceInput() {

    if (voiceRecognition) {

        try {
            voiceRecognition.stop();
        } catch (error) {
            /* already stopped */
        }

    }

    setListening(false);

}

function startVoiceInput() {

    if (!SpeechRecognitionCtor) {

        showToast("Voice input is not supported in this browser");
        return;

    }

    if (!messageInput) {
        return;
    }

    voiceBaseText = messageInput.value.trim();

    if (!voiceRecognition) {

        voiceRecognition = new SpeechRecognitionCtor();
        voiceRecognition.continuous = false;
        voiceRecognition.interimResults = true;

        voiceRecognition.onresult = event => {

            let transcript = "";

            for (let i = 0; i < event.results.length; i++) {
                transcript += event.results[i][0].transcript;
            }

            const cleaned = transcript.trim();

            if (cleaned && messageInput) {

                messageInput.value = voiceBaseText
                    ? `${voiceBaseText} ${cleaned}`
                    : cleaned;

                resizeComposer();
                saveDraft(currentStoryId, messageInput.value);

            }

        };

        voiceRecognition.onerror = event => {

            setListening(false);

            if (event.error === "not-allowed" || event.error === "service-not-allowed") {
                showToast("Mic permission chahiye 🎙️");
            } else if (event.error !== "aborted") {
                showToast("Voice input ruk gaya, phir try karo");
            }

        };

        voiceRecognition.onend = () => {

            setListening(false);

            if (messageInput) {
                messageInput.focus();
            }

        };

    }

    voiceRecognition.lang = voiceLang();

    try {

        voiceRecognition.start();
        setListening(true);
        showToast("Bol do, sun rahi hoon 🎙️");

    } catch (error) {

        setListening(false);

    }

}

if (micBtn) {

    micBtn.addEventListener("click", () => {

        if (isListening) {
            stopVoiceInput();
        } else {
            startVoiceInput();
        }

    });

}

/* =====================================================
   VEYRA — READ ALOUD
   ===================================================== */

const speechSynth =
    window.speechSynthesis || null;

let speakingButton = null;
let speechVoices = [];

/**
 * Voices load asynchronously in Chromium, so keep the list fresh.
 */
function refreshSpeechVoices() {

    if (!speechSynth) {
        return;
    }

    speechVoices = speechSynth.getVoices() || [];

}

refreshSpeechVoices();

if (speechSynth) {
    speechSynth.addEventListener(
        "voiceschanged",
        refreshSpeechVoices
    );
}

function hasDevanagari(text) {
    return /[\u0900-\u097F]/.test(text || "");
}

/**
 * Hinglish is written in Latin script, so a hi-IN voice spells it out letter
 * by letter. Prefer an Indian English voice for Roman text and a Hindi voice
 * only for real Devanagari.
 */
function pickSpeechVoice(text) {

    const voices = speechVoices.length
        ? speechVoices
        : (speechSynth ? speechSynth.getVoices() || [] : []);

    const preferred = hasDevanagari(text)
        ? ["hi-in", "hi"]
        : ["en-in", "en-gb", "en-us", "en"];

    for (const lang of preferred) {

        const match = voices.find(voice => {

            const code = (voice.lang || "").toLowerCase();

            return code === lang || code.startsWith(lang + "-");

        });

        if (match) {
            return match;
        }

    }

    return null;

}

/**
 * Trims markdown and emoji so the voice reads words, not symbols.
 */
function prepareSpeechText(text) {

    return String(text || "")
        .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, " ")
        .replace(/[\u200D\uFE0F]/g, " ")
        .replace(/[*_`#>~]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();

}

function stopReading() {

    if (speechSynth) {
        speechSynth.cancel();
    }

    if (speakingButton) {

        speakingButton.classList.remove("is-speaking");
        setMessageIcon(speakingButton, "speak");
        speakingButton.title = "Read aloud";
        speakingButton.setAttribute("aria-label", "Read aloud");

    }

    speakingButton = null;

}

function readAloud(button, text) {

    const spokenText = prepareSpeechText(text);

    if (!speechSynth || !spokenText) {

        showToast(
            spokenText
                ? "Read aloud is not supported in this browser"
                : "Nothing to read here"
        );

        return;

    }

    if (speakingButton === button) {
        stopReading();
        return;
    }

    stopReading();

    const utterance = new SpeechSynthesisUtterance(spokenText);
    const voice = pickSpeechVoice(spokenText);

    if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang;
    } else {
        utterance.lang = hasDevanagari(spokenText) ? "hi-IN" : "en-IN";
    }

    utterance.rate = 0.94;
    utterance.pitch = 1.02;

    utterance.onend = () => {

        if (speakingButton === button) {
            stopReading();
        }

    };

    utterance.onerror = () => stopReading();

    speakingButton = button;

    button.classList.add("is-speaking");
    setMessageIcon(button, "stop");
    button.title = "Stop reading";
    button.setAttribute("aria-label", "Stop reading");

    speechSynth.speak(utterance);

}

window.addEventListener("beforeunload", stopReading);

/* =====================================================
   VEYRA — TONE PICKER
   ===================================================== */

const TONE_KEY = "veyra_tone";

function applySavedTone() {

    if (!toneSelect) {
        return;
    }

    const saved = localStorage.getItem(TONE_KEY);

    if (saved && [...toneSelect.options].some(option => option.value === saved)) {
        toneSelect.value = saved;
    }

}

function currentTone() {

    return toneSelect ? toneSelect.value : "auto";

}

if (toneSelect) {

    toneSelect.addEventListener("change", () => {

        localStorage.setItem(TONE_KEY, toneSelect.value);

        showToast(
            toneSelect.value === "auto"
                ? "Tone: auto"
                : `Tone: ${toneSelect.options[toneSelect.selectedIndex].text}`
        );

    });

}

applySavedTone();

renderMemoryPanel();

/* =====================================================
   VEYRA — HOME PAGE
   ===================================================== */

const homeSpotlight = document.getElementById("homeSpotlight");
const spotlightImage = document.getElementById("spotlightImage");
const spotlightKicker = document.getElementById("spotlightKicker");
const spotlightTitle = document.getElementById("spotlightTitle");
const spotlightHook = document.getElementById("spotlightHook");
const spotlightOpen = document.getElementById("spotlightOpen");
const spotlightDots = document.getElementById("spotlightDots");
const homeFacts = document.getElementById("homeFacts");
const homePicks = document.getElementById("homePicks");
const homeContinue = document.getElementById("homeContinue");
const homeContinueSection = document.getElementById("homeContinueSection");
const tonightBtn = document.getElementById("tonightBtn");

let homeFeatured = [];
let homeIndex = 0;
let homeRevealObserver = null;

function homeStories() {

    return Object
        .values(storiesData)
        .filter(story => story && story.id && story.title);

}

function featuredHomeStories() {

    const all = homeStories();

    const ranked = all
        .filter(story => Number(story.featuredRank) > 0)
        .sort((a, b) => Number(a.featuredRank) - Number(b.featuredRank));

    const fresh = all
        .filter(story => story.newToday && !ranked.includes(story))
        .sort((a, b) => String(b.createdOn).localeCompare(String(a.createdOn)));

    const rest = all.filter(
        story => !ranked.includes(story) && !fresh.includes(story)
    );

    return [...ranked, ...fresh, ...rest].slice(0, 5);

}

function renderHomeFacts() {

    if (!homeFacts) {
        return;
    }

    const all = homeStories();

    if (!all.length) {
        homeFacts.textContent = "";
        return;
    }

    const sections = new Set(
        all.map(story => story.section).filter(Boolean)
    );

    homeFacts.textContent = [
        `${all.length} story worlds`,
        `${sections.size} sections`,
        "New story every night at 11 PM IST"
    ].join("  ·  ");

}

function renderSpotlightDots() {

    if (!spotlightDots) {
        return;
    }

    spotlightDots.innerHTML = "";

    homeFeatured.forEach((story, index) => {

        const dot = document.createElement("button");

        dot.type = "button";
        dot.setAttribute("role", "tab");
        dot.setAttribute(
            "aria-label",
            `Show ${story.title}`
        );
        dot.setAttribute(
            "aria-selected",
            String(index === homeIndex)
        );
        dot.classList.toggle("active", index === homeIndex);

        dot.addEventListener("click", () => {

            homeIndex = index;
            renderSpotlight();

        });

        spotlightDots.appendChild(dot);

    });

}

function renderSpotlight() {

    if (!homeSpotlight || !homeFeatured.length) {
        return;
    }

    if (homeIndex >= homeFeatured.length) {
        homeIndex = 0;
    }

    const story = homeFeatured[homeIndex];

    if (spotlightImage) {
        spotlightImage.src = story.avatar || "";
        spotlightImage.alt = `${story.title} portrait`;
    }

    if (spotlightKicker) {

        spotlightKicker.textContent = [
            story.section,
            (story.genres || [])[0],
            story.newToday ? "new today" : ""
        ].filter(Boolean).join("  ·  ");

    }

    if (spotlightTitle) {
        spotlightTitle.textContent = story.title;
    }

    if (spotlightHook) {
        spotlightHook.textContent = story.hook || story.openingMessage || "";
    }

    renderSpotlightDots();

}

function openStoryFromHome(storyId) {

    if (!storyId) {
        return;
    }

    openStory(storyId);

}

function renderHomePickRow(container, stories, mode) {

    if (!container) {
        return;
    }

    container.innerHTML = "";

    stories.forEach((story, index) => {

        const button = document.createElement("button");

        button.type = "button";
        button.className = "home-pick reveal-item";
        button.dataset.storyId = story.id;
        button.style.setProperty("--i", index);

        const image = document.createElement("img");

        image.src = story.avatar || "";
        image.alt = "";
        image.loading = "lazy";

        const text = document.createElement("div");

        text.className = "home-pick-text";

        const title = document.createElement("h5");

        title.textContent = story.title;

        const hook = document.createElement("p");

        hook.textContent = mode === "continue"
            ? lastLineFor(story.id)
            : (story.hook || "");

        const tag = document.createElement("span");

        tag.className = "home-pick-tag";

        const baseTag = mode === "continue"
            ? storyMetaText(story.id) || "Continue"
            : [
                (story.genres || [])[0] || story.section,
                story.newToday ? "NEW" : ""
            ]
                .filter(Boolean)
                .join(" · ");

        tag.dataset.baseTag = baseTag;
        tag.textContent = hasSavedDraft(story.id)
            ? (baseTag ? `${baseTag} · Draft` : "Draft")
            : baseTag;

        text.appendChild(title);
        text.appendChild(hook);
        text.appendChild(tag);

        button.appendChild(image);
        button.appendChild(text);

        button.addEventListener("click", () => openStoryFromHome(story.id));

        container.appendChild(button);

    });

}

function previewLine(text) {

    const raw = String(text || "");

    /* Rendered messages style bracket and star actions as narration.
       Snippets on the home rails read better with those stripped out. */
    const cleaned = raw
        .replace(/\[[^\]]*\]/g, " ")
        .replace(/\*[^*]*\*/g, " ")
        .replace(/\s+/g, " ")
        .trim();

    return cleaned || raw.replace(/\s+/g, " ").trim();

}

function lastLineFor(storyId) {

    const history = getChatHistory(storyId)
        .filter(message => !message.provisional);

    const last = history[history.length - 1];

    if (last && last.text) {

        const prefix = last.type === "user" ? "You: " : "Her: ";

        return prefix + previewLine(last.text);

    }

    const server = serverChatIndex[storyId];

    if (server && server.lastText) {

        const prefix = server.lastType === "user" ? "You: " : "Her: ";

        return prefix + previewLine(server.lastText);

    }

    return "She is still waiting in this story.";

}

function renderHomePicks() {

    if (!homePicks) {
        return;
    }

    const all = homeStories();

    const ranked = all
        .filter(story => Number(story.featuredRank) > 0)
        .sort((a, b) => Number(a.featuredRank) - Number(b.featuredRank));

    const picks = ranked.length
        ? ranked
        : all.slice(0, 4);

    renderHomePickRow(homePicks, picks.slice(0, 4), "pick");

}

function renderHomeContinue() {

    if (!homeContinue || !homeContinueSection) {
        return;
    }

    const started = homeStories()
        .map(story => {
            const history = getChatHistory(story.id)
                .filter(message => !message.provisional);

            const server = serverChatIndex[story.id];

            const serverCount = server
                ? Number(server.messageCount) || 0
                : 0;

            return {
                story,
                count: Math.max(history.length, serverCount),
                stamp: newestChatStamp(story.id)
            };
        })
        .filter(entry => entry.count > 1)
        .sort((a, b) => b.stamp - a.stamp)
        .slice(0, 5)
        .map(entry => entry.story);

    homeContinueSection.hidden = started.length === 0;

    renderHomePickRow(homeContinue, started, "continue");

}

/**
 * Reveals the rails and feature columns as they scroll into view. The CSS
 * only hides sections after the page is marked ready, so content never
 * disappears if the observer is unavailable.
 */
function initHomeReveal() {

    const homePage = document.getElementById("page-home");

    if (!homePage) {
        return;
    }

    const sections = homePage.querySelectorAll(".reveal:not(.in-view)");

    if (!sections.length) {
        return;
    }

    if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
        sections.forEach(section => section.classList.add("in-view"));
        return;
    }

    homePage.classList.add("home-reveal-ready");

    if (!homeRevealObserver) {

        homeRevealObserver = new IntersectionObserver(entries => {

            entries.forEach(entry => {

                if (!entry.isIntersecting) {
                    return;
                }

                entry.target.classList.add("in-view");
                homeRevealObserver.unobserve(entry.target);

            });

        }, {
            threshold: 0.12,
            rootMargin: "0px 0px -6% 0px"
        });

    }

    sections.forEach(section => homeRevealObserver.observe(section));

}

function renderHome() {

    if (!homeSpotlight || !homeStories().length) {
        return;
    }

    homeFeatured = featuredHomeStories();

    const now = new Date();
    const dayIndex = Math.floor(
        Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000
    );

    /* One story daily, no carousel. */
    homeIndex = homeFeatured.length
        ? dayIndex % homeFeatured.length
        : 0;

    renderHomeFacts();
    renderSpotlight();
    renderHomePicks();
    renderHomeContinue();
    initHomeReveal();

}

if (spotlightOpen) {

    spotlightOpen.addEventListener("click", () => {

        const story = homeFeatured[homeIndex];

        if (story) {
            openStoryFromHome(story.id);
        }

    });

}

if (tonightBtn) {

    tonightBtn.addEventListener("click", () => {

        if (!homeFeatured.length) {
            return;
        }

        const tonight = new Date();
        const dayIndex = Math.floor(
            Date.UTC(
                tonight.getFullYear(),
                tonight.getMonth(),
                tonight.getDate()
            ) / 86400000
        );

        const story = homeFeatured[dayIndex % homeFeatured.length];

        openStoryFromHome(story.id);

    });

}

window.VEYRA_HOME_READY = true;
renderHome();

/* =====================================================
   INIT
   ===================================================== */

loadStories();
hydrateBookmarksFromServer();

