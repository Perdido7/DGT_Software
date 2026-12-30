using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Portfolio.Api.Analytics;

namespace Portfolio.Api.Hosting;

public static class Health
{
    /// <summary>
    /// Losing storage only degrades the application: the pages still work, so readiness answers 200 and the platform
    /// does not take the replica out of rotation. The body is one word and reveals no detail.
    /// </summary>
    public static void MapHealth(this WebApplication app)
    {
        app.MapHealthChecks("/health/live", new HealthCheckOptions { Predicate = _ => false });
        app.MapHealthChecks("/health/ready");
    }
}

public sealed class StorageHealthCheck(AnalyticsStore store, TimeProvider clock) : IHealthCheck
{
    // Anyone can call the endpoint, so a result is reused for a moment instead of calling storage every time.
    private static readonly TimeSpan CacheDuration = TimeSpan.FromSeconds(10);

    private (DateTimeOffset CheckedAt, HealthCheckResult Result)? _last;

    public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken = default)
    {
        if (_last is { } last && clock.GetUtcNow() - last.CheckedAt < CacheDuration)
        {
            return last.Result;
        }

        HealthCheckResult result;
        try
        {
            await store.PingAsync(cancellationToken);
            result = HealthCheckResult.Healthy();
        }
        catch (Exception exception) when (StorageExceptionHandler.IsStorageFailure(exception))
        {
            result = HealthCheckResult.Degraded();
        }

        _last = (clock.GetUtcNow(), result);
        return result;
    }
}
