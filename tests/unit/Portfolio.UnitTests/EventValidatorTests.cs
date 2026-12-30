using Portfolio.Api.Analytics;

namespace Portfolio.UnitTests;

public class EventValidatorTests
{
    private static readonly string[] s_paths = ["/", "/recruiter"];

    private static readonly EventRequest s_pageView = new(
        Guid.NewGuid(), "page_view", "/", "en", Visit: true, Target: null, Source: null, Medium: null, Campaign: null, Referrer: null);

    [Theory]
    [InlineData("page_view", null)]
    [InlineData("section_view", "skills")]
    [InlineData("section_view", "roadmap")]
    [InlineData("section_view", "model")]
    [InlineData("cv_download", "premium-en-pdf")]
    [InlineData("cv_download", "ats-pl-docx")]
    [InlineData("contact_click", "email")]
    [InlineData("link_click", "github")]
    [InlineData("link_click", "repository")]
    [InlineData("playground_interaction", "cache-aside")]
    [InlineData("graph_interaction", null)]
    public void Accepts_known_type_and_target(string type, string? target) =>
        Assert.Null(Validate(s_pageView with { Type = type, Target = target }));

    [Theory]
    [InlineData("page_view", "hero")]
    [InlineData("section_view", null)]
    [InlineData("section_view", "footer")]
    [InlineData("section_view", "about")]
    [InlineData("cv_download", "premium-de-pdf")]
    [InlineData("contact_click", "linkedin")]
    [InlineData("graph_interaction", "node")]
    public void Rejects_target_outside_the_allowlist(string type, string? target) =>
        Assert.Equal("events[0]: target is missing or not allowed.", Validate(s_pageView with { Type = type, Target = target }));

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("PAGE_VIEW")]
    [InlineData("purchase")]
    public void Rejects_unknown_type(string? type) =>
        Assert.Equal("events[0]: type is missing or not allowed.", Validate(s_pageView with { Type = type }));

    [Theory]
    [InlineData(null)]
    [InlineData("/unknown")]
    [InlineData("/recruiter/")]
    [InlineData("/pl/recruiter")]
    public void Rejects_unknown_path(string? path) =>
        Assert.Equal("events[0]: path is missing or not allowed.", Validate(s_pageView with { Path = path }));

    [Theory]
    [InlineData(null)]
    [InlineData("de")]
    [InlineData("EN")]
    public void Rejects_unknown_language(string? lang) =>
        Assert.Equal("events[0]: lang is missing or not allowed.", Validate(s_pageView with { Lang = lang }));

    [Fact]
    public void Rejects_missing_id() =>
        Assert.Equal("events[0]: id is missing or not allowed.", Validate(s_pageView with { Id = Guid.Empty }));

    [Fact]
    public void Rejects_null_item() =>
        Assert.Equal("events[1]: id is missing or not allowed.", Validate(s_pageView, null));

    [Theory]
    [InlineData(0, false)]
    [InlineData(1, true)]
    [InlineData(20, true)]
    [InlineData(21, false)]
    public void Accepts_1_to_20_events(int count, bool isValid)
    {
        var batch = new EventBatchRequest([.. Enumerable.Repeat(s_pageView, count)]);

        Assert.Equal(isValid, EventValidator.TryValidate(batch, s_paths, out _, out _));
    }

    [Fact]
    public void Rejects_missing_list() =>
        Assert.False(EventValidator.TryValidate(new EventBatchRequest(null), s_paths, out _, out _));

    [Fact]
    public void Drops_invalid_attribution_and_keeps_the_event()
    {
        var request = s_pageView with { Source = "LinkedIn", Medium = "<script>", Campaign = "-x", Referrer = "https://evil.example/path" };

        Assert.True(EventValidator.TryValidate(new EventBatchRequest([request]), s_paths, out var events, out _));

        var stored = Assert.Single(events);
        Assert.Equal("linkedin", stored.Source);
        Assert.Null(stored.Medium);
        Assert.Null(stored.Campaign);
        Assert.Null(stored.Referrer);
    }

    [Fact]
    public void Only_a_page_view_can_be_a_visit()
    {
        var request = s_pageView with { Type = "graph_interaction", Visit = true };

        Assert.True(EventValidator.TryValidate(new EventBatchRequest([request]), s_paths, out var events, out _));
        Assert.False(Assert.Single(events).Visit);
    }

    [Theory]
    [InlineData("linkedin", "linkedin")]
    [InlineData("Application-001", "application-001")]
    [InlineData("a", "a")]
    [InlineData("", null)]
    [InlineData(null, null)]
    [InlineData("_leading", null)]
    [InlineData("two words", null)]
    [InlineData("a/b", null)]
    [InlineData("linkedin\n", null)]
    [InlineData("źródło", null)]
    [InlineData("a234567890123456789012345678901234567890", "a234567890123456789012345678901234567890")]
    [InlineData("a2345678901234567890123456789012345678901", null)]
    public void Normalizes_attribution(string? value, string? expected) =>
        Assert.Equal(expected, EventValidator.NormalizeAttribution(value));

    [Theory]
    [InlineData("www.LinkedIn.com", "linkedin.com")]
    [InlineData("news.ycombinator.com", "news.ycombinator.com")]
    [InlineData("xn--bcher-kva.example", "xn--bcher-kva.example")]
    [InlineData("example.xn--p1ai", "example.xn--p1ai")]
    [InlineData("wwwexample.com", "wwwexample.com")]
    [InlineData("https://linkedin.com", null)]
    [InlineData("linkedin.com/feed", null)]
    [InlineData("linkedin.com:443", null)]
    [InlineData("user@linkedin.com", null)]
    [InlineData("192.168.0.1", null)]
    [InlineData("localhost", null)]
    [InlineData("-bad.com", null)]
    [InlineData("a..com", null)]
    [InlineData("linkedin.com\n", null)]
    [InlineData("", null)]
    [InlineData(null, null)]
    public void Normalizes_referrer(string? value, string? expected) =>
        Assert.Equal(expected, EventValidator.NormalizeReferrer(value));

    [Fact]
    public void Drops_referrer_longer_than_a_dns_name()
    {
        var tooLong = string.Join('.', Enumerable.Repeat(new string('a', 60), 5)) + ".com";

        Assert.Null(EventValidator.NormalizeReferrer(tooLong));
    }

    private static string? Validate(params EventRequest?[] events)
    {
        EventValidator.TryValidate(new EventBatchRequest(events), s_paths, out _, out var error);
        return error;
    }
}
