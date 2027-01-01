using System.Text.RegularExpressions;
using Portfolio.Api.Common.Persistence;
using Portfolio.Api.Modules.Portfolio.Domain;

namespace Portfolio.Api.Modules.Portfolio.Application;

/// <summary>
/// Write-side command service for the Portfolio module.
/// Persists non-blocking resume download tracking events into resume_downloads.
/// </summary>
public sealed partial class PortfolioCommandService(
    PortfolioDbContext dbContext,
    ILogger<PortfolioCommandService> logger) : IPortfolioCommands
{
    [GeneratedRegex("^[a-zA-Z0-9._-]+$")]
    private static partial Regex ResumeVersionPattern();

    [GeneratedRegex("^[a-zA-Z0-9._:/ -]+$")]
    private static partial Regex SourcePattern();

    public async Task<ResumeDownloadOutcome> RecordResumeDownloadAsync(
        RecordResumeDownloadRequest request,
        CancellationToken cancellationToken)
    {
        var errors = new Dictionary<string, string[]>(StringComparer.Ordinal);

        var resumeVersion = string.IsNullOrWhiteSpace(request.ResumeVersion)
            ? ResumeDownload.DefaultVersion
            : request.ResumeVersion.Trim();

        if (resumeVersion.Length > ResumeDownload.MaxResumeVersionLength
            || !ResumeVersionPattern().IsMatch(resumeVersion))
        {
            errors["resumeVersion"] =
            [
                $"Resume version must be 1-{ResumeDownload.MaxResumeVersionLength} safe characters (letters, digits, '.', '_', '-')."
            ];
        }

        string? source = null;
        if (!string.IsNullOrWhiteSpace(request.Source))
        {
            source = request.Source.Trim();
            if (source.Length > ResumeDownload.MaxSourceLength
                || !SourcePattern().IsMatch(source))
            {
                errors["source"] =
                [
                    $"Source must be 1-{ResumeDownload.MaxSourceLength} safe characters."
                ];
            }
        }

        if (errors.Count > 0)
        {
            return new ResumeDownloadOutcome.ValidationFailed(errors);
        }

        var entry = new ResumeDownload
        {
            ResumeVersion = resumeVersion,
            Source = source,
            DownloadedAt = DateTimeOffset.UtcNow
        };

        dbContext.ResumeDownloads.Add(entry);
        await dbContext.SaveChangesAsync(cancellationToken);

        logger.LogInformation(
            "Resume download recorded: DownloadId={DownloadId} ResumeVersion={ResumeVersion} Source={Source}",
            entry.Id,
            entry.ResumeVersion,
            entry.Source ?? "unspecified");

        return new ResumeDownloadOutcome.Created(
            new ResumeDownloadCreatedDto(
                entry.Id,
                entry.ResumeVersion,
                entry.Source,
                entry.DownloadedAt));
    }
}
