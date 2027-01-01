using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Portfolio.Api.Common.Outbox;
using Portfolio.Api.Common.Persistence;
using Portfolio.Api.Modules.Contact.Application;

namespace Portfolio.Api.Modules.Contact.Infrastructure;

public sealed class ContactOutboxProcessor(
    PortfolioDbContext db,
    INotificationSender sender,
    NotificationChannel channel,
    ILogger<ContactOutboxProcessor> logger)
{
    private const int MaxAttempts = 3;

    public async Task<bool> ProcessNextAsync(CancellationToken stoppingToken)
    {
        var entry = await ClaimAsync(stoppingToken);
        if (entry is null) return false;

        if (entry.Status == OutboxEvent.Failed)
        {
            logger.LogError("Final delivery lease expired. EventId={EventId} Attempts={Attempts}",
                entry.Id, entry.Attempts);
            return true;
        }

        // Stop claiming on shutdown, but allow this bounded HTTP attempt and its DB update to finish.
        using var drain = new CancellationTokenSource(TimeSpan.FromSeconds(8));
        var correlationId = entry.Id;
        NotificationResult result;
        try
        {
            var data = JsonSerializer.Deserialize<ContactEventData>(entry.Payload, JsonSerializerOptions.Web);
            if (data is null || data.CorrelationId == Guid.Empty || data.InquiryId == Guid.Empty)
            {
                throw new JsonException();
            }

            correlationId = data.CorrelationId;
            var notification = new ContactNotificationEvent(
                entry.Id, entry.EventType, entry.CreatedAt, "New inquiry received (redacted preview)");
            result = await sender.SendContactInquiryAlertAsync(notification, correlationId, drain.Token);
        }
        catch (JsonException)
        {
            result = new NotificationResult("invalid payload");
        }

        ApplyResult(entry, result, DateTimeOffset.UtcNow);

        try
        {
            await db.SaveChangesAsync(drain.Token);
        }
        catch (DbUpdateConcurrencyException)
        {
            logger.LogWarning("Delivery lease lost. EventId={EventId} CorrelationId={CorrelationId}",
                entry.Id, correlationId);
            return true;
        }

        var level = entry.Status switch
        {
            OutboxEvent.Processed => LogLevel.Information,
            OutboxEvent.Pending => LogLevel.Warning,
            _ => LogLevel.Error
        };
        logger.Log(level,
            "Notification {Status}. EventId={EventId} CorrelationId={CorrelationId} Attempt={Attempt} Failure={Failure} RetryAt={RetryAt}",
            entry.Status, entry.Id, correlationId, entry.Attempts, result.Failure,
            entry.Status == OutboxEvent.Pending ? entry.NextRetryAt : null);
        return true;
    }

    internal static void ApplyResult(OutboxEvent entry, NotificationResult result, DateTimeOffset now)
    {
        if (result.Failure is null)
        {
            entry.Status = OutboxEvent.Processed;
            entry.ProcessedAt = now;
        }
        else if (entry.Attempts >= MaxAttempts || !result.CanRetry)
        {
            entry.Status = OutboxEvent.Failed;
        }
        else
        {
            entry.Status = OutboxEvent.Pending;
            entry.NextRetryAt = now.AddSeconds(5 * Math.Pow(2, entry.Attempts - 1));
        }
    }

    private async Task<OutboxEvent?> ClaimAsync(CancellationToken cancellationToken)
    {
        // One atomic statement reserves one attempt. No DB locks are held across HTTP.
        // next_retry_at doubles as the lease deadline while processing. A crashed third
        // attempt becomes terminal when its lease expires, without making a fourth call.
        var entries = await db.OutboxEvents.FromSql($"""
            WITH candidate AS (
                SELECT id FROM outbox_events
                WHERE event_type = {ContactService.InquiryCreatedEventType}
                  AND payload->>'channel' = {channel.Name}
                  AND status IN ('pending', 'processing')
                  AND next_retry_at <= now()
                ORDER BY next_retry_at, id
                LIMIT 1 FOR UPDATE SKIP LOCKED
            )
            UPDATE outbox_events AS e
            SET status = CASE WHEN attempts >= {MaxAttempts} THEN 'failed' ELSE 'processing' END,
                attempts = LEAST(attempts + 1, {MaxAttempts}),
                next_retry_at = now() + interval '30 seconds'
            FROM candidate
            WHERE e.id = candidate.id
            RETURNING e.*
            """).ToListAsync(cancellationToken);

        return entries.SingleOrDefault();
    }
}
