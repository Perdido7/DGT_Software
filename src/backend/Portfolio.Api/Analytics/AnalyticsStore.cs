using System.Globalization;
using Azure;
using Azure.Data.Tables;
using Azure.Data.Tables.Models;

namespace Portfolio.Api.Analytics;

public sealed class StorageNotConfiguredException() : Exception("Analytics storage is not configured.");

public sealed record DailyCount(DateOnly Date, string Dimension, string Key, long Count);

/// <summary>
/// All access to the analytics table. Table Storage cannot aggregate, so every event is written together with the daily
/// counters it changes, in one transaction. That transaction is also the deduplication: a repeated event id makes the
/// insert fail, and the counters stay as they were.
/// </summary>
public sealed class AnalyticsStore(TableClient? table, AnalyticsOptions options) : IDisposable
{
    // Ten events with at most eight counters each always fit the limit of 100 entities per transaction.
    private const int EventsPerTransaction = 10;
    private const int TransactionLimit = 100;
    private const int ParallelReads = 16;

    // Writers of one process take turns, so ETag conflicts happen only between replicas.
    private readonly SemaphoreSlim _writeTurn = new(1, 1);

    private TableClient Table => table ?? throw new StorageNotConfiguredException();

    /// <summary>
    /// Stores the events before the request is answered. An in-memory queue would answer sooner but would lose its
    /// events whenever the container scales to zero, and the browser does not wait for the answer anyway.
    /// </summary>
    public async Task RecordAsync(IEnumerable<AnalyticsEvent> events, DateTimeOffset occurredAt)
    {
        // Deliberately not tied to the request: beacons are sent while the visitor is leaving the page.
        using var timeout = new CancellationTokenSource(options.WriteTimeout);

        await _writeTurn.WaitAsync(timeout.Token);
        try
        {
            foreach (var chunk in events.DistinctBy(e => e.Id).Chunk(EventsPerTransaction))
            {
                await WriteTransactionAsync([.. chunk], occurredAt, timeout.Token);
            }
        }
        finally
        {
            _writeTurn.Release();
        }
    }

    /// <summary>Reads the counters of every day in the range, optionally of a single dimension.</summary>
    public async Task<IReadOnlyList<DailyCount>> ReadAsync(
        DateRange range, string? dimension = null, CancellationToken cancellationToken = default)
    {
        var prefix = dimension is null ? TableKeys.CounterPrefix : $"{TableKeys.CounterPrefix}{dimension}|";
        var days = range.Days().ToArray();
        var results = new List<CounterEntity>[days.Length];

        await Parallel.ForAsync(
            0,
            days.Length,
            new ParallelOptions { MaxDegreeOfParallelism = ParallelReads, CancellationToken = cancellationToken },
            async (index, token) => results[index] = await ReadCountersAsync(TableKeys.Partition(days[index]), prefix, token));

        return
        [
            .. from day in days.Zip(results)
               from counter in day.Second
               select new DailyCount(day.First, counter.Dimension, counter.Key, counter.Count)
        ];
    }

    /// <summary>
    /// Deletes expired rows, at most once per UTC day across all replicas. Returns false when today is already done.
    /// The day is claimed first: if deleting fails, tomorrow's run finds the same rows again.
    /// </summary>
    public async Task<bool> TryPurgeAsync(DateOnly today, CancellationToken cancellationToken)
    {
        if (!await TryClaimPurgeAsync(today, cancellationToken))
        {
            return false;
        }

        await DeleteBeforeAsync(today.AddDays(-options.RawEventRetentionDays), TableKeys.EventPrefix, cancellationToken);
        await DeleteBeforeAsync(today.AddDays(-options.CounterRetentionDays), TableKeys.CounterPrefix, cancellationToken);
        return true;
    }

    /// <summary>Throws when storage cannot be reached. A table that does not exist yet is fine.</summary>
    public async Task PingAsync(CancellationToken cancellationToken) =>
        await Table.GetEntityIfExistsAsync<TableEntity>("meta", "retention", cancellationToken: cancellationToken);

    public void Dispose() => _writeTurn.Dispose();

    private async Task WriteTransactionAsync(List<AnalyticsEvent> events, DateTimeOffset occurredAt, CancellationToken cancellationToken)
    {
        var partition = TableKeys.Partition(DateOnly.FromDateTime(occurredAt.UtcDateTime));

        // The timeout of the caller ends this loop.
        for (var conflicts = 0; events.Count > 0;)
        {
            var counters = new DayCounters(
                partition,
                await ReadCountersAsync(partition, TableKeys.CounterPrefix, cancellationToken),
                options.MaxKeysPerDimension);
            events.ForEach(counters.Add);

            TableTransactionAction[] actions =
            [
                .. events.Select(e => new TableTransactionAction(
                    TableTransactionActionType.Add, EventEntity.From(e, partition, occurredAt))),
                .. counters.Changed.Select(counter => counter.ETag == default
                    ? new TableTransactionAction(TableTransactionActionType.Add, counter)
                    : new TableTransactionAction(TableTransactionActionType.UpdateReplace, counter, counter.ETag))
            ];

            try
            {
                await Table.SubmitTransactionAsync(actions, cancellationToken);
                return;
            }
            catch (TableTransactionFailedException exception)
                when (exception.ErrorCode == TableErrorCode.EntityAlreadyExists && exception.FailedTransactionActionIndex < events.Count)
            {
                // This event was stored before. The rest of the batch still counts.
                events.RemoveAt(exception.FailedTransactionActionIndex.Value);
            }
            catch (RequestFailedException exception) when (exception.ErrorCode == TableErrorCode.TableNotFound)
            {
                await Table.CreateIfNotExistsAsync(cancellationToken);
            }
            catch (RequestFailedException exception)
                when (exception.Status is StatusCodes.Status409Conflict or StatusCodes.Status412PreconditionFailed)
            {
                // Another replica changed a counter first. Read the day again after a short random pause.
                conflicts++;
                await Task.Delay(Random.Shared.Next(5, 25 * Math.Min(conflicts, 8)), cancellationToken);
            }
        }
    }

    private async Task<List<CounterEntity>> ReadCountersAsync(string partition, string prefix, CancellationToken cancellationToken)
    {
        try
        {
            return await Table
                .QueryAsync<CounterEntity>($"PartitionKey eq '{partition}' and {StartsWith(prefix)}", cancellationToken: cancellationToken)
                .ToListAsync(cancellationToken);
        }
        catch (RequestFailedException exception) when (exception.ErrorCode == TableErrorCode.TableNotFound)
        {
            return [];
        }
    }

    private async Task<bool> TryClaimPurgeAsync(DateOnly today, CancellationToken cancellationToken)
    {
        var lastRun = today.ToString("O", CultureInfo.InvariantCulture);
        try
        {
            var stored = await Table.GetEntityIfExistsAsync<TableEntity>("meta", "retention", cancellationToken: cancellationToken);
            if (!stored.HasValue)
            {
                await Table.AddEntityAsync(new TableEntity("meta", "retention") { ["LastRun"] = lastRun }, cancellationToken);
                return true;
            }

            var marker = stored.Value!;
            if (marker.GetString("LastRun") == lastRun)
            {
                return false;
            }

            marker["LastRun"] = lastRun;
            await Table.UpdateEntityAsync(marker, marker.ETag, TableUpdateMode.Replace, cancellationToken);
            return true;
        }
        catch (RequestFailedException exception)
            when (exception.Status is StatusCodes.Status409Conflict or StatusCodes.Status412PreconditionFailed
                || exception.ErrorCode == TableErrorCode.TableNotFound)
        {
            // Another replica claimed today, or nothing has been stored yet.
            return false;
        }
    }

    private async Task DeleteBeforeAsync(DateOnly cutoff, string prefix, CancellationToken cancellationToken)
    {
        var expired = Table.QueryAsync<TableEntity>(
            $"PartitionKey lt '{TableKeys.Partition(cutoff)}' and {StartsWith(prefix)}",
            select: [nameof(ITableEntity.PartitionKey), nameof(ITableEntity.RowKey)],
            cancellationToken: cancellationToken);

        await foreach (var page in expired.AsPages())
        {
            foreach (var batch in page.Values.GroupBy(row => row.PartitionKey).SelectMany(day => day.Chunk(TransactionLimit)))
            {
                await Table.SubmitTransactionAsync(
                    batch.Select(row => new TableTransactionAction(TableTransactionActionType.Delete, row, ETag.All)),
                    cancellationToken);
            }
        }
    }

    /// <summary>Table Storage has no prefix operator. '}' is the character after '|', which ends every prefix here.</summary>
    private static string StartsWith(string prefix) => $"RowKey ge '{prefix}' and RowKey lt '{prefix[..^1]}}}'";
}
