global using static Portfolio.IntegrationTests.ApiChecks;
using System.Net.Http.Json;
using System.Text.Json;
using Portfolio.Api.Modules.Contact.Application;

namespace Portfolio.IntegrationTests;

internal static class ApiChecks
{
    public static readonly SubmitContactRequest Inquiry =
        new("Sample Visitor", "visitor@example.invalid", "Could we discuss a sample project?");

    public static async Task<JsonElement> Problem(HttpResponseMessage response, int status)
    {
        Assert.Equal(status, (int)response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(status, body.GetProperty("status").GetInt32());
        Assert.False(string.IsNullOrWhiteSpace(body.GetProperty("title").GetString()));
        Assert.False(string.IsNullOrWhiteSpace(body.GetProperty("traceId").GetString()));
        return body;
    }

    public static async Task<Guid> SubmitAsync(HttpClient client, Guid? correlation = null)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/v1/contact")
        {
            Content = JsonContent.Create(Inquiry)
        };
        request.Headers.Add("X-Correlation-Id", correlation?.ToString() ?? "unsafe input");
        using var response = await client.SendAsync(request);
        Assert.Equal(System.Net.HttpStatusCode.Created, response.StatusCode);
        var returned = Guid.Parse(Assert.Single(response.Headers.GetValues("X-Correlation-Id")));
        Assert.NotEqual(Guid.Empty, returned);
        if (correlation.HasValue) Assert.Equal(correlation.Value, returned);
        var receipt = await response.Content.ReadFromJsonAsync<ContactInquiryCreatedDto>();
        Assert.NotNull(receipt);
        Assert.Equal("new", receipt.Status);
        return receipt.Id;
    }
}
