namespace Portfolio.Api.Modules.Settings.Domain;

public sealed class SiteSettings
{
    public const int SingletonId = 1;

    public int Id { get; set; }
    public bool ContactFormEnabled { get; set; }
    public bool MaintenanceMode { get; set; }
    public bool OpenToWork { get; set; }
    public string? AnnouncementText { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}
