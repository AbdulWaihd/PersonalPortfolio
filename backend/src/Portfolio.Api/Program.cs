using System.Diagnostics;
using Microsoft.EntityFrameworkCore;
using Portfolio.Api.Common.Configuration;
using Portfolio.Api.Common.Errors;
using Portfolio.Api.Common.Health;
using Portfolio.Api.Common.Http;
using Portfolio.Api.Common.Persistence;
using Portfolio.Api.Modules.Auth.Application;
using Portfolio.Api.Modules.Auth.Endpoints;
using Portfolio.Api.Modules.Auth.Infrastructure;
using Portfolio.Api.Modules.Contact.Application;
using Portfolio.Api.Modules.Contact.Endpoints;
using Portfolio.Api.Modules.Contact.Infrastructure;
using Portfolio.Api.Modules.Portfolio.Application;
using Portfolio.Api.Modules.Portfolio.Endpoints;
using Portfolio.Api.Modules.Settings.Application;
using Portfolio.Api.Modules.Settings.Endpoints;

// Load local .env before CreateBuilder so ASPNETCORE_ENVIRONMENT and DATABASE_URL are visible.
// OS / Docker / CI / Render environment variables always take precedence.
// An embedding host supplies its own configuration and must not inherit local credentials.
if (System.Reflection.Assembly.GetEntryAssembly() == typeof(Program).Assembly)
{
    DotEnvLoader.LoadFromAncestor();
}

var builder = WebApplication.CreateBuilder(args);
builder.WebHost.ConfigureKestrel(options =>
{
    options.AddServerHeader = false;
    options.Limits.MaxRequestBodySize = ApiSecurity.MaxBodyBytes;
});

// Standard RFC 7807 ProblemDetails enriched with correlation traceId across all error responses.
builder.Services.AddProblemDetails(options =>
{
    options.CustomizeProblemDetails = context =>
    {
        context.ProblemDetails.Extensions.TryAdd(
            "traceId",
            Activity.Current?.Id ?? context.HttpContext.TraceIdentifier);
        context.ProblemDetails.Instance ??= context.HttpContext.Request.Path;
    };
});
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();

// Database (shared scoped DbContext for the Modular Monolith — ADR-001).
var connectionString = ConnectionStringResolver.Resolve(builder.Configuration);
builder.Services.AddDbContext<PortfolioDbContext>(options =>
    options.UseNpgsql(connectionString));

// Module services share a scoped DbContext. The worker opens a scope per attempt.
builder.Services.AddScoped<IPortfolioQueries, PortfolioQueryService>();
builder.Services.AddScoped<IPortfolioCommands, PortfolioCommandService>();
builder.Services.AddScoped<ISettingsQueries, SettingsQueryService>();
builder.Services.AddScoped<SettingsCommandService>();
builder.Services.AddScoped<IContactService, ContactService>();
builder.Services.AddContactNotifications(builder.Configuration);

// Health checks (liveness has no DB check; readiness queries PostgreSQL via SELECT 1).
builder.Services.AddHealthChecks()
    .AddCheck<DatabaseReadinessHealthCheck>(
        "postgresql",
        tags: [HealthEndpoints.ReadyTag]);

// Explicit CORS policy (empty deny-by-default outside Development — ADR-002).
builder.Services.AddPortfolioCors(builder.Configuration, builder.Environment);

// Sliding-window rate limiting policies (returns 429 ProblemDetails with Retry-After).
builder.Services.AddPortfolioRateLimiting();
builder.Services.AddOwnerAuth(builder.Environment);

// OpenAPI document generation (exposed only in Development).
builder.Services.AddOpenApi();

var app = builder.Build();

// Middleware order matters:
// 1. Exception handler outermost so downstream faults become ProblemDetails JSON.
app.UseExceptionHandler();

// 2. Convert bare error status codes (e.g. unmatched 404, 405) into ProblemDetails JSON.
app.UseStatusCodePages();

// 3. CORS before rate limiting & endpoints so preflight OPTIONS, 429, and errors carry CORS headers.
app.UseCors(CorsExtensions.PolicyName);

// Keep owner API responses out of browser and proxy caches, including early rejections.
app.Use(async (context, next) =>
{
    if (context.Request.Path.StartsWithSegments("/api/v1/auth") ||
        context.Request.Path.StartsWithSegments("/api/v1/admin"))
    {
        context.Response.OnStarting(() =>
        {
            context.Response.Headers.CacheControl = "no-store";
            return Task.CompletedTask;
        });
    }

    await next(context);
});

// 4. Apply response protections and reject oversized or excess requests before binding.
app.UsePagesProxy();
app.UseApiSecurity();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

// 5. OpenAPI JSON spec in Development only (/openapi/v1.json).
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

// 6. Endpoint routing.
app.MapHealthEndpoints();
app.MapSettingsEndpoints();
app.MapCustomizationEndpoints();
app.MapPortfolioEndpoints();
app.MapContactEndpoints();
app.MapOwnerAuthEndpoints();

await using (var scope = app.Services.CreateAsyncScope())
{
    var ownerAuth = scope.ServiceProvider.GetRequiredService<OwnerAuthService>();
    await ownerAuth.BootstrapAsync(
        builder.Configuration["ADMIN_EMAIL"],
        builder.Configuration["ADMIN_BOOTSTRAP_PASSWORD"],
        app.Lifetime.ApplicationStopping);
}

app.Run();
