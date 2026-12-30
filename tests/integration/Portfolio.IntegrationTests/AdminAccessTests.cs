using System.Net;
using System.Security.Claims;
using System.Web;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;
using Portfolio.Api.Admin;

namespace Portfolio.IntegrationTests;

[Collection(StorageTests.Name)]
public sealed class AdminAccessTests(Azurite azurite)
{
    private static readonly string[] s_anonymousRoutes = [AdminAuthentication.SignInPath, AdminAuthentication.SignOutPath];

    [Fact]
    public async Task Every_admin_route_requires_the_admin_policy()
    {
        await azurite.ResetAsync();
        await using var app = new PortfolioApp
        {
            Settings = new([.. PortfolioApp.Entra, new("Storage:ConnectionString", azurite.ConnectionString)])
        };
        await azurite.KeyContainer.CreateAsync(cancellationToken: TestContext.Current.CancellationToken);
        var anonymous = app.CreateClient();
        var reader = app.CreateClientFor(new Claim("name", "Reader"), new Claim("oid", Guid.NewGuid().ToString()));
        var roleAdmin = app.CreateClientFor(new Claim("name", "Admin"), new Claim("roles", "Analytics.Admin"));
        var listedAdmin = app.CreateClientFor(new Claim("name", "Admin"), new Claim("oid", PortfolioApp.AdminObjectId));

        var routes = app.Services.GetRequiredService<EndpointDataSource>().Endpoints
            .OfType<RouteEndpoint>()
            .Where(route => IsAdminRoute(route) && !s_anonymousRoutes.Contains(Path(route)))
            .ToList();

        Assert.Equal(8, routes.Count);
        foreach (var route in routes)
        {
            Assert.Contains(route.Metadata.GetOrderedMetadata<IAuthorizeData>(), data => data.Policy == AdminAuthentication.AdminPolicy);

            var url = Path(route).Replace("{**path}", "analytics", StringComparison.Ordinal) + "?month=2026-12";
            var isApi = url.StartsWith("/api/", StringComparison.Ordinal);

            var challenge = await GetAsync(anonymous, url);
            Assert.Equal(isApi ? HttpStatusCode.Unauthorized : HttpStatusCode.Found, challenge.StatusCode);
            Assert.Equal(!isApi, challenge.Headers.Location?.AbsolutePath == AdminAuthentication.SignInPath);

            Assert.Equal(HttpStatusCode.Forbidden, (await GetAsync(reader, url)).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await GetAsync(roleAdmin, url)).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await GetAsync(listedAdmin, url)).StatusCode);
        }

        static bool IsAdminRoute(RouteEndpoint route) =>
            Path(route).StartsWith("/admin", StringComparison.OrdinalIgnoreCase)
            || Path(route).StartsWith("/api/admin", StringComparison.OrdinalIgnoreCase);

        static string Path(RouteEndpoint route) => "/" + route.RoutePattern.RawText!.TrimStart('/');
    }

    [Theory]
    [InlineData("/admin/index.html")]
    [InlineData("//admin/index.html")]
    [InlineData("/ADMIN/index.html")]
    [InlineData("/%61dmin/index.html")]
    public async Task Admin_shell_is_never_a_static_file(string path)
    {
        await using var app = new PortfolioApp { Settings = PortfolioApp.Entra };

        var response = await GetAsync(app.CreateClient(), $"https://localhost{path}");

        Assert.NotEqual(HttpStatusCode.OK, response.StatusCode);
        Assert.DoesNotContain(TestSite.AdminShell, await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken), StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("Testing")]
    [InlineData("Production")]
    public async Task Without_entra_nobody_can_sign_in(string environment)
    {
        await using var app = new PortfolioApp { EnvironmentName = environment };
        var client = app.CreateClient();

        Assert.Equal(HttpStatusCode.OK, (await GetAsync(client, "/")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await GetAsync(client, "/api/admin/me")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await GetAsync(client, "/admin/analytics")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await GetAsync(client, "/admin/signin")).StatusCode);
    }

    [Theory]
    [InlineData("Production", "Auth:Mode", "Development")]
    [InlineData("Staging", "Auth:Mode", "Development")]
    [InlineData("Production", "Storage:ConnectionString", "UseDevelopmentStorage=true")]
    public async Task Local_settings_stop_a_deployed_application(string environment, string key, string value)
    {
        await using var app = new PortfolioApp { EnvironmentName = environment, Settings = new() { [key] = value } };

        var exception = Assert.Throws<InvalidOperationException>(() => app.CreateClient());

        Assert.Contains(key, exception.Message, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("/admin/analytics?from=2026-12-01", "/admin/analytics?from=2026-12-01")]
    [InlineData("https://evil.example", "/admin/analytics")]
    [InlineData("//evil.example", "/admin/analytics")]
    [InlineData("/\\evil.example", "/admin/analytics")]
    public async Task Local_administrator_signs_in_and_out(string returnUrl, string expectedLocation)
    {
        await using var app = new PortfolioApp { Settings = new() { ["Auth:Mode"] = "Development" } };
        var client = app.CreateClient();

        var signIn = await GetAsync(client, $"/admin/signin?returnUrl={Uri.EscapeDataString(returnUrl)}");
        Assert.Equal(expectedLocation, signIn.Headers.Location?.OriginalString);
        Assert.Equal(
            """{"name":"Local administrator","authMode":"development"}""",
            await client.GetStringAsync("/api/admin/me", TestContext.Current.CancellationToken));

        using var crossSite = new HttpRequestMessage(HttpMethod.Post, "/admin/signout") { Headers = { { "Sec-Fetch-Site", "cross-site" } } };
        Assert.Equal(HttpStatusCode.Forbidden, (await client.SendAsync(crossSite, TestContext.Current.CancellationToken)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await GetAsync(client, "/api/admin/me")).StatusCode);

        var signOut = await client.PostAsync("/admin/signout", content: null, TestContext.Current.CancellationToken);
        Assert.Equal("/", signOut.Headers.Location?.OriginalString);
        Assert.Equal(HttpStatusCode.Unauthorized, (await GetAsync(client, "/api/admin/me")).StatusCode);
    }

    [Fact]
    public async Task Entra_sign_in_creates_a_protected_session()
    {
        var entra = new FakeEntra();
        await using var app = entra.CreateApp();
        var client = app.CreateClient();

        var challenge = await GetAsync(client, "/admin/signin?returnUrl=/admin/analytics");
        var query = HttpUtility.ParseQueryString(challenge.Headers.Location!.Query);
        Assert.Equal("id_token", query["response_type"]);
        Assert.Equal("form_post", query["response_mode"]);
        Assert.Equal("https://localhost/signin-oidc", query["redirect_uri"]);
        Assert.Null(query["client_secret"]);

        var callback = await PostCallbackAsync(client, query["state"]!, entra.CreateToken(query["nonce"]!));

        Assert.Equal("/admin/analytics", callback.Headers.Location?.OriginalString);
        var cookie = callback.Headers.GetValues("Set-Cookie").Single(value => value.StartsWith("__Host-portfolio-admin=", StringComparison.Ordinal));
        Assert.Contains("secure", cookie, StringComparison.Ordinal);
        Assert.Contains("httponly", cookie, StringComparison.Ordinal);
        Assert.Contains("samesite=lax", cookie, StringComparison.Ordinal);
        Assert.DoesNotContain("expires", cookie, StringComparison.Ordinal);
        Assert.Equal(
            """{"name":"Dawid","authMode":"entra"}""",
            await client.GetStringAsync("/api/admin/me", TestContext.Current.CancellationToken));
    }

    [Theory]
    [InlineData("nonce")]
    [InlineData("issuer")]
    [InlineData("audience")]
    [InlineData("signature")]
    [InlineData("state")]
    public async Task Entra_response_with_a_wrong_part_is_refused(string wrongPart)
    {
        var entra = new FakeEntra();
        await using var app = entra.CreateApp();
        var client = app.CreateClient();
        var challenge = await GetAsync(client, "/admin/signin");
        var query = HttpUtility.ParseQueryString(challenge.Headers.Location!.Query);
        var token = wrongPart switch
        {
            "nonce" => entra.CreateToken("another-nonce"),
            "issuer" => entra.CreateToken(query["nonce"]!, issuer: $"https://login.microsoftonline.com/{Guid.NewGuid()}/v2.0"),
            "audience" => entra.CreateToken(query["nonce"]!, audience: Guid.NewGuid().ToString()),
            "signature" => new FakeEntra().CreateToken(query["nonce"]!),
            _ => entra.CreateToken(query["nonce"]!)
        };

        var callback = await PostCallbackAsync(client, wrongPart == "state" ? "forged" : query["state"]!, token);

        Assert.Equal(HttpStatusCode.Unauthorized, callback.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await GetAsync(client, "/api/admin/me")).StatusCode);
    }

    private static Task<HttpResponseMessage> GetAsync(HttpClient client, string url) =>
        client.GetAsync(url, TestContext.Current.CancellationToken);

    /// <summary>What the browser does after sign-in: a form on the Entra ID page posts to this site.</summary>
    private static async Task<HttpResponseMessage> PostCallbackAsync(HttpClient client, string state, string token)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, "/signin-oidc")
        {
            Headers = { { "Sec-Fetch-Site", "cross-site" } },
            Content = new FormUrlEncodedContent([new("state", state), new("id_token", token)])
        };
        return await client.SendAsync(request, TestContext.Current.CancellationToken);
    }

    /// <summary>Signs tokens like Entra ID does, with a key that only this test knows.</summary>
    private sealed class FakeEntra
    {
        private const string Issuer = $"https://login.microsoftonline.com/{PortfolioApp.TenantId}/v2.0";

        private readonly SymmetricSecurityKey _key = new(Guid.NewGuid().ToByteArray().Concat(Guid.NewGuid().ToByteArray()).ToArray());

        public PortfolioApp CreateApp()
        {
            var configuration = new OpenIdConnectConfiguration
            {
                Issuer = Issuer,
                AuthorizationEndpoint = $"https://login.microsoftonline.com/{PortfolioApp.TenantId}/oauth2/v2.0/authorize"
            };
            configuration.SigningKeys.Add(_key);

            return new PortfolioApp
            {
                Settings = PortfolioApp.Entra,
                ConfigureServices = services => services.PostConfigure<OpenIdConnectOptions>(
                    OpenIdConnectDefaults.AuthenticationScheme,
                    options => options.ConfigurationManager = new StaticConfigurationManager<OpenIdConnectConfiguration>(configuration))
            };
        }

        public string CreateToken(string nonce, string issuer = Issuer, string audience = PortfolioApp.ClientId) =>
            new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
            {
                Issuer = issuer,
                Audience = audience,
                Expires = DateTime.UtcNow.AddMinutes(5),
                SigningCredentials = new SigningCredentials(_key, SecurityAlgorithms.HmacSha256),
                Claims = new Dictionary<string, object>
                {
                    ["sub"] = "subject",
                    ["name"] = "Dawid",
                    ["oid"] = PortfolioApp.AdminObjectId,
                    ["nonce"] = nonce
                }
            });
    }
}
