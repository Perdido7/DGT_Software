using Portfolio.Api.Analytics;

namespace Portfolio.Seed;

/// <summary>Invents plausible visits: quiet weekends, slow growth, and a few channels that behave differently.</summary>
internal sealed class SampleTraffic(Random random)
{
    private sealed record Channel(
        int Weight, string? Source, string? Medium, string? Campaign, string? Referrer, string StartPath, double CvRate);

    private static readonly Channel[] s_channels =
    [
        new(34, "linkedin", "profile", null, "linkedin.com", "/", 0.14),
        new(16, "linkedin", "message", "recruiter-outreach", "linkedin.com", "/recruiter", 0.34),
        new(14, "cv", "pdf", "application-001", null, "/recruiter", 0.30),
        new(8, "cv", "pdf", "application-002", null, "/recruiter", 0.26),
        new(9, "github", "profile", null, "github.com", "/", 0.05),
        new(6, null, null, null, "google.com", "/", 0.04),
        new(3, "email", "signature", null, null, "/", 0.10),
        new(10, null, null, null, null, "/", 0.06)
    ];

    private static readonly string[] s_homeSections = ["hero", "skills", "roadmap", "work", "practice", "contact"];

    private static readonly string[] s_labSections = ["model", "playground", "technology"];

    private static readonly string[] s_projects =
        ["smartiq-migration", "retail-planogram", "mach-commerce", "endpoint-security", "this-platform"];

    private static readonly string[] s_scenarios =
        ["event-driven", "circuit-breaker", "cache-aside", "autoscaling", "gateway-routing"];

    public List<AnalyticsEvent> CreateDay(DayOfWeek dayOfWeek, double progress)
    {
        var isWeekend = dayOfWeek is DayOfWeek.Saturday or DayOfWeek.Sunday;
        var typicalVisits = (isWeekend ? 3 : 9) + progress * (isWeekend ? 3 : 14);
        var visits = Math.Max(1, (int)(typicalVisits * (0.6 + random.NextDouble() * 0.8)));

        return [.. Enumerable.Range(0, visits).SelectMany(_ => CreateVisit())];
    }

    private List<AnalyticsEvent> CreateVisit()
    {
        var channel = PickChannel();
        var lang = random.NextDouble() < 0.38 ? "pl" : "en";
        var events = new List<AnalyticsEvent>();

        Add(EventTypes.PageView, channel.StartPath, visit: true);

        if (channel.StartPath == "/")
        {
            ReadSections("/", s_homeSections);
        }

        if (Chance(0.3))
        {
            Add(EventTypes.PageView, "/experience");
            ReadSections("/experience", ["experience", "areas"]);
        }

        if (Chance(0.28))
        {
            Add(EventTypes.PageView, "/lab");
            ReadSections("/lab", s_labSections);

            if (Chance(0.6))
            {
                Add(EventTypes.GraphInteraction, "/lab");
            }

            if (Chance(0.5))
            {
                Add(EventTypes.PlaygroundInteraction, "/lab", Pick(s_scenarios));
            }
        }

        if (Chance(0.42))
        {
            Add(EventTypes.PageView, $"/work/{Pick(s_projects)}");
        }

        if (Chance(channel.CvRate))
        {
            var variant = channel.StartPath == "/recruiter" && Chance(0.45) ? "ats" : "premium";
            var format = Chance(0.8) ? "pdf" : Chance(0.7) ? "docx" : "html";
            Add(EventTypes.CvDownload, channel.StartPath, $"{variant}-{lang}-{format}");
        }

        if (Chance(channel.CvRate / 2.5))
        {
            Add(EventTypes.ContactClick, channel.StartPath, "email");
        }

        if (Chance(0.12))
        {
            Add(EventTypes.LinkClick, channel.StartPath, Pick(["linkedin", "linkedin", "github", "repository"]));
        }

        return events;

        void ReadSections(string path, string[] sections)
        {
            foreach (var section in sections.Take(random.Next(1, sections.Length + 1)))
            {
                Add(EventTypes.SectionView, path, section);
            }
        }

        void Add(string type, string path, string? target = null, bool visit = false) => events.Add(new AnalyticsEvent(
            Guid.NewGuid(), type, path, lang, visit, target, channel.Source, channel.Medium, channel.Campaign, channel.Referrer));
    }

    private Channel PickChannel()
    {
        var ticket = random.Next(s_channels.Sum(channel => channel.Weight));
        return s_channels.First(channel => (ticket -= channel.Weight) < 0);
    }

    private bool Chance(double probability) => random.NextDouble() < probability;

    private string Pick(string[] values) => values[random.Next(values.Length)];
}
