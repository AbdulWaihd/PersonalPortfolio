using System.Net;
using System.Security.Cryptography;
using System.Text;

namespace Portfolio.Api.Common.Http;

public static class PagesProxy
{
    public static void UsePagesProxy(this WebApplication app)
    {
        var secret = app.Configuration["PORTFOLIO_PROXY_KEY"];
        if (string.IsNullOrEmpty(secret))
        {
            if (app.Configuration["RENDER"] == "true")
                throw new InvalidOperationException("Render requires PORTFOLIO_PROXY_KEY.");
            return;
        }

        if (secret.Length < 32) throw new InvalidOperationException("Proxy key is too short.");
        var expected = Encoding.UTF8.GetBytes(secret);
        app.Use(async (context, next) =>
        {
            // Render probes must work directly. All portfolio routes require the Pages credential.
            if (context.Request.Path.StartsWithSegments("/api"))
            {
                var headers = context.Request.Headers;
                if (!CryptographicOperations.FixedTimeEquals(expected,
                        Encoding.UTF8.GetBytes(headers["X-Portfolio-Proxy"].ToString())) ||
                    !IPAddress.TryParse(headers["X-Portfolio-Client"].ToString(), out var client))
                {
                    await Results.Problem(statusCode: 403, title: "Trusted proxy required").ExecuteAsync(context);
                    return;
                }

                context.Connection.RemoteIpAddress = client;
                context.Request.Scheme = "https";
            }

            await next(context);
        });
    }
}
