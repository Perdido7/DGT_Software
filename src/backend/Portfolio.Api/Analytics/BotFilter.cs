namespace Portfolio.Api.Analytics;

public static class BotFilter
{
    /// <summary>Best effort: it catches bots that say who they are, and clients that send no User-Agent.</summary>
    public static bool IsBot(string? userAgent, AnalyticsOptions options) =>
        options.FilterBots
        && (string.IsNullOrWhiteSpace(userAgent)
            || options.BotUserAgents.Any(fragment => userAgent.Contains(fragment, StringComparison.OrdinalIgnoreCase)));
}
