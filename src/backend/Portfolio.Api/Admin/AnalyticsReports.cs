using Portfolio.Api.Analytics;

namespace Portfolio.Api.Admin;

public sealed record KeyCount(string Key, long Count);

public sealed record FunnelStep(string Step, long Count);

public sealed record PeriodTotals(
    long Visits,
    long PageViews,
    long Interactions,
    long LandingViews,
    long RecruiterViews,
    long CvDownloads,
    long ContactClicks,
    long LinkClicks,
    long PlaygroundInteractions);

public sealed record QuickVisits(long Today, long Last7Days, long Last30Days);

public sealed record AnalyticsSummary(
    DateOnly From,
    DateOnly To,
    PeriodTotals Totals,
    PeriodTotals Previous,
    QuickVisits Quick,
    IReadOnlyList<KeyCount> Pages,
    IReadOnlyList<KeyCount> Sections,
    IReadOnlyList<KeyCount> CvDownloads,
    IReadOnlyList<KeyCount> Contacts,
    IReadOnlyList<KeyCount> Playground,
    IReadOnlyList<KeyCount> Languages,
    IReadOnlyList<FunnelStep> Funnel);

public enum TimelineInterval
{
    Day,
    Week,
    Month
}

public sealed record TimelinePoint(DateOnly Date, long Visits, long PageViews, long Interactions);

public sealed record Timeline(string Interval, IReadOnlyList<TimelinePoint> Points);

public sealed record AttributionRow(string Key, long Visits, long CvDownloads, long ContactClicks);

public sealed record SourcesReport(
    IReadOnlyList<AttributionRow> Sources,
    IReadOnlyList<AttributionRow> Mediums,
    IReadOnlyList<AttributionRow> Referrers);

public sealed record CampaignsReport(IReadOnlyList<AttributionRow> Campaigns);

/// <summary>Turns daily counters into the shapes the dashboard shows. Pure functions, no storage.</summary>
public static class AnalyticsReports
{
    public static AnalyticsSummary Summarize(
        DateRange range,
        IReadOnlyList<DailyCount> current,
        IReadOnlyList<DailyCount> previous,
        QuickVisits quick)
    {
        var totals = Total(current);
        var sections = Group(current, Dimensions.Section);

        return new AnalyticsSummary(
            range.From,
            range.To,
            totals,
            Total(previous),
            quick,
            Pages: Group(current, Dimensions.Page),
            Sections: sections,
            CvDownloads: Group(current, Dimensions.CvDownload),
            Contacts: Group(current, Dimensions.Contact),
            Playground: Group(current, Dimensions.Playground),
            Languages: Group(current, Dimensions.Language),
            Funnel:
            [
                new("landing", totals.LandingViews),
                new("experience", sections.FirstOrDefault(section => section.Key == "experience")?.Count ?? 0),
                new("cv_download", totals.CvDownloads),
                new("contact", totals.ContactClicks)
            ]);
    }

    public static QuickVisits CountQuickVisits(IReadOnlyList<DailyCount> last30Days, DateOnly today)
    {
        return new QuickVisits(VisitsSince(today), VisitsSince(today.AddDays(-6)), VisitsSince(today.AddDays(-29)));

        long VisitsSince(DateOnly first) =>
            Sum(last30Days.Where(count => count.Date >= first), Dimensions.Total, Totals.Visits);
    }

    /// <summary>One point per interval, including intervals without any event.</summary>
    public static IReadOnlyList<TimelinePoint> BuildTimeline(
        DateRange range, IReadOnlyList<DailyCount> counts, TimelineInterval interval)
    {
        var countsByPeriod = counts.ToLookup(count => StartOf(count.Date, interval));

        return
        [
            .. from period in range.Days().Select(day => StartOf(day, interval)).Distinct()
               let inPeriod = countsByPeriod[period]
               select new TimelinePoint(
                   period,
                   Sum(inPeriod, Dimensions.Total, Totals.Visits),
                   Sum(inPeriod, Dimensions.Total, Totals.PageViews),
                   Sum(inPeriod, Dimensions.Total, Totals.Interactions))
        ];
    }

    public static SourcesReport BuildSources(IReadOnlyList<DailyCount> counts) => new(
        Attribute(counts, Dimensions.Source),
        Attribute(counts, Dimensions.Medium),
        Attribute(counts, Dimensions.Referrer));

    public static CampaignsReport BuildCampaigns(IReadOnlyList<DailyCount> counts) =>
        new(Attribute(counts, Dimensions.Campaign));

    private static PeriodTotals Total(IReadOnlyList<DailyCount> counts) => new(
        Visits: Sum(counts, Dimensions.Total, Totals.Visits),
        PageViews: Sum(counts, Dimensions.Total, Totals.PageViews),
        Interactions: Sum(counts, Dimensions.Total, Totals.Interactions),
        LandingViews: Sum(counts, Dimensions.Page, "/"),
        RecruiterViews: Sum(counts, Dimensions.Page, "/recruiter"),
        CvDownloads: Sum(counts, Dimensions.Total, Totals.CvDownloads),
        ContactClicks: Sum(counts, Dimensions.Total, Totals.ContactClicks),
        LinkClicks: Sum(counts, Dimensions.Total, Totals.LinkClicks),
        PlaygroundInteractions: Sum(counts, Dimensions.Total, Totals.PlaygroundInteractions));

    private static long Sum(IEnumerable<DailyCount> counts, string dimension, string key) =>
        counts.Where(count => count.Dimension == dimension && count.Key == key).Sum(count => count.Count);

    private static IReadOnlyList<KeyCount> Group(IReadOnlyList<DailyCount> counts, string dimension) =>
    [
        .. from count in counts
           where count.Dimension == dimension
           group count.Count by count.Key into key
           let total = key.Sum()
           orderby total descending, key.Key
           select new KeyCount(key.Key, total)
    ];

    private static IReadOnlyList<AttributionRow> Attribute(IReadOnlyList<DailyCount> counts, string field)
    {
        var visits = Group(counts, $"{field}.{Totals.Visits}").ToDictionary(row => row.Key, row => row.Count);
        var downloads = Group(counts, $"{field}.{Totals.CvDownloads}").ToDictionary(row => row.Key, row => row.Count);
        var contacts = Group(counts, $"{field}.{Totals.ContactClicks}").ToDictionary(row => row.Key, row => row.Count);

        return
        [
            .. from key in visits.Keys.Union(downloads.Keys).Union(contacts.Keys)
               let row = new AttributionRow(
                   key, visits.GetValueOrDefault(key), downloads.GetValueOrDefault(key), contacts.GetValueOrDefault(key))
               orderby row.Visits descending, row.CvDownloads descending, row.ContactClicks descending, row.Key
               select row
        ];
    }

    private static DateOnly StartOf(DateOnly day, TimelineInterval interval) => interval switch
    {
        TimelineInterval.Week => day.AddDays(-(((int)day.DayOfWeek + 6) % 7)),
        TimelineInterval.Month => new DateOnly(day.Year, day.Month, 1),
        _ => day
    };
}
