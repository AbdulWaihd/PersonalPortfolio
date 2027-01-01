namespace Portfolio.Api.Modules.Contact.Application;

public interface IContactService
{
    Task<ContactSubmissionOutcome> SubmitInquiryAsync(
        SubmitContactRequest request,
        Guid correlationId,
        CancellationToken cancellationToken);
}
