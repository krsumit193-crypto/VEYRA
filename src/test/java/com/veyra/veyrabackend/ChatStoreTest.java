package com.veyra.veyrabackend;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.web.server.ResponseStatusException;

import tools.jackson.databind.json.JsonMapper;

class ChatStoreTest {

    @TempDir
    Path dataDir;

    private ChatStore store() {
        return new ChatStore(JsonMapper.builder().build(), dataDir.toString());
    }

    private ChatMessage message(String id, String text) {
        ChatMessage message = new ChatMessage();
        message.setId(id);
        message.setType("user");
        message.setText(text);
        message.setTime("10:00");
        return message;
    }

    @Test
    void savesAndReloadsConversations() {

        store().save(
                "story1",
                List.of(
                        message("m1", "hello"),
                        message("m2", "kaise ho?")
                )
        );

        ChatStore.StoredChat loaded = store().get("story1");

        assertEquals("story1", loaded.getStoryId());
        assertNotNull(loaded.getUpdatedAt());
        assertEquals(2, loaded.getMessages().size());
        assertEquals("hello", loaded.getMessages().get(0).getText());
        assertEquals("m2", loaded.getMessages().get(1).getId());
    }

    @Test
    void returnsAnEmptyChatForUnknownStories() {

        ChatStore.StoredChat loaded = store().get("story404");

        assertEquals("story404", loaded.getStoryId());
        assertEquals(null, loaded.getUpdatedAt());
        assertTrue(loaded.getMessages().isEmpty());
    }

    @Test
    void keepsOnlyTheNewestMessages() {

        List<ChatMessage> messages = new ArrayList<>();

        for (int i = 0; i < ChatStore.MAX_MESSAGES + 5; i++) {
            messages.add(message("m" + i, "line " + i));
        }

        ChatStore.StoredChat saved = store().save("story1", messages);

        assertEquals(ChatStore.MAX_MESSAGES, saved.getMessages().size());
        assertEquals(
                "line " + (ChatStore.MAX_MESSAGES + 4),
                saved.getMessages().get(ChatStore.MAX_MESSAGES - 1).getText()
        );
    }

    @Test
    void capsMessageTextAndSkipsBlankEntries() {

        ChatMessage longMessage = message("m1", "a".repeat(ChatStore.MAX_TEXT_LENGTH + 50));

        ChatStore.StoredChat saved = store().save(
                "story1",
                List.of(longMessage, message("m2", "   "))
        );

        assertEquals(1, saved.getMessages().size());
        assertEquals(ChatStore.MAX_TEXT_LENGTH, saved.getMessages().get(0).getText().length());
    }

    @Test
    void defaultsUnknownMessageTypesToAi() {

        ChatMessage message = message("m1", "hi");
        message.setType("system");

        ChatStore.StoredChat saved = store().save("story1", List.of(message));

        assertEquals("ai", saved.getMessages().get(0).getType());
    }

    @Test
    void deletesConversations() {

        ChatStore chatStore = store();
        chatStore.save("story1", List.of(message("m1", "hello")));

        assertTrue(chatStore.delete("story1"));
        assertFalse(chatStore.delete("story1"));
        assertTrue(chatStore.get("story1").getMessages().isEmpty());
    }

    @Test
    void rejectsInvalidStoryIds() {

        ChatStore chatStore = store();

        assertThrows(
                ResponseStatusException.class,
                () -> chatStore.get("../secrets")
        );

        assertThrows(
                ResponseStatusException.class,
                () -> chatStore.save("", List.of())
        );
    }

    private ChatMemory memory(String id, String text) {

        ChatMemory memory = new ChatMemory();
        memory.setId(id);
        memory.setType("user");
        memory.setText(text);
        memory.setAction("");

        return memory;
    }

    @Test
    void savesAndReloadsPinnedMemories() {

        store().saveMemories(
                "story1",
                List.of(
                        memory("m1", "She loves the rain."),
                        memory("m2", "Her brother is in Pune.")
                )
        );

        ChatStore.StoredChat loaded = store().get("story1");

        assertNotNull(loaded.getMemoriesUpdatedAt());
        assertEquals(2, loaded.getMemories().size());
        assertEquals("She loves the rain.", loaded.getMemories().get(0).getText());
        assertEquals("m2", loaded.getMemories().get(1).getId());
    }

    @Test
    void savingMessagesKeepsPinnedMemories() {

        ChatStore chatStore = store();

        chatStore.saveMemories("story1", List.of(memory("m1", "Rain.")));
        chatStore.save("story1", List.of(message("m2", "hello")));

        ChatStore.StoredChat loaded = chatStore.get("story1");

        assertEquals(1, loaded.getMemories().size());
        assertEquals("Rain.", loaded.getMemories().get(0).getText());
        assertEquals(1, loaded.getMessages().size());
    }

    @Test
    void capsDedupesAndCleansMemories() {

        ChatMemory longMemory = memory(
                "m1",
                "a".repeat(ChatStore.MAX_MEMORY_TEXT + 40)
        );

        List<ChatMemory> memories = new ArrayList<>();
        memories.add(longMemory);
        memories.add(memory("m1", "duplicate id"));
        memories.add(memory(" " , "blank id"));
        memories.add(memory("m2", "   "));

        for (int i = 0; i < ChatStore.MAX_MEMORIES + 5; i++) {
            memories.add(memory("extra" + i, "line " + i));
        }

        ChatStore.StoredChat saved = store().saveMemories("story1", memories);

        assertEquals(ChatStore.MAX_MEMORIES, saved.getMemories().size());
        assertEquals(
                ChatStore.MAX_MEMORY_TEXT,
                saved.getMemories().get(0).getText().length()
        );
    }

    @Test
    void deletingAChatRemovesItsMemories() {

        ChatStore chatStore = store();

        chatStore.saveMemories("story1", List.of(memory("m1", "Rain.")));
        chatStore.delete("story1");

        assertTrue(chatStore.get("story1").getMemories().isEmpty());
    }

    @Test
    void listsChatsNewestFirstWithSummaries() throws Exception {

        ChatStore chatStore = store();

        chatStore.save(
                "story1",
                List.of(
                        message("m1", "hello"),
                        message("m2", "kaise ho?")
                )
        );

        Thread.sleep(10);

        chatStore.save("story2", List.of(message("m3", "good night")));

        List<ChatStore.ChatSummary> summaries = chatStore.list();

        assertEquals(2, summaries.size());
        assertEquals("story2", summaries.get(0).getStoryId());
        assertEquals("story1", summaries.get(1).getStoryId());
        assertEquals(2, summaries.get(1).getMessageCount());
        assertEquals("kaise ho?", summaries.get(1).getLastText());
        assertEquals("10:00", summaries.get(1).getLastTime());
    }

    @Test
    void keepsClientTimestampForDayDividers() {

        ChatMessage stamped = message("m1", "hello");
        stamped.setTs(1766550000000L);

        store().save("story1", List.of(stamped));

        assertEquals(1766550000000L, store().get("story1").getMessages().get(0).getTs());
    }

    @Test
    void skipsChatsWithoutMessagesWhenListing() {

        ChatStore chatStore = store();

        chatStore.save("story1", List.of());

        assertTrue(chatStore.list().isEmpty());
    }

    @Test
    void dropsDuplicateMessageIdsWhileKeepingOrder() {

        ChatStore.StoredChat saved = store().save(
                "story1",
                List.of(
                        message("m1", "pehla"),
                        message("m2", "doosra"),
                        message("m1", "replayed pehla")
                )
        );

        assertEquals(2, saved.getMessages().size());
        assertEquals("pehla", saved.getMessages().get(0).getText());
        assertEquals("doosra", saved.getMessages().get(1).getText());
    }

    @Test
    void capsChatSummaryPreviewToASingleShortLine() {

        String longText = "  yaar   sun na\n\n" + "bahut lambi baat ".repeat(40);

        store().save("story1", List.of(message("m1", longText)));

        String preview = store().list().get(0).getLastText();

        assertTrue(preview.length() <= ChatStore.MAX_SUMMARY_TEXT);
        assertTrue(preview.endsWith("\u2026"));
        assertFalse(preview.contains("\n"));
        assertFalse(preview.contains("  "));
    }

    @Test
    void writesAtomicallyWithoutLeavingTempFiles() throws Exception {

        store().save("story1", List.of(message("m1", "hello")));
        store().save("story2", List.of(message("m2", "good night")));

        Path persisted = dataDir.resolve("chats.json");

        assertTrue(Files.exists(persisted));

        try (Stream<Path> files = Files.list(dataDir)) {
            List<String> names = files
                    .map(path -> path.getFileName().toString())
                    .sorted()
                    .toList();

            assertEquals(List.of("chats.json", "chats.json.bak"), names);
        }

        /* The replaced file is complete and reloads cleanly. */
        ChatStore reloaded = store();

        assertEquals(2, reloaded.list().size());
        assertEquals("good night", reloaded.get("story2").getMessages().get(0).getText());
    }

    @Test
    void recoversSavedChatsFromBackupWhenMainFileIsCorrupted() throws Exception {

        store().save("story1", List.of(message("m1", "hello")));
        store().save("story2", List.of(message("m2", "good night")));

        Path mainFile = dataDir.resolve("chats.json");
        Files.writeString(mainFile, "{ this is not valid json");

        ChatStore recovered = store();

        assertEquals(2, recovered.list().size());
        assertEquals("hello", recovered.get("story1").getMessages().get(0).getText());
        assertEquals("good night", recovered.get("story2").getMessages().get(0).getText());

        /* The unreadable file is kept for inspection, not silently destroyed. */
        assertFalse(Files.exists(mainFile));
        assertTrue(Files.exists(dataDir.resolve("chats.json.corrupt")));
        assertTrue(
                Files.readString(dataDir.resolve("chats.json.corrupt"))
                        .contains("not valid json")
        );

        /* A later save writes a fresh main file again. */
        recovered.save("story3", List.of(message("m3", "wapis aa gaye")));
        assertTrue(Files.exists(mainFile));
        assertEquals(3, store().list().size());
    }

    @Test
    void recoversSavedChatsFromBackupWhenMainFileIsMissing() throws Exception {

        store().save("story1", List.of(message("m1", "hello")));

        Files.delete(dataDir.resolve("chats.json"));

        ChatStore recovered = store();

        assertEquals(1, recovered.list().size());
        assertEquals("hello", recovered.get("story1").getMessages().get(0).getText());
        assertFalse(Files.exists(dataDir.resolve("chats.json.corrupt")));
    }

    @Test
    void startsEmptyWhenBothMainAndBackupFilesAreUnreadable() throws Exception {

        Files.writeString(dataDir.resolve("chats.json"), "{ broken");
        Files.writeString(dataDir.resolve("chats.json.bak"), "{ also broken");

        ChatStore recovered = store();

        assertTrue(recovered.list().isEmpty());
        assertTrue(Files.exists(dataDir.resolve("chats.json.corrupt")));
    }

    @Test
    void sanitizesHandEditedOrLegacyChatsOnLoad() throws Exception {

        ChatMessage duplicate = message("m1", "  first  ");
        ChatMessage replayed = message("m1", "duplicate copy");
        ChatMessage blank = message("m2", "   ");
        ChatMessage longMessage = message(
                "m3",
                "a".repeat(ChatStore.MAX_TEXT_LENGTH + 30)
        );
        ChatMessage unknownType = message("m4", "system line");
        unknownType.setType("system");

        ChatStore.StoredChat good = new ChatStore.StoredChat(
                "ignored-story-field",
                "  2026-01-01T00:00:00Z  ",
                List.of(duplicate, replayed, blank, longMessage, unknownType),
                List.of(memory("x1", "Rain."), memory("x1", "dup"), memory("x2", " ")),
                "  mem-stamp  "
        );

        ChatStore.StoredChat stray = new ChatStore.StoredChat(
                "story1",
                null,
                List.of(message("m9", "should not survive")),
                List.of(),
                null
        );

        ChatStore.StoredChat memoryOnly = new ChatStore.StoredChat(
                "story3",
                "   ",
                null,
                List.of(memory("x3", "Only pinned detail")),
                " "
        );

        ChatStore.StoredChat empty = new ChatStore.StoredChat(
                "story2",
                null,
                List.of(),
                List.of(),
                null
        );

        Map<String, ChatStore.StoredChat> raw = new LinkedHashMap<>();
        raw.put("story1", good);
        raw.put("../evil", stray);
        raw.put("story2", empty);
        raw.put("story3", memoryOnly);
        raw.put("story4", null);

        ChatStore.ChatStoreData data = new ChatStore.ChatStoreData();
        data.setChats(raw);

        JsonMapper mapper = JsonMapper.builder().build();
        mapper.writerWithDefaultPrettyPrinter()
                .writeValue(dataDir.resolve("chats.json").toFile(), data);

        ChatStore loaded = new ChatStore(mapper, dataDir.toString());

        List<ChatStore.ChatSummary> summaries = loaded.list();
        assertEquals(1, summaries.size());
        assertEquals("story1", summaries.get(0).getStoryId());

        ChatStore.StoredChat cleaned = loaded.get("story1");
        assertEquals("story1", cleaned.getStoryId());
        assertEquals("2026-01-01T00:00:00Z", cleaned.getUpdatedAt());
        assertEquals(3, cleaned.getMessages().size());
        assertEquals("first", cleaned.getMessages().get(0).getText());
        assertEquals(ChatStore.MAX_TEXT_LENGTH, cleaned.getMessages().get(1).getText().length());
        assertEquals("ai", cleaned.getMessages().get(2).getType());
        assertEquals(1, cleaned.getMemories().size());
        assertEquals("Rain.", cleaned.getMemories().get(0).getText());
        assertEquals("mem-stamp", cleaned.getMemoriesUpdatedAt());

        assertTrue(loaded.get("story2").getMessages().isEmpty());
        assertEquals(null, loaded.get("story2").getUpdatedAt());

        ChatStore.StoredChat onlyMemories = loaded.get("story3");
        assertEquals(1, onlyMemories.getMemories().size());
        assertEquals("x3", onlyMemories.getMemories().get(0).getId());
        assertEquals(null, onlyMemories.getUpdatedAt());
        assertEquals(null, onlyMemories.getMemoriesUpdatedAt());
        assertTrue(onlyMemories.getMessages().isEmpty());
    }
}
