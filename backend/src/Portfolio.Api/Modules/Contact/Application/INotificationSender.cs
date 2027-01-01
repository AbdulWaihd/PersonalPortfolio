namespace Portfolio.Api.Modules.Contact.Application;

// A host running the log adapter must never acknowledge pending HTTP notifications.
public sealed record NotificationChannel(string Name);

// Private outbox metadata. Neither the inquiry ID nor the sender's details go on the wire.
internal sealed record ContactEventData(Guid InquiryId, Guid CorrelationId, string Channel);

public sealed record ContactNotificationEvent(
    Guid EventId,
    string EventType,
    DateTimeOffset OccurredAt,
    string Summary);

public sealed record NotificationResult(string? Failure, bool CanRetry = false)
{
    public static readonly NotificationResult Delivered = new(Failure: null);
}

/// <summary>One attempt. The outbox owns retry scheduling for every adapter.</summary>
public interface INotificationSender
{
    Task<NotificationResult> SendContactInquiryAlertAsync(
        ContactNotificationEvent notification,
        Guid correlationId,
        CancellationToken cancellationToken);
}
