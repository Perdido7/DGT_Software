using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Azure.Data.Tables;
using Microsoft.Extensions.DependencyInjection;
using Portfolio.Api.Admin;
using Portfolio.Api.Analytics;

namespace Portfolio.IntegrationTests;

[Collection(StorageTests.Name)]
public sealed class AnalyticsStorageTests(Azurite azurite) : IAsyncLifetime
{
    public async ValueTask InitializeAsync() => await azurite.ResetAsync();

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task Counts_and_session_survive_a_restart()
    {
        string cookie;
        await using (var app = CreateApp())
        {
            var response = await app.CreateClient().PostEventsAsync(Events.PageView(path: "/recruiter", source: "linkedin"), Events.CvDownload());
            Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);

            var signIn = await app.CreateClient().GetAsync("/admin/signin", TestContext.Current.CancellationToken);
            cookie = signIn.Headers.GetValues("Set-Cookie").Single().Split(';')[0];
        }

        await using var restarted = CreateApp();
        var client = restarted.CreateClient();
        client.DefaultRequestHeaders.Add("Cookie", cookie);
        var summary = await GetSummaryAsync(client);

        Assert.Equal(1, summary.Totals.Visits);
        Assert.Equal(1, summary.Totals.RecruiterViews);
        Assert.Equal(1, summary.Totals.CvDownloads);
        Assert.Equal(1, summary.Quick.Today);
    }

    [Fact]
    public async Task Repeated_events_count_once()
    {
        await using var app = CreateApp();
        var client = app.CreateClient();
        var (first, second, third) = (Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid());

        await client.PostEventsAsync(Events.PageView(first));
        await client.PostEventsAsync(Events.PageView(first));
        await client.PostEventsAsync(Events.PageView(second), Events.PageView(second));
        var mixed = await client.PostEventsAsync(Events.PageView(first), Events.PageView(third), Events.PageView(second));

        Assert.Equal(HttpStatusCode.Accepted, mixed.StatusCode);
        Assert.Equal(3, (await GetSummaryAsync(await app.SignInLocalAdminAsync())).Totals.Visits);
        Assert.Equal(3, (await azurite.ReadRowsAsync("e|")).Count);
    }

    [Fact]
    public async Task Concurrent_writers_in_two_replicas_lose_and_repeat_nothing()
    {
        const int requestsPerReplica = 40;
        // Forty requests queue in each replica, and a slow build agent must not turn that into a timeout.
        var settings = new Dictionary<string, string?> { ["Analytics:WriteTimeout"] = "00:01:00" };
        await using var firstReplica = CreateApp(settings);
        await using var secondReplica = CreateApp(settings);
        HttpClient[] clients = [firstReplica.CreateClient(), secondReplica.CreateClient()];

        // Both replicas also receive the same event in every round, as if a proxy had sent it twice.
        var responses = await Task.WhenAll(
            from round in Enumerable.Range(0, requestsPerReplica)
            let shared = Guid.NewGuid()
            from client in clients
            select client.PostEventsAsync(Events.PageView(source: "linkedin"), Events.CvDownload(), Events.PageView(shared, "/recruiter")));

        Assert.All(responses, response => Assert.Equal(HttpStatusCode.Accepted, response.StatusCode));

        var admin = await firstReplica.SignInLocalAdminAsync();
        var summary = await GetSummaryAsync(admin);
        Assert.Equal(requestsPerReplica * 2, summary.Totals.LandingViews);
        Assert.Equal(requestsPerReplica * 2, summary.Totals.CvDownloads);
        Assert.Equal(requestsPerReplica, summary.Totals.RecruiterViews);
        Assert.Equal(requestsPerReplica * 3, summary.Totals.Visits);
        Assert.Equal(requestsPerReplica * 5, (await azurite.ReadRowsAsync("e|")).Count);
    }

    [Fact]
    public async Task Full_batch_with_distinct_attribution_fits_into_transactions()
    {
        await using var app = CreateApp();
        var events = Enumerable.Range(0, 20).Select(index => (object)new
        {
            id = Guid.NewGuid(),
            type = "page_view",
            path = "/",
            lang = "en",
            visit = true,
            source = $"s{index}",
            medium = $"m{index}",
            campaign = $"c{index}",
            referrer = $"r{index}.example"
        }).ToArray();

        var response = await app.CreateClient().PostEventsAsync(events);

        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        Assert.Equal(20, (await GetSummaryAsync(await app.SignInLocalAdminAsync())).Totals.Visits);
    }

    [Fact]
    public async Task Invented_sources_overflow_into_other()
    {
        await using var app = CreateApp(new() { ["Analytics:MaxKeysPerDimension"] = "2" });
        var client = app.CreateClient();

        foreach (var source in new[] { "one", "two", "three", "four" })
        {
            await client.PostEventsAsync(Events.PageView(source: source));
        }

        var report = await (await app.SignInLocalAdminAsync()).GetFromJsonAsync<SourcesReport>(
            "/api/admin/analytics/sources", TestContext.Current.CancellationToken);
        Assert.Equal([("other", 2L), ("one", 1L), ("two", 1L)], report!.Sources.Select(row => (row.Key, row.Visits)));
    }

    [Theory]
    [InlineData("Mozilla/5.0 (compatible; Googlebot/2.1)")]
    [InlineData(null)]
    public async Task Bot_is_accepted_but_not_stored(string? userAgent)
    {
        await using var app = CreateApp(new() { ["Analytics:FilterBots"] = "true" });
        var client = app.CreateClient();
        client.DefaultRequestHeaders.TryAddWithoutValidation("User-Agent", userAgent);

        var response = await client.PostEventsAsync(Events.PageView());

        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        Assert.Equal(0, (await GetSummaryAsync(await app.SignInLocalAdminAsync())).Totals.Visits);
    }

    [Fact]
    public async Task Stored_event_has_no_column_for_visitor_data()
    {
        await using var app = CreateApp();
        var client = app.CreateClient();
        client.DefaultRequestHeaders.TryAddWithoutValidation("User-Agent", "Mozilla/5.0 Secret");
        await client.PostEventsAsync(Events.PageView(source: "linkedin"));

        var row = Assert.Single(await azurite.ReadRowsAsync("e|"));

        string[] allowed =
        [
            "PartitionKey", "RowKey", "Timestamp", "odata.etag", "OccurredAt", "Type", "Path", "Lang", "Visit",
            "Target", "Source", "Medium", "Campaign", "Referrer"
        ];
        Assert.Subset(allowed.ToHashSet(), row.Keys.ToHashSet());
    }

    [Fact]
    public async Task Retention_deletes_expired_rows_once_per_day()
    {
        await using var app = CreateApp(new() { ["Analytics:RawEventRetentionDays"] = "10", ["Analytics:CounterRetentionDays"] = "20" });
        var store = app.Services.GetRequiredService<AnalyticsStore>();
        var now = DateTimeOffset.UtcNow;
        foreach (var age in new[] { 0, 10, 11, 20, 21 })
        {
            // More than one transaction of deletes for each day.
            for (var batch = 0; batch < 3; batch++)
            {
                await store.RecordAsync(Enumerable.Range(0, 40).Select(_ => PageView()), now.AddDays(-age));
            }
        }

        var today = DateOnly.FromDateTime(now.UtcDateTime);
        var runs = await Task.WhenAll(
            store.TryPurgeAsync(today, TestContext.Current.CancellationToken),
            store.TryPurgeAsync(today, TestContext.Current.CancellationToken));

        Assert.Single(runs, wasRun => wasRun);
        Assert.Equal(Partitions(today, 0, 10), await ReadPartitionsAsync("e|"));
        Assert.Equal(Partitions(today, 0, 10, 11, 20), await ReadPartitionsAsync("c|"));
        Assert.False(await store.TryPurgeAsync(today, TestContext.Current.CancellationToken));
        Assert.True(await store.TryPurgeAsync(today.AddDays(1), TestContext.Current.CancellationToken));
    }

    [Fact]
    public async Task Summary_has_exactly_the_agreed_shape()
    {
        await using var app = CreateApp();
        var admin = await app.SignInLocalAdminAsync();

        // No event was ever stored, so the table does not exist yet.
        var summary = await admin.GetFromJsonAsync<JsonElement>(
            "/api/admin/analytics/summary?from=2026-12-01&to=2026-12-30", TestContext.Current.CancellationToken);

        Assert.Equal(
            ["from", "to", "totals", "previous", "quick", "pages", "sections", "cvDownloads", "contacts", "playground", "languages", "funnel"],
            summary.EnumerateObject().Select(property => property.Name));
        string[] totals =
        [
            "visits", "pageViews", "interactions", "landingViews", "recruiterViews", "cvDownloads", "contactClicks",
            "linkClicks", "playgroundInteractions"
        ];
        Assert.Equal(totals, summary.GetProperty("totals").EnumerateObject().Select(property => property.Name));
        Assert.Equal(totals, summary.GetProperty("previous").EnumerateObject().Select(property => property.Name));
        Assert.Equal(["today", "last7Days", "last30Days"], summary.GetProperty("quick").EnumerateObject().Select(property => property.Name));
        Assert.Equal("2026-12-01", summary.GetProperty("from").GetString());
        Assert.Equal(
            ["landing", "experience", "cv_download", "contact"],
            summary.GetProperty("funnel").EnumerateArray().Select(step => step.GetProperty("step").GetString()!));
    }

    [Theory]
    [InlineData("/api/admin/analytics/summary?from=yesterday")]
    [InlineData("/api/admin/analytics/timeline?interval=hour")]
    [InlineData("/api/admin/analytics/sources?from=2025-01-01&to=2026-12-30")]
    [InlineData("/api/admin/analytics/export?from=2026-12-30&to=2026-12-01")]
    [InlineData("/api/admin/analytics/report")]
    [InlineData("/api/admin/analytics/report?month=2026-13")]
    public async Task Invalid_query_is_a_problem(string url)
    {
        await using var app = CreateApp();

        var response = await (await app.SignInLocalAdminAsync()).GetAsync(url, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Export_and_report_are_attachments()
    {
        await using var app = CreateApp();
        await app.CreateClient().PostEventsAsync(Events.PageView(path: "/recruiter"));
        var admin = await app.SignInLocalAdminAsync();

        var csv = await admin.GetAsync("/api/admin/analytics/export", TestContext.Current.CancellationToken);
        var report = await admin.GetAsync($"/api/admin/analytics/report?month={DateTime.UtcNow:yyyy-MM}", TestContext.Current.CancellationToken);

        Assert.Equal("text/csv", csv.Content.Headers.ContentType?.MediaType);
        Assert.Equal("attachment", csv.Content.Headers.ContentDisposition?.DispositionType);
        var text = await csv.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        Assert.StartsWith("date,dimension,key,count\r\n", text, StringComparison.Ordinal);
        Assert.Contains($"{DateTime.UtcNow:yyyy-MM-dd},page,/recruiter,1\r\n", text, StringComparison.Ordinal);

        Assert.Equal("text/html", report.Content.Headers.ContentType?.MediaType);
        Assert.Equal("attachment", report.Content.Headers.ContentDisposition?.DispositionType);
        Assert.Contains("<td>/recruiter</td><td>1</td>", await report.Content.ReadAsStringAsync(TestContext.Current.CancellationToken), StringComparison.Ordinal);
    }

    private PortfolioApp CreateApp(Dictionary<string, string?>? settings = null) => new()
    {
        Settings = new([.. PortfolioApp.Storage(azurite.ConnectionString), .. settings ?? []])
    };

    private static AnalyticsEvent PageView() => new(Guid.NewGuid(), EventTypes.PageView, "/", "en", Visit: true);

    private static async Task<AnalyticsSummary> GetSummaryAsync(HttpClient admin) =>
        (await admin.GetFromJsonAsync<AnalyticsSummary>("/api/admin/analytics/summary"))!;

    private async Task<IEnumerable<string>> ReadPartitionsAsync(string prefix) =>
        (await azurite.ReadRowsAsync(prefix)).Select(row => row.PartitionKey).Distinct().OrderDescending();

    private static IEnumerable<string> Partitions(DateOnly today, params int[] ages) =>
        ages.Select(age => TableKeys.Partition(today.AddDays(-age)));
}
