using System.Net;
using Microsoft.Extensions.Logging.Abstractions;
using Portfolio.Api.Common.Outbox;
using Portfolio.Api.Modules.Contact.Application;
using Portfolio.Api.Modules.Contact.Infrastructure;

namespace Portfolio.UnitTests;

public sealed class NotificationTests
{
    private static readonly DateTimeOffset Now = DateTimeOffset.UnixEpoch.AddDays(1);
    private static readonly ContactNotificationEvent Notification =
        new(Guid.NewGuid(), ContactService.InquiryCreatedEventType, Now, "New inquiry");

    private static OutboxEvent Claimed(int attempt) => new()
    {
        EventType = ContactService.InquiryCreatedEventType,
        CreatedAt = DateTimeOffset.UnixEpoch,
        Payload = "{}",
        Status = OutboxEvent.Processing,
        Attempts = attempt
    };

    [Theory]
    [InlineData(1, 5)]
    [InlineData(2, 10)]
    public void Transient_error_schedules_exponential_delay_from_completion(int attempt, int seconds)
    {
        var entry = Claimed(attempt);
        ContactOutboxProcessor.ApplyResult(entry, new("connection", CanRetry: true), Now);
        Assert.Equal(OutboxEvent.Pending, entry.Status);
        Assert.Equal(Now.AddSeconds(seconds), entry.NextRetryAt);
        Assert.Null(entry.ProcessedAt);
    }

    [Theory]
    [InlineData(1, false)]
    [InlineData(3, true)]
    public void Permanent_error_or_exhausted_budget_is_terminal(int attempt, bool retry)
    {
        var entry = Claimed(attempt);
        ContactOutboxProcessor.ApplyResult(entry, new("error", retry), Now);
        Assert.Equal(OutboxEvent.Failed, entry.Status);
        Assert.Null(entry.ProcessedAt);
    }

    [Fact]
    public void Success_on_last_attempt_still_records_completion()
    {
        var entry = Claimed(3);
        ContactOutboxProcessor.ApplyResult(entry, NotificationResult.Delivered, Now);
        Assert.Equal(OutboxEvent.Processed, entry.Status);
        Assert.Equal(Now, entry.ProcessedAt);
    }

    private sealed class Stub(Func<HttpResponseMessage> reply) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken token)
        {
            token.ThrowIfCancellationRequested();
            return Task.FromResult(reply());
        }
    }

    private static async Task<NotificationResult> Send(Func<HttpResponseMessage> reply, CancellationToken token = default)
    {
        using var client = new HttpClient(new Stub(reply)) { BaseAddress = new Uri("https://receiver.invalid") };
        return await new HttpNotificationSender(client).SendContactInquiryAlertAsync(Notification, Guid.NewGuid(), token);
    }

    [Theory]
    [InlineData(204, false)]
    [InlineData(302, false)]
    [InlineData(400, false)]
    [InlineData(401, false)]
    [InlineData(408, true)]
    [InlineData(429, true)]
    [InlineData(500, true)]
    [InlineData(503, true)]
    public async Task Http_status_controls_retry_policy(int status, bool retry)
    {
        var result = await Send(() => new HttpResponseMessage((HttpStatusCode)status));
        Assert.Equal(status == 204 ? null : $"HTTP {status}", result.Failure);
        Assert.Equal(retry, result.CanRetry);
    }

    [Fact]
    public async Task Transport_failures_are_retryable_without_exception_details()
    {
        Assert.Equal(new NotificationResult("connection", true), await Send(() => throw new HttpRequestException()));
        Assert.Equal(new NotificationResult("timeout", true), await Send(() => throw new TaskCanceledException()));
    }

    [Fact]
    public async Task Caller_cancellation_propagates_from_both_adapters()
    {
        var cancelled = new CancellationToken(true);
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => Send(() => new(), cancelled));
        var log = new LogNotificationSender(NullLogger<LogNotificationSender>.Instance);
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() =>
            log.SendContactInquiryAlertAsync(Notification, Guid.NewGuid(), cancelled));
    }
}
