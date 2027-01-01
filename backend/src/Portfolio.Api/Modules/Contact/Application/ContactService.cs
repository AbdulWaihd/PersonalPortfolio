using System.Net.Mail;
using Portfolio.Api.Common.Persistence;
using Portfolio.Api.Modules.Contact.Domain;
using Portfolio.Api.Modules.Settings.Application;

namespace Portfolio.Api.Modules.Contact.Application;

/// <summary>
/// Handles public contact inquiry submissions.
/// Depends on Settings via ISettingsQueries (module boundary) and outbound alerts via
/// INotificationSender (DIP port for Feature 07 microservice swap).
/// </summary>
public sealed class ContactService(
    PortfolioDbContext dbContext,
    ISettingsQueries settingsQueries,
    INotificationSender notificationSender,
    ILogger<ContactService> logger) : IContactService
{
    public const string InquiryCreatedEventType = "ContactInquiryCreated";

    public async Task<ContactSubmissionOutcome> SubmitInquiryAsync(
        SubmitContactRequest request,
        CancellationToken cancellationToken)
    {
        // Fail closed: guard server-side before accepting or persisting any submission.
        var settings = await settingsQueries.GetPublicSettingsAsync(cancellationToken);
        if (settings is null)
        {
            return new ContactSubmissionOutcome.SettingsUnavailable();
        }

        if (!settings.ContactFormEnabled)
        {
            return new ContactSubmissionOutcome.FormDisabled();
        }

        var (normalizedName, normalizedEmail, normalizedMessage, errors) = Validate(request);
        if (errors.Count > 0)
        {
            return new ContactSubmissionOutcome.ValidationFailed(errors);
        }

        var now = DateTimeOffset.UtcNow;
        var inquiry = new ContactInquiry
        {
            SenderName = normalizedName,
            SenderEmail = normalizedEmail,
            Message = normalizedMessage,
            Status = ContactInquiry.StatusNew,
            CreatedAt = now
        };

        dbContext.ContactInquiries.Add(inquiry);
        await dbContext.SaveChangesAsync(cancellationToken);

        var notification = new ContactNotificationEvent(
            EventId: Guid.NewGuid(),
            EventType: InquiryCreatedEventType,
            OccurredAt: now,
            InquiryId: inquiry.Id,
            MessageLength: inquiry.Message.Length);

        // Post-commit side-effect isolation: never roll back or return 500 for an already-persisted
        // inquiry if a downstream alert adapter fails. Feature 07 moves this to outbox_events
        // inside the same DB transaction for guaranteed at-least-once delivery.
        try
        {
            await notificationSender.SendContactInquiryAlertAsync(notification, cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException || !cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning(
                ex,
                "Post-commit contact notification failed: EventId={EventId} InquiryId={InquiryId}",
                notification.EventId,
                notification.InquiryId);
        }

        return new ContactSubmissionOutcome.Created(
            new ContactInquiryCreatedDto(inquiry.Id, inquiry.Status, inquiry.CreatedAt));
    }

    private static (string Name, string Email, string Message, Dictionary<string, string[]> Errors) Validate(
        SubmitContactRequest request)
    {
        var errors = new Dictionary<string, string[]>(StringComparer.Ordinal);

        var name = request.Name?.Trim() ?? string.Empty;
        if (name.Length is < ContactInquiry.SenderNameMinLength or > ContactInquiry.SenderNameMaxLength)
        {
            errors["name"] =
            [
                $"Name must be between {ContactInquiry.SenderNameMinLength} and {ContactInquiry.SenderNameMaxLength} characters."
            ];
        }
        else if (ContainsControlChar(name))
        {
            errors["name"] = ["Name cannot contain control characters or line breaks."];
        }

        var email = request.Email?.Trim() ?? string.Empty;
        if (email.Length is < ContactInquiry.SenderEmailMinLength or > ContactInquiry.SenderEmailMaxLength
            || !IsValidEmail(email))
        {
            errors["email"] = ["A valid email address is required."];
        }

        var message = request.Message?.Trim() ?? string.Empty;
        if (message.Length is < ContactInquiry.MessageMinLength or > ContactInquiry.MessageMaxLength)
        {
            errors["message"] =
            [
                $"Message must be between {ContactInquiry.MessageMinLength} and {ContactInquiry.MessageMaxLength} characters."
            ];
        }
        else if (ContainsDisallowedMessageControlChar(message))
        {
            errors["message"] = ["Message contains invalid control characters."];
        }

        return (name, email, message, errors);
    }

    private static bool IsValidEmail(string email)
    {
        if (email.Any(c => char.IsWhiteSpace(c) || char.IsControl(c)))
        {
            return false;
        }

        if (!MailAddress.TryCreate(email, out var parsed)
            || !string.Equals(parsed.Address, email, StringComparison.Ordinal))
        {
            return false;
        }

        var host = parsed.Host;
        var dotIndex = host.IndexOf('.');
        return dotIndex > 0
            && dotIndex < host.Length - 1
            && !host.EndsWith('.')
            && !host.Contains("..", StringComparison.Ordinal);
    }

    private static bool ContainsControlChar(string value)
        => value.Any(char.IsControl);

    private static bool ContainsDisallowedMessageControlChar(string value)
        => value.Any(c => char.IsControl(c) && c is not ('\r' or '\n' or '\t'));
}
