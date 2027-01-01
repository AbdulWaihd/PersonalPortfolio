using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Portfolio.Api.Modules.Portfolio.Application;
using Portfolio.Api.Modules.Settings.Application;

namespace Portfolio.IntegrationTests;

public sealed class PublicApiTests(PostgresFixture postgres) : DatabaseTest(postgres)
{
    [Fact]
    public async Task Readiness_depends_on_Postgres_but_liveness_does_not()
    {
        await using var api = new ApiFactory(Connection);
        using var client = api.Client();
        var ready = await client.GetFromJsonAsync<JsonElement>("/health/ready");
        Assert.Equal("Healthy", ready.GetProperty("checks").GetProperty("postgresql").GetProperty("status").GetString());

        // Refuse new connections only to this clone. No other test or container is interrupted.
        var name = new NpgsqlConnectionStringBuilder(Connection).Database!;
        await using var admin = new NpgsqlConnection(new NpgsqlConnectionStringBuilder(Connection) { Database = "postgres" }.ConnectionString);
        await admin.OpenAsync();
        await using var command = new NpgsqlCommand($"ALTER DATABASE {name} ALLOW_CONNECTIONS false", admin);
        await command.ExecuteNonQueryAsync();

        Assert.Equal(HttpStatusCode.ServiceUnavailable, (await client.GetAsync("/health/ready")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/health/live")).StatusCode);
        command.CommandText = $"ALTER DATABASE {name} ALLOW_CONNECTIONS true";
        await command.ExecuteNonQueryAsync();
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/health/ready")).StatusCode);
    }

    [Fact]
    public async Task Published_catalog_has_ordered_projects_tags_and_case_studies_but_no_drafts()
    {
        await Db.Database.ExecuteSqlRawAsync("UPDATE projects SET is_published=false WHERE slug='dr-crop'");
        await using var api = new ApiFactory(Connection);
        using var client = api.Client();

        var rows = await client.GetFromJsonAsync<ProjectSummaryDto[]>("/api/v1/projects");
        Assert.NotNull(rows);
        Assert.Equal(["multi-llm-rag-nli-verification", "hyperlocal-service-booking", "ai-virtual-companion",
            "mern-stack-applications"], rows.Select(row => row.Slug));
        Assert.Contains(rows[0].Technologies, tech => tech.Slug == "python");

        var detail = await client.GetFromJsonAsync<ProjectDetailDto>("/api/v1/projects/HYPERLOCAL-SERVICE-BOOKING");
        Assert.NotNull(detail);
        Assert.Equal(rows[1].Id, detail.Id);
        Assert.Contains("React Native", detail.ArchitectureNotes);
        Assert.Equal(rows[1].Technologies, detail.Technologies);
        await Problem(await client.GetAsync("/api/v1/projects/dr-crop"), 404);
        var technologies = await client.GetFromJsonAsync<TechnologyDto[]>("/api/v1/technologies");
        Assert.NotNull(technologies);
        Assert.Equal(21, technologies.Length);
        Assert.Equal(2, technologies.Single(t => t.Slug == "python").ProjectCount);
    }

    [Theory]
    [InlineData("category=AI&tech=React&featured=true", "ai-virtual-companion")]
    [InlineData("featured=false&tech=python", "dr-crop")]
    [InlineData("category=fullstack&featured=true", "hyperlocal-service-booking")]
    [InlineData("tech=unknown", null)]
    public async Task Project_filters_intersect(string query, string? slug)
    {
        await using var api = new ApiFactory(Connection);
        using var client = api.Client();
        var rows = await client.GetFromJsonAsync<ProjectSummaryDto[]>($"/api/v1/projects?{query}");
        Assert.NotNull(rows);
        if (slug is null) Assert.Empty(rows);
        else Assert.Equal(slug, Assert.Single(rows).Slug);
    }

    [Fact]
    public async Task Profile_and_cached_settings_match_the_seed()
    {
        await using var api = new ApiFactory(Connection);
        using var client = api.Client();
        var profile = await client.GetFromJsonAsync<ProfileDto>("/api/v1/profile");
        Assert.NotNull(profile);
        Assert.Contains("Intern", Assert.Single(profile.Experience).Role);
        Assert.Null(Assert.Single(profile.Education).StartDate);
        Assert.Empty(profile.Certifications);

        var settings = await client.GetAsync("/api/v1/settings/public");
        Assert.True(settings.Headers.CacheControl?.Public);
        Assert.Equal(TimeSpan.FromMinutes(1), settings.Headers.CacheControl?.MaxAge);
        Assert.Equal(new PublicSettingsDto(true, false, true, null),
            await settings.Content.ReadFromJsonAsync<PublicSettingsDto>());
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync("/openapi/v1.json")).StatusCode);
    }

    [Fact]
    public async Task Invalid_input_returns_field_errors_and_leaves_no_rows()
    {
        await using var api = new ApiFactory(Connection);
        using var client = api.Client();
        var filters = await Problem(await client.GetAsync("/api/v1/projects?category=unknown"), 400);
        Assert.True(filters.GetProperty("errors").TryGetProperty("category", out _));
        var contact = await Problem(await client.PostAsJsonAsync("/api/v1/contact", new { name = "x" }), 400);
        Assert.Equal(3, contact.GetProperty("errors").EnumerateObject().Count());
        var resume = await Problem(await client.PostAsJsonAsync("/api/v1/resume/download", new { source = "<>" }), 400);
        Assert.True(resume.GetProperty("errors").TryGetProperty("source", out _));
        await Problem(await client.PostAsync("/api/v1/resume/download", new StringContent("text")), 415);
        foreach (var path in new[] { "/api/v1/contact", "/api/v1/resume/download" })
            await Problem(await client.PostAsync(path, new StringContent("{", null, "application/json")), 400);
        Assert.Empty(await Db.ContactInquiries.ToListAsync());
        Assert.Empty(await Db.OutboxEvents.ToListAsync());
        Assert.Empty(await Db.ResumeDownloads.ToListAsync());
    }

    [Fact]
    public async Task Missing_singleton_rejects_settings_and_contact()
    {
        await Db.SiteSettings.ExecuteDeleteAsync();
        await using var api = new ApiFactory(Connection);
        using var client = api.Client();

        await Problem(await client.GetAsync("/api/v1/settings/public"), 503);
        await Problem(await client.PostAsJsonAsync("/api/v1/contact", Inquiry), 503);
        Assert.Empty(await Db.ContactInquiries.ToListAsync());
        Assert.Empty(await Db.OutboxEvents.ToListAsync());
    }

    [Fact]
    public async Task Resume_accepts_beacons_and_optional_json_and_persists_the_receipt()
    {
        await using var api = new ApiFactory(Connection);
        using var client = api.Client();
        const string path = "/api/v1/resume/download";
        var beacon = await client.PostAsync(path, null);
        var json = await client.PostAsJsonAsync(path, new { resumeVersion = " v2 ", source = " hero " });

        Assert.Equal(HttpStatusCode.Created, beacon.StatusCode);
        Assert.Equal(HttpStatusCode.Created, json.StatusCode);
        var receipt = await json.Content.ReadFromJsonAsync<ResumeDownloadCreatedDto>();
        Assert.NotNull(receipt);
        var rows = await Db.ResumeDownloads.ToListAsync();
        Assert.Equal(2, rows.Count);
        Assert.Contains(rows, r => r.ResumeVersion == "v1" && r.Source is null);
        Assert.Contains(rows, r => r.Id == receipt.Id && r.ResumeVersion == "v2" && r.Source == "hero");
    }

    [Theory]
    [InlineData("/api/v1/contact", 5, 600)]
    [InlineData("/api/v1/resume/download", 20, 60)]
    public async Task Excess_post_is_rate_limited_before_persistence(string path, int limit, int seconds)
    {
        await using var api = new ApiFactory(Connection);
        using var client = api.Client();
        Task<HttpResponseMessage> Post() => path.EndsWith("contact", StringComparison.Ordinal)
            ? client.PostAsJsonAsync(path, Inquiry) : client.PostAsync(path, null);
        for (var i = 0; i < limit; i++)
            Assert.Equal(HttpStatusCode.Created, (await Post()).StatusCode);

        var rejected = await Post();
        await Problem(rejected, 429);
        Assert.Equal(TimeSpan.FromSeconds(seconds), rejected.Headers.RetryAfter?.Delta);
        Assert.Equal(limit, await Db.ContactInquiries.CountAsync() + await Db.ResumeDownloads.CountAsync());
    }

    [Theory]
    [InlineData("INSERT INTO site_settings (id) VALUES (2)", PostgresErrorCodes.CheckViolation)]
    [InlineData("UPDATE projects SET category='invalid'", PostgresErrorCodes.CheckViolation)]
    [InlineData("INSERT INTO contact_inquiries(sender_name,sender_email,message) VALUES ('x','a@b.c','1234567890')", PostgresErrorCodes.CheckViolation)]
    [InlineData("INSERT INTO outbox_events(event_type,payload,attempts) VALUES ('sample','{}',-1)", PostgresErrorCodes.CheckViolation)]
    [InlineData("INSERT INTO project_technologies SELECT * FROM project_technologies LIMIT 1", PostgresErrorCodes.UniqueViolation)]
    [InlineData("DELETE FROM technologies WHERE slug='python'", PostgresErrorCodes.ForeignKeyViolation)]
    public async Task Database_enforces_constraints_even_when_bypassing_http(string sql, string expected)
    {
        await using var connection = new NpgsqlConnection(Connection);
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand(sql, connection);
        var failure = await Assert.ThrowsAsync<PostgresException>(() => command.ExecuteNonQueryAsync());
        Assert.Equal(expected, failure.SqlState);
    }
}
