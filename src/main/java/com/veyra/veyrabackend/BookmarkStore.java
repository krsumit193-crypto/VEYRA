package com.veyra.veyrabackend;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import tools.jackson.databind.json.JsonMapper;

/**
 * File-backed store for saved stories.
 *
 * <p>Bookmarks used to live only in localStorage, so clearing site data lost
 * them. Keeping a copy under {@code data/bookmarks.json} makes the "Saved" tab
 * survive the same way conversations do.</p>
 */
@Component
public class BookmarkStore {

    private static final Logger log =
            LoggerFactory.getLogger(BookmarkStore.class);

    static final int MAX_BOOKMARKS = 100;

    private static final java.util.regex.Pattern STORY_ID =
            java.util.regex.Pattern.compile("[A-Za-z0-9_-]{1,64}");

    private final JsonMapper jsonMapper;
    private final Path dataFile;

    private StoredBookmarks bookmarks;

    public BookmarkStore(JsonMapper jsonMapper) {
        this(jsonMapper, "data");
    }

    @Autowired
    public BookmarkStore(
            JsonMapper jsonMapper,
            @Value("${veyra.data.dir:data}") String dataDir
    ) {
        this.jsonMapper = jsonMapper;
        this.dataFile = Path.of(dataDir, "bookmarks.json");

        this.bookmarks = readBookmarks();
    }

    public synchronized StoredBookmarks get() {
        return bookmarks;
    }

    public synchronized StoredBookmarks save(List<String> storyIds) {

        StoredBookmarks updated = new StoredBookmarks(
                clean(storyIds),
                Instant.now().toString()
        );

        bookmarks = updated;
        writeBookmarks();

        return updated;
    }

    private List<String> clean(List<String> storyIds) {

        if (storyIds == null || storyIds.isEmpty()) {
            return List.of();
        }

        Set<String> unique = new LinkedHashSet<>();

        for (String storyId : storyIds) {

            if (unique.size() >= MAX_BOOKMARKS) {
                break;
            }

            if (storyId == null) {
                continue;
            }

            String id = storyId.trim();

            if (STORY_ID.matcher(id).matches()) {
                unique.add(id);
            }
        }

        return new ArrayList<>(unique);
    }

    private StoredBookmarks readBookmarks() {

        if (!Files.exists(dataFile)) {
            return new StoredBookmarks(List.of(), null);
        }

        try {
            StoredBookmarks data = jsonMapper
                    .readValue(Files.newInputStream(dataFile), StoredBookmarks.class);

            if (data == null) {
                return new StoredBookmarks(List.of(), null);
            }

            return new StoredBookmarks(
                    data.getStoryIds() == null ? List.of() : data.getStoryIds(),
                    data.getUpdatedAt()
            );

        } catch (Exception e) {
            log.warn(
                    "VEYRA: could not read {} ({}). Starting without saved stories.",
                    dataFile,
                    e.getMessage()
            );

            return new StoredBookmarks(List.of(), null);
        }
    }

    private void writeBookmarks() {

        try {
            Files.createDirectories(dataFile.getParent());

            jsonMapper
                    .writerWithDefaultPrettyPrinter()
                    .writeValue(dataFile.toFile(), bookmarks);

        } catch (Exception e) {
            throw new IllegalStateException(
                    "Could not save bookmarks to " + dataFile,
                    e
            );
        }
    }

    public static class StoredBookmarks {

        private List<String> storyIds;
        private String updatedAt;

        public StoredBookmarks() {
        }

        public StoredBookmarks(List<String> storyIds, String updatedAt) {
            this.storyIds = storyIds;
            this.updatedAt = updatedAt;
        }

        public List<String> getStoryIds() {
            return storyIds;
        }

        public void setStoryIds(List<String> storyIds) {
            this.storyIds = storyIds;
        }

        public String getUpdatedAt() {
            return updatedAt;
        }

        public void setUpdatedAt(String updatedAt) {
            this.updatedAt = updatedAt;
        }
    }
}
