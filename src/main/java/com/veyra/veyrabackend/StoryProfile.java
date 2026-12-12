package com.veyra.veyrabackend;

import java.util.List;

/**
 * Public character profile shown when the reader taps the chat header.
 *
 * <p>Only the details that are safe to reveal are exposed; speech style and
 * boundaries stay inside the prompt.</p>
 */
public record StoryProfile(
        String id,
        String title,
        String avatar,
        String status,
        String section,
        List<String> genres,
        String hook,
        String openingMessage,
        String characterName,
        Integer characterAge,
        String personality,
        String setting,
        String scenario
) {

    public static StoryProfile from(Story story) {

        Persona character = story.getCharacter();

        return new StoryProfile(
                story.getId(),
                story.getTitle(),
                story.getAvatar(),
                story.getStatus(),
                story.getSection(),
                story.getGenres(),
                story.getHook(),
                story.getOpeningMessage(),
                character == null ? null : character.getName(),
                character == null ? null : character.getAge(),
                character == null ? null : character.getPersonality(),
                story.getSetting(),
                story.getScenario()
        );
    }
}
