using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Portfolio.Api.Common.Configuration;
using Portfolio.Api.Modules.Contact.Infrastructure;

namespace Portfolio.UnitTests;

public sealed class ConfigurationTests
{
    [Fact]
    public void Explicit_connection_wins_over_environment_fallbacks()
    {
        var config = new ConfigurationManager
        {
            ["ConnectionStrings:DefaultConnection"] = "explicit",
            ["DATABASE_URL"] = "fallback",
            ["POSTGRES_HOST"] = "unconfigured"
        };
        Assert.Equal("explicit", ConnectionStringResolver.Resolve(config));
        config["ConnectionStrings:DefaultConnection"] = "";
        Assert.Equal("fallback", ConnectionStringResolver.Resolve(config));
    }

    [Fact]
    public void Compose_settings_must_be_complete_and_keep_special_characters_in_the_password()
    {
        var config = new ConfigurationManager();
        Assert.Throws<InvalidOperationException>(() => ConnectionStringResolver.Resolve(config));
        config["POSTGRES_HOST"] = "db.invalid";
        config["POSTGRES_DB"] = "sample";
        config["POSTGRES_USER"] = "sample";
        Assert.Throws<InvalidOperationException>(() => ConnectionStringResolver.Resolve(config));
        var secret = Guid.NewGuid() + ";Database=other";
        config["POSTGRES_PASSWORD"] = secret;

        var result = new NpgsqlConnectionStringBuilder(ConnectionStringResolver.Resolve(config));
        Assert.Equal("db.invalid", result.Host);
        Assert.Equal("sample", result.Database);
        Assert.True(result.Password == secret);
    }

    [Theory]
    [InlineData("file:///tmp/file")]
    [InlineData("https://user@receiver.invalid")]
    [InlineData("http://receiver.invalid/route")]
    [InlineData("https://receiver.invalid/#fragment")]
    public void Unsafe_receiver_addresses_are_rejected_before_registering_the_key(string address)
    {
        var settings = new ConfigurationManager
        {
            ["NOTIFICATION_SERVICE_URL"] = address,
            ["INTERNAL_API_KEY"] = Guid.NewGuid().ToString()
        };
        Assert.Throws<InvalidOperationException>(() => new ServiceCollection().AddContactNotifications(settings));
    }

    [Fact]
    public void Http_notifications_require_a_key()
    {
        var settings = new ConfigurationManager { ["NOTIFICATION_SERVICE_URL"] = "https://receiver.invalid" };
        Assert.Throws<InvalidOperationException>(() => new ServiceCollection().AddContactNotifications(settings));
    }
}
