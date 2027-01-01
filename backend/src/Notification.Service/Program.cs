using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.Routing;
using Microsoft.Data.Sqlite;
using Notification.Service;

var builder = WebApplication.CreateBuilder(args);
var key = builder.Configuration["INTERNAL_API_KEY"];
if (string.IsNullOrWhiteSpace(key) || key == "change_me_internal_lab_key")
{
    throw new InvalidOperationException("Configure a unique INTERNAL_API_KEY.");
}
var expectedKey = Encoding.UTF8.GetBytes(key);

builder.Logging.AddJsonConsole(options =>
{
    options.UseUtcTimestamp = true;
    options.TimestampFormat = "yyyy-MM-ddTHH:mm:ss.fffZ";
});
builder.Logging.AddFilter("Microsoft.AspNetCore", LogLevel.Warning);
builder.WebHost.ConfigureKestrel(options =>
{
    options.AddServerHeader = false;
    options.Limits.MaxRequestBodySize = 4096;
});
builder.Services.Configure<RouteHandlerOptions>(options => options.ThrowOnBadRequest = false);
builder.Services.AddProblemDetails(options => options.CustomizeProblemDetails = context =>
{
    context.ProblemDetails.Extensions.TryAdd("traceId", Activity.Current?.Id ?? context.HttpContext.TraceIdentifier);
    context.ProblemDetails.Instance ??= context.HttpContext.Request.Path;
});

var receipts = new ReceiptStore(builder.Configuration["RECEIPT_DIRECTORY"] ?? AppContext.BaseDirectory);
builder.Services.AddSingleton(receipts);
builder.Services.AddHealthChecks().AddCheck<ReceiptStore>("receipts");

var app = builder.Build();
app.UseExceptionHandler();
app.UseStatusCodePages();

// Authenticate before reading the request body. Only health probes are anonymous.
app.Use(async (context, next) =>
{
    if (context.Request.Path.StartsWithSegments("/internal"))
    {
        var keys = context.Request.Headers["X-Internal-Api-Key"];
        if (keys.Count != 1 || !CryptographicOperations.FixedTimeEquals(
                expectedKey, Encoding.UTF8.GetBytes(keys.ToString())))
        {
            await Results.Problem(statusCode: 401, title: "Invalid internal credentials.").ExecuteAsync(context);
            return;
        }
    }

    await next(context);
});

app.MapHealthChecks("/health/live", new HealthCheckOptions { Predicate = _ => false });
app.MapHealthChecks("/health/ready");

app.MapPost("/internal/v1/notifications", (
    NotificationRequest request, HttpContext context, ReceiptStore store, ILogger<Program> logger) =>
{
    var correlationId = context.Request.Headers["X-Correlation-Id"].ToString();
    if (correlationId.Length is 0 or > 64 ||
        !correlationId.All(c => char.IsAsciiLetterOrDigit(c) || c is '-' or '_'))
    {
        return Results.Problem(statusCode: 400, title: "Invalid or missing correlation ID.");
    }
    context.Response.Headers["X-Correlation-Id"] = correlationId;

    if (request.EventId == Guid.Empty || request.EventType != "ContactInquiryCreated" ||
        request.OccurredAt == default || string.IsNullOrWhiteSpace(request.Summary) || request.Summary.Length > 200)
    {
        return Results.Problem(statusCode: 400, title: "Invalid notification.");
    }

    try
    {
        // The durable receipt is the lab's notification. Never log the summary or the API key.
        if (store.TryAccept(request.EventId))
        {
            logger.LogInformation("Notification accepted. EventId={EventId} CorrelationId={CorrelationId}",
                request.EventId, correlationId);
        }
        else
        {
            logger.LogInformation("Duplicate notification ignored. EventId={EventId} CorrelationId={CorrelationId}",
                request.EventId, correlationId);
        }

        return Results.NoContent();
    }
    catch (SqliteException ex)
    {
        logger.LogError("Receipt unavailable. EventId={EventId} CorrelationId={CorrelationId} Code={Code}",
            request.EventId, correlationId, ex.SqliteErrorCode);
        return Results.Problem(statusCode: 503, title: "Notification storage unavailable.");
    }
});

app.Run();

internal sealed record NotificationRequest(Guid EventId, string EventType, DateTimeOffset OccurredAt, string Summary);

// Expose this assembly's entry point to WebApplicationFactory.
public partial class Program;
