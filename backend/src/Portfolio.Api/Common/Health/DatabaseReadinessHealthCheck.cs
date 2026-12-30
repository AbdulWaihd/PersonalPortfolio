using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Portfolio.Api.Common.Persistence;

namespace Portfolio.Api.Common.Health;

/// <summary>
/// Verifies PostgreSQL can accept a connection and execute a trivial query (SELECT 1).
/// Used exclusively by /health/ready — never by /health/live.
/// </summary>
public sealed class DatabaseReadinessHealthCheck(
    PortfolioDbContext dbContext,
    ILogger<DatabaseReadinessHealthCheck> logger) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(
        HealthCheckContext context,
        CancellationToken cancellationToken = default)
    {
        try
        {
            await dbContext.Database.ExecuteSqlRawAsync("SELECT 1", cancellationToken);
            return HealthCheckResult.Healthy("PostgreSQL connection is ready.");
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex, "Database readiness check failed.");
            return HealthCheckResult.Unhealthy("PostgreSQL is unreachable.", ex);
        }
    }
}
