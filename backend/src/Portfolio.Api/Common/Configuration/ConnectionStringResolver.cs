using Npgsql;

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

        var postgresHost = configuration["POSTGRES_HOST"];
        if (!string.IsNullOrWhiteSpace(postgresHost))
        {
            return new NpgsqlConnectionStringBuilder
            {
                Host = postgresHost,
                Database = GetRequiredSetting(configuration, "POSTGRES_DB"),
                Username = GetRequiredSetting(configuration, "POSTGRES_USER"),
                Password = GetRequiredSetting(configuration, "POSTGRES_PASSWORD")
            }.ConnectionString;
        }

        throw new InvalidOperationException(
            "PostgreSQL connection string is not configured. Set ConnectionStrings__DefaultConnection or DATABASE_URL, or supply POSTGRES_HOST with the PostgreSQL credentials.");
    }

    private static string GetRequiredSetting(IConfiguration configuration, string key)
    {
        var value = configuration[key];
        return !string.IsNullOrEmpty(value)
            ? value
            : throw new InvalidOperationException($"Required PostgreSQL setting '{key}' is missing.");
    }
}
