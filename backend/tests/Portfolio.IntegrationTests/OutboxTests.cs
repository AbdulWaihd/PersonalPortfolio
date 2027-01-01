using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Portfolio.Api.Modules.Contact.Application;
using Portfolio.Api.Modules.Contact.Infrastructure;

namespace Portfolio.IntegrationTests;

public sealed class OutboxTests(PostgresFixture postgres) : DatabaseTest(postgres)
{
    [Fact]
    public async Task Contact_commits_normalized_inquiry_and_only_private_event_metadata_together()
    {
        await using var api = new ApiFactory(Connection);
        using var client = api.Client();
        var correlation = Guid.NewGuid();
        client.DefaultRequestHeaders.Add("X-Correlation-Id", correlation.ToString());
        var request = new SubmitContactRequest($" {Inquiry.Name} ", $" {Inquiry.Email} ", $" {Inquiry.Message} ");

        var response = await client.PostAsJsonAsync("/api/v1/contact", request);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var receipt = await response.Content.ReadFromJsonAsync<ContactInquiryCreatedDto>();
        var row = await Db.ContactInquiries.SingleAsync();
        Assert.Equal(receipt!.Id, row.Id);
        Assert.Equal(Inquiry, new(row.SenderName, row.SenderEmail, row.Message));
        var entry = await Db.OutboxEvents.SingleAsync();
        Assert.NotEqual(row.Id, entry.Id);
        Assert.Equal(row.CreatedAt, entry.CreatedAt);
        Assert.Equal(("ContactInquiryCreated", "pending", 0), (entry.EventType, entry.Status, entry.Attempts));
        var data = JsonSerializer.Deserialize<JsonElement>(entry.Payload);
        Assert.Equal(["channel", "correlationId", "inquiryId"], data.EnumerateObject().Select(p => p.Name).Order());
        Assert.Equal(row.Id, data.GetProperty("inquiryId").GetGuid());
        Assert.Equal(correlation, data.GetProperty("correlationId").GetGuid());
        Assert.Equal("http", data.GetProperty("channel").GetString());
    }

    [Fact]
    public async Task Failed_outbox_insert_rolls_back_inquiry_and_redacts_database_error()
    {
        await Db.Database.ExecuteSqlRawAsync("ALTER TABLE outbox_events ADD CONSTRAINT reject_test CHECK (false)");
        await using var api = new ApiFactory(Connection);
        using var client = api.Client();

        var problem = await Problem(await client.PostAsJsonAsync("/api/v1/contact", Inquiry), 500);

        Assert.True(api.Logs.Contains("reject_test"));
        Assert.DoesNotContain("reject_test", problem.GetRawText());
        Assert.Empty(await Db.ContactInquiries.ToListAsync());
        Assert.Empty(await Db.OutboxEvents.ToListAsync());
    }

    [Fact]
    public async Task Unavailable_service_does_not_block_submissions_and_stops_at_three_posts()
    {
        var calls = 0;
        await using var api = new ApiFactory(Connection, transport: () => new TestTransport((_, _) =>
        {
            calls++;
            throw new HttpRequestException();
        }));
        using var client = api.Client();
        await SubmitAsync(client);
        Assert.Equal(0, calls);

        for (var attempt = 1; attempt <= 3; attempt++)
        {
            Assert.True(await api.ProcessAsync());
            var row = await Db.OutboxEvents.SingleAsync();
            Assert.Equal(attempt, row.Attempts);
            Assert.Null(row.ProcessedAt);
            if (attempt == 3)
            {
                Assert.Equal("failed", row.Status);
                break;
            }

            Assert.Equal("pending", row.Status);
            // Make the due time explicit. Exact backoff intervals are tested with a fixed clock.
            await Db.Database.ExecuteSqlRawAsync("UPDATE outbox_events SET next_retry_at=now()+interval '1 day'");
            Assert.False(await api.ProcessAsync());
            await MakeDue();
        }
        await MakeDue();
        Assert.False(await api.ProcessAsync());
        Assert.Equal(3, calls);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/health/ready")).StatusCode);
        Assert.Single(await Db.ContactInquiries.ToListAsync());
    }

    [Fact]
    public async Task Production_http_timeout_cancels_a_stalled_transport_and_schedules_retry()
    {
        await using var api = new ApiFactory(Connection, transport: () => new TestTransport(async (_, token) =>
        {
            await Task.Delay(Timeout.InfiniteTimeSpan, token);
            throw new InvalidOperationException("Expected cancellation");
        }));
        using var client = api.Client();
        await SubmitAsync(client);
        using var configured = api.Services.GetRequiredService<IHttpClientFactory>().CreateClient(nameof(INotificationSender));
        Assert.Equal(TimeSpan.FromSeconds(3), configured.Timeout);

        Assert.True(await api.ProcessAsync().WaitAsync(TimeSpan.FromSeconds(15)));

        var row = await Db.OutboxEvents.SingleAsync();
        Assert.Equal(("pending", 1), (row.Status, row.Attempts));
        Assert.True(api.Logs.Contains("Failure=timeout"));
    }

    [Fact]
    public async Task Invalid_payload_fails_without_network_access()
    {
        await using var api = new ApiFactory(Connection);
        using var client = api.Client();
        await SubmitAsync(client);
        await Db.Database.ExecuteSqlRawAsync("UPDATE outbox_events SET payload=payload-'inquiryId'");

        Assert.True(await api.ProcessAsync());

        Assert.Equal("failed", (await Db.OutboxEvents.SingleAsync()).Status);
        Assert.True(api.Logs.Contains("invalid payload"));
    }

    [Fact]
    public async Task Log_worker_only_acknowledges_log_channel_and_honors_preclaim_cancellation()
    {
        await using var http = new ApiFactory(Connection);
        await using var log = new ApiFactory(Connection, logOnly: true);
        using var httpClient = http.Client();
        using var logClient = log.Client();
        await SubmitAsync(httpClient);
        var httpId = (await Db.OutboxEvents.SingleAsync()).Id;
        await SubmitAsync(logClient);

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => log.ProcessAsync(new CancellationToken(true)));
        Assert.All(await Db.OutboxEvents.ToListAsync(), entry => Assert.Equal(0, entry.Attempts));
        Assert.True(await log.ProcessAsync());
        Assert.False(await log.ProcessAsync());

        var entries = await Db.OutboxEvents.ToListAsync();
        Assert.Equal("pending", entries.Single(e => e.Id == httpId).Status);
        Assert.Equal("processed", entries.Single(e => e.Id != httpId).Status);
    }

    [Fact]
    public async Task Expired_final_lease_is_terminal_without_a_fourth_post()
    {
        await using var api = new ApiFactory(Connection);
        using var client = api.Client();
        await SubmitAsync(client);
        await Db.Database.ExecuteSqlRawAsync("UPDATE outbox_events SET status='processing', attempts=3, next_retry_at=now()");

        Assert.True(await api.ProcessAsync());
        Assert.False(await api.ProcessAsync());

        var row = await Db.OutboxEvents.SingleAsync();
        Assert.Equal(("failed", 3), (row.Status, row.Attempts));
        Assert.Null(row.ProcessedAt);
    }

    private Task MakeDue() => Db.Database.ExecuteSqlRawAsync("UPDATE outbox_events SET next_retry_at=now()");

    // Await a real in-flight claim instead of guessing when a worker will reach the transport.
    private sealed class PausedDelivery
    {
        private readonly TaskCompletionSource<Guid> started = new(TaskCreationOptions.RunContinuationsAsynchronously);
        private readonly TaskCompletionSource<HttpStatusCode> release = new(TaskCreationOptions.RunContinuationsAsynchronously);
        public Task<Guid> Started => started.Task.WaitAsync(TimeSpan.FromSeconds(15));
        public void Reply(HttpStatusCode status) => release.SetResult(status);

        public HttpMessageHandler Handler() => new TestTransport(async (request, token) =>
        {
            var message = await request.Content!.ReadFromJsonAsync<ContactNotificationEvent>(token);
            started.SetResult(message!.EventId);
            return new HttpResponseMessage(await release.Task.WaitAsync(token));
        });
    }

    [Fact]
    public async Task Concurrent_workers_reserve_distinct_events_while_both_posts_are_in_flight()
    {
        var first = new PausedDelivery();
        var second = new PausedDelivery();
        await using var a = new ApiFactory(Connection, transport: first.Handler);
        await using var b = new ApiFactory(Connection, transport: second.Handler);
        using var client = a.Client();
        await SubmitAsync(client);
        await SubmitAsync(client);

        var workA = a.ProcessAsync();
        var workB = b.ProcessAsync();
        var ids = await Task.WhenAll(first.Started, second.Started);
        first.Reply(HttpStatusCode.NoContent);
        second.Reply(HttpStatusCode.NoContent);

        Assert.All(await Task.WhenAll(workA, workB), success => Assert.True(success));
        Assert.NotEqual(ids[0], ids[1]);
        var rows = await Db.OutboxEvents.ToListAsync();
        Assert.Equal(ids.Order(), rows.Select(e => e.Id).Order());
        Assert.All(rows, row => Assert.Equal(("processed", 1), (row.Status, row.Attempts)));
    }

    [Fact]
    public async Task Expired_lease_is_reclaimed_and_late_failure_cannot_overwrite_success()
    {
        var paused = new PausedDelivery();
        await using var slow = new ApiFactory(Connection, transport: paused.Handler);
        await using var fresh = new ApiFactory(Connection, transport: () =>
            new TestTransport((_, _) => Task.FromResult(new HttpResponseMessage(HttpStatusCode.NoContent))));
        using var client = slow.Client();
        await SubmitAsync(client);
        using var other = fresh.Client();

        var stale = slow.ProcessAsync();
        var id = await paused.Started;
        Assert.False(await fresh.ProcessAsync());
        await MakeDue();
        Assert.True(await fresh.ProcessAsync());
        paused.Reply(HttpStatusCode.ServiceUnavailable);
        Assert.True(await stale);

        var row = await Db.OutboxEvents.SingleAsync();
        Assert.Equal((id, "processed", 2), (row.Id, row.Status, row.Attempts));
        Assert.NotNull(row.ProcessedAt);
        Assert.True(slow.Logs.Contains("Delivery lease lost"));
    }

    [Fact]
    public async Task Worker_survives_a_failed_database_poll_and_resumes_delivery()
    {
        await using var producer = new ApiFactory(Connection, logOnly: true);
        using var client = producer.Client();
        await SubmitAsync(client);
        await Db.Database.ExecuteSqlRawAsync("ALTER TABLE outbox_events RENAME TO unavailable");

        await using var worker = new ApiFactory(Connection, logOnly: true, runWorker: true);
        using var host = worker.Client();
        await worker.Logs.WaitForAsync("Outbox processing interrupted");
        await Db.Database.ExecuteSqlRawAsync("ALTER TABLE unavailable RENAME TO outbox_events");
        await worker.Logs.WaitForAsync("Notification processed");

        var row = await Db.OutboxEvents.SingleAsync();
        Assert.Equal(("processed", 1), (row.Status, row.Attempts));
    }

    [Fact]
    public async Task Worker_skips_a_locked_row_and_returns_to_it_after_release()
    {
        await using var api = new ApiFactory(Connection, logOnly: true);
        using var client = api.Client();
        await SubmitAsync(client);
        await SubmitAsync(client);

        await using var transaction = await Db.Database.BeginTransactionAsync();
        var locked = (await Db.OutboxEvents.FromSqlRaw(
            "SELECT * FROM outbox_events ORDER BY next_retry_at, id LIMIT 1 FOR UPDATE").ToListAsync()).Single();
        Assert.True(await api.ProcessAsync().WaitAsync(TimeSpan.FromSeconds(10)));
        var rows = await Db.OutboxEvents.ToListAsync();
        Assert.Equal("pending", rows.Single(r => r.Id == locked.Id).Status);
        Assert.Equal("processed", rows.Single(r => r.Id != locked.Id).Status);
        await transaction.CommitAsync();

        Assert.True(await api.ProcessAsync());
        Assert.All(await Db.OutboxEvents.ToListAsync(), row => Assert.Equal("processed", row.Status));
    }

    [Fact]
    public async Task Hosted_worker_drains_current_attempt_on_shutdown_without_claiming_next_row()
    {
        await using var producer = new ApiFactory(Connection);
        using var client = producer.Client();
        await SubmitAsync(client);
        await SubmitAsync(client);

        var paused = new PausedDelivery();
        await using var api = new ApiFactory(Connection, transport: paused.Handler, runWorker: true);
        var worker = api.Services.GetServices<IHostedService>().OfType<ContactOutboxWorker>().Single();
        var id = await paused.Started;
        var stopping = worker.StopAsync(CancellationToken.None);
        paused.Reply(HttpStatusCode.ServiceUnavailable);
        await stopping.WaitAsync(TimeSpan.FromSeconds(15));

        var rows = await Db.OutboxEvents.ToListAsync();
        Assert.All(rows, row => Assert.Equal("pending", row.Status));
        Assert.Equal(1, rows.Single(r => r.Id == id).Attempts);
        Assert.Equal(0, rows.Single(r => r.Id != id).Attempts);
    }
}
