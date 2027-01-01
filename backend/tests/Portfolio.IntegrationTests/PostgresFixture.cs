using Microsoft.EntityFrameworkCore;
using Npgsql;
using Portfolio.Api.Common.Persistence;
using Testcontainers.PostgreSql;

namespace Portfolio.IntegrationTests;

[CollectionDefinition(nameof(PostgresFixture))]
public sealed class DatabaseCollection : ICollectionFixture<PostgresFixture>;

public sealed class PostgresFixture : IAsyncLifetime
{
    private readonly PostgreSqlContainer container = new PostgreSqlBuilder("postgres:16-alpine")
        .WithDatabase("portfolio_template")
        .WithPassword(Guid.NewGuid().ToString("N"))
        .Build();

    public async Task InitializeAsync()
    {
        await container.StartAsync();
        await using var template = new NpgsqlConnection(Connection("portfolio_template"));
        await template.OpenAsync();
        foreach (var file in new[] { "01_schema.sql", "02_seed.sql" })
        {
            var script = await File.ReadAllTextAsync(Path.Combine(AppContext.BaseDirectory, "sql", file));
            await using var command = new NpgsqlCommand(script, template);
            await command.ExecuteNonQueryAsync();
        }
    }

    // Only the container supplies connection details. Its disposal removes every clone.
    private string Connection(string database) => new NpgsqlConnectionStringBuilder(container.GetConnectionString())
    {
        Database = database,
        Pooling = false
    }.ConnectionString;

    public async Task<string> CloneAsync()
    {
        var name = $"test_{Guid.NewGuid():N}";
        await using var admin = new NpgsqlConnection(Connection("postgres"));
        await admin.OpenAsync();
        await using var command = new NpgsqlCommand($"CREATE DATABASE {name} TEMPLATE portfolio_template", admin);
        await command.ExecuteNonQueryAsync();
        return Connection(name);
    }

    public Task DisposeAsync() => container.DisposeAsync().AsTask();
}

[Collection(nameof(PostgresFixture))]
public abstract class DatabaseTest(PostgresFixture fixture) : IAsyncLifetime
{
    protected string Connection { get; private set; } = null!;
    protected PortfolioDbContext Db { get; private set; } = null!;

    public async Task InitializeAsync()
    {
        Connection = await fixture.CloneAsync();
        Db = new PortfolioDbContext(new DbContextOptionsBuilder<PortfolioDbContext>()
            .UseNpgsql(Connection).UseQueryTrackingBehavior(QueryTrackingBehavior.NoTracking).Options);
    }

    public Task DisposeAsync() => Db.DisposeAsync().AsTask();
}
