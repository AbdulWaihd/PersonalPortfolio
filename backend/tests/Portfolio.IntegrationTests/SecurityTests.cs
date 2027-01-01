using System.Net;
using System.Net.Http.Json;
using System.Text;
using Microsoft.EntityFrameworkCore;

namespace Portfolio.IntegrationTests;

public sealed class SecurityTests(PostgresFixture postgres) : DatabaseTest(postgres)
{
    [Fact]
    public async Task Production_applies_protections_to_successes_and_errors_without_allowing_other_origins()
    {
        await using var api = new ApiFactory(Connection);
        using var client = api.Client();
        client.BaseAddress = new Uri("https://portfolio.example.invalid");
        client.DefaultRequestHeaders.Add("Origin", "https://unrelated.invalid");

        var healthy = await client.GetAsync("/health/live");
        var missing = await client.GetAsync("/api/v1/projects/not-published");
        var owner = await client.GetAsync("/api/v1/admin/settings");

        Assert.Equal(HttpStatusCode.OK, healthy.StatusCode);
        await Problem(missing, 404);
        await Problem(owner, 401);
        foreach (var response in new[] { healthy, missing, owner })
        {
            var headers = response.Headers;
            Assert.False(headers.Contains("Access-Control-Allow-Origin"));
            Assert.True(headers.Contains("Strict-Transport-Security"));
            Assert.Equal("nosniff", Assert.Single(headers.GetValues("X-Content-Type-Options")));
            Assert.Equal("DENY", Assert.Single(headers.GetValues("X-Frame-Options")));
            Assert.Contains("frame-ancestors 'none'", Assert.Single(headers.GetValues("Content-Security-Policy")));
            Assert.Equal("no-referrer", Assert.Single(headers.GetValues("Referrer-Policy")));
        }
    }

    [Fact]
    public async Task Oversized_json_is_rejected_but_maximum_escaped_contact_message_still_fits()
    {
        await using var api = new ApiFactory(Connection);
        using var client = api.Client();
        var body = new StringContent(new string(' ', 65537), Encoding.UTF8, "application/json");
        body.Headers.ContentLength = 65537;

        await Problem(await client.PostAsync("/api/v1/contact", body), 413);
        Assert.Empty(await Db.ContactInquiries.ToListAsync());
        var accepted = await client.PostAsJsonAsync("/api/v1/contact", Inquiry with { Message = new string('界', 4000) });
        Assert.Equal(HttpStatusCode.Created, accepted.StatusCode);
        Assert.Equal(4000, (await Db.ContactInquiries.SingleAsync()).Message.Length);
    }

    [Fact]
    public async Task Untrusted_forwarded_headers_do_not_create_fresh_rate_limit_buckets()
    {
        await using var api = new ApiFactory(Connection);
        using var client = api.Client();
        for (var n = 1; n <= 6; n++)
        {
            using var request = new HttpRequestMessage(HttpMethod.Post, "/api/v1/contact")
            {
                Content = JsonContent.Create(new { })
            };
            request.Headers.Add("X-Forwarded-For", $"192.0.2.{n}");
            using var response = await client.SendAsync(request);
            await Problem(response, n <= 5 ? 400 : 429);
        }
    }

    [Fact]
    public async Task Only_authenticated_edge_requests_supply_the_client_partition()
    {
        var key = Guid.NewGuid().ToString("N");
        await using var api = new ApiFactory(Connection, proxyKey: key);
        using var client = api.Client();
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/health/ready")).StatusCode);
        client.DefaultRequestHeaders.Add("X-Portfolio-Client", "192.0.2.1");
        await Problem(await client.GetAsync("/api/v1/projects"), 403);
        client.DefaultRequestHeaders.Add("X-Portfolio-Proxy", key);
        for (var i = 0; i < 6; i++)
            await Problem(await client.PostAsJsonAsync("/api/v1/contact", new { }), i == 5 ? 429 : 400);
        client.DefaultRequestHeaders.Remove("X-Portfolio-Client");
        client.DefaultRequestHeaders.Add("X-Portfolio-Client", "192.0.2.2");
        await Problem(await client.PostAsJsonAsync("/api/v1/contact", new { }), 400);
    }
}
