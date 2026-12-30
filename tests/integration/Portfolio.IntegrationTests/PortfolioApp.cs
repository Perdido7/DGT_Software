using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace Portfolio.IntegrationTests;

/// <summary>The real application with a small prerendered site as its web root.</summary>
public sealed class PortfolioApp : WebApplicationFactory<Program>
{
    public const string TenantId = "11111111-1111-1111-1111-111111111111";
    public const string ClientId = "22222222-2222-2222-2222-222222222222";
    public const string AdminObjectId = "33333333-3333-3333-3333-333333333333";

    private readonly DirectoryInfo _webRoot = TestSite.Create();

    public PortfolioApp()
    {
        ClientOptions.BaseAddress = new Uri("https://localhost");
        ClientOptions.AllowAutoRedirect = false;
    }

    public string EnvironmentName { get; init; } = "Testing";

    /// <summary>Added to the defaults of the application. Later entries win.</summary>
    public Dictionary<string, string?> Settings { get; init; } = [];

    public Action<IServiceCollection>? ConfigureServices { get; init; }

    public static Dictionary<string, string?> Entra => new()
    {
        ["Entra:TenantId"] = TenantId,
        ["Entra:ClientId"] = ClientId,
        ["Entra:AdminObjectIds:0"] = AdminObjectId
    };

    public static Dictionary<string, string?> Storage(string connectionString) => new()
    {
        ["Storage:ConnectionString"] = connectionString,
        ["Auth:Mode"] = "Development"
    };

    /// <summary>A client with a genuine session cookie, issued by the cookie handler of this application.</summary>
    public HttpClient CreateClientFor(params Claim[] claims)
    {
        var options = Services.GetRequiredService<IOptionsMonitor<CookieAuthenticationOptions>>()
            .Get(CookieAuthenticationDefaults.AuthenticationScheme);
        var properties = new AuthenticationProperties { ExpiresUtc = DateTimeOffset.UtcNow.AddHours(1) };
        var ticket = new AuthenticationTicket(
            new ClaimsPrincipal(new ClaimsIdentity(claims, "test", "name", "roles")), properties, CookieAuthenticationDefaults.AuthenticationScheme);

        var client = CreateClient();
        client.DefaultRequestHeaders.Add("Cookie", $"{options.Cookie.Name}={options.TicketDataFormat.Protect(ticket)}");
        return client;
    }

    public async Task<HttpClient> SignInLocalAdminAsync()
    {
        var client = CreateClient();
        var response = await client.GetAsync("/admin/signin");
        Assert.Equal("/admin/analytics", response.Headers.Location?.OriginalString);
        return client;
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment(EnvironmentName);
        builder.UseWebRoot(_webRoot.FullName);
        builder.UseSetting("Logging:LogLevel:Default", "None");
        builder.UseSetting("Logging:LogLevel:Microsoft.AspNetCore", "None");
        builder.UseSetting("Analytics:FilterBots", "false");
        builder.UseSetting("RateLimits:PerClientPerMinute", "100000");
        builder.UseSetting("RateLimits:GlobalPerMinute", "100000");
        foreach (var (key, value) in Settings)
        {
            builder.UseSetting(key, value);
        }

        builder.ConfigureTestServices(services => ConfigureServices?.Invoke(services));
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (disposing && _webRoot.Exists)
        {
            _webRoot.Delete(recursive: true);
        }
    }
}

internal static class TestSite
{
    /// <summary>Not real Brotli: a test only has to see which file was sent.</summary>
    public const string PrecompressedPage = "precompressed";

    public const string AdminShell = "<h1>admin shell</h1>";

    public static readonly string LongScript = string.Concat(Enumerable.Repeat("console.log('portfolio');\n", 200));

    public static DirectoryInfo Create()
    {
        var root = Directory.CreateTempSubdirectory("portfolio-site-");
        Write("index.html", "<h1>home</h1>");
        Write("404.html", "<h1>not found page</h1>");
        Write("recruiter/index.html", "<h1>recruiter</h1>");
        Write("recruiter/index.html.br", PrecompressedPage);
        Write("work/this-platform/index.html", "<h1>this platform</h1>");
        Write("pl/index.html", "<h1>strona główna</h1>");
        Write("admin/index.html", AdminShell);
        Write("assets/app-3f2a.js", LongScript);
        Write("assets/archivo-1b2c.woff2", "font");
        Write("cv/cv-premium-en.pdf", "%PDF-");
        Write("cv/cv-ats-en.docx", "PK");
        Write("site.webmanifest", "{}");
        Write("robots.txt", "User-agent: *");
        Write("sitemap.xml", "<urlset/>");
        return root;

        void Write(string path, string content)
        {
            var file = new FileInfo(Path.Combine(root.FullName, path));
            file.Directory!.Create();
            File.WriteAllText(file.FullName, content);
        }
    }
}

internal static class Events
{
    public const string Endpoint = "/api/analytics/events";

    public static object PageView(Guid? id = null, string path = "/", string? source = null) => new
    {
        id = id ?? Guid.NewGuid(),
        type = "page_view",
        path,
        lang = "en",
        visit = true,
        target = (string?)null,
        source
    };

    public static object CvDownload(Guid? id = null) => new
    {
        id = id ?? Guid.NewGuid(),
        type = "cv_download",
        path = "/recruiter",
        lang = "en",
        visit = false,
        target = "premium-en-pdf"
    };

    public static Task<HttpResponseMessage> PostEventsAsync(this HttpClient client, params object[] events) =>
        client.PostAsJsonAsync(Endpoint, new { events });

    public static StringContent Json(string json) => new(json, new MediaTypeHeaderValue("application/json"));
}
