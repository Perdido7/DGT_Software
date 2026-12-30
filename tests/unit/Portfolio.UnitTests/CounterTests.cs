using System.Reflection;
using Portfolio.Api.Analytics;

namespace Portfolio.UnitTests;

public class CounterTests
{
    private static readonly AnalyticsEvent s_visit = new(
        Guid.NewGuid(), EventTypes.PageView, "/recruiter", "pl", Visit: true,
        Source: "linkedin", Medium: "profile", Campaign: "application-001", Referrer: "linkedin.com");

    [Fact]
    public void First_page_view_counts_a_visit_with_its_attribution() => AssertCounters(
        s_visit,
        "total/pageViews", "page//recruiter", "language/pl", "total/visits", "source.visits/linkedin",
        "referrer.visits/linkedin.com", "medium.visits/profile", "campaign.visits/application-001");

    [Fact]
    public void Later_page_view_counts_no_visit() => AssertCounters(
        s_visit with { Visit = false },
        "total/pageViews", "page//recruiter", "language/pl");

    [Fact]
    public void Visit_without_source_and_referrer_is_direct() => AssertCounters(
        new(Guid.NewGuid(), EventTypes.PageView, "/", "en", Visit: true),
        "total/pageViews", "page//", "language/en", "total/visits", "source.visits/direct", "referrer.visits/direct");

    [Fact]
    public void Section_view_is_not_an_interaction() => AssertCounters(
        s_visit with { Type = EventTypes.SectionView, Target = "work", Visit = false },
        "section/work");

    [Fact]
    public void Cv_download_keeps_its_attribution() => AssertCounters(
        s_visit with { Type = EventTypes.CvDownload, Target = "ats-en-pdf", Visit = false },
        "cv/ats-en-pdf", "total/interactions", "total/cvDownloads", "source.cvDownloads/linkedin",
        "referrer.cvDownloads/linkedin.com", "medium.cvDownloads/profile", "campaign.cvDownloads/application-001");

    [Fact]
    public void Contact_click_keeps_its_attribution() => AssertCounters(
        new(Guid.NewGuid(), EventTypes.ContactClick, "/", "en", Target: "email", Source: "cv"),
        "contact/email", "total/interactions", "total/contactClicks", "source.contactClicks/cv", "referrer.contactClicks/direct");

    [Fact]
    public void Link_click_is_a_contact_channel_but_not_a_contact_click() => AssertCounters(
        s_visit with { Type = EventTypes.LinkClick, Target = "linkedin", Visit = false },
        "total/linkClicks", "contact/linkedin", "total/interactions");

    [Fact]
    public void Playground_interaction_counts_its_scenario() => AssertCounters(
        s_visit with { Type = EventTypes.PlaygroundInteraction, Target = "autoscaling", Visit = false },
        "total/playgroundInteractions", "playground/autoscaling", "total/interactions");

    [Fact]
    public void Graph_interaction_counts_only_as_an_interaction() => AssertCounters(
        s_visit with { Type = EventTypes.GraphInteraction, Visit = false },
        "total/interactions");

    [Fact]
    public void No_event_touches_more_than_eight_counters()
    {
        var types = typeof(EventTypes).GetFields(BindingFlags.Public | BindingFlags.Static).Select(field => (string)field.GetValue(null)!);

        Assert.All(types, type => Assert.InRange(Counter.For(s_visit with { Type = type, Target = "x" }).Count(), 1, 8));
    }

    [Fact]
    public void Row_keys_contain_no_character_that_table_storage_forbids()
    {
        var keys = Counter.For(s_visit).Select(TableKeys.Counter).ToList();

        Assert.Contains("c|page|:recruiter", keys);
        Assert.All(keys, key => Assert.DoesNotContain(key, character => character is '/' or '\\' or '#' or '?' || char.IsControl(character)));
    }

    private static void AssertCounters(AnalyticsEvent e, params string[] expected) => Assert.Equal(
        expected.Order(StringComparer.Ordinal),
        Counter.For(e).Select(counter => $"{counter.Dimension}/{counter.Key}").Order(StringComparer.Ordinal));
}
