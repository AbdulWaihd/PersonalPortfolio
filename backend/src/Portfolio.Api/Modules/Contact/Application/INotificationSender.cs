namespace Portfolio.Api.Modules.Contact.Application;

/// <summary>
/// Redacted domain event payload for contact inquiry notifications.
/// Intentionally omits sender name, email, and message body to avoid leaking PII into logs.
/// </summary>
public sealed record ContactNotificationEvent(
    Guid EventId,
    string EventType,
    DateTimeOffset OccurredAt,
    Guid InquiryId,
    int MessageLength);

/// <summary>
/// Outbound notification port (DIP / Strategy / OCP).
/// Feature 03 registers LogNotificationSender; Feature 07 swaps in an HTTP/outbox adapter
/// for Notification.Service without modifying ContactService.
/// </summary>
public interface INotificationSender
{
    Task SendContactInquiryAlertAsync(
        ContactNotificationEvent notification,
        CancellationToken cancellationToken);
}
