using System.Globalization;
using System.Text;
using System.Text.Encodings.Web;

namespace Portfolio.Api.Admin;

/// <summary>Renders one month as a single HTML file that can be opened offline and printed.</summary>
public static class MonthlyReport
{
    private const string Style = """
        :root { color-scheme: light; }
        body { font: 14px/1.5 system-ui, sans-serif; color: #17202a; max-width: 52rem; margin: 2.5rem auto; padding: 0 1.5rem; }
        h1 { font-size: 1.75rem; margin: 0; }
        h2 { font-size: 1.05rem; margin: 2rem 0 .5rem; }
        .note { color: #55606b; }
        table { width: 100%; border-collapse: collapse; break-inside: avoid; }
        th, td { padding: .35rem .5rem; border-bottom: 1px solid #dde2e7; text-align: right; font-variant-numeric: tabular-nums; }
        th { font-weight: 600; color: #55606b; }
        th:first-child, td:first-child { text-align: left; overflow-wrap: anywhere; }
        @page { margin: 16mm; }
        @media print { body { margin: 0; padding: 0; max-width: none; } h2 { break-after: avoid; } }
        """;

    public static string Render(
        AnalyticsSummary summary,
        IReadOnlyList<TimelinePoint> weeks,
        SourcesReport sources,
        CampaignsReport campaigns,
        DateTimeOffset generatedAt)
    {
        var month = Text($"{summary.From:MMMM yyyy}");
        var html = new StringBuilder();

        html.Append($"""
            <!doctype html>
            <html lang="en">
            <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1">
            <title>Portfolio analytics, {month}</title>
            <style>{Style}</style>
            </head>
            <body>
            <h1>Portfolio analytics, {month}</h1>
            <p class="note">{Text($"{summary.From:yyyy-MM-dd} to {summary.To:yyyy-MM-dd}, UTC. Generated {generatedAt.UtcDateTime:yyyy-MM-dd HH:mm} UTC.")}</p>

            """);

        var (now, before) = (summary.Totals, summary.Previous);
        AppendTable(html, "Totals", ["", "This month", "Previous period"],
        [
            ["Visits", now.Visits, before.Visits],
            ["Page views", now.PageViews, before.PageViews],
            ["Recruiter page views", now.RecruiterViews, before.RecruiterViews],
            ["CV downloads", now.CvDownloads, before.CvDownloads],
            ["Contact clicks", now.ContactClicks, before.ContactClicks],
            ["Profile link clicks", now.LinkClicks, before.LinkClicks],
            ["Playground interactions", now.PlaygroundInteractions, before.PlaygroundInteractions]
        ]);
        AppendTable(html, "Weeks", ["Week starting", "Visits", "Page views", "Interactions"],
            weeks.Select(week => new object[] { week.Date.ToString("O", CultureInfo.InvariantCulture), week.Visits, week.PageViews, week.Interactions }));
        AppendCounts(html, "Pages", "Page", summary.Pages);
        AppendCounts(html, "Sections", "Section", summary.Sections);
        AppendCounts(html, "CV downloads", "File", summary.CvDownloads);
        AppendCounts(html, "Contacts", "Channel", summary.Contacts);
        AppendCounts(html, "Playground", "Scenario", summary.Playground);
        AppendCounts(html, "Languages", "Language", summary.Languages);
        AppendAttribution(html, "Sources", sources.Sources);
        AppendAttribution(html, "Mediums", sources.Mediums);
        AppendAttribution(html, "Referrers", sources.Referrers);
        AppendAttribution(html, "Campaigns", campaigns.Campaigns);

        html.Append("""
            <p class="note">A visit is one load of the site. Without cookies or identifiers it is not a unique visitor.</p>
            </body>
            </html>

            """);
        return html.ToString();
    }

    private static void AppendCounts(StringBuilder html, string title, string keyHeader, IReadOnlyList<KeyCount> rows) =>
        AppendTable(html, title, [keyHeader, "Count"], rows.Select(row => new object[] { row.Key, row.Count }));

    private static void AppendAttribution(StringBuilder html, string title, IReadOnlyList<AttributionRow> rows) =>
        AppendTable(html, title, [title, "Visits", "CV downloads", "Contact clicks"],
            rows.Select(row => new object[] { row.Key, row.Visits, row.CvDownloads, row.ContactClicks }));

    /// <summary>Every cell goes through the encoder here, so callers cannot forget it.</summary>
    private static void AppendTable(StringBuilder html, string title, string[] headers, IEnumerable<object[]> rows)
    {
        html.Append($"<h2>{Text($"{title}")}</h2>\n");

        var body = rows.Select(row => $"<tr>{string.Concat(row.Select(cell => $"<td>{Text($"{cell}")}</td>"))}</tr>\n").ToList();
        if (body.Count == 0)
        {
            html.Append("<p class=\"note\">Nothing recorded.</p>\n");
            return;
        }

        html.Append($"<table>\n<thead><tr>{string.Concat(headers.Select(header => $"<th scope=\"col\">{Text($"{header}")}</th>"))}</tr></thead>\n");
        html.Append($"<tbody>\n{string.Concat(body)}</tbody>\n</table>\n");
    }

    private static string Text(FormattableString value) => HtmlEncoder.Default.Encode(FormattableString.Invariant(value));
}
