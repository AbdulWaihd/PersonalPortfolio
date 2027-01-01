namespace Portfolio.Api.Modules.Portfolio.Application;

public interface IPortfolioQueries
{
    Task<IReadOnlyList<ProjectSummaryDto>> GetPublishedProjectsAsync(
        string? category,
        string? techSlug,
        bool? featured,
        CancellationToken cancellationToken);

    Task<ProjectDetailDto?> GetPublishedProjectBySlugAsync(
        string slug,
        CancellationToken cancellationToken);

    Task<IReadOnlyList<TechnologyDto>> GetTechnologiesAsync(
        CancellationToken cancellationToken);

    Task<ProfileDto> GetProfileAsync(
        CancellationToken cancellationToken);
}
