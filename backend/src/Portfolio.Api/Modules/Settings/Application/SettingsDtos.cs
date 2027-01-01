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
    JsonElement AnnouncementText);
