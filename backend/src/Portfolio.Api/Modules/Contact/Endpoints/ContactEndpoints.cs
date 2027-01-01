using Microsoft.AspNetCore.Http.HttpResults;
using Portfolio.Api.Common.Http;
using Portfolio.Api.Modules.Contact.Application;

namespace Portfolio.Api.Modules.Contact.Endpoints;

public static class ContactEndpoints
{
    public static IEndpointRouteBuilder MapContactEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1")
            .WithTags("Contact");

        group.MapPost("/contact", SubmitContactAsync)
            .RequireRateLimiting(RateLimitingExtensions.ContactPolicy)
            .WithName("SubmitContactInquiry")
            .WithSummary("Submit a public contact inquiry.")
            .Produces<ContactInquiryCreatedDto>(StatusCodes.Status201Created)
            .ProducesValidationProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status429TooManyRequests)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        return endpoints;
    }

    private static async Task<Results<Created<ContactInquiryCreatedDto>, ValidationProblem, ProblemHttpResult>> SubmitContactAsync(
        SubmitContactRequest request,
        HttpContext context,
        IContactService contactService,
        CancellationToken cancellationToken)
    {
        // Only accept UUIDs from public clients. Never copy arbitrary input into logs or the outbox.
        const string header = "X-Correlation-Id";
        if (!Guid.TryParseExact(context.Request.Headers[header].ToString(), "D", out var correlationId) ||
            correlationId == Guid.Empty)
        {
            correlationId = Guid.NewGuid();
        }
        context.Response.Headers[header] = correlationId.ToString();

        var outcome = await contactService.SubmitInquiryAsync(request, correlationId, cancellationToken);

        return outcome switch
        {
            ContactSubmissionOutcome.Created created => TypedResults.Created((string?)null, created.Inquiry),
            ContactSubmissionOutcome.ValidationFailed invalid => TypedResults.ValidationProblem(invalid.Errors),
            ContactSubmissionOutcome.FormDisabled => TypedResults.Problem(
                statusCode: StatusCodes.Status403Forbidden,
                title: "Contact form disabled",
                detail: "The contact form is currently disabled.",
                type: "https://tools.ietf.org/html/rfc9110#section-15.5.4"),
            ContactSubmissionOutcome.SettingsUnavailable => TypedResults.Problem(
                statusCode: StatusCodes.Status503ServiceUnavailable,
                title: "Site settings unavailable",
                detail: "The required site_settings singleton row (id = 1) has not been initialized.",
                type: "https://tools.ietf.org/html/rfc9110#section-15.6.4"),
            _ => throw new InvalidOperationException($"Unhandled contact submission outcome: {outcome.GetType().Name}.")
        };
    }
}
