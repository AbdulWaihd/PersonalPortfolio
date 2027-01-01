using System.Collections.Concurrent;
using System.Threading.Channels;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Portfolio.Api.Common.Persistence;
using Portfolio.Api.Modules.Contact.Application;
using Portfolio.Api.Modules.Contact.Infrastructure;

namespace Portfolio.IntegrationTests;

internal abstract class TestHost<T>(Dictionary<string, string?> settings) : WebApplicationFactory<T> where T : class
{
    public TestLogs Logs { get; } = new();

    protected override IHost CreateHost(IHostBuilder builder)
    {
        // Both minimal hosts read configuration before builder.Build() (including receipt storage).
        builder.ConfigureHostConfiguration(config => config.AddInMemoryCollection(settings));
        return base.CreateHost(builder);
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Production");
        builder.ConfigureLogging(logging => logging.ClearProviders().AddProvider(Logs));
    }

    public HttpClient Client() => CreateClient(new WebApplicationFactoryClientOptions
    {
        BaseAddress = new Uri("https://localhost"),
        AllowAutoRedirect = false
    });
}

internal sealed class ApiFactory(
    string connection,
    string email = "",
    string password = "",
    string? key = null,
    Func<HttpMessageHandler>? transport = null,
    bool runWorker = false,
    bool logOnly = false,
    string proxyKey = "")
    : TestHost<PortfolioDbContext>(new()
    {
        ["ConnectionStrings:DefaultConnection"] = connection,
        ["PORTFOLIO_PROXY_KEY"] = proxyKey,
        ["RENDER"] = "false",
        ["ADMIN_EMAIL"] = email,
        ["ADMIN_BOOTSTRAP_PASSWORD"] = password,
        ["INTERNAL_API_KEY"] = key ?? Guid.NewGuid().ToString("N"),
        ["NOTIFICATION_SERVICE_URL"] = logOnly ? "" : "http://receiver.invalid"
    })
{
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        base.ConfigureWebHost(builder);
        builder.ConfigureTestServices(services =>
        {
            // Fail before any bootstrap query if the host ignored the container override.
            services.ConfigureDbContext<PortfolioDbContext>(options =>
            {
                var configured = options.Options.Extensions.OfType<RelationalOptionsExtension>().Single();
                if (configured.ConnectionString != connection)
                    throw new InvalidOperationException("Unexpected database in test host.");
            });
            services.AddDataProtection().UseEphemeralDataProtectionProvider();
            if (!runWorker)
            {
                services.Remove(services.Single(d => d.ImplementationType == typeof(ContactOutboxWorker)));
            }
            if (!logOnly)
            {
                services.AddHttpClient(nameof(INotificationSender)).ConfigurePrimaryHttpMessageHandler(
                    transport ?? (() => new TestTransport((_, _) => throw new InvalidOperationException("Unexpected POST"))));
            }
        });
    }

    public async Task<bool> ProcessAsync(CancellationToken token = default)
    {
        await using var scope = Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<ContactOutboxProcessor>().ProcessNextAsync(token);
    }
}

internal sealed class TestTransport(Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> send)
    : HttpMessageHandler
{
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken token)
        => send(request, token);
}

// Capture messages in memory for privacy checks. Never print the captured values.
internal sealed class TestLogs : ILoggerProvider, ILogger
{
    private readonly ConcurrentQueue<string> messages = new();
    private readonly Channel<string> arrivals = Channel.CreateUnbounded<string>();

    public async Task WaitForAsync(string text)
    {
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(15));
        while (!(await arrivals.Reader.ReadAsync(timeout.Token)).Contains(text, StringComparison.Ordinal)) { }
    }

    public bool Contains(string text) => messages.Any(message => message.Contains(text, StringComparison.Ordinal));
    public ILogger CreateLogger(string categoryName) => this;
    public void Dispose() { }
    public bool IsEnabled(LogLevel logLevel) => true;
    public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
    public void Log<TState>(LogLevel level, EventId id, TState state, Exception? exception,
        Func<TState, Exception?, string> formatter)
    {
        var message = formatter(state, exception) + exception;
        messages.Enqueue(message);
        arrivals.Writer.TryWrite(message);
    }
}
