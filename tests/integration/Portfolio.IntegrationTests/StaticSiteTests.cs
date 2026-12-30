using System.Net;
using System.Net.Http.Headers;

namespace Portfolio.IntegrationTests;

public sealed class StaticSiteTests : IAsyncDisposable
{
    private readonly PortfolioApp _app = new();

    public ValueTask DisposeAsync() => _app.DisposeAsync();

    [Theory]
    [InlineData("/", "home")]
    [InlineData("/recruiter", "recruiter")]
    [InlineData("/recruiter/", "recruiter")]
    [InlineData("/work/this-platform", "this platform")]
    [InlineData("/pl", "strona główna")]
    public async Task Prerendered_page_answers_directly(string path, string heading)
    {
        var response = await GetAsync(path);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("text/html", response.Content.Headers.ContentType?.MediaType);
        Assert.Equal("no-cache", response.Headers.CacheControl?.ToString());
        Assert.Contains(heading, await ReadAsync(response), StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("/unknown")]
    [InlineData("/work/unknown")]
    [InlineData("/assets/unknown.js")]
    [InlineData("/work")]
    public async Task Unknown_path_shows_the_not_found_page(string path)
    {
        var response = await GetAsync(path);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("text/html", response.Content.Headers.ContentType?.MediaType);
        Assert.Contains("not found page", await ReadAsync(response), StringComparison.Ordinal);
    }

    [Fact]
    public async Task Unknown_api_path_is_a_problem()
    {
        var response = await GetAsync("/api/unknown");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        Assert.Equal("noindex, nofollow", response.Headers.GetValues("X-Robots-Tag").Single());
    }

    [Theory]
    [InlineData("/assets/app-3f2a.js", "text/javascript", "public, max-age=31536000, immutable")]
    [InlineData("/assets/archivo-1b2c.woff2", "font/woff2", "public, max-age=31536000, immutable")]
    [InlineData("/cv/cv-premium-en.pdf", "application/pdf", "public, max-age=3600")]
    [InlineData("/cv/cv-ats-en.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "public, max-age=3600")]
    [InlineData("/site.webmanifest", "application/manifest+json", "public, max-age=3600")]
    [InlineData("/robots.txt", "text/plain", "public, max-age=3600")]
    [InlineData("/sitemap.xml", "text/xml", "public, max-age=3600")]
    public async Task File_has_its_content_type_and_cache_rule(string path, string contentType, string cacheControl)
    {
        var response = await GetAsync(path);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(contentType, response.Content.Headers.ContentType?.MediaType);
        Assert.Equal(CacheControlHeaderValue.Parse(cacheControl), response.Headers.CacheControl);
    }

    [Fact]
    public async Task Unchanged_page_is_not_sent_again()
    {
        var client = _app.CreateClient();
        var first = await client.GetAsync("/recruiter", TestContext.Current.CancellationToken);
        client.DefaultRequestHeaders.IfNoneMatch.Add(first.Headers.ETag!);

        var second = await client.GetAsync("/recruiter", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.NotModified, second.StatusCode);
    }

    [Theory]
    [InlineData("br")]
    [InlineData("gzip")]
    public async Task Text_is_compressed(string encoding)
    {
        var client = _app.CreateClient();
        client.DefaultRequestHeaders.AcceptEncoding.ParseAdd(encoding);

        var response = await client.GetAsync("/assets/app-3f2a.js", TestContext.Current.CancellationToken);

        Assert.Equal(encoding, response.Content.Headers.ContentEncoding.Single());
        Assert.InRange((await response.Content.ReadAsByteArrayAsync(TestContext.Current.CancellationToken)).Length, 1, TestSite.LongScript.Length / 5);
    }

    [Theory]
    [InlineData("gzip, br", "br")]
    [InlineData("gzip", "gzip")]
    [InlineData("br;q=0", null)]
    [InlineData(null, null)]
    public async Task Page_compressed_by_the_build_is_sent_only_to_browsers_that_accept_it(string? accepted, string? expected)
    {
        var client = _app.CreateClient();
        client.DefaultRequestHeaders.TryAddWithoutValidation("Accept-Encoding", accepted);

        var response = await client.GetAsync("/recruiter", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(expected, response.Content.Headers.ContentEncoding.SingleOrDefault());
        Assert.Equal("text/html", response.Content.Headers.ContentType?.MediaType);
        Assert.Equal(CacheControlHeaderValue.Parse("no-cache"), response.Headers.CacheControl);
        Assert.Contains("Accept-Encoding", response.Headers.Vary);
        var body = await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        Assert.Equal(expected == "br", body == TestSite.PrecompressedPage);
    }

    [Theory]
    [InlineData("/")]
    [InlineData("/unknown")]
    [InlineData("/assets/app-3f2a.js")]
    [InlineData("/api/admin/me")]
    [InlineData("/health/live")]
    public async Task Every_response_has_security_headers(string path)
    {
        await using var production = new PortfolioApp { EnvironmentName = "Production" };
        var response = await production.CreateClient().GetAsync(path, TestContext.Current.CancellationToken);

        Assert.Equal(
            "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; " +
            "connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'; " +
            "frame-ancestors 'none'; upgrade-insecure-requests",
            Header("Content-Security-Policy"));
        Assert.Equal("max-age=31536000", Header("Strict-Transport-Security"));
        Assert.Equal("nosniff", Header("X-Content-Type-Options"));
        Assert.Equal("strict-origin-when-cross-origin", Header("Referrer-Policy"));
        Assert.Equal("same-origin", Header("Cross-Origin-Opener-Policy"));
        Assert.Contains("camera=()", Header("Permissions-Policy"), StringComparison.Ordinal);

        string Header(string name) => response.Headers.GetValues(name).Single();
    }

    [Theory]
    [InlineData("Production", null, false)]
    [InlineData("Production", "https", true)]
    [InlineData("Testing", "https", false)]
    public async Task Plain_http_is_not_upgraded_unless_the_ingress_terminated_tls(string environment, string? forwardedProto, bool isUpgraded)
    {
        await using var app = new PortfolioApp { EnvironmentName = environment };
        app.ClientOptions.BaseAddress = new Uri("http://localhost");
        var client = app.CreateClient();
        client.DefaultRequestHeaders.TryAddWithoutValidation("X-Forwarded-Proto", forwardedProto);
        client.DefaultRequestHeaders.TryAddWithoutValidation("X-Forwarded-For", "203.0.113.7");

        var response = await client.GetAsync("/", TestContext.Current.CancellationToken);

        Assert.Equal(isUpgraded, response.Headers.Contains("Strict-Transport-Security"));
        Assert.Equal(
            isUpgraded,
            response.Headers.GetValues("Content-Security-Policy").Single().Contains("upgrade-insecure-requests", StringComparison.Ordinal));
    }

    [Theory]
    [InlineData("Testing", HttpStatusCode.OK)]
    [InlineData("Production", HttpStatusCode.NotFound)]
    public async Task Api_description_is_not_published(string environment, HttpStatusCode expected)
    {
        await using var app = new PortfolioApp { EnvironmentName = environment };

        var response = await app.CreateClient().GetAsync("/openapi/v1.json", TestContext.Current.CancellationToken);

        Assert.Equal(expected, response.StatusCode);
    }

    private Task<HttpResponseMessage> GetAsync(string path) =>
        _app.CreateClient().GetAsync(path, TestContext.Current.CancellationToken);

    private static Task<string> ReadAsync(HttpResponseMessage response) =>
        response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
}
