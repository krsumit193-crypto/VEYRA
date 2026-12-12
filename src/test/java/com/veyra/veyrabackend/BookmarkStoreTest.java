package com.veyra.veyrabackend;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import tools.jackson.databind.json.JsonMapper;

class BookmarkStoreTest {

    @TempDir
    Path dataDir;

    private BookmarkStore store() {
        return new BookmarkStore(JsonMapper.builder().build(), dataDir.toString());
    }

    @Test
    void savesAndReloadsBookmarks() {

        store().save(List.of("story1", "story4"));

        BookmarkStore.StoredBookmarks loaded = store().get();

        assertNotNull(loaded.getUpdatedAt());
        assertEquals(List.of("story1", "story4"), loaded.getStoryIds());
    }

    @Test
    void keepsOrderAndDropsDuplicatesAndInvalidIds() {

        BookmarkStore.StoredBookmarks saved = store().save(
                List.of(
                        "story2",
                        "story2",
                        "../secrets",
                        " ",
                        "story9"
                )
        );

        assertEquals(List.of("story2", "story9"), saved.getStoryIds());
    }

    @Test
    void capsTheBookmarkList() {

        List<String> ids = new ArrayList<>();

        for (int i = 0; i < BookmarkStore.MAX_BOOKMARKS + 10; i++) {
            ids.add("story" + i);
        }

        BookmarkStore.StoredBookmarks saved = store().save(ids);

        assertEquals(BookmarkStore.MAX_BOOKMARKS, saved.getStoryIds().size());
        assertEquals("story0", saved.getStoryIds().get(0));
    }

    @Test
    void returnsAnEmptyListBeforeAnythingIsSaved() {

        BookmarkStore.StoredBookmarks loaded = store().get();

        assertEquals(null, loaded.getUpdatedAt());
        assertTrue(loaded.getStoryIds().isEmpty());
    }

    @Test
    void savingAnEmptyListRemovesEveryBookmark() {

        BookmarkStore bookmarkStore = store();

        bookmarkStore.save(List.of("story1", "story2"));

        BookmarkStore.StoredBookmarks saved = bookmarkStore.save(List.of());

        assertTrue(saved.getStoryIds().isEmpty());
        assertTrue(store().get().getStoryIds().isEmpty());
    }
}
