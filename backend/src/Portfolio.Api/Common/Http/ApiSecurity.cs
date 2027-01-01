namespace Portfolio.Api.Common.Http;

public static class ApiSecurity
{
    // Allows even escaped JSON for the 4,000-character contact message.
    public const int MaxBodyBytes = 64 * 1024;

    public static void UseApiSecurity(this WebApplication app)
    {
        if (app.Environment.IsProduction()) app.UseHsts();

        app.Use(async (context, next) =>
        {
            // Exception handling can clear response headers. Apply the policy at commit time.
            context.Response.OnStarting(() =>
            {
                var headers = context.Response.Headers;
                headers.XContentTypeOptions = "nosniff";
                headers.XFrameOptions = "DENY";
                headers.ContentSecurityPolicy = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'";
                headers["Referrer-Policy"] = "no-referrer";
                return Task.CompletedTask;
            });

            // Reject known sizes before JSON binding. Kestrel also bounds streamed requests.
            if (context.Request.ContentLength > MaxBodyBytes)
            {
                await Results.Problem(statusCode: StatusCodes.Status413PayloadTooLarge,
                    title: "Request body too large").ExecuteAsync(context);
                return;
            }

            await next(context);
        });
    }
}
