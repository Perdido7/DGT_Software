using System.Diagnostics.CodeAnalysis;
using System.Text.RegularExpressions;

namespace Portfolio.Api.Analytics;

/// <summary>
/// Accepts only known event types, targets and paths. Attribution comes from links that anyone can edit, so an invalid
/// attribution value is dropped and the event is kept.
/// </summary>
public static partial class EventValidator
{
    public const int MaxEvents = 20;

    /// <summary>Allowed targets by event type. An empty list means that the target must be null.</summary>
    private static readonly Dictionary<string, string[]> TargetsByType = new()
    {
        [EventTypes.PageView] = [],
        [EventTypes.SectionView] = ["hero", "skills", "roadmap", "work", "practice", "contact", "experience", "areas", "model", "playground", "technology"],
        [EventTypes.CvDownload] =
        [
            .. from variant in new[] { "premium", "ats" }
               from language in new[] { "en", "pl" }
               from format in new[] { "pdf", "docx", "html" }
               select $"{variant}-{language}-{format}"
        ],
        [EventTypes.ContactClick] = ["email"],
        [EventTypes.LinkClick] = ["linkedin", "github", "repository"],
        [EventTypes.PlaygroundInteraction] = ["event-driven", "circuit-breaker", "cache-aside", "autoscaling", "gateway-routing"],
        [EventTypes.GraphInteraction] = []
    };

    /// <summary>Validates the whole batch. The error names the field but never repeats its value.</summary>
    public static bool TryValidate(
        EventBatchRequest batch,
        IReadOnlyCollection<string> allowedPaths,
        out List<AnalyticsEvent> events,
        [NotNullWhen(false)] out string? error)
    {
        events = [];

        if (batch.Events is not { Count: >= 1 and <= MaxEvents } requests)
        {
            error = $"events: 1 to {MaxEvents} items are required.";
            return false;
        }

        for (var index = 0; index < requests.Count; index++)
        {
            if (FindInvalidField(requests[index], allowedPaths) is { } field)
            {
                error = $"events[{index}]: {field} is missing or not allowed.";
                return false;
            }

            events.Add(ToEvent(requests[index]!));
        }

        error = null;
        return true;
    }

    /// <summary>Lower-cases a source, medium or campaign. Returns null when it is not valid.</summary>
    public static string? NormalizeAttribution(string? value)
    {
        var normalized = value?.ToLowerInvariant();
        return normalized is not null && AttributionPattern.IsMatch(normalized) ? normalized : null;
    }

    /// <summary>Reduces a referrer to a public host name. Returns null for anything else, such as a URL or an IP address.</summary>
    public static string? NormalizeReferrer(string? value)
    {
        var host = value?.ToLowerInvariant();
        if (host?.StartsWith("www.", StringComparison.Ordinal) == true)
        {
            host = host[4..];
        }

        return host is { Length: <= 253 } && HostNamePattern.IsMatch(host) ? host : null;
    }

    private static string? FindInvalidField(EventRequest? request, IReadOnlyCollection<string> allowedPaths)
    {
        if (request is null || request.Id == Guid.Empty)
        {
            return "id";
        }

        if (request.Type is null || !TargetsByType.TryGetValue(request.Type, out var targets))
        {
            return "type";
        }

        var isTargetAllowed = targets.Length == 0 ? request.Target is null : targets.Contains(request.Target);
        return !isTargetAllowed ? "target"
            : request.Path is null || !allowedPaths.Contains(request.Path) ? "path"
            : request.Lang is not ("en" or "pl") ? "lang"
            : null;
    }

    private static AnalyticsEvent ToEvent(EventRequest request) => new(
        request.Id,
        request.Type!,
        request.Path!,
        request.Lang!,
        Visit: request.Visit && request.Type == EventTypes.PageView,
        request.Target,
        NormalizeAttribution(request.Source),
        NormalizeAttribution(request.Medium),
        NormalizeAttribution(request.Campaign),
        NormalizeReferrer(request.Referrer));

    [GeneratedRegex(@"\A[a-z0-9][a-z0-9_-]{0,39}\z")]
    private static partial Regex AttributionPattern { get; }

    [GeneratedRegex(@"\A(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])\z")]
    private static partial Regex HostNamePattern { get; }
}
