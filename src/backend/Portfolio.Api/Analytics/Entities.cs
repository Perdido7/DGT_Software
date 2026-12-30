using System.Globalization;
using Azure;
using Azure.Data.Tables;

namespace Portfolio.Api.Analytics;

/// <summary>
/// Key layout of the single table. The partition is a UTC day, because a storage transaction covers one partition.
/// Inside a day, "c|" rows are counters and "e|" rows are raw events, so each kind can be read as one range.
/// </summary>
public static class TableKeys
{
    public const string CounterPrefix = "c|";
    public const string EventPrefix = "e|";

    public static string Partition(DateOnly day) => day.ToString("yyyyMMdd", CultureInfo.InvariantCulture);

    public static string Event(Guid id) => $"{EventPrefix}{id:N}";

    /// <summary>Paths are the only keys with a character that Table Storage forbids, the slash.</summary>
    public static string Counter(Counter counter) => $"{CounterPrefix}{counter.Dimension}|{counter.Key.Replace('/', ':')}";
}

public sealed class CounterEntity : ITableEntity
{
    public string PartitionKey { get; set; } = "";
    public string RowKey { get; set; } = "";
    public DateTimeOffset? Timestamp { get; set; }
    public ETag ETag { get; set; }

    public string Dimension { get; set; } = "";
    public string Key { get; set; } = "";
    public long Count { get; set; }
}

public sealed class EventEntity : ITableEntity
{
    public string PartitionKey { get; set; } = "";
    public string RowKey { get; set; } = "";
    public DateTimeOffset? Timestamp { get; set; }
    public ETag ETag { get; set; }

    public DateTimeOffset OccurredAt { get; set; }
    public string Type { get; set; } = "";
    public string Path { get; set; } = "";
    public string Lang { get; set; } = "";
    public bool Visit { get; set; }
    public string? Target { get; set; }
    public string? Source { get; set; }
    public string? Medium { get; set; }
    public string? Campaign { get; set; }
    public string? Referrer { get; set; }

    public static EventEntity From(AnalyticsEvent e, string partition, DateTimeOffset occurredAt) => new()
    {
        PartitionKey = partition,
        RowKey = TableKeys.Event(e.Id),
        OccurredAt = occurredAt,
        Type = e.Type,
        Path = e.Path,
        Lang = e.Lang,
        Visit = e.Visit,
        Target = e.Target,
        Source = e.Source,
        Medium = e.Medium,
        Campaign = e.Campaign,
        Referrer = e.Referrer
    };
}
