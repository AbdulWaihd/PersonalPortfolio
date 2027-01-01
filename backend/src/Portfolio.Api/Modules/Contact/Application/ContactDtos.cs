namespace Portfolio.Api.Modules.Contact.Application;

public sealed record SubmitContactRequest(
    string? Name,
    string? Email,
    string? Message);

public sealed record ContactInquiryCreatedDto(
    Guid Id,
    string Status,
    DateTimeOffset CreatedAt);

public abstract record ContactSubmissionOutcome
{
    private ContactSubmissionOutcome() { }

    public sealed record Created(ContactInquiryCreatedDto Inquiry) : ContactSubmissionOutcome;
    public sealed record ValidationFailed(IDictionary<string, string[]> Errors) : ContactSubmissionOutcome;
    public sealed record FormDisabled : ContactSubmissionOutcome;
    public sealed record SettingsUnavailable : ContactSubmissionOutcome;
}
