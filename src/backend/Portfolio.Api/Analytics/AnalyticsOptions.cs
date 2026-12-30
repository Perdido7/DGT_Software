using System.ComponentModel.DataAnnotations;

namespace Portfolio.Api.Analytics;

public sealed class AnalyticsOptions
{
    /// <summary>Public routes that may appear in an event, without the language prefix.</summary>
    [MinLength(1)]
    public string[] Paths { get; init; } = [];

    /// <summary>Browser tests run in headless Chrome and turn this off.</summary>
    public bool FilterBots { get; init; } = true;

    /// <summary>Case-insensitive fragments of a User-Agent that identify a bot.</summary>
    public string[] BotUserAgents { get; init; } = [];

    /// <summary>
    /// How many different values one attribution dimension may have per day. Later values are counted as "other", so
    /// invented campaign names cannot grow a day without limit.
    /// </summary>
    [Range(1, 80)]
    public int MaxKeysPerDimension { get; init; } = 50;

    /// <summary>Total time for storing one request, including waiting and retries.</summary>
    public TimeSpan WriteTimeout { get; init; } = TimeSpan.FromSeconds(5);

    [Range(1, 3650)]
    public int RawEventRetentionDays { get; init; } = 90;

    [Range(1, 3650)]
    public int CounterRetentionDays { get; init; } = 730;
}
