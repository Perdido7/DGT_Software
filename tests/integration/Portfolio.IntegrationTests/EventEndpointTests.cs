using System.Net;
using System.Text;

namespace Portfolio.IntegrationTests;

/// <summary>Requests that must be refused before they reach storage, which is not configured here.</summary>
public sealed class EventEndpointTests
{
    [Theory]
    [InlineData("")]
    [InlineData("{")]
    [InlineData("[]")]
    [InlineData("null")]
    [InlineData("{}")]
    [InlineData("""{"events":[]}""")]
    [InlineData("""{"events":[null]}""")]
    [InlineData("""{"events":[{"id":"not-a-guid","type":"page_view","path":"/","lang":"en"}]}""")]
    [InlineData("""{"events":[{"id":"0b1f0a53-4b0e-4b43-9c1a-1c1c9a6b8f10","type":"page_view","path":"/secret","lang":"en"}]}""")]
    public async Task Malformed_body_is_refused(string body)
    {
        await using var app = new PortfolioApp();

        var response = await app.CreateClient().PostAsync(Events.Endpoint, Events.Json(body), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.DoesNotContain("secret", await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken), StringComparison.Ordinal);
    }

    [Fact]
    public async Task Other_content_type_is_refused()
    {
        await using var app = new PortfolioApp();

        var response = await app.CreateClient().PostAsync(
            Events.Endpoint, new StringContent("{}", Encoding.UTF8, "text/plain"), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.UnsupportedMediaType, response.StatusCode);
    }

    [Fact]
    public async Task Other_method_is_refused()
    {
        await using var app = new PortfolioApp();

        var response = await app.CreateClient().GetAsync(Events.Endpoint, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.MethodNotAllowed, response.StatusCode);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Body_over_8_KB_is_refused(bool chunked)
    {
        // Only Kestrel enforces body limits; the in-memory test server does not.
        await using var app = new PortfolioApp();
        app.UseKestrel(0);
        app.StartServer();
        using var client = new HttpClient { BaseAddress = app.ClientOptions.BaseAddress };
        client.DefaultRequestHeaders.TransferEncodingChunked = chunked;

        var tooLarge = await client.PostAsync(Events.Endpoint, Events.Json(BodyOf(8193)), TestContext.Current.CancellationToken);
        // Slightly below the limit, because Kestrel counts the chunk headers as well.
        var allowed = await client.PostAsync(Events.Endpoint, Events.Json(BodyOf(8100)), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.RequestEntityTooLarge, tooLarge.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, allowed.StatusCode);
        Assert.False(tooLarge.Headers.Contains("Server"));

        static string BodyOf(int bytes) => """{"events":[]}""".PadRight(bytes);
    }

    [Theory]
    [InlineData("cross-site", HttpStatusCode.Forbidden)]
    [InlineData("same-site", HttpStatusCode.Forbidden)]
    [InlineData("same-origin", HttpStatusCode.BadRequest)]
    [InlineData("none", HttpStatusCode.BadRequest)]
    [InlineData(null, HttpStatusCode.BadRequest)]
    public async Task Only_other_sites_are_refused(string? secFetchSite, HttpStatusCode expected)
    {
        await using var app = new PortfolioApp();
        var client = app.CreateClient();
        client.DefaultRequestHeaders.TryAddWithoutValidation("Sec-Fetch-Site", secFetchSite);

        var response = await client.PostAsync(Events.Endpoint, Events.Json("{}"), TestContext.Current.CancellationToken);

        Assert.Equal(expected, response.StatusCode);
    }

    [Theory]
    [InlineData("RateLimits:PerClientPerMinute")]
    [InlineData("RateLimits:GlobalPerMinute")]
    public async Task Requests_over_the_limit_are_refused_and_other_routes_still_answer(string setting)
    {
        await using var app = new PortfolioApp { Settings = new() { [setting] = "2" } };
        var client = app.CreateClient();

        for (var allowed = 0; allowed < 2; allowed++)
        {
            Assert.Equal(HttpStatusCode.BadRequest, (await SendAsync()).StatusCode);
        }

        var refused = await SendAsync();
        Assert.Equal(HttpStatusCode.TooManyRequests, refused.StatusCode);
        Assert.NotNull(refused.Headers.RetryAfter);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/", TestContext.Current.CancellationToken)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/admin/me", TestContext.Current.CancellationToken)).StatusCode);

        Task<HttpResponseMessage> SendAsync() => client.PostAsync(Events.Endpoint, Events.Json("{}"), TestContext.Current.CancellationToken);
    }

    [Fact]
    public async Task Client_limit_uses_only_the_address_that_the_ingress_appended()
    {
        await using var app = new PortfolioApp
        {
            EnvironmentName = "Production",
            Settings = new() { ["RateLimits:PerClientPerMinute"] = "1" }
        };

        Assert.Equal(HttpStatusCode.BadRequest, await SendAsync("198.51.100.1, 203.0.113.7"));
        Assert.Equal(HttpStatusCode.TooManyRequests, await SendAsync("198.51.100.2, 203.0.113.7"));
        Assert.Equal(HttpStatusCode.BadRequest, await SendAsync("198.51.100.1, 203.0.113.8"));

        async Task<HttpStatusCode> SendAsync(string forwardedFor)
        {
            var client = app.CreateClient();
            client.DefaultRequestHeaders.Add("X-Forwarded-For", forwardedFor);
            var response = await client.PostAsync(Events.Endpoint, Events.Json("{}"), TestContext.Current.CancellationToken);
            return response.StatusCode;
        }
    }
}
