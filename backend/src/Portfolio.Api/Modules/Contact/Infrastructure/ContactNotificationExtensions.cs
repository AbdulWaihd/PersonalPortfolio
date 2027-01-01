using Portfolio.Api.Modules.Contact.Application;

namespace Portfolio.Api.Modules.Contact.Infrastructure;

public static class ContactNotificationExtensions
{
    public static IServiceCollection AddContactNotifications(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddScoped<ContactOutboxProcessor>();
        services.AddHostedService<ContactOutboxWorker>();

        var url = configuration["NOTIFICATION_SERVICE_URL"];
        if (string.IsNullOrWhiteSpace(url))
        {
            services.AddSingleton(new NotificationChannel("log"));
            services.AddSingleton<INotificationSender, LogNotificationSender>();
            return services;
        }

        if (!Uri.TryCreate(url, UriKind.Absolute, out var address) ||
            address.Scheme is not ("http" or "https") || address.UserInfo.Length != 0 ||
            address.PathAndQuery != "/" || address.Fragment.Length != 0)
        {
            throw new InvalidOperationException("NOTIFICATION_SERVICE_URL must be an HTTP(S) origin.");
        }

        var key = configuration["INTERNAL_API_KEY"];
        if (string.IsNullOrWhiteSpace(key) || key == "change_me_internal_lab_key")
        {
            throw new InvalidOperationException("Configure a unique INTERNAL_API_KEY for HTTP notifications.");
        }

        services.AddSingleton(new NotificationChannel("http"));
        services.AddHttpClient<INotificationSender, HttpNotificationSender>(client =>
        {
            client.BaseAddress = address;
            client.Timeout = TimeSpan.FromSeconds(3);
            client.DefaultRequestHeaders.Add("X-Internal-Api-Key", key);
        }).ConfigurePrimaryHttpMessageHandler(() => new SocketsHttpHandler
        {
            AllowAutoRedirect = false,
            UseCookies = false
        });

        return services;
    }
}
