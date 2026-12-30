using System.Diagnostics;
using System.Net;
using System.Net.Sockets;

namespace Portfolio.IntegrationTests;

public sealed class StorageOutageTests
{
    [Fact]
    public async Task Without_storage_settings_only_analytics_is_unavailable()
    {
        await using var app = new PortfolioApp { Settings = new() { ["Auth:Mode"] = "Development" } };

        await AssertOnlyAnalyticsIsUnavailableAsync(app);
    }

    [Fact]
    public async Task Refused_connection_makes_only_analytics_unavailable()
    {
        await using var app = CreateApp(port: 1);

        await AssertOnlyAnalyticsIsUnavailableAsync(app);
    }

    [Fact]
    public async Task Storage_that_never_answers_is_given_up_quickly()
    {
        using var silent = new TcpListener(IPAddress.Loopback, 0);
        silent.Start();
        await using var app = CreateApp(((IPEndPoint)silent.LocalEndpoint).Port);
        var client = app.CreateClient();
        var stopwatch = Stopwatch.StartNew();

        var responses = await Task.WhenAll(Enumerable.Range(0, 5).Select(_ => client.PostEventsAsync(Events.PageView())));

        Assert.All(responses, response => Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode));
        Assert.InRange(stopwatch.Elapsed, TimeSpan.Zero, TimeSpan.FromSeconds(8));
    }

    [Fact]
    public async Task Sign_in_without_a_key_store_is_unavailable_and_not_an_error()
    {
        await using var app = CreateApp(port: 1);

        var response = await app.CreateClient().GetAsync("/admin/signin", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
    }

    private static PortfolioApp CreateApp(int port) => new()
    {
        Settings = PortfolioApp.Storage(
            $"DefaultEndpointsProtocol=http;AccountName=devstoreaccount1;AccountKey=a2V5;" +
            $"BlobEndpoint=http://127.0.0.1:{port}/devstoreaccount1;TableEndpoint=http://127.0.0.1:{port}/devstoreaccount1;")
    };

    private static async Task AssertOnlyAnalyticsIsUnavailableAsync(PortfolioApp app)
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        var client = app.CreateClient();

        var events = await client.PostEventsAsync(Events.PageView());
        Assert.Equal(HttpStatusCode.ServiceUnavailable, events.StatusCode);
        Assert.DoesNotContain("127.0.0.1", await events.Content.ReadAsStringAsync(cancellationToken), StringComparison.Ordinal);

        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/recruiter", cancellationToken)).StatusCode);
        Assert.Equal("Healthy", await client.GetStringAsync("/health/live", cancellationToken));

        var ready = await client.GetAsync("/health/ready", cancellationToken);
        Assert.Equal(HttpStatusCode.OK, ready.StatusCode);
        Assert.Equal("Degraded", await ready.Content.ReadAsStringAsync(cancellationToken));
    }
}
