using System.Diagnostics;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace Portfolio.Api.Common.Errors;

/// <summary>
/// Converts unhandled exceptions into RFC 7807 ProblemDetails JSON payloads
/// with correlation traceId and without leaking stack traces or secrets.
/// </summary>
public sealed class GlobalExceptionHandler(
    ILogger<GlobalExceptionHandler> logger,
    IHostEnvironment environment,
    IProblemDetailsService problemDetailsService) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        var traceId = Activity.Current?.Id ?? httpContext.TraceIdentifier;

        logger.LogError(
            exception,
            "Unhandled exception while processing {Method} {Path} (TraceId: {TraceId})",
            httpContext.Request.Method,
            httpContext.Request.Path,
            traceId);

        var (statusCode, title, type) = exception switch
        {
            BadHttpRequestException { StatusCode: StatusCodes.Status413PayloadTooLarge } => (
                StatusCodes.Status413PayloadTooLarge,
                "Request body too large",
                "https://tools.ietf.org/html/rfc9110#section-15.5.14"),
            BadHttpRequestException => (
                StatusCodes.Status400BadRequest,
                "Bad request",
                "https://tools.ietf.org/html/rfc9110#section-15.5.1"),
            OperationCanceledException when httpContext.RequestAborted.IsCancellationRequested => (
                499,
                "Client closed request",
                "https://tools.ietf.org/html/rfc9110#section-15.5"),
            _ => (
                StatusCodes.Status500InternalServerError,
                "An unexpected error occurred",
                "https://tools.ietf.org/html/rfc9110#section-15.6.1")
        };

        httpContext.Response.StatusCode = statusCode;

        var problemDetails = new ProblemDetails
        {
            Type = type,
            Title = title,
            Status = statusCode,
            Detail = environment.IsDevelopment() ? exception.Message :
                statusCode == StatusCodes.Status500InternalServerError
                    ? "The server encountered an unexpected error. Please retry later."
                    : title,
            Instance = httpContext.Request.Path
        };
        problemDetails.Extensions["traceId"] = traceId;

        return await problemDetailsService.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = httpContext,
            Exception = exception,
            ProblemDetails = problemDetails
        });
    }
}
