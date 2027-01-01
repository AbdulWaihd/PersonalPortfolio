namespace Portfolio.Api.Modules.Portfolio.Application;

public sealed record TechnologyTagDto(
    string Name,
    string Slug,
    string Category,
    string? IconKey);

public sealed record TechnologyDto(
    Guid Id,
    string Name,
    string Slug,
    string Category,
    string? IconKey,
    int ProjectCount);

public sealed record ProjectSummaryDto(
    Guid Id,
    string Slug,
    string Title,
    string Category,
    string Summary,
    string? GithubUrl,
    string? LiveUrl,
    bool IsFeatured,
    int DisplayOrder,
    DateTimeOffset UpdatedAt,
    IReadOnlyList<TechnologyTagDto> Technologies);

public sealed record ProjectDetailDto(
    Guid Id,
    string Slug,
    string Title,
    string Category,
    string Summary,
    string ProblemStatement,
    string ArchitectureNotes,
    string Tradeoffs,
    string? GithubUrl,
    string? LiveUrl,
    bool IsFeatured,
    int DisplayOrder,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    IReadOnlyList<TechnologyTagDto> Technologies);

public sealed record ExperienceDto(
    Guid Id,
    string Company,
    string Role,
    string Summary,
    DateOnly? StartDate,
    DateOnly? EndDate,
    int DisplayOrder);

public sealed record EducationDto(
    Guid Id,
    string Institution,
    string Degree,
    string? Score,
    DateOnly? StartDate,
    DateOnly? EndDate);

public sealed record CertificationDto(
    Guid Id,
    string Title,
    string Issuer,
    string? CredentialUrl,
    DateOnly? IssuedAt);

public sealed record ProfileDto(
    IReadOnlyList<ExperienceDto> Experience,
    IReadOnlyList<EducationDto> Education,
    IReadOnlyList<CertificationDto> Certifications);

public sealed record RecordResumeDownloadRequest(
    string? ResumeVersion = null,
    string? Source = null);

public sealed record ResumeDownloadCreatedDto(
    Guid Id,
    string ResumeVersion,
    string? Source,
    DateTimeOffset DownloadedAt);

public abstract record ResumeDownloadOutcome
{
    private ResumeDownloadOutcome() { }

    public sealed record Created(ResumeDownloadCreatedDto Download) : ResumeDownloadOutcome;
    public sealed record ValidationFailed(IDictionary<string, string[]> Errors) : ResumeDownloadOutcome;
}
