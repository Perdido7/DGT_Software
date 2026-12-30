namespace Portfolio.Api.Analytics;

/// <summary>
/// Applies retention shortly after startup and then once a day. The container may never live for a whole day, which is
/// why the start counts too. The store makes sure that one run per day is enough.
/// </summary>
public sealed partial class RetentionService(AnalyticsStore store, TimeProvider clock, ILogger<RetentionService> logger)
    : BackgroundService
{
    private static readonly TimeSpan StartDelay = TimeSpan.FromSeconds(30);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await Task.Delay(StartDelay, clock, stoppingToken);
        using var timer = new PeriodicTimer(TimeSpan.FromDays(1), clock);

        do
        {
            try
            {
                if (await store.TryPurgeAsync(DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime), stoppingToken))
                {
                    LogCompleted();
                }
            }
            catch (StorageNotConfiguredException)
            {
                return;
            }
            catch (Exception exception) when (!stoppingToken.IsCancellationRequested)
            {
                LogFailed(exception);
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    [LoggerMessage(LogLevel.Information, "Expired analytics rows were deleted")]
    private partial void LogCompleted();

    [LoggerMessage(LogLevel.Warning, "Retention failed and will be tried again tomorrow")]
    private partial void LogFailed(Exception exception);
}
