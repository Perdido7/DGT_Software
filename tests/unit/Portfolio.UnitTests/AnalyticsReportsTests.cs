using Portfolio.Api.Admin;
using Portfolio.Api.Analytics;

namespace Portfolio.UnitTests;

public class AnalyticsReportsTests
{
    private static readonly DateOnly s_monday = new(2026, 11, 30);
    private static readonly DateRange s_range = new(s_monday, s_monday.AddDays(8));

    private static readonly DailyCount[] s_counts =
    [
        new(s_monday, "total", "visits", 3),
        new(s_monday, "total", "pageViews", 5),
        new(s_monday, "page", "/", 2),
        new(s_monday, "page", "/recruiter", 3),
        new(s_monday, "section", "experience", 2),
        new(s_monday.AddDays(8), "total", "visits", 4),
        new(s_monday.AddDays(8), "total", "cvDownloads", 1),
        new(s_monday.AddDays(8), "total", "contactClicks", 1),
        new(s_monday.AddDays(8), "page", "/", 6),
        new(s_monday.AddDays(8), "source.visits", "linkedin", 4),
        new(s_monday.AddDays(8), "source.cvDownloads", "cv", 1)
    ];

    [Fact]
    public void Summary_adds_days_and_sorts_lists()
    {
        var summary = AnalyticsReports.Summarize(s_range, s_counts, [new(s_monday.AddDays(-1), "total", "visits", 9)], new(0, 0, 0));

        Assert.Equal(7, summary.Totals.Visits);
        Assert.Equal(8, summary.Totals.LandingViews);
        Assert.Equal(3, summary.Totals.RecruiterViews);
        Assert.Equal(9, summary.Previous.Visits);
        Assert.Equal([new KeyCount("/", 8), new KeyCount("/recruiter", 3)], summary.Pages);
        Assert.Equal(
            [new FunnelStep("landing", 8), new("experience", 2), new("cv_download", 1), new("contact", 1)],
            summary.Funnel);
    }

    [Fact]
    public void Timeline_fills_gaps_with_zeros()
    {
        var points = AnalyticsReports.BuildTimeline(s_range, s_counts, TimelineInterval.Day);

        Assert.Equal(9, points.Count);
        Assert.Equal(new TimelinePoint(s_monday, 3, 5, 0), points[0]);
        Assert.Equal(new TimelinePoint(s_monday.AddDays(1), 0, 0, 0), points[1]);
        Assert.Equal(4, points[8].Visits);
    }

    [Fact]
    public void Week_starts_on_monday()
    {
        var points = AnalyticsReports.BuildTimeline(new(s_monday.AddDays(2), s_monday.AddDays(8)), s_counts, TimelineInterval.Week);

        Assert.Equal([s_monday, s_monday.AddDays(7)], points.Select(point => point.Date));
    }

    [Fact]
    public void Month_starts_on_the_first_day()
    {
        var points = AnalyticsReports.BuildTimeline(s_range, s_counts, TimelineInterval.Month);

        Assert.Equal([(new DateOnly(2026, 11, 1), 3L), (new DateOnly(2026, 12, 1), 4L)], points.Select(point => (point.Date, point.Visits)));
    }

    [Fact]
    public void Quick_visits_use_trailing_windows()
    {
        var today = new DateOnly(2026, 12, 30);
        DailyCount[] counts =
        [
            new(today, "total", "visits", 1),
            new(today.AddDays(-6), "total", "visits", 10),
            new(today.AddDays(-7), "total", "visits", 100),
            new(today.AddDays(-29), "total", "visits", 1000)
        ];

        Assert.Equal(new QuickVisits(1, 11, 1111), AnalyticsReports.CountQuickVisits(counts, today));
    }

    [Fact]
    public void Sources_merge_the_three_metrics_of_a_key() => Assert.Equal(
        [new AttributionRow("linkedin", 4, 0, 0), new AttributionRow("cv", 0, 1, 0)],
        AnalyticsReports.BuildSources(s_counts).Sources);

    [Fact]
    public void Report_encodes_every_value()
    {
        const string hostile = "<img src=x onerror=alert(1)>";
        var row = new AttributionRow(hostile, 1, 0, 0);
        var summary = AnalyticsReports.Summarize(
            DateRange.Month(new(2026, 12, 1)), [new(new(2026, 12, 1), "page", hostile, 1)], [], new(0, 0, 0));

        var html = MonthlyReport.Render(summary, [], new([row], [row], [row]), new([row]), DateTimeOffset.UnixEpoch);

        Assert.Contains("December 2026", html, StringComparison.Ordinal);
        Assert.Contains("&lt;img", html, StringComparison.Ordinal);
        Assert.DoesNotContain("<img", html, StringComparison.Ordinal);
        Assert.DoesNotContain("<script", html, StringComparison.OrdinalIgnoreCase);
    }
}
