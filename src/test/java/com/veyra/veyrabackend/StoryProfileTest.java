package com.veyra.veyrabackend;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.util.List;

import org.junit.jupiter.api.Test;

class StoryProfileTest {

    private Story story() {

        Persona character = new Persona();
        character.setName("Meera");
        character.setAge(21);
        character.setPersonality("Observant, quietly teasing.");

        Story story = new Story();
        story.setId("story1");
        story.setTitle("The Girl in Seat 27");
        story.setAvatar("images/seat27.png");
        story.setStatus("Online");
        story.setSection("Top 5");
        story.setGenres(List.of("Mystery", "Romance"));
        story.setHook("She sits beside you every day.");
        story.setOpeningMessage("finally tumne mujhe notice kia.");
        story.setCharacter(character);
        story.setSetting("A quiet classroom after the last lecture.");
        story.setScenario("You finally sit beside her.");

        return story;
    }

    @Test
    void exposesTheDescriptionFields() {

        StoryProfile profile = StoryProfile.from(story());

        assertEquals("story1", profile.id());
        assertEquals("The Girl in Seat 27", profile.title());
        assertEquals("Meera", profile.characterName());
        assertEquals(21, profile.characterAge());
        assertEquals(
                "Observant, quietly teasing.",
                profile.personality()
        );
        assertEquals(
                "A quiet classroom after the last lecture.",
                profile.setting()
        );
        assertEquals(
                "You finally sit beside her.",
                profile.scenario()
        );
        assertEquals(List.of("Mystery", "Romance"), profile.genres());
    }

    @Test
    void toleratesAStoryWithoutAPersona() {

        Story story = story();
        story.setCharacter(null);

        StoryProfile profile = StoryProfile.from(story);

        assertNull(profile.characterName());
        assertNull(profile.characterAge());
        assertNull(profile.personality());
        assertEquals("The Girl in Seat 27", profile.title());
    }
}
