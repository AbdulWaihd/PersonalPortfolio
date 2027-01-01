extern alias receiver;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Portfolio.Api.Modules.Contact.Application;

namespace Portfolio.IntegrationTests;

internal sealed class Receipts : IDisposable
{
    public string Key { get; } = Guid.NewGuid().ToString("N");
    public string DirectoryPath { get; } = Directory.CreateTempSubdirectory("portfolio-receipts-").FullName;

    public SqliteConnection Connection() => new(new SqliteConnectionStringBuilder
    {
        DataSource = Path.Combine(DirectoryPath, "receipts.db"),
        DefaultTimeout = 1
    }.ToString());

    public List<Guid> Read()
    {
        using var connection = Connection();
        connection.Open();
        using var command = connection.CreateCommand();
        command.CommandText = "SELECT event_id FROM receipts";
        using var reader = command.ExecuteReader();
        var ids = new List<Guid>();
        while (reader.Read()) ids.Add(reader.GetGuid(0));
        return ids;
    }

    public void Dispose()
    {
        using var connection = Connection();
        SqliteConnection.ClearPool(connection);
        Directory.Delete(DirectoryPath, recursive: true);
    }
}

internal sealed class ReceiverFactory(Receipts store) : TestHost<receiver::Program>(new()
{
    ["INTERNAL_API_KEY"] = store.Key,
    ["RECEIPT_DIRECTORY"] = store.DirectoryPath
});

public sealed class ReceiverTests
{
    private const string Path = "/internal/v1/notifications";
    private const string KeyHeader = "X-Internal-Api-Key";
    private const string CorrelationHeader = "X-Correlation-Id";
    private readonly ContactNotificationEvent notification =
        new(Guid.NewGuid(), "ContactInquiryCreated", DateTimeOffset.UtcNow, "Private summary marker");

    [Theory]
    [InlineData("missing")]
    [InlineData("wrong")]
    [InlineData("repeated")]
    public async Task Key_is_required_exactly_once_before_body_binding(string mode)
    {
        using var store = new Receipts();
        await using var receiver = new ReceiverFactory(store);
        using var client = receiver.Client();
        if (mode == "wrong") client.DefaultRequestHeaders.Add(KeyHeader, Guid.NewGuid().ToString());
        if (mode == "repeated") client.DefaultRequestHeaders.Add(KeyHeader, new[] { store.Key, store.Key });

        var result = await client.PostAsync(Path, new StringContent("{", null, "application/json"));

        await Problem(result, 401);
        Assert.Empty(store.Read());
    }

    [Fact]
    public async Task Malformed_events_and_unsafe_correlation_ids_leave_no_receipts()
    {
        using var store = new Receipts();
        await using var receiver = new ReceiverFactory(store);
        using var client = receiver.Client();
        client.DefaultRequestHeaders.Add(KeyHeader, store.Key);

        await Problem(await client.PostAsJsonAsync(Path, notification), 400);
        client.DefaultRequestHeaders.Add(CorrelationHeader, "unsafe input");
        await Problem(await client.PostAsJsonAsync(Path, notification), 400);
        client.DefaultRequestHeaders.Remove(CorrelationHeader);
        client.DefaultRequestHeaders.Add(CorrelationHeader, "valid-id");
        await Problem(await client.PostAsync(Path, new StringContent("{", null, "application/json")), 400);
        foreach (var invalid in new[]
        {
            notification with { EventId = Guid.Empty }, notification with { EventType = "Other" },
            notification with { OccurredAt = default }, notification with { Summary = new string('x', 201) }
        })
            await Problem(await client.PostAsJsonAsync(Path, invalid), 400);
        Assert.Empty(store.Read());
    }

    [Fact]
    public async Task Receipt_store_failure_rejects_delivery_and_fails_readiness_only()
    {
        using var store = new Receipts();
        await using var receiver = new ReceiverFactory(store);
        using var client = receiver.Client();
        client.DefaultRequestHeaders.Add(KeyHeader, store.Key);
        client.DefaultRequestHeaders.Add(CorrelationHeader, "sample-id");
        using var connection = store.Connection();
        connection.Open();
        using var command = connection.CreateCommand();
        command.CommandText = "DROP TABLE receipts";
        command.ExecuteNonQuery();

        var error = await Problem(await client.PostAsJsonAsync(Path, notification), 503);

        Assert.Equal("Notification storage unavailable.", error.GetProperty("title").GetString());
        Assert.Equal(HttpStatusCode.ServiceUnavailable, (await client.GetAsync("/health/ready")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/health/live")).StatusCode);
    }

    [Fact]
    public async Task Concurrent_duplicates_and_receiver_restart_produce_one_durable_receipt()
    {
        using var store = new Receipts();
        var correlation = Guid.NewGuid().ToString();

        async Task Deliver(HttpClient client)
        {
            using var post = new HttpRequestMessage(HttpMethod.Post, Path) { Content = JsonContent.Create(notification) };
            post.Headers.Add(KeyHeader, store.Key);
            post.Headers.Add(CorrelationHeader, correlation);
            using var response = await client.SendAsync(post);
            Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
            Assert.Equal(correlation, Assert.Single(response.Headers.GetValues(CorrelationHeader)));
        }

        await using (var first = new ReceiverFactory(store))
        {
            using var client = first.Client();
            Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/health/live")).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/health/ready")).StatusCode);
            await Task.WhenAll(Enumerable.Range(0, 8).Select(_ => Deliver(client)));
            Assert.Equal(notification.EventId, Assert.Single(store.Read()));
            Assert.True(first.Logs.Contains(correlation));
            Assert.True(first.Logs.Contains("Duplicate notification ignored"));
            Assert.False(first.Logs.Contains(store.Key));
            Assert.False(first.Logs.Contains(notification.Summary));
        }

        await using var second = new ReceiverFactory(store);
        using var restarted = second.Client();
        await Deliver(restarted);
        Assert.True(second.Logs.Contains("Duplicate notification ignored"));
        Assert.Equal(notification.EventId, Assert.Single(store.Read()));
    }
}

public sealed class DeliveryTests(PostgresFixture postgres) : DatabaseTest(postgres)
{
    [Fact]
    public async Task Lost_acknowledgment_replays_same_redacted_payload_across_api_restart()
    {
        using var store = new Receipts();
        await using var receiver = new ReceiverFactory(store);
        using var server = new HttpMessageInvoker(receiver.Server.CreateHandler());
        var correlation = Guid.NewGuid();
        var captured = new List<string>();

        TestTransport Transport() => new(async (request, token) =>
        {
            Assert.Equal(correlation.ToString(), Assert.Single(request.Headers.GetValues("X-Correlation-Id")));
            captured.Add(await request.Content!.ReadAsStringAsync(token));
            var response = await server.SendAsync(request, token);
            Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
            if (captured.Count == 1)
            {
                response.Dispose();
                throw new HttpRequestException("Lost acknowledgment");
            }
            return response;
        });

        Guid eventId;
        await using (var first = new ApiFactory(Connection, key: store.Key, transport: Transport))
        {
            using var client = first.Client();
            await SubmitAsync(client, correlation);
            Assert.True(await first.ProcessAsync());
            var row = await Db.OutboxEvents.SingleAsync();
            eventId = row.Id;
            Assert.Equal("pending", row.Status);
            Assert.Equal(1, row.Attempts);
            Assert.Equal(eventId, Assert.Single(store.Read()));
            Assert.True(first.Logs.Contains(correlation.ToString()));
            Assert.True(receiver.Logs.Contains(correlation.ToString()));
            foreach (var marker in new[] { Inquiry.Name!, Inquiry.Email!, Inquiry.Message!, store.Key })
            {
                Assert.False(first.Logs.Contains(marker));
                Assert.False(receiver.Logs.Contains(marker));
            }
        }

        await Db.Database.ExecuteSqlRawAsync("UPDATE outbox_events SET next_retry_at = now()");
        await using var restarted = new ApiFactory(Connection, key: store.Key, transport: Transport);
        Assert.True(await restarted.ProcessAsync());
        var completed = await Db.OutboxEvents.SingleAsync();

        Assert.Equal(("processed", 2, eventId), (completed.Status, completed.Attempts, completed.Id));
        Assert.NotNull(completed.ProcessedAt);
        Assert.Equal(2, captured.Count);
        Assert.Equal(captured[0], captured[1]);
        Assert.Equal(eventId, Assert.Single(store.Read()));
        Assert.True(receiver.Logs.Contains("Duplicate notification ignored"));
        var body = JsonSerializer.Deserialize<JsonElement>(captured[0]);
        Assert.Equal(["eventId", "eventType", "occurredAt", "summary"], body.EnumerateObject().Select(p => p.Name).Order());
        Assert.Equal(eventId, body.GetProperty("eventId").GetGuid());
        Assert.Equal(completed.CreatedAt, body.GetProperty("occurredAt").GetDateTimeOffset());
        Assert.Equal("ContactInquiryCreated", body.GetProperty("eventType").GetString());
        Assert.Equal("New inquiry received (redacted preview)", body.GetProperty("summary").GetString());
    }

    [Fact]
    public async Task Wrong_key_stops_after_one_attempt_and_operator_replay_recovers_same_event()
    {
        using var store = new Receipts();
        await using var receiver = new ReceiverFactory(store);
        await using var wrong = new ApiFactory(Connection, transport: receiver.Server.CreateHandler);
        using var client = wrong.Client();
        await SubmitAsync(client);

        Assert.True(await wrong.ProcessAsync());
        var failed = await Db.OutboxEvents.SingleAsync();
        Assert.Equal(("failed", 1), (failed.Status, failed.Attempts));
        Assert.Null(failed.ProcessedAt);
        Assert.Empty(store.Read());
        Assert.True(wrong.Logs.Contains("HTTP 401"));

        // Exercise the documented recovery operation, including the failed-state guard.
        Assert.Equal(1, await Db.Database.ExecuteSqlAsync($"""
            UPDATE outbox_events SET status='pending', attempts=0, next_retry_at=now()
            WHERE id={failed.Id} AND status='failed' AND processed_at IS NULL
            """));
        await using var fixedApi = new ApiFactory(Connection, key: store.Key, transport: receiver.Server.CreateHandler);
        Assert.True(await fixedApi.ProcessAsync());
        Assert.Equal("processed", (await Db.OutboxEvents.SingleAsync()).Status);
        Assert.Equal(failed.Id, Assert.Single(store.Read()));
    }
}
