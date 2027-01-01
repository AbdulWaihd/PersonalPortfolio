namespace Portfolio.Api.Common.Http;

/// <summary>
/// Configures CORS explicitly from config/env.
/// Production uses same-origin /api/* Cloudflare Pages proxy (ADR-002), so origins stay empty unless explicitly configured.
/// Development defaults to local Vite dev server origins.
/// </summary>
public static class CorsExtensions
{
    public const string PolicyName = "FrontendPolicy";

    private static readonly string[] DevelopmentDefaultOrigins =
    [
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ];

    public static IServiceCollection AddPortfolioCors(
        this IServiceCollection services,
        IConfiguration configuration,
        IHostEnvironment environment)
    {
        var configuredOrigins = configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
        var allowedOrigins = configuredOrigins
            .Where(origin => !string.IsNullOrWhiteSpace(origin))
            .Select(origin => origin.Trim().TrimEnd('/'))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();

        if (allowedOrigins.Length == 0 && environment.IsDevelopment())
        {
            allowedOrigins = DevelopmentDefaultOrigins;
        }

        services.AddCors(options =>
        {
            options.AddPolicy(PolicyName, policy =>
            {
                if (allowedOrigins.Length == 0)
                {
                    // Deny cross-origin browser requests by default when unconfigured outside Development.
                    policy.SetIsOriginAllowed(_ => false);
                    return;
                }

                policy
                    .WithOrigins(allowedOrigins)
                    .WithMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
                    .AllowAnyHeader()
                    .AllowCredentials();
            });
        });

        return services;
    }
}
