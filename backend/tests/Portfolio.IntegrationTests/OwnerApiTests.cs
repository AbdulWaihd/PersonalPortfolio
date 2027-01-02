using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Microsoft.Net.Http.Headers;
using Portfolio.Api.Modules.Auth.Application;
using Portfolio.Api.Modules.Settings.Application;

namespace Portfolio.IntegrationTests;

public sealed class OwnerApiTests(PostgresFixture postgres) : DatabaseTest(postgres)
{
    private const string Email = "owner@example.invalid";
    private const string Settings = "/api/v1/admin/settings";
    private const string Login = "/api/v1/auth/login";
    private const string Logout = "/api/v1/auth/logout";
    private const string Me = "/api/v1/auth/me";
    private const string Header = "X-CSRF-TOKEN";
    private readonly string password = Guid.NewGuid().ToString("N");

    private ApiFactory WithOwner() => new(Connection, $" {Email.ToUpperInvariant()} ", password);

    private static SetCookieHeaderValue Cookie(HttpResponseMessage response, string name)
    {
        var cookie = SetCookieHeaderValue.ParseList(response.Headers.GetValues("Set-Cookie").ToList())
            .Single(c => c.Name.Value == name);
        Assert.True(cookie.HttpOnly);
        Assert.True(cookie.Secure);
        Assert.Equal("/", cookie.Path.Value);
        Assert.False(cookie.Domain.HasValue);
        return cookie;
    }

    private static async Task RefreshToken(HttpClient client)
    {
        client.DefaultRequestHeaders.Remove(Header);
        var csrf = await client.GetAsync("/api/v1/auth/csrf");
        Assert.True(csrf.Headers.CacheControl?.NoStore);
        if (csrf.Headers.Contains("Set-Cookie"))
            Assert.Equal(SameSiteMode.Strict, Cookie(csrf, "__Host-Portfolio.Antiforgery").SameSite);
        var token = (await csrf.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("token").GetString();
        client.DefaultRequestHeaders.Add(Header, token);
    }

    private async Task<HttpResponseMessage> SignIn(HttpClient client)
    {
        await RefreshToken(client);
        var response = await client.PostAsJsonAsync(Login, new { email = Email, password });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        Assert.Equal(Email, (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("email").GetString());
        return response;
    }

    [Fact]
    public async Task Bootstrap_keeps_one_normalized_owner_and_preserves_original_password_on_restart()
    {
        await using (var initial = WithOwner())
        {
            using var client = initial.Client();
            var owner = await Db.AdminUsers.SingleAsync();
            Assert.Equal(Email, owner.Email);
            Assert.False(string.IsNullOrWhiteSpace(owner.PasswordHash) || owner.PasswordHash.Contains(password));
            Assert.Null(owner.LastLoginAt);
        }

        await using var replacement = new ApiFactory(Connection, "other@example.invalid", Guid.NewGuid().ToString("N"));
        using var restarted = replacement.Client();
        await SignIn(restarted);

        var stored = await Db.AdminUsers.SingleAsync();
        Assert.Equal(Email, stored.Email);
        Assert.NotNull(stored.LastLoginAt);
    }

    [Fact]
    public async Task Competing_bootstraps_with_distinct_emails_cannot_create_two_owners()
    {
        await using var api = new ApiFactory(Connection);
        await using var first = api.Services.CreateAsyncScope();
        await using var second = api.Services.CreateAsyncScope();
        var a = first.ServiceProvider.GetRequiredService<OwnerAuthService>();
        var b = second.ServiceProvider.GetRequiredService<OwnerAuthService>();
        const string other = "alternate@example.invalid";

        await Task.WhenAll(a.BootstrapAsync(Email, password, default),
            b.BootstrapAsync(other, Guid.NewGuid().ToString("N"), default));

        Assert.Contains((await Db.AdminUsers.SingleAsync()).Email, new[] { Email, other });
    }

    [Theory]
    [InlineData("owner@example.invalid", 14)]
    [InlineData("owner@example.invalid", 1025)]
    [InlineData("invalid", 20)]
    public async Task Invalid_bootstrap_creates_no_owner(string address, int length)
    {
        await using var api = new ApiFactory(Connection, address, new string('x', length));
        using var client = api.Client();
        Assert.Empty(await Db.AdminUsers.ToListAsync());
    }

    [Fact]
    public async Task Anonymous_requests_cannot_read_or_mutate_owner_state()
    {
        await using var api = WithOwner();
        using var client = api.Client();
        foreach (var response in new[]
        {
            await client.GetAsync(Me), await client.GetAsync(Settings),
            await client.PatchAsJsonAsync(Settings, new { maintenanceMode = true }),
            await client.PostAsync(Logout, null)
        })
        {
            await Problem(response, 401);
            Assert.True(response.Headers.CacheControl?.NoStore);
            Assert.Null(response.Headers.Location);
        }
        Assert.False((await Db.SiteSettings.SingleAsync()).MaintenanceMode);
    }

    [Fact]
    public async Task Wrong_email_and_password_have_the_same_response_and_sixth_attempt_is_limited()
    {
        await using var api = WithOwner();
        using var client = api.Client();
        await RefreshToken(client);
        for (var i = 0; i < 5; i++)
        {
            var response = await client.PostAsJsonAsync(Login, new
            {
                email = i == 0 ? "another@example.invalid" : Email,
                password = i == 0 ? password : Guid.NewGuid().ToString()
            });
            var problem = await Problem(response, 401);
            Assert.Equal("The email or password is incorrect.", problem.GetProperty("detail").GetString());
            Assert.False(response.Headers.Contains("Set-Cookie"));
        }

        var limited = await client.PostAsJsonAsync(Login, new { email = Email, password });
        await Problem(limited, 429);
        Assert.True(limited.Headers.CacheControl?.NoStore);
        Assert.Equal(TimeSpan.FromMinutes(1), limited.Headers.RetryAfter?.Delta);
        Assert.Null((await Db.AdminUsers.SingleAsync()).LastLoginAt);
        await Problem(await client.GetAsync(Me), 401);
    }

    [Fact]
    public async Task Owner_ticket_is_secure_fixed_duration_and_cleared_on_logout()
    {
        await using var api = WithOwner();
        using var client = api.Client();
        var login = await SignIn(client);

        var cookie = Cookie(login, "__Host-Portfolio.Owner");
        Assert.Equal(SameSiteMode.Lax, cookie.SameSite);
        var options = api.Services.GetRequiredService<IOptionsMonitor<CookieAuthenticationOptions>>()
            .Get(CookieAuthenticationDefaults.AuthenticationScheme);
        var ticket = options.TicketDataFormat.Unprotect(cookie.Value.Value);
        Assert.NotNull(ticket);
        Assert.Equal(TimeSpan.FromHours(8), ticket.Properties.ExpiresUtc - ticket.Properties.IssuedUtc);
        Assert.False(options.SlidingExpiration);
        var me = await client.GetFromJsonAsync<JsonElement>(Me);
        Assert.Equal(Email, me.GetProperty("email").GetString());

        await RefreshToken(client);
        var logout = await client.PostAsync(Logout, null);
        Assert.Equal(HttpStatusCode.NoContent, logout.StatusCode);
        Assert.True(Cookie(logout, "__Host-Portfolio.Owner").Expires <= DateTimeOffset.UnixEpoch);
        await Problem(await client.GetAsync(Me), 401);
        await Problem(await client.GetAsync(Settings), 401);
    }

    [Fact]
    public async Task Writes_require_a_token_bound_to_the_current_identity()
    {
        await using var api = WithOwner();
        using var client = api.Client();
        var credentials = new { email = Email, password };
        await Problem(await client.PostAsJsonAsync(Login, credentials), 400);
        client.DefaultRequestHeaders.Add(Header, "invalid");
        await Problem(await client.PostAsJsonAsync(Login, credentials), 400);

        await SignIn(client);
        // The anonymous token from login is stale for the authenticated owner.
        await Problem(await client.PatchAsJsonAsync(Settings, new { openToWork = false }), 400);
        await Problem(await client.PostAsync(Logout, null), 400);
        client.DefaultRequestHeaders.Remove(Header);
        await Problem(await client.PatchAsJsonAsync(Settings, new { openToWork = false }), 400);
        await Problem(await client.PostAsync(Logout, null), 400);
        Assert.True((await Db.SiteSettings.SingleAsync()).OpenToWork);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync(Me)).StatusCode);
    }

    [Fact]
    public async Task Voice_preview_validates_owner_and_draft_without_saving()
    {
        const string path = "/api/v1/admin/customization/voice-preview";
        await using var api = WithOwner();
        using var client = api.Client();
        var draft = new { greeting = "  Welcome!  ", primary = "aura", auraSpeaker = "atlas" };
        await Problem(await client.PostAsJsonAsync(path, draft), 401);
        await SignIn(client);
        await Problem(await client.PostAsJsonAsync(path, draft), 400);
        await RefreshToken(client);
        var response = await client.PostAsJsonAsync(path, draft);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        var voice = await response.Content.ReadFromJsonAsync<VoiceCustomization>();
        Assert.Equal("Welcome!", voice!.Greeting);
        Assert.Equal("atlas", voice.AuraSpeaker);
        Assert.Equal(0, (await Db.SiteCustomization.SingleAsync()).Revision);
    }

    [Fact]
    public async Task Customization_requires_a_session_and_csrf_then_publishes_the_current_revision()
    {
        const string ownerPath = "/api/v1/admin/customization";
        const string publicPath = "/api/v1/settings/customization";
        await using var api = WithOwner();
        using var client = api.Client();
        using var visitor = api.Client();
        await Problem(await visitor.GetAsync(ownerPath), 401);
        var update = new { revision = 0, document = new
        {
            copy = new { introTitle = "New portfolio heading", workCapsule = "Selected builds" },
            voice = new { primary = "aura", auraSpeaker = "atlas", rate = 1.1m }
        } };
        await Problem(await visitor.PatchAsJsonAsync(ownerPath, update), 401);
        await SignIn(client);
        await Problem(await client.PatchAsJsonAsync(ownerPath, update), 400);
        await RefreshToken(client);

        var before = await client.GetFromJsonAsync<JsonElement>(ownerPath);
        Assert.Equal(0, before.GetProperty("revision").GetInt32());
        var saved = await client.PatchAsJsonAsync(ownerPath, update);
        Assert.Equal(HttpStatusCode.OK, saved.StatusCode);
        Assert.True(saved.Headers.CacheControl?.NoStore);
        Assert.Equal(1, (await saved.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("revision").GetInt32());
        var published = await visitor.GetFromJsonAsync<JsonElement>(publicPath);
        Assert.Equal("New portfolio heading", published.GetProperty("copy").GetProperty("introTitle").GetString());
        Assert.Equal("atlas", published.GetProperty("voice").GetProperty("auraSpeaker").GetString());
        await Problem(await client.PatchAsJsonAsync(ownerPath, update), 409);
        await Problem(await client.PatchAsJsonAsync(ownerPath, new
        {
            revision = 1, document = new { voice = new { rate = 4 } }
        }), 400);
    }

    [Fact]
    public async Task Owner_updates_persist_restrict_contact_and_allow_partial_edits()
    {
        await using var api = WithOwner();
        using var client = api.Client();
        await SignIn(client);
        await RefreshToken(client);
        var original = await client.GetAsync(Settings);
        Assert.True(original.Headers.CacheControl?.NoStore);
        Assert.True((await original.Content.ReadFromJsonAsync<PublicSettingsDto>())!.ContactFormEnabled);

        var updated = await client.PatchAsJsonAsync(Settings,
            new PublicSettingsDto(false, true, false, "  Maintenance today  "));
        var expected = new PublicSettingsDto(false, true, false, "Maintenance today");
        Assert.Equal(HttpStatusCode.OK, updated.StatusCode);
        Assert.True(updated.Headers.CacheControl?.NoStore);
        Assert.Equal(expected, await updated.Content.ReadFromJsonAsync<PublicSettingsDto>());
        Assert.Equal(expected, await client.GetFromJsonAsync<PublicSettingsDto>(Settings));
        Assert.Equal(expected.AnnouncementText, (await Db.SiteSettings.SingleAsync()).AnnouncementText);

        using var visitor = api.Client();
        Assert.Equal(expected, await visitor.GetFromJsonAsync<PublicSettingsDto>("/api/v1/settings/public"));
        await Problem(await visitor.PostAsJsonAsync("/api/v1/contact", Inquiry), 403);
        Assert.Empty(await Db.ContactInquiries.ToListAsync());
        Assert.Empty(await Db.OutboxEvents.ToListAsync());

        var partial = await client.PatchAsJsonAsync(Settings, new { openToWork = true });
        Assert.Equal(expected with { OpenToWork = true }, await partial.Content.ReadFromJsonAsync<PublicSettingsDto>());
        var clear = await client.PatchAsJsonAsync(Settings, new { announcementText = (string?)null });
        Assert.Equal(HttpStatusCode.OK, clear.StatusCode);
        Assert.Null((await Db.SiteSettings.SingleAsync()).AnnouncementText);
    }

    [Fact]
    public async Task Empty_and_invalid_patches_do_not_mutate_other_fields()
    {
        await using var api = WithOwner();
        using var client = api.Client();
        await SignIn(client);
        await RefreshToken(client);
        await Problem(await client.PatchAsJsonAsync(Settings, new { }), 400);
        var invalid = await client.PatchAsJsonAsync(Settings, new { announcementText = 5, openToWork = false });
        Assert.True((await Problem(invalid, 400)).GetProperty("errors").TryGetProperty("announcementText", out _));
        Assert.True((await Db.SiteSettings.SingleAsync()).OpenToWork);
    }
}
