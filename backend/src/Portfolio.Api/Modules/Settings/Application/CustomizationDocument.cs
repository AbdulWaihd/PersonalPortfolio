using System.Text.RegularExpressions;

namespace Portfolio.Api.Modules.Settings.Application;

public sealed record ProjectCustomization(string? Title, string? Summary, string? Capsule,
    string? ProblemStatement, string? ArchitectureNotes, string? Tradeoffs,
    string? GithubUrl, string? LiveUrl, bool? IsFeatured);

public sealed record VoiceCustomization(bool? AssistantEnabled, bool? Enabled, string? Greeting,
    string? InworldVoiceId, decimal? Rate, bool? AuraFallback, string? AuraSpeaker, string? Primary);

public sealed record CustomizationDocument(
    Dictionary<string, string>? Copy, Dictionary<string, ProjectCustomization>? Projects,
    VoiceCustomization? Voice, string? Accent)
{
    private static readonly HashSet<string> CopyKeys = new(StringComparer.Ordinal)
    {
        "name", "brand", "brandCapsule", "browserTitle", "footerNote", "footerStack", "resumeCapsule",
        "resumeTitle", "introLabel", "workLabel", "systemsLabel", "contactLabel",
        "introCapsule", "introTitle", "introHighlight", "introBody", "workButton", "systemsButton",
        "workCapsule", "workTitle", "workBody", "systemsCapsule", "systemsTitle", "systemsBody",
        "contactCapsule", "contactTitle", "contactBody", "assistantButton", "speakerCapsule",
        "caseStudyCapsule", "caseStudyBack",
    };

    private static readonly HashSet<string> AuraVoices = new(StringComparer.Ordinal)
    {
        "orion", "apollo", "atlas", "zeus", "aurora", "luna", "thalia", "athena"
    };

    public string? ValidationError()
    {
        if (Copy is not null && Copy.Any(item => !CopyKeys.Contains(item.Key) ||
            item.Value is null || !IsText(item.Value, item.Key.EndsWith("Body", StringComparison.Ordinal) ? 1000 : 250)))
            return "Use supported copy fields with plain text within their character limits.";

        if (Accent is not null && !Regex.IsMatch(Accent, @"\A#[0-9a-fA-F]{6}\z"))
            return "Enter an accent color in #RRGGBB format.";

        if (Projects is not null && (Projects.Count > 25 || Projects.Any(item =>
            !Regex.IsMatch(item.Key, @"\A[a-z0-9][a-z0-9-]{0,119}\z") ||
            item.Value is null || !IsValidProject(item.Value))))
            return "Project text exceeds its limits or a project URL is invalid. Use HTTPS links.";

        if (Voice is { } voice &&
            (!IsText(voice.Greeting, 300) || voice.Greeting is { Length: 0 } ||
            (voice.InworldVoiceId is not null && !Regex.IsMatch(voice.InworldVoiceId, @"\A[A-Za-z0-9_-]{1,120}\z")) ||
            voice.Rate is < 0.8m or > 1.2m ||
            (voice.AuraSpeaker is not null && !AuraVoices.Contains(voice.AuraSpeaker)) ||
            voice.Primary is not (null or "inworld" or "aura")))
            return "Check the greeting, voice ID, speaking rate and selected voice provider.";

        return null;
    }

    private static bool IsValidProject(ProjectCustomization item) =>
        IsText(item.Title, 180) && IsText(item.Capsule, 100) && IsText(item.Summary, 650) &&
        IsText(item.ProblemStatement, 2400) && IsText(item.ArchitectureNotes, 2400) &&
        IsText(item.Tradeoffs, 2400) && IsLink(item.GithubUrl) && IsLink(item.LiveUrl);

    private static bool IsText(string? text, int limit) =>
        text is null || (text.Length <= limit && !text.Contains('\0'));

    private static bool IsLink(string? text) => string.IsNullOrEmpty(text) ||
        (text.Length <= 500 && Uri.TryCreate(text, UriKind.Absolute, out var uri) &&
            uri.Scheme == Uri.UriSchemeHttps && uri.UserInfo.Length == 0 && uri.Host.Length > 0);
}

public sealed record CustomizationUpdate(int? Revision, CustomizationDocument? Document);
