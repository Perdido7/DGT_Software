using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace Portfolio.Api.Analytics;

public static class AnalyticsEndpoints
{
    private const int MaxBodyBytes = 8 * 1024;

    public static void AddAnalytics(this WebApplicationBuilder builder)
    {
        builder.Services.AddOptions<AnalyticsOptions>()
            .BindConfiguration("Analytics")
            .ValidateDataAnnotations()
            .ValidateOnStart();
        builder.Services.AddHostedService<RetentionService>();
    }

    public static void MapAnalyticsEvents(this WebApplication app) =>
        app.MapPost("/api/analytics/events", RecordEventsAsync)
            .WithMetadata(new RequestSizeLimitAttribute(MaxBodyBytes))
            .WithSummary("Records anonymous events of one page.")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status413PayloadTooLarge)
            .ProducesProblem(StatusCodes.Status415UnsupportedMediaType)
            .ProducesProblem(StatusCodes.Status429TooManyRequests)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

    private static async Task<Results<Accepted, ProblemHttpResult>> RecordEventsAsync(
        EventBatchRequest batch,
        HttpRequest request,
        AnalyticsStore store,
        IOptions<AnalyticsOptions> options,
        TimeProvider clock)
    {
        if (!EventValidator.TryValidate(batch, options.Value.Paths, out var events, out var error))
        {
            return TypedResults.Problem(error, statusCode: StatusCodes.Status400BadRequest);
        }

        // A bot gets the same answer as everyone else, so it learns nothing about the filter.
        if (!BotFilter.IsBot(request.Headers.UserAgent, options.Value))
        {
            await store.RecordAsync(events, clock.GetUtcNow());
        }

        return TypedResults.Accepted((string?)null);
    }
}
