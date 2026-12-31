namespace Portfolio.Api.Modules.Portfolio.Domain;

/// <summary>
/// Persisted resume download tracking event mapped to resume_downloads.
/// Owned by the Portfolio module per ADR-001 (no separate Analytics module).
/// </summary>
public sealed class ResumeDownload
{
    public const string DefaultVersion = "v1";
    public const int MaxResumeVersionLength = 32;
    public const int MaxSourceLength = 64;

    public Guid Id { get; set; }
    public string ResumeVersion { get; set; } = DefaultVersion;
    public string? Source { get; set; }
    public DateTimeOffset DownloadedAt { get; set; }
}
