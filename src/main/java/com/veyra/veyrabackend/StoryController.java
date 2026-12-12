package com.veyra.veyrabackend;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/stories")
public class StoryController {

    private final StoryCatalog storyCatalog;
    private final DailyStoryService dailyStoryService;
    private final AvatarService avatarService;
    private final ZoneId zone;

    @Value("${veyra.admin.token:}")
    private String adminToken;

    public StoryController(
            StoryCatalog storyCatalog,
            DailyStoryService dailyStoryService,
            AvatarService avatarService,
            @Value("${veyra.daily.zone:Asia/Kolkata}") String zoneId
    ) {
        this.storyCatalog = storyCatalog;
        this.dailyStoryService = dailyStoryService;
        this.avatarService = avatarService;
        this.zone = ZoneId.of(zoneId);
    }

    @GetMapping
    public List<StorySummary> all() {
        String today = today();

        return storyCatalog.getAll()
                .stream()
                .map(story -> StorySummary.from(story, today))
                .toList();
    }

    /**
     * Character profile for the chat header. Includes the persona and scene
     * description without exposing prompt-only fields.
     */
    @GetMapping("/{storyId}/profile")
    public StoryProfile profile(
            @PathVariable String storyId
    ) {

        Story story = storyCatalog.find(storyId, null);

        if (story == null) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Story not found."
            );
        }

        return StoryProfile.from(story);
    }

    /**
     * Manual trigger for the daily generator. Disabled unless
     * {@code veyra.admin.token} is configured.
     */
    @PostMapping("/daily")
    public StorySummary generateDaily(
            @RequestHeader(value = "X-Veyra-Admin", required = false)
            String token
    ) {

        requireAdmin(token);

        return StorySummary.from(dailyStoryService.generate(), today());
    }

    /**
     * Regenerates portraits for stories that still use a bundled placeholder.
     * Useful for filling in the whole catalog after adding an image key.
     */
    @PostMapping("/avatars")
    public List<StorySummary> refreshAvatars(
            @RequestHeader(value = "X-Veyra-Admin", required = false)
            String token
    ) {

        requireAdmin(token);

        return storyCatalog.getAll()
                .stream()
                .filter(this::needsAvatar)
                .peek(story -> {
                    story.setAvatar(avatarService.generate(story));
                    storyCatalog.saveGenerated(story);
                })
                .map(story -> StorySummary.from(story, today()))
                .toList();
    }

    private String today() {
        return LocalDate.now(zone).toString();
    }

    private boolean needsAvatar(Story story) {

        String avatar = story.getAvatar();

        return avatar == null
                || avatar.isBlank()
                || avatar.startsWith("images/");
    }

    private void requireAdmin(String token) {

        if (adminToken == null
                || adminToken.isBlank()
                || !adminToken.equals(token)) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Admin token required."
            );
        }
    }
}
