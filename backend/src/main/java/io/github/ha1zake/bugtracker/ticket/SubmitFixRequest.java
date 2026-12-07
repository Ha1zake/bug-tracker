package io.github.ha1zake.bugtracker.ticket;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

public record SubmitFixRequest(
        @NotBlank String summary,
        @NotBlank @Size(max = 100) String releaseVersion,
        @NotEmpty List<
                @NotBlank
                @Size(max = 2048)
                @Pattern(regexp = "https?://\\S+")
                        String> links
) {
}
