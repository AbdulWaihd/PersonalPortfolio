using System.Text.Json;
using Microsoft.AspNetCore.Http.HttpResults;
using Portfolio.Api.Common.Http;
using Portfolio.Api.Modules.Portfolio.Application;

namespace Portfolio.Api.Modules.Portfolio.Endpoints;

public static class PortfolioEndpoints
{
    private static readonly HashSet<string> AllowedCategories =
        new(StringComparer.Ordinal) { "ai", "fullstack", "systems", "other" };

    public static IEndpointRouteBuilder MapPortfolioEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1")
            .WithTags("Portfolio");

        group.MapGet("/projects", GetProjectsAsync)
            .WithName("GetProjects")
            .WithSummary("List published projects with optional category, technology slug, and featured filters.")
            .Produces<IReadOnlyList<ProjectSummaryDto>>(StatusCodes.Status200OK)
            .ProducesValidationProblem(StatusCodes.Status400BadRequest);

        group.MapGet("/projects/{slug}", GetProjectBySlugAsync)
            .WithName("GetProjectBySlug")
            .WithSummary("Get a single published project case study by slug.")
            .Produces<ProjectDetailDto>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("/technologies", GetTechnologiesAsync)
            .WithName("GetTechnologies")
            .WithSummary("List available technologies with published project counts.")
            .Produces<IReadOnlyList<TechnologyDto>>(StatusCodes.Status200OK);

        group.MapGet("/profile", GetProfileAsync)
            .WithName("GetProfile")
            .WithSummary("Get experience, education, and certifications snapshot.")
            .Produces<ProfileDto>(StatusCodes.Status200OK);

        group.MapPost("/resume/download", RecordResumeDownloadAsync)
            .RequireRateLimiting(RateLimitingExtensions.ResumeDownloadPolicy)
            .Accepts<RecordResumeDownloadRequest>(isOptional: true, "application/json")
            .WithName("RecordResumeDownload")
            .WithSummary("Record a resume download event (non-blocking tracking).")
            .Produces<ResumeDownloadCreatedDto>(StatusCodes.Status201Created)
            .ProducesValidationProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status415UnsupportedMediaType)
            .ProducesProblem(StatusCodes.Status429TooManyRequests);

        return endpoints;
    }

    private static async Task<Results<Ok<IReadOnlyList<ProjectSummaryDto>>, ValidationProblem>> GetProjectsAsync(
        string? category,
        string? tech,
        bool? featured,
        IPortfolioQueries queries,
        CancellationToken cancellationToken)
    {
        string? normalizedCategory = null;
        if (!string.IsNullOrWhiteSpace(category))
        {
            normalizedCategory = category.Trim().ToLowerInvariant();
            if (!AllowedCategories.Contains(normalizedCategory))
            {
                return TypedResults.ValidationProblem(new Dictionary<string, string[]>
                {
                    ["category"] = [$"Invalid category '{category}'. Allowed values: ai, fullstack, systems, other."]
                });
            }
        }

        var normalizedTech = string.IsNullOrWhiteSpace(tech)
            ? null
            : tech.Trim().ToLowerInvariant();

        var projects = await queries.GetPublishedProjectsAsync(
            normalizedCategory,
            normalizedTech,
            featured,
            cancellationToken);

        return TypedResults.Ok(projects);
    }

    private static async Task<Results<Ok<ProjectDetailDto>, ProblemHttpResult>> GetProjectBySlugAsync(
        string slug,
        IPortfolioQueries queries,
        CancellationToken cancellationToken)
    {
        var normalizedSlug = slug.Trim().ToLowerInvariant();
        var project = await queries.GetPublishedProjectBySlugAsync(normalizedSlug, cancellationToken);

        if (project is null)
        {
            return TypedResults.Problem(
                statusCode: StatusCodes.Status404NotFound,
                title: "Project not found",
                detail: $"No published project was found with slug '{normalizedSlug}'.",
                type: "https://tools.ietf.org/html/rfc9110#section-15.5.5");
        }

        return TypedResults.Ok(project);
    }

    private static async Task<Ok<IReadOnlyList<TechnologyDto>>> GetTechnologiesAsync(
        IPortfolioQueries queries,
        CancellationToken cancellationToken)
    {
        var technologies = await queries.GetTechnologiesAsync(cancellationToken);
        return TypedResults.Ok(technologies);
    }

    private static async Task<Ok<ProfileDto>> GetProfileAsync(
        IPortfolioQueries queries,
        CancellationToken cancellationToken)
    {
        var profile = await queries.GetProfileAsync(cancellationToken);
        return TypedResults.Ok(profile);
    }

    private static async Task<Results<Created<ResumeDownloadCreatedDto>, ValidationProblem, ProblemHttpResult>> RecordResumeDownloadAsync(
        HttpContext httpContext,
        IPortfolioCommands commands,
        CancellationToken cancellationToken)
    {
        RecordResumeDownloadRequest request;

        // Allow empty POST (e.g., navigator.sendBeacon or bodyless fetch) as well as optional JSON payloads.
        if (httpContext.Request.ContentLength is 0
            || (httpContext.Request.ContentLength is null && !httpContext.Request.HasJsonContentType()))
        {
            request = new RecordResumeDownloadRequest();
        }
        else if (!httpContext.Request.HasJsonContentType())
        {
            return TypedResults.Problem(
                statusCode: StatusCodes.Status415UnsupportedMediaType,
                title: "Unsupported media type",
                detail: "Content-Type must be application/json when a request body is provided.",
                type: "https://tools.ietf.org/html/rfc9110#section-15.5.16");
        }
        else
        {
            try
            {
                request = await httpContext.Request.ReadFromJsonAsync<RecordResumeDownloadRequest>(cancellationToken)
                    ?? new RecordResumeDownloadRequest();
            }
            catch (JsonException)
            {
                return TypedResults.ValidationProblem(new Dictionary<string, string[]>
                {
                    ["body"] = ["Request body must be valid JSON."]
                });
            }
        }

        var outcome = await commands.RecordResumeDownloadAsync(request, cancellationToken);

        return outcome switch
        {
            ResumeDownloadOutcome.Created created => TypedResults.Created((string?)null, created.Download),
            ResumeDownloadOutcome.ValidationFailed invalid => TypedResults.ValidationProblem(invalid.Errors),
            _ => throw new InvalidOperationException($"Unhandled resume download outcome: {outcome.GetType().Name}.")
        };
    }
}
