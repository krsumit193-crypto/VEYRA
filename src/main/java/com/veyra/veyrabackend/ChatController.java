package com.veyra.veyrabackend;

import java.util.List;
import java.util.Map;

import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class ChatController {

    private final ChatService chatService;
    private final ChatStore chatStore;

    public ChatController(ChatService chatService, ChatStore chatStore) {
        this.chatService = chatService;
        this.chatStore = chatStore;
    }

    @GetMapping("/health")
    public String health() {
        return "VEYRA Backend is running 🚀";
    }

    @PostMapping("/chat")
    public ChatResponse chat(@RequestBody ChatRequest request) {
        return chatService.generateReply(request);
    }

    /**
     * Returns the saved conversation for a story, so the chat can continue
     * after the browser or the tab was closed.
     */
    @GetMapping("/chats/{storyId}")
    public ChatStore.StoredChat getChat(@PathVariable String storyId) {
        return chatStore.get(storyId);
    }

    /**
     * Summaries for the home "continue" rail and per-card last activity.
     */
    @GetMapping("/chats")
    public List<ChatStore.ChatSummary> listChats() {
        return chatStore.list();
    }

    @PostMapping("/chats/{storyId}")
    public ChatStore.StoredChat saveChat(
            @PathVariable String storyId,
            @RequestBody ChatPayload payload
    ) {
        return chatStore.save(
                storyId,
                payload == null ? null : payload.getMessages()
        );
    }

    @DeleteMapping("/chats/{storyId}")
    public Map<String, Boolean> deleteChat(@PathVariable String storyId) {
        return Map.of("deleted", chatStore.delete(storyId));
    }

    /**
     * Saves the pinned memories separately from the messages, so a chat sync
     * (which fires on every message) never wipes them.
     */
    @PostMapping("/chats/{storyId}/memories")
    public ChatStore.StoredChat saveMemories(
            @PathVariable String storyId,
            @RequestBody ChatPayload payload
    ) {
        return chatStore.saveMemories(
                storyId,
                payload == null ? null : payload.getMemories()
        );
    }

    public static class ChatPayload {

        private List<ChatMessage> messages;
        private List<ChatMemory> memories;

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
    }
}
