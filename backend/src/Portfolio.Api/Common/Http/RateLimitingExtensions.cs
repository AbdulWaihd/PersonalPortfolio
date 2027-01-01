using System.Diagnostics;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Portfolio.Api.Common.Http;

/// <summary>
/// Configures IP-partitioned sliding-window rate limiting policies and returns
/// RFC 7807 ProblemDetails JSON (429 Too Many Requests) with Retry-After on rejection.
///
/// Production note (Feature 09/10): Behind Cloudflare Pages proxy / Render, enable
/// UseForwardedHeaders with known proxy networks BEFORE UseRateLimiter so
/// RemoteIpAddress reflects the real client IP without trusting spoofable headers.
/// At 1M visitors/day across multiple replicas, swap in-memory limiters for Redis.
/// </summary>
public static class RateLimitingExtensions
{
    public const string ContactPolicy = "contact";
    public const string ResumeDownloadPolicy = "resume-download";
    public const string LoginPolicy = "owner-login";

    public static readonly int ContactPermitLimit = 5;
    public static readonly TimeSpan ContactWindow = TimeSpan.FromMinutes(10);
    public const int ContactSegmentsPerWindow = 5;

    public static readonly int ResumeDownloadPermitLimit = 20;
    public static readonly TimeSpan ResumeDownloadWindow = TimeSpan.FromMinutes(1);
    public const int ResumeDownloadSegmentsPerWindow = 4;

    private static readonly TimeSpan LoginWindow = TimeSpan.FromMinutes(1);

    public static IServiceCollection AddPortfolioRateLimiting(this IServiceCollection services)
    {
        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

            options.OnRejected = async (context, cancellationToken) =>
            {
                var httpContext = context.HttpContext;
                var traceId = Activity.Current?.Id ?? httpContext.TraceIdentifier;

                httpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;

                var detail = "Rate limit exceeded. Please try again later.";
                var retryAfterSeconds = context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter)
                    ? Math.Max(1, (int)Math.Ceiling(retryAfter.TotalSeconds))
                    : GetFallbackRetryAfterSeconds(httpContext);

                if (retryAfterSeconds > 0)
                {
                    httpContext.Response.Headers.RetryAfter = retryAfterSeconds.ToString();
                    detail = $"Rate limit exceeded. Please retry after {retryAfterSeconds} seconds.";
                }

                var problemDetailsService = httpContext.RequestServices.GetRequiredService<IProblemDetailsService>();
                var problemDetails = new ProblemDetails
                {
                    Type = "https://tools.ietf.org/html/rfc6585#section-4",
                    Title = "Too many requests",
                    Status = StatusCodes.Status429TooManyRequests,
                    Detail = detail,
                    Instance = httpContext.Request.Path
                };
                problemDetails.Extensions["traceId"] = traceId;

                await problemDetailsService.WriteAsync(new ProblemDetailsContext
                {
                    HttpContext = httpContext,
                    ProblemDetails = problemDetails
                });
            };

            options.AddPolicy(ContactPolicy, httpContext =>
                RateLimitPartition.GetSlidingWindowLimiter(
                    partitionKey: GetClientPartitionKey(httpContext),
                    factory: _ => new SlidingWindowRateLimiterOptions
                    {
                        PermitLimit = ContactPermitLimit,
                        Window = ContactWindow,
                        SegmentsPerWindow = ContactSegmentsPerWindow,
                        QueueLimit = 0,
                        AutoReplenishment = true
                    }));

            options.AddPolicy(ResumeDownloadPolicy, httpContext =>
                RateLimitPartition.GetSlidingWindowLimiter(
                    partitionKey: GetClientPartitionKey(httpContext),
                    factory: _ => new SlidingWindowRateLimiterOptions
                    {
                        PermitLimit = ResumeDownloadPermitLimit,
                        Window = ResumeDownloadWindow,
                        SegmentsPerWindow = ResumeDownloadSegmentsPerWindow,
                        QueueLimit = 0,
                        AutoReplenishment = true
                    }));

            options.AddPolicy(LoginPolicy, httpContext =>
                RateLimitPartition.GetSlidingWindowLimiter(
                    partitionKey: GetClientPartitionKey(httpContext),
                    factory: _ => new SlidingWindowRateLimiterOptions
                    {
                        PermitLimit = 5,
                        Window = LoginWindow,
                        SegmentsPerWindow = 6,
                        QueueLimit = 0,
                        AutoReplenishment = true
                    }));
        });

        return services;
    }

    private static string GetClientPartitionKey(HttpContext httpContext)
        => httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";

    private static int GetFallbackRetryAfterSeconds(HttpContext httpContext)
    {
        // SlidingWindowRateLimiter may omit RetryAfter metadata when all permits were consumed
        // within the current segment; fall back to the policy window so clients never retry too early.
        var policyName = httpContext.GetEndpoint()?.Metadata.GetMetadata<EnableRateLimitingAttribute>()?.PolicyName;
        return policyName switch
        {
            ContactPolicy => (int)Math.Ceiling(ContactWindow.TotalSeconds),
            ResumeDownloadPolicy => (int)Math.Ceiling(ResumeDownloadWindow.TotalSeconds),
            LoginPolicy => (int)Math.Ceiling(LoginWindow.TotalSeconds),
            _ => 60
        };
    }
}
