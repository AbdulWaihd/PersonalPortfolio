using System.Net;
using Portfolio.Api.Modules.Contact.Application;

namespace Portfolio.Api.Modules.Contact.Infrastructure;

public sealed class HttpNotificationSender(HttpClient client) : INotificationSender
{
    public async Task<NotificationResult> SendContactInquiryAlertAsync(
        ContactNotificationEvent notification,
        Guid correlationId,
        CancellationToken cancellationToken)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, "/internal/v1/notifications")
        {
            Content = JsonContent.Create(notification)
        };
        request.Headers.Add("X-Correlation-Id", correlationId.ToString());

        try
        {
            using var response = await client.SendAsync(request, cancellationToken);
            if (response.IsSuccessStatusCode) return NotificationResult.Delivered;

            var transient = response.StatusCode is HttpStatusCode.RequestTimeout or HttpStatusCode.TooManyRequests
                || (int)response.StatusCode >= 500;
            return new NotificationResult($"HTTP {(int)response.StatusCode}", transient);
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            return new NotificationResult("timeout", CanRetry: true);
        }
        catch (HttpRequestException)
        {
            return new NotificationResult("connection", CanRetry: true);
        }
    }
}
