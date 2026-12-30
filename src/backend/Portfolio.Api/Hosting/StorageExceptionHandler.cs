using Azure;
using Azure.Identity;
using Microsoft.AspNetCore.Diagnostics;
using Portfolio.Api.Analytics;

namespace Portfolio.Api.Hosting;

/// <summary>Answers 503 when storage fails, so an outage looks like an outage and not like a bug.</summary>
public sealed partial class StorageExceptionHandler(ILogger<StorageExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        if (httpContext.RequestAborted.IsCancellationRequested || !IsStorageFailure(exception))
        {
            return false;
        }

        LogStorageUnavailable(exception);
        await TypedResults.Problem(title: "Storage is unavailable", statusCode: StatusCodes.Status503ServiceUnavailable)
            .ExecuteAsync(httpContext);
        return true;
    }

    /// <summary>The Azure SDK reports a network timeout as a cancellation, and failed retries as an aggregate.</summary>
    public static bool IsStorageFailure(Exception exception) => exception switch
    {
        StorageNotConfiguredException or RequestFailedException or AuthenticationFailedException or OperationCanceledException => true,
        AggregateException aggregate => aggregate.InnerExceptions.All(IsStorageFailure),
        _ => false
    };

    [LoggerMessage(LogLevel.Warning, "Storage is unavailable")]
    private partial void LogStorageUnavailable(Exception exception);
}
