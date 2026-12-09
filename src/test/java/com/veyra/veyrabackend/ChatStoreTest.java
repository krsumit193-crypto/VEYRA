package com.veyra.veyrabackend;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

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
}
