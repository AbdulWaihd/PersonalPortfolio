using Microsoft.AspNetCore.Http.HttpResults;
using Portfolio.Api.Modules.Settings.Application;

namespace Portfolio.Api.Modules.Settings.Endpoints;

public static class SettingsEndpoints
{
    public static IEndpointRouteBuilder MapSettingsEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/settings")
            .WithTags("Settings");

        group.MapGet("/public", GetPublicSettingsAsync)
            .WithName("GetPublicSettings")
            .WithSummary("Get public feature flags cached for 60 seconds.")
            .Produces<PublicSettingsDto>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        return endpoints;
    }

    private static async Task<Results<Ok<PublicSettingsDto>, ProblemHttpResult>> GetPublicSettingsAsync(
        HttpContext httpContext,
        ISettingsQueries queries,
        CancellationToken cancellationToken)
    {
        var settings = await queries.GetPublicSettingsAsync(cancellationToken);
        if (settings is null)
        {
            return TypedResults.Problem(
                statusCode: StatusCodes.Status503ServiceUnavailable,
                title: "Site settings unavailable",
                detail: "The required site_settings singleton row (id = 1) has not been initialized.",
                type: "https://tools.ietf.org/html/rfc9110#section-15.6.4");
        }

        httpContext.Response.Headers.CacheControl = "public, max-age=60";
        return TypedResults.Ok(settings);
    }
}
