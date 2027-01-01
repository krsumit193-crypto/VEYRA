package com.veyra.veyrabackend;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import tools.jackson.databind.json.JsonMapper;

/**
 * Small JSON-backed store for conversations.
 *
 * <p>Chats used to live only in the browser's localStorage, so closing the
 * browser or clearing site data wiped them. Keeping a copy under
 * {@code data/chats.json} means the conversation is still there when the user
 * comes back, and it follows the same file-based approach as
 * {@link StoryCatalog}.</p>
 */
@Component
public class ChatStore {

    private static final Logger log =
            LoggerFactory.getLogger(ChatStore.class);

    static final int MAX_MESSAGES = 300;
    static final int MAX_TEXT_LENGTH = 4000;
    static final int MAX_MEMORIES = 20;
    static final int MAX_MEMORY_TEXT = 2000;
    static final int MAX_SUMMARY_TEXT = 180;

    private static final java.util.regex.Pattern STORY_ID =
            java.util.regex.Pattern.compile("[A-Za-z0-9_-]{1,64}");

    private final JsonMapper jsonMapper;
    private final Path dataFile;
    private final Path backupFile;
    private final Path corruptFile;

    private final Map<String, StoredChat> chats = new LinkedHashMap<>();

    public ChatStore(JsonMapper jsonMapper) {
        this(jsonMapper, "data");
    }

    @Autowired
    public ChatStore(
            JsonMapper jsonMapper,
            @Value("${veyra.data.dir:data}") String dataDir
    ) {
        this.jsonMapper = jsonMapper;
        this.dataFile = Path.of(dataDir, "chats.json");
        this.backupFile = Path.of(dataDir, "chats.json.bak");
        this.corruptFile = Path.of(dataDir, "chats.json.corrupt");

        chats.putAll(sanitizeLoaded(readChats()));
    }

    public synchronized StoredChat get(String storyId) {

        String key = requireStoryId(storyId);
        StoredChat stored = chats.get(key);

        if (stored == null) {
            return new StoredChat(key, null, List.of(), List.of(), null);
        }

        return stored;
    }

    public synchronized StoredChat save(
            String storyId,
            List<ChatMessage> messages
    ) {

        String key = requireStoryId(storyId);

        List<ChatMessage> cleaned = clean(messages);

        StoredChat existing = chats.get(key);

        /* Chat sync must not drop the pinned memories. */

        List<ChatMemory> memories = existing == null
                ? List.of()
                : existing.getMemories();

        String memoriesUpdatedAt = existing == null
                ? null
                : existing.getMemoriesUpdatedAt();

        StoredChat stored = new StoredChat(
                key,
                Instant.now().toString(),
                cleaned,
                memories == null ? List.of() : memories,
                memoriesUpdatedAt
        );

        chats.put(key, stored);
        writeChats();

        return stored;
    }

    public synchronized StoredChat saveMemories(
            String storyId,
            List<ChatMemory> memories
    ) {

        String key = requireStoryId(storyId);

        StoredChat existing = chats.get(key);

        StoredChat stored = new StoredChat(
                key,
                existing == null ? null : existing.getUpdatedAt(),
                existing == null || existing.getMessages() == null
                        ? List.of()
                        : existing.getMessages(),
                cleanMemories(memories),
                Instant.now().toString()
        );

        chats.put(key, stored);
        writeChats();

        return stored;
    }

    public synchronized boolean delete(String storyId) {

        String key = requireStoryId(storyId);

        if (chats.remove(key) == null) {
            return false;
        }

        writeChats();

        return true;
    }

    /**
     * Lightweight summaries for the home rails, so the frontend can offer
     * "continue" entries even when this browser has no local chat copy.
     */
    public synchronized List<ChatSummary> list() {

        List<ChatSummary> summaries = new ArrayList<>();

        for (StoredChat stored : chats.values()) {

            if (stored == null
                    || stored.getMessages() == null
                    || stored.getMessages().isEmpty()) {
                continue;
            }

            ChatMessage last =
                    stored.getMessages().get(stored.getMessages().size() - 1);

            summaries.add(new ChatSummary(
                    stored.getStoryId(),
                    stored.getUpdatedAt(),
                    stored.getMessages().size(),
                    preview(last.getText()),
                    last.getType(),
                    last.getTime()
            ));
        }

        summaries.sort((left, right) -> {

            String a = left.getUpdatedAt() == null ? "" : left.getUpdatedAt();
            String b = right.getUpdatedAt() == null ? "" : right.getUpdatedAt();

            return b.compareTo(a);
        });

        return summaries;
    }

    private String requireStoryId(String storyId) {

        if (storyId == null || !STORY_ID.matcher(storyId).matches()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid story id."
            );
        }

        return storyId;
    }

    private List<ChatMessage> clean(List<ChatMessage> messages) {

        if (messages == null || messages.isEmpty()) {
            return List.of();
        }

        int from = Math.max(0, messages.size() - MAX_MESSAGES);

        List<ChatMessage> cleaned = new ArrayList<>();
        java.util.Set<String> seenIds = new java.util.HashSet<>();

        for (int i = from; i < messages.size(); i++) {

            ChatMessage source = messages.get(i);

            if (source == null) {
                continue;
            }

            ChatMessage message = new ChatMessage();

            message.setId(trim(source.getId(), 80));

            /*
             * A retried sync or a merge on two tabs can replay the same
             * message id. Keep the first copy so the conversation never
             * shows the same line twice.
             */

            if (!message.getId().isBlank() && !seenIds.add(message.getId())) {
                continue;
            }
            message.setType(
                    "user".equals(source.getType()) ? "user" : "ai"
            );
            message.setText(trim(source.getText(), MAX_TEXT_LENGTH));
            message.setAction(trim(source.getAction(), 600));
            message.setEmotion(trim(source.getEmotion(), 40));
            message.setReaction(trim(source.getReaction(), 16));
            message.setTime(trim(source.getTime(), 40));
            message.setTs(source.getTs() != null && source.getTs() > 0
                    ? source.getTs()
                    : null);

            if (message.getText().isBlank()) {
                continue;
            }

            cleaned.add(message);
        }

        return cleaned;
    }

    private List<ChatMemory> cleanMemories(List<ChatMemory> memories) {

        if (memories == null || memories.isEmpty()) {
            return List.of();
        }

        List<ChatMemory> cleaned = new ArrayList<>();
        java.util.Set<String> seen = new java.util.HashSet<>();

        for (ChatMemory source : memories) {

            if (source == null || cleaned.size() >= MAX_MEMORIES) {
                continue;
            }

            String id = trim(source.getId(), 80);

            /* Duplicate ids would render twice in the panel. */

            if (id.isBlank() || !seen.add(id)) {
                continue;
            }

            ChatMemory memory = new ChatMemory();

            memory.setId(id);
            memory.setType(
                    "user".equals(source.getType()) ? "user" : "ai"
            );
            memory.setText(trim(source.getText(), MAX_MEMORY_TEXT));
            memory.setAction(trim(source.getAction(), 600));

            if (memory.getText().isBlank()) {
                continue;
            }

            cleaned.add(memory);
        }

        return cleaned;
    }

    /** Single-line preview for chat rails, so summaries stay lightweight. */
    private String preview(String text) {

        if (text == null) {
            return "";
        }

        String compact = text.replaceAll("\\s+", " ").trim();

        if (compact.length() <= MAX_SUMMARY_TEXT) {
            return compact;
        }

        return compact.substring(0, MAX_SUMMARY_TEXT - 1).trim() + "\u2026";
    }

    private String trim(String value, int limit) {

        if (value == null) {
            return "";
        }

        String trimmed = value.trim();

        return trimmed.length() <= limit
                ? trimmed
                : trimmed.substring(0, limit).trim();
    }

    /**
     * Loads the main file, then falls back to the last good backup. A broken
     * main file is moved aside instead of being overwritten silently, so the
     * raw data stays available for inspection or manual recovery.
     */
    private Map<String, StoredChat> readChats() {

        if (Files.exists(dataFile)) {
            try {
                return parseChats(dataFile);
            } catch (Exception e) {
                log.warn(
                        "VEYRA: could not read {} ({}). Trying the last backup.",
                        dataFile,
                        e.getMessage()
                );
                quarantineCorruptFile();
            }
        }

        if (Files.exists(backupFile)) {
            try {
                Map<String, StoredChat> recovered = parseChats(backupFile);

                log.info(
                        "VEYRA: recovered {} saved chat(s) from {}.",
                        recovered.size(),
                        backupFile
                );

                return recovered;

            } catch (Exception e) {
                log.warn(
                        "VEYRA: could not read backup {} ({}). Starting without saved chats.",
                        backupFile,
                        e.getMessage()
                );
            }
        }

        return Map.of();
    }

    /**
     * Hand-edited files, older versions and partial restores can carry stale
     * entries. Run everything through the same cleaning rules as live saves
     * so bad data never reaches prompts or the UI.
     */
    private Map<String, StoredChat> sanitizeLoaded(
            Map<String, StoredChat> loaded
    ) {

        Map<String, StoredChat> sanitized = new LinkedHashMap<>();

        if (loaded == null || loaded.isEmpty()) {
            return sanitized;
        }

        for (Map.Entry<String, StoredChat> entry : loaded.entrySet()) {

            String key = entry.getKey();

            if (key == null || !STORY_ID.matcher(key).matches()) {
                continue;
            }

            StoredChat source = entry.getValue();

            if (source == null) {
                continue;
            }

            List<ChatMessage> messages = clean(source.getMessages());
            List<ChatMemory> memories = cleanMemories(source.getMemories());

            if (messages.isEmpty() && memories.isEmpty()) {
                continue;
            }

            sanitized.put(key, new StoredChat(
                    key,
                    cleanStamp(source.getUpdatedAt()),
                    messages,
                    memories,
                    cleanStamp(source.getMemoriesUpdatedAt())
            ));
        }

        return sanitized;
    }

    private String cleanStamp(String value) {

        if (value == null) {
            return null;
        }

        String trimmed = value.trim();

        if (trimmed.isEmpty()) {
            return null;
        }

        return trimmed.length() <= 64
                ? trimmed
                : trimmed.substring(0, 64);
    }

    private Map<String, StoredChat> parseChats(Path file) throws IOException {

        try (InputStream input = Files.newInputStream(file)) {

            ChatStoreData data = jsonMapper.readValue(input, ChatStoreData.class);

            return data == null || data.getChats() == null
                    ? Map.of()
                    : data.getChats();
        }
    }

    private void quarantineCorruptFile() {

        try {
            Files.move(
                    dataFile,
                    corruptFile,
                    StandardCopyOption.REPLACE_EXISTING
            );

            log.warn(
                    "VEYRA: moved unreadable {} to {}.",
                    dataFile,
                    corruptFile
            );

        } catch (Exception e) {
            log.warn(
                    "VEYRA: could not move unreadable {} aside ({}).",
                    dataFile,
                    e.getMessage()
            );
        }
    }

    /**
     * Writes to a sibling temp file and then swaps it into place, so a crash
     * or a full disk mid-write cannot leave a half-written chats.json behind.
     */
    private void writeChats() {

        Path tempFile = null;

        try {
            Files.createDirectories(dataFile.getParent());

            ChatStoreData data = new ChatStoreData();
            data.setChats(new LinkedHashMap<>(chats));

            tempFile = Files.createTempFile(
                    dataFile.getParent(),
                    "chats-",
                    ".tmp"
            );

            jsonMapper
                    .writerWithDefaultPrettyPrinter()
                    .writeValue(tempFile.toFile(), data);

            try {
                Files.move(
                        tempFile,
                        dataFile,
                        StandardCopyOption.REPLACE_EXISTING,
                        StandardCopyOption.ATOMIC_MOVE
                );
            } catch (AtomicMoveNotSupportedException e) {
                Files.move(
                        tempFile,
                        dataFile,
                        StandardCopyOption.REPLACE_EXISTING
                );
            }

            tempFile = null;

        } catch (Exception e) {
            throw new IllegalStateException(
                    "Could not save chats to " + dataFile,
                    e
            );

        } finally {
            if (tempFile != null) {
                try {
                    Files.deleteIfExists(tempFile);
                } catch (IOException ignored) {
                    /* Best effort cleanup; the old chats.json is intact. */
                }
            }
        }

        snapshotBackup();
    }

    /**
     * Mirrors the freshly saved file to chats.json.bak. Best effort by design:
     * a missing backup must never fail a save that already landed safely.
     */
    private void snapshotBackup() {

        Path backupTemp = null;

        try {
            backupTemp = Files.createTempFile(
                    dataFile.getParent(),
                    "chats-bak-",
                    ".tmp"
            );

            Files.copy(
                    dataFile,
                    backupTemp,
                    StandardCopyOption.REPLACE_EXISTING
            );

            try {
                Files.move(
                        backupTemp,
                        backupFile,
                        StandardCopyOption.REPLACE_EXISTING,
                        StandardCopyOption.ATOMIC_MOVE
                );
            } catch (AtomicMoveNotSupportedException e) {
                Files.move(
                        backupTemp,
                        backupFile,
                        StandardCopyOption.REPLACE_EXISTING
                );
            }

            backupTemp = null;

        } catch (Exception e) {
            log.warn(
                    "VEYRA: could not refresh backup {} ({}).",
                    backupFile,
                    e.getMessage()
            );

        } finally {
            if (backupTemp != null) {
                try {
                    Files.deleteIfExists(backupTemp);
                } catch (IOException ignored) {
                    /* The main chats.json is already complete. */
                }
            }
        }
    }

    public static class ChatSummary {

        private String storyId;
        private String updatedAt;
        private int messageCount;
        private String lastText;
        private String lastType;
        private String lastTime;

        public ChatSummary() {
        }

        public ChatSummary(
                String storyId,
                String updatedAt,
                int messageCount,
                String lastText,
                String lastType,
                String lastTime
        ) {
            this.storyId = storyId;
            this.updatedAt = updatedAt;
            this.messageCount = messageCount;
            this.lastText = lastText;
            this.lastType = lastType;
            this.lastTime = lastTime;
        }

        public String getStoryId() {
            return storyId;
        }

        public void setStoryId(String storyId) {
            this.storyId = storyId;
        }

        public String getUpdatedAt() {
            return updatedAt;
        }

        public void setUpdatedAt(String updatedAt) {
            this.updatedAt = updatedAt;
        }

        public int getMessageCount() {
            return messageCount;
        }

        public void setMessageCount(int messageCount) {
            this.messageCount = messageCount;
        }

        public String getLastText() {
            return lastText;
        }

        public void setLastText(String lastText) {
            this.lastText = lastText;
        }

        public String getLastType() {
            return lastType;
        }

        public void setLastType(String lastType) {
            this.lastType = lastType;
        }

        public String getLastTime() {
            return lastTime;
        }

        public void setLastTime(String lastTime) {
            this.lastTime = lastTime;
        }
    }

    public static class StoredChat {

        private String storyId;
        private String updatedAt;
        private List<ChatMessage> messages;
        private List<ChatMemory> memories;
        private String memoriesUpdatedAt;

        public StoredChat() {
        }

        public StoredChat(
                String storyId,
                String updatedAt,
                List<ChatMessage> messages
        ) {
            this(storyId, updatedAt, messages, List.of(), null);
        }

        public StoredChat(
                String storyId,
                String updatedAt,
                List<ChatMessage> messages,
                List<ChatMemory> memories,
                String memoriesUpdatedAt
        ) {
            this.storyId = storyId;
            this.updatedAt = updatedAt;
            this.messages = messages;
            this.memories = memories;
            this.memoriesUpdatedAt = memoriesUpdatedAt;
        }

        public String getStoryId() {
            return storyId;
        }

        public void setStoryId(String storyId) {
            this.storyId = storyId;
        }

        public String getUpdatedAt() {
            return updatedAt;
        }

        public void setUpdatedAt(String updatedAt) {
            this.updatedAt = updatedAt;
        }

        public List<ChatMessage> getMessages() {
            return messages;
        }

        public void setMessages(List<ChatMessage> messages) {
            this.messages = messages;
        }

        public List<ChatMemory> getMemories() {
            return memories;
        }

        public void setMemories(List<ChatMemory> memories) {
            this.memories = memories;
        }

        public String getMemoriesUpdatedAt() {
            return memoriesUpdatedAt;
        }

        public void setMemoriesUpdatedAt(String memoriesUpdatedAt) {
            this.memoriesUpdatedAt = memoriesUpdatedAt;
        }
    }

    public static class ChatStoreData {

        private Map<String, StoredChat> chats;

        public Map<String, StoredChat> getChats() {
            return chats;
        }

        public void setChats(Map<String, StoredChat> chats) {
            this.chats = chats;
        }
    }
}
