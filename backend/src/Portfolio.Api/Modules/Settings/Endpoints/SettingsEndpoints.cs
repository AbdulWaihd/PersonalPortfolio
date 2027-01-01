using System.Text.Json;
using Microsoft.AspNetCore.Cors;
using Microsoft.AspNetCore.Http.HttpResults;
using Portfolio.Api.Modules.Auth.Endpoints;
using Portfolio.Api.Modules.Auth.Infrastructure;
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

        var ownerSettings = endpoints.MapGroup("/api/v1/admin/settings")
            .WithTags("Owner settings")
            .WithMetadata(new DisableCorsAttribute())
            .RequireAuthorization(OwnerAuthExtensions.OwnerPolicy)
            .AddEndpointFilter<ValidateCsrfFilter>();

        ownerSettings.MapGet("", GetOwnerSettingsAsync)
            .WithName("GetOwnerSettings")
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        ownerSettings.MapPatch("", UpdateSettingsAsync)
            .WithName("UpdateOwnerSettings")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        return endpoints;
    }

    private static async Task<Results<Ok<PublicSettingsDto>, ProblemHttpResult>> GetPublicSettingsAsync(
        HttpContext context,
        ISettingsQueries queries,
        CancellationToken cancellationToken)
    {
        var settings = await queries.GetPublicSettingsAsync(cancellationToken);
        if (settings is null) return SettingsUnavailable();

        context.Response.Headers.CacheControl = "public, max-age=60";
        return TypedResults.Ok(settings);
    }

    private static async Task<Results<Ok<PublicSettingsDto>, ProblemHttpResult>> GetOwnerSettingsAsync(
        ISettingsQueries queries,
        CancellationToken cancellationToken)
    {
        var settings = await queries.GetPublicSettingsAsync(cancellationToken);
        return settings is null ? SettingsUnavailable() : TypedResults.Ok(settings);
    }

    private static async Task<Results<Ok<PublicSettingsDto>, ProblemHttpResult, ValidationProblem>> UpdateSettingsAsync(
        SettingsPatchRequest patch,
        SettingsCommandService commands,
        CancellationToken cancellationToken)
    {
        var announcementKind = patch.AnnouncementText.ValueKind;
        var announcement = announcementKind == JsonValueKind.String ? patch.AnnouncementText.GetString()!.Trim() : null;
        if (announcementKind is not (JsonValueKind.String or JsonValueKind.Null or JsonValueKind.Undefined) ||
            announcement is { Length: > 500 } || announcement?.Contains('\0') == true)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]>
            {
                ["announcementText"] = ["Enter plain text of up to 500 characters, or null to clear it."]
            });
        }

        if (patch.ContactFormEnabled is null && patch.MaintenanceMode is null && patch.OpenToWork is null &&
            announcementKind == JsonValueKind.Undefined)
        {
            return TypedResults.Problem(
                statusCode: StatusCodes.Status400BadRequest,
                title: "No settings supplied",
                detail: "Supply at least one site setting to update.");
        }

        var settings = await commands.UpdateAsync(patch, string.IsNullOrEmpty(announcement) ? null : announcement, cancellationToken);
        return settings is null ? SettingsUnavailable() : TypedResults.Ok(settings);
    }

    private static ProblemHttpResult SettingsUnavailable() => TypedResults.Problem(
        statusCode: StatusCodes.Status503ServiceUnavailable,
        title: "Site settings unavailable",
        detail: "The required site_settings singleton row (id = 1) has not been initialized.",
        type: "https://tools.ietf.org/html/rfc9110#section-15.6.4");
}
