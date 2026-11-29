package com.veyra.veyrabackend;

import java.util.Locale;

import org.springframework.web.client.RestClientResponseException;

public class VeyraUtils {

    public static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    public static boolean reasoningNotAllowed(RestClientResponseException e) {
        String body = e.getResponseBodyAsString();

        return e.getStatusCode().value() == 400
                && body != null
                && body.toLowerCase(Locale.ROOT).contains("reasoning");
    }

    public static String extractJsonContent(String raw) {
        if (raw == null) {
            return "";
        }
        String clean = raw.replace("```json", "")
                .replace("```", "")
                .trim();

        int start = clean.indexOf('{');
        int end = clean.lastIndexOf('}');

        if (start >= 0 && end > start) {
            return clean.substring(start, end + 1);
        }
        return clean;
    }
}
