using System.Text.Json;

namespace Portfolio.Api.Modules.Settings.Application;

public sealed record PublicSettingsDto(
    bool ContactFormEnabled,
    bool MaintenanceMode,
    bool OpenToWork,
    string? AnnouncementText);

public sealed record SettingsPatchRequest(
    bool? ContactFormEnabled,
    bool? MaintenanceMode,
    bool? OpenToWork,
    JsonElement AnnouncementText)
{
    internal bool TryGetAnnouncement(out string? announcement)
    {
        var kind = AnnouncementText.ValueKind;
        var text = kind == JsonValueKind.String ? AnnouncementText.GetString()!.Trim() : null;
        announcement = string.IsNullOrEmpty(text) ? null : text;
        return kind is JsonValueKind.String or JsonValueKind.Null or JsonValueKind.Undefined
            && announcement is not { Length: > 500 }
            && announcement?.Contains('\0') != true;
    }
}
