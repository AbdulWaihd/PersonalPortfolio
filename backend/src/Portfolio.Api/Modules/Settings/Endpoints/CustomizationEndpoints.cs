using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Cors;
using Microsoft.EntityFrameworkCore;
using Portfolio.Api.Common.Persistence;
using Portfolio.Api.Modules.Auth.Endpoints;
using Portfolio.Api.Modules.Auth.Infrastructure;
using Portfolio.Api.Modules.Settings.Application;

namespace Portfolio.Api.Modules.Settings.Endpoints;

public static class CustomizationEndpoints
{
    private static readonly JsonSerializerOptions StorageOptions = new(JsonSerializerDefaults.Web)
    {
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull
    };

    public static void MapCustomizationEndpoints(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapGet("/api/v1/settings/customization", async (HttpContext context,
            PortfolioDbContext db, CancellationToken cancellationToken) =>
        {
            var row = await db.SiteCustomization.AsNoTracking().SingleOrDefaultAsync(cancellationToken);
            context.Response.Headers.CacheControl = "public, max-age=15";
            return Results.Content(row?.Document ?? "{}", "application/json");
        });

        var owner = endpoints.MapGroup("/api/v1/admin/customization")
            .WithMetadata(new DisableCorsAttribute())
            .RequireAuthorization(OwnerAuthExtensions.OwnerPolicy)
            .AddEndpointFilter<ValidateCsrfFilter>();

        owner.MapGet("", async (PortfolioDbContext db, CancellationToken cancellationToken) =>
        {
            var row = await db.SiteCustomization.AsNoTracking().SingleOrDefaultAsync(cancellationToken);
            return row is null ? Unavailable() : Results.Ok(new
            {
                row.Revision,
                Document = JsonSerializer.Deserialize<JsonElement>(row.Document)
            });
        });

        owner.MapPost("/voice-preview", (VoiceCustomization voice) =>
        {
            if (string.IsNullOrWhiteSpace(voice.Greeting) || voice.Primary is null)
                return Invalid("Enter a greeting and select a voice provider.");

            var validation = new CustomizationDocument(null, null, voice, null).ValidationError();
            return validation is null
                ? Results.Ok(voice with { Greeting = voice.Greeting.Trim() })
                : Invalid(validation);
        });

        owner.MapPatch("", async (CustomizationUpdate update, PortfolioDbContext db, CancellationToken cancellationToken) =>
        {
            if (update.Revision is not (>= 0 and < int.MaxValue) || update.Document is null)
                return Invalid("Supply a document and its current revision.");

            var validation = update.Document.ValidationError();
            if (validation is not null) return Invalid(validation);

            var document = JsonSerializer.Serialize(update.Document, StorageOptions);
            var revision = update.Revision.Value;
            var rows = await db.SiteCustomization
                .Where(row => row.Id == 1 && row.Revision == revision)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(row => row.Document, document)
                    .SetProperty(row => row.Revision, revision + 1), cancellationToken);

            if (rows == 0)
                return Results.Problem("Settings changed after you opened the editor. Reload before saving.",
                    statusCode: StatusCodes.Status409Conflict);

            return Results.Ok(new { Revision = revision + 1, Document = JsonSerializer.Deserialize<JsonElement>(document) });
        });
    }

    private static IResult Invalid(string detail) => Results.Problem(detail, statusCode: StatusCodes.Status400BadRequest);
    private static IResult Unavailable() => Results.Problem("The customization row has not been initialized.",
        statusCode: StatusCodes.Status503ServiceUnavailable);
}
