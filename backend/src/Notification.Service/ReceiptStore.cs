using Microsoft.Data.Sqlite;
using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace Notification.Service;

/// <summary>Service-owned idempotency records. Each call opens its own pooled connection.</summary>
internal sealed class ReceiptStore : IHealthCheck
{
    private readonly string connectionString;

    public ReceiptStore(string directory)
    {
        Directory.CreateDirectory(directory);
        connectionString = new SqliteConnectionStringBuilder
        {
            DataSource = Path.Combine(directory, "receipts.db"),
            DefaultTimeout = 1
        }.ToString();

        using var connection = Open();
        using var command = connection.CreateCommand();
        command.CommandText = """
            CREATE TABLE IF NOT EXISTS receipts (
                event_id TEXT PRIMARY KEY NOT NULL,
                received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
            """;
        command.ExecuteNonQuery();
    }

    public bool TryAccept(Guid eventId)
    {
        using var connection = Open();
        using var command = connection.CreateCommand();
        // The unique constraint arbitrates concurrent callers in one atomic statement.
        command.CommandText = "INSERT INTO receipts (event_id) VALUES ($id) ON CONFLICT (event_id) DO NOTHING";
        command.Parameters.AddWithValue("$id", eventId.ToString());
        return command.ExecuteNonQuery() == 1;
    }

    public Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        using var connection = Open();
        using var command = connection.CreateCommand();
        // Exercise the write path without changing a receipt.
        command.CommandText = "UPDATE receipts SET received_at = CURRENT_TIMESTAMP WHERE 0";
        command.ExecuteNonQuery();
        return Task.FromResult(HealthCheckResult.Healthy());
    }

    private SqliteConnection Open()
    {
        var connection = new SqliteConnection(connectionString);
        connection.Open();
        return connection;
    }
}
