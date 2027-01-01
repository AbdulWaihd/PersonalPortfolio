namespace Portfolio.Api.Modules.Portfolio.Application;

/// <summary>
/// Write-side contract for Portfolio module events (ISP separation from IPortfolioQueries).
/// </summary>
public interface IPortfolioCommands
{
    Task<ResumeDownloadOutcome> RecordResumeDownloadAsync(
        RecordResumeDownloadRequest request,
        CancellationToken cancellationToken);
}
