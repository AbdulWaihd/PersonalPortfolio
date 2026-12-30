namespace Portfolio.Api.Modules.Settings.Application;

public sealed record PublicSettingsDto(
    bool ContactFormEnabled,
    bool MaintenanceMode,
    bool OpenToWork,
    string? AnnouncementText);
