using System.Diagnostics;
using Microsoft.EntityFrameworkCore;
using Portfolio.Api.Common.Configuration;
using Portfolio.Api.Common.Errors;
using Portfolio.Api.Common.Health;
using Portfolio.Api.Common.Http;
using Portfolio.Api.Common.Persistence;
using Portfolio.Api.Modules.Portfolio.Application;
using Portfolio.Api.Modules.Portfolio.Endpoints;
using Portfolio.Api.Modules.Settings.Application;
using Portfolio.Api.Modules.Settings.Endpoints;

// Load local .env before CreateBuilder so ASPNETCORE_ENVIRONMENT and DATABASE_URL are visible.
// OS / Docker / CI / Render environment variables always take precedence.
DotEnvLoader.LoadFromAncestor();

var builder = WebApplication.CreateBuilder(args);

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

// Module query services (Scoped to match DbContext lifetime and prevent captive dependencies).
builder.Services.AddScoped<IPortfolioQueries, PortfolioQueryService>();
builder.Services.AddScoped<ISettingsQueries, SettingsQueryService>();

// Health checks (liveness has no DB check; readiness queries PostgreSQL via SELECT 1).
builder.Services.AddHealthChecks()
    .AddCheck<DatabaseReadinessHealthCheck>(
        "postgresql",
        tags: [HealthEndpoints.ReadyTag]);

// Explicit CORS policy (empty deny-by-default outside Development — ADR-002).
builder.Services.AddPortfolioCors(builder.Configuration, builder.Environment);

// OpenAPI document generation (exposed only in Development).
builder.Services.AddOpenApi();

var app = builder.Build();

// Middleware order matters:
// 1. Exception handler outermost so downstream faults become ProblemDetails JSON.
app.UseExceptionHandler();

// 2. Convert bare error status codes (e.g. unmatched 404, 405) into ProblemDetails JSON.
app.UseStatusCodePages();

// 3. CORS before endpoints so preflight OPTIONS and error responses carry CORS headers.
app.UseCors(CorsExtensions.PolicyName);

// 4. OpenAPI JSON spec in Development only (/openapi/v1.json).
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

// 5. Endpoint routing.
app.MapHealthEndpoints();
app.MapSettingsEndpoints();
app.MapPortfolioEndpoints();

app.Run();
