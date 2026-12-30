using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Http.HttpResults;
using Portfolio.Api.Analytics;

namespace Portfolio.Api.Admin;

public static class AdminApi
{
    public static void MapAdminApi(this WebApplication app)
    {
        var admin = app.MapGroup("/api/admin")
            .RequireAuthorization(AdminAuthentication.AdminPolicy)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        admin.MapGet("/me", GetMe);

        var analytics = admin.MapGroup("/analytics")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);
        analytics.MapGet("/summary", GetSummaryAsync);
        analytics.MapGet("/timeline", GetTimelineAsync);
        analytics.MapGet("/sources", GetSourcesAsync);
        analytics.MapGet("/campaigns", GetCampaignsAsync);
        analytics.MapGet("/export", ExportAsync);
        analytics.MapGet("/report", GetReportAsync);
    }

    private static Ok<AdminProfile> GetMe(ClaimsPrincipal user, AdminAuth auth) => TypedResults.Ok(new AdminProfile(
        user.Identity?.Name ?? "Administrator",
        auth.Mode == AuthMode.Entra ? "entra" : "development"));

    private static async Task<Results<Ok<AnalyticsSummary>, ProblemHttpResult>> GetSummaryAsync(
        string? from, string? to, AnalyticsStore store, TimeProvider clock, CancellationToken cancellationToken)
    {
        if (!DateRange.TryParse(from, to, Today(clock), out var range, out var error))
        {
            return BadRequest(error);
        }

        var counts = await store.ReadAsync(range, cancellationToken: cancellationToken);
        return TypedResults.Ok(await SummarizeAsync(range, counts, store, clock, cancellationToken));
    }

    private static async Task<Results<Ok<Timeline>, ProblemHttpResult>> GetTimelineAsync(
        string? from, string? to, string? interval, AnalyticsStore store, TimeProvider clock, CancellationToken cancellationToken)
    {
        if (!DateRange.TryParse(from, to, Today(clock), out var range, out var error))
        {
            return BadRequest(error);
        }

        TimelineInterval? parsedInterval = interval switch
        {
            null or "" or "day" => TimelineInterval.Day,
            "week" => TimelineInterval.Week,
            "month" => TimelineInterval.Month,
            _ => null
        };
        if (parsedInterval is null)
        {
            return BadRequest("interval must be day, week or month.");
        }

        var counts = await store.ReadAsync(range, Dimensions.Total, cancellationToken);
        return TypedResults.Ok(new Timeline(
            string.IsNullOrEmpty(interval) ? "day" : interval,
            AnalyticsReports.BuildTimeline(range, counts, parsedInterval.Value)));
    }

    private static async Task<Results<Ok<SourcesReport>, ProblemHttpResult>> GetSourcesAsync(
        string? from, string? to, AnalyticsStore store, TimeProvider clock, CancellationToken cancellationToken) =>
        DateRange.TryParse(from, to, Today(clock), out var range, out var error)
            ? TypedResults.Ok(AnalyticsReports.BuildSources(await store.ReadAsync(range, cancellationToken: cancellationToken)))
            : BadRequest(error);

    private static async Task<Results<Ok<CampaignsReport>, ProblemHttpResult>> GetCampaignsAsync(
        string? from, string? to, AnalyticsStore store, TimeProvider clock, CancellationToken cancellationToken) =>
        DateRange.TryParse(from, to, Today(clock), out var range, out var error)
            ? TypedResults.Ok(AnalyticsReports.BuildCampaigns(await store.ReadAsync(range, cancellationToken: cancellationToken)))
            : BadRequest(error);

    private static async Task<Results<FileContentHttpResult, ProblemHttpResult>> ExportAsync(
        string? from, string? to, AnalyticsStore store, TimeProvider clock, CancellationToken cancellationToken)
    {
        if (!DateRange.TryParse(from, to, Today(clock), out var range, out var error))
        {
            return BadRequest(error);
        }

        var csv = CsvExport.Write(await store.ReadAsync(range, cancellationToken: cancellationToken));
        return TypedResults.File(
            Encoding.UTF8.GetBytes(csv),
            "text/csv; charset=utf-8",
            FormattableString.Invariant($"analytics-{range.From:yyyy-MM-dd}-{range.To:yyyy-MM-dd}.csv"));
    }

    private static async Task<Results<FileContentHttpResult, ProblemHttpResult>> GetReportAsync(
        string? month, AnalyticsStore store, TimeProvider clock, CancellationToken cancellationToken)
    {
        if (!DateRange.TryParseMonth(month, out var firstDay))
        {
            return BadRequest("month must be a month such as 2026-12.");
        }

        var range = DateRange.Month(firstDay);
        var counts = await store.ReadAsync(range, cancellationToken: cancellationToken);
        var html = MonthlyReport.Render(
            await SummarizeAsync(range, counts, store, clock, cancellationToken),
            AnalyticsReports.BuildTimeline(range, counts, TimelineInterval.Week),
            AnalyticsReports.BuildSources(counts),
            AnalyticsReports.BuildCampaigns(counts),
            clock.GetUtcNow());
        return TypedResults.File(
            Encoding.UTF8.GetBytes(html),
            "text/html; charset=utf-8",
            FormattableString.Invariant($"analytics-{firstDay:yyyy-MM}.html"));
    }

    private static async Task<AnalyticsSummary> SummarizeAsync(
        DateRange range,
        IReadOnlyList<DailyCount> counts,
        AnalyticsStore store,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var today = Today(clock);
        var previous = await store.ReadAsync(range.Previous, cancellationToken: cancellationToken);
        var last30Days = await store.ReadAsync(DateRange.LastDays(30, today), Dimensions.Total, cancellationToken);

        return AnalyticsReports.Summarize(range, counts, previous, AnalyticsReports.CountQuickVisits(last30Days, today));
    }

    private static DateOnly Today(TimeProvider clock) => DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime);

    private static ProblemHttpResult BadRequest(string detail) =>
        TypedResults.Problem(detail, statusCode: StatusCodes.Status400BadRequest);
}

public sealed record AdminProfile(string Name, string AuthMode);
