package com.veyra.veyrabackend;

/**
 * A single pinned memory for a story.
 *
 * <p>Memories are shown in the "Pinned memory" panel and injected into the
 * prompt, so the persona remembers details the user marked as important.</p>
 */
public class ChatMemory {

    private String id;
    private String type;
    private String text;
    private String action;

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getType() {
        return type;
    }

    public void setType(String type) {
        this.type = type;
    }

    public String getText() {
        return text;
    }

    public void setText(String text) {
        this.text = text;
    }

    public String getAction() {
        return action;
    }

    public void setAction(String action) {
        this.action = action;
    }
}
