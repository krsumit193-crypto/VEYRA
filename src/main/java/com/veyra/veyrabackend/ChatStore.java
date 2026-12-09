package com.veyra.veyrabackend;

import java.nio.file.Files;
import java.nio.file.Path;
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

    private static final java.util.regex.Pattern STORY_ID =
            java.util.regex.Pattern.compile("[A-Za-z0-9_-]{1,64}");

    private final JsonMapper jsonMapper;
    private final Path dataFile;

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

        chats.putAll(readChats());
    }

    public synchronized StoredChat get(String storyId) {

        String key = requireStoryId(storyId);
        StoredChat stored = chats.get(key);

        if (stored == null) {
            return new StoredChat(key, null, List.of());
        }

        return stored;
    }

    public synchronized StoredChat save(
            String storyId,
            List<ChatMessage> messages
    ) {

        String key = requireStoryId(storyId);

        List<ChatMessage> cleaned = clean(messages);

        StoredChat stored = new StoredChat(
                key,
                Instant.now().toString(),
                cleaned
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

        for (int i = from; i < messages.size(); i++) {

            ChatMessage source = messages.get(i);

            if (source == null) {
                continue;
            }

            ChatMessage message = new ChatMessage();

            message.setId(trim(source.getId(), 80));
            message.setType(
                    "user".equals(source.getType()) ? "user" : "ai"
            );
            message.setText(trim(source.getText(), MAX_TEXT_LENGTH));
            message.setAction(trim(source.getAction(), 600));
            message.setEmotion(trim(source.getEmotion(), 40));
            message.setReaction(trim(source.getReaction(), 16));
            message.setTime(trim(source.getTime(), 40));

            if (message.getText().isBlank()) {
                continue;
            }

            cleaned.add(message);
        }

        return cleaned;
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

    private Map<String, StoredChat> readChats() {

        if (!Files.exists(dataFile)) {
            return Map.of();
        }

        try {
            ChatStoreData data = jsonMapper
                    .readValue(Files.newInputStream(dataFile), ChatStoreData.class);

            return data.getChats() == null
                    ? Map.of()
                    : data.getChats();

        } catch (Exception e) {
            log.warn(
                    "VEYRA: could not read {} ({}). Starting without saved chats.",
                    dataFile,
                    e.getMessage()
            );

            return Map.of();
        }
    }

    private void writeChats() {

        try {
            Files.createDirectories(dataFile.getParent());

            ChatStoreData data = new ChatStoreData();
            data.setChats(new LinkedHashMap<>(chats));

            jsonMapper
                    .writerWithDefaultPrettyPrinter()
                    .writeValue(dataFile.toFile(), data);

        } catch (Exception e) {
            throw new IllegalStateException(
                    "Could not save chats to " + dataFile,
                    e
            );
        }
    }

    public static class StoredChat {

        private String storyId;
        private String updatedAt;
        private List<ChatMessage> messages;

        public StoredChat() {
        }

        public StoredChat(
                String storyId,
                String updatedAt,
                List<ChatMessage> messages
        ) {
            this.storyId = storyId;
            this.updatedAt = updatedAt;
            this.messages = messages;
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
