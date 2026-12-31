using Portfolio.Api.Modules.Contact.Application;

namespace Portfolio.Api.Modules.Contact.Infrastructure;

/// <summary>
/// Default v1 INotificationSender adapter that emits a structured, PII-free log entry.
/// Stateless and thread-safe, so registered as Singleton.
/// </summary>
public sealed class LogNotificationSender(ILogger<LogNotificationSender> logger) : INotificationSender
{
    public Task SendContactInquiryAlertAsync(
        ContactNotificationEvent notification,
        CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        logger.LogInformation(
            "Contact notification dispatched (stub): EventId={EventId} EventType={EventType} InquiryId={InquiryId} MessageLength={MessageLength} OccurredAt={OccurredAt}",
            notification.EventId,
            notification.EventType,
            notification.InquiryId,
            notification.MessageLength,
            notification.OccurredAt);

        return Task.CompletedTask;
    }
}
