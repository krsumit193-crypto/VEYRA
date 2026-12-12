package com.veyra.veyrabackend;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class BookmarkController {

    private final BookmarkStore bookmarkStore;

    public BookmarkController(BookmarkStore bookmarkStore) {
        this.bookmarkStore = bookmarkStore;
    }

    @GetMapping("/bookmarks")
    public BookmarkStore.StoredBookmarks getBookmarks() {
        return bookmarkStore.get();
    }

    @PutMapping("/bookmarks")
    public BookmarkStore.StoredBookmarks saveBookmarks(
            @RequestBody BookmarkPayload payload
    ) {
        return bookmarkStore.save(
                payload == null ? null : payload.getStoryIds()
        );
    }

    public static class BookmarkPayload {

        private List<String> storyIds;

        public List<String> getStoryIds() {
            return storyIds;
        }

        public void setStoryIds(List<String> storyIds) {
            this.storyIds = storyIds;
        }
    }
}
