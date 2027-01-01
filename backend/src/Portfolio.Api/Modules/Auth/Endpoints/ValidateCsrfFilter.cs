using Microsoft.AspNetCore.Antiforgery;
using Portfolio.Api.Modules.Auth.Infrastructure;

namespace Portfolio.Api.Modules.Auth.Endpoints;

public sealed class ValidateCsrfFilter(IAntiforgery antiforgery) : IEndpointFilter
{
    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        var httpContext = context.HttpContext;
        var request = httpContext.Request;
        if (!HttpMethods.IsGet(request.Method) && !HttpMethods.IsHead(request.Method) &&
            (!request.Headers.TryGetValue(OwnerAuthExtensions.CsrfHeader, out var token) ||
             token.Count != 1 || string.IsNullOrWhiteSpace(token[0]) ||
             !await antiforgery.IsRequestValidAsync(httpContext)))
        {
            return TypedResults.Problem(
                statusCode: StatusCodes.Status400BadRequest,
                title: "Invalid CSRF token",
                detail: "Refresh the page and try again.");
        }

        return await next(context);
    }
}
