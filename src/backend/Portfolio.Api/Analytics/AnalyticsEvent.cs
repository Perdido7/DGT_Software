namespace Portfolio.Api.Analytics;

/// <summary>The body of POST /api/analytics/events. Everything is optional here; <see cref="EventValidator"/> decides.</summary>
public sealed record EventBatchRequest(IReadOnlyList<EventRequest?>? Events);

public sealed record EventRequest(
    Guid Id,
    string? Type,
    string? Path,
    string? Lang,
    bool Visit,
    string? Target,
    string? Source,
    string? Medium,
    string? Campaign,
    string? Referrer);

/// <summary>A validated event. It holds nothing that could identify a visitor.</summary>
public sealed record AnalyticsEvent(
    Guid Id,
    string Type,
    string Path,
    string Lang,
    bool Visit = false,
    string? Target = null,
    string? Source = null,
    string? Medium = null,
    string? Campaign = null,
    string? Referrer = null);

public static class EventTypes
{
    public const string PageView = "page_view";
    public const string SectionView = "section_view";
    public const string CvDownload = "cv_download";
    public const string ContactClick = "contact_click";
    public const string LinkClick = "link_click";
    public const string PlaygroundInteraction = "playground_interaction";
    public const string GraphInteraction = "graph_interaction";
}
