using Portfolio.Api.Modules.Contact.Application;

namespace Portfolio.Api.Modules.Contact.Infrastructure;

/// <summary>Standalone ADR-001 adapter for deployments without the lab service.</summary>
public sealed class LogNotificationSender(ILogger<LogNotificationSender> logger) : INotificationSender
{
    public Task<NotificationResult> SendContactInquiryAlertAsync(
        ContactNotificationEvent notification,
        Guid correlationId,
        CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        logger.LogInformation("Contact notification dispatched (stub). EventId={EventId} CorrelationId={CorrelationId}",
            notification.EventId, correlationId);
        return Task.FromResult(NotificationResult.Delivered);
    }
}
