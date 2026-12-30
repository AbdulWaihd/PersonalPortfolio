namespace Portfolio.Api.Common.Configuration;

/// <summary>
/// Resolves the PostgreSQL connection string from configuration/environment variables only.
/// Fails fast at startup if absent so credentials are never silently defaulted or committed.
/// </summary>
public static class ConnectionStringResolver
{
    public static string Resolve(IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection");
        if (!string.IsNullOrWhiteSpace(connectionString))
        {
            return connectionString;
        }

        var databaseUrl = configuration["DATABASE_URL"];
        if (!string.IsNullOrWhiteSpace(databaseUrl))
        {
            return databaseUrl;
        }

        throw new InvalidOperationException(
            "PostgreSQL connection string is not configured. Set ConnectionStrings__DefaultConnection or DATABASE_URL in environment variables or local .env.");
    }
}
