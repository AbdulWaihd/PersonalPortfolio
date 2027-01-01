using Microsoft.EntityFrameworkCore;
using Portfolio.Api.Common.Persistence;

namespace Portfolio.Api.Modules.Portfolio.Application;

/// <summary>
/// Read-side query service for the Portfolio module.
/// Uses AsNoTracking() and direct DTO projections so EF Core fetches only required columns
/// and translates technology tags in a single query without N+1 round-trips.
/// </summary>
public sealed class PortfolioQueryService(PortfolioDbContext dbContext) : IPortfolioQueries
{
    public async Task<IReadOnlyList<ProjectSummaryDto>> GetPublishedProjectsAsync(
        string? category,
        string? techSlug,
        bool? featured,
        CancellationToken cancellationToken)
    {
        var query = dbContext.Projects
            .AsNoTracking()
            .Where(p => p.IsPublished);

        if (!string.IsNullOrEmpty(category))
        {
            query = query.Where(p => p.Category == category);
        }

        if (!string.IsNullOrEmpty(techSlug))
        {
            query = query.Where(p =>
                p.ProjectTechnologies.Any(pt => pt.Technology.Slug == techSlug));
        }

        if (featured.HasValue)
        {
            query = query.Where(p => p.IsFeatured == featured.Value);
        }

        return await query
            .OrderByDescending(p => p.IsFeatured)
            .ThenBy(p => p.DisplayOrder)
            .ThenBy(p => p.Title)
            .Select(p => new ProjectSummaryDto(
                p.Id,
                p.Slug,
                p.Title,
                p.Category,
                p.Summary,
                p.GithubUrl,
                p.LiveUrl,
                p.IsFeatured,
                p.DisplayOrder,
                p.UpdatedAt,
                p.ProjectTechnologies
                    .OrderBy(pt => pt.Technology.Name)
                    .Select(pt => new TechnologyTagDto(
                        pt.Technology.Name,
                        pt.Technology.Slug,
                        pt.Technology.Category,
                        pt.Technology.IconKey))
                    .ToList()))
            .ToListAsync(cancellationToken);
    }

    public async Task<ProjectDetailDto?> GetPublishedProjectBySlugAsync(
        string slug,
        CancellationToken cancellationToken)
    {
        return await dbContext.Projects
            .AsNoTracking()
            .Where(p => p.IsPublished && p.Slug == slug)
            .Select(p => new ProjectDetailDto(
                p.Id,
                p.Slug,
                p.Title,
                p.Category,
                p.Summary,
                p.ProblemStatement,
                p.ArchitectureNotes,
                p.Tradeoffs,
                p.GithubUrl,
                p.LiveUrl,
                p.IsFeatured,
                p.DisplayOrder,
                p.CreatedAt,
                p.UpdatedAt,
                p.ProjectTechnologies
                    .OrderBy(pt => pt.Technology.Name)
                    .Select(pt => new TechnologyTagDto(
                        pt.Technology.Name,
                        pt.Technology.Slug,
                        pt.Technology.Category,
                        pt.Technology.IconKey))
                    .ToList()))
            .SingleOrDefaultAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<TechnologyDto>> GetTechnologiesAsync(
        CancellationToken cancellationToken)
    {
        return await dbContext.Technologies
            .AsNoTracking()
            .OrderBy(t => t.Category)
            .ThenBy(t => t.Name)
            .Select(t => new TechnologyDto(
                t.Id,
                t.Name,
                t.Slug,
                t.Category,
                t.IconKey,
                t.ProjectTechnologies.Count(pt => pt.Project.IsPublished)))
            .ToListAsync(cancellationToken);
    }

    public async Task<ProfileDto> GetProfileAsync(
        CancellationToken cancellationToken)
    {
        // Execute sequentially because a single EF Core DbContext instance is not thread-safe.
        var experience = await dbContext.Experience
            .AsNoTracking()
            .OrderBy(e => e.DisplayOrder)
            .ThenByDescending(e => e.StartDate)
            .Select(e => new ExperienceDto(
                e.Id,
                e.Company,
                e.Role,
                e.Summary,
                e.StartDate,
                e.EndDate,
                e.DisplayOrder))
            .ToListAsync(cancellationToken);

        var education = await dbContext.Education
            .AsNoTracking()
            .OrderByDescending(e => e.StartDate)
            .ThenBy(e => e.Institution)
            .Select(e => new EducationDto(
                e.Id,
                e.Institution,
                e.Degree,
                e.Score,
                e.StartDate,
                e.EndDate))
            .ToListAsync(cancellationToken);

        var certifications = await dbContext.Certifications
            .AsNoTracking()
            .OrderByDescending(c => c.IssuedAt)
            .ThenBy(c => c.Title)
            .Select(c => new CertificationDto(
                c.Id,
                c.Title,
                c.Issuer,
                c.CredentialUrl,
                c.IssuedAt))
            .ToListAsync(cancellationToken);

        return new ProfileDto(experience, education, certifications);
    }
}
