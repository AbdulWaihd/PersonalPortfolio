namespace Portfolio.Api.Modules.Contact.Infrastructure;

public sealed class ContactOutboxWorker(
    IServiceScopeFactory scopes,
    ILogger<ContactOutboxWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                var processor = scope.ServiceProvider.GetRequiredService<ContactOutboxProcessor>();
                if (await processor.ProcessNextAsync(stoppingToken)) continue;
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                // A database outage must not terminate the host. Leave claimed work recoverable.
                logger.LogError("Outbox processing interrupted. ErrorType={ErrorType}", ex.GetType().Name);
            }

            await Task.Delay(TimeSpan.FromSeconds(2), stoppingToken);
        }
    }
}
